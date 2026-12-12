/* Veli ekranı grafikleri: kütüphanesiz, elle yazılmış küçük SVG fonksiyonları.
   Hepsi saf: veri alır, SVG metni döndürür (DOM'a dokunmaz). Her SVG role="img" ve metin özetli aria-label taşır.
   Renkler tek modül renk haritasından (RENK) gelir; koyu zeminde (shared/ui.css, #0A0F24) okunur.
   Bozuk sayı (NaN, eksi, sonsuz) 0 sayılır; boş veride de geçerli SVG döner (boş durumu sayfa metinle gösterir).
   Tarayıcıda window.GulceGrafik, Node'da module.exports (scripts/test-grafik.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceGrafik = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Modül renkleri: veli/hafta.js MODULLER anahtarlarıyla */
  var RENK = {
    "gulce.stats": "#A8E86A",    // Çarpım Makinesi (lime)
    "gulce.bolme": "#5EE6C8",    // Bölme Atölyesi (aurora)
    "gulce.en": "#6FC8FF",       // Novakid çalışması (sky)
    "gulce.kelime": "#FFD166",   // Kelime Kâşifi (star)
    "gulce.ses": "#FF9AD5",      // Ses ve kelime oyunları
    "gulce.bilsem": "#FF8A6B",   // BİLSEM denemesi (coral)
    "gulce.okuma": "#FFB36B",    // Okuma köşesi
    "gulce.konusma": "#9B8CFF",  // Captain Nova Konuşma Atölyesi (nova)
    "gulce.dersler": "#D7A8FF",  // Nova ile Dersler
    "gulce.rover": "#E8604C",    // Rover Görevleri
    "gulce.sekil": "#7BD389",     // Şekil Atölyesi
    "gulce.piyano": "#7FA7FF"    // Piyano Stüdyosu
  };
  var IZ = "rgba(255,255,255,.09)", SOLUK = "#6A7299", METIN = "#EEF1FF", YAZI = "#A3AACD", VURGU = "#FFD166";
  var FONT = 'font-family="Avenir Next, Avenir, Segoe UI, Roboto, sans-serif"';

  function renk(key) { return RENK[key] || "#6FC8FF"; }
  function sayi(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function kacis(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  /* Renk yalnız #rgb/#rrggbb ya da rgba(...) olabilir (SVG'ye dışarıdan metin girmesin) */
  function guvenliRenk(c, yedek) { return typeof c === "string" && /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\))$/.test(c) ? c : yedek; }
  function svgAc(w, h, etiket, sinif) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + kacis(etiket) + '"' +
      (sinif ? ' class="' + kacis(sinif) + '"' : "") + ">";
  }
  /* Ekseni yuvarlak sayıya çıkarır: 7 → 10, 23 → 30, 140 → 150 */
  function ustSinir(m) {
    if (m <= 0) return 0;
    var adim = m <= 10 ? 5 : m <= 60 ? 10 : m <= 200 ? 30 : Math.pow(10, Math.floor(Math.log(m) / Math.LN10));
    return Math.ceil(m / adim) * adim;
  }
  function dk(n) { return Math.round(n) + " dk"; }

  /* Yığılmış çubuk grafik: gün başına dakika, renkler modüle göre.
     gunler: [{etiket: "Pzt", vurgu: true|false, parcalar: [{key, ad, deger (dk)}]}]
     o: {baslik (aria-label başı), genislik: çizim genişliği px (yazılar ekranda aynı boyda kalsın; 280–640, yoksa 420)}. */
  function yiginCubuk(gunler, o) {
    o = o || {};
    gunler = dizi(gunler);
    var W = Math.round(Math.max(280, Math.min(640, sayi(o.genislik) || 420))), H = 210, ust = 22, alt = 28, sol = 8, sag = 8, cizH = H - ust - alt;
    var toplamlar = gunler.map(function (g) { return dizi(g && g.parcalar).reduce(function (a, p) { return a + sayi(p && p.deger); }, 0); });
    var enCok = toplamlar.reduce(function (a, b) { return Math.max(a, b); }, 0), tavan = ustSinir(enCok);
    var n = Math.max(gunler.length, 1), dilim = (W - sol - sag) / n, gen = Math.min(34, dilim * 0.58);
    var ozet = gunler.map(function (g, i) { return (g && g.etiket ? g.etiket : "Gün " + (i + 1)) + " " + dk(toplamlar[i]); }).join(", ");
    var s = svgAc(W, H, (o.baslik || "Günlük çalışma") + ": " + (ozet || "veri yok"), "g-yigin");
    var taban = ust + cizH;
    if (tavan) {
      var orta = r1(ust + cizH / 2);
      s += '<line x1="' + sol + '" x2="' + (W - sag) + '" y1="' + ust + '" y2="' + ust + '" stroke="' + IZ + '" stroke-dasharray="3 4"/>';
      s += '<line x1="' + sol + '" x2="' + (W - sag) + '" y1="' + orta + '" y2="' + orta + '" stroke="' + IZ + '" stroke-dasharray="3 4"/>';
      s += '<text x="' + (W - sag) + '" y="' + (ust - 6) + '" text-anchor="end" font-size="11" fill="' + SOLUK + '" ' + FONT + ">" + tavan + " dk</text>";
    }
    s += '<line x1="' + sol + '" x2="' + (W - sag) + '" y1="' + taban + '" y2="' + taban + '" stroke="' + IZ + '"/>';
    gunler.forEach(function (g, i) {
      g = g || {};
      var cx = sol + dilim * i + dilim / 2, x = r1(cx - gen / 2);
      if (g.vurgu) s += '<rect x="' + r1(sol + dilim * i + 2) + '" y="4" width="' + r1(dilim - 4) + '" height="' + (H - 6) + '" rx="10" fill="rgba(255,209,102,.07)"/>';
      var y = taban;
      dizi(g.parcalar).forEach(function (p) {
        var v = sayi(p && p.deger); if (!v || !tavan) return;
        var h = Math.max(2, cizH * v / tavan), yy = Math.max(ust, y - h);
        var hh = r1(Math.max(1, y - yy - (y < taban ? 1.5 : 0)));
        s += '<rect x="' + x + '" y="' + r1(yy) + '" width="' + r1(gen) + '" height="' + hh + '" rx="3" fill="' + guvenliRenk(p.renk, renk(p.key)) + '">' +
          "<title>" + kacis((p.ad || p.key || "") + ": " + dk(v)) + "</title></rect>";
        y = yy;
      });
      if (toplamlar[i]) s += '<text x="' + r1(cx) + '" y="' + r1(Math.max(12, y - 5)) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + METIN + '" ' + FONT + ">" + Math.round(toplamlar[i]) + "</text>";
      else s += '<circle cx="' + r1(cx) + '" cy="' + (taban - 3) + '" r="2.5" fill="' + SOLUK + '"/>';
      s += '<text x="' + r1(cx) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="12" font-weight="' + (g.vurgu ? 800 : 600) + '" fill="' + (g.vurgu ? VURGU : YAZI) + '" ' + FONT + ">" + kacis(g.etiket || "") + "</text>";
    });
    return s + "</svg>";
  }

  /* Halka (donut) grafik: dilimlerin payı. dilimler: [{key, ad, deger, renk?}]; o: {merkez, alt, baslik, birim} */
  function halka(dilimler, o) {
    o = o || {};
    dilimler = dizi(dilimler).filter(function (d) { return d && sayi(d.deger); });
    var W = 160, c = 80, r = 58, kal = 20, top = dilimler.reduce(function (a, d) { return a + sayi(d.deger); }, 0);
    var birim = o.birim || "dk";
    var ozet = top ? dilimler.map(function (d) { return (d.ad || d.key) + " %" + Math.round(100 * sayi(d.deger) / top); }).join(", ") : "veri yok";
    var s = svgAc(W, W, (o.baslik || "Pay") + ": " + ozet, "g-halka");
    s += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + IZ + '" stroke-width="' + kal + '"/>';
    var bosluk = dilimler.length > 1 ? 0.8 : 0, bas = 0;
    dilimler.forEach(function (d) {
      var p = 100 * sayi(d.deger) / top, uz = r1(Math.max(0.01, p - bosluk));
      s += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + guvenliRenk(d.renk, renk(d.key)) + '" stroke-width="' + kal + '" pathLength="100" stroke-dasharray="' + uz + " " + r1(100 - uz) + '" stroke-dashoffset="' + r1(-bas) + '" transform="rotate(-90 ' + c + " " + c + ')">' +
        "<title>" + kacis((d.ad || d.key || "") + ": " + Math.round(sayi(d.deger)) + " " + birim + " (%" + Math.round(p) + ")") + "</title></circle>";
      bas += p;
    });
    if (o.merkez != null) s += '<text x="' + c + '" y="' + (o.alt ? c + 2 : c + 8) + '" text-anchor="middle" font-size="22" font-weight="800" fill="' + METIN + '" ' + FONT + ">" + kacis(o.merkez) + "</text>";
    if (o.alt) s += '<text x="' + c + '" y="' + (c + 20) + '" text-anchor="middle" font-size="11" fill="' + YAZI + '" ' + FONT + ">" + kacis(o.alt) + "</text>";
    return s + "</svg>";
  }

  /* Dolum / ilerleme halkası: deger / toplam. toplam yoksa (0) yalnız iz ve değer.
     o: {etiket (ortada büyük), alt (ortada küçük), renk, baslik, asim: aşınca mercan} */
  function dolum(deger, toplam, o) {
    o = o || {};
    var v = sayi(deger), t = sayi(toplam), W = 120, c = 60, r = 48, kal = 11;
    var oran = t ? Math.min(1, v / t) : 0, asti = t && v > t;
    var rk = asti && o.asim !== false ? "#FF8A6B" : guvenliRenk(o.renk, "#5EE6C8");
    var etiket = o.etiket != null ? String(o.etiket) : String(Math.round(v));
    var s = svgAc(W, W, (o.baslik || "İlerleme") + ": " + Math.round(v) + (t ? " / " + Math.round(t) : "") + (o.birim ? " " + o.birim : ""), "g-dolum");
    s += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + IZ + '" stroke-width="' + kal + '"/>';
    if (oran > 0) {
      var p = r1(Math.max(1.5, oran * 100));
      s += p >= 100
        ? '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + rk + '" stroke-width="' + kal + '"/>'
        : '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + rk + '" stroke-width="' + kal + '" stroke-linecap="round" pathLength="100" stroke-dasharray="' + p + " " + r1(100 - p) + '" transform="rotate(-90 ' + c + " " + c + ')"/>';
    }
    var fs = etiket.length > 5 ? 18 : etiket.length > 3 ? 22 : 28;
    s += '<text x="' + c + '" y="' + (o.alt ? c + 4 : c + 9) + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" fill="' + METIN + '" ' + FONT + ">" + kacis(etiket) + "</text>";
    if (o.alt) s += '<text x="' + c + '" y="' + (c + 22) + '" text-anchor="middle" font-size="12" fill="' + YAZI + '" ' + FONT + ">" + kacis(o.alt) + "</text>";
    return s + "</svg>";
  }

  /* Mini çizgi (sparkline): degerler [sayı...] soldan sağa (en yeni sağda). o: {renk, baslik, etiketler: ["Pzt"...], birim} */
  function sparkline(degerler, o) {
    o = o || {};
    var d = dizi(degerler).map(sayi), W = 120, H = 34, p = 4, rk = guvenliRenk(o.renk, "#5EE6C8");
    var enCok = d.reduce(function (a, b) { return Math.max(a, b); }, 0);
    var et = dizi(o.etiketler), birim = o.birim || "dk";
    var ozet = d.length ? d.map(function (v, i) { return (et[i] || (i + 1) + ". gün") + " " + Math.round(v) + " " + birim; }).join(", ") : "veri yok";
    var s = svgAc(W, H, (o.baslik || "Son günler") + ": " + ozet, "g-spark");
    s += '<line x1="' + p + '" x2="' + (W - p) + '" y1="' + (H - p) + '" y2="' + (H - p) + '" stroke="' + IZ + '"/>';
    if (!d.length) return s + "</svg>";
    var x = function (i) { return r1(d.length === 1 ? W / 2 : p + (W - 2 * p) * i / (d.length - 1)); };
    var y = function (v) { return r1(enCok ? H - p - (H - 2 * p) * v / enCok : H - p); };
    var noktalar = d.map(function (v, i) { return x(i) + "," + y(v); }).join(" ");
    if (d.length > 1) {
      s += '<polygon points="' + x(0) + "," + (H - p) + " " + noktalar + " " + x(d.length - 1) + "," + (H - p) + '" fill="' + rk + '" fill-opacity=".16"/>';
      s += '<polyline points="' + noktalar + '" fill="none" stroke="' + rk + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    d.forEach(function (v, i) { if (v) s += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === d.length - 1 ? 3 : 1.8) + '" fill="' + rk + '"/>'; });
    return s + "</svg>";
  }

  /* Kıyas: yan yana iki ince çubuk (üstte geçen hafta, altta bu hafta). o: {renk, ad, birim} */
  function kiyasCubuk(onceki, bu, o) {
    o = o || {};
    var a = sayi(onceki), b = sayi(bu), m = Math.max(a, b), W = 200, H = 22;
    var bir = o.birim ? " " + o.birim : "";
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' +
      kacis((o.ad ? o.ad + ": " : "") + "geçen hafta " + Math.round(a) + bir + ", bu hafta " + Math.round(b) + bir) + '" class="g-kiyas">';
    s += '<rect x="0" y="2" width="' + W + '" height="7" rx="3.5" fill="' + IZ + '"/><rect x="0" y="13" width="' + W + '" height="7" rx="3.5" fill="' + IZ + '"/>';
    if (a) s += '<rect x="0" y="2" width="' + r1(Math.max(3, W * a / m)) + '" height="7" rx="3.5" fill="' + SOLUK + '"/>';
    if (b) s += '<rect x="0" y="13" width="' + r1(Math.max(3, W * b / m)) + '" height="7" rx="3.5" fill="' + guvenliRenk(o.renk, "#5EE6C8") + '"/>';
    return s + "</svg>";
  }

  return { RENK: RENK, renk: renk, kacis: kacis, ustSinir: ustSinir, yiginCubuk: yiginCubuk, halka: halka, dolum: dolum, sparkline: sparkline, kiyasCubuk: kiyasCubuk };
});
