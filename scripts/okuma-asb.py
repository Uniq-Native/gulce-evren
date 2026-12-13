#!/usr/bin/env python3
"""Okuma köşesi: African Storybook (africanstorybook.org) hikâyelerini okuma/content düzenine çevirir.

Kaynak (hesapsız, herkese açık): https://africanstorybook.org/newviewer/index.php?id=<id>&bt=1&dual=false
  Okuyucu sayfası metni, resim adreslerini ve arka kapak künyesini (yazar, çizer, lisans, özgün kaynak) içerir.
  Kullanım koşulları (https://africanstorybook.org/terms.php): hikâyeler açık lisanslı; okumak, indirmek, çevirmek
  izin istemeden serbest, yazar/çizer/çevirmen/telif sahibi ve "African Storybook" kaynağı belirtilir.
  robots.txt hiçbir yolu yasaklamaz. Her istekten sonra kısa beklenir.
Yalnız arka kapakta "Creative Commons: Attribution 4.0" yazan hikâye alınır (NC/ND/SA alınmaz).
Global Storybooks'ta olan hikâyeler (0001-0342) ve Book Dash'ten zaten alınanlar burada yok.

Seçim aşağıdaki HIKAYELER listesinde (yaş, içerik, uzunluk elle seçildi; seviye bu raf için elle verildi).
Resmi ya da metni olmayan sayfa çıkarılır. Kapak = kapak resmi + hikâye adı.

Türkçe ("tr"): kaynakta Türkçe yok; çeviriler --tr-dosya ile eklenir ({"as01": ["kapak", ...]}), yapay zekâ (Claude)
çevirisidir: sayfaya "trMakine": true, künyeye credit.trNote. Yeniden çalıştırınca metni değişmeyen sayfanın Türkçesi korunur.

Kullanım (Pillow gerekir):
  python3 scripts/okuma-asb.py [--yeniden] [--tr-dosya ceviri.json]
Çıktı: okuma/content/asNN/NN.webp ve okuma/content/hikayeler.json (diğer hikâyelere dokunmaz)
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
VIEWER = "https://africanstorybook.org/newviewer/index.php?id={}&bt=1&dual=false"
READER = "https://africanstorybook.org/reader.php?id={}"
UA = {"User-Agent": "okuma-kosesi-indirici/1.0"}
LISANS = "https://creativecommons.org/licenses/by/4.0/"
IMG_MAX = 720
WEBP_Q = 76
BEKLE = 0.6
TR_NOT = ("Türkçesi yapay zekâ (Claude) çevirisidir; kaynağın Türkçe sürümü yok. "
          "Aile içi kullanım için eklendi, özgün metin değildir.")
DEGISIKLIK = "Resimler WebP biçimine çevrilip küçültüldü, resimsiz ya da metinsiz sayfalar çıkarıldı, Türkçe çeviri eklendi."

# id, African Storybook id, seviye
HIKAYELER = [
    ("as01", "13308", 1),  # My red ball
    ("as02", "2615", 1),   # Where is my bat?
    ("as03", "9885", 1),   # My little goat
    ("as04", "13922", 1),  # Namu's bicycle
    ("as05", "14186", 1),  # Our day at the zoo
    ("as06", "13263", 1),  # Porridge
    ("as07", "35433", 1),  # I Dabble, waddle, wiggle, quack
    # as08 Abby and Layla (36725) alınmadı: arka kapakta çizer adı yok
    ("as09", "33721", 1),  # Dennis's dog
    ("as10", "34266", 1),  # Lola climbs up
    ("as11", "31988", 1),  # Where is Lulu? (Book Dash kitabı, ASb'de)
    ("as12", "18497", 2),  # Happy Akai
    ("as13", "20888", 2),  # Run Rabbit run!
    ("as14", "11703", 2),  # Who is big?
    ("as15", "2154", 2),   # The moon and the cap
    ("as16", "7590", 2),   # Nanu's taxi
    ("as17", "12083", 2),  # Big blue bus
]


def get(url, binary=False, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                data = r.read()
                time.sleep(BEKLE)
                return data if binary else data.decode("utf-8", errors="replace")
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise RuntimeError(f"{url}: {e}")
            time.sleep(2 * (i + 1))


def onar(s):
    """Bazı hikâyelerde UTF-8 iki kez çözülmüş ("â€œ"): baytlara geri çevrilip yeniden çözülür."""
    if "â€" not in s and "Â" not in s:
        return s
    try:
        b = bytes(ord(c) if ord(c) < 256 else c.encode("cp1252")[0] for c in s)
        return b.decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s.replace("Â\xa0", " ").replace("Â", "")


def duz(parca):
    parca = re.sub(r"<br\s*/?>", "\n", parca, flags=re.I)
    parca = re.sub(r"<[^>]+>", "", parca)
    parca = onar(html.unescape(parca)).replace("\xa0", " ")
    satirlar = [" ".join(x.split()) for x in parca.split("\n")]
    t = "\n".join(x for x in satirlar if x)
    t = re.sub(r",(?=[A-Za-z])", ", ", t)  # "Akai,I" gibi eksik boşluk
    return t.strip()


def oku(asb_id):
    h = get(VIEWER.format(asb_id))
    title = duz(re.search(r'class="cover-title[^"]*">(.*?)</div>', h, re.S).group(1))
    kapak = re.search(r'id="cover-image"[^>]*background-image:\s*url\(([^)]+)\)', h)
    sayfalar = []
    for pg in re.findall(r'<div class="page">\s*<div class="page-wrapper"(.*?)<div class="gradient">', h, re.S):
        img = re.search(r'<image src="([^"]+)"', pg)
        metin = "\n".join(duz(t) for t in re.findall(r'<p class="single-text[^"]*">(.*?)</p>', pg, re.S))
        sayfalar.append({"img": img.group(1) if img else "", "text": metin.strip()})
    arka = re.search(r'class="bookcover_author">(.*?)</div>\s*<div class="backcover_copyright">(.*?)</div>', h, re.S)
    alanlar = {}
    if arka:
        for k, v in re.findall(r'backcover_bold">\s*([^<]+?)\s*-?\s*</span>(.*?)(?=<br>|<span|$)', arka.group(1) + "<br>", re.S):
            alanlar[k.strip(" -")] = duz(v)
        telif = arka.group(2)
    else:
        telif = ""
    lisans = re.search(r"Creative Commons:\s*([^<]+)", telif)
    ozgun = re.search(r'Original source\s*</span>(.*?)$', telif, re.S)
    copy = re.search(r"©\s*([^<]+)", telif)
    return {
        "title": title, "cover": kapak.group(1).strip("'\"") if kapak else "", "pages": sayfalar,
        "alanlar": alanlar, "lisans": lisans.group(1).strip() if lisans else "",
        "ozgun": duz(ozgun.group(1)) if ozgun else "", "telif": duz(copy.group(1)) if copy else "",
    }


def resim(url, dest):
    from PIL import Image
    im = Image.open(io.BytesIO(get(url, binary=True)))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert("RGB")
    if max(im.size) > IMG_MAX:
        im.thumbnail((IMG_MAX, IMG_MAX), Image.LANCZOS)
    im.save(dest, "WEBP", quality=WEBP_Q, method=6)


def boy(dest):
    from PIL import Image
    with Image.open(dest) as im:
        return im.size


def main(argv):
    yeniden = "--yeniden" in argv
    tr_dosya = json.loads(Path(argv[argv.index("--tr-dosya") + 1]).read_text("utf-8")) if "--tr-dosya" in argv else None
    index_path = OUT / "hikayeler.json"
    data = json.loads(index_path.read_text("utf-8"))
    stories = {s["id"]: s for s in data["stories"]}
    for sid, asb_id, level in HIKAYELER:
        eski = stories.get(sid)
        if tr_dosya is not None and eski and not yeniden:
            st = eski
        else:
            b = oku(asb_id)
            if b["lisans"] != "Attribution 4.0":
                print(f"  {sid} {b['title']}: ATLANDI (lisans {b['lisans'] or 'yok'})")
                continue
            A = b["alanlar"]
            yazar, cizer = A.get("Author", ""), A.get("Illustration", "")
            if not (yazar and cizer and b["cover"]):
                print(f"  {sid} {b['title']}: ATLANDI (künye/kapak eksik)")
                continue
            d = OUT / sid
            d.mkdir(exist_ok=True)
            eski_tr = {p["text"]: p for p in (eski or {}).get("pages", []) if p.get("tr")}
            if yeniden or not (d / "01.webp").exists():
                resim(b["cover"], d / "01.webp")
            pages = [{"text": b["title"], "img": f"{sid}/01.webp"}]
            n = 1
            for p in b["pages"]:
                if not (p["img"] and p["text"]):
                    continue
                n += 1
                dest = d / f"{n:02d}.webp"
                if yeniden or not dest.exists():
                    resim(p["img"], dest)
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
                "author": yazar,
                "illustrator": cizer,
                "translator": A.get("Translation") or None,
                "adaptation": A.get("Adaptation") or None,
                "source": "African Storybook",
                "sourceTitle": b["title"],
                "sourceUrl": READER.format(asb_id),
                "license": "CC BY 4.0",
                "licenses": {"text": {"name": "CC BY 4.0", "url": LISANS}, "images": {"name": "CC BY 4.0", "url": LISANS}},
                "copyright": b["telif"],
                "changes": DEGISIKLIK,
            }
            if b["ozgun"]:
                credit["originalSource"] = b["ozgun"]
            st = {"id": sid, "level": level, "title": b["title"], "pages": pages, "credit": credit}
            stories[sid] = st
            print(f"  {sid} {b['title']}: {len(pages)} sayfa, seviye {level} ({b['telif']})")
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
    srcs = [x for x in data.get("sources", []) if x.get("name") != "African Storybook"]
    srcs.append({
        "name": "African Storybook",
        "url": "https://africanstorybook.org/",
        "terms": "https://africanstorybook.org/terms.php",
        "license": "CC BY 4.0",
        "note": "Stories read from the African Storybook web reader (CC BY 4.0 only). Images converted to WebP and resized; "
                "pages without picture or text removed; English text unchanged except spacing. Turkish ('tr', trMakine) is an AI translation (Claude).",
    })
    data["sources"] = srcs
    index_path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")
    top = sum(f.stat().st_size for s in HIKAYELER for f in (OUT / s[0]).glob("*.webp") if (OUT / s[0]).exists())
    print(f"\nAfrican Storybook: {sum(1 for s in HIKAYELER if s[0] in stories)} hikâye, {top / 1048576:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
