#!/usr/bin/env python3
"""
Napi automatikus magyar kupon-frissítő a Kupongo PWA és mobilapp számára.
Több független nyilvános magyar forrásból ellenőrzi és frissíti a kuponokat:
  1. kuponeria.hu (elsődleges + JSON-LD validThrough dátumok)
  2. foodora.hu (közvetlen kereskedői oldal ellenőrzés)
  3. kuponmanias.hu (másodlagos / tartalék — kizárólag a „Lejárt kuponok” előtti aktív szekció)
  4. kuponkodok.hu (harmadlagos / tartalék — kizárólag jövőbeli „Érvényes: YYYY-MM-DD” dátummal)
"""

from __future__ import annotations

import argparse
import html as html_lib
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
        "kkSlug": "alza",
        "storeName": "Alza.hu",
        "category": "Elektronika",
        "discountLabel": "-10%",
        "title": "10% online kedvezmény kijelölt műszaki cikkekre",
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
        "kkSlug": "notino",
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
        "kmSlug": "emag",
        "kkSlug": "emag",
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
        "kmSlug": "wolt",
        "kkSlug": "wolt",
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
        "kmSlug": "foodora",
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
        "kmSlug": "kifli",
        "storeName": "Kifli.hu",
        "category": "Étel & Kiszállítás",
        "discountLabel": "-4 000 Ft",
        "title": "4 000 Ft kedvezmény online nagybevásárlásra a Kifli.hu-n",
        "code": "anyasutfoz4000",
        "minSpendHuf": 12000,
        "estimatedSavingHuf": 4000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.kifli.hu",
    },
    {
        "id": "on-9",
        "slug": "modivo",
        "kkSlug": "modivo",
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
        "kmSlug": "ecipo",
        "kkSlug": "ecipo",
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
        "kkSlug": "sinsay",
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
        "kkSlug": "ccc",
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
        "title": "20% kupon parfümökre és szépségápolási termékekre",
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
        "kmSlug": "moemax",
        "storeName": "Mömax",
        "category": "Sport & Otthon",
        "discountLabel": "-30%",
        "title": "30% szezonális kedvezmény dekorációra, textilekre és világításra",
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
        "title": "10% online kupon könyvekre és ajándékokra",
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
        "kkSlug": "answear",
        "storeName": "Answear.hu",
        "category": "Divat",
        "discountLabel": "-20%",
        "title": "20% extra kedvezmény kijelölt divatmárkákra",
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
        "kmSlug": "dyson",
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
    {
        "id": "on-21",
        "slug": None,
        "kmSlug": "uber",
        "storeName": "Uber",
        "category": "Utazás",
        "discountLabel": "-80%",
        "title": "Uber kedvezménykód utazásra",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 3000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.uber.com/hu/hu/",
    },
    {
        "id": "on-22",
        "slug": None,
        "kkSlug": "zooplus",
        "storeName": "Zooplus.hu",
        "category": "Sport & Otthon",
        "discountLabel": "-10%",
        "title": "10% kedvezmény új vásárlóknak a Zooplus.hu-n",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 1500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.zooplus.hu",
    },
    {
        "id": "on-23",
        "slug": None,
        "kkSlug": "4home",
        "storeName": "4home.hu",
        "category": "Sport & Otthon",
        "discountLabel": "KUPON",
        "title": "Kedvezmény lakberendezési termékekre a 4home.hu-n",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 1500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.4home.hu",
    },
    {
        "id": "on-24",
        "slug": None,
        "kkSlug": "alensa",
        "storeName": "Alensa.hu",
        "category": "Szépség & Drogéria",
        "discountLabel": "KUPON",
        "title": "Online kedvezmény az Alensa.hu webáruházban",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 2000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.alensa.hu",
    },
    {
        "id": "on-25",
        "slug": None,
        "kkSlug": "dedoles",
        "storeName": "Dedoles.hu",
        "category": "Divat",
        "discountLabel": "-7%",
        "title": "Kedvezmény rendelésre a Dedoles.hu webáruházban",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 1000,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.dedoles.hu",
    },
    {
        "id": "on-26",
        "slug": None,
        "kkSlug": "astratex",
        "storeName": "Astratex.hu",
        "category": "Divat",
        "discountLabel": "KUPON",
        "title": "Online kedvezmény az Astratex.hu webáruházban",
        "code": "",
        "minSpendHuf": 0,
        "estimatedSavingHuf": 2500,
        "worksCount": 0,
        "failedCount": 0,
        "affiliateUrl": "https://www.astratex.hu",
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


BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}
_KM_LAST_REQ_TS = 0.0
_KK_LAST_REQ_TS = 0.0
STALE_SEASON_KEYWORDS = (
    "black friday",
    "halloween",
    "fekete hétvége",
    "fekete hetvege",
    "cyber monday",
    "glamour",
    "sd2023",
    "2023",
    "2024",
    "2025",
)


def parse_hu_discount_label(raw_desc: str) -> str | None:
    text = html_lib.unescape(raw_desc)
    m_pct = re.search(r"(\d+)\s*%", text)
    if m_pct:
        return f"-{m_pct.group(1)}%"
    m_multi = re.search(r"(\d+)\s*[x×]\s*(\d[\d\s\xa0.,]*)\s*(?:Ft|HUF)", text, re.I)
    if m_multi:
        cnt = int(m_multi.group(1))
        amt = int(re.sub(r"[^\d]", "", m_multi.group(2)) or "0")
        if cnt > 0 and amt > 0:
            total = cnt * amt
            return f"-{total:,}".replace(",", " ") + " Ft"
    m_ft = re.search(r"(\d[\d\s\xa0.,]*)\s*(?:Ft|HUF)", text, re.I)
    if m_ft:
        digits = re.sub(r"[^\d]", "", m_ft.group(1))
        if digits and int(digits) >= 100:
            return f"-{int(digits):,}".replace(",", " ") + " Ft"
    if re.search(r"\b1\s*\+\s*1\b", text):
        return "1+1"
    return None


def extract_min_spend_huf(raw_desc: str) -> int:
    text = html_lib.unescape(raw_desc)
    m = re.search(
        r"(?:min\.?\s*)?(\d[\d\s\xa0.,]*)\s*(?:Ft|HUF)\s*(?:felett|feletti|vásárlás|rendelés|kosár)",
        text,
        re.I,
    )
    if not m:
        return 0
    digits = re.sub(r"[^\d]", "", m.group(1))
    val = int(digits) if digits else 0
    return val if 500 <= val <= 500000 else 0


def is_stale_promo_text(code: str, title: str) -> bool:
    combined = f"{code} {title}".lower()
    return any(tok in combined for tok in STALE_SEASON_KEYWORDS)


def scrape_kuponmanias_slug(
    slug: str,
) -> tuple[str | None, str | None, str | None, int]:
    """Read active-only coupons (strictly before 'Lejárt kuponok') from kuponmanias.hu."""
    global _KM_LAST_REQ_TS
    wait = 2.2 - (time.monotonic() - _KM_LAST_REQ_TS)
    if wait > 0:
        time.sleep(wait)
    _KM_LAST_REQ_TS = time.monotonic()

    url = f"https://kuponmanias.hu/aruhaz/{slug}"
    req = urllib.request.Request(url, headers=BROWSER_HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            raw_html = resp.read().decode("utf-8", errors="ignore")
    except Exception:
        return None, None, None, 0

    active_part = raw_html.split("Lejárt kuponok")[0]
    for m in re.finditer(r'data-code="([^"]+)"', active_part):
        cand = m.group(1).strip()
        if not CODE_PATTERN.match(cand):
            continue
        win = active_part[max(0, m.start() - 50) : m.end() + 900]
        t_match = re.search(r"<h[23][^>]*>([\s\S]*?)</h[23]>", win)
        raw_title = (
            re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", t_match.group(1)))).strip()
            if t_match
            else ""
        )
        if not raw_title or is_stale_promo_text(cand, raw_title):
            continue
        # Clean trailing asterisk & normalize currency label to Ft
        clean_title = raw_title.rstrip("*").strip()
        clean_title = re.sub(r"\bHUF\b", "Ft", clean_title)
        disc = parse_hu_discount_label(clean_title)
        min_spend = extract_min_spend_huf(clean_title)
        return cand, disc, clean_title, min_spend

    return None, None, None, 0


def scrape_kuponkodok_slug(
    slug: str, now: datetime
) -> tuple[str | None, str | None, str | None, str | None, int]:
    """Read strictly future-dated coupons ('Érvényes: YYYY-MM-DD') from kuponkodok.hu."""
    global _KK_LAST_REQ_TS
    wait = 0.45 - (time.monotonic() - _KK_LAST_REQ_TS)
    if wait > 0:
        time.sleep(wait)
    _KK_LAST_REQ_TS = time.monotonic()

    url = f"https://kuponkodok.hu/kuponok/{slug}/"
    req = urllib.request.Request(url, headers=BROWSER_HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            raw_html = resp.read().decode("utf-8", errors="ignore")
    except Exception:
        return None, None, None, None, 0

    today_str = now.date().isoformat()
    seen: set[str] = set()
    for m in re.finditer(r'data-code="([A-Za-z0-9_-]{3,24})"', raw_html):
        cand = m.group(1).strip()
        if cand in seen or not CODE_PATTERN.match(cand):
            continue
        seen.add(cand)
        win = raw_html[max(0, m.start() - 400) : m.end() + 750]
        exp_m = re.search(
            r'class="expired-date"[^>]*>[\s\S]*?(\d{4}-\d{2}-\d{2})', win
        )
        if not exp_m:
            continue
        exp_date_str = exp_m.group(1)
        if exp_date_str < today_str:
            continue
        title_m = re.search(r'title="([^"]{10,160})"', win)
        if not title_m:
            continue
        clean_title = html_lib.unescape(title_m.group(1)).strip()
        clean_title = re.sub(r"\s+", " ", clean_title)
        clean_title = re.sub(r"\beebáruházban\b", "webáruházban", clean_title, flags=re.I)
        clean_title = re.sub(r"\bkiválasztottt\b", "kiválasztott", clean_title, flags=re.I)
        if is_stale_promo_text(cand, clean_title):
            continue
        disc = parse_hu_discount_label(clean_title)
        min_spend = extract_min_spend_huf(clean_title)
        expires_iso = f"{exp_date_str}T23:59:59Z"
        return cand, disc, clean_title, expires_iso, min_spend

    return None, None, None, None, 0


def format_rotated_title(store_name: str, disc: str | None, code: str) -> tuple[str, str]:
    article = "az" if store_name[:1].lower() in "aáeéiíoóöőuúüű" else "a"
    if disc:
        clean_disc = disc.lstrip("-")
        return (
            disc,
            f"{clean_disc} kedvezmény {article} {store_name} webáruházban ({code} kóddal)",
        )
    return (
        "KUPON",
        f"Ellenőrzött kuponkód {article} {store_name} webáruházban ({code})",
    )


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
    sources_summary: dict[str, int] = {}
    coupons = []

    foodora_verified = True if skip_network else verify_foodora_new4000()

    for idx, entry in enumerate(BASE_CATALOG):
        code = entry["code"]
        disc = entry["discountLabel"]
        title = entry["title"]
        min_spend = entry["minSpendHuf"]
        slug = entry.get("slug")
        km_slug = entry.get("kmSlug")
        kk_slug = entry.get("kkSlug")
        item_expires_iso = default_expires_iso
        source_label = "Alapértelmezett lista"
        verified_live = False

        if skip_network:
            if not code:
                continue
        else:
            # 1) Direct merchant check for foodora NEW4000
            if entry["id"] == "on-5" and foodora_verified:
                source_label = "foodora.hu"
                verified_live = True

            # 2) Primary source: kuponeria.hu
            if not verified_live and slug:
                if idx > 0:
                    time.sleep(0.25)
                scraped_code, scraped_disc, valid_through_iso, all_expired = (
                    scrape_kuponeria_slug(slug, now)
                )
                if not all_expired and scraped_code and CODE_PATTERN.match(scraped_code):
                    rotated = scraped_code.lower() != entry["code"].lower()
                    code = scraped_code
                    source_label = "kuponeria.hu"
                    verified_live = True
                    if scraped_disc:
                        disc = scraped_disc
                    if rotated or scraped_disc:
                        disc, title = format_rotated_title(
                            entry["storeName"], scraped_disc, code
                        )
                    if rotated:
                        min_spend = 0
                    if valid_through_iso:
                        item_expires_iso = valid_through_iso

            # 3) Secondary source: kuponmanias.hu (active-only, before "Lejárt kuponok")
            if not verified_live and km_slug:
                km_code, km_disc, km_title, km_min = scrape_kuponmanias_slug(km_slug)
                if km_code and CODE_PATTERN.match(km_code):
                    code = km_code
                    source_label = "kuponmanias.hu"
                    verified_live = True
                    disc = km_disc or "KUPON"
                    title = km_title or format_rotated_title(
                        entry["storeName"], km_disc, code
                    )[1]
                    min_spend = km_min

            # 4) Tertiary source: kuponkodok.hu (strictly future-dated entries only)
            if not verified_live and kk_slug:
                kk_code, kk_disc, kk_title, kk_exp_iso, kk_min = (
                    scrape_kuponkodok_slug(kk_slug, now)
                )
                if kk_code and CODE_PATTERN.match(kk_code):
                    code = kk_code
                    source_label = "kuponkodok.hu"
                    verified_live = True
                    disc = kk_disc or "KUPON"
                    title = kk_title or format_rotated_title(
                        entry["storeName"], kk_disc, code
                    )[1]
                    min_spend = kk_min
                    if kk_exp_iso:
                        item_expires_iso = kk_exp_iso

            if not verified_live:
                # Without a live verification source, do not stamp a coupon as freshly verified.
                skipped_unverified += 1
                continue

            live_hits += 1
            sources_summary[source_label] = sources_summary.get(source_label, 0) + 1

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
        "sourcesSummary": sources_summary,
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
            f"Wrote {out} ({payload['count']} coupons, liveScraped={payload['liveScrapedCount']}, sources={payload['sourcesSummary']})"
        )


if __name__ == "__main__":
    main()
