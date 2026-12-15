/* Şekil Atölyesi: saf mantık (DOM yok, ağ yok). Tangram geometrisi, pentomino, simetri, küp açınımı, kayıt.
   - Tangram birimi: küçük üçgenin dik kenarı 1. Parçalar (yerel köşeler, y aşağı):
     L büyük üçgen (dik kenar 2), M orta üçgen (taban 2, yükseklik 1), S küçük üçgen, Q kare (kenar 1), P paralelkenar.
     Takım: L, L, M, S, S, Q, P (toplam alan 8). Yer: { t, r, f, x, y }: köşe = döndür(çevir(yerel), r·45°) + (x, y).
   - Siluet (content/tangram.json): "cizim" yarım hücreli ızgara (# dolu, . boş, ◤◥◢◣ yarım hücre), "cozum" 7 parçanın yeri
     [t, r, f, x, y] (tamsayı, hepsi çift r). d45: bütün şekil 45° döndürülür (klasik büyük kare gibi).
     Doğruluk çözüme bağlı değildir: siluetin içi örnek noktalarla taranır, parçalar örtüyorsa tamam (başka diziliş de kabul).
   - Pentomino (content/pentomino.json): w×h dikdörtgen, verilen parçalar, örnek çözüm harf satırları.
   - Simetri (content/simetri.json): resim satırları (harf = renk), eksen dikey | yatay | capraz | ters-capraz, verilen taraf.
   - Küp açınımı: 35 altılı kare şekil (hexomino) içinden 11'i küpe katlanır; zar yuvarlanarak denetlenir.
   - Küp çevir (shared/kup3b.js modeli): 3B küp kaydırınca çeyrek tur döner; görev "şunu üste getir" ya da "bu görünümü yap",
     en az hamle sayısı 24 duruş üzerinde genişlik öncelikli aramayla bulunur.
   - Kayıt "gulce.sekil" (Gulce.store): { v:1, tangram: { id: { done, date, hint } }, pentomino: {...}, simetri: {...},
     kup: { tur, dogru, toplam, date }, cevir: { tur, gorev, enKisa, date }, sessions: [{ date, time, tur, id, hint, secs }] }.
     Her çözülen bulmaca (küpte her biten tur) bir oturumdur; Uzay Yolculuğu bu günlerden yakıt sayar.
   Tarayıcıda window.GulceSekil, Node'da module.exports (scripts/test-sekil.mjs). */
(function (root, factory) {
  var node = typeof module === "object" && module.exports;
  var api = factory(node ? require("../shared/kup3b.js") : root.Kup3B);
  if (node) module.exports = api;
  else root.GulceSekil = api;
})(typeof self !== "undefined" ? self : this, function (K3) {
  "use strict";

  var KEY = "gulce.sekil";
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;
  var OTURUM_UST = 300;
  var TURLER = ["tangram", "pentomino", "simetri"];

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function sayi(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }

  /* ================= TANGRAM ================= */
  var PARCA = {
    L: [[0, 0], [2, 0], [0, 2]],
    M: [[0, 0], [2, 0], [1, 1]],
    S: [[0, 0], [1, 0], [0, 1]],
    Q: [[0, 0], [1, 0], [1, 1], [0, 1]],
    P: [[0, 0], [1, 0], [2, 1], [1, 1]]
  };
  var TAKIM = ["L", "L", "M", "S", "S", "Q", "P"];
  var ALAN = { L: 2, M: 1, S: 0.5, Q: 1, P: 1 };
  var H = Math.SQRT1_2;
  var COS = [1, H, 0, -H, -1, -H, 0, H], SIN = [0, H, 1, H, 0, -H, -1, -H];
  function mod8(r) { return ((r % 8) + 8) % 8; }

  function donder(v, r, f) {
    var x = f ? -v[0] : v[0], y = v[1], i = mod8(r);
    return [x * COS[i] - y * SIN[i], x * SIN[i] + y * COS[i]];
  }
  function koseler(y) {
    return PARCA[y.t].map(function (v) { var p = donder(v, y.r, y.f); return [p[0] + y.x, p[1] + y.y]; });
  }
  function ortala(ks) {
    var x = 0, y = 0; ks.forEach(function (p) { x += p[0]; y += p[1]; });
    return [x / ks.length, y / ks.length];
  }
  /* Parça merkezi etrafında döndürme/çevirme: merkez yerinde kalır */
  function merkezde(y, r, f) {
    var c = ortala(koseler(y)), yerel = ortala(PARCA[y.t].map(function (v) { return donder(v, r, f); }));
    return { t: y.t, r: mod8(r), f: f ? 1 : 0, x: c[0] - yerel[0], y: c[1] - yerel[1] };
  }
  function tasi(y, dx, dy) { return { t: y.t, r: y.r, f: y.f, x: y.x + dx, y: y.y + dy }; }

  /* Siluetin çözüm parçaları (d45 ise 45° döndürülmüş) */
  function cozumYerleri(sil) {
    return dizi(sil.cozum).map(function (c) {
      var y = { t: c[0], r: c[1] | 0, f: c[2] ? 1 : 0, x: +c[3], y: +c[4] };
      if (sil.d45) { var p = donder([y.x, y.y], 1, 0); y = { t: y.t, r: mod8(y.r + 1), f: y.f, x: p[0], y: p[1] }; }
      return y;
    });
  }
  function kutu(yerler) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    yerler.forEach(function (y) { koseler(y).forEach(function (p) {
      b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]);
    }); });
    return b;
  }
  function icinde(p, poly) {
    var a = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) a = !a;
    }
    return a;
  }
  /* Siluetin ne kadarı örtülü (0-1). Parçaların toplam alanı siluete eşit olduğundan neredeyse tamamı örtülüyse
     taşma ve üst üste binme de en çok kalan pay kadardır. */
  var ADIM = 0.1, KAYMA = 0.0517;
  function ortme(sil, yerler) {
    var hedef = cozumYerleri(sil).map(koseler), parca = dizi(yerler).map(koseler), b = kutu(cozumYerleri(sil));
    var top = 0, ort = 0;
    for (var y = b[1] + KAYMA; y < b[3]; y += ADIM) for (var x = b[0] + KAYMA; x < b[2]; x += ADIM) {
      var p = [x, y];
      if (!hedef.some(function (h) { return icinde(p, h); })) continue;
      top++;
      if (parca.some(function (h) { return icinde(p, h); })) ort++;
    }
    return top ? ort / top : 0;
  }
  var TAMAM_ESIK = 0.985;
  function tangramTamam(sil, yerler) { return dizi(yerler).length === TAKIM.length && ortme(sil, yerler) >= TAMAM_ESIK; }

  function ayniSekil(a, b) {
    if (a.t !== b.t) return false;
    var ka = koseler(a), kb = koseler(b), ca = ortala(ka), cb = ortala(kb);
    return ka.every(function (p) {
      return kb.some(function (q) { return Math.abs(p[0] - ca[0] - (q[0] - cb[0])) < 0.02 && Math.abs(p[1] - ca[1] - (q[1] - cb[1])) < 0.02; });
    });
  }
  /* Mıknatıs: bırakılan parça (i) önce çözümdeki aynı biçimli boş bir yere (yakınsa), olmazsa en yakın köşeye oturur.
     Dönen: { yer, tur: "cozum" | "kose" | null } */
  var CEKIM_COZUM = 0.55, CEKIM_KOSE = 0.32;
  function miknatis(sil, yerler, i) {
    var p = yerler[i], cp = ortala(koseler(p)), coz = cozumYerleri(sil), en = null, enD = CEKIM_COZUM;
    coz.forEach(function (c) {
      if (!ayniSekil(p, c)) return;
      var cc = ortala(koseler(c)), d = Math.hypot(cc[0] - cp[0], cc[1] - cp[1]);
      var dolu = yerler.some(function (o, j) {
        if (j === i || o.t !== c.t) return false;
        var co = ortala(koseler(o)); return Math.hypot(co[0] - cc[0], co[1] - cc[1]) < 0.05 && ayniSekil(o, c);
      });
      if (!dolu && d < enD) { enD = d; en = cc; }
    });
    if (en) return { yer: tasi(p, en[0] - cp[0], en[1] - cp[1]), tur: "cozum" };
    var hedef = [];
    coz.forEach(function (c) { hedef = hedef.concat(koseler(c)); });
    yerler.forEach(function (o, j) { if (j !== i) hedef = hedef.concat(koseler(o)); });
    var best = null, bd = CEKIM_KOSE;
    koseler(p).forEach(function (v) {
      hedef.forEach(function (h) { var d = Math.hypot(h[0] - v[0], h[1] - v[1]); if (d < bd) { bd = d; best = [h[0] - v[0], h[1] - v[1]]; } });
    });
    if (best) return { yer: tasi(p, best[0], best[1]), tur: "kose" };
    return { yer: p, tur: null };
  }
  /* İpucu: henüz doğru yerinde parça olmayan ilk çözüm parçası (sırası çözümdeki gibi) */
  function tangramIpucu(sil, yerler) {
    var coz = cozumYerleri(sil), kullanildi = {};
    var bos = coz.filter(function (c) {
      var j = -1;
      yerler.forEach(function (o, k) { if (j < 0 && !kullanildi[k] && ayniSekil(o, c)) {
        var a = ortala(koseler(o)), b = ortala(koseler(c)); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) j = k;
      } });
      if (j >= 0) { kullanildi[j] = true; return false; }
      return true;
    });
    return bos[0] || null;
  }

  /* Yarım hücreli çizim → çeyrek üçgen kümesi ("x,yN"); testte çözümle karşılaştırılır */
  var YARIM = { "#": "NESW", ".": "", "◤": "NW", "◥": "NE", "◢": "ES", "◣": "WS" };
  var CEYREK = { N: [0.5, 1 / 6], E: [5 / 6, 0.5], S: [0.5, 5 / 6], W: [1 / 6, 0.5] };
  function cizimCeyrekleri(cizim) {
    var out = {};
    dizi(cizim).forEach(function (satir, y) {
      Array.from(String(satir)).forEach(function (ch, x) {
        if (!(ch in YARIM)) throw new Error("bilinmeyen çizim harfi: " + ch);
        YARIM[ch].split("").forEach(function (q) { out[x + "," + y + q] = true; });
      });
    });
    return out;
  }
  function cizimAlani(cizim) { return Object.keys(cizimCeyrekleri(cizim)).length / 4; }
  /* Çözüm (d45 öncesi) hangi çeyrekleri örter: { ceyrek: kaç parça } */
  function cozumCeyrekleri(sil) {
    var out = {};
    dizi(sil.cozum).forEach(function (c) {
      var ks = koseler({ t: c[0], r: c[1] | 0, f: c[2] ? 1 : 0, x: +c[3], y: +c[4] });
      var xs = ks.map(function (p) { return p[0]; }), ys = ks.map(function (p) { return p[1]; });
      for (var cy = Math.floor(Math.min.apply(null, ys)); cy < Math.max.apply(null, ys); cy++)
        for (var cx = Math.floor(Math.min.apply(null, xs)); cx < Math.max.apply(null, xs); cx++)
          "NESW".split("").forEach(function (q) {
            if (icinde([cx + CEYREK[q][0], cy + CEYREK[q][1]], ks)) { var k = cx + "," + cy + q; out[k] = (out[k] || 0) + 1; }
          });
    });
    return out;
  }

  /* ================= PENTOMINO ================= */
  var PENTO = {
    F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], I: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
    L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], N: [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]],
    P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
    U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
    W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]
  };
  var PENTO_HARF = "FILNPTUVWXYZ".split("");
  function normal(cells) {
    var mx = Math.min.apply(null, cells.map(function (c) { return c[0]; })), my = Math.min.apply(null, cells.map(function (c) { return c[1]; }));
    return cells.map(function (c) { return [c[0] - mx, c[1] - my]; }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
  }
  /* r: 90° adım (saat yönü, y aşağı), f: yatay çevir */
  function pentoHucre(h, r, f) {
    var c = PENTO[h].map(function (p) { return [f ? -p[0] : p[0], p[1]]; });
    for (var i = 0; i < (((r % 4) + 4) % 4); i++) c = c.map(function (p) { return [-p[1], p[0]]; });
    return normal(c);
  }
  function pentoYonleri(h) {
    var out = [], seen = {};
    for (var f = 0; f < 2; f++) for (var r = 0; r < 4; r++) {
      var c = pentoHucre(h, r, f), k = JSON.stringify(c);
      if (!seen[k]) { seen[k] = 1; out.push(c); }
    }
    return out;
  }
  /* Tahtaya koyulabilir mi: dolu = { "x,y": harf } (bu parça hariç) */
  function pentoSigar(bul, hucreler, x, y, dolu) {
    return hucreler.every(function (c) {
      var X = c[0] + x, Y = c[1] + y;
      return X >= 0 && Y >= 0 && X < bul.w && Y < bul.h && !dolu[X + "," + Y];
    });
  }
  /* Örnek çözüm geçerli mi: boyut, yalnız verilen harfler, her harf doğru pentomino */
  function pentoCozumHatasi(bul) {
    var rows = dizi(bul.cozum);
    if (rows.length !== bul.h || rows.some(function (r) { return r.length !== bul.w; })) return "boyut";
    var harf = {};
    rows.forEach(function (r, y) { r.split("").forEach(function (ch, x) { (harf[ch] = harf[ch] || []).push([x, y]); }); });
    var verilen = dizi(bul.parcalar).slice().sort().join("");
    if (Object.keys(harf).sort().join("") !== verilen) return "harfler";
    for (var h in harf) {
      var k = JSON.stringify(normal(harf[h]));
      if (!pentoYonleri(h).some(function (c) { return JSON.stringify(c) === k; })) return "şekil " + h;
    }
    return "";
  }
  /* Çözümdeki bir parçanın yeri (ipucu): { hucreler: [[x,y]...] } */
  function pentoCozumYeri(bul, h) {
    var out = [];
    dizi(bul.cozum).forEach(function (r, y) { r.split("").forEach(function (ch, x) { if (ch === h) out.push([x, y]); }); });
    return out;
  }

  /* ================= SİMETRİ ================= */
  function boyut(sev) { var r = dizi(sev.resim); return { w: r.length ? r[0].length : 0, h: r.length }; }
  function ayna(x, y, w, h, eksen) {
    if (eksen === "dikey") return [w - 1 - x, y];
    if (eksen === "yatay") return [x, h - 1 - y];
    if (eksen === "capraz") return [y, x];
    return [h - 1 - y, w - 1 - x];
  }
  function eksenUstu(x, y, w, h, eksen) { var a = ayna(x, y, w, h, eksen); return a[0] === x && a[1] === y; }
  /* Verilen (kilitli) yarı: eksen üstündeki hücreler de verilir */
  function verilen(x, y, w, h, eksen, taraf) {
    if (eksenUstu(x, y, w, h, eksen)) return true;
    if (eksen === "dikey") return taraf === "sag" ? x >= w / 2 : x < w / 2;
    if (eksen === "yatay") return taraf === "alt" ? y >= h / 2 : y < h / 2;
    if (eksen === "capraz") return taraf === "ust" ? x > y : y > x;
    return taraf === "alt" ? x + y > w - 1 : x + y < w - 1;
  }
  function simetrikMi(sev) {
    var b = boyut(sev), r = sev.resim;
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var a = ayna(x, y, b.w, b.h, sev.eksen);
      if (!r[a[1]] || r[y].charAt(x) !== r[a[1]].charAt(a[0])) return false;
    }
    return true;
  }
  /* Gülce'nin boyadığı (boya: { "x,y": harf }) ile hedef arasındaki farklar: [[x,y], ...] (yalnız boyanacak yarı) */
  function simetriFark(sev, boya) {
    var b = boyut(sev), out = [];
    boya = obj(boya);
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      if (verilen(x, y, b.w, b.h, sev.eksen, sev.taraf)) continue;
      var hedef = sev.resim[y].charAt(x), k = boya[x + "," + y] || ".";
      if (hedef !== k) out.push([x, y]);
    }
    return out;
  }
  function simetriRenkleri(sev) {
    var s = {}; dizi(sev.resim).forEach(function (r) { r.split("").forEach(function (c) { if (c !== ".") s[c] = 1; }); });
    return Object.keys(s).sort();
  }

  /* ================= KÜP AÇINIMI ================= */
  function polyKey(cells) { return JSON.stringify(normal(cells)); }
  function sekizYon(cells) {
    var out = [];
    for (var f = 0; f < 2; f++) for (var r = 0; r < 4; r++) {
      var c = cells.map(function (p) { return [f ? -p[0] : p[0], p[1]]; });
      for (var i = 0; i < r; i++) c = c.map(function (p) { return [-p[1], p[0]]; });
      out.push(normal(c));
    }
    return out;
  }
  function kanonik(cells) { return sekizYon(cells).map(function (c) { return JSON.stringify(c); }).sort()[0]; }
  var _hex = null;
  /* Bütün serbest altılılar (35 tane), kanonik biçimde */
  function altililar() {
    if (_hex) return _hex;
    var katman = [[[0, 0]]];
    for (var n = 1; n < 6; n++) {
      var yeni = {}, liste = [];
      katman.forEach(function (cells) {
        var set = {}; cells.forEach(function (c) { set[c[0] + "," + c[1]] = 1; });
        cells.forEach(function (c) {
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nx = c[0] + d[0], ny = c[1] + d[1];
            if (set[nx + "," + ny]) return;
            var k = kanonik(cells.concat([[nx, ny]]));
            if (!yeni[k]) { yeni[k] = 1; liste.push(JSON.parse(k)); }
          });
        });
      });
      katman = liste;
    }
    _hex = katman;
    return _hex;
  }
  /* Zar yuvarlama: her kareye bir küp yüzü düşer; 6 ayrı yüz çıkarsa küp olur */
  function kupOlur(cells) {
    var set = {}; cells.forEach(function (c) { set[c[0] + "," + c[1]] = 1; });
    var bas = cells[0], gor = {}, yuz = {};
    var kuyruk = [{ x: bas[0], y: bas[1], z: { alt: 0, ust: 1, k: 2, g: 3, d: 4, b: 5 } }];
    gor[bas[0] + "," + bas[1]] = 1;
    while (kuyruk.length) {
      var s = kuyruk.shift(), z = s.z;
      yuz[z.alt] = 1;
      var yon = [
        [1, 0, { alt: z.d, d: z.ust, ust: z.b, b: z.alt, k: z.k, g: z.g }],
        [-1, 0, { alt: z.b, b: z.ust, ust: z.d, d: z.alt, k: z.k, g: z.g }],
        [0, 1, { alt: z.g, g: z.ust, ust: z.k, k: z.alt, d: z.d, b: z.b }],
        [0, -1, { alt: z.k, k: z.ust, ust: z.g, g: z.alt, d: z.d, b: z.b }]
      ];
      yon.forEach(function (m) {
        var nx = s.x + m[0], ny = s.y + m[1], k = nx + "," + ny;
        if (set[k] && !gor[k]) { gor[k] = 1; kuyruk.push({ x: nx, y: ny, z: m[2] }); }
      });
    }
    return Object.keys(yuz).length === 6;
  }
  function kupSoru(rnd, ters) {
    rnd = rnd || Math.random;
    var hex = altililar(), iyi = hex.filter(kupOlur), kotu = hex.filter(function (c) { return !kupOlur(c); });
    function sec(l, n) { l = l.slice(); var o = []; while (o.length < n) o.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); return o; }
    function yon(c) { var y = sekizYon(c); return y[Math.floor(rnd() * y.length)]; }
    var dogru = ters ? sec(kotu, 1)[0] : sec(iyi, 1)[0], diger = ters ? sec(iyi, 3) : sec(kotu, 3);
    var secenek = diger.concat([dogru]).map(yon), sira = [0, 1, 2, 3];
    for (var i = 3; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = sira[i]; sira[i] = sira[j]; sira[j] = t; }
    return { ters: !!ters, secenekler: sira.map(function (k) { return secenek[k]; }), cevap: sira.indexOf(3) };
  }

  /* ================= KÜP ÇEVİR ================= */
  /* Altı yüz: renk + sembol birlikte (renk körlüğü için sembol koyu, büyük). Sembol [-1,1] karede, ucu yukarı. */
  var CEVIR_SEMBOL = {
    yildiz: { ad: "yıldız", adi: "yıldızı", renk: "#FFD166", ciz: '<polygon points="0,-.68 .16,-.22 .65,-.21 .26,.08 .4,.55 0,.27 -.4,.55 -.26,.08 -.65,-.21 -.16,-.22"/>' },
    daire: { ad: "daire", adi: "daireyi", renk: "#6FC8FF", ciz: '<circle r=".5"/>' },
    ucgen: { ad: "üçgen", adi: "üçgeni", renk: "#A8E86A", ciz: '<polygon points="0,-.6 .58,.45 -.58,.45"/>' },
    kare: { ad: "kare", adi: "kareyi", renk: "#FF8A6B", ciz: '<rect x="-.45" y="-.45" width=".9" height=".9" rx=".06"/>' },
    ay: { ad: "ay", adi: "ayı", renk: "#B9AEFF", ciz: '<path d="M.12,-.58 A.58,.58 0 1 0 .12,.58 A.95,.95 0 0 1 .12,-.58 Z"/>' },
    kalp: { ad: "kalp", adi: "kalbi", renk: "#FF9AD5", ciz: '<path d="M0,.55 C-.2,.36 -.62,.12 -.62,-.18 C-.62,-.44 -.4,-.56 -.24,-.56 C-.1,-.56 0,-.46 0,-.34 C0,-.46 .1,-.56 .24,-.56 C.4,-.56 .62,-.44 .62,-.18 C.62,.12 .2,.36 0,.55 Z"/>' }
  };
  var CEVIR_AD = ["yildiz", "daire", "ucgen", "kare", "ay", "kalp"];
  /* Oyun hamleleri: kaydırma yönü → dünya dönmesi (resimde ön yüz solda) */
  var CEVIR_HAMLE = { sag: K3.HAMLE.topacSag, sol: K3.HAMLE.topacSol, yukari: K3.HAMLE.taklaSolUst, asagi: K3.HAMLE.taklaUstSol };
  var CEVIR_HAMLE_AD = { sag: "sağa", sol: "sola", yukari: "yukarı", asagi: "aşağı" };
  function cevirSembolSvg(ad, renkli) {
    var s = CEVIR_SEMBOL[ad];
    return '<svg viewBox="-1 -1 2 2" aria-hidden="true">' + (renkli ? '<rect x="-1" y="-1" width="2" height="2" rx=".18" fill="' + s.renk + '"/>' : "") + '<g fill="#0A0F24">' + s.ciz + "</g></svg>";
  }
  /* etiket: gövde yüzü → sembol adı. Görünüm: { U, F, R } sembol adları */
  function cevirGorunum(etiket, R) {
    var v = K3.gorunum(R);
    return { U: etiket[v.U.yuz], F: etiket[v.F.yuz], R: etiket[v.R.yuz] };
  }
  function cevirTamam(gorev, R) {
    var g = cevirGorunum(gorev.etiket, R), h = gorev.hedef;
    return (!h.U || g.U === h.U) && (!h.F || g.F === h.F) && (!h.R || g.R === h.R);
  }
  /* R'den hedefe en kısa yol: { n, yol: [hamle adı...] } (24 duruş, 4 hamle) */
  function cevirEnKisa(gorev, R) {
    var bas = K3.anahtar(R), onceki = {}, kuyruk = [R]; onceki[bas] = null;
    for (var i = 0; i < kuyruk.length; i++) {
      var M = kuyruk[i], k = K3.anahtar(M);
      if (cevirTamam(gorev, M)) {
        var yol = []; while (onceki[k]) { yol.unshift(onceki[k].h); k = onceki[k].k; }
        return { n: yol.length, yol: yol };
      }
      Object.keys(CEVIR_HAMLE).forEach(function (h) {
        var Y = K3.carp(CEVIR_HAMLE[h], M), yk = K3.anahtar(Y);
        if (!(yk in onceki)) { onceki[yk] = { k: k, h: h }; kuyruk.push(Y); }
      });
    }
    return null;
  }
  /* Bir turun beş görevi, kolaydan zora. Görev: { tip: "ust" | "ustSol" | "gorunum", etiket, hedef, R0, enAz } */
  var CEVIR_PLAN = [["ust", 1, 1], ["ust", 2, 2], ["ustSol", 2, 3], ["gorunum", 2, 3], ["gorunum", 3, 4]];
  function cevirTur(rnd) {
    rnd = rnd || Math.random;
    function sec(l) { return l[Math.floor(rnd() * l.length)]; }
    var adlar = CEVIR_AD.slice();
    for (var i = adlar.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = adlar[i]; adlar[i] = adlar[j]; adlar[j] = t; }
    var etiket = {}; K3.YUZLER.forEach(function (y, i) { etiket[y] = adlar[i]; });
    return CEVIR_PLAN.map(function (p, no) {
      for (var d = 0; d < 300; d++) {
        var R0 = sec(K3.DONMELER), Rh = sec(K3.DONMELER), g = cevirGorunum(etiket, Rh), hedef;
        if (p[0] === "ust") hedef = { U: g.U };
        else if (p[0] === "ustSol") hedef = { U: g.U, F: g.F };
        else hedef = { U: g.U, F: g.F, R: g.R };
        var gorev = { no: no, tip: p[0], etiket: etiket, hedef: hedef, R0: R0 };
        if (no === 0 && hedef.U !== "yildiz") continue;   // ilk görev hep "yıldızı üste getir"
        var e = cevirEnKisa(gorev, R0);
        if (e && e.n >= p[1] && e.n <= p[2]) { gorev.enAz = e.n; return gorev; }
      }
      throw new Error("küp çevir görevi kurulamadı");
    });
  }
  function cevirMetin(gorev) {
    var h = gorev.hedef, S = CEVIR_SEMBOL;
    if (gorev.tip === "ust") return S[h.U].ad.charAt(0).toLocaleUpperCase("tr") + S[h.U].adi.slice(1) + " üste getir.";
    if (gorev.tip === "ustSol") return S[h.U].ad.charAt(0).toLocaleUpperCase("tr") + S[h.U].ad.slice(1) + " üstte, " + S[h.F].ad + " solda olsun.";
    return "Küpü yandaki gibi çevir.";
  }

  /* ================= KAYIT ================= */
  function oku(ham) {
    var h = obj(ham), out = { v: 1, tangram: {}, pentomino: {}, simetri: {}, kup: { tur: 0, dogru: 0, toplam: 0, date: "" }, cevir: { tur: 0, gorev: 0, enKisa: 0, date: "" }, sessions: [] };
    TURLER.forEach(function (t) {
      var m = obj(h[t]);
      Object.keys(m).forEach(function (id) {
        var r = obj(m[id]);
        if (!r.done) return;
        out[t][id] = { done: true, date: typeof r.date === "string" && GUN_RE.test(r.date) ? r.date : "", hint: sayi(r.hint) };
      });
    });
    var k = obj(h.kup);
    out.kup = { tur: sayi(k.tur), dogru: sayi(k.dogru), toplam: sayi(k.toplam), date: typeof k.date === "string" && GUN_RE.test(k.date) ? k.date : "" };
    var cv = obj(h.cevir);
    out.cevir = { tur: sayi(cv.tur), gorev: sayi(cv.gorev), enKisa: sayi(cv.enKisa), date: typeof cv.date === "string" && GUN_RE.test(cv.date) ? cv.date : "" };
    out.sessions = dizi(h.sessions).filter(function (s) { return s && typeof s.date === "string" && GUN_RE.test(s.date); }).slice(-OTURUM_UST);
    return out;
  }
  /* Bulmaca çözüldü: en az ipuçlu çözüm kalır; her çözüm bir oturum. Dönen: { kayit, ilk } */
  function cozuldu(ham, tur, id, hint, tarih, ek) {
    var k = oku(ham), eski = k[tur] && k[tur][id];
    hint = sayi(hint); ek = obj(ek);
    if (k[tur]) {
      if (!eski) k[tur][id] = { done: true, date: tarih, hint: hint };
      else if (hint < eski.hint) k[tur][id] = { done: true, date: eski.date || tarih, hint: hint };
    }
    var s = { date: tarih, tur: tur, id: id, hint: hint };
    if (ek.time) s.time = ek.time;
    if (ek.secs != null) s.secs = Math.max(0, Math.round(ek.secs));
    k.sessions.push(s);
    if (k.sessions.length > OTURUM_UST) k.sessions = k.sessions.slice(-OTURUM_UST);
    return { kayit: k, ilk: !eski };
  }
  function kupBitti(ham, dogru, toplam, tarih, ek) {
    var k = oku(ham); ek = obj(ek);
    k.kup = { tur: k.kup.tur + 1, dogru: k.kup.dogru + sayi(dogru), toplam: k.kup.toplam + sayi(toplam), date: tarih };
    var s = { date: tarih, tur: "kup", id: "tur", hint: 0, dogru: sayi(dogru), toplam: sayi(toplam) };
    if (ek.time) s.time = ek.time;
    if (ek.secs != null) s.secs = Math.max(0, Math.round(ek.secs));
    k.sessions.push(s);
    if (k.sessions.length > OTURUM_UST) k.sessions = k.sessions.slice(-OTURUM_UST);
    return { kayit: k };
  }
  /* Küp çevir turu bitti: gorev görev çözüldü, enKisa tanesi en az hamleyle. Bir oturum (yakıt). dogru/toplam veli satırı için. */
  function cevirBitti(ham, gorev, enKisa, ipucu, tarih, ek) {
    var k = oku(ham); ek = obj(ek); gorev = sayi(gorev); enKisa = Math.min(sayi(enKisa), gorev);
    k.cevir = { tur: k.cevir.tur + 1, gorev: k.cevir.gorev + gorev, enKisa: k.cevir.enKisa + enKisa, date: tarih };
    var s = { date: tarih, tur: "cevir", id: "tur", hint: sayi(ipucu), dogru: enKisa, toplam: gorev };
    if (ek.time) s.time = ek.time;
    if (ek.secs != null) s.secs = Math.max(0, Math.round(ek.secs));
    k.sessions.push(s);
    if (k.sessions.length > OTURUM_UST) k.sessions = k.sessions.slice(-OTURUM_UST);
    return { kayit: k };
  }
  /* i. bulmaca açık mı: ilk üçü hep açık; önceki ya da kendisi çözülmüşse açık */
  function acik(liste, kayitTur, i) {
    if (i < 3) return true;
    kayitTur = obj(kayitTur);
    return !!(liste[i] && kayitTur[liste[i].id]) || !!(liste[i - 1] && kayitTur[liste[i - 1].id]);
  }
  /* Veli kartı ve ana menü için özet. icerik: { tangram, pentomino, simetri } (JSON'lar; eksik olabilir) */
  function ozet(icerik, ham, bugun) {
    var k = oku(ham); icerik = obj(icerik);
    var listeler = {
      tangram: dizi(obj(icerik.tangram).siluetler), pentomino: dizi(obj(icerik.pentomino).bulmacalar), simetri: dizi(obj(icerik.simetri).seviyeler)
    };
    var out = { sessions: k.sessions.length, bugun: 0, ipucu: 0, kup: k.kup, cevir: k.cevir, sonGun: k.sessions.length ? k.sessions[k.sessions.length - 1].date : "" };
    TURLER.forEach(function (t) {
      var ids = Object.keys(k[t]);
      out[t] = { cozulen: ids.length, toplam: listeler[t].length, ipucsuz: ids.filter(function (id) { return !k[t][id].hint; }).length };
      ids.forEach(function (id) { out.ipucu += k[t][id].hint; });
    });
    out.bugun = k.sessions.filter(function (s) { return s.date === bugun; }).length;
    return out;
  }

  return {
    KEY: KEY, TURLER: TURLER, PARCA: PARCA, TAKIM: TAKIM, ALAN: ALAN, PENTO: PENTO, PENTO_HARF: PENTO_HARF, TAMAM_ESIK: TAMAM_ESIK,
    donder: donder, koseler: koseler, ortala: ortala, merkezde: merkezde, tasi: tasi, cozumYerleri: cozumYerleri, kutu: kutu, icinde: icinde,
    ortme: ortme, tangramTamam: tangramTamam, ayniSekil: ayniSekil, miknatis: miknatis, tangramIpucu: tangramIpucu,
    cizimCeyrekleri: cizimCeyrekleri, cizimAlani: cizimAlani, cozumCeyrekleri: cozumCeyrekleri,
    pentoHucre: pentoHucre, pentoYonleri: pentoYonleri, pentoSigar: pentoSigar, pentoCozumHatasi: pentoCozumHatasi, pentoCozumYeri: pentoCozumYeri,
    boyut: boyut, ayna: ayna, eksenUstu: eksenUstu, verilen: verilen, simetrikMi: simetrikMi, simetriFark: simetriFark, simetriRenkleri: simetriRenkleri,
    altililar: altililar, kupOlur: kupOlur, kupSoru: kupSoru,
    CEVIR_SEMBOL: CEVIR_SEMBOL, CEVIR_AD: CEVIR_AD, CEVIR_HAMLE: CEVIR_HAMLE, CEVIR_HAMLE_AD: CEVIR_HAMLE_AD, CEVIR_PLAN: CEVIR_PLAN,
    cevirSembolSvg: cevirSembolSvg, cevirGorunum: cevirGorunum, cevirTamam: cevirTamam, cevirEnKisa: cevirEnKisa, cevirTur: cevirTur, cevirMetin: cevirMetin,
    oku: oku, cozuldu: cozuldu, kupBitti: kupBitti, cevirBitti: cevirBitti, acik: acik, ozet: ozet
  };
});
