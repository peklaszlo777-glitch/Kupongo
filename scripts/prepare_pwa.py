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
    sw_js = f"""const CACHE_NAME = "kupongo-shell-v24";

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
    patch_html(dist_dir / "index.html", args.base_url)
    patch_html(dist_dir / "404.html", args.base_url)
    print(f"Prepared Android/iOS installable PWA in {dist_dir} (base={args.base_url})")


if __name__ == "__main__":
    main()
