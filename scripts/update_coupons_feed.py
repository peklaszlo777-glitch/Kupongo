#!/usr/bin/env python3
"""
Napi automatikus magyar kupon-frissítő a Kupongo PWA számára.
Frissíti a verified online kuponokat nyilvános magyar forrásokból (Kuponeria, Foodora),
majd a GitHub Pages `dist/coupons-feed.json` (és opcionálisan `public/coupons-feed.json`)
végpontra írja az eredményt, hogy a kliens friss kuponokkal szinkronizáljon.
"""

from __future__ import annotations

import argparse
import json
import re
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_CATALOG = [
    {
        "id": "on-1",
        "slug": "alza",
        "storeName": "Alza.hu",
        "category": "Elektronika",
        "discountLabel": "-10%",
        "title": "10% Alza Napok kedvezmény kijelölt műszaki cikkekre",
        "code": "ALZANAPOK",
        "minSpendHuf": 20000,
        "estimatedSavingHuf": 3500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.alza.hu",
    },
    {
        "id": "on-2",
        "slug": "notino",
        "storeName": "Notino.hu",
        "category": "Szépség & Drogéria",
        "discountLabel": "-30%",
        "title": "Akár 30% kedvezmény parfümökre és szépségápolásra",
        "code": "spring",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 3600,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.notino.hu",
    },
    {
        "id": "on-3",
        "slug": "emag",
        "storeName": "eMAG.hu",
        "category": "Elektronika",
        "discountLabel": "-20%",
        "title": "20% szezonális kedvezmény kijelölt eMAG termékekre",
        "code": "szezon20",
        "minSpendHuf": 15000,
        "estimatedSavingHuf": 3200,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.emag.hu",
    },
    {
        "id": "on-4",
        "slug": "wolt",
        "storeName": "Wolt",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-2 000 Ft",
        "title": "€5 (~2 000 Ft) kedvezmény Wolt éttermi és bolti rendelésre",
        "code": "7C8V6BC",
        "minSpendHuf": 4000,
        "estimatedSavingHuf": 2000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://wolt.com/hu/hun",
    },
    {
        "id": "on-5",
        "slug": None,
        "storeName": "foodora",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-80%",
        "title": "80% kedvezmény (max. 4 000 Ft) első foodora app rendelésre",
        "code": "NEW4000",
        "minSpendHuf": 5000,
        "estimatedSavingHuf": 4000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.foodora.hu",
    },
    {
        "id": "on-6",
        "slug": "mediamarkt",
        "storeName": "MediaMarkt",
        "category": "Elektronika",
        "discountLabel": "-1 000 Ft",
        "title": "1 000 Ft online kupon Tefal konyhai termékekre + ingyenes szállítás",
        "code": "MMTEFAL1000ONL",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 1500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.mediamarkt.hu",
    },
    {
        "id": "on-7",
        "slug": "zalando",
        "storeName": "Zalando",
        "category": "Divat",
        "discountLabel": "-15%",
        "title": "15% kedvezmény téli ruházatra és lábbelikre",
        "code": "15SPOOKY",
        "minSpendHuf": 15000,
        "estimatedSavingHuf": 2700,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.zalando.hu",
    },
    {
        "id": "on-8",
        "slug": "kifli",
        "storeName": "Kifli.hu",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-4 000 Ft",
        "title": "4 000 Ft kedvezmény online nagybevásárlásra a Kifli.hu-n",
        "code": "anyasutfoz4000",
        "minSpendHuf": 15000,
        "estimatedSavingHuf": 4000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.kifli.hu",
    },
    {
        "id": "on-9",
        "slug": "modivo",
        "storeName": "MODIVO",
        "category": "Divat",
        "discountLabel": "-3 500 Ft",
        "title": "3 500 Ft kedvezmény a MODIVO applikációban prémium márkákra",
        "code": "MYAPP",
        "minSpendHuf": 25000,
        "estimatedSavingHuf": 3500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://modivo.hu",
    },
    {
        "id": "on-10",
        "slug": "ecipo",
        "storeName": "ecipo.hu",
        "category": "Divat",
        "discountLabel": "-3 500 Ft",
        "title": "3 500 Ft appos kupon téli cipőkre és táskákra",
        "code": "MYAPP",
        "minSpendHuf": 22000,
        "estimatedSavingHuf": 3500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.ecipo.hu",
    },
    {
        "id": "on-11",
        "slug": "sinsay",
        "storeName": "Sinsay",
        "category": "Divat",
        "discountLabel": "-27%",
        "title": "27% kedvezmény a második termékre és ünnepi ruházatra",
        "code": "SECOND27",
        "minSpendHuf": 8000,
        "estimatedSavingHuf": 2100,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.sinsay.com/hu/hu/",
    },
    {
        "id": "on-12",
        "slug": "ccc",
        "storeName": "CCC",
        "category": "Divat",
        "discountLabel": "-20%",
        "title": "20% kedvezmény cipőkre és táskákra 16 995 Ft felett (MODIVOclub)",
        "code": "MODIVOCLUB",
        "minSpendHuf": 16995,
        "estimatedSavingHuf": 3400,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://ccc.eu/hu",
    },
    {
        "id": "on-13",
        "slug": "douglas",
        "storeName": "Douglas",
        "category": "Szépség & Drogéria",
        "discountLabel": "-20%",
        "title": "20% karácsonyi kupon parfümökre és ajándékszettekre",
        "code": "XMAS20",
        "minSpendHuf": 18000,
        "estimatedSavingHuf": 3800,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.douglas.hu",
    },
    {
        "id": "on-14",
        "slug": None,
        "storeName": "Mömax",
        "category": "Sport & Otthon",
        "discountLabel": "-30%",
        "title": "30% kedvezmény karácsonyi dekorációra, textilekre és világításra",
        "code": "KARI2630",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 3900,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.moemax.hu",
    },
    {
        "id": "on-15",
        "slug": "libri",
        "storeName": "Libri",
        "category": "Sport & Otthon",
        "discountLabel": "-10%",
        "title": "10% ünnepi online kupon könyvekre és ajándékokra",
        "code": "XMASTV10",
        "minSpendHuf": 5000,
        "estimatedSavingHuf": 900,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.libri.hu",
    },
    {
        "id": "on-16",
        "slug": "answear",
        "storeName": "Answear.hu",
        "category": "Divat",
        "discountLabel": "-20%",
        "title": "20% ünnepi extra kedvezmény kijelölt divatmárkákra",
        "code": "FEST",
        "minSpendHuf": 20000,
        "estimatedSavingHuf": 4000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://answear.hu",
    },
    {
        "id": "on-17",
        "slug": "cropp",
        "storeName": "Cropp",
        "category": "Divat",
        "discountLabel": "-30%",
        "title": "30% szezonális kedvezmény teljes téli utcai kollekcióra",
        "code": "MAGICALCODE30",
        "minSpendHuf": 9000,
        "estimatedSavingHuf": 2900,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.cropp.com/hu/hu/",
    },
    {
        "id": "on-18",
        "slug": "mohito",
        "storeName": "Mohito",
        "category": "Divat",
        "discountLabel": "-25%",
        "title": "25% extra kupon alkalmi ruhákra és kabátokra",
        "code": "EXTRA25",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 2800,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.mohito.com/hu/hu/",
    },
    {
        "id": "on-19",
        "slug": "deichmann",
        "storeName": "Deichmann",
        "category": "Divat",
        "discountLabel": "-20%",
        "title": "20% online webshop kupon kijelölt téli lábbelikre",
        "code": "0124",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 2600,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.deichmann.com/hu-hu/",
    },
    {
        "id": "on-20",
        "slug": "dyson",
        "storeName": "Dyson",
        "category": "Elektronika",
        "discountLabel": "-10%",
        "title": "10% hivatalos webshop kupon Dyson porszívókra és hajformázókra",
        "code": "DYSON10SHINE",
        "minSpendHuf": 100000,
        "estimatedSavingHuf": 15000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.dyson.hu",
    },
]

CODE_PATTERN = re.compile(r"^[A-Za-z0-9_-]{3,24}$")


def format_discount_label(raw_desc: str) -> str | None:
    m_pct = re.search(r"(\d+)\s*%", raw_desc)
    if m_pct:
        return f"-{m_pct.group(1)}%"
    m_ft = re.search(r"(\d[\d\s\xa0]*)\s*Ft", raw_desc)
    if m_ft:
        num = re.sub(r"\s+", " ", m_ft.group(1)).strip()
        return f"-{num} Ft"
    return None


def extract_latest_valid_through(html: str, now: datetime) -> tuple[str | None, bool]:
    """Return (latest future ISO validThrough, had_any_date) from kuponeria.hu JSON-LD."""
    raw_dates = re.findall(r'"validThrough"\s*:\s*"([^"]+)"', html)
    if not raw_dates:
        return None, False

    future_dates: list[datetime] = []
    for raw in raw_dates:
        try:
            dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            continue
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        if dt > now:
            future_dates.append(dt)

    if not future_dates:
        return None, True

    latest = max(future_dates)
    return latest.isoformat().replace("+00:00", "Z"), True


def scrape_kuponeria_slug(slug: str, now: datetime) -> tuple[str | None, str | None, str | None, bool]:
    url = f"https://www.kuponeria.hu/kuponok/{slug}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            )
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
    except Exception:
        return None, None, None, False

    valid_through_iso, had_dates = extract_latest_valid_through(html, now)
    if had_dates and not valid_through_iso:
        # All structured offers on the merchant page are already expired.
        return None, None, None, True

    # First check Next.js hydration payload
    m_hyd = re.search(
        r'\\"strong\\",null,\{\\"children\\":\\"([A-Za-z0-9_-]{3,24})\\"\}',
        html,
    )
    code = m_hyd.group(1) if m_hyd else None

    plain = re.sub(r"<[^>]+>", " ", html)
    plain = re.sub(r"\s+", " ", plain)
    m_plain = re.search(
        r"A legjobb elérhető\s+[^:]+:\s*([A-Za-z0-9_-]{3,24})\s*\.\s*Ez a kód\s*([^.]+)",
        plain,
    )
    if m_plain:
        cand = m_plain.group(1).strip()
        if CODE_PATTERN.match(cand):
            code = cand
        disc = format_discount_label(m_plain.group(2))
        return code, disc, valid_through_iso, False

    return code, None, valid_through_iso, False


def verify_foodora_new4000() -> bool:
    url = "https://www.foodora.hu/en/contents/ajanlo"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
        return "NEW4000" in html
    except Exception:
        return False


def build_feed(skip_network: bool = False) -> dict:
    now = datetime.now(timezone.utc)
    synced_iso = now.isoformat().replace("+00:00", "Z")
    default_expires_iso = (now + timedelta(days=14)).isoformat().replace("+00:00", "Z")

    live_hits = 0
    skipped_unverified = 0
    coupons = []

    foodora_verified = True if skip_network else verify_foodora_new4000()

    for idx, entry in enumerate(BASE_CATALOG):
        code = entry["code"]
        disc = entry["discountLabel"]
        title = entry["title"]
        min_spend = entry["minSpendHuf"]
        slug = entry.get("slug")
        item_expires_iso = default_expires_iso
        source_label = "Alapértelmezett lista"

        if not skip_network:
            if entry["id"] == "on-5":
                if not foodora_verified:
                    skipped_unverified += 1
                    continue
                source_label = "foodora.hu"
                live_hits += 1
            elif slug:
                if idx > 0:
                    time.sleep(0.25)
                scraped_code, scraped_disc, valid_through_iso, all_expired = (
                    scrape_kuponeria_slug(slug, now)
                )
                if all_expired or not (scraped_code and CODE_PATTERN.match(scraped_code)):
                    skipped_unverified += 1
                    continue
                rotated = scraped_code.lower() != entry["code"].lower()
                code = scraped_code
                source_label = "kuponeria.hu"
                live_hits += 1
                if scraped_disc:
                    disc = scraped_disc
                if rotated or scraped_disc:
                    article = "az" if entry["storeName"][:1].lower() in "aáeéiíoóöőuúüű" else "a"
                    if scraped_disc:
                        clean_disc = disc.lstrip("-")
                        title = (
                            f"{clean_disc} kedvezmény {article} {entry['storeName']} "
                            f"webáruházban ({code} kóddal)"
                        )
                    else:
                        disc = "KUPON"
                        title = (
                            f"Ellenőrzött kuponkód {article} {entry['storeName']} "
                            f"webáruházban ({code})"
                        )
                if rotated:
                    min_spend = 0
                if valid_through_iso:
                    item_expires_iso = valid_through_iso
            else:
                # Without a live verification source, do not stamp a coupon as freshly verified.
                skipped_unverified += 1
                continue

        coupons.append(
            {
                "id": entry["id"],
                "storeName": entry["storeName"],
                "category": entry["category"],
                "discountLabel": disc,
                "title": title,
                "code": code,
                "minSpendHuf": min_spend,
                "estimatedSavingHuf": entry["estimatedSavingHuf"],
                "verifiedAtIso": synced_iso,
                "expiresAtIso": item_expires_iso,
                "worksCount": 0,
                "failedCount": 0,
                "status": "verified",
                "affiliateUrl": entry["affiliateUrl"],
                "sourceLabel": source_label,
            }
        )

    return {
        "syncedAtIso": synced_iso,
        "source": "kupongo-daily-feed",
        "liveScrapedCount": live_hits,
        "skippedUnverifiedCount": skipped_unverified,
        "count": len(coupons),
        "coupons": coupons,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--out",
        nargs="+",
        default=["public/coupons-feed.json"],
        help="Output JSON paths",
    )
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Skip live HTTP scraping and write curated verified feed immediately",
    )
    args = parser.parse_args()

    payload = build_feed(skip_network=args.offline)
    raw = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"

    for out in args.out:
        path = Path(out)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(raw, encoding="utf-8")
        print(
            f"Wrote {out} ({payload['count']} coupons, liveScraped={payload['liveScrapedCount']})"
        )


if __name__ == "__main__":
    main()
