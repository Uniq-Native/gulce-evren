#!/usr/bin/env python3
"""Duygu Pusulası görselleri: duygu/content/duygular.json'daki ARASAAC seçimlerini indirir ve kurar.

Seçim elle yapılır ve GÖZLE doğrulanır (yüz ifadesi duyguya gerçekten uymalı; emin olunmayan duygu görselsiz kalır:
"gorsel": null ve "gorselNot"). Bu betik yalnız seçilmiş piktogramları indirir; aday aramaz, karar vermez.

Kullanım (repo kökünde; yalnız Python standart kitaplığı + cwebp):
  python3 scripts/duygu-gorsel.py kur
      her "gorsel": {"kaynak": "arasaac", "ref": N} için static.arasaac.org'dan 500 px PNG indirir,
      beyaz zemine oturtulmuş 256 px webp yazar (img/duygu/<id>.webp); görseli olmayan duyguların webp'sini siler.
  python3 scripts/duygu-gorsel.py denetle
      eksik ya da fazla dosyaları listeler (bir şey değiştirmez)

Lisans: ARASAAC piktogramları, yazar Sergio Palao, sahibi Gobierno de Aragón, https://arasaac.org, CC BY-NC-SA 4.0.
Değişiklik: yeniden boyutlandırıldı, beyaz zemine yerleştirildi. Künye duygu/index.html altındaki .credit satırında.
İndirmeler ~/.cache/gulce-evren/duygu-gorsel/ altında tutulur, depoya girmez."""
import json, os, shutil, subprocess, sys, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICERIK = os.path.join(KOK, "duygu", "content", "duygular.json")
HEDEF = os.path.join(KOK, "img", "duygu")
ONBELLEK = os.path.join(os.path.expanduser("~"), ".cache", "gulce-evren", "duygu-gorsel")
BOY = 256


def secimler():
    veri = json.load(open(ICERIK, encoding="utf-8"))
    out = {}
    for d in veri["duygular"]:
        g = d.get("gorsel")
        if g:
            if g.get("kaynak") != "arasaac" or not isinstance(g.get("ref"), int):
                sys.exit("%s: yalnız arasaac + tamsayı ref desteklenir" % d["id"])
            out[d["id"]] = g["ref"]
    return out


def indir(ref):
    os.makedirs(ONBELLEK, exist_ok=True)
    dosya = os.path.join(ONBELLEK, "%d_500.png" % ref)
    if not os.path.exists(dosya):
        url = "https://static.arasaac.org/pictograms/%d/%d_500.png" % (ref, ref)
        req = urllib.request.Request(url, headers={"User-Agent": "gulce-evren-duygu-gorsel/1"})
        veri = urllib.request.urlopen(req, timeout=40).read()
        if not veri.startswith(b"\x89PNG"):
            sys.exit("PNG değil: " + url)
        open(dosya, "wb").write(veri)
    return dosya


def kur():
    if not shutil.which("cwebp"):
        sys.exit("cwebp bulunamadı (brew install webp)")
    os.makedirs(HEDEF, exist_ok=True)
    sec = secimler()
    for kimlik, ref in sorted(sec.items()):
        png = indir(ref)
        cikti = os.path.join(HEDEF, kimlik + ".webp")
        subprocess.run(["cwebp", "-quiet", "-q", "82", "-resize", str(BOY), str(BOY), "-blend_alpha", "0xffffff",
                        "-metadata", "none", png, "-o", cikti], check=True)
        print("kuruldu", kimlik, ref)
    for f in os.listdir(HEDEF):
        if f.endswith(".webp") and f[:-5] not in sec:
            os.remove(os.path.join(HEDEF, f))
            print("silindi", f)


def denetle():
    sec = secimler()
    var = {f[:-5] for f in os.listdir(HEDEF) if f.endswith(".webp")} if os.path.isdir(HEDEF) else set()
    eksik, fazla = sorted(set(sec) - var), sorted(var - set(sec))
    print("eksik:", ", ".join(eksik) or "yok")
    print("fazla:", ", ".join(fazla) or "yok")
    return 1 if eksik or fazla else 0


if __name__ == "__main__":
    komut = sys.argv[1] if len(sys.argv) > 1 else ""
    if komut == "kur":
        kur()
    elif komut == "denetle":
        sys.exit(denetle())
    else:
        print(__doc__)
        sys.exit(2)
