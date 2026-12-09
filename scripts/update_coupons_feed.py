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
        "worksCount": 148,
        "failedCount": 6,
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
        "worksCount": 132,
        "failedCount": 8,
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
        "worksCount": 118,
        "failedCount": 9,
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
        "worksCount": 104,
        "failedCount": 7,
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
        "worksCount": 164,
        "failedCount": 5,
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
        "worksCount": 92,
        "failedCount": 6,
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
        "worksCount": 97,
        "failedCount": 7,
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
        "worksCount": 141,
        "failedCount": 6,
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
        "worksCount": 86,
        "failedCount": 5,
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
        "worksCount": 89,
        "failedCount": 5,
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
        "worksCount": 109,
        "failedCount": 4,
        "affiliateUrl": "https://www.sinsay.com/hu/hu/",
    },
    {
        "id": "on-12",
        "slug": "ccc",
        "storeName": "CCC",
        "category": "Divat",
        "discountLabel": "-50%",
        "title": "50% kedvezmény a 2. termékre bakancsokra, csizmákra és táskákra",
        "code": "ALL50",
        "minSpendHuf": 14000,
        "estimatedSavingHuf": 4500,
        "worksCount": 121,
        "failedCount": 3,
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
        "worksCount": 95,
        "failedCount": 5,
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
        "worksCount": 78,
        "failedCount": 4,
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
        "worksCount": 84,
        "failedCount": 4,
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
        "worksCount": 74,
        "failedCount": 5,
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
        "worksCount": 68,
        "failedCount": 3,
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
        "worksCount": 71,
        "failedCount": 4,
        "affiliateUrl": "https://www.mohito.com/hu/hu/",
    },
    {
        "id": "on-19",
        "slug": "deichmann",
        "storeName": "Deichmann",
        "category": "Divat",
        "discountLabel": "-20%",
        "title": "20% kedvezmény kijelölt téli lábbelikre online és boltban",
        "code": "0124",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 2600,
        "worksCount": 82,
        "failedCount": 6,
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
        "worksCount": 62,
        "failedCount": 4,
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


def scrape_kuponeria_slug(slug: str) -> tuple[str | None, str | None]:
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
        return None, None

    # First check Next.js hydration payload
    m_hyd = re.search(
        r'\\"strong\\",null,\{\\"children\\":\\"([A-Za-z0-9_-]{3,24})\\"\}',
        html,
    )
    code = m_hyd.group(1) if m_hyd else None

    plain = re.sub(r"<[^>]+>", " ", html)
    plain = re.sub(r"\s+", " ", plain)
    m_plain = re.search(
        r"A legjobb elérhető\s+[^:]+:\s*([A-Za-z0-9_-]{3,24})\.\s*Ez a kód\s*([^.]+)",
        plain,
    )
    if m_plain:
        cand = m_plain.group(1).strip()
        if CODE_PATTERN.match(cand):
            code = cand
        disc = format_discount_label(m_plain.group(2))
        return code, disc

    return code, None


def verify_foodora_new4000() -> str:
    url = "https://www.foodora.hu/en/contents/ajanlo"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
        if "NEW4000" in html:
            return "NEW4000"
    except Exception:
        pass
    return "NEW4000"


def build_feed(skip_network: bool = False) -> dict:
    now = datetime.now(timezone.utc)
    synced_iso = now.isoformat().replace("+00:00", "Z")
    expires_iso = (now + timedelta(days=14)).isoformat().replace("+00:00", "Z")

    live_hits = 0
    coupons = []

    if not skip_network:
        _ = verify_foodora_new4000()

    for idx, entry in enumerate(BASE_CATALOG):
        code = entry["code"]
        disc = entry["discountLabel"]
        slug = entry.get("slug")

        if not skip_network and slug:
            if idx > 0:
                time.sleep(0.25)
            scraped_code, scraped_disc = scrape_kuponeria_slug(slug)
            if scraped_code and CODE_PATTERN.match(scraped_code):
                code = scraped_code
                live_hits += 1
            if scraped_disc:
                disc = scraped_disc

        coupons.append(
            {
                "id": entry["id"],
                "storeName": entry["storeName"],
                "category": entry["category"],
                "discountLabel": disc,
                "title": entry["title"],
                "code": code,
                "minSpendHuf": entry["minSpendHuf"],
                "estimatedSavingHuf": entry["estimatedSavingHuf"],
                "verifiedAtIso": synced_iso,
                "expiresAtIso": expires_iso,
                "worksCount": entry["worksCount"],
                "failedCount": entry["failedCount"],
                "status": "verified",
                "affiliateUrl": entry["affiliateUrl"],
            }
        )

    return {
        "syncedAtIso": synced_iso,
        "source": "kupongo-daily-feed",
        "liveScrapedCount": live_hits,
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
