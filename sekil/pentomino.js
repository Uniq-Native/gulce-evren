/* Şekil Atölyesi · Pentomino. Verilen beşli kare parçalarla dikdörtgen kutuyu doldur.
   - Tek SVG: kutu (ızgara) ve parça kutusu (parçalar küçük durur, tutunca gerçek boyuna gelir). Birim: bir kare.
   - Sürükle-bırak: parça en yakın karelere oturur; kutudan taşarsa ya da başka parçanın üstüne gelirse parça kutusuna döner.
   - Dokun: seç; seçili parçaya yeniden dokun: 90° döner. Düğmeler: döndür, ters çevir, topla.
   - Bütün parçalar kutuya girince (alan tam dolar) bulmaca biter. İpucu: yeri yanlış ya da boş bir parçanın örnek çözümdeki yeri. */
(function () {
  "use strict";
  var OY = window.SekilOyunlar = window.SekilOyunlar || {};
  var NS = "http://www.w3.org/2000/svg";
  var RENK = { F: "#FF8A6B", I: "#6FC8FF", L: "#A8E86A", N: "#FFD166", P: "#9B8CFF", T: "#FF9AD5", U: "#5EE6C8", V: "#FFB36B", W: "#D7A8FF", X: "#E8604C", Y: "#7BD389", Z: "#4FA3FF" };
  var TEPSI_OLCEK = 0.55, AZAMI_PX = 78;
  var sonIzgara = {};
  function r3(n) { return Math.round(n * 1000) / 1000; }
  function svgEl(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function kucuk(bul, renkler, renkli) {
    var g = renkli && sonIzgara[bul.id] || null;
    var s = '<svg viewBox="-0.2 -0.2 ' + (bul.w + 0.4) + " " + (bul.h + 0.4) + '">';
    for (var y = 0; y < bul.h; y++) for (var x = 0; x < bul.w; x++) {
      var h = g ? g[y][x] : "";
      s += '<rect x="' + (x + 0.06) + '" y="' + (y + 0.06) + '" width=".88" height=".88" rx=".12" fill="' + (h && RENK[h] ? RENK[h] : "rgba(159,176,255,.35)") + '"/>';
    }
    return s + "</svg>";
  }

  function ac(alan, bul, ctx) {
    var S = ctx.S;
    var kok = el("div", "pn"), sahne = el("div", "tg-sahne"), arac = el("div", "tg-arac");
    var svg = svgEl("svg", { "class": "tg-svg", role: "img", "aria-label": "Pentomino kutusu " + bul.w + " × " + bul.h });
    var tepsiBg = svgEl("rect", { "class": "tg-tepsi", rx: 0.4 });
    var gTahta = svgEl("g", { "class": "pn-tahta" }), gIp = svgEl("g", { "class": "tg-ipucu" }), gPar = svgEl("g", {});
    svg.appendChild(tepsiBg); svg.appendChild(gTahta); svg.appendChild(gIp); svg.appendChild(gPar);
    sahne.appendChild(svg); kok.appendChild(sahne); kok.appendChild(arac); alan.appendChild(kok);

    var P = bul.parcalar.map(function (h, i) {
      var p = { i: i, h: h, r: (i * 3) % 4, f: 0, yer: null, el: svgEl("g", { "class": "pn-parca", "data-i": i }) };
      gPar.appendChild(p.el);
      return p;
    });
    var V = { w: 10, h: 8, bx: 0, by: 0, slot: [] }, secili = null, aktif = null, kilit = false;

    function hucre(p) { return S.pentoHucre(p.h, p.r, p.f); }
    function boyu(c) { var w = 0, h = 0; c.forEach(function (q) { w = Math.max(w, q[0] + 1); h = Math.max(h, q[1] + 1); }); return [w, h]; }
    function sekil(p) {
      p.el.textContent = "";
      hucre(p).forEach(function (q) {
        p.el.appendChild(svgEl("rect", { x: q[0] + 0.04, y: q[1] + 0.04, width: 0.92, height: 0.92, rx: 0.14, fill: RENK[p.h], "data-i": p.i }));
      });
    }
    function konum(p, x, y, s) { p.px = x; p.py = y; p.s = s; p.el.setAttribute("transform", "translate(" + r3(x) + " " + r3(y) + ") scale(" + s + ")"); }
    function tepsiyeKoy(p) {
      p.yer = null;
      var b = boyu(hucre(p)), sl = V.slot[p.i];
      konum(p, sl[0] - b[0] * TEPSI_OLCEK / 2, sl[1] - b[1] * TEPSI_OLCEK / 2, TEPSI_OLCEK);
      p.el.classList.remove("yerde");
    }
    function tahtayaKoy(p, x, y) { p.yer = [x, y]; konum(p, V.bx + x, V.by + y, 1); p.el.classList.add("yerde"); }
    function dolu(haric) {
      var d = {};
      P.forEach(function (p) { if (p !== haric && p.yer) hucre(p).forEach(function (q) { d[(q[0] + p.yer[0]) + "," + (q[1] + p.yer[1])] = p.h; }); });
      return d;
    }

    function yerlesim() {
      var r = sahne.getBoundingClientRect(), cw = Math.max(r.width, 50), ch = Math.max(r.height, 50), m = 0.5, n = P.length;
      var yatay = cw / ch >= 1.15, SL = 3;
      var cols = yatay ? (n <= 4 ? 2 : 3) : Math.min(n, 4), rows = Math.ceil(n / cols);
      var TW = cols * SL, TH = rows * SL;
      var needW = yatay ? TW + bul.w + 3 * m : Math.max(TW, bul.w) + 2 * m;
      var needH = yatay ? Math.max(TH, bul.h) + 2 * m : bul.h + TH + 3 * m;
      var k = Math.min(cw / needW, ch / needH, AZAMI_PX), VW = cw / k, VH = ch / k, tx, ty;
      if (yatay) {
        var genis = TW + m + bul.w, x0 = (VW - genis) / 2;
        tx = x0; ty = (VH - TH) / 2; V.bx = x0 + TW + m; V.by = (VH - bul.h) / 2;
      } else {
        var yuk = bul.h + m + TH, y0 = (VH - yuk) / 2;
        V.bx = (VW - bul.w) / 2; V.by = y0; tx = (VW - TW) / 2; ty = y0 + bul.h + m;
      }
      V.w = VW; V.h = VH; V.t = [tx, ty, TW, TH];
      svg.setAttribute("viewBox", "0 0 " + r3(VW) + " " + r3(VH));
      tepsiBg.setAttribute("x", r3(tx - 0.15)); tepsiBg.setAttribute("y", r3(ty - 0.15));
      tepsiBg.setAttribute("width", r3(TW + 0.3)); tepsiBg.setAttribute("height", r3(TH + 0.3));
      V.slot = P.map(function (p, i) { return [tx + (i % cols) * SL + SL / 2, ty + Math.floor(i / cols) * SL + SL / 2]; });
      gTahta.textContent = "";
      gTahta.appendChild(svgEl("rect", { x: V.bx - 0.12, y: V.by - 0.12, width: bul.w + 0.24, height: bul.h + 0.24, rx: 0.25, "class": "pn-cerceve" }));
      for (var y = 0; y < bul.h; y++) for (var x = 0; x < bul.w; x++)
        gTahta.appendChild(svgEl("rect", { x: V.bx + x + 0.04, y: V.by + y + 0.04, width: 0.92, height: 0.92, rx: 0.12, "class": "pn-hucre" }));
      P.forEach(function (p) { if (p.yer) tahtayaKoy(p, p.yer[0], p.yer[1]); else tepsiyeKoy(p); });
      ipucuCiz();
    }

    function sec(p) {
      if (secili) secili.el.classList.remove("secili");
      secili = p;
      if (p) { p.el.classList.add("secili"); gPar.appendChild(p.el); }
      dD.disabled = dC.disabled = !p;
    }
    function dondur(p, cev) {
      if (cev) p.f = p.f ? 0 : 1; else p.r = (p.r + 1) % 4;
      sekil(p);
      if (p.yer) {
        var c = hucre(p), d = dolu(p), x = p.yer[0], y = p.yer[1], bulundu = null;
        /* aynı yerde sığmazsa yakın bir kaydırma dene */
        [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1], [-2, 0], [0, -2]].some(function (o) {
          if (S.pentoSigar(bul, c, x + o[0], y + o[1], d)) { bulundu = [x + o[0], y + o[1]]; return true; }
          return false;
        });
        if (bulundu) tahtayaKoy(p, bulundu[0], bulundu[1]);
        else { tepsiyeKoy(p); ctx.mesaj("Döndürünce sığmadı, parça kutuya döndü."); }
      } else tepsiyeKoy(p);
      kontrol();
    }
    function kontrol() {
      if (P.every(function (p) { return p.yer; })) {
        var g = [];
        for (var y = 0; y < bul.h; y++) g.push(new Array(bul.w + 1).join("."));
        var d = dolu(null);
        g = g.map(function (row, y) { return row.split("").map(function (c, x) { return d[x + "," + y] || "."; }).join(""); });
        if (g.join("").indexOf(".") >= 0) return;
        sonIzgara[bul.id] = g;
        kilit = true; sec(null); gIp.textContent = ""; ipucuHarf = null;
        kok.classList.add("tamam");
        ctx.mesaj("Kutu doldu!", "iyi");
        ctx.bitti();
      }
    }

    /* ---------- dokunma ---------- */
    function kokNokta(e) { var r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * V.w / r.width, (e.clientY - r.top) * V.h / r.height]; }
    svg.addEventListener("pointerdown", function (e) {
      if (kilit || aktif) return;
      var i = e.target && e.target.getAttribute && e.target.getAttribute("data-i");
      if (i == null) { sec(null); return; }
      e.preventDefault();
      var p = P[+i], q = kokNokta(e);
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      /* parmağın altındaki noktanın parça içindeki yeri (gerçek boyda) */
      var lx = (q[0] - p.px) / p.s, ly = (q[1] - p.py) / p.s;
      aktif = { p: p, id: e.pointerId, bas: q, lx: lx, ly: ly, t0: Date.now(), moved: false, yer0: p.yer };
      gPar.appendChild(p.el);
    });
    svg.addEventListener("pointermove", function (e) {
      if (!aktif || e.pointerId !== aktif.id) return;
      var q = kokNokta(e), p = aktif.p;
      if (!aktif.moved && Math.hypot(q[0] - aktif.bas[0], q[1] - aktif.bas[1]) < 0.15) return;
      if (!aktif.moved) { aktif.moved = true; p.yer = null; p.el.classList.add("tutuluyor"); p.el.classList.remove("yerde"); }
      konum(p, q[0] - aktif.lx, q[1] - aktif.ly, 1);
    });
    function birakti(e) {
      if (!aktif || e.pointerId !== aktif.id) return;
      var a = aktif, p = a.p; aktif = null;
      p.el.classList.remove("tutuluyor");
      if (!a.moved && Date.now() - a.t0 < 450) { if (secili === p) dondur(p, false); else sec(p); return; }
      sec(p);
      var x = Math.round(p.px - V.bx), y = Math.round(p.py - V.by);
      if (S.pentoSigar(bul, hucre(p), x, y, dolu(p))) { tahtayaKoy(p, x, y); ctx.tik(); ctx.mesaj(""); kontrol(); }
      else {
        var b = boyu(hucre(p)), icinde = p.px + b[0] > V.bx && p.px < V.bx + bul.w && p.py + b[1] > V.by && p.py < V.by + bul.h;
        tepsiyeKoy(p);
        if (icinde) ctx.mesaj("Oraya sığmadı. Döndürmeyi ya da başka yeri dene.");
      }
    }
    svg.addEventListener("pointerup", birakti);
    svg.addEventListener("pointercancel", birakti);

    function dugme(yazi, ipucu, fn) {
      var d = el("button", "key tg-d"); d.type = "button"; d.innerHTML = yazi; d.setAttribute("aria-label", ipucu); d.title = ipucu;
      d.addEventListener("click", function () { if (!kilit) fn(); });
      arac.appendChild(d); return d;
    }
    var dD = dugme('<span aria-hidden="true">↻</span><small>Döndür</small>', "Seçili parçayı döndür (90°)", function () { if (secili) dondur(secili, false); });
    var dC = dugme('<span aria-hidden="true">⇋</span><small>Ters çevir</small>', "Seçili parçayı ters çevir", function () { if (secili) dondur(secili, true); });
    dugme('<span aria-hidden="true">⤺</span><small>Topla</small>', "Bütün parçaları kutuya topla", function () {
      sec(null); P.forEach(tepsiyeKoy); ctx.mesaj("");
    });
    dD.disabled = dC.disabled = true;

    var ipucuHarf = null;
    function ipucuCiz() {
      gIp.textContent = "";
      if (!ipucuHarf) return;
      S.pentoCozumYeri(bul, ipucuHarf).forEach(function (q) {
        gIp.appendChild(svgEl("rect", { x: V.bx + q[0] + 0.1, y: V.by + q[1] + 0.1, width: 0.8, height: 0.8, rx: 0.14, "class": "pn-ip", stroke: RENK[ipucuHarf] }));
      });
    }
    function ipucu() {
      var hedef = null;
      P.some(function (p) {
        var coz = S.pentoCozumYeri(bul, p.h).map(function (q) { return q.join(); }).sort().join(";");
        var simdi = p.yer ? hucre(p).map(function (q) { return (q[0] + p.yer[0]) + "," + (q[1] + p.yer[1]); }).sort().join(";") : "";
        if (coz !== simdi) { hedef = p.h; return true; }
        return false;
      });
      if (!hedef) return;
      ipucuHarf = hedef; ipucuCiz();
      ctx.ipucuOldu();
      ctx.mesaj("Renkli kesik çizgili karelere bir parça gelir: aynı renkli parçayı bul.");
    }

    P.forEach(sekil);
    var ro = window.ResizeObserver ? new ResizeObserver(function () { yerlesim(); }) : null;
    if (ro) ro.observe(sahne); else addEventListener("resize", yerlesim);
    yerlesim();
    ctx.mesaj("Parçaları kutuya sürükle. Kutu tam dolsun!");

    return {
      ipucu: ipucu,
      kapat: function () { if (ro) ro.disconnect(); else removeEventListener("resize", yerlesim); },
      coz: function (n) {
        P.slice(0, n == null ? P.length : n).forEach(function (p) {
          var yer = S.pentoCozumYeri(bul, p.h), mx = Math.min.apply(null, yer.map(function (q) { return q[0]; })), my = Math.min.apply(null, yer.map(function (q) { return q[1]; }));
          var k = JSON.stringify(yer.map(function (q) { return [q[0] - mx, q[1] - my]; }).sort(function (a, c) { return a[1] - c[1] || a[0] - c[0]; }));
          for (var f = 0; f < 2; f++) for (var r = 0; r < 4; r++) if (JSON.stringify(S.pentoHucre(p.h, r, f)) === k) { p.r = r; p.f = f; }
          sekil(p); tahtayaKoy(p, mx, my);
        });
        kontrol();
      }
    };
  }

  OY.pentomino = { ac: ac, kucuk: kucuk };
})();
