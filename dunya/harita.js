/* Dünya Kâşifi haritası: harita.json yollarından SVG, dokunmatik yakınlaştırma (iki parmak), kaydırma (tek parmak),
   fare tekerleği ve +/− düğmeleri. Dokunuş (kaydırma değilse) onTap'e gider: {id} ülke ya da {lon, lat} deniz.
   window.DunyaHarita.olustur(kap, harita, secenekler) → { svg, sinif(id, cls, acik), temizle(), odakla(kutu), sifirla(), yakin(id, x, y) }
   Keşfet: katman(yollar, carpan) ülkelerin üstüne ayrı bir yol katmanı (Türkiye illeri) ekler; o katmanın bir yoluna
   dokunulunca onTap {katman: anahtar} alır (ör. il plaka kodu). */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var L = window.DunyaLogic;

  function olustur(kap, h, ops) {
    ops = ops || {};
    var W = h.genislik, H = h.yukseklik;
    /* başlangıç görünümü: 84° K ile 62° G arası (Antarktika'nın kıyısı görünür) */
    var ust = L.haritaya(h, 0, 84)[1], alt = L.haritaya(h, 0, -66)[1];
    var tam = { x: 0, y: ust, w: W, h: alt - ust };
    var gor = { x: tam.x, y: tam.y, w: tam.w, h: tam.h };

    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "harita");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Dünya haritası");
    var su = document.createElementNS(NS, "rect");
    su.setAttribute("class", "su"); su.setAttribute("x", -W); su.setAttribute("y", -H); su.setAttribute("width", W * 3); su.setAttribute("height", H * 3);
    svg.appendChild(su);
    var g = document.createElementNS(NS, "g");
    svg.appendChild(g);
    var yollar = {};
    Object.keys(h.yollar).forEach(function (id) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", h.yollar[id]);
      p.setAttribute("fill-rule", "evenodd");
      p.setAttribute("class", "ulke" + (id === "tr" ? " tr" : "") + (id === "diger" ? " diger" : "") + (ops.soruDisi && ops.soruDisi[id] ? " soru-disi" : ""));
      if (id !== "diger") p.setAttribute("data-id", id);
      g.appendChild(p);
      yollar[id] = p;
    });
    var isaret = document.createElementNS(NS, "g");
    isaret.setAttribute("class", "isaretler");
    svg.appendChild(isaret);
    kap.appendChild(svg);

    function uygula() {
      svg.setAttribute("viewBox", gor.x.toFixed(1) + " " + gor.y.toFixed(1) + " " + gor.w.toFixed(1) + " " + gor.h.toFixed(1));
      svg.style.setProperty("--olcek", (tam.w / gor.w).toFixed(3));
    }
    /* görünümün en-boy oranı kutuya uysun (meet ile boşluk kalmasın diye kutuya göre genişlet) */
    function oranla(v) {
      var r = kap.clientWidth && kap.clientHeight ? kap.clientWidth / kap.clientHeight : tam.w / tam.h;
      var cx = v.x + v.w / 2, cy = v.y + v.h / 2;
      if (v.w / v.h > r) v.h = v.w / r; else v.w = v.h * r;
      v.x = cx - v.w / 2; v.y = cy - v.h / 2;
      return v;
    }
    function sinirla() {
      var enKucuk = tam.w / 14;
      if (gor.w < enKucuk) { var k = enKucuk / gor.w; olcekle(k, gor.x + gor.w / 2, gor.y + gor.h / 2, true); }
      var mw = Math.max(gor.w, tam.w * 1.15), mh = Math.max(gor.h, tam.h * 1.25);
      if (gor.w > mw || gor.h > mh) { var f = Math.min(mw / gor.w, mh / gor.h); olcekle(f, gor.x + gor.w / 2, gor.y + gor.h / 2, true); }
      var cx = gor.x + gor.w / 2, cy = gor.y + gor.h / 2;
      cx = Math.max(tam.x, Math.min(tam.x + tam.w, cx)); cy = Math.max(tam.y - tam.h * 0.05, Math.min(tam.y + tam.h * 1.1, cy));
      gor.x = cx - gor.w / 2; gor.y = cy - gor.h / 2;
    }
    function olcekle(k, px, py, ham) {
      gor.x = px - (px - gor.x) * k; gor.y = py - (py - gor.y) * k; gor.w *= k; gor.h *= k;
      if (!ham) sinirla();
    }
    function sifirla() { gor = oranla({ x: tam.x, y: tam.y, w: tam.w, h: tam.h }); uygula(); }
    /* kutu: [minx, miny, maxx, maxy] harita biriminde; pay: kenar boşluğu oranı */
    function odakla(kutu, pay) {
      pay = pay == null ? 0.25 : pay;
      var w = Math.max(kutu[2] - kutu[0], 300), hh = Math.max(kutu[3] - kutu[1], 200);
      gor = oranla({ x: kutu[0] - w * pay, y: kutu[1] - hh * pay, w: w * (1 + 2 * pay), h: hh * (1 + 2 * pay) });
      sinirla(); uygula();
    }

    /* ekran → harita birimi */
    function noktaya(cx, cy) {
      var m = svg.getScreenCTM(); if (!m) return null;
      var p = svg.createSVGPoint(); p.x = cx; p.y = cy;
      var r = p.matrixTransform(m.inverse());
      return [r.x, r.y];
    }
    function pikselBasina() { return gor.w / (svg.clientWidth || kap.clientWidth || 1); }

    /* ---- dokunma: Pointer Events ---- */
    var imler = {}, jest = null;
    function imSayisi() { return Object.keys(imler).length; }
    svg.addEventListener("pointerdown", function (e) {
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      imler[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (imSayisi() === 1) jest = { bx: e.clientX, by: e.clientY, t: Date.now(), oynadi: false, coklu: false };
      else if (jest) jest.coklu = true;
    });
    svg.addEventListener("pointermove", function (e) {
      var o = imler[e.pointerId]; if (!o) return;
      var ids = Object.keys(imler);
      if (ids.length === 1) {
        if (jest && !jest.oynadi && Math.hypot(e.clientX - jest.bx, e.clientY - jest.by) < 9) return;
        if (jest) jest.oynadi = true;
        var s = pikselBasina();
        gor.x -= (e.clientX - o.x) * s; gor.y -= (e.clientY - o.y) * s;
        sinirla(); uygula();
      } else if (ids.length >= 2) {
        var a = imler[ids[0]], b = imler[ids[1]];
        var once = Math.hypot(a.x - b.x, a.y - b.y);
        var mx0 = (a.x + b.x) / 2, my0 = (a.y + b.y) / 2;
        o.x = e.clientX; o.y = e.clientY;
        a = imler[ids[0]]; b = imler[ids[1]];
        var sonra = Math.hypot(a.x - b.x, a.y - b.y);
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var sp = pikselBasina();
        gor.x -= (mx - mx0) * sp; gor.y -= (my - my0) * sp;
        if (once > 0 && sonra > 0) { var p = noktaya(mx, my); if (p) olcekle(once / sonra, p[0], p[1]); }
        sinirla(); uygula();
        if (jest) jest.oynadi = true;
        return;
      }
      o.x = e.clientX; o.y = e.clientY;
    });
    function birak(e) {
      if (!imler[e.pointerId]) return;
      delete imler[e.pointerId];
      if (imSayisi() === 0 && jest) {
        var j = jest; jest = null;
        if (!j.oynadi && !j.coklu && e.type === "pointerup" && Date.now() - j.t < 900) dokundu(e.clientX, e.clientY);
      }
    }
    svg.addEventListener("pointerup", birak);
    svg.addEventListener("pointercancel", birak);
    svg.addEventListener("wheel", function (e) {
      e.preventDefault();
      var p = noktaya(e.clientX, e.clientY); if (!p) return;
      olcekle(e.deltaY > 0 ? 1.18 : 1 / 1.18, p[0], p[1]); uygula();
    }, { passive: false });

    function dokundu(cx, cy) {
      if (!ops.onTap) return;
      var p = noktaya(cx, cy); if (!p) return;
      var el = document.elementFromPoint(cx, cy);
      var id = el && el.getAttribute && el.getAttribute("data-id");
      var kat = el && el.getAttribute && el.getAttribute("data-katman");
      if (kat) { ops.onTap({ katman: kat, x: p[0], y: p[1], cx: cx, cy: cy }); return; }
      if (el && el.classList && el.classList.contains("diger")) { ops.onTap({ kara: true, x: p[0], y: p[1], cx: cx, cy: cy }); return; }
      if (id) { ops.onTap({ id: id, x: p[0], y: p[1], cx: cx, cy: cy }); return; }
      var ll = L.haritadan(h, p[0], p[1]);
      ops.onTap({ lon: ll[0], lat: ll[1], x: p[0], y: p[1], cx: cx, cy: cy });
    }

    /* Hedef küçükse (ör. Lüksemburg) yakınına dokunmak da sayılır: kutuya ekran pikseli cinsinden uzaklık */
    function yakin(id, x, y, px) {
      var k = h.kutular[id]; if (!k) return false;
      var s = pikselBasina(), boy = Math.max(k[2] - k[0], k[3] - k[1]) / s;
      if (boy > 36) return false;
      var dx = Math.max(k[0] - x, 0, x - k[2]), dy = Math.max(k[1] - y, 0, y - k[3]);
      return Math.hypot(dx, dy) / s <= (px || 16);
    }

    function sinif(id, cls, acik) { var p = yollar[id]; if (p) p.classList.toggle(cls, acik !== false); }
    function temizle() {
      Object.keys(yollar).forEach(function (id) { yollar[id].classList.remove("dogru", "yanlis", "hedef", "kita-on", "damgali", "sec"); });
      while (isaret.firstChild) isaret.removeChild(isaret.firstChild);
    }
    /* Haritaya yazı (okyanus adı, "burada" halkası) */
    function etiket(x, y, metin, cls) {
      var t = document.createElementNS(NS, "text");
      t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("class", "etiket " + (cls || ""));
      t.textContent = metin; isaret.appendChild(t);
      return t;
    }
    function halka(x, y, cls) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 1); c.setAttribute("class", "halka " + (cls || ""));
      isaret.appendChild(c);
      return c;
    }
    /* Ülkelerin üstüne ek yol katmanı: yollar {anahtar: d}, koordinatlar harita biriminin carpan katı. Dönen: {g, yollar} */
    function katman(ky, carpan) {
      var kg = document.createElementNS(NS, "g"), kyol = {};
      kg.setAttribute("class", "katman");
      if (carpan && carpan !== 1) kg.setAttribute("transform", "scale(" + (1 / carpan) + ")");
      Object.keys(ky).forEach(function (k) {
        var p = document.createElementNS(NS, "path");
        p.setAttribute("d", ky[k]); p.setAttribute("fill-rule", "evenodd"); p.setAttribute("data-katman", k);
        kg.appendChild(p); kyol[k] = p;
      });
      svg.insertBefore(kg, isaret);
      return { g: kg, yollar: kyol };
    }
    /* Ülkeyi öne al (vurgu çizgisi komşuların altında kalmasın) */
    function oneAl(id) { var p = yollar[id]; if (p) g.appendChild(p); }

    var boyutT = 0;
    window.addEventListener("resize", function () { clearTimeout(boyutT); boyutT = setTimeout(function () { gor = oranla(gor); sinirla(); uygula(); }, 120); });
    sifirla();

    return {
      svg: svg, sinif: sinif, temizle: temizle, odakla: odakla, sifirla: sifirla, yakin: yakin,
      etiket: etiket, halka: halka, oneAl: oneAl, katman: katman, yollar: yollar, isaret: isaret,
      yakinlas: function (k) { olcekle(k, gor.x + gor.w / 2, gor.y + gor.h / 2); uygula(); },
      boyutla: function () { gor = oranla(gor); sinirla(); uygula(); }
    };
  }

  window.DunyaHarita = { olustur: olustur };
})();
