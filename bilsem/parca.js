/* BİLSEM Deneme Uçuşu: "Kayıp parça" (parça tamamlama) soruları.
   Desenli bir resimden (yumurta, halı, balon) dikdörtgen bir parça kesilir; 4 şıktan biri o bölgenin kesintisiz devamıdır.
   Desen dizisel ve deterministiktir: her satırda renk sırası ve şekil aralığı sabit, böylece doğru parça mantıkla bulunur.
   Resimler kendi çizimimiz (SVG), telifli görsel yok; sorular her açılışta yeniden üretilir.
   Desen modeli: öğeler (nokta, çiçek, daire, kalp, yıldız, zikzak, şerit) parçalardan (daire, çokgen, çizgi) oluşur.
   Şıkların birbirinden ve doğrudan gerçekten farklı olduğu, parçalar ızgarada örneklenerek denetlenir (ornek, fark).
   Tarayıcıda window.BilsemParca, Node'da module.exports (scripts/test-bilsem.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BilsemParca = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var PW = 96, PH = 68;            // kesik parçanın boyu (resim birimi)
  var GX = 48, GY = 34;            // örnekleme ızgarası: 2 birimde bir nokta
  var MIN_FARK = 12;               // iki şık en az bu kadar ızgara noktasında ayrışmalı (küçük bir nokta ~20 hücre)

  var RENK = { beyaz: "#FFFFFF", yesil: "#8BD34A", mavi: "#4FB6EC", sari: "#FFD23F", pembe: "#FF8FC8", turuncu: "#FF9A3C", mor: "#B59BFF" };
  var RENK_AD = { beyaz: "beyaz", yesil: "yeşil", mavi: "mavi", sari: "sarı", pembe: "pembe", turuncu: "turuncu", mor: "mor" };
  var SEKIL_AD = { cicek: "çiçek", daire: "daire", kalp: "kalp", yildiz: "yıldız" };
  var TEMA = [
    { zemin: "#D9402B", kenar: "#9E2A1A", nokta: ["beyaz", "yesil", "mavi"], cicek: "beyaz", merkez: "sari", daire: "mavi", kalp: "sari", yildiz: "sari", cizgi: "beyaz", serit: "sari" },
    { zemin: "#2B4C9B", kenar: "#1A2F66", nokta: ["beyaz", "sari", "pembe"], cicek: "pembe", merkez: "beyaz", daire: "sari", kalp: "pembe", yildiz: "sari", cizgi: "sari", serit: "beyaz" },
    { zemin: "#1F8A7A", kenar: "#13594F", nokta: ["beyaz", "sari", "turuncu"], cicek: "beyaz", merkez: "turuncu", daire: "turuncu", kalp: "pembe", yildiz: "sari", cizgi: "beyaz", serit: "sari" },
    { zemin: "#7A3FB0", kenar: "#4E2674", nokta: ["beyaz", "yesil", "sari"], cicek: "sari", merkez: "beyaz", daire: "yesil", kalp: "pembe", yildiz: "beyaz", cizgi: "sari", serit: "yesil" }
  ];
  var SEKIL_DIZI = [["cicek", "daire"], ["kalp"], ["yildiz", "daire"], ["kalp", "cicek"], ["daire"], ["cicek"]];

  /* ---------------- resim çerçeveleri ---------------- */
  function yuvarlakDikdortgen(x0, y0, x1, y1, rx) {
    return function (x, y) {
      if (x < x0 || x > x1 || y < y0 || y > y1) return false;
      var cx = x < x0 + rx ? x0 + rx : x > x1 - rx ? x1 - rx : x, cy = y < y0 + rx ? y0 + rx : y > y1 - rx ? y1 - rx : y;
      return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= rx * rx;
    };
  }
  var KABUK = {
    yumurta: {
      ad: "yumurta", W: 300, H: 380, y0: 10, y1: 370,
      yol: "M10,210 A140,200 0 0 1 290,210 A140,160 0 0 1 10,210 Z",
      icinde: function (x, y) { var dx = (x - 150) / 140, dy = (y - 210) / (y < 210 ? 200 : 160); return dx * dx + dy * dy <= 1; },
      ek: ""
    },
    hali: {
      ad: "halı", W: 400, H: 300, y0: 14, y1: 286,
      yol: "M46,14 H354 A16,16 0 0 1 370,30 V270 A16,16 0 0 1 354,286 H46 A16,16 0 0 1 30,270 V30 A16,16 0 0 1 46,14 Z",
      icinde: yuvarlakDikdortgen(30, 14, 370, 286, 16),
      ek: (function () {   // iki kısa kenarda saçak
        var s = "";
        for (var y = 22; y <= 278; y += 12) s += "M30," + y + " H14 M370," + y + " H386 ";
        return '<path d="' + s + '" stroke="#E9DFC7" stroke-width="3" stroke-linecap="round"/>';
      })()
    },
    balon: {
      ad: "balon", W: 320, H: 390, y0: 12, y1: 308,
      yol: "M12,160 A148,148 0 1 1 308,160 A148,148 0 1 1 12,160 Z",
      icinde: function (x, y) { return (x - 160) * (x - 160) + (y - 160) * (y - 160) <= 148 * 148; },
      ek: '<path d="M160,306 C150,330 172,350 158,386" fill="none" stroke="#C9CFE8" stroke-width="2.5"/>'
    }
  };
  var KABUK_AD = Object.keys(KABUK);

  /* ---------------- yardımcılar ---------------- */
  function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
  function int(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function mod(n, m) { return ((n % m) + m) % m; }
  function r1(n) { return Math.round(n * 10) / 10; }
  var sayac = 0;

  /* ---------------- öğeler ---------------- */
  // parça türleri: c (daire), p (çokgen), l (kalın çizgi). Öğe: {tur, renk, bant, sira, parts, kutu:[x0,y0,x1,y1]}
  function kutuHesap(parts) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    parts.forEach(function (p) {
      if (p.k === "c") { b[0] = Math.min(b[0], p.x - p.r); b[1] = Math.min(b[1], p.y - p.r); b[2] = Math.max(b[2], p.x + p.r); b[3] = Math.max(b[3], p.y + p.r); return; }
      var w = p.k === "l" ? p.w / 2 : 0;
      p.pts.forEach(function (q) { b[0] = Math.min(b[0], q[0] - w); b[1] = Math.min(b[1], q[1] - w); b[2] = Math.max(b[2], q[0] + w); b[3] = Math.max(b[3], q[1] + w); });
    });
    return b;
  }
  function oge(tur, renk, bant, sira, parts) { return { tur: tur, renk: renk, bant: bant, sira: sira, parts: parts, kutu: kutuHesap(parts) }; }
  function kalpNoktalari(x, y, r) {
    var out = [];
    for (var i = 0; i < 28; i++) {
      var t = i * 2 * Math.PI / 28, s = Math.sin(t);
      out.push([x + r * 16 * s * s * s / 17, y - r * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 - r * 0.1]);
    }
    return out;
  }
  function yildizNoktalari(x, y, r) {
    var out = [];
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; out.push([x + rr * Math.cos(a), y + rr * Math.sin(a) + r * 0.06]); }
    return out;
  }
  function sekilOgesi(tur, x, y, R, tema, bant, sira) {
    if (tur === "cicek") {
      var parts = [];
      for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3 - Math.PI / 2; parts.push({ k: "c", x: x + R * 0.52 * Math.cos(a), y: y + R * 0.52 * Math.sin(a), r: R * 0.42, renk: tema.cicek }); }
      parts.push({ k: "c", x: x, y: y, r: R * 0.32, renk: tema.merkez });
      return oge("cicek", tema.cicek, bant, sira, parts);
    }
    if (tur === "daire") return oge("daire", tema.daire, bant, sira, [{ k: "c", x: x, y: y, r: R * 0.78, renk: tema.daire }]);
    if (tur === "kalp") return oge("kalp", tema.kalp, bant, sira, [{ k: "p", pts: kalpNoktalari(x, y, R * 0.92), renk: tema.kalp }]);
    return oge("yildiz", tema.yildiz, bant, sira, [{ k: "p", pts: yildizNoktalari(x, y, R * 0.98), renk: tema.yildiz }]);
  }

  /* bantlar: yukarıdan aşağı nokta, şekil, nokta, çizgi... sırası. Her bant kendi aralığı ve renk sırasıyla tekrar eder. */
  function bantlarUret(rng, kab, tema) {
    var list = [], y = kab.y0 + int(rng, 12, 22), sablon = ["nokta", "sekil", "nokta", "cizgi"], i = int(rng, 0, 3), sekilNo = 0;
    var dizi = [pick(rng, SEKIL_DIZI), pick(rng, SEKIL_DIZI)];
    var nk = tema.nokta;
    var renkSiralari = [[nk[0], nk[1]], [nk[0], nk[1], nk[0], nk[2]], [nk[0], nk[1], nk[2]], [nk[1], nk[0], nk[2], nk[0]]];
    while (true) {
      var tur = sablon[i % 4], b = { tur: tur };
      if (tur === "nokta") { b.r = pick(rng, [5, 6]); b.h = 2 * b.r; b.dx = int(rng, 21, 27); b.renkler = pick(rng, renkSiralari); b.kaydir = 0; }
      else if (tur === "sekil") { b.R = int(rng, 21, 24); b.h = 2 * b.R; b.dx = 2 * b.R + int(rng, 18, 30); b.turler = dizi[sekilNo++ % 2]; }
      else if (rng() < 0.6) { b.tur = "zikzak"; b.h = 14; b.amp = 5; b.adim = int(rng, 12, 16); b.w = 4; }
      else { b.tur = "serit"; b.h = 10; }
      if (y + b.h > kab.y1 - 6) break;
      b.y = y + b.h / 2;
      b.faz = int(rng, 0, 40);
      list.push(b);
      y += b.h + int(rng, 10, 13);
      i++;
    }
    return list;
  }
  function ogelerUret(bantlar, W, tema) {
    var out = [];
    bantlar.forEach(function (b, bi) {
      if (b.tur === "nokta") {
        for (var i = -2; b.faz + i * b.dx < W + b.dx; i++) {
          var renk = b.renkler[mod(i + b.kaydir, b.renkler.length)];
          out.push(oge("nokta", renk, bi, i, [{ k: "c", x: b.faz + i * b.dx, y: b.y, r: b.r, renk: renk }]));
        }
      } else if (b.tur === "sekil") {
        for (var j = -2; b.faz + j * b.dx < W + b.dx; j++) out.push(sekilOgesi(b.turler[mod(j, b.turler.length)], b.faz + j * b.dx, b.y, b.R, tema, bi, j));
      } else if (b.tur === "zikzak") {
        var pts = [];
        for (var x = -b.adim * 2 + (b.faz % (2 * b.adim)), k = 0; x < W + 2 * b.adim; x += b.adim, k++) pts.push([x, b.y + (k % 2 ? b.amp : -b.amp)]);
        out.push(oge("zikzak", tema.cizgi, bi, 0, [{ k: "l", pts: pts, w: b.w, renk: tema.cizgi }]));
      } else {
        out.push(oge("serit", tema.serit, bi, 0, [{ k: "p", pts: [[-5, b.y - b.h / 2], [W + 5, b.y - b.h / 2], [W + 5, b.y + b.h / 2], [-5, b.y + b.h / 2]], renk: tema.serit }]));
      }
    });
    return out;
  }

  /* ---------------- kesme ve dönüşüm ---------------- */
  function kesisir(k, x, y, w, h) { return k[2] > x && k[0] < x + w && k[3] > y && k[1] < y + h; }
  function icindeOran(k, x, y, w, h) {
    var a = Math.max(0, Math.min(k[2], x + w) - Math.max(k[0], x)) * Math.max(0, Math.min(k[3], y + h) - Math.max(k[1], y));
    return a / ((k[2] - k[0]) * (k[3] - k[1]));
  }
  function noktaDonustur(o, f) {
    var parts = o.parts.map(function (p) {
      if (p.k === "c") { var q = f([p.x, p.y]); return { k: "c", x: q[0], y: q[1], r: p.r, renk: p.renk }; }
      var n = { k: p.k, pts: p.pts.map(f), renk: p.renk }; if (p.w) n.w = p.w; return n;
    });
    var y = oge(o.tur, o.renk, o.bant, o.sira, parts); return y;
  }
  /* resimdeki (x, y, PW, PH) bölgesine düşen öğeler, parçanın kendi koordinatında */
  function kes(ogeler, x, y) {
    return ogeler.filter(function (o) { return kesisir(o.kutu, x, y, PW, PH); })
      .map(function (o) { return noktaDonustur(o, function (q) { return [q[0] - x, q[1] - y]; }); });
  }
  function aynala(list) { return list.map(function (o) { return noktaDonustur(o, function (q) { return [PW - q[0], q[1]]; }); }); }
  function cevir180(list) { return list.map(function (o) { return noktaDonustur(o, function (q) { return [PW - q[0], PH - q[1]]; }); }); }

  /* ---------------- ızgara örnekleme ---------------- */
  function noktaCokgende(px, py, pts) {
    var ic = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ic = !ic;
    }
    return ic;
  }
  function cizgiyeYakin(px, py, pts, w) {
    var h = w / 2;
    for (var i = 1; i < pts.length; i++) {
      var ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1], dx = bx - ax, dy = by - ay;
      var t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      var ex = ax + t * dx - px, ey = ay + t * dy - py;
      if (ex * ex + ey * ey <= h * h) return true;
    }
    return false;
  }
  function parcaVurur(p, x, y) {
    if (p.k === "c") return (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) <= p.r * p.r;
    if (p.k === "p") return noktaCokgende(x, y, p.pts);
    return cizgiyeYakin(x, y, p.pts, p.w);
  }
  /* parçayı GX x GY ızgarada örnekle: her hücrede en üstteki rengin adı ("" = zemin). Öğeler çizim sırasıyla üst üste biner. */
  function ornek(list, gx, gy) {
    gx = gx || GX; gy = gy || GY;
    var sx = PW / gx, sy = PH / gy, g = new Array(gx * gy).fill("");
    list.forEach(function (o) {
      var k = o.kutu, i0 = Math.max(0, Math.floor(k[0] / sx - 0.5)), i1 = Math.min(gx - 1, Math.ceil(k[2] / sx)),
        j0 = Math.max(0, Math.floor(k[1] / sy - 0.5)), j1 = Math.min(gy - 1, Math.ceil(k[3] / sy));
      o.parts.forEach(function (p) {
        for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) if (parcaVurur(p, (i + 0.5) * sx, (j + 0.5) * sy)) g[j * gx + i] = p.renk;
      });
    });
    return g;
  }
  function fark(a, b) { var n = 0; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }

  /* ---------------- çizim ---------------- */
  function parcaSvg(p, dx, dy) {
    var c = RENK[p.renk];
    if (p.k === "c") return '<circle cx="' + r1(p.x + dx) + '" cy="' + r1(p.y + dy) + '" r="' + r1(p.r) + '" fill="' + c + '"/>';
    var pts = p.pts.map(function (q) { return r1(q[0] + dx) + "," + r1(q[1] + dy); }).join(" ");
    if (p.k === "p") return '<polygon points="' + pts + '" fill="' + c + '"/>';
    return '<polyline points="' + pts + '" fill="none" stroke="' + c + '" stroke-width="' + p.w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function ogelerSvg(list, dx, dy) { return list.map(function (o) { return o.parts.map(function (p) { return parcaSvg(p, dx || 0, dy || 0); }).join(""); }).join(""); }
  function secenekSvg(list, tema) {
    /* kutu viewBox'tan genişse taşan öğeler görünmesin diye parça kendi dikdörtgenine kırpılır */
    var id = "bp" + (++sayac);
    return '<svg viewBox="0 0 ' + PW + " " + PH + '" xmlns="http://www.w3.org/2000/svg" role="img"><defs><clipPath id="' + id + '"><rect width="' + PW + '" height="' + PH + '"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><rect width="' + PW + '" height="' + PH + '" fill="' + tema.zemin + '"/>' + ogelerSvg(list) + "</g>" + '<rect x="0.75" y="0.75" width="' + (PW - 1.5) + '" height="' + (PH - 1.5) + '" fill="none" stroke="#141414" stroke-width="1.5"/></svg>';
  }
  /* bos: true ise delik beyaz kutu; false ise doğru parça yerinde ve vurgulu (cevap sonrası) */
  function resimSvg(kab, tema, ogeler, d, bos) {
    var id = "bp" + (++sayac);
    var s = '<svg viewBox="0 0 ' + kab.W + " " + kab.H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Desenli ' + kab.ad + ' resmi, ' + (bos ? "bir parçası kesilmiş" : "kayıp parça yerinde") + '">' +
      '<defs><clipPath id="' + id + '"><path d="' + kab.yol + '"/></clipPath></defs>' + kab.ek +
      '<path d="' + kab.yol + '" fill="' + tema.zemin + '"/><g clip-path="url(#' + id + ')">' + ogelerSvg(ogeler) + "</g>" +
      '<path d="' + kab.yol + '" fill="none" stroke="' + tema.kenar + '" stroke-width="3"/>';
    if (bos) s += '<rect x="' + d.x + '" y="' + d.y + '" width="' + PW + '" height="' + PH + '" fill="#F6F4EE" stroke="#141414" stroke-width="2"/>';
    else s += '<rect class="parca-yer" x="' + (d.x - 1) + '" y="' + (d.y - 1) + '" width="' + (PW + 2) + '" height="' + (PH + 2) + '" fill="none" stroke="#A8E86A" stroke-width="4" stroke-dasharray="9 5"/>';
    return s + "</svg>";
  }

  /* ---------------- delik ve çeldiriciler ---------------- */
  function bolgeIcinde(kab, x, y, pay) {
    pay = pay || 0;
    return x - pay >= 0 && y - pay >= 0 && x + PW + pay <= kab.W && y + PH + pay <= kab.H &&
      kab.icinde(x - pay, y - pay) && kab.icinde(x + PW + pay, y - pay) && kab.icinde(x - pay, y + PH + pay) && kab.icinde(x + PW + pay, y + PH + pay);
  }
  /* yarım şekiller: kenardan taşan büyük şekiller (kutusunun %20-80'i içeride) */
  function yarimlar(ogeler, x, y) {
    return ogeler.filter(function (o) {
      if (!SEKIL_AD[o.tur] || !kesisir(o.kutu, x, y, PW, PH)) return false;
      var f = icindeOran(o.kutu, x, y, PW, PH); return f >= 0.2 && f <= 0.8;
    });
  }
  /* parçada belirgin yer tutan öğe türleri (kolay seviyede başka bölge parçası bunlarda da ayrışmalı) */
  function imza(list) {
    var t = {};
    list.forEach(function (o) { if (icindeOran(o.kutu, 0, 0, PW, PH) >= 0.3) t[o.tur === "nokta" ? "nokta" : o.tur] = 1; });
    return Object.keys(t).sort().join(",");
  }
  function tamIcinde(o, x, y) { var k = o.kutu; return k[0] >= x && k[1] >= y && k[2] <= x + PW && k[3] <= y + PH; }
  /* delik: çerçevenin içinde; en az bir yarım şekil kenardan taşar; bir nokta sırası (en az 2 nokta) parçanın içinden geçer */
  function delikBul(rng, kab, bantlar, ogeler) {
    for (var t = 0; t < 300; t++) {
      var x = int(rng, 0, kab.W - PW), y = int(rng, 0, kab.H - PH);
      if (!bolgeIcinde(kab, x, y, 6)) continue;
      if (!yarimlar(ogeler, x, y).length) continue;
      for (var bi = 0; bi < bantlar.length; bi++) {
        var b = bantlar[bi];
        if (b.tur !== "nokta" || b.y < y + b.r + 3 || b.y > y + PH - b.r - 3) continue;
        var ic = ogeler.filter(function (o) { return o.bant === bi && tamIcinde(o, x, y); });
        if (ic.length >= 2) return { x: x, y: y, bant: bi };
      }
    }
    return null;
  }

  function parca(rng, level, secs) {
    for (var deneme = 0; deneme < 80; deneme++) {
      var kab = KABUK[pick(rng, KABUK_AD)], tema = pick(rng, TEMA);
      var bantlar = bantlarUret(rng, kab, tema), ogeler = ogelerUret(bantlar, kab.W, tema);
      var d = delikBul(rng, kab, bantlar, ogeler);
      if (!d) continue;
      var dogru = kes(ogeler, d.x, d.y), secim = [{ list: dogru, g: ornek(dogru), tur: "dogru" }], dogruImza = imza(dogru);
      var kullanilan = [[d.x, d.y]];

      var uret = {
        /* başka bölge, başka satırlar: belirgin farklı (kolayda içindeki şekil türleri de farklı ya da çok farklı görünüm) */
        uzak: function () {
          for (var t = 0; t < 120; t++) {
            var x = int(rng, 0, kab.W - PW), y = int(rng, 0, kab.H - PH);
            if (!bolgeIcinde(kab, x, y, 4) || kullanilan.some(function (u) { return Math.abs(u[1] - y) < PH * 0.6; })) continue;
            var l = kes(ogeler, x, y), g = ornek(l);
            var f = fark(g, secim[0].g);
            if (f < 5 * MIN_FARK || (level === 1 && imza(l) === dogruImza && f < 12 * MIN_FARK)) continue;
            kullanilan.push([x, y]); return { list: l, g: g };
          }
          return null;
        },
        /* aynı satırlar, yana kaymış bölge: görünüşü benzer */
        yakin: function () {
          var en = null;
          for (var t = 0; t < 40; t++) {
            var x = int(rng, 0, kab.W - PW), y = d.y + int(rng, -3, 3);
            if (Math.abs(x - d.x) < 10 || !bolgeIcinde(kab, x, y, 4)) continue;
            var l = kes(ogeler, x, y), g = ornek(l), f = fark(g, secim[0].g);
            if (f >= 3 * MIN_FARK && (!en || f < en.f)) en = { list: l, g: g, f: f, x: x, y: y };
          }
          if (en) kullanilan.push([en.x, en.y]);
          return en;
        },
        ayna: function () { var l = aynala(dogru), g = ornek(l); return fark(g, secim[0].g) >= 2 * MIN_FARK ? { list: l, g: g } : null; },
        ters: function () { var l = cevir180(dogru), g = ornek(l); return fark(g, secim[0].g) >= 2 * MIN_FARK ? { list: l, g: g } : null; },
        /* parçanın içinden geçen nokta sırasında renkler bir adım kaymış */
        kayik: function () {
          var b2 = bantlar.map(function (b, i) { var c = {}; for (var k in b) c[k] = b[k]; if (i === d.bant) c.kaydir = 1; return c; });
          var l = kes(ogelerUret(b2, kab.W, tema), d.x, d.y);
          return { list: l, g: ornek(l) };
        },
        /* bir şekil eksik: içerideki bir nokta ya da şekil yok */
        eksik: function () {
          var aday = [];
          dogru.forEach(function (o, i) { if ((o.tur === "nokta" || SEKIL_AD[o.tur]) && icindeOran(o.kutu, 0, 0, PW, PH) >= 0.6) aday.push(i); });
          if (!aday.length) return null;
          var at = pick(rng, aday), l = dogru.filter(function (_, i) { return i !== at; });
          return { list: l, g: ornek(l) };
        },
        /* bir şekil fazla: nokta sırasında iki noktanın arasına bir nokta daha */
        fazla: function () {
          var b = bantlar[d.bant], ic = dogru.filter(function (o) { return o.bant === d.bant && o.tur === "nokta"; })
            .filter(function (o) { var p = o.parts[0]; return p.x - p.r >= 0 && p.x + p.r <= PW; }).sort(function (p, q) { return p.sira - q.sira; });
          if (ic.length < 2) return null;
          var i = int(rng, 0, ic.length - 2), a = ic[i].parts[0], c = ic[i + 1].parts[0];
          var renk = pick(rng, b.renkler), yeni = oge("nokta", renk, d.bant, 999, [{ k: "c", x: (a.x + c.x) / 2, y: a.y, r: a.r, renk: renk }]);
          var l = dogru.concat([yeni]);
          return { list: l, g: ornek(l) };
        }
      };
      var plan = level === 1 ? ["uzak", "uzak", "uzak", "uzak", "uzak"]
        : level === 2 ? ["yakin", pick(rng, ["eksik", "fazla"]), pick(rng, ["ayna", "ters", "kayik"]), "uzak", "kayik", "eksik", "fazla"]
        : [pick(rng, ["ayna", "ters"]), "kayik", pick(rng, ["eksik", "fazla", "yakin"]), "ayna", "ters", "yakin", "eksik", "fazla"];
      for (var p = 0; p < plan.length && secim.length < 4; p++) {
        var c = uret[plan[p]]();
        if (!c || secim.some(function (s) { return fark(s.g, c.g) < MIN_FARK; })) continue;
        c.tur = plan[p]; secim.push(c);
      }
      if (secim.length < 4) continue;

      var order = [0, 1, 2, 3];
      for (var i = 3; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tt = order[i]; order[i] = order[j]; order[j] = tt; }
      var opts = order.map(function (k) { return secim[k]; });
      return {
        type: "parca", level: level,
        ask: "Resimdeki boşluğa hangi parça tam oturur?",
        stem: resimSvg(kab, tema, ogeler, d, true),
        solved: resimSvg(kab, tema, ogeler, d, false),
        options: opts.map(function (s) { return secenekSvg(s.list, tema); }),
        keys: opts.map(function (s, k) { return s.tur + ":" + k; }),
        answer: order.indexOf(0),
        why: aciklama(bantlar, ogeler, d, dogru),
        secs: secs,
        parca: { kabuk: kab.ad, W: kab.W, H: kab.H, delik: { x: d.x, y: d.y, w: PW, h: PH }, resim: ogeler, secenekler: opts.map(function (s) { return s.list; }), turler: opts.map(function (s) { return s.tur; }) }
      };
    }
    throw new Error("kayıp parça sorusu üretilemedi");
  }

  function aciklama(bantlar, ogeler, d, dogru) {
    var adlar = [];
    yarimlar(ogeler, d.x, d.y).forEach(function (o) { var a = RENK_AD[o.renk] + " " + SEKIL_AD[o.tur]; if (adlar.indexOf(a) < 0) adlar.push(a); });
    adlar = adlar.slice(0, 2);
    var s = adlar.join(" ve ");
    s = s.charAt(0).toUpperCase() + s.slice(1) + " kenarda " + (adlar.length > 1 ? "birleşiyor" : "tamamlanıyor");
    var nokta = dogru.filter(function (o) { return o.bant === d.bant && o.tur === "nokta" && tamIcinde(o, 0, 0); })
      .sort(function (a, b) { return a.sira - b.sira; }).slice(0, 4).map(function (o) { return RENK_AD[o.renk]; });
    s += "; nokta sırası " + nokta.join("-");
    if (dogru.some(function (o) { return o.tur === "zikzak"; })) s += "; zikzak çizgi kesintisiz sürüyor";
    return s + ".";
  }

  return {
    PW: PW, PH: PH, GX: GX, GY: GY, MIN_FARK: MIN_FARK, KABUK: KABUK,
    parca: parca, ornek: ornek, fark: fark, kes: kes, aynala: aynala, cevir180: cevir180, bolgeIcinde: bolgeIcinde
  };
});
