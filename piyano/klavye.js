/* Ekran klavyesi: çoklu dokunma, parmak kaydırınca tuştan tuşa geçiş (glissando), isteğe bağlı nota adları.
   window.PiyanoKlavye.olustur(kap, { bas, son, isim, harf, sesli, onBas(midi), onBirak(midi) })
   Dönüş: { aralik(bas, son), ayarla({isim, harf}), isaretle(midi, sinif, ms?), temizle(sinif?), tusKonum(midi), bas(midi), birak(midi) }
   Siyah tuşlar beyazların üstüne mutlak konumla yerleşir; konumlar yüzde, böylece ekran dönünce yeniden hesap gerekmez. */
(function (global) {
  "use strict";
  var L = global.PiyanoLogic, S = global.PiyanoSes;
  /* Siyah tuşun, solundaki beyaz tuşa göre kayması (beyaz genişliği cinsinden): gerçek piyanodaki gibi hafif kaydırılmış */
  var SIYAH_KAYMA = { 1: 0.62, 3: 0.78, 6: 0.6, 8: 0.7, 10: 0.8 };

  function olustur(kap, opts) {
    opts = opts || {};
    var bas = opts.bas, son = opts.son, tuslar = {}, basili = {}, sesler = {}, parmaklar = {};
    var kok = document.createElement("div");
    kok.className = "klavye";
    kok.setAttribute("role", "group");
    kok.setAttribute("aria-label", "Piyano klavyesi");
    kap.appendChild(kok);

    function etiket(m) {
      var b = L.bilgi(m), s = document.createElement("span");
      s.className = "ad";
      var t = document.createElement("b");
      t.textContent = b.ad + (b.harfIndex === 0 && !b.diyez ? b.oktav : "");
      s.appendChild(t);
      var h = document.createElement("i");
      h.textContent = b.harf;
      s.appendChild(h);
      return s;
    }
    function ciz() {
      kok.textContent = ""; tuslar = {};
      var beyazlar = [], m;
      for (m = bas; m <= son; m++) if (!L.siyahMi(m)) beyazlar.push(m);
      var w = 100 / beyazlar.length;
      kok.style.setProperty("--beyaz", w + "%");
      beyazlar.forEach(function (bm, i) {
        var t = document.createElement("div");
        t.className = "tus beyaz" + (bm % 12 === 0 ? " do" : "");
        t.dataset.m = bm;
        t.style.left = (i * w) + "%"; t.style.width = w + "%";
        t.appendChild(etiket(bm));
        kok.appendChild(t); tuslar[bm] = t;
      });
      for (m = bas; m <= son; m++) {
        if (!L.siyahMi(m)) continue;
        var sol = beyazlar.indexOf(m - 1);
        if (sol < 0) continue;
        var s = document.createElement("div");
        s.className = "tus siyah";
        s.dataset.m = m;
        s.style.left = ((sol + SIYAH_KAYMA[m % 12]) * w) + "%"; s.style.width = (w * 0.6) + "%";
        s.appendChild(etiket(m));
        kok.appendChild(s); tuslar[m] = s;
      }
      ayarla({});
    }
    function ayarla(o) {
      if (o.isim != null) opts.isim = o.isim;
      if (o.harf != null) opts.harf = o.harf;
      kok.classList.toggle("isimli", !!opts.isim);
      kok.classList.toggle("harfli", !!opts.harf);
    }

    function basTus(m, sessiz) {
      if (m == null || !tuslar[m]) return;
      basili[m] = (basili[m] || 0) + 1;
      tuslar[m].classList.add("basili");
      if (basili[m] === 1) {
        if (opts.sesli !== false && !sessiz && S) sesler[m] = S.cal(m, { guc: 0.8 });
        if (opts.onBas) opts.onBas(m);
      }
    }
    function birakTus(m) {
      if (m == null || !basili[m]) return;
      basili[m]--;
      if (basili[m] > 0) return;
      delete basili[m];
      if (tuslar[m]) tuslar[m].classList.remove("basili");
      if (sesler[m] != null && S) { S.birak(sesler[m]); delete sesler[m]; }
      if (opts.onBirak) opts.onBirak(m);
    }
    function tusAt(x, y) {
      var e = document.elementFromPoint(x, y);
      while (e && e !== kok && !(e.dataset && e.dataset.m)) e = e.parentNode;
      return e && e !== kok && e.dataset ? +e.dataset.m : null;
    }
    kok.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (S) S.baglam();
      var m = tusAt(e.clientX, e.clientY);
      parmaklar[e.pointerId] = m;
      basTus(m);
    });
    kok.addEventListener("pointermove", function (e) {
      if (!(e.pointerId in parmaklar)) return;
      var m = tusAt(e.clientX, e.clientY);
      if (m !== parmaklar[e.pointerId]) { birakTus(parmaklar[e.pointerId]); parmaklar[e.pointerId] = m; basTus(m); }
    });
    function bitir(e) {
      if (!(e.pointerId in parmaklar)) return;
      birakTus(parmaklar[e.pointerId]);
      delete parmaklar[e.pointerId];
    }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { kok.addEventListener(ev, bitir); });
    kok.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    var zamanlar = {};
    function isaretle(m, sinif, ms) {
      var t = tuslar[m];
      if (!t) return;
      t.classList.add(sinif);
      var k = m + sinif;
      clearTimeout(zamanlar[k]);
      if (ms) zamanlar[k] = setTimeout(function () { t.classList.remove(sinif); }, ms);
    }
    function temizle(sinif) {
      Object.keys(tuslar).forEach(function (m) {
        if (sinif) tuslar[m].classList.remove(sinif);
        else tuslar[m].classList.remove("hedef", "dogru", "yanlis", "calan", "ipucu");
      });
    }
    /* Tuşun kap içindeki yatay konumu (yüzde): düşen notaların şeritleri için */
    function tusKonum(m) {
      var t = tuslar[m];
      if (!t) return null;
      return { sol: parseFloat(t.style.left), gen: parseFloat(t.style.width), siyah: L.siyahMi(m) };
    }

    ciz();
    return {
      el: kok,
      aralik: function (b, s) { if (b === bas && s === son) return; bas = b; son = s; ciz(); },
      get bas() { return bas; }, get son() { return son; },
      ayarla: ayarla, isaretle: isaretle, temizle: temizle, tusKonum: tusKonum,
      bas_: basTus, birak: birakTus,
      gosterCal: function (m, ms) { isaretle(m, "calan", ms || 400); },
      sesli: function (v) { opts.sesli = v; }
    };
  }

  global.PiyanoKlavye = { olustur: olustur };
})(window);
