#!/usr/bin/env python3
"""
Teljes értékű Android / iOS telepíthető PWA (WebAPK) metaadatok és ikonok
generálása a `dist/` mappába az Expo webes exportja után.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path


def generate_icons(assets_icon: Path, dist_dir: Path) -> None:
    targets = [("pwa-192.png", 192), ("pwa-512.png", 512)]
    try:
        from PIL import Image  # type: ignore

        with Image.open(assets_icon) as img:
            rgb = img.convert("RGBA")
            for filename, size in targets:
                resized = rgb.resize((size, size), Image.Resampling.LANCZOS)
                resized.save(dist_dir / filename, format="PNG", optimize=True)
    except Exception:
        for filename, _ in targets:
            shutil.copy2(assets_icon, dist_dir / filename)


def write_manifest(dist_dir: Path, base_url: str) -> None:
    prefix = base_url.rstrip("/")
    start_url = f"{prefix}/" if prefix else "/"
    manifest = {
        "name": "Kupongo — Magyar Kupon Radar",
        "short_name": "Kupongo",
        "description": "Valós GPS alapú magyar bolti és online kuponkereső radar",
        "start_url": start_url,
        "scope": start_url,
        "display": "standalone",
        "orientation": "portrait",
        "background_color": "#0A0B12",
        "theme_color": "#0A0B12",
        "lang": "hu",
        "icons": [
            {
                "src": f"{prefix}/pwa-192.png",
                "sizes": "192x192",
                "type": "image/png",
                "purpose": "any",
            },
            {
                "src": f"{prefix}/pwa-512.png",
                "sizes": "512x512",
                "type": "image/png",
                "purpose": "any maskable",
            },
        ],
    }
    (dist_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def write_service_worker(dist_dir: Path, base_url: str) -> None:
    prefix = base_url.rstrip("/")
    scope = f"{prefix}/" if prefix else "/"
    sw_js = f"""const CACHE_NAME = "kupongo-shell-v210";

self.addEventListener("install", (event) => {{
  self.skipWaiting();
}});

self.addEventListener("activate", (event) => {{
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
}});

self.addEventListener("fetch", (event) => {{
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("{scope}")) return;
  if (url.pathname.endsWith("coupons-feed.json")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {{
        if (res && res.status === 200) {{
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }}
        return res;
      }})
      .catch(() => caches.match(req))
  );
}});
"""
    (dist_dir / "sw.js").write_text(sw_js, encoding="utf-8")


def write_privacy_policy(dist_dir: Path, base_url: str) -> None:
    prefix = base_url.rstrip("/")
    home_url = f"{prefix}/" if prefix else "/"
    privacy_html = f"""<!DOCTYPE html>
<html lang="hu">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kupongo — Adatvédelmi Tájékoztató / Privacy Policy</title>
  <style>
    :root {{ color-scheme: dark; }}
    body {{
      margin: 0;
      padding: 24px 16px 48px;
      background: #0A0B12;
      color: #F8F7FA;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.65;
    }}
    main {{
      max-width: 780px;
      margin: 0 auto;
      background: #141222;
      border: 1px solid rgba(31, 214, 198, 0.35);
      border-radius: 18px;
      padding: 24px;
    }}
    h1 {{ margin-top: 0; color: #1FD6C6; font-size: 24px; }}
    h2 {{ color: #F6C85F; font-size: 17px; margin-top: 24px; }}
    a {{ color: #1FD6C6; }}
    .meta {{ color: #B4AFC8; font-size: 13px; margin-bottom: 18px; }}
    .badge {{
      display: inline-block;
      background: rgba(201, 74, 120, 0.22);
      border: 1px solid #C94A78;
      color: #FFD6E5;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 10px;
    }}
    ul {{ padding-left: 20px; }}
    hr {{ border: 0; border-top: 1px solid rgba(255,255,255,0.12); margin: 28px 0; }}
  </style>
</head>
<body>
  <main>
    <div class="badge">hu.kupongo.app · Magyar &amp; English</div>
    <h1>Kupongo — Adatvédelmi Tájékoztató</h1>
    <p class="meta">Hatályos: 2026. december 10. · Alkalmazásazonosító: <code>hu.kupongo.app</code> · <a href="{home_url}">Vissza a Kupongo webalkalmazáshoz</a></p>

    <h2>1. Milyen adatokat kezel az alkalmazás?</h2>
    <ul>
      <li><strong>Tartózkodási hely (GPS / Helyadatok — Előtér és opcionálisan Háttér):</strong> Az alkalmazás kizárólag arra használja a helyadatokat, hogy megtalálja a közeledben lévő magyarországi üzleteket és plázákat (OpenStreetMap Overpass / Nominatim API lekérdezésekkel), valamint hogy a telefonod és Wear OS okosórád helyalapú értesítést küldjön akkor is, ha az alkalmazás a háttérben fut vagy be van zárva (geofencing).</li>
      <li><strong>Helyben tárolt adatok (eszközön):</strong> A hozzáadott törzsvásárlói kártyaszámaid, elmentett kuponjaid, radar sugár/cooldown beállításaid és beváltási statisztikáid kizárólag a saját készüléked helyi tárhelyén (<code>AsyncStorage</code>) tárolódnak.</li>
      <li><strong>Nincs kötelező regisztráció, nincs reklámkövetés:</strong> A Kupongo nem kér e-mail címet, nevet, jelszót vagy bankkártyaadatot, és nem tartalmaz harmadik féltől származó hirdetési (SDK) vagy keresztalkalmazásos nyomkövetést.</li>
    </ul>

    <h2>2. Harmadik fél szolgáltatások</h2>
    <ul>
      <li><strong>OpenStreetMap (Overpass API &amp; Nominatim):</strong> Valós közeli üzletek lekérdezéséhez az aktuális koordináták körzetét továbbítja HTTPS kapcsolaton keresztül.</li>
      <li><strong>GitHub Pages kuponlista (<code>coupons-feed.json</code>):</strong> Nyilvánosan ellenőrzött magyar online kuponlista letöltése HTTPS kapcsolaton.</li>
      <li><strong>Hivatalos bolti alkalmazások megnyitása:</strong> Ha egy üzlet saját hűségkártya-alkalmazását vagy weboldalát nyitod meg, az adott szolgáltató saját adatkezelése lép érvénybe. A Kupongo független kedvezménykereső alkalmazás; a megjelenített védjegyek a jogosultak tulajdonai.</li>
    </ul>

    <h2>3. Adatok törlése és visszavonás</h2>
    <p>A helyadat- és értesítési engedélyt bármikor visszavonhatod az Android rendszerbeállításokban. Az alkalmazáson belül mentett összes klubkártya, kupon és statisztika egy koppintással törölhető a <strong>Tárca → Adatvédelem &amp; Helyi adatok → Összes helyi adat törlése</strong> gombbal, illetve az alkalmazás eltávolításával.</p>

    <h2>4. Kapcsolat</h2>
    <p>Adatvédelmi vagy támogatási kérdés esetén: <a href="https://github.com/peklaszlo777-glitch/Kupongo/issues">https://github.com/peklaszlo777-glitch/Kupongo/issues</a></p>

    <hr />

    <h1>Kupongo — Privacy Policy (English Summary)</h1>
    <p class="meta">Effective Date: December 10, 2026 · Package: <code>hu.kupongo.app</code></p>
    <p><strong>Location Data (Foreground &amp; Optional Background):</strong> Kupongo accesses device location (including in the background when the app is closed or not in use, if explicitly permitted by the user) solely to discover nearby Hungarian retail stores and shopping malls and to deliver local geofence coupon alerts to your phone and paired Wear OS watch. Location coordinates are never sold and are never used for advertising.</p>
    <p><strong>Local Storage &amp; No User Accounts:</strong> Loyalty card barcodes, saved coupons, and preferences are stored locally on your device. No account sign-up is required. Users can wipe all locally saved data anytime in-app via <em>Tárca → Adatvédelem &amp; Helyi adatok</em> or by uninstalling the app.</p>
    <p><strong>Contact:</strong> <a href="https://github.com/peklaszlo777-glitch/Kupongo/issues">github.com/peklaszlo777-glitch/Kupongo/issues</a></p>
  </main>
</body>
</html>
"""
    (dist_dir / "privacy.html").write_text(privacy_html, encoding="utf-8")


def patch_html(html_path: Path, base_url: str) -> None:
    if not html_path.is_file():
        return
    prefix = base_url.rstrip("/")
    html = html_path.read_text(encoding="utf-8")

    # Replace stale theme-color & viewport if present
    html = re.sub(
        r'<meta\s+name="viewport"\s+content="[^"]*"\s*/?>',
        '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />',
        html,
    )
    html = re.sub(
        r'<meta\s+name="theme-color"\s+content="[^"]*"\s*/?>',
        '<meta name="theme-color" content="#0A0B12" />',
        html,
    )

    head_inject = (
        f'<link rel="manifest" href="{prefix}/manifest.json" />\n'
        f'<link rel="apple-touch-icon" href="{prefix}/pwa-192.png" />\n'
        f'<meta name="mobile-web-app-capable" content="yes" />\n'
        f'<meta name="apple-mobile-web-app-capable" content="yes" />\n'
        f'<meta name="apple-mobile-web-app-title" content="Kupongo" />\n'
        '<style id="kupongo-android-fix">\n'
        '  *, *::before, *::after { box-sizing: border-box; }\n'
        '  html, body, #root {\n'
        '    width: 100% !important;\n'
        '    max-width: 100% !important;\n'
        '    height: 100%;\n'
        '    margin: 0;\n'
        '    padding: 0;\n'
        '    background-color: #0A0B12 !important;\n'
        '    overflow-x: hidden !important;\n'
        '    overscroll-behavior-x: none;\n'
        '  }\n'
        '</style>'
    )
    if f'{prefix}/manifest.json' not in html and "</head>" in html:
        html = html.replace("</head>", f"  {head_inject}\n  </head>", 1)

    sw_script = f"""<script>
if ("serviceWorker" in navigator) {{
  window.addEventListener("load", function () {{
    navigator.serviceWorker.register("{prefix}/sw.js", {{ scope: "{prefix}/" }}).catch(function () {{}});
  }});
}}
</script>"""
    if f'{prefix}/sw.js' not in html and "</body>" in html:
        html = html.replace("</body>", f"{sw_script}\n</body>", 1)

    html_path.write_text(html, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", default="dist")
    parser.add_argument("--assets-icon", default="assets/icon.png")
    parser.add_argument("--base-url", default="/Kupongo")
    args = parser.parse_args()

    dist_dir = Path(args.dist)
    dist_dir.mkdir(parents=True, exist_ok=True)
    generate_icons(Path(args.assets_icon), dist_dir)
    write_manifest(dist_dir, args.base_url)
    write_service_worker(dist_dir, args.base_url)
    write_privacy_policy(dist_dir, args.base_url)
    patch_html(dist_dir / "index.html", args.base_url)
    patch_html(dist_dir / "404.html", args.base_url)
    print(f"Prepared Android/iOS installable PWA + privacy.html in {dist_dir} (base={args.base_url})")


if __name__ == "__main__":
    main()
