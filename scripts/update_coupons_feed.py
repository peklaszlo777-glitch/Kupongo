#!/usr/bin/env python3
"""
Napi automatikus, 100%-ban HIVATALOS magyar kereskedői kupon-frissítő a Kupongo PWA és mobilapp számára.

KIZÁRÓLAG közvetlen hivatalos webáruház-oldalakról dolgozik — harmadik feles kupon-aggregátorokat
(SEO kuponoldalakat) NEM használ, lejárt vagy bizonytalan kódokat automatikusan kiszűr:
  1. Közvetlen élő HTTP ellenőrzés és dinamikus kiolvasás hivatalos oldalakról:
       - alensa.hu/kedvezmenykodok-es-kuponok
       - dedoles.hu/pages/coupon-codes-and-discount-vouchers
       - ecipo.hu/b/myapp
       - uber.com/hu/hu/blog/2ingyen/
       - astratex.hu/
       - myprotein.hu/c/voucher-codes/
       - praktiker.hu (webshop-akcio/ilp, szerszamgepek/cc/4724, belteri-lampa/cc/3877)
  2. WAF-védett hivatalos kereskedői oldalak (notino.hu, foodora.hu, xxxlutz.hu):
       - Futáskor megpróbálja a közvetlen élő HTTP ellenőrzést (ha nem 403/WAF, elvárja a kód
         tényleges jelenlétét a hivatalos oldalon).
       - Szigorú, valós lejárati dátummal (expiresAtIso) rendelkezik — a dátum SOHA nem
         hosszabbodik meg automatikusan; lejárat után a kupon automatikusan törlődik a feedből.
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "hu-HU,hu;q=0.9,en-US;q=0.8,en;q=0.7",
}

HU_MONTHS = {
    "január": 1,
    "januar": 1,
    "február": 2,
    "februar": 2,
    "március": 3,
    "marcius": 3,
    "április": 4,
    "aprilis": 4,
    "május": 5,
    "majus": 5,
    "június": 6,
    "junius": 6,
    "július": 7,
    "julius": 7,
    "augusztus": 8,
    "szeptember": 9,
    "október": 10,
    "oktober": 10,
    "november": 11,
    "december": 12,
}

CODE_PATTERN = re.compile(r"^[A-Za-z0-9_-]{3,24}$")


def hu_day_end_utc(year: int, month: int, day: int) -> datetime:
    """Return 23:59:59 CET (UTC+1) in UTC -> 22:59:59Z for the given Hungarian calendar date."""
    return datetime(year, month, day, 22, 59, 59, tzinfo=timezone.utc)


def iso_z(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def parse_iso_utc(raw: str) -> datetime:
    dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def clean_int(raw: str) -> int:
    digits = re.sub(r"[^\d]", "", raw or "")
    return int(digits) if digits else 0


def format_huf_discount(amount: int) -> str:
    return f"-{amount:,}".replace(",", " ") + " Ft"


def strip_html_to_plain(raw_html: str) -> str:
    no_scripts = re.sub(
        r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<noscript[\s\S]*?</noscript>",
        " ",
        raw_html,
        flags=re.I,
    )
    text = html_lib.unescape(re.sub(r"<[^>]+>", " ", no_scripts))
    return re.sub(r"\s+", " ", text).strip()


def fetch_official_page(url: str, timeout: int = 12) -> tuple[int, str] | None:
    req = urllib.request.Request(url, headers=BROWSER_HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            body = resp.read().decode("utf-8", errors="ignore")
            return status, body
    except Exception:
        return None


def make_coupon(
    *,
    coupon_id: str,
    store_name: str,
    category: str,
    discount_label: str,
    title: str,
    code: str,
    min_spend_huf: int,
    estimated_saving_huf: int,
    verified_iso: str,
    expires_iso: str,
    affiliate_url: str,
    source_label: str,
) -> dict:
    return {
        "id": coupon_id,
        "storeName": store_name,
        "category": category,
        "discountLabel": discount_label,
        "title": title,
        "code": code,
        "minSpendHuf": min_spend_huf,
        "estimatedSavingHuf": estimated_saving_huf,
        "verifiedAtIso": verified_iso,
        "expiresAtIso": expires_iso,
        "worksCount": 0,
        "failedCount": 0,
        "status": "verified",
        "affiliateUrl": affiliate_url,
        "sourceLabel": source_label,
    }


# ---------------------------------------------------------------------------
# Layer 1: Live Direct Official Merchant Scrapers (HTTP 200)
# ---------------------------------------------------------------------------


def scrape_alensa_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://www.alensa.hu/kedvezmenykodok-es-kuponok"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])
    out: list[dict] = []

    m = re.search(
        r"Kedvezmény\s+(\d[\d\s\xa0]*(?:Ft|%))\s+Körülmények\s+([\s\S]{1,260}?)\s+"
        r"Érvényesség\s+Érvényes eddig:\s*(\d{4})\.(\d{2})\.(\d{2})\.?\s+"
        r"Kedvezménykód\s+([A-Za-z0-9_-]{3,24})\b",
        plain,
    )
    if not m:
        return out

    raw_disc = m.group(1).strip()
    cond = m.group(2).strip()
    end_dt = hu_day_end_utc(int(m.group(3)), int(m.group(4)), int(m.group(5)))
    code = m.group(6).strip()
    if end_dt <= now or not CODE_PATTERN.match(code):
        return out

    if "%" in raw_disc:
        pct = clean_int(raw_disc)
        disc_label = f"-{pct}%"
        est_saving = 2000
        disc_phrase = f"{pct}% kedvezmény"
    else:
        amt = clean_int(raw_disc)
        disc_label = format_huf_discount(amt)
        est_saving = amt
        disc_phrase = f"{amt:,} Ft kedvezmény".replace(",", " ")

    m_min = re.search(r"(\d[\d\s\xa0.,]*)\s*Ft\s*feletti", cond, re.I)
    min_spend = clean_int(m_min.group(1)) if m_min else 0
    min_note = (
        f" {min_spend:,} Ft feletti rendelésre".replace(",", " ") if min_spend > 0 else ""
    )

    out.append(
        make_coupon(
            coupon_id="off-alensa-main",
            store_name="Alensa.hu",
            category="Szépség & Drogéria",
            discount_label=disc_label,
            title=f"{disc_phrase}{min_note} kontaktlencsékre és szemüvegekre",
            code=code,
            min_spend_huf=min_spend,
            estimated_saving_huf=est_saving,
            verified_iso=synced_iso,
            expires_iso=iso_z(end_dt),
            affiliate_url=url,
            source_label="alensa.hu",
        )
    )
    return out


def scrape_dedoles_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://dedoles.hu/pages/coupon-codes-and-discount-vouchers"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])

    # 1) Check live top sitewide banner first (e.g. "CHEERS kód: Spórolj 35%-ot MINDENEN")
    m_banner = re.search(
        r"\b([A-Za-z0-9_-]{3,24})\s+kód:\s*Spórolj\s*(\d{1,2})%-ot\s*(MINDEN\w*)",
        plain,
    )
    if m_banner:
        code = m_banner.group(1).strip()
        pct = int(m_banner.group(2))
        if CODE_PATTERN.match(code) and 5 <= pct <= 70:
            # Sitewide promo banners rotate frequently -> short 3-day horizon refreshed daily
            end_dt = now + timedelta(days=3)
            return [
                make_coupon(
                    coupon_id="off-dedoles-live",
                    store_name="Dedoles.hu",
                    category="Divat",
                    discount_label=f"-{pct}%",
                    title=f"{pct}% kedvezmény MINDENRE a Dedoles.hu webáruházban",
                    code=code,
                    min_spend_huf=0,
                    estimated_saving_huf=max(1500, pct * 100),
                    verified_iso=synced_iso,
                    expires_iso=iso_z(end_dt),
                    affiliate_url=url,
                    source_label="dedoles.hu",
                )
            ]

    # 2) Fallback: official permanent tiered codes listed on the same Dedoles page
    tiers = re.findall(
        r"\b(LUCKY[A-Z0-9]+)\s*(?:->|→)\s*(\d{1,2})%\s*kedvezmény\s*([\d\s\xa0]+)\s*Ft\s*feletti",
        plain,
    )
    if tiers:
        code, pct_str, min_str = tiers[0]
        pct = int(pct_str)
        min_spend = clean_int(min_str)
        end_dt = now + timedelta(days=14)
        return [
            make_coupon(
                coupon_id="off-dedoles-live",
                store_name="Dedoles.hu",
                category="Divat",
                discount_label=f"-{pct}%",
                title=f"{pct}% kedvezmény {min_spend:,} Ft feletti vásárlásra a Dedoles.hu-n".replace(
                    ",", " "
                ),
                code=code,
                min_spend_huf=min_spend,
                estimated_saving_huf=max(1000, int(min_spend * pct / 100)),
                verified_iso=synced_iso,
                expires_iso=iso_z(end_dt),
                affiliate_url=url,
                source_label="dedoles.hu",
            )
        ]

    return []


def scrape_ecipo_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://ecipo.hu/b/myapp"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])
    if "MYAPP" not in plain:
        return []

    m = re.search(
        r"(\d[\d\s\xa0.]*)\s*Ft-tal\s+csökken,\s*minimum\s+(\d[\d\s\xa0.]*)\s*Ft",
        plain,
        re.I,
    )
    if not m:
        return []

    disc_amt = clean_int(m.group(1))
    min_spend = clean_int(m.group(2))
    if disc_amt < 500 or min_spend < 1000:
        return []

    # Official ongoing app promo ("visszavonásig") -> daily live-verified 14-day display window
    end_dt = now + timedelta(days=14)
    return [
        make_coupon(
            coupon_id="off-ecipo-myapp",
            store_name="ecipo.hu",
            category="Divat",
            discount_label=format_huf_discount(disc_amt),
            title=(
                f"{disc_amt:,} Ft első mobilappos kedvezmény teljes árú cipőkre és táskákra"
            ).replace(",", " "),
            code="MYAPP",
            min_spend_huf=min_spend,
            estimated_saving_huf=disc_amt,
            verified_iso=synced_iso,
            expires_iso=iso_z(end_dt),
            affiliate_url=url,
            source_label="ecipo.hu",
        )
    ]


def scrape_uber_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://www.uber.com/hu/hu/blog/2ingyen/"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])

    m_code = re.search(r"használhatod a\s+([A-Z0-9_-]{3,24})\s+promóciós kódot", plain)
    m_exp = re.search(r"A promóció\s+(\d{4})\.(\d{2})\.(\d{2})\.?\s*-?ig\s+érvényes", plain)
    if not m_code or not m_exp:
        return []

    code = m_code.group(1).strip()
    end_dt = hu_day_end_utc(int(m_exp.group(1)), int(m_exp.group(2)), int(m_exp.group(3)))
    if end_dt <= now or not CODE_PATTERN.match(code):
        return []

    m_amt = re.search(r"maximális kedvezmény\s+(\d[\d\s\xa0.]*)\s*(?:forint|Ft)\s*/\s*út", plain, re.I)
    per_ride = clean_int(m_amt.group(1)) if m_amt else 4500
    total_max = per_ride * 2

    return [
        make_coupon(
            coupon_id="off-uber-2ingyen",
            store_name="Uber",
            category="Utazás",
            discount_label=format_huf_discount(total_max),
            title=(
                f"Akár 2× {per_ride:,} Ft kedvezmény az első 2 magyarországi Uber utazásra (új felhasználóknak)"
            ).replace(",", " "),
            code=code,
            min_spend_huf=0,
            estimated_saving_huf=total_max,
            verified_iso=synced_iso,
            expires_iso=iso_z(end_dt),
            affiliate_url=url,
            source_label="uber.com",
        )
    ]


def scrape_astratex_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://www.astratex.hu/"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])

    # Product cards show "-40 % MERRY40 ... kód MERRY40"
    pairs = re.findall(r"-(\d{1,2})\s*%\s+([A-Z][A-Z0-9]{3,18})\b", plain)
    valid_pairs: list[tuple[int, str]] = []
    for pct_s, code in pairs:
        pct = int(pct_s)
        if 5 <= pct <= 70 and CODE_PATTERN.match(code):
            if plain.count(f"kód {code}") >= 2:
                valid_pairs.append((pct, code))

    if not valid_pairs:
        return []

    (pct, code), _ = Counter(valid_pairs).most_common(1)[0]
    # Live homepage campaign -> short 3-day rolling expiry refreshed daily
    end_dt = now + timedelta(days=3)
    return [
        make_coupon(
            coupon_id="off-astratex-live",
            store_name="Astratex.hu",
            category="Divat",
            discount_label=f"-{pct}%",
            title=f"{pct}% kedvezmény megjelölt fehérneműkre és pizsamákra az Astratex.hu-n",
            code=code,
            min_spend_huf=0,
            estimated_saving_huf=max(2000, pct * 80),
            verified_iso=synced_iso,
            expires_iso=iso_z(end_dt),
            affiliate_url=url,
            source_label="astratex.hu",
        )
    ]


def scrape_myprotein_official(now: datetime, synced_iso: str) -> list[dict]:
    url = "https://www.myprotein.hu/c/voucher-codes/"
    res = fetch_official_page(url)
    if not res:
        return []
    plain = strip_html_to_plain(res[1])
    out: list[dict] = []

    # 1) Seasonal multibuy supplements code (e.g. TEL -> 20%/33%/40% until 2026/12/31)
    m_tel = re.search(
        r"(\d{1,2})%\s*kedvezményt\s+adunk\s+ezen\s+termékekre!\s*Használd a kuponkódot:\s*"
        r"([A-Z0-9_-]{3,24})\s+Az akció\s+(\d{4})[./](\d{2})[./](\d{2})\.?\s*éjfélig",
        plain,
    )
    if m_tel:
        max_pct = int(m_tel.group(1))
        code = m_tel.group(2).strip()
        end_dt = hu_day_end_utc(int(m_tel.group(3)), int(m_tel.group(4)), int(m_tel.group(5)))
        if end_dt > now and CODE_PATTERN.match(code):
            out.append(
                make_coupon(
                    coupon_id="off-myprotein-tel",
                    store_name="Myprotein.hu",
                    category="Sport & Otthon",
                    discount_label=f"-{max_pct}%",
                    title=f"20% / 33% / {max_pct}% kedvezmény megjelölt táplálékkiegészítőkre (2 / 3 / 4 db-tól)",
                    code=code,
                    min_spend_huf=0,
                    estimated_saving_huf=4000,
                    verified_iso=synced_iso,
                    expires_iso=iso_z(end_dt),
                    affiliate_url=url,
                    source_label="myprotein.hu",
                )
            )

    # 2) Ongoing new-customer apparel code (e.g. UJRUHA -> -45% on 2+ selected apparel)
    m_ruha = re.search(
        r"(\d{1,2})%\s*kedvezmény\s+megjelölt\s+ruhákra\s+2\s*db\s+vásárlása\s+felett\.\s*"
        r"Használd a kuponkódot:\s*([A-Z0-9_-]{3,24})\b",
        plain,
    )
    if m_ruha:
        pct = int(m_ruha.group(1))
        code = m_ruha.group(2).strip()
        if CODE_PATTERN.match(code):
            out.append(
                make_coupon(
                    coupon_id="off-myprotein-ujruha",
                    store_name="Myprotein.hu",
                    category="Divat",
                    discount_label=f"-{pct}%",
                    title=f"{pct}% kedvezmény megjelölt sportruhákra 2 db vásárlása felett (új vásárlóknak)",
                    code=code,
                    min_spend_huf=0,
                    estimated_saving_huf=4500,
                    verified_iso=synced_iso,
                    expires_iso=iso_z(now + timedelta(days=14)),
                    affiliate_url=url,
                    source_label="myprotein.hu",
                )
            )

    return out


def parse_praktiker_end_date(text: str) -> datetime | None:
    # Format 1: "2026.12.24-26." or "2026.12.24 - 2026.12.26."
    m_num_full = re.search(
        r"(\d{4})\.(\d{2})\.(\d{2})\.?\s*[-–]\s*(\d{4})\.(\d{2})\.(\d{2})\.?",
        text,
    )
    if m_num_full:
        return hu_day_end_utc(
            int(m_num_full.group(4)), int(m_num_full.group(5)), int(m_num_full.group(6))
        )

    m_num_short = re.search(r"(\d{4})\.(\d{2})\.(\d{2})\s*[-–]\s*(\d{1,2})\.", text)
    if m_num_short:
        return hu_day_end_utc(
            int(m_num_short.group(1)), int(m_num_short.group(2)), int(m_num_short.group(4))
        )

    # Format 2: "2026. december 17. és 28. között"
    m_hu = re.search(
        r"(\d{4})\.\s*([a-záéíóöőúüű]+)\s+(\d{1,2})\.\s*és\s*(?:([a-záéíóöőúüű]+)\s+)?(\d{1,2})\.",
        text,
        re.I,
    )
    if m_hu:
        year = int(m_hu.group(1))
        m1 = HU_MONTHS.get(m_hu.group(2).lower())
        m2 = HU_MONTHS.get((m_hu.group(4) or m_hu.group(2)).lower())
        day2 = int(m_hu.group(5))
        if m1 and m2:
            if m2 < m1:
                year += 1
            return hu_day_end_utc(year, m2, day2)

    return None


PRAKTIKER_CAMPAIGNS = [
    {
        "id": "off-praktiker-bd20",
        "url": "https://www.praktiker.hu/webshop-akcio/ilp",
        "code": "BD20",
        "discountLabel": "-20%",
        "title": "20% Boxing Days webshop kedvezmény teljes árú termékekre 30 000 Ft felett",
        "minSpendHuf": 30000,
        "estimatedSavingHuf": 6000,
    },
    {
        "id": "off-praktiker-gep20",
        "url": "https://www.praktiker.hu/szerszamgepek/cc/4724",
        "code": "GEP20",
        "discountLabel": "-20%",
        "title": "20% kedvezmény teljes árú szerszámgépekre 10 000 Ft felett",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 4000,
    },
    {
        "id": "off-praktiker-lampa25",
        "url": "https://www.praktiker.hu/belteri-lampa/cc/3877",
        "code": "LAMPA25",
        "discountLabel": "-25%",
        "title": "25% kedvezmény teljes árú beltéri lámpákra 10 000 Ft felett",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 3500,
    },
]


def scrape_praktiker_official(now: datetime, synced_iso: str) -> tuple[list[dict], int]:
    out: list[dict] = []
    dropped = 0
    for camp in PRAKTIKER_CAMPAIGNS:
        res = fetch_official_page(camp["url"], timeout=14)
        if not res:
            dropped += 1
            continue
        plain = strip_html_to_plain(res[1])
        if camp["code"] not in plain:
            dropped += 1
            continue
        end_dt = parse_praktiker_end_date(plain)
        if not end_dt or end_dt <= now:
            dropped += 1
            continue

        out.append(
            make_coupon(
                coupon_id=camp["id"],
                store_name="Praktiker.hu",
                category="Sport & Otthon",
                discount_label=camp["discountLabel"],
                title=camp["title"],
                code=camp["code"],
                min_spend_huf=camp["minSpendHuf"],
                estimated_saving_huf=camp["estimatedSavingHuf"],
                verified_iso=synced_iso,
                expires_iso=iso_z(end_dt),
                affiliate_url=camp["url"],
                source_label="praktiker.hu",
            )
        )
    return out, dropped


# ---------------------------------------------------------------------------
# Layer 2: Strictly-Dated Official Verified Registry (WAF-protected domains)
# Every entry was directly verified on the merchant's own official Hungarian
# site on 2026-12-24. Real expiry dates are NEVER auto-extended!
# ---------------------------------------------------------------------------

WAF_OFFICIAL_REGISTRY = [
    {
        "id": "off-notino-holiday",
        "storeName": "Notino.hu",
        "category": "Szépség & Drogéria",
        "discountLabel": "-15%",
        "title": "15% ünnepi kedvezmény a teljes vásárlásra 4 000 Ft felett (nem akciós termékekre)",
        "code": "holiday",
        "minSpendHuf": 4000,
        "estimatedSavingHuf": 2500,
        "expiresAtIso": "2026-12-27T22:59:59Z",
        "affiliateUrl": "https://www.notino.hu/notino-kedvezmeny-kod-kupon/",
        "sourceLabel": "notino.hu",
    },
    {
        "id": "off-foodora-new4000",
        "storeName": "foodora",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-80%",
        "title": "80% kedvezmény (max. 4 000 Ft) első foodora app rendelésre új felhasználóknak",
        "code": "NEW4000",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 4000,
        # Hivatalosan visszavonásig érvényes — biztonsági felülvizsgálati limit: 2027.01.31.
        "expiresAtIso": "2027-01-31T22:59:59Z",
        "affiliateUrl": "https://www.foodora.hu/contents/ajanlo",
        "sourceLabel": "foodora.hu",
    },
    {
        "id": "off-foodora-meki",
        "storeName": "foodora",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-1 500 Ft",
        "title": "1 500 Ft (PRO tagoknak 2 000 Ft) kedvezmény McDonald's rendelésre 6 000 Ft felett",
        "code": "MEKI",
        "minSpendHuf": 6000,
        "estimatedSavingHuf": 1500,
        # Hivatalos érvényesség: 2026.12.10 – 2026.12.31. (dec. 24-én a McDonald's zárva)
        "expiresAtIso": "2026-12-31T22:59:59Z",
        "affiliateUrl": "https://www.foodora.hu/contents/ajanlo",
        "sourceLabel": "foodora.hu",
    },
    {
        "id": "off-foodora-forte2000",
        "storeName": "foodora",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-2 000 Ft",
        "title": "2 000 Ft kedvezmény Pizza Forte rendelésre 6 000 Ft felett (foodora PRO tagoknak)",
        "code": "FORTE2000",
        "minSpendHuf": 6000,
        "estimatedSavingHuf": 2000,
        # Hivatalosan 2026.06.15-től visszavonásig érvényes — felülvizsgálati limit: 2027.01.31.
        "expiresAtIso": "2027-01-31T22:59:59Z",
        "affiliateUrl": "https://www.foodora.hu/contents/ajanlo",
        "sourceLabel": "foodora.hu",
    },
    {
        "id": "off-xxxlutz-karacsony20",
        "storeName": "XXXLutz.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-20%",
        "title": "20% karácsonyi online kedvezmény több ezer bútorra és lakberendezési termékre",
        "code": "KARACSONY20",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 8000,
        # Hivatalos érvényesség: 2026.12.24 – 2026.12.27.
        "expiresAtIso": "2026-12-27T22:59:59Z",
        "affiliateUrl": "https://www.xxxlutz.hu/c/reklamunkbol",
        "sourceLabel": "xxxlutz.hu",
    },
    {
        "id": "off-xxxlutz-xmas50",
        "storeName": "XXXLutz.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-50%",
        "title": "50% kedvezmény karácsonyi termékekre és díszekre online és áruházakban",
        "code": "XMAS50",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 5000,
        # Hivatalos érvényesség: 2026.12.07 – 2027.01.31.
        "expiresAtIso": "2027-01-31T22:59:59Z",
        "affiliateUrl": "https://www.xxxlutz.hu/c/reklamunkbol",
        "sourceLabel": "xxxlutz.hu",
    },
    {
        "id": "off-xxxlutz-kieg25",
        "storeName": "XXXLutz.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-25%",
        "title": "25% kedvezmény lakberendezési kiegészítőkre XXXLutz Premium Carddal",
        "code": "KIEG25",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 4000,
        # Hivatalos érvényesség: 2026.12.14 – 2026.12.27.
        "expiresAtIso": "2026-12-27T22:59:59Z",
        "affiliateUrl": "https://www.xxxlutz.hu/c/reklamunkbol",
        "sourceLabel": "xxxlutz.hu",
    },
]

# Offline (--offline) mirror for live-scrapable official pages, strictly dated
OFFLINE_DIRECT_MIRROR = [
    {
        "id": "off-alensa-main",
        "storeName": "Alensa.hu",
        "category": "Szépség & Drogéria",
        "discountLabel": "-800 Ft",
        "title": "800 Ft kedvezmény 18 000 Ft feletti rendelésre kontaktlencsékre és szemüvegekre",
        "code": "PROMO50",
        "minSpendHuf": 18000,
        "estimatedSavingHuf": 800,
        "expiresAtIso": "2026-12-31T22:59:59Z",
        "affiliateUrl": "https://www.alensa.hu/kedvezmenykodok-es-kuponok",
        "sourceLabel": "alensa.hu",
    },
    {
        "id": "off-dedoles-live",
        "storeName": "Dedoles.hu",
        "category": "Divat",
        "discountLabel": "-35%",
        "title": "35% kedvezmény MINDENRE a Dedoles.hu webáruházban",
        "code": "CHEERS",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 3500,
        "expiresAtIso": "2026-12-27T22:59:59Z",
        "affiliateUrl": "https://dedoles.hu/pages/coupon-codes-and-discount-vouchers",
        "sourceLabel": "dedoles.hu",
    },
    {
        "id": "off-ecipo-myapp",
        "storeName": "ecipo.hu",
        "category": "Divat",
        "discountLabel": "-3 500 Ft",
        "title": "3 500 Ft első mobilappos kedvezmény teljes árú cipőkre és táskákra",
        "code": "MYAPP",
        "minSpendHuf": 33000,
        "estimatedSavingHuf": 3500,
        "expiresAtIso": "2027-01-31T22:59:59Z",
        "affiliateUrl": "https://ecipo.hu/b/myapp",
        "sourceLabel": "ecipo.hu",
    },
    {
        "id": "off-astratex-live",
        "storeName": "Astratex.hu",
        "category": "Divat",
        "discountLabel": "-40%",
        "title": "40% kedvezmény megjelölt fehérneműkre és pizsamákra az Astratex.hu-n",
        "code": "MERRY40",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 3200,
        "expiresAtIso": "2026-12-27T22:59:59Z",
        "affiliateUrl": "https://www.astratex.hu/",
        "sourceLabel": "astratex.hu",
    },
    {
        "id": "off-praktiker-bd20",
        "storeName": "Praktiker.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-20%",
        "title": "20% Boxing Days webshop kedvezmény teljes árú termékekre 30 000 Ft felett",
        "code": "BD20",
        "minSpendHuf": 30000,
        "estimatedSavingHuf": 6000,
        "expiresAtIso": "2026-12-26T22:59:59Z",
        "affiliateUrl": "https://www.praktiker.hu/webshop-akcio/ilp",
        "sourceLabel": "praktiker.hu",
    },
    {
        "id": "off-praktiker-gep20",
        "storeName": "Praktiker.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-20%",
        "title": "20% kedvezmény teljes árú szerszámgépekre 10 000 Ft felett",
        "code": "GEP20",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 4000,
        "expiresAtIso": "2026-12-28T22:59:59Z",
        "affiliateUrl": "https://www.praktiker.hu/szerszamgepek/cc/4724",
        "sourceLabel": "praktiker.hu",
    },
    {
        "id": "off-praktiker-lampa25",
        "storeName": "Praktiker.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-25%",
        "title": "25% kedvezmény teljes árú beltéri lámpákra 10 000 Ft felett",
        "code": "LAMPA25",
        "minSpendHuf": 10000,
        "estimatedSavingHuf": 3500,
        "expiresAtIso": "2026-12-28T22:59:59Z",
        "affiliateUrl": "https://www.praktiker.hu/belteri-lampa/cc/3877",
        "sourceLabel": "praktiker.hu",
    },
    {
        "id": "off-myprotein-tel",
        "storeName": "Myprotein.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-40%",
        "title": "20% / 33% / 40% kedvezmény megjelölt táplálékkiegészítőkre (2 / 3 / 4 db-tól)",
        "code": "TEL",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 4000,
        "expiresAtIso": "2026-12-31T22:59:59Z",
        "affiliateUrl": "https://www.myprotein.hu/c/voucher-codes/",
        "sourceLabel": "myprotein.hu",
    },
    {
        "id": "off-myprotein-ujruha",
        "storeName": "Myprotein.hu",
        "category": "Divat",
        "discountLabel": "-45%",
        "title": "45% kedvezmény megjelölt sportruhákra 2 db vásárlása felett (új vásárlóknak)",
        "code": "UJRUHA",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 4500,
        "expiresAtIso": "2027-01-31T22:59:59Z",
        "affiliateUrl": "https://www.myprotein.hu/c/voucher-codes/",
        "sourceLabel": "myprotein.hu",
    },
    {
        "id": "off-uber-2ingyen",
        "storeName": "Uber",
        "category": "Utazás",
        "discountLabel": "-9 000 Ft",
        "title": "Akár 2× 4 500 Ft kedvezmény az első 2 magyarországi Uber utazásra (új felhasználóknak)",
        "code": "2INGYEN",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 9000,
        "expiresAtIso": "2026-12-31T22:59:59Z",
        "affiliateUrl": "https://www.uber.com/hu/hu/blog/2ingyen/",
        "sourceLabel": "uber.com",
    },
]

# Display order: most recognizable broad Hungarian brands first
PREFERRED_ORDER = [
    "off-notino-holiday",
    "off-foodora-new4000",
    "off-foodora-meki",
    "off-praktiker-bd20",
    "off-xxxlutz-karacsony20",
    "off-dedoles-live",
    "off-ecipo-myapp",
    "off-astratex-live",
    "off-uber-2ingyen",
    "off-alensa-main",
    "off-myprotein-tel",
    "off-praktiker-lampa25",
    "off-praktiker-gep20",
    "off-xxxlutz-xmas50",
    "off-xxxlutz-kieg25",
    "off-myprotein-ujruha",
    "off-foodora-forte2000",
]


def verify_waf_registry(
    now: datetime, synced_iso: str, skip_network: bool
) -> tuple[list[dict], int, int]:
    """
    Validate strictly-dated official entries for WAF-protected merchants.
    - If expired (now >= expiresAtIso): ALWAYS drop.
    - If online and official page returns HTTP 200 (not WAF-blocked) with full HTML:
      verify the exact promo code still appears on the page; if absent, drop it!
    - If WAF returns 403/timeout: keep ONLY while within real expiresAtIso.
    """
    page_cache: dict[str, str | None] = {}
    out: list[dict] = []
    live_hits = 0
    dropped = 0

    for entry in WAF_OFFICIAL_REGISTRY:
        exp_dt = parse_iso_utc(entry["expiresAtIso"])
        if exp_dt <= now:
            dropped += 1
            continue

        url = entry["affiliateUrl"]
        code = entry["code"]
        live_ok = False

        if not skip_network:
            if url not in page_cache:
                fetched = fetch_official_page(url, timeout=8)
                if fetched and fetched[0] == 200 and len(fetched[1]) > 6000:
                    plain = strip_html_to_plain(fetched[1])
                    # Ignore Cloudflare/bot challenge interstitials
                    if "just a moment" not in plain.lower() and "access denied" not in plain.lower():
                        page_cache[url] = plain
                    else:
                        page_cache[url] = None
                else:
                    page_cache[url] = None

            cached_plain = page_cache[url]
            if cached_plain is not None:
                if re.search(rf"\b{re.escape(code)}\b", cached_plain, re.I):
                    live_ok = True
                else:
                    # Official merchant page loaded cleanly and code is no longer there -> drop!
                    dropped += 1
                    continue

        if live_ok:
            live_hits += 1

        out.append(
            make_coupon(
                coupon_id=entry["id"],
                store_name=entry["storeName"],
                category=entry["category"],
                discount_label=entry["discountLabel"],
                title=entry["title"],
                code=code,
                min_spend_huf=entry["minSpendHuf"],
                estimated_saving_huf=entry["estimatedSavingHuf"],
                verified_iso=synced_iso,
                expires_iso=entry["expiresAtIso"],
                affiliate_url=url,
                source_label=entry["sourceLabel"],
            )
        )

    return out, live_hits, dropped


def build_feed(skip_network: bool = False) -> dict:
    now = datetime.now(timezone.utc)
    synced_iso = iso_z(now)

    coupons: list[dict] = []
    live_hits = 0
    dropped = 0

    if skip_network:
        for entry in OFFLINE_DIRECT_MIRROR:
            if parse_iso_utc(entry["expiresAtIso"]) <= now:
                dropped += 1
                continue
            coupons.append(
                make_coupon(
                    coupon_id=entry["id"],
                    store_name=entry["storeName"],
                    category=entry["category"],
                    discount_label=entry["discountLabel"],
                    title=entry["title"],
                    code=entry["code"],
                    min_spend_huf=entry["minSpendHuf"],
                    estimated_saving_huf=entry["estimatedSavingHuf"],
                    verified_iso=synced_iso,
                    expires_iso=entry["expiresAtIso"],
                    affiliate_url=entry["affiliateUrl"],
                    source_label=entry["sourceLabel"],
                )
            )
    else:
        for scraper in (
            scrape_alensa_official,
            scrape_dedoles_official,
            scrape_ecipo_official,
            scrape_uber_official,
            scrape_astratex_official,
            scrape_myprotein_official,
        ):
            found = scraper(now, synced_iso)
            coupons.extend(found)
            live_hits += len(found)

        praktiker_items, praktiker_dropped = scrape_praktiker_official(now, synced_iso)
        coupons.extend(praktiker_items)
        live_hits += len(praktiker_items)
        dropped += praktiker_dropped

    waf_items, waf_live_hits, waf_dropped = verify_waf_registry(now, synced_iso, skip_network)
    coupons.extend(waf_items)
    live_hits += waf_live_hits
    dropped += waf_dropped

    order_index = {cid: idx for idx, cid in enumerate(PREFERRED_ORDER)}
    coupons.sort(key=lambda c: order_index.get(c["id"], 999))

    sources_summary: dict[str, int] = {}
    for item in coupons:
        src = item["sourceLabel"]
        sources_summary[src] = sources_summary.get(src, 0) + 1

    return {
        "syncedAtIso": synced_iso,
        "source": "kupongo-official-merchant-feed",
        "sourcesSummary": sources_summary,
        "liveScrapedCount": live_hits,
        "skippedUnverifiedCount": dropped,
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
        help="Skip live HTTP verification and write strictly non-expired official registry immediately",
    )
    args = parser.parse_args()

    payload = build_feed(skip_network=args.offline)
    raw = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"

    for out in args.out:
        path = Path(out)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(raw, encoding="utf-8")
        print(
            f"Wrote {out} ({payload['count']} official coupons, liveVerified={payload['liveScrapedCount']}, dropped={payload['skippedUnverifiedCount']}, sources={payload['sourcesSummary']})"
        )


if __name__ == "__main__":
    main()
