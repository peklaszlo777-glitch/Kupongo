from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from db import init_db
from main import app


class KupongoApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self._db_path = str(Path(self._tmpdir.name) / "test_kupongo.db")
        os.environ["KUPONGO_DB_PATH"] = self._db_path
        init_db(self._db_path)
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        os.environ.pop("KUPONGO_DB_PATH", None)
        self._tmpdir.cleanup()

    def test_1_health_endpoint_seeded_counts(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["stores_count"], 22)
        self.assertEqual(body["malls_count"], 8)
        self.assertEqual(body["online_coupons_count"], 14)

    def test_2_westend_nearby_mall_summary_and_18_region_cap(self) -> None:
        # With 22 seeded stores across Hungary, limit=50 must clamp cleanly to 18 (iOS geofence cap)
        res = self.client.get(
            "/api/v1/stores/nearby",
            params={"lat": 47.5136, "lng": 19.0599, "radius_m": 150, "limit": 50},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["limit_applied"], 18)
        self.assertEqual(len(body["stores"]), 18)
        dists = [s["distance_meters"] for s in body["stores"]]
        self.assertEqual(dists, sorted(dists))

        mall_summary = body["mall_summary"]
        self.assertIsNotNone(mall_summary)
        self.assertEqual(mall_summary["mall_id"], "westend")
        self.assertEqual(mall_summary["total_stores"], 5)
        self.assertEqual(mall_summary["stores_with_coupons"], 3)
        self.assertEqual(mall_summary["total_active_coupons"], 5)
        self.assertIn("Westend", mall_summary["headline"])

    def test_3_non_mall_location_has_null_mall_summary(self) -> None:
        res = self.client.get(
            "/api/v1/stores/nearby",
            params={"lat": 47.4865, "lng": 19.0200, "radius_m": 150, "limit": 18},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIsNone(body["mall_summary"])
        self.assertLessEqual(len(body["stores"]), 18)

    def test_4_online_coupons_filtering(self) -> None:
        res_all = self.client.get("/api/v1/online-coupons")
        self.assertEqual(res_all.status_code, 200)
        self.assertEqual(res_all.json()["count"], 14)

        res_q = self.client.get("/api/v1/online-coupons", params={"q": "Alza"})
        self.assertEqual(res_q.status_code, 200)
        self.assertEqual(res_q.json()["count"], 1)
        self.assertEqual(res_q.json()["coupons"][0]["store_name"], "Alza.hu")

        res_cat = self.client.get(
            "/api/v1/online-coupons",
            params={"category": "Elektronika", "min_trust": 90},
        )
        self.assertEqual(res_cat.status_code, 200)
        coupons = res_cat.json()["coupons"]
        self.assertGreater(len(coupons), 0)
        for c in coupons:
            self.assertEqual(c["category"], "Elektronika")
            self.assertGreaterEqual(c["trust_score"], 90)

    def test_5_voting_updates_counts_status_warning_and_awards_xp(self) -> None:
        device_id = "dev-vote-tester"
        r1 = self.client.post(
            "/api/v1/online-coupons/on-1/vote",
            json={"worked": True, "device_id": device_id},
        )
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r1.json()["coupon"]["works_count"], 149)
        self.assertEqual(r1.json()["xp_awarded"], 15)

        for _ in range(9):
            r_bad = self.client.post(
                "/api/v1/online-coupons/on-9/vote",
                json={"worked": False, "device_id": device_id},
            )
            self.assertEqual(r_bad.status_code, 200)

        emag = r_bad.json()["coupon"]
        self.assertLess(emag["trust_score"], 75)
        self.assertEqual(emag["status"], "warning")

        stats = self.client.get(f"/api/v1/stats/{device_id}").json()
        self.assertEqual(stats["votes_count"], 10)
        self.assertEqual(stats["xp"], 150)

    def test_6_community_coupon_creation_awards_50_xp(self) -> None:
        device_id = "dev-creator"
        res = self.client.post(
            "/api/v1/online-coupons",
            json={
                "store_name": "Kifli.hu",
                "category": "Étel & Kiszállítás",
                "discount_label": "-3 000 Ft",
                "title": "3 000 Ft kedvezmény első nagybevásárlásra",
                "code": "kiflivice3k",
                "min_spend_huf": 15000,
                "estimated_saving_huf": 3000,
                "device_id": device_id,
            },
        )
        self.assertEqual(res.status_code, 201)
        body = res.json()
        self.assertEqual(body["coupon"]["code"], "KIFLIVICE3K")
        self.assertEqual(body["coupon"]["source"], "community")
        self.assertEqual(body["xp_awarded"], 50)

        stats = self.client.get(f"/api/v1/stats/{device_id}").json()
        self.assertEqual(stats["submissions_count"], 1)
        self.assertEqual(stats["xp"], 50)

    def test_7_dognet_feed_import_and_idempotent_upsert(self) -> None:
        payload = {
            "network": "dognet",
            "items": [
                {
                    "external_id": "dg-901",
                    "store_name": "Ecipo.hu",
                    "category": "Divat",
                    "discount_label": "-20%",
                    "title": "20% kedvezmény téli csizmákra Dognet feedből",
                    "code": "ecipo20hu",
                    "min_spend_huf": 25000,
                    "estimated_saving_huf": 5000,
                    "affiliate_url": "https://www.ecipo.hu/",
                }
            ],
        }
        r1 = self.client.post("/api/v1/coupons/import-feed", json=payload)
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r1.json()["inserted"], 1)
        self.assertEqual(r1.json()["updated"], 0)
        self.assertEqual(r1.json()["total"], 15)

        payload["items"][0]["title"] = "25% kedvezmény frissített Dognet ajánlat"
        r2 = self.client.post("/api/v1/coupons/import-feed", json=payload)
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(r2.json()["inserted"], 0)
        self.assertEqual(r2.json()["updated"], 1)
        self.assertEqual(r2.json()["total"], 15)

    def test_8_redemptions_and_vice_rank_progression(self) -> None:
        device_id = "dev-vip"
        initial = self.client.get(f"/api/v1/stats/{device_id}").json()
        self.assertEqual(initial["xp"], 0)
        self.assertEqual(initial["rank"]["level"], 1)
        self.assertEqual(initial["rank"]["title"], "Utca Újonca")

        for i in range(5):
            r = self.client.post(
                "/api/v1/redemptions",
                json={
                    "device_id": device_id,
                    "coupon_id": f"sc-test-{i}",
                    "store_name": "Rossmann Westend",
                    "coupon_code": "ROSSPLUS20",
                    "saved_huf": 1600,
                },
            )
            self.assertEqual(r.status_code, 200)

        final_stats = r.json()["stats"]
        self.assertEqual(final_stats["total_saved_huf"], 8000)
        self.assertEqual(final_stats["redemptions_count"], 5)
        self.assertEqual(final_stats["xp"], 200)
        self.assertEqual(final_stats["rank"]["level"], 2)
        self.assertEqual(final_stats["rank"]["title"], "Kupon Vadász")

    def test_9_nationwide_debrecen_mall_and_watch_wallet_pass(self) -> None:
        # Teleport to Fórum Debrecen -> checks nationwide mall summary
        res_deb = self.client.get(
            "/api/v1/stores/nearby",
            params={"lat": 47.5316, "lng": 21.6273, "radius_m": 150, "limit": 18},
        )
        self.assertEqual(res_deb.status_code, 200)
        deb_body = res_deb.json()
        mall_summary = deb_body["mall_summary"]
        self.assertIsNotNone(mall_summary)
        self.assertEqual(mall_summary["mall_id"], "forum-debrecen")
        self.assertEqual(mall_summary["total_stores"], 2)
        self.assertEqual(mall_summary["stores_with_coupons"], 1)

        # Apple Wallet (.pkpass) & Google Wallet pass endpoint for Rossmann Westend
        res_pass = self.client.get("/api/v1/wallet-pass/store-rossmann")
        self.assertEqual(res_pass.status_code, 200)
        pass_body = res_pass.json()
        self.assertTrue(pass_body["has_coupons"])
        pk = pass_body["apple_pkpass"]
        self.assertEqual(pk["formatVersion"], 1)
        self.assertAlmostEqual(pk["relevantLocations"][0]["latitude"], 47.5138, places=4)
        self.assertGreater(len(pk["barcodes"]), 0)
        self.assertEqual(pk["barcodes"][0]["message"], "5990001204882")
        self.assertEqual(pass_body["google_wallet"]["barcode"]["value"], "5990001204882")

        # Unknown store returns 404
        res_404 = self.client.get("/api/v1/wallet-pass/nonexistent")
        self.assertEqual(res_404.status_code, 404)


if __name__ == "__main__":
    unittest.main()
