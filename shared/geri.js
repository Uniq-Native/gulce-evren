/* Ortak üst "geri" düğmesi: bölümün iç ekranlarında "Ana sayfa" düğmesinin hemen solunda "‹ <bir önceki ekran>" yazar.
   Bölüm her ekran değişiminde GulceGeri.ayarla(ad, islev, derinlik) çağırır:
     ad       bir önceki ekranın kısa adı (ör. "Tangram listesi"); null ya da boşsa düğme gizlenir (bölümün ilk ekranı)
     islev    geri basılınca çalışır ve bir önceki ekranı açar (o da yine ayarla çağırır)
     derinlik ekranın bölüm içindeki katı: ilk ekran 0, menüden açılan 1, onun içi 2 (varsayılan: ad varsa 1)
   Tarayıcı ve Android geri tuşu aynı yere gider: her kat için bir geçmiş kaydı (history.pushState) tutulur, geri tuşu
   (popstate) ya da düğme bir kaydı düşürür ve islev çalışır. Bölüm ilk ekrandayken kayıt kalmaz, Android geri tuşu
   eskisi gibi ana sayfaya ya da uygulamadan çıkışa gider. islev ekranı değiştirmezse (ör. onay sorusuna "hayır")
   kayıt geri konur. Düğmenin görünüşü burada (shared/ui.css yüklemeyen sayfalar da kullanır). */
(function (global) {
  "use strict";
  var ad = null, islev = null, hedef = 0, kat = 0, bekle = false, btn = null, yazi = null;

  function stilEkle() {
    if (document.getElementById("geriStil")) return;
    var st = document.createElement("style");
    st.id = "geriStil";
    st.textContent =
      ".ust-geri { flex: 0 1 auto; min-width: 0; max-width: 34vw; display: inline-flex; align-items: center; gap: 6px; height: 48px; min-height: 44px;" +
      " padding: 0 16px 0 12px; border: 2px solid #4A5690; border-radius: 999px; background: #27305C; color: #EEF1FF; font: inherit;" +
      " font-family: \"Avenir Next\", \"Avenir\", \"Segoe UI\", Roboto, sans-serif; font-weight: 800; font-size: 17px; line-height: 1; cursor: pointer;" +
      " white-space: nowrap; box-shadow: inset 0 1px 0 #343F73, 0 4px 0 #070B1C; -webkit-tap-highlight-color: transparent; }" +
      ".ust-geri[hidden] { display: none !important; }" +
      ".ust-geri b { font-size: 26px; line-height: 0; margin-top: -3px; color: #FFD166; flex: none; }" +
      ".ust-geri span { overflow: hidden; text-overflow: ellipsis; min-width: 0; }" +
      ".ust-geri:active { transform: translateY(3px); box-shadow: inset 0 1px 0 #343F73, 0 1px 0 #070B1C; }" +
      ".ust-geri:focus-visible { outline: 3px solid #FFD166; outline-offset: 2px; }" +
      "@media (max-width: 600px) { .ust-geri { max-width: 52vw; padding: 0 12px 0 10px; font-size: 15px; }" +
      " body.geri-acik .home > span { display: none; } body.geri-acik .home { padding: 0 12px; } }" +
      "@media (orientation: landscape) and (max-height: 500px) { body:has(.screen.fit.on) .ust-geri { height: 38px; min-height: 38px; } }";
    (document.head || document.documentElement).appendChild(st);
  }

  /* Düğmeyi "Ana sayfa"nın (#homeLink) soluna koyar. Ana sayfa düğmesi olmayan sayfada (veli) seçici verilir. */
  function kur(once) {
    if (btn) return btn;
    var ev = once ? document.querySelector(once) : document.getElementById("homeLink");
    if (!ev || !ev.parentNode) return null;
    stilEkle();
    btn = document.createElement("button");
    btn.type = "button"; btn.id = "ustGeri"; btn.className = "ust-geri"; btn.hidden = true;
    var ok = document.createElement("b"); ok.setAttribute("aria-hidden", "true"); ok.textContent = "‹";
    yazi = document.createElement("span");
    btn.appendChild(ok); btn.appendChild(yazi);
    ev.parentNode.insertBefore(btn, ev);
    btn.addEventListener("click", bas);
    return btn;
  }

  function kisalt(s) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    return s.length > 20 ? s.slice(0, 18).replace(/\s+$/, "") + "…" : s;
  }

  function durumKat() { var s = history.state; return s && typeof s.geriKat === "number" ? s.geriKat : 0; }

  /* Geçmiş kayıtlarını istenen kata getirir: içeri girerken kayıt ekler, dışarı çıkınca fazlasını düşürür. */
  function esitle() {
    if (bekle) return;
    if (hedef > kat) { while (kat < hedef) { kat++; history.pushState({ geriKat: kat }, ""); } }
    else if (hedef < kat) { bekle = true; history.go(hedef - kat); }
  }

  function ayarla(yeniAd, yeniIslev, derinlik) {
    if (!btn) kur();
    ad = yeniAd ? kisalt(yeniAd) : null;
    islev = ad ? (yeniIslev || null) : null;
    hedef = ad ? Math.max(1, derinlik | 0 || 1) : 0;
    if (btn) {
      btn.hidden = !ad;
      yazi.textContent = ad || "";
      btn.setAttribute("aria-label", ad ? "Geri: " + ad : "Geri");
    }
    if (document.body) document.body.classList.toggle("geri-acik", !!ad);
    esitle();
  }

  function calistir() {
    var f = islev;
    if (f) { try { f(); } catch (e) { setTimeout(function () { throw e; }); } }
    esitle();
  }

  function bas() {
    if (bekle || !ad) return;
    if (kat > 0) history.back();   // popstate → calistir (Android geri tuşuyla aynı yol)
    else calistir();
  }

  addEventListener("popstate", function () {
    var d = durumKat();
    if (bekle) { bekle = false; kat = d; esitle(); return; }
    if (d < kat) { kat = d; calistir(); }
    else if (d > kat) { kat = d; esitle(); }   // ileri tuşu: ekran yok, geri düşür
  });

  /* Sayfa, bölümden çıkıp geri gelince eski bir iç kayıtla yeniden açıldıysa ilk ekranla başlar: kaydı sıfırla. */
  if (durumKat() > 0) { try { history.replaceState(null, ""); } catch (e) {} }

  global.GulceGeri = {
    kur: kur, ayarla: ayarla,
    gizle: function () { ayarla(null); },
    bas: bas,
    acik: function () { return !!ad; },
    kat: function () { return kat; }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { kur(); });
  else kur();
})(window);
