from __future__ import annotations

import hmac
import os
import sqlite3
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    from .db import get_connection, init_db
    from .services import (
        compute_coupon_status,
        compute_trust_score,
        compute_vice_rank,
        haversine_meters,
    )
except ImportError:
    from db import get_connection, init_db
    from services import (
        compute_coupon_status,
        compute_trust_score,
        compute_vice_rank,
        haversine_meters,
    )


MAX_GEOFENCE_LIMIT = 18
MAX_SINGLE_SAVING_HUF = 250_000
DEFAULT_ALLOWED_ORIGINS = [
    "https://peklaszlo777-glitch.github.io",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
    "http://127.0.0.1:19006",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

_WRITE_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def _resolve_allowed_origins() -> list[str]:
    raw = os.environ.get("KUPONGO_ALLOWED_ORIGINS", "").strip()
    if not raw:
        return list(DEFAULT_ALLOWED_ORIGINS)
    origins = [
        o.strip().rstrip("/")
        for o in raw.split(",")
        if o.strip() and o.strip() != "*"
    ]
    return origins or list(DEFAULT_ALLOWED_ORIGINS)


def reset_rate_limiter() -> None:
    _WRITE_RATE_BUCKETS.clear()


def _enforce_write_rate_limit(request: Request, scope: str = "write") -> None:
    try:
        limit = max(1, int(os.environ.get("KUPONGO_RATE_LIMIT_PER_MIN", "60")))
    except ValueError:
        limit = 60
    client_host = request.client.host if request.client and request.client.host else "unknown"
    key = f"{scope}:{client_host}"
    now = time.monotonic()
    bucket = _WRITE_RATE_BUCKETS[key]
    while bucket and now - bucket[0] >= 60.0:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(
            status_code=429,
            detail="Too many requests; please wait a minute before retrying.",
        )
    bucket.append(now)


def _require_matching_device(
    expected_device_id: str, x_device_id: Optional[str]
) -> str:
    clean_expected = expected_device_id.strip()
    clean_header = (x_device_id or "").strip()
    if not clean_expected or len(clean_expected) > 128:
        raise HTTPException(status_code=422, detail="Invalid device_id")
    if not clean_header or not hmac.compare_digest(clean_header, clean_expected):
        raise HTTPException(
            status_code=403,
            detail="Missing or mismatched X-Device-Id header",
        )
    return clean_expected


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Kupongo API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_resolve_allowed_origins(),
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Key", "X-Device-Id"],
)


def _conn() -> sqlite3.Connection:
    conn = get_connection()
    # Lazily ensure schema exists if app imported without lifespan running
    try:
        conn.execute("SELECT 1 FROM stores LIMIT 1")
    except sqlite3.OperationalError:
        conn.close()
        init_db()
        conn = get_connection()
    return conn


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _upsert_user_stats_delta(
    cur: sqlite3.Cursor,
    device_id: str,
    saved_huf_delta: int = 0,
    xp_delta: int = 0,
    redemptions_delta: int = 0,
    votes_delta: int = 0,
    submissions_delta: int = 0,
) -> dict:
    now_iso = _utc_now_iso()
    cur.execute(
        """
        INSERT INTO user_stats
            (device_id, total_saved_huf, xp, redemptions_count, votes_count, submissions_count, updated_at_iso)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(device_id) DO UPDATE SET
            total_saved_huf = total_saved_huf + excluded.total_saved_huf,
            xp = xp + excluded.xp,
            redemptions_count = redemptions_count + excluded.redemptions_count,
            votes_count = votes_count + excluded.votes_count,
            submissions_count = submissions_count + excluded.submissions_count,
            updated_at_iso = excluded.updated_at_iso
        """,
        (
            device_id,
            max(0, saved_huf_delta),
            max(0, xp_delta),
            max(0, redemptions_delta),
            max(0, votes_delta),
            max(0, submissions_delta),
            now_iso,
        ),
    )
    row = cur.execute(
        "SELECT * FROM user_stats WHERE device_id = ?", (device_id,)
    ).fetchone()
    return _format_stats_row(row, cur)


def _format_stats_row(row: Optional[sqlite3.Row], cur: sqlite3.Cursor) -> dict:
    if row is None:
        return {
            "device_id": "",
            "total_saved_huf": 0,
            "xp": 0,
            "redemptions_count": 0,
            "votes_count": 0,
            "submissions_count": 0,
            "rank": compute_vice_rank(0),
            "recent_redemptions": [],
        }
    recent_rows = cur.execute(
        """
        SELECT id, coupon_id, store_name, coupon_code, saved_huf, xp_awarded, created_at_iso
        FROM redemptions
        WHERE device_id = ?
        ORDER BY id DESC
        LIMIT 10
        """,
        (row["device_id"],),
    ).fetchall()
    return {
        "device_id": row["device_id"],
        "total_saved_huf": row["total_saved_huf"],
        "xp": row["xp"],
        "redemptions_count": row["redemptions_count"],
        "votes_count": row["votes_count"],
        "submissions_count": row["submissions_count"],
        "rank": compute_vice_rank(row["xp"]),
        "recent_redemptions": [dict(r) for r in recent_rows],
    }


def _format_online_coupon(row: sqlite3.Row) -> dict:
    works = int(row["works_count"])
    failed = int(row["failed_count"])
    expires_at = row["expires_at_iso"]
    return {
        "id": row["id"],
        "store_name": row["store_name"],
        "category": row["category"],
        "discount_label": row["discount_label"],
        "title": row["title"],
        "code": row["code"],
        "min_spend_huf": row["min_spend_huf"],
        "estimated_saving_huf": row["estimated_saving_huf"],
        "verified_at_iso": row["verified_at_iso"],
        "expires_at_iso": expires_at,
        "works_count": works,
        "failed_count": failed,
        "trust_score": compute_trust_score(works, failed),
        "status": compute_coupon_status(expires_at, works, failed),
        "affiliate_url": row["affiliate_url"],
        "source": row["source"],
    }


class VoteRequest(BaseModel):
    worked: bool
    device_id: Optional[str] = Field(default=None, max_length=128)


class CreateCouponRequest(BaseModel):
    store_name: str = Field(max_length=120)
    category: str = Field(max_length=80)
    discount_label: str = Field(max_length=40)
    title: str = Field(max_length=200)
    code: str = Field(max_length=64)
    min_spend_huf: int = Field(default=0, ge=0, le=10_000_000)
    estimated_saving_huf: int = Field(default=1500, ge=0, le=MAX_SINGLE_SAVING_HUF)
    affiliate_url: str = Field(default="https://www.google.hu", max_length=500)
    device_id: Optional[str] = Field(default=None, max_length=128)


class FeedCouponItem(BaseModel):
    external_id: Optional[str] = Field(default=None, max_length=120)
    store_name: str = Field(max_length=120)
    category: str = Field(default="Elektronika", max_length=80)
    discount_label: str = Field(max_length=40)
    title: str = Field(max_length=200)
    code: str = Field(max_length=64)
    min_spend_huf: int = Field(default=0, ge=0, le=10_000_000)
    estimated_saving_huf: int = Field(default=1500, ge=0, le=MAX_SINGLE_SAVING_HUF)
    expires_at_iso: Optional[str] = Field(default=None, max_length=64)
    affiliate_url: str = Field(default="https://www.google.hu", max_length=500)


class ImportFeedRequest(BaseModel):
    network: Literal["dognet", "awin", "cj"]
    items: list[FeedCouponItem] = Field(default_factory=list, max_length=500)


class RedemptionRequest(BaseModel):
    device_id: str = Field(min_length=1, max_length=128)
    coupon_id: str = Field(min_length=1, max_length=120)
    store_name: str = Field(min_length=1, max_length=120)
    coupon_code: str = Field(min_length=1, max_length=64)
    saved_huf: int = Field(ge=0, le=MAX_SINGLE_SAVING_HUF)


@app.get("/health")
def health():
    conn = _conn()
    try:
        cur = conn.cursor()
        stores_count = cur.execute("SELECT COUNT(*) FROM stores").fetchone()[0]
        malls_count = cur.execute("SELECT COUNT(*) FROM malls").fetchone()[0]
        online_coupons_count = cur.execute("SELECT COUNT(*) FROM online_coupons").fetchone()[0]
        return {
            "status": "ok",
            "stores_count": stores_count,
            "malls_count": malls_count,
            "online_coupons_count": online_coupons_count,
        }
    finally:
        conn.close()


@app.get("/api/v1/malls")
def list_malls():
    conn = _conn()
    try:
        cur = conn.cursor()
        malls = cur.execute("SELECT * FROM malls ORDER BY name ASC").fetchall()
        stores = cur.execute("SELECT id, mall_id FROM stores").fetchall()
        coupon_counts = dict(
            cur.execute(
                "SELECT store_id, COUNT(*) AS cnt FROM store_coupons GROUP BY store_id"
            ).fetchall()
        )
        result = []
        for mall in malls:
            mall_stores = [s for s in stores if s["mall_id"] == mall["id"]]
            stores_with_coupons = sum(
                1 for s in mall_stores if coupon_counts.get(s["id"], 0) > 0
            )
            total_active_coupons = sum(coupon_counts.get(s["id"], 0) for s in mall_stores)
            item = dict(mall)
            item["total_stores"] = len(mall_stores)
            item["stores_with_coupons"] = stores_with_coupons
            item["total_active_coupons"] = total_active_coupons
            result.append(item)
        return {"malls": result}
    finally:
        conn.close()


@app.get("/api/v1/stores/nearby")
def get_nearby_stores(
    lat: float = Query(47.5136),
    lng: float = Query(19.0599),
    radius_m: int = Query(150, ge=25, le=2000),
    limit: int = Query(18, ge=1, le=200),
):
    effective_limit = max(1, min(limit, MAX_GEOFENCE_LIMIT))
    conn = _conn()
    try:
        cur = conn.cursor()
        store_rows = cur.execute("SELECT * FROM stores").fetchall()
        coupon_rows = cur.execute("SELECT * FROM store_coupons").fetchall()
        coupons_by_store: dict[str, list[dict]] = {}
        for cr in coupon_rows:
            coupons_by_store.setdefault(cr["store_id"], []).append(dict(cr))

        enriched_stores = []
        for sr in store_rows:
            dist = haversine_meters(lat, lng, float(sr["lat"]), float(sr["lng"]))
            sc_list = coupons_by_store.get(sr["id"], [])
            store_dict = dict(sr)
            store_dict["coupons"] = sc_list
            store_dict["distance_meters"] = dist
            store_dict["inside_zone"] = dist <= radius_m
            store_dict["has_coupons"] = len(sc_list) > 0
            enriched_stores.append(store_dict)

        enriched_stores.sort(key=lambda item: item["distance_meters"])
        capped_stores = enriched_stores[:effective_limit]

        # Mall summary evaluation
        mall_rows = cur.execute("SELECT * FROM malls").fetchall()
        active_mall = None
        min_mall_dist = 10**9
        for mr in mall_rows:
            m_dist = haversine_meters(lat, lng, float(mr["lat"]), float(mr["lng"]))
            if m_dist <= int(mr["radius_m"]) and m_dist < min_mall_dist:
                min_mall_dist = m_dist
                active_mall = (mr, m_dist)

        mall_summary = None
        if active_mall is not None:
            mr, m_dist = active_mall
            mall_stores = [s for s in enriched_stores if s.get("mall_id") == mr["id"]]
            stores_with_coupons = [s for s in mall_stores if s["has_coupons"]]
            total_active_coupons = sum(len(s["coupons"]) for s in mall_stores)
            top_stores = [
                {
                    "store_id": s["id"],
                    "store_name": s["name"],
                    "coupon_count": len(s["coupons"]),
                    "top_badge": s["coupons"][0]["discount_badge"] if s["coupons"] else "",
                }
                for s in stores_with_coupons
            ]
            mall_summary = {
                "mall_id": mr["id"],
                "mall_name": mr["name"],
                "distance_meters": m_dist,
                "total_stores": len(mall_stores),
                "stores_with_coupons": len(stores_with_coupons),
                "total_active_coupons": total_active_coupons,
                "headline": (
                    f"{mr['name']}: {len(stores_with_coupons)} üzletben "
                    f"{total_active_coupons} aktív kupon!"
                ),
                "top_stores": top_stores,
            }

        return {
            "user_coords": {"lat": lat, "lng": lng},
            "radius_m": radius_m,
            "limit_applied": effective_limit,
            "mall_summary": mall_summary,
            "stores": capped_stores,
        }
    finally:
        conn.close()


@app.get("/api/v1/online-coupons")
def list_online_coupons(
    category: str = Query(""),
    q: str = Query(""),
    min_trust: int = Query(0, ge=0, le=100),
):
    conn = _conn()
    try:
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT * FROM online_coupons ORDER BY verified_at_iso DESC"
        ).fetchall()
        items = [_format_online_coupon(r) for r in rows]

        cat_filter = category.strip()
        q_filter = q.strip().lower()
        filtered = []
        for item in items:
            if cat_filter and cat_filter != "Mind" and item["category"] != cat_filter:
                continue
            if item["trust_score"] < min_trust:
                continue
            if q_filter:
                haystack = (
                    f"{item['store_name']} {item['title']} {item['code']}".lower()
                )
                if q_filter not in haystack:
                    continue
            filtered.append(item)

        return {
            "count": len(filtered),
            "synced_at_iso": _utc_now_iso(),
            "coupons": filtered,
        }
    finally:
        conn.close()


@app.post("/api/v1/online-coupons/{coupon_id}/vote")
def vote_online_coupon(
    coupon_id: str,
    req: VoteRequest,
    request: Request,
    x_device_id: Optional[str] = Header(default=None),
):
    _enforce_write_rate_limit(request, scope="vote")
    conn = _conn()
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT * FROM online_coupons WHERE id = ?", (coupon_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Coupon not found")

        works = int(row["works_count"]) + (1 if req.worked else 0)
        failed = int(row["failed_count"]) + (0 if req.worked else 1)
        now_iso = _utc_now_iso()

        cur.execute(
            """
            UPDATE online_coupons
            SET works_count = ?, failed_count = ?, verified_at_iso = ?
            WHERE id = ?
            """,
            (works, failed, now_iso, coupon_id),
        )

        xp_awarded = 0
        if req.device_id and req.device_id.strip():
            verified_device_id = _require_matching_device(req.device_id, x_device_id)
            xp_awarded = 15
            _upsert_user_stats_delta(
                cur,
                verified_device_id,
                xp_delta=xp_awarded,
                votes_delta=1,
            )

        updated_row = cur.execute(
            "SELECT * FROM online_coupons WHERE id = ?", (coupon_id,)
        ).fetchone()
        conn.commit()
        return {
            "coupon": _format_online_coupon(updated_row),
            "xp_awarded": xp_awarded,
        }
    finally:
        conn.close()


@app.post("/api/v1/online-coupons", status_code=201)
def create_online_coupon(
    req: CreateCouponRequest,
    request: Request,
    x_device_id: Optional[str] = Header(default=None),
):
    _enforce_write_rate_limit(request, scope="create_coupon")
    store_name = req.store_name.strip()
    title = req.title.strip()
    code = req.code.strip().upper()
    if not store_name or not title or not code:
        raise HTTPException(
            status_code=422, detail="store_name, title, and code must be non-empty"
        )

    verified_device_id: Optional[str] = None
    if req.device_id and req.device_id.strip():
        verified_device_id = _require_matching_device(req.device_id, x_device_id)

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    expires_iso = (now + timedelta(days=14)).isoformat()
    coupon_id = f"custom-{int(now.timestamp() * 1000)}"

    conn = _conn()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO online_coupons
            (id, store_name, category, discount_label, title, code, min_spend_huf,
             estimated_saving_huf, verified_at_iso, expires_at_iso, works_count,
             failed_count, affiliate_url, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, 'community')
            """,
            (
                coupon_id,
                store_name,
                req.category.strip() or "Elektronika",
                req.discount_label.strip() or "KUPON",
                title,
                code,
                max(0, req.min_spend_huf),
                max(0, req.estimated_saving_huf),
                now_iso,
                expires_iso,
                req.affiliate_url.strip() or "https://www.google.hu",
            ),
        )

        xp_awarded = 0
        if verified_device_id:
            xp_awarded = 50
            _upsert_user_stats_delta(
                cur,
                verified_device_id,
                xp_delta=xp_awarded,
                submissions_delta=1,
            )

        created = cur.execute(
            "SELECT * FROM online_coupons WHERE id = ?", (coupon_id,)
        ).fetchone()
        conn.commit()
        return {
            "coupon": _format_online_coupon(created),
            "xp_awarded": xp_awarded,
        }
    finally:
        conn.close()


@app.post("/api/v1/coupons/import-feed")
def import_affiliate_feed(
    req: ImportFeedRequest,
    request: Request,
    x_admin_key: Optional[str] = Header(default=None),
):
    _enforce_write_rate_limit(request, scope="admin_import")
    required_key = os.environ.get("KUPONGO_ADMIN_KEY", "").strip()
    if not required_key:
        raise HTTPException(
            status_code=503,
            detail="Admin feed import is disabled: KUPONGO_ADMIN_KEY is not configured",
        )
    if not x_admin_key or not hmac.compare_digest(x_admin_key.strip(), required_key):
        raise HTTPException(status_code=403, detail="Invalid or missing X-Admin-Key")

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    default_expires = (now + timedelta(days=14)).isoformat()

    conn = _conn()
    try:
        cur = conn.cursor()
        inserted = 0
        updated = 0
        for idx, item in enumerate(req.items):
            clean_code = item.code.strip().upper()
            if not clean_code or not item.store_name.strip() or not item.title.strip():
                continue
            expires_iso = (
                item.expires_at_iso.strip()
                if item.expires_at_iso and item.expires_at_iso.strip()
                else default_expires
            )
            existing = cur.execute(
                "SELECT id FROM online_coupons WHERE source = ? AND code = ?",
                (req.network, clean_code),
            ).fetchone()
            if existing is not None:
                cur.execute(
                    """
                    UPDATE online_coupons
                    SET store_name = ?, category = ?, discount_label = ?, title = ?,
                        min_spend_huf = ?, estimated_saving_huf = ?, verified_at_iso = ?,
                        expires_at_iso = ?, affiliate_url = ?
                    WHERE id = ?
                    """,
                    (
                        item.store_name.strip(),
                        item.category.strip() or "Elektronika",
                        item.discount_label.strip() or "KUPON",
                        item.title.strip(),
                        max(0, item.min_spend_huf),
                        max(0, item.estimated_saving_huf),
                        now_iso,
                        expires_iso,
                        item.affiliate_url.strip() or "https://www.google.hu",
                        existing["id"],
                    ),
                )
                updated += 1
            else:
                cid = (
                    f"{req.network}-{item.external_id.strip()}"
                    if item.external_id and item.external_id.strip()
                    else f"{req.network}-{clean_code.lower()}-{idx}"
                )
                cur.execute(
                    """
                    INSERT INTO online_coupons
                    (id, store_name, category, discount_label, title, code, min_spend_huf,
                     estimated_saving_huf, verified_at_iso, expires_at_iso, works_count,
                     failed_count, affiliate_url, source)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)
                    """,
                    (
                        cid,
                        item.store_name.strip(),
                        item.category.strip() or "Elektronika",
                        item.discount_label.strip() or "KUPON",
                        item.title.strip(),
                        clean_code,
                        max(0, item.min_spend_huf),
                        max(0, item.estimated_saving_huf),
                        now_iso,
                        expires_iso,
                        item.affiliate_url.strip() or "https://www.google.hu",
                        req.network,
                    ),
                )
                inserted += 1

        total = cur.execute("SELECT COUNT(*) FROM online_coupons").fetchone()[0]
        conn.commit()
        return {
            "network": req.network,
            "inserted": inserted,
            "updated": updated,
            "total": total,
        }
    finally:
        conn.close()


@app.post("/api/v1/redemptions")
def record_redemption(
    req: RedemptionRequest,
    request: Request,
    x_device_id: Optional[str] = Header(default=None),
):
    _enforce_write_rate_limit(request, scope="redemption")
    device_id = _require_matching_device(req.device_id, x_device_id)

    now_iso = _utc_now_iso()
    xp_awarded = 40

    conn = _conn()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO redemptions
            (device_id, coupon_id, store_name, coupon_code, saved_huf, xp_awarded, created_at_iso)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                device_id,
                req.coupon_id.strip(),
                req.store_name.strip(),
                req.coupon_code.strip().upper(),
                max(0, req.saved_huf),
                xp_awarded,
                now_iso,
            ),
        )
        redemption_id = cur.lastrowid
        stats = _upsert_user_stats_delta(
            cur,
            device_id,
            saved_huf_delta=req.saved_huf,
            xp_delta=xp_awarded,
            redemptions_delta=1,
        )
        redemption_row = cur.execute(
            "SELECT * FROM redemptions WHERE id = ?", (redemption_id,)
        ).fetchone()
        conn.commit()
        return {
            "redemption": dict(redemption_row),
            "stats": stats,
        }
    finally:
        conn.close()


@app.get("/api/v1/stats/{device_id}")
def get_user_stats(
    device_id: str,
    x_device_id: Optional[str] = Header(default=None),
):
    clean_device_id = _require_matching_device(device_id, x_device_id)
    conn = _conn()
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT * FROM user_stats WHERE device_id = ?", (clean_device_id,)
        ).fetchone()
        if row is None:
            stats = _format_stats_row(None, cur)
            stats["device_id"] = clean_device_id
            return stats
        return _format_stats_row(row, cur)
    finally:
        conn.close()


@app.get("/api/v1/wallet-pass/{store_id}")
def get_wallet_pass_for_store(store_id: str):
    conn = _conn()
    try:
        cur = conn.cursor()
        store = cur.execute(
            "SELECT * FROM stores WHERE id = ?", (store_id.strip(),)
        ).fetchone()
        if store is None:
            raise HTTPException(status_code=404, detail="Store not found")

        coupons = [
            dict(r)
            for r in cur.execute(
                "SELECT * FROM store_coupons WHERE store_id = ?", (store["id"],)
            ).fetchall()
        ]
        has_coupons = len(coupons) > 0
        top = coupons[0] if has_coupons else None
        relevant_text = (
            f"KUPONGO: {store['name']} · {top['discount_badge']} ({top['code']})"
            if top
            else f"KUPONGO: {store['name']} · Nincs aktív kupon"
        )
        raw_barcode = (top["barcode_digits"] or "").strip() if top else ""
        barcode_val = raw_barcode or (top["code"] if top else store["id"].upper())

        apple_pkpass = {
            "formatVersion": 1,
            "passTypeIdentifier": "pass.hu.kupongo.store",
            "serialNumber": f"kupongo-{store['id']}",
            "organizationName": "Kupongo",
            "description": f"Kupongo — {store['name']}",
            "backgroundColor": "rgb(13, 11, 26)",
            "foregroundColor": "rgb(255, 247, 250)",
            "labelColor": "rgb(20, 241, 217)",
            "relevantLocations": [
                {
                    "latitude": float(store["lat"]),
                    "longitude": float(store["lng"]),
                    "relevantText": relevant_text,
                }
            ],
            "barcodes": [
                {
                    "format": "PKBarcodeFormatCode128",
                    "message": barcode_val,
                    "messageEncoding": "iso-8859-1",
                    "altText": top["code"] if top else "KUPONGO",
                }
            ],
            "storeCard": {
                "headerFields": [
                    {
                        "key": "status",
                        "label": "ÁLLAPOT",
                        "value": f"{len(coupons)} KUPON" if has_coupons else "NINCS",
                    }
                ],
                "primaryFields": [
                    {
                        "key": "headline",
                        "label": store["mall_name"],
                        "value": top["discount_badge"] if top else "Nincs akció",
                    }
                ],
                "secondaryFields": [
                    {
                        "key": "code",
                        "label": "KUPONKÓD",
                        "value": top["code"] if top else "-",
                    },
                    {
                        "key": "expires",
                        "label": "ÉRVÉNYES",
                        "value": top["expires_label"] if top else "-",
                    },
                ],
            },
        }

        google_wallet = {
            "id": f"hu.kupongo.{store['id']}",
            "issuerName": "Kupongo",
            "programName": store["name"],
            "state": "ACTIVE",
            "hexBackgroundColor": "#0D0B1A",
            "locations": [
                {
                    "latitude": float(store["lat"]),
                    "longitude": float(store["lng"]),
                }
            ],
            "barcode": {
                "type": "CODE_128",
                "value": barcode_val,
                "alternateText": top["code"] if top else store["name"],
            },
        }

        return {
            "store_id": store["id"],
            "store_name": store["name"],
            "has_coupons": has_coupons,
            "apple_pkpass": apple_pkpass,
            "google_wallet": google_wallet,
        }
    finally:
        conn.close()

