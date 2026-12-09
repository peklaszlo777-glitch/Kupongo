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
    ("sc-ross-1", "store-rossmann", "20% kedvezmény minden Rossmann+ saját márkás termékre", "-20%", "ROSSPLUS20", 4000, 1600, "2026.12.20.", "Ma ellenőrizve", "5990001204882", "Kasszánál vagy az önkiszolgáló terminálnál olvasható be."),
    ("sc-ross-2", "store-rossmann", "1 500 Ft azonnali jóváírás 12 000 Ft feletti vásárlásnál", "-1 500 Ft", "VICE1500", 12000, 1500, "2026.12.31.", "Ma ellenőrizve", "5990001209917", "Más akciós termékekre is érvényes."),
    ("sc-mm-1", "store-mediamarkt", "8% extra kedvezmény fejhallgatókra és okosórákra", "-8%", "MMHANG08", 25000, 3200, "2026.12.18.", "Ma ellenőrizve", "5990003301124", "Készletes áruházi termékekre érvényes a pénztárnál."),
    ("sc-mm-2", "store-mediamarkt", "Ingyenes kijelzővédő fólia felhelyezés új mobil mellé", "AJÁNDÉK", "MMFOLIA", 49990, 4990, "2026.12.24.", "Tegnap ellenőrizve", "5990003304453", "A szervizpultnál mutasd fel a kódot!"),
    ("sc-dm-1", "store-dm", "10x extra Active Beauty pont minden arcápolási termékre", "10x PONT", "DMARC10X", 3500, 900, "2026.12.22.", "Ma ellenőrizve", "5990004407781", "Active Beauty kártyával együtt érvényes."),
    ("sc-alza-1", "store-alza", "2 500 Ft kedvezmény AlzaBoxos vagy helyszíni átvételnél", "-2 500 Ft", "ALZAVICE25", 29990, 2500, "2026.12.21.", "Ma ellenőrizve", "5990005509012", "Applikációban vagy kiadó terminálon beváltható."),
    ("sc-mc-1", "store-mcdonalds", "Big Mac + közepes sültkrumpli csak 1 990 Ft", "1 990 Ft", "MCBIG1990", 0, 1100, "2026.12.19.", "Ma ellenőrizve", "5990006601100", "Kioszkon a 'Kupon beolvasása' menüben használható."),
    ("sc-mc-2", "store-mcdonalds", "1+1 McCafé Flat White vagy Cappuccino", "1 + 1", "MCCAFE1P1", 0, 1190, "2026.12.28.", "Ma ellenőrizve", "5990006602206", "14:00 után érvényes a McCafé pultoknál."),
    ("sc-sb-1", "store-starbucks", "25% kedvezmény téli Grande italokra saját pohárral", "-25%", "SBWINTER25", 0, 650, "2026.12.30.", "Ma ellenőrizve", "5990007703311", "Rendelés leadásakor jelezd a baristának."),
    ("sc-hm-1", "store-hm", "15% kedvezmény kötött pulóverekre és kabátokra", "-15%", "HMTEL15", 9990, 2400, "2026.12.23.", "Ma ellenőrizve", "5990008804428", "H&M Club tagoknak azonnali érvényesítés."),
    ("sc-dc-1", "store-decathlon", "3 000 Ft kedvezmény téli sportfelszerelésre", "-3 000 Ft", "DECATEL3000", 20000, 3000, "2026.12.27.", "Ma ellenőrizve", "5990009905535", "Decathlon fiók beolvasásával érvényes."),
    ("sc-dg-1", "store-douglas", "20% kedvezmény minden parfüm szettre", "-20%", "DOUGLASSZETT20", 18000, 4200, "2026.12.24.", "Ma ellenőrizve", "5990001106642", "Kivételt képeznek a Chanel és Dior termékek."),
    ("sc-ma-1", "store-mediamarkt-allee", "10% kedvezmény gamer perifériákra az Allee-ban", "-10%", "ALLEEGAME10", 15000, 2500, "2026.12.26.", "Ma ellenőrizve", "5990003308819", "Készlet erejéig, az Allee üzletben."),
    ("sc-ra-1", "store-rossmann-arena", "15% kedvezmény minden vitaminra és étrendkiegészítőre", "-15%", "ARENAVIT15", 5000, 1200, "2026.12.29.", "Ma ellenőrizve", "5990001207739", "Rossmann+ kártyával azonnal levonódik."),
    ("sc-d2-1", "store-dm-mammut", "20x Active Beauty pont hajápolási termékekre", "20x PONT", "MAMMUTDM20", 4000, 1400, "2026.12.25.", "Ma ellenőrizve", "5990004408894", "Csak a Mammut I. dm üzletben."),
    ("sc-re-1", "store-rossmann-etele", "15% kedvezmény arc- és kézápolási újdonságokra", "-15%", "ETELEROSS15", 4500, 1200, "2026.12.29.", "Ma ellenőrizve", "5990001205548", "Etele Plaza 1. emeletén beváltható."),
    ("sc-md-1", "store-mediamarkt-debrecen", "10% extra kedvezmény okosotthon és Bluetooth hangszórókra", "-10%", "DEBRECENMM10", 19990, 2900, "2026.12.27.", "Ma ellenőrizve", "5990003309925", "Fórum Debrecen MediaMarkt pultjánál is érvényes."),
    ("sc-gyor-1", "store-dm-gyor", "15x extra Active Beauty pont téli kozmetikumokra", "15x PONT", "GYORDM15X", 3000, 1100, "2026.12.28.", "Ma ellenőrizve", "5990004409911", "Árkád Győr dm pénztáránál szkenneld be."),
    ("sc-szeg-1", "store-rossmann-szeged", "20% végösszegi kedvezmény 2 Rossmann+ termék vásárlásánál", "-20%", "SZEGEDROSS20", 5000, 1700, "2026.12.30.", "Ma ellenőrizve", "5990001206674", "Árkád Szeged Rossmann üzletében."),
]

SEED_ONLINE_COUPONS = [
    ("on-1", "Alza.hu", "Elektronika", "-5 000 Ft", "5 000 Ft kedvezmény AlzaPlus+ rendeléshez okoseszközökre", "ALZATEL5000", 49990, 5000, 6, 9, 148, 4, "https://www.alza.hu/", "curated"),
    ("on-2", "Notino.hu", "Szépség & Drogéria", "-15%", "15% kedvezmény parfümökre és karácsonyi ajándékcsomagokra", "NOTINO15HU", 14000, 2800, 11, 12, 214, 7, "https://www.notino.hu/", "curated"),
    ("on-3", "About You", "Divat", "-20%", "20% extra kedvezmény téli kabátokra és csizmákra", "AYVICE20", 18000, 4500, 14, 6, 183, 9, "https://www.aboutyou.hu/", "curated"),
    ("on-4", "Wolt", "Étel & Kiszállítás", "-2 000 Ft", "2 × 1 000 Ft kedvezmény éttermi és bevásárlás rendelésekre", "WOLTVICE2K", 4500, 2000, 4, 14, 312, 11, "https://wolt.com/hu/hun", "curated"),
    ("on-5", "Foodora", "Étel & Kiszállítás", "-1 500 Ft", "1 500 Ft azonnali kedvezmény Foodora Market bevásárlásnál", "FDMRKT1500", 7500, 1500, 19, 5, 129, 6, "https://www.foodora.hu/", "curated"),
    ("on-6", "MediaMarkt.hu", "Elektronika", "-10%", "10% kedvezmény háztartási kisgépekre és kávéfőzőkre", "MMKAVE10", 29990, 3500, 23, 8, 94, 5, "https://www.mediamarkt.hu/", "curated"),
    ("on-7", "Zalando", "Divat", "-15%", "15% kedvezmény teljes áras sportcipőkre", "ZALANDO15HU", 22000, 3800, 28, 10, 162, 8, "https://www.zalando.hu/", "curated"),
    ("on-8", "Rossmann Online", "Szépség & Drogéria", "-12%", "12% online végösszegi kupon ingyenes bolti átvétellel", "ROSSONLINE12", 9000, 1400, 9, 11, 175, 4, "https://shop.rossmann.hu/", "curated"),
    ("on-9", "eMAG.hu", "Elektronika", "-3 000 Ft", "3 000 Ft kedvezmény Genius tagoknak játék és tech kategóriában", "EMAGGENIUS3K", 30000, 3000, 37, 4, 88, 22, "https://www.emag.hu/", "curated"),
    ("on-10", "Pepita.hu", "Sport & Otthon", "-1 800 Ft", "1 800 Ft kedvezmény otthon és kert termékekre", "PEPITA1800", 19900, 1800, 42, 15, 74, 3, "https://pepita.hu/", "curated"),
    ("on-11", "Decathlon.hu", "Sport & Otthon", "INGYEN SZÁLL.", "Ingyenes házhozszállítás minden téli ruházatra", "DECAFREE", 12000, 1490, 17, 7, 118, 2, "https://www.decathlon.hu/", "curated"),
    ("on-12", "Playersroom", "Divat", "-20%", "20% kedvezmény Nike és Adidas kollekciókra", "PLAYERS20", 24990, 5000, 55, 3, 54, 21, "https://playersroom.hu/", "curated"),
    ("on-13", "Fizz.hu", "Elektronika", "-4 000 Ft", "4 000 Ft kedvezmény OTP Fizz karácsonyi ajánlatokra", "FIZZKAR4000", 35000, 4000, 13, 16, 109, 4, "https://fizz.hu/", "curated"),
    ("on-14", "Booking.com", "Utazás", "-10%", "10% Genius + téli wellness szállás kedvezmény", "BKTEL10HU", 35000, 6500, 31, 21, 136, 6, "https://www.booking.com/", "curated"),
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
