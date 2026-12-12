#!/usr/bin/env python3
"""Nova ile Dersler: PhET simülasyonlarını (HTML5, İngilizce) indirir, yerelden açılacak hale getirir.

Lisans: PhET'in 29 Mart 2026'dan ÖNCE yayımlanan HTML simülasyonları CC BY 4.0
  (https://phet.colorado.edu/en/licensing/html). Sonraki sürümler bu metnin dışında (yeni lisans: kurucu kararı
  bekliyor), bu yüzden her sim için 29 Mart 2026'dan önce derlenmiş eski bir sürüm adıyla indirilir:
    https://phet.colorado.edu/sims/html/<sim>/<sürüm>/<sim>_en.html
  Dosyadaki phet.chipper.version ve phet.chipper.buildTimestamp denetlenir; tarih sınırı geçilmişse betik durur.

Yapılan değişiklikler (CC BY 4.0 değişikliğin belirtilmesini ister; künyede yazar):
  1. İzleme betikleri çıkarılır: "yotta/immediate.gif" içeren satır içi <script> (PhET sayım pikseli, Google Tag Manager,
     Google Analytics 4; tam olarak bir tane bulunmazsa betik durur) ve sunucunun dosya sonuna eklediği Cloudflare Web
     Analytics betiği (static.cloudflareinsights.com).
  2. <meta charset> satırının hemen ardına sıkı bir Content-Security-Policy eklenir: dış kökene hiçbir istek gidemez (güncelleme denetimi dahil).
  3. area-builder dosyasının başında kalmış "<<<<<<< HEAD" satırı (PhET'in kendi derleme artığı) silinir.
  Simülasyonun kendisi, PhET logosu ve menüsü değişmez.

Kullanım:  python3 scripts/phet-indir.py
Çıktı:     dersler/phet/<sim>_en.html ve dersler/content/deneyler.json
"""
import hashlib
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dersler" / "phet"
KATALOG = ROOT / "dersler" / "content" / "deneyler.json"
UA = {"User-Agent": "dersler-phet-indirici/1.0"}
SINIR = "2026-03-29"  # bu tarihten önce yayımlanan sürümler CC BY 4.0

CSP = ("default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; "
       "worker-src 'self' blob:; frame-src 'none'; form-action 'none'; base-uri 'none'")

# sim, sürüm (29 Mart 2026 öncesi), adlar, eşlenen dersler (dersler.json id), Nova'ya kısa not
SIMS = [
    ("make-a-ten", "1.0.32", "Make a Ten", "On'u tamamla", ["addition"],
     "Make a Ten: she drags number cards together to make ten and adds bigger numbers."),
    ("number-compare", "1.0.11", "Number Compare", "Sayıları karşılaştır", ["comparing-numbers"],
     "Number Compare: she compares two groups of objects and two numbers (greater than, less than, equal to)."),
    ("arithmetic", "1.2.7", "Arithmetic", "Aritmetik", ["multiplication", "division"],
     "Arithmetic: a multiplication table game with Multiply, Factor and Divide screens."),
    ("fractions-intro", "1.0.31", "Fractions: Intro", "Kesirlere giriş", ["fractions"],
     "Fractions: Intro: she builds fractions with pies and bars and changes the numerator and the denominator."),
    ("area-builder", "1.1.36", "Area Builder", "Alan kurucu", ["shapes"],
     "Area Builder: she builds rectangles and other shapes from unit squares and counts sides and squares."),
    ("states-of-matter-basics", "1.2.21", "States of Matter: Basics", "Maddenin halleri", ["states-of-matter"],
     "States of Matter: Basics: she heats and cools water, oxygen and other matter and watches solid, liquid and gas."),
    ("forces-and-motion-basics", "2.6.2", "Forces and Motion: Basics", "Kuvvet ve hareket", ["forces"],
     "Forces and Motion: Basics: tug of war, pushing a box, friction and speed."),
    ("faradays-electromagnetic-lab", "1.0.5", "Faraday's Electromagnetic Lab", "Mıknatıs laboratuvarı", ["magnets"],
     "Faraday's Electromagnetic Lab: she moves a bar magnet and a compass and sees the magnetic field and the north and south poles."),
]


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise RuntimeError(f"{url}: {e}")
            time.sleep(2 * (i + 1))


def hazirla(sim, version, raw):
    html = raw.decode("utf-8")
    v = re.search(r"phet\.chipper\.version = '([^']+)'", html)
    ts = re.search(r"phet\.chipper\.buildTimestamp = '(\d{4}-\d\d-\d\d) [^']*'", html)
    if not v or v.group(1) != version:
        raise SystemExit(f"{sim}: sürüm tutmuyor ({v.group(1) if v else 'yok'} / {version})")
    if not ts or ts.group(1) >= SINIR:
        raise SystemExit(f"{sim}: yayın tarihi {ts.group(1) if ts else 'yok'}; {SINIR} öncesi olmalı (CC BY 4.0)")
    # 1) izleme betiği
    blocks = [m for m in re.finditer(r"<script[^>]*>(?:(?!</script>).)*?yotta/immediate\.gif.*?</script>", html, re.S)]
    if len(blocks) != 1:
        raise SystemExit(f"{sim}: izleme betiği {len(blocks)} kez bulundu (1 bekleniyordu)")
    b = blocks[0]
    html = html[:b.start()] + "<!-- Gülce Hub: PhET izleme betiği (sayım pikseli, Google Tag Manager, Google Analytics) çıkarıldı -->" + html[b.end():]
    # Cloudflare Web Analytics betiği (PhET'in sunucusu dosyayı verirken sona ekliyor)
    html, n_cf = re.subn(r'<script[^>]*src="https://static\.cloudflareinsights\.com/[^"]*"[^>]*></script>', "", html)
    if n_cf > 1:
        raise SystemExit(f"{sim}: Cloudflare betiği {n_cf} kez bulundu")
    for kalan in ("cloudflareinsights", "yotta/immediate.gif", "googletagmanager.com", "google-analytics.com/analytics"):
        if kalan in html:
            raise SystemExit(f"{sim}: izleme kalıntısı: {kalan}")
    # 3) derleme artığı
    html = re.sub(r"\A(<!DOCTYPE HTML>\s*\n)<<<<<<< HEAD\n", r"\1", html)
    # 2) CSP
    head = re.search(r'<meta charset="utf-8"\s*/?>', html)  # charset ilk 1024 baytta kalsın: CSP ondan sonra
    if not head or head.start() > 1024:
        raise SystemExit(f"{sim}: <meta charset> başta yok")
    meta = f'\n  <meta http-equiv="Content-Security-Policy" content="{CSP}"/>'
    html = html[:head.end()] + meta + html[head.end():]
    return html, ts.group(1)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sims = []
    for sim, version, title, title_tr, lessons, nova in SIMS:
        url = f"https://phet.colorado.edu/sims/html/{sim}/{version}/{sim}_en.html"
        raw = get(url)
        html, published = hazirla(sim, version, raw)
        dest = OUT / f"{sim}_en.html"
        dest.write_text(html, "utf-8")
        size = dest.stat().st_size
        sims.append({
            "id": sim, "title": title, "titleTr": title_tr, "version": version, "published": published,
            "file": f"phet/{sim}_en.html", "bytes": size, "lessons": lessons, "nova": nova,
            "sourceUrl": url, "simPage": f"https://phet.colorado.edu/en/simulations/{sim}",
            "sha256Original": hashlib.sha256(raw).hexdigest(),
            "license": "CC BY 4.0",
        })
        print(f"  {sim} {version} ({published}): {size / 1048576:.2f} MB → {', '.join(lessons)}")
    katalog = {
        "schema": 1,
        "about": "PhET simulations for Nova ile Dersler (\"Deneyle\" button). Historical PhET HTML simulations published before "
                 "2026-03-29, licensed CC BY 4.0. Served from this site; nothing is loaded from phet.colorado.edu.",
        "attribution": "Simulation by PhET Interactive Simulations, University of Colorado Boulder, licensed under CC BY 4.0 (https://phet.colorado.edu)",
        "license": {"name": "CC BY 4.0", "url": "https://creativecommons.org/licenses/by/4.0/",
                    "terms": "https://phet.colorado.edu/en/licensing/html"},
        "changes": "Tracking scripts (PhET ping, Google Tag Manager, Google Analytics, Cloudflare Web Analytics) removed; a Content-Security-Policy blocks all "
                   "requests to other sites (update check included). The simulation, the PhET logo and the menus are unchanged.",
        "changesTr": "Değişiklik: izleme betikleri (PhET sayımı, Google Tag Manager, Google Analytics, Cloudflare) çıkarıldı; dış sitelere istek "
                     "(güncelleme denetimi dahil) engellendi. Simülasyon ve PhET logosu değişmedi.",
        "sims": sims,
    }
    KATALOG.write_text(json.dumps(katalog, ensure_ascii=False, indent=1) + "\n", "utf-8")
    total = sum(s["bytes"] for s in sims)
    print(f"\n{len(sims)} sim, toplam {total / 1048576:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
