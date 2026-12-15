/* Şekil Atölyesi · Küp çevir. Ekranda CSS 3B küp; parmakla kaydırınca (ya da ok düğmeleriyle) çeyrek tur döner.
   Sağa/sola kaydırma küpü topaç gibi dikey eksende, yukarı/aşağı kaydırma takla attırır (resimde ön yüz solda, sağ yüz sağda).
   Tur 5 görev: "yıldızı üste getir", "şu üstte, şu solda olsun", "küpü yandaki gibi çevir"; görevler GulceSekil.cevirTur ile
   her turda yeniden kurulur, en az hamle sayısı ve ipucu GulceSekil.cevirEnKisa ile bulunur. Tur bitince bir oturum kaydedilir. */
(function () {
  "use strict";
  var OY = window.SekilOyunlar = window.SekilOyunlar || {};
  var K3 = window.Kup3B;
  var KCSS = { U: "rotateX(90deg)", D: "rotateX(-90deg)", F: "", B: "rotateY(180deg)", R: "rotateY(90deg)", L: "rotateY(-90deg)" };
  var OK = { yukari: "▲", sol: "◀", sag: "▶", asagi: "▼" };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* dünya dönmesi (y yukarı) → CSS matrix3d (y aşağı, sütun sıralı) */
  function cssMatris(R) {
    var S = [1, -1, 1], m = [];
    for (var c = 0; c < 3; c++) { for (var r = 0; r < 3; r++) m.push(R[r * 3 + c] * S[r] * S[c]); m.push(0); }
    return "matrix3d(" + m.concat([0, 0, 0, 1]).join(",") + ")";
  }
  /* Hedef resmi: izometrik küp; bilinmeyen yüzler düz gri */
  function hedefSvg(S, gorev) {
    var R = null;
    if (gorev.tip === "gorunum") {
      R = K3.DONMELER.filter(function (M) { return S.cevirTamam(gorev, M); })[0];
    }
    var v = R ? K3.gorunum(R) : null, yuz = {};
    K3.GORUNEN.forEach(function (P) {
      var ad = gorev.hedef[P];
      yuz[P] = ad ? { renk: S.CEVIR_SEMBOL[ad].renk, sembol: ad, k: v ? v[P].k : 0 } : { renk: "#3A4470" };
    });
    return '<svg viewBox="0 0 120 120" role="img" aria-label="Hedef görünüm">' +
      K3.izoKup(60, 60, 50, yuz, function (ad) { return '<g fill="#0A0F24">' + S.CEVIR_SEMBOL[ad].ciz + "</g>"; }) + "</svg>";
  }

  function ac(alan, sev, ctx) {
    var S = ctx.S, gorevler = S.cevirTur(Math.random), no = 0, R = null, hamle = 0, enKisa = 0, ipucu = 0, bitti = false, zaman = null;
    var kok = el("div", "cv"), sahne = el("div", "cv-sahne"), kamera = el("div", "cv-kamera"), kup = el("div", "cv-kup");
    sahne.setAttribute("aria-label", "Küp. Çevirmek için parmağınla kaydır ya da ok düğmelerine dokun.");
    K3.YUZLER.forEach(function (y) {
      var f = el("div", "cv-yuz"); f.style.transform = (KCSS[y] ? KCSS[y] + " " : "") + "translateZ(calc(var(--a) / 2))";
      kup.appendChild(f);
      f.dataset.yuz = y;
    });
    kamera.appendChild(kup); sahne.appendChild(kamera);
    sahne.appendChild(el("div", "cv-el muted", "Küpü parmağınla kaydır"));
    var yan = el("div", "cv-yan panel"), ust = el("div", "cv-ust"), gorevNo = el("span", "chip"), say = el("span", "cv-say");
    ust.appendChild(gorevNo); ust.appendChild(say);
    var metin = el("div", "cv-metin"), hedef = el("div", "cv-hedef"), oklar = el("div", "cv-oklar"), basa = el("button", "key small cv-basa", "↺ Baştan");
    basa.type = "button";
    var dugme = {};
    ["yukari", "sol", "sag", "asagi"].forEach(function (h) {
      var b = el("button", "key cv-ok cv-" + h, OK[h]); b.type = "button";
      b.setAttribute("aria-label", "Küpü " + S.CEVIR_HAMLE_AD[h] + " çevir");
      b.addEventListener("click", function () { oyna(h); });
      dugme[h] = b; oklar.appendChild(b);
    });
    yan.appendChild(ust); yan.appendChild(metin); yan.appendChild(hedef); yan.appendChild(oklar); yan.appendChild(basa);
    kok.appendChild(sahne); kok.appendChild(yan); alan.appendChild(kok);

    function ciz() { kup.style.transform = cssMatris(R); }
    function sayYaz() {
      var g = gorevler[no];
      say.textContent = "Hamle " + hamle + " · en az " + g.enAz;
    }
    function goster() {
      var g = gorevler[no];
      var et = g.etiket;
      kup.querySelectorAll(".cv-yuz").forEach(function (f) {
        var ad = et[f.dataset.yuz];
        f.style.background = S.CEVIR_SEMBOL[ad].renk;
        f.innerHTML = S.cevirSembolSvg(ad, false);
        f.setAttribute("aria-label", S.CEVIR_SEMBOL[ad].ad);
      });
      R = g.R0; hamle = 0; bitti = false;
      kup.classList.add("aninda"); ciz(); void kup.offsetWidth; kup.classList.remove("aninda");
      gorevNo.textContent = "Görev " + (no + 1) + "/" + gorevler.length;
      metin.textContent = S.cevirMetin(g);
      hedef.innerHTML = hedefSvg(S, g);
      sayYaz();
      ctx.mesaj(no === 0 ? "Sağa-sola kaydırınca küp topaç gibi döner, yukarı-aşağı kaydırınca takla atar." : "");
    }
    function oyna(h) {
      if (bitti) return;
      R = K3.carp(S.CEVIR_HAMLE[h], R); hamle++;
      ciz(); sayYaz();
      var g = gorevler[no];
      if (S.cevirTamam(g, R)) {
        bitti = true; ctx.tik();
        var en = hamle <= g.enAz; if (en) enKisa++;
        ctx.mesaj(en ? "Harika! En kısa yoldan, " + hamle + " hamlede ★" : "Oldu! " + hamle + " hamle. En kısası " + g.enAz + " hamle.", "iyi");
        zaman = setTimeout(function () {
          zaman = null; no++;
          if (no < gorevler.length) goster();
          else ctx.bitti({ gorev: gorevler.length, enKisa: enKisa, ipucu: ipucu });
        }, 1300);
      }
    }
    /* kaydırma */
    var bas = null;
    sahne.addEventListener("pointerdown", function (e) { bas = { x: e.clientX, y: e.clientY }; try { sahne.setPointerCapture(e.pointerId); } catch (x) {} });
    sahne.addEventListener("pointerup", function (e) {
      if (!bas) return;
      var dx = e.clientX - bas.x, dy = e.clientY - bas.y; bas = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
      oyna(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "sag" : "sol") : (dy < 0 ? "yukari" : "asagi"));
    });
    sahne.addEventListener("pointercancel", function () { bas = null; });
    function tus(e) {
      var h = { ArrowUp: "yukari", ArrowDown: "asagi", ArrowLeft: "sol", ArrowRight: "sag" }[e.key];
      if (h) { e.preventDefault(); oyna(h); }
    }
    document.addEventListener("keydown", tus);
    basa.addEventListener("click", function () {
      if (bitti) return;
      R = gorevler[no].R0; hamle = 0; ciz(); sayYaz(); ctx.mesaj("");
    });
    goster();
    return {
      ipucu: function () {
        if (bitti) return;
        var e = S.cevirEnKisa(gorevler[no], R);
        if (!e || !e.n) return;
        ipucu++; ctx.ipucuOldu();
        var b = dugme[e.yol[0]];
        b.classList.remove("cv-ip"); void b.offsetWidth; b.classList.add("cv-ip");
        ctx.mesaj("İpucu: küpü " + S.CEVIR_HAMLE_AD[e.yol[0]] + " çevir. Buradan en az " + e.n + " hamle.");
      },
      kapat: function () { if (zaman) clearTimeout(zaman); document.removeEventListener("keydown", tus); },
      yeniden: function () {}
    };
  }

  OY.cevir = { ac: ac, kucuk: function () { return ""; }, cssMatris: cssMatris };
})();
