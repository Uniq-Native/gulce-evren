#!/usr/bin/env python3
"""Okuma köşesi: Book Dash resimli kitaplarını (CC BY 4.0) okuma/content düzenine çevirir.

Kaynaklar (hesapsız, herkese açık):
  - Metin ve resimler: https://github.com/bookdash/bookdash-books (gh-pages dalı; <kitap>/en/index.md, images/NN.jpg,
    images/cover.jpg). Resimlerde yazı yoktur, metin index.md'dedir; iç sayfa resimleri yatay çift sayfadır.
  - Künye ve lisans: https://bookdash.org/books/<kitap>/ (JSON-LD "license" ve "Writer/Illustrator/Designer/Editor"
    satırları). Lisans CC BY 4.0 değilse kitap alınmaz. bookdash.org robots.txt kitap sayfalarına izin verir; indirme
    bağlantıları (?download=, /book-source-files/) kullanılmaz, dosyalar GitHub deposundan gelir.
  Book Dash'in istediği atıf: "Originally published by Book Dash under a Creative Commons CC BY 4.0 license" ve
  yazar, çizer, tasarımcı, editör adları; yapılan değişiklik belirtilir (credit.changes).

Seçim aşağıdaki KITAPLAR listesindedir (yaş, içerik ve sayfa uzunluğuna göre elle seçildi; seviye de elle verildi).
Sözsüz sayfalar çıkarılır (okuma köşesi her sayfada metin ister). Kapak = cover.jpg + kitap adı.

Türkçe ("tr"): Book Dash'te Türkçe sürüm yok. Çeviriler bir JSON dosyasından eklenir:
  python3 scripts/okuma-bookdash.py --tr-dosya ceviri.json   # {"bd01": ["kapak", "sayfa 2", ...], ...}
Bu çeviriler yapay zekâ (Claude) çevirisidir: sayfaya "trMakine": true yazılır, künyede credit.trNote.
Yeniden çalıştırınca İngilizce metni değişmeyen sayfanın Türkçesi korunur.

Kullanım (resim için Pillow gerekir):
  python3 scripts/okuma-bookdash.py              # eksik kitapları ekler, var olan resimleri yeniden indirmez
  python3 scripts/okuma-bookdash.py --yeniden    # resimleri de yeniden indir
Çıktı: okuma/content/bdNN/NN.webp ve okuma/content/hikayeler.json (Global Storybooks hikâyelerine dokunmaz)
"""
import html
import io
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "okuma" / "content"
RAW = "https://raw.githubusercontent.com/bookdash/bookdash-books/gh-pages"
REPO = "https://github.com/bookdash/bookdash-books/tree/gh-pages"
SITE = "https://bookdash.org/books"
UA = {"User-Agent": "okuma-kosesi-indirici/1.0"}
LISANS = "https://creativecommons.org/licenses/by/4.0/"
COVER_MAX = 640     # kapak kare, Global Storybooks resimleriyle aynı boy
WIDE_MAX = 960      # iç sayfa yatay çift sayfa (yaklaşık 2:1)
WEBP_Q = 76
BEKLE = 0.4         # istekler arası nazik bekleme (sn)
TR_NOT = ("Türkçesi yapay zekâ (Claude) çevirisidir; Book Dash'in Türkçe sürümü yok. "
          "Aile içi kullanım için eklendi, özgün metin değildir.")
DEGISIKLIK = "Resimler WebP biçimine çevrilip küçültüldü, sözsüz sayfalar çıkarıldı, Türkçe çeviri eklendi."

# Depoda resmi olmayan kitaplar alınmadı (shongololos-shoes, what-is-it, who-is-our-friend, little-sock, when-i-grow-up,
# hippo-wants-to-dance, the-best-thing-ever, mrs-penguins-palace, the-elephant-in-the-room).
# id, depo klasörü, seviye, bookdash.org adresi (depo adından farklıysa), çıkarılacak sayfalar (index.md sırası, 1'den)
KITAPLAR = [
    ("bd01", "a-house-for-mouse", 1, None, []),
    ("bd02", "come-back-cat", 1, None, []),
    ("bd03", "how-about-you", 1, None, []),
    ("bd04", "is-there-anyone-like-me", 1, None, []),
    ("bd05", "sbus-special-shoes", 1, None, []),
    ("bd06", "whose-button-is-this", 2, None, []),
    ("bd07", "what-if", 2, None, []),
    ("bd08", "a-beautiful-day", 2, None, []),
    ("bd09", "grandpas-gold", 2, None, []),
    ("bd10", "i-will-help-you", 2, None, []),
    ("bd11", "karabos-question", 2, None, []),
    ("bd12", "lara-the-yellow-ladybird", 2, None, []),
    ("bd13", "little-ants-big-plan", 2, None, []),
    ("bd14", "londi-the-dreaming-girl", 2, None, []),
    ("bd15", "rafikis-style", 2, None, []),
    ("bd16", "sleepy-mr-sloth", 2, None, []),
    ("bd17", "thatos-birthday-surprise", 2, None, []),
    ("bd18", "walking-together", 2, None, []),
    ("bd19", "why-is-nita-upside-down", 3, None, []),
    ("bd20", "amazing-daisy", 3, None, []),
    ("bd21", "tortoise-finds-his-home", 3, None, []),
]

# Kaynak metindeki küçük yazım hataları (eksik boşluk, eksik tırnak); anlam değişmez
DUZELT = {
    "thatos-birthday-surprise": [("\nMaybe I will get giant wings", "\n“Maybe I will get giant wings")],
}


def get(url, binary=False, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                data = r.read()
                time.sleep(BEKLE)
                return data if binary else data.decode("utf-8")
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise RuntimeError(f"{url}: {e}")
            time.sleep(2 * (i + 1))


def temizle(satirlar, slug):
    """index.md parçası -> düz metin; satırlar \\n ile, markdown vurguları atılır, tırnak çevresi boşluk düzelir."""
    out = []
    for s in satirlar:
        s = s.strip()
        if not s:
            continue
        s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
        s = re.sub(r"\*(.+?)\*", r"\1", s)
        s = html.unescape(s).replace("\\", "")
        s = re.sub(r"([.!?,…])([“])", r"\1 \2", s)       # Mom.“Say -> Mom. “Say
        s = re.sub(r"”(?=[A-Za-z“])", "” ", s)            # ,”he said -> ,” he said; ”“ -> ” “
        s = re.sub(r":(?=“)", ": ", s)                     # asks:“What -> asks: “What
        s = " ".join(s.split())
        out.append(s)
    t = "\n".join(out)
    t = "\n" + t
    for a, b in DUZELT.get(slug, []):
        t = t.replace(a, b)
    return t.strip()


def oku_md(slug):
    md = get(f"{RAW}/{slug}/en/index.md")
    body = md.split("---", 2)[2]
    title_m = re.search(r"^#\s+(.+)$", body, re.M)
    title = " ".join(title_m.group(1).split()) if title_m else ""
    parcalar = re.split(r"!\[[^\]]*\]\(\{\{\s*site\.image-set\s*\}\}/([^)\s]+)\)", body)
    sayfalar = []
    for img, metin in zip(parcalar[1::2], parcalar[2::2]):
        sayfalar.append({"img": img.strip(), "text": temizle(metin.splitlines(), slug)})
    return title, sayfalar


def kunye(sayfa_slug):
    url = f"{SITE}/{sayfa_slug}/"
    page = get(url)
    roller = {}
    for ad, rol in re.findall(r'<span class="txt-bold">([^<]+)</span>\s*\(([^)]+)\)</h3>', page):
        for r in [x.strip() for x in rol.split(",")]:
            roller.setdefault(r, [])
            ad = html.unescape(ad).strip()
            if ad not in roller[r]:
                roller[r].append(ad)
    lisans, baslik = None, ""
    for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S):
        try:
            d = json.loads(m)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("@type") == "Book":
            lisans = d.get("license")
            if not roller.get("Writer"):
                roller["Writer"] = [a["name"] for a in d.get("author", [])]
            if not roller.get("Illustrator"):
                roller["Illustrator"] = [a["name"] for a in d.get("illustrator", [])]
            baslik = html.unescape(d.get("name") or "")
    return {"url": url, "lisans": lisans, "roller": roller, "baslik": baslik}


def resim(url, dest, en_cok):
    from PIL import Image
    im = Image.open(io.BytesIO(get(url, binary=True))).convert("RGB")
    if max(im.size) > en_cok:
        im.thumbnail((en_cok, en_cok), Image.LANCZOS)
    im.save(dest, "WEBP", quality=WEBP_Q, method=6)
    return im.size


def boy(dest):
    from PIL import Image
    with Image.open(dest) as im:
        return im.size


def main(argv):
    yeniden = "--yeniden" in argv
    tr_dosya = None
    if "--tr-dosya" in argv:
        tr_dosya = json.loads(Path(argv[argv.index("--tr-dosya") + 1]).read_text("utf-8"))
    index_path = OUT / "hikayeler.json"
    data = json.loads(index_path.read_text("utf-8"))
    stories = {s["id"]: s for s in data["stories"]}
    atla = []
    for sid, slug, level, sayfa_slug, cikar in KITAPLAR:
        eski = stories.get(sid)
        if tr_dosya is not None and eski and not yeniden and "--yeni" not in argv:
            st = eski  # yalnız Türkçe ekle: ağa gitme
        else:
            title, sayfalar = oku_md(slug)
            k = kunye(sayfa_slug or slug)
            if k["lisans"] != LISANS:
                atla.append((sid, slug, "lisans " + str(k["lisans"])))
                print(f"  {sid} {slug}: ATLANDI (lisans {k['lisans']})")
                continue
            R = k["roller"]
            if not (R.get("Writer") and R.get("Illustrator")):
                atla.append((sid, slug, "künye eksik"))
                print(f"  {sid} {slug}: ATLANDI (künye eksik)")
                continue
            d = OUT / sid
            d.mkdir(exist_ok=True)
            eski_tr = {p["text"]: p for p in (eski or {}).get("pages", []) if p.get("tr")}
            pages = []
            kapak = d / "01.webp"
            if yeniden or not kapak.exists():
                resim(f"{RAW}/{slug}/en/images/cover.jpg", kapak, COVER_MAX)
            pages.append({"text": title, "img": f"{sid}/01.webp"})
            n = 1
            for i, p in enumerate(sayfalar, 1):
                if i in cikar or not p["text"]:
                    continue
                n += 1
                dest = d / f"{n:02d}.webp"
                if yeniden or not dest.exists():
                    resim(f"{RAW}/{slug}/en/images/{p['img']}", dest, WIDE_MAX)
                w, h = boy(dest)
                pg = {"text": p["text"], "img": f"{sid}/{n:02d}.webp"}
                if abs(w / h - 1) > 0.15:
                    pg["ar"] = round(w / h, 2)
                pages.append(pg)
            for f in d.glob("*.webp"):
                if int(f.stem) > n:
                    f.unlink()
            for pg in pages:
                o = eski_tr.get(pg["text"])
                if o:
                    pg["tr"] = o["tr"]
                    if o.get("trMakine"):
                        pg["trMakine"] = True
            credit = {
                "author": ", ".join(R["Writer"]),
                "illustrator": ", ".join(R["Illustrator"]),
                "translator": None,
                "source": "Book Dash",
                "sourceTitle": k["baslik"] or title,
                "sourceUrl": k["url"],
                "repoUrl": f"{REPO}/{slug}/en",
                "license": "CC BY 4.0",
                "licenses": {
                    "text": {"name": "CC BY 4.0", "url": LISANS},
                    "images": {"name": "CC BY 4.0", "url": LISANS},
                },
                "attribution": "Originally published by Book Dash under a Creative Commons CC BY 4.0 license.",
                "changes": DEGISIKLIK,
            }
            if R.get("Designer"):
                credit["designer"] = ", ".join(R["Designer"])
            if R.get("Editor"):
                credit["editor"] = ", ".join(R["Editor"])
            st = {"id": sid, "level": level, "title": title, "pages": pages, "credit": credit}
            stories[sid] = st
            print(f"  {sid} {title}: {len(pages)} sayfa, seviye {level}")
        if tr_dosya and sid in tr_dosya:
            tr = tr_dosya[sid]
            if len(tr) != len(st["pages"]):
                raise SystemExit(f"{sid}: Türkçe sayfa sayısı {len(tr)}, İngilizce {len(st['pages'])}")
            for pg, t in zip(st["pages"], tr):
                pg["tr"] = t.strip()
                pg["trMakine"] = True
        if any(pg.get("trMakine") for pg in st["pages"]):
            st["credit"]["trNote"] = TR_NOT
    data["stories"] = sorted(stories.values(), key=lambda s: (s["level"], s["id"]))
    srcs = [x for x in data.get("sources", []) if x.get("name") != "Book Dash"]
    srcs.append({
        "name": "Book Dash",
        "url": "https://bookdash.org/",
        "repo": "https://github.com/bookdash/bookdash-books",
        "license": "CC BY 4.0",
        "note": "Book Dash picture books (CC BY 4.0). Images converted to WebP and resized; wordless pages removed; "
                "English text unchanged except spacing/quote fixes. Turkish ('tr', trMakine) is an AI translation (Claude).",
    })
    data["sources"] = srcs
    index_path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")
    bd = sum(f.stat().st_size for s in KITAPLAR for f in (OUT / s[0]).glob("*.webp") if (OUT / s[0]).exists())
    print(f"\nBook Dash: {sum(1 for s in KITAPLAR if s[0] in stories)} kitap, {bd / 1048576:.1f} MB; atlanan {len(atla)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
