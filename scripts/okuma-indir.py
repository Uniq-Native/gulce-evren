#!/usr/bin/env python3
"""Okuma köşesi: Global Storybooks English hikâyelerini indirir.

Kaynaklar (hepsi herkese açık):
  - Hikâye sayfaları (metin, sayfa resmi, künye):
      https://global-asp.github.io/storybooks-english/stories/en/<id>/
    (kaynak kodu: https://github.com/global-asp/storybooks-english)
  - Seviye listeleri: .../stories/en/level<N>/
  - Resim lisansları: https://github.com/global-asp/gsn-imagebank (README tablosu)

Kayıtlı sesler indirilmez: okuyucuda "Dinle" yok, sesli okumayı Captain Nova dinler (okuma/app.js).
Bir hikâye yalnız metni ve resimleri CC BY (sürüm farketmez; NC/SA/ND yok) ise eklenir.
Lisansı bulunamayan ya da CC BY dışında olan hikâye atlanır ve nedeni yazılır.

Kullanım (resim indirmek için Pillow gerekir):
  python3 scripts/okuma-indir.py 1 2          # seviye 1 ve 2
  python3 scripts/okuma-indir.py 3 4 5        # sonra 3-5 eklenir; var olan hikâyeler korunur
  python3 scripts/okuma-indir.py 1 --yeniden  # var olan dosyaları da yeniden indir

Türkçe metin (sesli okumada İngilizcenin altında, küçük ve soluk):
  python3 scripts/okuma-indir.py --tr          # var olan hikâyelere Global Storybooks Türkçe sürümünü ekler
  python3 scripts/okuma-indir.py --tr --cevir  # Türkçesi olmayan sayfaları bir kez makineyle çevirir
  Kaynak: https://global-asp.github.io/storybooks-english/stories/tr/<id>/ (aynı sayfa düzeni, CC BY; çevirmen künyeye
  "trTranslator" olarak girer). Sayfa sayısı İngilizceyle aynı değilse hikâyenin Türkçesi alınmaz. Türkçesi olmayan
  sayfa --cevir ile Gemini "gemini-3.5-flash-lite" metin modeliyle çevrilir ve sayfaya "trMakine": true yazılır.
  Anahtar yalnız GEMINI_API_KEY ortam değişkeninden okunur; ekrana ya da dosyaya yazılmaz.
  --tr medyayı yeniden indirmez; yeni hikâye indirirken (seviye ile) Türkçe de kendiliğinden eklenir.

Çıktı: okuma/content/<id>/NN.webp ve okuma/content/hikayeler.json
Aynı dosyada Book Dash (bdNN, scripts/okuma-bookdash.py) ve African Storybook (asNN, scripts/okuma-asb.py) kitapları da
durur; bu betik onlara dokunmaz ("sources" listesi ve kayıtları korunur).
"""
import html
import io
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "okuma" / "content"
SITE = "https://global-asp.github.io/storybooks-english"
IMG_README = "https://raw.githubusercontent.com/global-asp/gsn-imagebank/master/README.md"
UA = {"User-Agent": "okuma-kosesi-indirici/1.0"}
IMG_MAX = 640       # resimler en çok 640 px (kaynak 546 px kare)
WEBP_Q = 78
CEVIRI_MODEL = "gemini-3.5-flash-lite"


def get(url, binary=False, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                data = r.read()
                return data if binary else data.decode("utf-8")
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise RuntimeError(f"{url}: {e}")
            time.sleep(2 * (i + 1))


def clean(s):
    """HTML parçasından düz metin: etiketler atılır, paragraflar boş satırla ayrılır."""
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s).replace("\r", "")
    paras = [" ".join(p.split()) for p in re.split(r"\n\s*\n", s)]
    return "\n\n".join(p for p in paras if p)


def license_table(md):
    """README tablosu: '0001 | ... | [BY](https://creativecommons.org/licenses/by/3.0/)' -> {id: url}"""
    out = {}
    for line in md.splitlines():
        m = re.match(r"\s*\[?(\d{4})\]?", line)
        lic = re.findall(r"\((https?://creativecommons\.org/licenses/[^)]+)\)", line)
        if m and lic and "|" in line:
            out[m.group(1)] = lic[-1]
    return out


def cc_by(url):
    """'https://creativecommons.org/licenses/by/3.0/' -> 'CC BY 3.0'; CC BY dışıysa None."""
    m = re.match(r"https?://creativecommons\.org/licenses/([a-z-]+)/([\d.]+)/?$", url or "")
    if not m or m.group(1) != "by":
        return None
    return "CC BY " + m.group(2)


def level_ids(level):
    page = get(f"{SITE}/stories/en/level{level}/")
    ids = []
    for i in re.findall(r'href="/stories/en/(\d{4})', page):
        if i not in ids:
            ids.append(i)
    return ids


def colophon(page, label):
    m = re.search(r'colophon-heading">' + re.escape(label) + r':</span>(.*?)</h5>', page, re.S)
    return clean(m.group(1)) if m else ""


def parse_story(sid, level):
    url = f"{SITE}/stories/en/{sid}/"
    page = get(url)
    title_m = re.search(r'<h1>\s*<span class="def">(.*?)</span>', page, re.S)
    if not title_m:
        raise RuntimeError("başlık bulunamadı")
    title = clean(title_m.group(1))
    # Sayfa blokları: kapak '<div class="columns" id="text01">', diğerleri '<div id="text02" class="columns">'
    blocks = re.split(r'<div (?:class="[^"]*" )?id="text(\d+)"', page)[1:]
    pages = []
    for num, body in zip(blocks[0::2], blocks[1::2]):
        body = body.split('id="colophon"')[0]
        img = re.search(r'<img class="img-responsive" src="([^"]+)"', body)
        if num == "01":
            text = title
        else:
            t = re.search(r'-txt def">(.*?)</div>', body, re.S)
            text = clean(t.group(1)) if t else ""
        pages.append({"n": num, "text": text, "img_url": img.group(1) if img else ""})
    src = re.search(r'colophon-heading">Source:</span>\s*<a href="([^"]+)"[^>]*>(.*?)</a>', page, re.S)
    lic = re.search(r'id="colophon".*?<a rel="license" href="([^"]+)"', page, re.S)
    lvl = colophon(page, "Level")
    return {
        "id": sid,
        "title": title,
        "level": level,
        "levelOnPage": lvl,
        "url": url,
        "pages": pages,
        "credit": {
            "author": colophon(page, "Written by"),
            "illustrator": colophon(page, "Illustrated by"),
            "translator": colophon(page, "Translated by"),
            "sourceTitle": clean(src.group(2)) if src else "",
            "sourceUrl": src.group(1) if src else "",
        },
        "textLicenseUrl": lic.group(1) if lic else "",
    }


def parse_tr(sid, n_pages):
    """Global Storybooks Türkçe sürümü: {"pages": [metin], "translator", "license", "url"} ya da yoksa None.
    Sayfa düzeni İngilizceyle aynı (kapak = başlık). Sayfa sayısı tutmazsa None."""
    url = f"{SITE}/stories/tr/{sid}/"
    try:
        page = get(url)
    except RuntimeError:
        return None
    title_m = re.search(r'<h1>\s*<span class="def">(.*?)</span>', page, re.S)
    if not title_m:
        return None
    blocks = re.split(r'<div (?:class="[^"]*" )?id="text(\d+)"', page)[1:]
    texts = []
    for num, body in zip(blocks[0::2], blocks[1::2]):
        body = body.split('id="colophon"')[0]
        if num == "01":
            texts.append(clean(title_m.group(1)))
        else:
            t = re.search(r'-txt def">(.*?)</div>', body, re.S)
            texts.append(clean(t.group(1)) if t else "")
    if len(texts) != n_pages:
        print(f"  {sid} Türkçe: sayfa sayısı tutmuyor ({len(texts)} / {n_pages}), alınmadı")
        return None
    lic = re.search(r'id="colophon".*?<a rel="license" href="([^"]+)"', page, re.S)
    lic_url = lic.group(1) if lic else ""
    if not cc_by(lic_url):
        print(f"  {sid} Türkçe: lisans CC BY değil ({lic_url or 'yok'}), alınmadı")
        return None
    return {"pages": texts, "translator": colophon(page, "Translated by"), "license": lic_url, "url": url}


def add_tr(story, translate=False):
    """Hikâyenin sayfalarına "tr" alanı; künyeye Türkçe çevirmen ve lisans. Çeviri gerekirse Gemini (bir kez)."""
    tr = parse_tr(story["id"], len(story["pages"]))
    c = story["credit"]
    if tr:
        for p, t in zip(story["pages"], tr["pages"]):
            if t:
                p["tr"] = t
                p.pop("trMakine", None)
        c["trTranslator"] = tr["translator"] or None
        c["trUrl"] = tr["url"]
        c["licenses"]["textTr"] = {"name": cc_by(tr["license"]), "url": tr["license"]}
    missing = [p for p in story["pages"] if not p.get("tr")]
    if missing and translate:
        out = gemini_translate([p["text"] for p in missing], story["title"])
        for p, t in zip(missing, out):
            p["tr"] = t
            p["trMakine"] = True
    n_gs = sum(1 for p in story["pages"] if p.get("tr") and not p.get("trMakine"))
    n_mt = sum(1 for p in story["pages"] if p.get("trMakine"))
    left = sum(1 for p in story["pages"] if not p.get("tr"))
    print(f"  {story['id']} {story['title']}: Türkçe {n_gs} sayfa Global Storybooks, {n_mt} makine çevirisi" + (f", {left} eksik" if left else ""))
    return n_gs, n_mt, left


def gemini_translate(texts, title):
    """Türkçesi olmayan sayfalar: gemini-3.5-flash-lite ile tek istekte, JSON dizi olarak. Anahtar ortam değişkeninde."""
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise SystemExit("--cevir için GEMINI_API_KEY ortam değişkeni gerekli")
    prompt = ("Translate each English picture-book page below into natural, simple Turkish for an 8-9 year old child. "
              "Keep the meaning and the line breaks; keep names as they are. Story title: " + title + "\n\n" +
              json.dumps(texts, ensure_ascii=False))
    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json",
                             "responseSchema": {"type": "ARRAY", "items": {"type": "STRING"}}},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{CEVIRI_MODEL}:generateContent",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key}, method="POST")
    with urllib.request.urlopen(req, timeout=120) as r:
        j = json.loads(r.read().decode("utf-8"))
    out = json.loads(j["candidates"][0]["content"]["parts"][0]["text"])
    if not isinstance(out, list) or len(out) != len(texts) or not all(isinstance(t, str) and t.strip() for t in out):
        raise RuntimeError("çeviri yanıtı sayfa sayısıyla tutmuyor")
    return [t.strip() for t in out]


def save_image(url, dest):
    from PIL import Image  # yalnız resim indirirken gerekir (--tr için gerekmez)
    data = get(url, binary=True)
    im = Image.open(io.BytesIO(data))
    im = im.convert("RGB")
    if max(im.size) > IMG_MAX:
        im.thumbnail((IMG_MAX, IMG_MAX), Image.LANCZOS)
    im.save(dest, "WEBP", quality=WEBP_Q, method=6)
    return im.size


def main(argv):
    levels = [int(a) for a in argv if a.isdigit()]
    again = "--yeniden" in argv
    want_tr, translate = "--tr" in argv, "--cevir" in argv
    if want_tr and not levels:
        return only_tr(translate)
    if not levels or any(l < 1 or l > 5 for l in levels):
        print(__doc__)
        return 2
    OUT.mkdir(parents=True, exist_ok=True)
    index_path = OUT / "hikayeler.json"
    data = json.loads(index_path.read_text("utf-8")) if index_path.exists() else {}
    stories = {s["id"]: s for s in data.get("stories", [])}
    skipped = {s["id"]: s for s in data.get("skipped", [])}

    img_lic = license_table(get(IMG_README))

    for level in levels:
        ids = level_ids(level)
        print(f"Seviye {level}: {len(ids)} hikâye")
        for sid in ids:
            try:
                st = parse_story(sid, level)
            except Exception as e:  # noqa: BLE001
                skipped[sid] = {"id": sid, "level": level, "title": "", "reason": f"sayfa okunamadı: {e}"}
                print(f"  {sid} ATLANDI: {skipped[sid]['reason']}")
                continue
            lic_text, lic_img = cc_by(st["textLicenseUrl"]), cc_by(img_lic.get(sid))
            reasons = []
            if not lic_text:
                reasons.append("metin lisansı " + (st["textLicenseUrl"] or "bulunamadı"))
            if not lic_img:
                reasons.append("resim lisansı " + (img_lic.get(sid) or "bulunamadı"))
            c = st["credit"]
            if not (c["author"] and c["illustrator"] and c["sourceUrl"]):
                reasons.append("künye eksik")
            if any(not (p["img_url"] and p["text"]) for p in st["pages"]) or len(st["pages"]) < 2:
                reasons.append("sayfa resmi/metni eksik")
            if reasons:
                skipped[sid] = {"id": sid, "level": level, "title": st["title"], "reason": "; ".join(reasons)}
                stories.pop(sid, None)
                print(f"  {sid} {st['title']}: ATLANDI ({skipped[sid]['reason']})")
                continue
            skipped.pop(sid, None)
            d = OUT / sid
            d.mkdir(exist_ok=True)
            pages = []
            for p in st["pages"]:
                img = d / f"{p['n']}.webp"
                if again or not img.exists():
                    save_image(p["img_url"], img)
                pages.append({"text": p["text"], "img": f"{sid}/{p['n']}.webp"})
            versions = sorted({lic_text, lic_img})
            stories[sid] = {
                "id": sid,
                "level": level,
                "title": st["title"],
                "pages": pages,
                "credit": {
                    "author": c["author"],
                    "illustrator": c["illustrator"],
                    "translator": c["translator"] or None,
                    "source": "African Storybook",
                    "sourceTitle": c["sourceTitle"],
                    "sourceUrl": c["sourceUrl"],
                    "storybooksUrl": st["url"],
                    "license": " / ".join(versions),
                    "licenses": {
                        "text": {"name": lic_text, "url": st["textLicenseUrl"]},
                        "images": {"name": lic_img, "url": img_lic[sid]},
                    },
                },
            }
            print(f"  {sid} {st['title']}: {len(pages)} sayfa ({' / '.join(versions)})")
            add_tr(stories[sid], translate)

    write_index(index_path, stories, skipped, data.get("sources"))
    return 0


def only_tr(translate):
    index_path = OUT / "hikayeler.json"
    data = json.loads(index_path.read_text("utf-8"))
    stories = {s["id"]: s for s in data.get("stories", [])}
    skipped = {s["id"]: s for s in data.get("skipped", [])}
    tot = [0, 0, 0]
    for s in stories.values():
        if not s["id"].isdigit():  # Book Dash / African Storybook: Türkçesi kendi betiğinde
            continue
        for i, v in enumerate(add_tr(s, translate)):
            tot[i] += v
    write_index(index_path, stories, skipped, data.get("sources"))
    print(f"Türkçe: {tot[0]} sayfa Global Storybooks, {tot[1]} sayfa makine çevirisi, {tot[2]} sayfa eksik")
    return 0


def write_index(index_path, stories, skipped, sources=None):
    order = lambda s: (s["level"], s["id"])  # noqa: E731
    out = {
        "schema": 1,
        "source": {
            "name": "Global Storybooks: Multilingual English Storybooks",
            "url": SITE + "/",
            "repo": "https://github.com/global-asp/storybooks-english",
            "images": "https://github.com/global-asp/gsn-imagebank",
            "note": "Stories from the African Storybook (africanstorybook.org). Images converted to WebP; text unchanged. The recorded audio is not used.",
            "turkish": SITE + "/stories/tr/",
            "turkishNote": "Turkish text ('tr') from the Global Storybooks Turkish edition (CC BY, translator in credit.trTranslator). Pages marked trMakine were machine-translated with " + CEVIRI_MODEL + ".",
        },
        "sources": sources or [],
        "stories": sorted(stories.values(), key=order),
        "skipped": sorted(skipped.values(), key=order),
    }
    index_path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf-8")
    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    if not out["sources"]:
        del out["sources"]
    print(f"\n{len(out['stories'])} hikâye, {len(out['skipped'])} atlandı. okuma/content toplam {total / 1048576:.1f} MB")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
