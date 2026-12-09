from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional


def get_db_path() -> str:
    return os.environ.get("KUPONGO_DB_PATH", str(Path(__file__).parent / "kupongo.db"))


def get_connection(db_path: Optional[str] = None) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path or get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _rel_mins_ago(minutes: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()


def _rel_days_ahead(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


SEED_MALLS = [
    ("westend", "Westend Bevásárlóközpont", "Budapest", 47.5138, 19.0598, 320),
    ("allee", "Allee Bevásárlóközpont", "Budapest", 47.4751, 19.0488, 300),
    ("arena", "Aréna Mall", "Budapest", 47.4998, 19.0921, 320),
    ("mammut", "Mammut Bevásárlóközpont", "Budapest", 47.5087, 19.0266, 300),
    ("etele", "Etele Plaza", "Budapest", 47.4638, 19.0235, 320),
    ("forum-debrecen", "Fórum Debrecen", "Debrecen", 47.5316, 21.6273, 320),
    ("arkad-gyor", "Árkád Győr", "Győr", 47.6844, 17.6384, 320),
    ("arkad-szeged", "Árkád Szeged", "Szeged", 46.2543, 20.1396, 320),
]

SEED_STORES = [
    ("store-rossmann", "Rossmann Westend", "RO", "Drogéria & Szépség", "westend", "Westend Bevásárlóközpont", "1062 Budapest, Váci út 1–3.", 47.5138, 19.0596, 120),
    ("store-muller", "Müller Westend", "MÜ", "Drogéria & Szépség", "westend", "Westend Bevásárlóközpont", "1062 Budapest, Váci út 1–3. (alsó szint)", 47.5142, 19.0604, 120),
    ("store-mediamarkt", "MediaMarkt Westend", "MM", "Elektronika", "westend", "Westend Bevásárlóközpont", "1062 Budapest, Váci út 1–3.", 47.5132, 19.0609, 140),
    ("store-zara", "Zara Westend", "ZA", "Divat", "westend", "Westend Bevásárlóközpont", "1062 Budapest, Váci út 1–3.", 47.5146, 19.0592, 120),
    ("store-dm", "dm Drogéria Nyugati tér", "DM", "Drogéria & Szépség", None, "Nyugati tér", "1066 Budapest, Teréz krt. 43.", 47.5105, 19.0568, 130),
    ("store-alza", "Alza.hu Bemutatóterem", "AL", "Elektronika", None, "XIII. kerület Róbert Károly krt.", "1134 Budapest, Róbert Károly krt. 54.", 47.5298, 19.0706, 160),
    ("store-mcdonalds", "McDonald's Nyugati", "MC", "Étel & Kávé", None, "Nyugati pályaudvar", "1062 Budapest, Teréz krt. 55.", 47.5112, 19.0578, 120),
    ("store-starbucks", "Starbucks Westend", "SB", "Étel & Kávé", "westend", "Westend Bevásárlóközpont", "1062 Budapest, Váci út 1–3.", 47.5135, 19.0589, 110),
    ("store-hm", "H&M Váci utca", "HM", "Divat", None, "Belváros", "1052 Budapest, Váci u. 20.", 47.4956, 19.0522, 130),
    ("store-libri", "Libri Könyvesbolt Aréna", "LB", "Könyv & Ajándék", "arena", "Aréna Mall", "1087 Budapest, Kerepesi út 9.", 47.4998, 19.0921, 130),
    ("store-decathlon", "Decathlon Nyugati", "DC", "Sport", None, "Teréz körút", "1062 Budapest, Teréz krt. 38.", 47.5082, 19.0598, 140),
    ("store-douglas", "Douglas Parfüméria Allee", "DG", "Drogéria & Szépség", "allee", "Allee Bevásárlóközpont", "1117 Budapest, Október huszonharmadika u. 8.", 47.4751, 19.0488, 130),
    ("store-pullbear-allee", "Pull&Bear Allee", "PB", "Divat", "allee", "Allee Bevásárlóközpont", "1117 Budapest, Október huszonharmadika u. 8.", 47.4748, 19.0493, 120),
    ("store-mediamarkt-allee", "MediaMarkt Allee", "MA", "Elektronika", "allee", "Allee Bevásárlóközpont", "1117 Budapest, Október huszonharmadika u. 8.", 47.4754, 19.0484, 140),
    ("store-rossmann-arena", "Rossmann Aréna", "RA", "Drogéria & Szépség", "arena", "Aréna Mall", "1087 Budapest, Kerepesi út 9.", 47.5001, 19.0916, 120),
    ("store-dm-mammut", "dm Drogéria Mammut", "D2", "Drogéria & Szépség", "mammut", "Mammut Bevásárlóközpont", "1024 Budapest, Lövőház u. 2–6.", 47.5087, 19.0266, 120),
    # Országos bővítés: Etele Plaza + Debrecen + Győr + Szeged (+6 üzlet -> összesen 22)
    ("store-rossmann-etele", "Rossmann Etele", "RE", "Drogéria & Szépség", "etele", "Etele Plaza", "1119 Budapest, Hadak útja 1.", 47.4638, 19.0235, 130),
    ("store-muller-etele", "Müller Etele", "ME", "Drogéria & Szépség", "etele", "Etele Plaza", "1119 Budapest, Hadak útja 1.", 47.4641, 19.0241, 120),
    ("store-mediamarkt-debrecen", "MediaMarkt Debrecen", "MD", "Elektronika", "forum-debrecen", "Fórum Debrecen", "4024 Debrecen, Csapó u. 30.", 47.5316, 21.6273, 140),
    ("store-hm-debrecen", "H&M Debrecen", "HD", "Divat", "forum-debrecen", "Fórum Debrecen", "4024 Debrecen, Csapó u. 30.", 47.5320, 21.6278, 120),
    ("store-dm-gyor", "dm Árkád Győr", "DG2", "Drogéria & Szépség", "arkad-gyor", "Árkád Győr", "9027 Győr, Budai út 1.", 47.6844, 17.6384, 130),
    ("store-rossmann-szeged", "Rossmann Szeged", "RS", "Drogéria & Szépség", "arkad-szeged", "Árkád Szeged", "6724 Szeged, Londoni krt. 3.", 46.2543, 20.1396, 130),
]

SEED_STORE_COUPONS = [
    ("sc-ross-1", "store-rossmann", "20% kedvezmény Rossmann+ saját márkás termékekre", "-20%", "Rossmann+ App", 4000, 1600, "2026.12.20.", "Rossmann+ kupon", "5990001204882", "Rossmann+ alkalmazásban aktiválható kassza előtt."),
    ("sc-ross-2", "store-rossmann", "GLAMOUR-napok X-mas Week extra ajánlat (dec. 10–13.)", "-25%", "GLAMOUR dec.10-13", 6000, 1500, "2026.12.13.", "Hivatalos akció", "5990001209917", "A decemberi GLAMOUR-kuponokkal váltható be."),
    ("sc-mm-1", "store-mediamarkt", "1 000 Ft kedvezmény Tefal termékekre + ingyenes szállítás", "-1 000 Ft", "MMTEFAL1000ONL", 10000, 1500, "2026.12.24.", "Ma ellenőrizve", "5990003301124", "Online és áruházi átvételnél is beváltható."),
    ("sc-mm-2", "store-mediamarkt", "20% extra kedvezmény kijelölt háztartási gépekre", "-20%", "myMediaMarkt", 49990, 4990, "2026.12.24.", "Hivatalos akció", "5990003304453", "myMediaMarkt fiókkal azonnali érvényesítés."),
    ("sc-dm-1", "store-dm", "10x extra Active Beauty pont minden arcápolási termékre", "10x PONT", "Active Beauty", 3500, 900, "2026.12.22.", "dm App e-kupon", "5990004407781", "Aktiváld a dm Appban és mutasd fel a kártyát."),
    ("sc-alza-1", "store-alza", "10% Alza Napok kedvezmény kijelölt műszaki cikkekre", "-10%", "ALZANAPOK", 20000, 3500, "2026.12.24.", "Ma ellenőrizve", "5990005509012", "Alza.hu kosárban vagy átvevőponti rendelésnél."),
    ("sc-mc-1", "store-mcdonalds", "MyMeki® App Ebédmenü kupon 2 990 Ft + pontok", "2 990 Ft", "MyMeki App", 0, 1100, "2026.12.31.", "App ajánlat", "5990006601100", "MyMeki alkalmazásból olvasd be a kioszkon."),
    ("sc-mc-2", "store-mcdonalds", "1+1 McCafé vagy desszert appos pontbeváltással", "1 + 1", "MyMeki Pont", 0, 1190, "2026.12.31.", "App ajánlat", "5990006602206", "McCafé pultoknál is beváltható."),
    ("sc-sb-1", "store-starbucks", "Starbucks Rewards hűségpontok és szezonális italkedvezmény", "-15%", "Starbucks App", 0, 650, "2026.12.31.", "App ajánlat", "5990007703311", "Olvasd le a Starbucks app QR-kódját fizetéskor."),
    ("sc-hm-1", "store-hm", "10–15% H&M Member téli kedvezmény tagoknak", "-15%", "H&M Member", 9990, 2400, "2026.12.23.", "Member ajánlat", "5990008804428", "H&M alkalmazásban található digitális kupon."),
    ("sc-dc-1", "store-decathlon", "Club pontbeváltás 1 000–3 000 Ft utalványra + ingyen átvétel", "-3 000 Ft", "Decathlon Club", 20000, 3000, "2026.12.27.", "Club ajánlat", "5990009905535", "Decathlon tagsági vonalkóddal a kasszánál."),
    ("sc-dg-1", "store-douglas", "20% karácsonyi kedvezmény parfümökre és ajándékszettekre", "-20%", "XMAS20", 18000, 4200, "2026.12.24.", "Ma ellenőrizve", "5990001106642", "Online és kijelölt Douglas ajánlatokra."),
    ("sc-ma-1", "store-mediamarkt-allee", "1 000 Ft kedvezmény Tefal termékekre + ingyen szállítás", "-1 000 Ft", "MMTEFAL1000ONL", 10000, 1500, "2026.12.26.", "Ma ellenőrizve", "5990003308819", "Készlet erejéig, Allee átvétellel is."),
    ("sc-ra-1", "store-rossmann-arena", "Rossmann+ VIP és GLAMOUR X-mas ajánlatok (dec. 10–13.)", "-20%", "Rossmann+ App", 5000, 1200, "2026.12.29.", "App ajánlat", "5990001207739", "Rossmann+ kártyával azonnal levonódik."),
    ("sc-d2-1", "store-dm-mammut", "20x Active Beauty pont hajápolási termékekre", "20x PONT", "Active Beauty", 4000, 1400, "2026.12.25.", "dm App e-kupon", "5990004408894", "Aktiváld fizetés előtt a dm alkalmazásban."),
    ("sc-re-1", "store-rossmann-etele", "15% kedvezmény arc- és kézápolási újdonságokra", "-15%", "Rossmann+ App", 4500, 1200, "2026.12.29.", "App ajánlat", "5990001205548", "Etele Plaza 1. emeletén beváltható."),
    ("sc-md-1", "store-mediamarkt-debrecen", "1 000 Ft Tefal online kupon áruházi átvétellel", "-1 000 Ft", "MMTEFAL1000ONL", 10000, 1500, "2026.12.27.", "Ma ellenőrizve", "5990003309925", "Fórum Debrecen MediaMarkt átvételnél is."),
    ("sc-gyor-1", "store-dm-gyor", "15x extra Active Beauty pont téli kozmetikumokra", "15x PONT", "Active Beauty", 3000, 1100, "2026.12.28.", "dm App e-kupon", "5990004409911", "Árkád Győr dm pénztáránál szkenneld be."),
    ("sc-szeg-1", "store-rossmann-szeged", "20% kedvezmény Rossmann+ termékekre", "-20%", "Rossmann+ App", 5000, 1700, "2026.12.30.", "App ajánlat", "5990001206674", "Árkád Szeged Rossmann üzletében."),
]

SEED_ONLINE_COUPONS = [
    ("on-1", "Alza.hu", "Elektronika", "-10%", "10% Alza Napok kedvezmény kijelölt műszaki cikkekre", "ALZANAPOK", 20000, 3500, 1, 14, 148, 6, "https://www.alza.hu/", "curated"),
    ("on-2", "Notino.hu", "Szépség & Drogéria", "-30%", "Akár 30% kedvezmény parfümökre + GLAMOUR X-mas Week", "spring", 10000, 3600, 1, 14, 132, 8, "https://www.notino.hu/", "curated"),
    ("on-3", "Sinsay", "Divat", "-27%", "27% kedvezmény a második termékre és téli ruházatra", "SECOND27", 8000, 2100, 2, 14, 109, 4, "https://www.sinsay.com/hu/hu/", "curated"),
    ("on-4", "Wolt", "Étel & Kiszállítás", "-2 000 Ft", "€5 (~2 000 Ft) kedvezmény Wolt éttermi és bolti rendelésre", "7C8V6BC", 4000, 2000, 2, 21, 104, 7, "https://wolt.com/hu/hun", "curated"),
    ("on-5", "foodora", "Étel & Kiszállítás", "-80%", "80% kedvezmény (max. 4 000 Ft) első foodora app rendelésre", "NEW4000", 5000, 4000, 1, 30, 164, 5, "https://www.foodora.hu/", "curated"),
    ("on-6", "MediaMarkt.hu", "Elektronika", "-1 000 Ft", "1 000 Ft kupon Tefal konyhai termékekre + ingyen szállítás", "MMTEFAL1000ONL", 10000, 1500, 2, 14, 92, 6, "https://www.mediamarkt.hu/", "curated"),
    ("on-7", "Zalando", "Divat", "-15%", "15% kedvezmény téli ruházatra és lábbelikre", "15SPOOKY", 15000, 2700, 2, 14, 97, 7, "https://www.zalando.hu/", "curated"),
    ("on-8", "Kifli.hu", "Étel & Kiszállítás", "-4 000 Ft", "4 000 Ft kedvezmény online nagybevásárlásra a Kifli.hu-n", "anyasutfoz4000", 15000, 4000, 1, 14, 141, 6, "https://www.kifli.hu/", "curated"),
    ("on-9", "eMAG.hu", "Elektronika", "-20%", "20% szezonális kedvezmény kijelölt eMAG termékekre", "szezon20", 15000, 3200, 4, 10, 88, 22, "https://www.emag.hu/", "curated"),
    ("on-10", "CCC", "Divat", "-50%", "50% kedvezmény a 2. termékre csizmákból és táskákból", "ALL50", 14000, 4500, 2, 14, 121, 3, "https://ccc.eu/hu", "curated"),
    ("on-11", "MODIVO", "Divat", "-3 500 Ft", "3 500 Ft kedvezmény a MODIVO appban prémium márkákra", "MYAPP", 25000, 3500, 1, 14, 86, 5, "https://modivo.hu/", "curated"),
    ("on-12", "Douglas", "Szépség & Drogéria", "-20%", "20% karácsonyi kupon parfümökre és ajándékszettekre", "XMAS20", 18000, 3800, 1, 14, 95, 5, "https://www.douglas.hu/", "curated"),
    ("on-13", "Mömax", "Sport & Otthon", "-30%", "30% karácsonyi kedvezmény ünnepi dekorációra és textíliákra", "KARI2630", 10000, 3900, 3, 15, 78, 4, "https://www.moemax.hu/", "curated"),
    ("on-14", "Libri", "Utazás", "-10%", "10% ünnepi kupon könyvekre, útikönyvekre és ajándékokra", "XMASTV10", 5000, 900, 2, 14, 84, 4, "https://www.libri.hu/", "curated"),
]


def init_db(db_path: Optional[str] = None) -> None:
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS malls (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                city TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                radius_m INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS stores (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                brand_short TEXT NOT NULL,
                category TEXT NOT NULL,
                mall_id TEXT,
                mall_name TEXT NOT NULL,
                address TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                radius_meters INTEGER NOT NULL,
                FOREIGN KEY (mall_id) REFERENCES malls(id)
            );

            CREATE TABLE IF NOT EXISTS store_coupons (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                title TEXT NOT NULL,
                discount_badge TEXT NOT NULL,
                code TEXT NOT NULL,
                min_spend_huf INTEGER NOT NULL,
                estimated_saving_huf INTEGER NOT NULL,
                expires_label TEXT NOT NULL,
                verified_label TEXT NOT NULL,
                barcode_digits TEXT NOT NULL,
                note TEXT NOT NULL,
                FOREIGN KEY (store_id) REFERENCES stores(id)
            );

            CREATE TABLE IF NOT EXISTS online_coupons (
                id TEXT PRIMARY KEY,
                store_name TEXT NOT NULL,
                category TEXT NOT NULL,
                discount_label TEXT NOT NULL,
                title TEXT NOT NULL,
                code TEXT NOT NULL,
                min_spend_huf INTEGER NOT NULL,
                estimated_saving_huf INTEGER NOT NULL,
                verified_at_iso TEXT NOT NULL,
                expires_at_iso TEXT NOT NULL,
                works_count INTEGER NOT NULL,
                failed_count INTEGER NOT NULL,
                affiliate_url TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'curated',
                UNIQUE(source, code)
            );

            CREATE TABLE IF NOT EXISTS user_stats (
                device_id TEXT PRIMARY KEY,
                total_saved_huf INTEGER NOT NULL DEFAULT 0,
                xp INTEGER NOT NULL DEFAULT 0,
                redemptions_count INTEGER NOT NULL DEFAULT 0,
                votes_count INTEGER NOT NULL DEFAULT 0,
                submissions_count INTEGER NOT NULL DEFAULT 0,
                updated_at_iso TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS redemptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id TEXT NOT NULL,
                coupon_id TEXT NOT NULL,
                store_name TEXT NOT NULL,
                coupon_code TEXT NOT NULL,
                saved_huf INTEGER NOT NULL,
                xp_awarded INTEGER NOT NULL,
                created_at_iso TEXT NOT NULL
            );
            """
        )

        # Idempotent seeding (insert only if tables are empty)
        mall_count = cur.execute("SELECT COUNT(*) FROM malls").fetchone()[0]
        if mall_count == 0:
            cur.executemany(
                "INSERT INTO malls (id, name, city, lat, lng, radius_m) VALUES (?, ?, ?, ?, ?, ?)",
                SEED_MALLS,
            )

        store_count = cur.execute("SELECT COUNT(*) FROM stores").fetchone()[0]
        if store_count == 0:
            cur.executemany(
                """
                INSERT INTO stores
                (id, name, brand_short, category, mall_id, mall_name, address, lat, lng, radius_meters)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_STORES,
            )

        sc_count = cur.execute("SELECT COUNT(*) FROM store_coupons").fetchone()[0]
        if sc_count == 0:
            cur.executemany(
                """
                INSERT INTO store_coupons
                (id, store_id, title, discount_badge, code, min_spend_huf, estimated_saving_huf,
                 expires_label, verified_label, barcode_digits, note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_STORE_COUPONS,
            )

        online_count = cur.execute("SELECT COUNT(*) FROM online_coupons").fetchone()[0]
        if online_count == 0:
            rows = [
                (
                    cid,
                    store_name,
                    cat,
                    disc,
                    title,
                    code,
                    min_spend,
                    est_save,
                    _rel_mins_ago(mins_ago),
                    _rel_days_ahead(days_left),
                    ok_cnt,
                    bad_cnt,
                    aff_url,
                    src,
                )
                for (
                    cid,
                    store_name,
                    cat,
                    disc,
                    title,
                    code,
                    min_spend,
                    est_save,
                    mins_ago,
                    days_left,
                    ok_cnt,
                    bad_cnt,
                    aff_url,
                    src,
                ) in SEED_ONLINE_COUPONS
            ]
            cur.executemany(
                """
                INSERT INTO online_coupons
                (id, store_name, category, discount_label, title, code, min_spend_huf,
                 estimated_saving_huf, verified_at_iso, expires_at_iso, works_count,
                 failed_count, affiliate_url, source)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows,
            )

        conn.commit()
    finally:
        conn.close()
