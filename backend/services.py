from __future__ import annotations

import math
from datetime import datetime, timezone


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
    radius_m = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return int(round(radius_m * c))


def compute_trust_score(works_count: int, failed_count: int) -> int:
    total = works_count + failed_count
    if total <= 0:
        return 100
    return int(round((works_count / total) * 100.0))


def compute_coupon_status(
    expires_at_iso: str, works_count: int, failed_count: int
) -> str:
    now = datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(expires_at_iso.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        if parsed < now:
            return "expired"
    except ValueError:
        pass

    trust = compute_trust_score(works_count, failed_count)
    return "warning" if trust < 75 else "verified"


def compute_vice_rank(xp: int) -> dict[str, int | str]:
    safe_xp = max(0, int(xp))
    if safe_xp < 200:
        progress = int(round((safe_xp / 200.0) * 100))
        return {
            "level": 1,
            "title": "Utca Újonca",
            "next_level_xp": 200,
            "progress_pct": min(100, max(0, progress)),
        }
    if safe_xp < 500:
        progress = int(round(((safe_xp - 200) / 300.0) * 100))
        return {
            "level": 2,
            "title": "Kupon Vadász",
            "next_level_xp": 500,
            "progress_pct": min(100, max(0, progress)),
        }
    if safe_xp < 1000:
        progress = int(round(((safe_xp - 500) / 500.0) * 100))
        return {
            "level": 3,
            "title": "Pláza Fantom",
            "next_level_xp": 1000,
            "progress_pct": min(100, max(0, progress)),
        }
    if safe_xp < 2000:
        progress = int(round(((safe_xp - 1000) / 1000.0) * 100))
        return {
            "level": 4,
            "title": "Vice Mester",
            "next_level_xp": 2000,
            "progress_pct": min(100, max(0, progress)),
        }
    return {
        "level": 5,
        "title": "Kupongo Legenda",
        "next_level_xp": 2000,
        "progress_pct": 100,
    }
