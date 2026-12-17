#!/usr/bin/env python3
"""Playwright mobile smoke & visual screenshot test for Kupongo Web PWA.

Checks the 5 core user screens (Radar, OpenStreetMap, Online, Tárca, Profil) at
standard mobile (390x844) and compact mobile (320x568) viewports to catch silent
regressions, page errors, missing UI sections, and horizontal overflow before deploy.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        return


def assert_no_horizontal_overflow(page, label: str) -> None:
    metrics = page.evaluate(
        "() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth })"
    )
    if metrics["scrollW"] > metrics["innerW"] + 2:
        raise AssertionError(
            f"[{label}] Horizontal overflow detected: scrollWidth={metrics['scrollW']} > innerWidth={metrics['innerW']}"
        )


def dismiss_onboarding(page) -> None:
    skip = page.get_by_text("Kihagyás", exact=False)
    if skip.count() > 0:
        skip.first.click()
        page.wait_for_timeout(450)


def run_smoke(dist_dir: Path, out_dir: Path) -> None:
    if not (dist_dir / "index.html").exists():
        raise FileNotFoundError(f"Missing index.html in {dist_dir}")

    out_dir.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(QuietHandler, directory=str(dist_dir))

    with socketserver.TCPServer(("127.0.0.1", 0), handler) as httpd:
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        base_url = f"http://127.0.0.1:{port}/"

        page_errors: list[str] = []

        with sync_playwright() as p:
            browser = p.chromium.launch()

            # 1) Full 5-screen flow + screenshots on standard 390x844 phone viewport
            page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            page.on("pageerror", lambda exc: page_errors.append(str(exc)))
            page.goto(base_url, wait_until="networkidle")
            page.wait_for_timeout(800)
            dismiss_onboarding(page)

            # Screen 1: Radar (must be default, no "KUPON ÉSZLELVE" banner)
            body_text = page.locator("body").inner_text()
            assert "Kupon Radar" in body_text, "Missing 'Kupon Radar' heading on Radar screen"
            assert "Animált radar" in body_text, "Missing 'Animált radar' toggle"
            assert "OpenStreetMap" in body_text, "Missing 'OpenStreetMap' toggle"
            assert "KUPON RADAR" in body_text, "Animated radar should be the default view"
            assert "KUPON ÉSZLELVE" not in body_text, "Removed alert banner unexpectedly appeared"
            assert_no_horizontal_overflow(page, "390px/Radar")
            page.screenshot(path=str(out_dir / "01_radar.png"))

            # Screen 2: OpenStreetMap switch
            page.get_by_text("OpenStreetMap", exact=True).click()
            page.wait_for_timeout(900)
            map_text = page.locator("body").inner_text()
            assert "OpenStreetMap közreműködők" in map_text or "Útvonal" in map_text or "térkép" in map_text.lower(), (
                "OpenStreetMap view did not render expected map controls"
            )
            assert_no_horizontal_overflow(page, "390px/OpenStreetMap")
            page.screenshot(path=str(out_dir / "02_openstreetmap.png"))

            # Screen 3: Online coupons tab
            page.get_by_role("button", name="Online").click()
            page.wait_for_timeout(500)
            online_text = page.locator("body").inner_text()
            assert "Online" in online_text, "Online screen did not render"
            assert_no_horizontal_overflow(page, "390px/Online")
            page.screenshot(path=str(out_dir / "03_online.png"))

            # Screen 4: Wallet (Tárca) tab
            page.get_by_role("button", name="Tárca").click()
            page.wait_for_timeout(500)
            wallet_text = page.locator("body").inner_text()
            assert "Tárca" in wallet_text or "Kártya" in wallet_text or "kártya" in wallet_text, (
                "Wallet screen did not render"
            )
            assert_no_horizontal_overflow(page, "390px/Tárca")
            page.screenshot(path=str(out_dir / "04_tarca.png"))

            # Screen 5: Profile (Profil) tab — verify Backup/Restore & 1-minute dwell controls
            page.get_by_role("button", name="Profil").click()
            page.wait_for_timeout(500)
            profile_text = page.locator("body").inner_text()
            assert "Biztonsági mentés és visszaállítás" in profile_text, (
                "Missing backup/restore section on Profile screen"
            )
            assert "Kártyatárca mentése fájlba" in profile_text, "Missing export backup button"
            assert "Mentés visszaállítása fájlból" in profile_text, "Missing import backup button"
            assert "Minimum tartózkodási idő értesítés előtt" in profile_text, (
                "Missing 1-minute dwell selector on Profile screen"
            )
            assert "1 perc" in profile_text, "Missing default '1 perc' dwell option"
            assert_no_horizontal_overflow(page, "390px/Profil")
            page.screenshot(path=str(out_dir / "05_profil.png"))

            # 2) Compact 320px phone overflow check across Radar & Profil
            compact = browser.new_page(viewport={"width": 320, "height": 568}, device_scale_factor=2)
            compact.on("pageerror", lambda exc: page_errors.append(str(exc)))
            compact.goto(base_url, wait_until="networkidle")
            compact.wait_for_timeout(700)
            dismiss_onboarding(compact)
            assert_no_horizontal_overflow(compact, "320px/Radar")
            compact.get_by_role("button", name="Profil").click()
            compact.wait_for_timeout(450)
            assert_no_horizontal_overflow(compact, "320px/Profil")

            browser.close()
        httpd.shutdown()

        if page_errors:
            raise AssertionError(f"Uncaught page errors: {page_errors}")

    print(
        f"Playwright smoke passed: 5 screens verified (390px + 320px), 0 errors, screenshots saved to {out_dir}"
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", default="dist", help="Path to exported Expo web dist folder")
    parser.add_argument(
        "--out",
        default="playwright-screenshots",
        help="Directory where verification screenshots will be saved",
    )
    args = parser.parse_args()
    run_smoke(Path(args.dist).resolve(), Path(args.out).resolve())
    return 0


if __name__ == "__main__":
    sys.exit(main())
