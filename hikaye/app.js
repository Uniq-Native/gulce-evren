/* Hikâye atölyesi: Gülce Captain Nova ile SESLİ ve Türkçe konuşarak istediği uzunlukta (en az 4 sayfa) kendi hikâyesini kurar; resimleri kendisi
   çizer ya da Pratham Books resim bankasından seçer; biten kitap rafa girer, sayfa sayfa okunur ("Sesli oku": cihazın sesi).
   - Saf mantık logic.js (GulceHikaye), çizimler depo.js (IndexedDB, yalnız cihazda), tuval cizim.js.
   - Nova: oturum motoru konusma/oturum.js (aynı günlük Nova süresi, /token ve /sayac). Talimat konusma/talimat.js
     hikayeTalimati (dil kitapta: "tr"; ileride "en"), araçlar hikayeAraclari: sayfa_yaz (sayfa metni ekrana), baslik_yaz,
     hikaye_bitti (Nova'nın sözü bitince oturum kapanır, resim zamanı). Araç yanıtı SILENT; süzgeç logic.js aracIsle.
     "Yeni hikâye" dokunuşunda Nova kendiliğinden gelir (ses ve mikrofon bu kullanıcı hareketinde açılır); yarım kitapta
     "Nova'yı çağır" düğmesi. Gülce bir sayfayı elle değiştirirse Nova'ya sessiz bağlam notu gider.
   - Nova gelemezse (girişsiz, süre dolmuş, izin yok, internet yok) atölye yine çalışır: yazıyı klavyeyle yazar, resmi
     seçer ya da çizer; kısa not nedenini söyler. Analiz gönderilmez (hikâye dökümü Worker'a gitmez).
   - Kayıt Gulce.store "gulce.hikaye" (logic.js başındaki biçim).
   - "✨ Resimleri Nova çizsin": resimsiz (ya da yazısı değişmiş AI resimli) sayfaları sırayla yapay zekâya çizdirir
     (konusma-worker POST /resim; istemci yalnız kitabın metnini, sayfa numarasını ve aynı kitabın önceki AI resimlerini
     referans olarak gönderir, prompt Worker'da kurulur). Gelen resim en çok 768x576'ya küçültülüp WebP olarak (en çok
     GulceBulut.RESIM_BELGE_UST karakter) IndexedDB'ye ve buluttaki resim belgesine yazılır; 1. sayfa kapak kopyası olur.
     Tek sayfada "Nova çizsin / Yeniden çiz", elle çizim ve resim bankası aynen durur.
   - "✏️ Resmi değiştir" (atölye ve okuyucu, yalnız AI resimlerinde): Gülce "şurasını değiştir" der ya da yazar; Worker /resim
     duzelt kipi isteği önce metin modelinde süzer, sonra resmi düzeltir. Tek adım "Eskisine dön" (eski resim cihazda kalır).
   - Düzenleme: taslak ve biten kitap aynı atölyede düzenlenir (rafta "✎ Düzenle"): başlık, sayfa yazısı, sayfa ekleme/silme,
     öne/arkaya alma, kitabı silme (uygulama içi onay penceresi; çizimler cihazdan ve buluttan da silinir, silinme işareti
     başka cihazda geri gelmesini önler).
   - Bulut resimleri (yalnız Gülce profili, parametresiz açılış): her çizim/AI resmi ayrı belge (bulut.js hikayeResim).
     Açılışta denkleştirme: buluta çıkmamış resimler yüklenir, silinmiş kitapların ve artık kullanılmayan resimlerin belgeleri
     silinir; bu cihazda olmayan resim buluttan indirilir. Veli ekranı biten kitapları bu belgelerden okur. */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, T = window.GulceTalimat, C = window.GulceCanli, H = window.GulceHikaye;
  var Depo = window.GulceHikayeDepo, Cz = window.GulceCizim;
  var WORKER = (window.GulceKapsul && window.GulceKapsul.WORKER) || "https://gulce-konusma.erkayaemre.workers.dev";
  /* Bulut resim belgeleri yalnız Gülce'nin kendi kaydında (?ad= ile açılan başka çocuk ve veli cihazı yazmaz) */
  var BULUT_RESIM = !!(B && B.hikayeResim && B.enabled && G.KID === G.DEFAULT_KID && G.NS === "");
  var RESIM_UST = (B && B.RESIM_BELGE_UST) || 150 * 1024;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------------- kayıt ---------------- */
  var data = H.oku(G.store.get(H.KEY, null));
  function save() { H.bulutSigdir(data); G.store.set(H.KEY, data); }
  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");

  var banka = { resimler: [], etiketler: [] }, bankaBy = {};
  var kitap = null, no = 1, duzenle = false;

  /* Üst geri düğmesi (shared/geri.js): atölye ve okuyucudan "‹ Kitap rafı"; Android geri tuşu da aynı.
     rafaDon Nova'yı kapatır, açık metni kaydeder, resim seçici ve çizim katmanını kapatır. */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function show(id) {
    ["raf", "atolye", "okuyucu"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
    Geri.ayarla(id === "raf" ? null : "Kitap rafı", rafaDon, 1);
  }
  function resimYolu(id, kucuk) { return "resim/" + (kucuk ? "k/" : "") + id + ".webp"; }

  /* Çizimleri bellekte de tutar (aynı çizimi her çizişte IndexedDB'den okumasın) */
  var cizimOnbellek = {};
  function cizimAl(anahtar) {
    if (cizimOnbellek[anahtar]) return Promise.resolve(cizimOnbellek[anahtar]);
    return Depo.al(anahtar).then(function (v) {
      if (v) { cizimOnbellek[anahtar] = v; return v; }
      /* bu cihazda yok: buluttaki resim belgesinden (başka cihazda çizilmiş ya da Nova'nın çizdiği) */
      if (!BULUT_RESIM || !B.session()) return null;
      return B.hikayeResim.al(anahtar).then(function (u) {
        if (u) { cizimOnbellek[anahtar] = u; Depo.koy(anahtar, u); }
        return u;
      });
    });
  }
  /* Resmi buluta koyar (sığmazsa küçültür) / buluttan siler. Hata sessiz: açılıştaki denkleştirme yeniden dener. */
  function bulutaKoy(anahtar, veri) {
    if (!BULUT_RESIM) return;
    (veri.length <= RESIM_UST ? Promise.resolve(veri) : kucult(veri, 768, 576, RESIM_UST)).then(function (v) { if (v) B.hikayeResim.yukle(anahtar, v); });
  }
  function buluttanSil(anahtar) { if (BULUT_RESIM && anahtar) B.hikayeResim.sil(anahtar); }

  /* dataURL'yi en çok w x h'ye küçültür, ust karakterin altına inene dek kaliteyi düşürür (WebP, olmazsa JPEG). Promise<dataURL|null> */
  function kucult(veri, w, h, ust) {
    return new Promise(function (coz) {
      var img = new Image();
      img.onload = function () {
        var o = Math.min(1, w / img.naturalWidth, h / img.naturalHeight);
        var cw = Math.max(1, Math.round(img.naturalWidth * o)), ch = Math.max(1, Math.round(img.naturalHeight * o));
        var c = document.createElement("canvas"); c.width = cw; c.height = ch;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch); x.drawImage(img, 0, 0, cw, ch);
        var kalite = [0.82, 0.72, 0.62, 0.5, 0.4, 0.3];
        for (var i = 0; i < kalite.length; i++) {
          var v = c.toDataURL("image/webp", kalite[i]);
          if (!/^data:image\/webp/.test(v)) v = c.toDataURL("image/jpeg", kalite[i]);
          if (v.length <= ust) { coz(v); return; }
        }
        coz(null);
      };
      img.onerror = function () { coz(null); };
      img.src = veri;
    });
  }
  /* 1. sayfa çizim/AI resmiyse kapak kopyasını (bulut kaydında) yeniler; değilse siler */
  function kapakYenile(k) {
    var ilk = k.sayfalar[0], r = ilk && ilk.resim;
    if (!r || r.tur !== "cizim") { if (k.kapak) { k.kapak = null; save(); } return Promise.resolve(); }
    return cizimAl(r.anahtar).then(function (v) {
      if (!v) return;
      return kucult(v, 192, 144, H.KAPAK_UST).then(function (x) { return x || kucult(v, 128, 96, H.KAPAK_UST); })
        .then(function (x) { if (k.sayfalar[0] === ilk) { H.kapakAyarla(k, x); save(); } });
    });
  }
  /* Sayfa resmini kutuya koyar. k: kitap, s: sayfa nesnesi, sayfaNo (kapak kopyası için) */
  function resimCiz(kutu, k, s, sayfaNo, kucuk) {
    kutu.textContent = "";
    var r = s && s.resim;
    if (!r) { kutu.appendChild(el("span", "resim-bos", kucuk ? "" : "Bu sayfanın resmi yok")); return; }
    var img = el("img"); img.alt = ""; img.decoding = "async";
    if (r.tur === "banka") {
      img.src = resimYolu(r.id, kucuk);
      var b = bankaBy[r.id]; if (b && !kucuk) img.alt = b.en;
      kutu.appendChild(img);
    } else {
      kutu.appendChild(img);
      cizimAl(r.anahtar).then(function (v) {
        if (v) img.src = v;
        else if (sayfaNo === 1 && k.kapak) img.src = k.kapak;
        else { kutu.textContent = ""; kutu.appendChild(el("span", "resim-bos", kucuk ? (r.ai ? "✨" : "🖍️") : (r.ai ? "Bu resim bulunamadı. Nova yeniden çizebilir." : "Bu çizim başka bir cihazda kaldı"))); }
      });
    }
  }
  function kapakCiz(kutu, k) {
    kutu.textContent = "";
    var ilk = k.sayfalar[0];
    if (ilk && ilk.resim) { resimCiz(kutu, k, ilk, 1, true); return; }
    var kr = H.kapakResmi(k);
    if (kr) { var img = el("img"); img.alt = ""; img.src = kr.tur === "banka" ? resimYolu(kr.deger, true) : kr.deger; kutu.appendChild(img); return; }
    kutu.appendChild(el("span", "kapak-bos", "✎"));
  }

  /* ---------------- raf ---------------- */
  function renderRaf() {
    data = H.oku(G.store.get(H.KEY, null));
    var r = H.raf(data), t = H.taslaklar(data).filter(function (k) { return k.sayfalar.length || k.baslik || k.id === data.acik; });
    $("rafBadge").textContent = "Rafta " + r.length + " kitap";
    $("rafBadge").classList.toggle("on", r.length > 0);
    var tb = $("taslaklar"); tb.textContent = "";
    t.slice(0, 3).forEach(function (k) {
      var b = el("button", "taslak"); b.type = "button";
      var kp = el("span", "taslak-kapak"); kapakCiz(kp, k); b.appendChild(kp);
      var y = el("span", "taslak-yazi");
      y.appendChild(el("small", null, "Yarım kalan"));
      y.appendChild(el("b", null, k.baslik || "Adsız hikâye"));
      y.appendChild(el("span", null, k.sayfalar.length + " sayfa"));
      b.appendChild(y);
      b.addEventListener("click", function () { atolyeAc(k, false); });
      tb.appendChild(b);
    });
    var box = $("rafListe"); box.textContent = "";
    r.forEach(function (k) {
      var kutu = el("div", "kitap-kutu");
      var b = el("button", "kitap"); b.type = "button";
      var kp = el("span", "kitap-kapak"); kapakCiz(kp, k);
      var eksik = H.aiSirasi(k).length;
      if (eksik) kp.appendChild(el("span", "rozet", "✨ " + eksik + " resim yok"));
      b.appendChild(kp);
      b.appendChild(el("b", "kitap-ad", k.baslik));
      b.appendChild(el("small", null, k.sayfalar.length + " sayfa"));
      b.setAttribute("aria-label", k.baslik + ", " + k.sayfalar.length + " sayfa" + (eksik ? ", " + eksik + " sayfanın resmi yok" : ""));
      b.addEventListener("click", function () { okuyucuAc(k); });
      kutu.appendChild(b);
      var d = el("button", "key small kitap-duzenle", "✎ Düzenle"); d.type = "button";
      d.setAttribute("aria-label", k.baslik + " kitabını düzenle");
      d.addEventListener("click", function () { atolyeAc(k, false); });
      kutu.appendChild(d);
      box.appendChild(kutu);
    });
    if (!r.length) box.appendChild(el("p", "raf-bos", "Rafın şimdilik boş. İlk hikâyeni yaz, kitabın buraya gelsin!"));
    $("rafNot").textContent = "Resimleri Nova yapay zekâyla (Google Gemini) çizer; istersen kendin çizer ya da Pratham Books'un açık lisanslı " +
      "(CC BY 4.0) resimlerinden seçersin. Yapay zekâ resimleri kitabın son sayfasında belirtilir. Biten kitaplarını ailen de okuyabilir.";
  }

  $("yeniBtn").addEventListener("click", function () {
    var k = H.yeniKitap(data, { dil: "tr" });
    save();
    atolyeAc(H.bul(data, k.id), true);
  });

  /* ---------------- atölye ---------------- */
  function atolyeAc(k, novaGelsin) {
    kitap = k; no = Math.max(1, Math.min(k.sayfalar.length || 1, H.SAYFA_EN_COK));
    if (k.sayfalar.length && !k.bitti) no = k.sayfalar.length;
    if (k.bitti) no = 1; /* biten kitap düzenlemeye baştan açılır */
    data.acik = k.id; save();
    duzenle = false;
    $("baslikGir").value = k.baslik;
    $("party").hidden = true;
    soz(""); novaNot("");
    renderAtolye();
    show("atolye");
    esitPlanla(k);
    if (novaGelsin) novaBaslat(); else { novaDugme(); novaNot(novaEngeli()); }
  }
  function sayfa() { return kitap.sayfalar[no - 1] || null; }

  function renderAtolye() {
    if (!kitap) return;
    var s = sayfa();
    $("sayfaNo").textContent = "Sayfa " + no + (no === 1 ? " · kapak sayfası" : "");
    var m = $("metin");
    m.textContent = s ? s.metin : (novaAktif() ? "Captain Nova'yla konuş, bu sayfanın yazısı burada belirecek." : "Bu sayfanın yazısını yazmak için Yaz'a dokun.");
    m.classList.toggle("bos", !s);
    $("metinGir").hidden = !duzenle; m.hidden = duzenle;
    $("kaydetBtn").hidden = !duzenle; $("vazgecBtn").hidden = !duzenle;
    $("degistirBtn").hidden = duzenle; $("silBtn").hidden = duzenle || !s;
    $("degistirBtn").textContent = s ? "✏️ Değiştir" : "✏️ Yaz";
    resimCiz($("resimIc"), kitap, s, no, false);
    $("resimSecBtn").disabled = $("cizBtn").disabled = $("aiBtn").disabled = !s;
    $("aiBtn").textContent = s && H.aiMi(s) ? "🔄 Yeniden çiz" : "✨ Nova çizsin";
    $("resimDegistirBtn").hidden = !H.duzeltilebilir(s);
    $("eskiNot").hidden = !(s && H.aiMi(s) && s.resim.eski);
    $("resimKutu").classList.toggle("kapali", !s);
    $("oneBtn").hidden = $("arkayaBtn").hidden = duzenle || !s || kitap.sayfalar.length < 2;
    $("oneBtn").disabled = no <= 1; $("arkayaBtn").disabled = no >= kitap.sayfalar.length;
    renderSekmeler();
    var h = H.hazirMi(kitap), ciz = H.aiSirasi(kitap);
    $("aiHepsiBtn").hidden = !ciz.length || h.yazili < 1;
    $("aiHepsiBtn").textContent = "✨ Resimleri Nova çizsin" + (ciz.length > 1 ? " (" + ciz.length + ")" : "");
    arkaGoster();
    if (kitap.bitti) {
      $("bitirBtn").disabled = false; $("bitirBtn").title = ""; $("bitirBtn").textContent = "📚 Rafa koy";
    } else {
      $("bitirBtn").textContent = "📚 Kitabı bitir";
      $("bitirBtn").disabled = h.yazili < H.SAYFA_EN_AZ;
      $("bitirBtn").title = h.yazili < H.SAYFA_EN_AZ ? "En az " + H.SAYFA_EN_AZ + " sayfa gerekir" : "";
    }
  }
  function renderSekmeler() {
    var box = $("sekmeler"); box.textContent = "";
    var n = kitap.sayfalar.length;
    for (var i = 1; i <= Math.min(H.SAYFA_EN_COK, n + 1); i++) {
      var s = kitap.sayfalar[i - 1];
      var b = el("button", "sekme" + (i === no ? " simdi" : "") + (s ? "" : " ekle")); b.type = "button";
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(i === no));
      if (s) {
        var kp = el("span", "sekme-resim"); resimCiz(kp, kitap, s, i, true); b.appendChild(kp);
        b.appendChild(el("b", null, String(i)));
        b.setAttribute("aria-label", "Sayfa " + i + (s.resim ? "" : ", resim yok"));
        if (!s.resim) b.classList.add("resimsiz");
        if (H.aiMi(s) && s.resim.eski) { b.classList.add("eski"); b.setAttribute("aria-label", "Sayfa " + i + ", yazı değişti, yeniden çizilebilir"); }
      } else { b.appendChild(el("b", null, "+")); b.setAttribute("aria-label", "Yeni sayfa"); }
      (function (x) { b.addEventListener("click", function () { sayfayaGit(x); }); })(i);
      box.appendChild(b);
    }
  }
  function sayfayaGit(x) {
    if (duzenle) metinKaydet(true);
    no = x; duzenle = false; renderAtolye();
    if (!sayfa() && !novaAktif()) metinDuzenle();
  }
  /* Nova yeni bir sayfa yazınca o sayfa öne gelir ve kısa parlar */
  function parla() { var k = $("metinKutu"); k.classList.remove("parla"); void k.offsetWidth; k.classList.add("parla"); }

  function metinDuzenle() {
    duzenle = true;
    var s = sayfa();
    $("metinGir").value = s ? s.metin : "";
    renderAtolye();
    try { $("metinGir").focus(); } catch (e) {}
  }
  function metinKaydet(sessiz) {
    var t = $("metinGir").value, s = sayfa();
    duzenle = false;
    if (!H.metinTemizle(t)) { renderAtolye(); return; }
    var r = H.sayfaYaz(kitap, no, t, "ben");
    if (r.ok) {
      no = r.no; save();
      if (novaAktif()) K.bilgi(T.hikayeNotu("duzenledi", kitap.dil, { ad: G.KID, no: r.no, metin: kitap.sayfalar[r.no - 1].metin }));
    }
    if (!sessiz) renderAtolye();
    return s;
  }
  $("degistirBtn").addEventListener("click", metinDuzenle);
  $("kaydetBtn").addEventListener("click", function () { metinKaydet(false); });
  $("vazgecBtn").addEventListener("click", function () { duzenle = false; renderAtolye(); });
  $("metinGir").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); metinKaydet(false); } });
  $("silBtn").addEventListener("click", function () {
    var s = sayfa(); if (!s) return;
    onay({ baslik: "Sayfa " + no + " silinsin mi?", yazi: "Bu sayfanın yazısı ve resmi silinir.", evet: "Sayfayı sil" }, function () {
      if (s.resim && s.resim.tur === "cizim") { geriTemizle(s.resim.anahtar); Depo.sil(s.resim.anahtar); buluttanSil(s.resim.anahtar); }
      var ilkti = no === 1;
      H.sayfaSil(kitap, no);
      no = Math.max(1, Math.min(no, kitap.sayfalar.length));
      save(); renderAtolye();
      if (ilkti) kapakYenile(kitap);
      if (novaAktif()) K.bilgi(T.hikayeNotu("sildi", kitap.dil, { ad: G.KID, no: no, n: kitap.sayfalar.length }));
    });
  });
  /* Sayfayı öne/arkaya al: 1. sayfa değişirse kapak kopyası yenilenir */
  function tasi(yon) {
    if (duzenle) metinKaydet(true);
    var eskiIlk = kitap.sayfalar[0], yeni = H.sayfaTasi(kitap, no, yon);
    if (!yeni) return;
    no = yeni; save(); renderAtolye();
    if (kitap.sayfalar[0] !== eskiIlk) kapakYenile(kitap);
  }
  $("oneBtn").addEventListener("click", function () { tasi(-1); });
  $("arkayaBtn").addEventListener("click", function () { tasi(1); });
  /* Kitabı sil: uygulama içi onay; resimler cihazdan ve buluttan silinir, silinme işareti eşitlemede geri gelmesini önler */
  function kitabiSil(k) {
    onay({ baslik: "“" + (k.baslik || "Adsız hikâye") + "” silinsin mi?", yazi: "Kitabın bütün sayfaları ve resimleri silinir. Bu geri alınamaz.", evet: "Kitabı sil" }, function () {
      if (novaAktif()) K.bitir("dugme");
      H.cizimler(k).forEach(function (a) { geriTemizle(a); Depo.sil(a); buluttanSil(a); delete cizimOnbellek[a]; });
      H.kitapSil(data, k.id);
      save();
      kitap = null; okunan = null;
      rafaDon();
    });
  }
  $("kitapSilBtn").addEventListener("click", function () { if (kitap) kitabiSil(kitap); });
  $("baslikGir").addEventListener("change", function () {
    if (!kitap) return;
    if (H.baslikYaz(kitap, this.value)) {
      save();
      if (novaAktif()) K.bilgi(T.hikayeNotu("baslik", kitap.dil, { ad: G.KID, metin: kitap.baslik }));
    }
    this.value = kitap.baslik;
  });

  $("bitirBtn").addEventListener("click", function () {
    if (duzenle) metinKaydet(true);
    if (kitap.bitti) { save(); rafaDon(); return; }
    if (!kitap.baslik) {
      var b = $("baslikGir").value || prompt("Kitabının adı ne olsun?", "") || "";
      if (!H.baslikYaz(kitap, b)) { novaNot("Kitabı bitirmeden önce ona bir ad ver (en üstteki kutu)."); $("baslikGir").focus(); return; }
      $("baslikGir").value = kitap.baslik;
    }
    var h = H.hazirMi(kitap);
    if (!h.tamam) { novaNot("Kitabın en az " + H.SAYFA_EN_AZ + " sayfası olmalı."); return; }
    /* resimsiz sayfa kitabı bitirmeye engel değil: kutlamada "Resimleri Nova çizsin" çıkar (Nova yoksa eskisi gibi sorar) */
    if (h.eksikResim.length && !aiGiris() && !confirm("Sayfa " + h.eksikResim.join(", ") + " resimsiz. Yine de kitabı bitirelim mi?")) return;
    if (novaAktif()) K.bitir("dugme");
    H.kitapBitir(data, kitap, { simdi: new Date() });
    save();
    kutla(kitap);
  });

  /* ---------------- resim seçici ---------------- */
  var seciliResim = null, etiketSecili = "";
  function ciplerCiz() {
    var box = $("cipler"); box.textContent = "";
    var oneri = oneriler(sayfa() && sayfa().metin);
    function cip(ad, deger, tur) {
      var b = el("button", "cip" + (tur ? " " + tur : "")); b.type = "button"; b.textContent = ad;
      var secili = tur === "oneri" ? H.sade($("araGir").value) === H.sade(deger) : (!$("araGir").value && etiketSecili === deger);
      b.setAttribute("aria-pressed", String(secili));
      b.addEventListener("click", function () {
        if (tur === "oneri") { $("araGir").value = deger; etiketSecili = ""; }
        else { etiketSecili = deger; $("araGir").value = ""; }
        ciplerCiz(); izgaraCiz();
      });
      box.appendChild(b);
    }
    oneri.forEach(function (w) { cip("✨ " + w, w, "oneri"); });
    cip("Hepsi", "");
    banka.etiketler.forEach(function (e) { cip(e.ad, e.id); });
  }
  /* Sayfa yazısındaki kelimelerden resim önerisi: bankadaki Türkçe arama sözcükleriyle eşleşenler (kediye → kedi) */
  var sozcukler = null;
  function oneriler(metin) {
    if (!metin) return [];
    if (!sozcukler) {
      var set = {};
      banka.resimler.forEach(function (r) { (r.ara || []).forEach(function (w) { if (w.length >= 2 && w.indexOf(" ") < 0) set[w] = 1; }); });
      sozcukler = Object.keys(set).sort(function (a, b) { return b.length - a.length; });
    }
    var kel = H.sade(metin).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; }), out = [];
    kel.forEach(function (w) {
      for (var i = 0; i < sozcukler.length; i++) {
        var s = H.sade(sozcukler[i]);
        if ((w === s || (s.length >= 3 && w.indexOf(s) === 0)) && out.indexOf(sozcukler[i]) < 0) { out.push(sozcukler[i]); break; }
      }
    });
    return out.slice(0, 4);
  }
  function izgaraCiz() {
    var box = $("izgara"); box.textContent = "";
    var list = H.resimAra(banka.resimler, $("araGir").value, $("araGir").value ? "" : etiketSecili);
    if (!list.length) { box.appendChild(el("p", "muted izgara-bos", "Bu aramayla resim bulamadım. Başka bir kelime dene ya da kendin çiz!")); return; }
    list.forEach(function (r) {
      var b = el("button", "kare" + (seciliResim === r.id ? " secili" : "")); b.type = "button";
      var img = el("img"); img.loading = "lazy"; img.decoding = "async"; img.alt = r.en; img.src = resimYolu(r.id, true);
      b.appendChild(img);
      b.addEventListener("click", function () { resimSec(r.id); });
      b.addEventListener("dblclick", function () { resimSec(r.id); resimKoy(); });
      box.appendChild(b);
    });
  }
  function kunyeYazi(k) {
    if (!k) return "";
    return "Çizen: " + (k.cizer || "?") + " · “" + (k.hikaye || "") + "”, Pratham Books · " + (k.lisans || "");
  }
  function resimSec(id) {
    seciliResim = id;
    Array.prototype.forEach.call($("izgara").children, function (c) { c.classList.toggle("secili", c.querySelector("img") && /\/([\d-]+)\.webp$/.exec(c.querySelector("img").src)[1] === id); });
    $("seciliKunye").textContent = kunyeYazi((bankaBy[id] || {}).kunye);
    $("resimKoyBtn").disabled = false;
  }
  function seciciAc() {
    if (!sayfa()) return;
    var r = sayfa().resim;
    seciliResim = r && r.tur === "banka" ? r.id : null;
    $("resimKoyBtn").disabled = !seciliResim;
    $("seciliKunye").textContent = seciliResim ? kunyeYazi((bankaBy[seciliResim] || {}).kunye) : "Bir resme dokun.";
    var on = oneriler(sayfa().metin);
    $("araGir").value = on[0] || ""; etiketSecili = "";
    $("secici").hidden = false;
    ciplerCiz(); izgaraCiz();
    if (!banka.resimler.length) bankaYukle().then(function () { ciplerCiz(); izgaraCiz(); });
  }
  function resimKoy() {
    if (!seciliResim || !sayfa()) return;
    var eski = sayfa().resim;
    if (eski && eski.tur === "cizim") { geriTemizle(eski.anahtar); Depo.sil(eski.anahtar); buluttanSil(eski.anahtar); }
    H.resimKoy(kitap, no, { tur: "banka", id: seciliResim });
    if (no === 1) kitap.kapak = null;
    save();
    $("secici").hidden = true;
    renderAtolye();
  }
  $("resimSecBtn").addEventListener("click", seciciAc);
  $("seciciKapat").addEventListener("click", function () { $("secici").hidden = true; });
  $("resimKoyBtn").addEventListener("click", resimKoy);
  $("araGir").addEventListener("input", function () { etiketSecili = ""; ciplerCiz(); izgaraCiz(); });

  /* ---------------- çizim ---------------- */
  var RENKLER = ["#1B1B3A", "#FFFFFF", "#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA", "#F06292", "#8D6E63"];
  var KALIN = [5, 12, 24];
  var tuval = null;
  function cizimAraclari() {
    var rb = $("renkler"); rb.textContent = "";
    var a = tuval.ayar();
    RENKLER.forEach(function (c) {
      var b = el("button", "renk"); b.type = "button"; b.style.background = c;
      b.setAttribute("aria-label", "Renk " + c); b.setAttribute("aria-pressed", String(!a.silgi && a.renk === c));
      b.addEventListener("click", function () { tuval.renk(c); cizimAraclari(); });
      rb.appendChild(b);
    });
    var kb = $("kalinliklar"); kb.textContent = "";
    KALIN.forEach(function (n, i) {
      var b = el("button", "kalin"); b.type = "button";
      var d = el("i"); d.style.width = d.style.height = (8 + i * 8) + "px"; b.appendChild(d);
      b.setAttribute("aria-label", ["İnce", "Orta", "Kalın"][i] + " kalem"); b.setAttribute("aria-pressed", String(a.kalinlik === n));
      b.addEventListener("click", function () { tuval.kalinlik(n); cizimAraclari(); });
      kb.appendChild(b);
    });
    $("silgiBtn").setAttribute("aria-pressed", String(a.silgi));
  }
  function tuvalBoyut() {
    var alan = $("tuvalAlan"), w = alan.clientWidth, h = alan.clientHeight;
    var cw = Math.min(w, h * 4 / 3);
    $("tuval").style.width = Math.floor(cw) + "px"; $("tuval").style.height = Math.floor(cw * 3 / 4) + "px";
  }
  function cizimAc() {
    if (!sayfa()) return;
    if (!tuval) tuval = Cz.olustur($("tuval"));
    $("cizimKatman").hidden = false;
    tuvalBoyut();
    var r = sayfa().resim;
    var yukle = r && r.tur === "cizim" ? cizimAl(r.anahtar) : Promise.resolve(null);
    yukle.then(function (v) { return tuval.yukle(v); }).then(cizimAraclari);
    cizimAraclari();
  }
  function cizimKaydet() {
    if (!sayfa()) return;
    if (!tuval.degisti()) { $("cizimKatman").hidden = true; return; }
    var veri = tuval.disari(), eski = sayfa().resim, anahtar = H.cizimAnahtari(kitap.id, no);
    cizimOnbellek[anahtar] = veri;
    Depo.koy(anahtar, veri).then(function (ok) {
      if (!ok && !Depo.kalici()) novaNot("Bu tarayıcı çizimi kalıcı saklayamıyor; sayfa kapanınca çizim kaybolabilir.");
    });
    if (eski && eski.tur === "cizim" && eski.anahtar !== anahtar) { geriTemizle(eski.anahtar); Depo.sil(eski.anahtar); buluttanSil(eski.anahtar); delete cizimOnbellek[eski.anahtar]; }
    bulutaKoy(anahtar, veri);
    H.resimKoy(kitap, no, { tur: "cizim", anahtar: anahtar });
    if (no === 1) {
      /* kapak kopyası: sınıra sığmazsa daha küçük ve düşük kaliteli dene */
      if (!H.kapakAyarla(kitap, tuval.kucuk(192, 144))) H.kapakAyarla(kitap, tuval.kucuk(128, 96));
    }
    save();
    $("cizimKatman").hidden = true;
    renderAtolye();
  }
  $("cizBtn").addEventListener("click", cizimAc);
  $("cizimBitti").addEventListener("click", cizimKaydet);
  $("cizimVazgec").addEventListener("click", function () {
    if (tuval && tuval.degisti() && !confirm("Çizim kaydedilmeden kapansın mı?")) return;
    $("cizimKatman").hidden = true;
  });
  $("silgiBtn").addEventListener("click", function () { tuval.silgi(!tuval.ayar().silgi); cizimAraclari(); });
  $("geriAlBtn").addEventListener("click", function () { tuval.geriAl(); });
  $("temizleBtn").addEventListener("click", function () { tuval.temizle(); });
  addEventListener("resize", function () { if (!$("cizimKatman").hidden) tuvalBoyut(); });

  /* ---------------- okuyucu ---------------- */
  var okunan = null, okuNo = 0, sesliAcik = false;
  /* Sayfa 0: kapak (başlık, yazan), 1..N: sayfalar, N+1: künye */
  function okuyucuAc(k) {
    okunan = k; okuNo = 0; esitPlanla(k);
    $("okuBaslik").textContent = k.baslik;
    show("okuyucu");
    okuCiz();
  }
  function okuCiz() {
    var k = okunan, n = k.sayfalar.length, res = $("okuResim"), met = $("okuMetin");
    var sayfaEl = $("okuSayfa");
    sayfaEl.classList.toggle("kapak", okuNo === 0); sayfaEl.classList.toggle("son", okuNo === n + 1);
    met.textContent = ""; res.textContent = "";
    if (okuNo === 0) {
      kapakCiz(res, k);
      met.appendChild(el("b", "oku-kapak-ad", k.baslik));
      var aiNot = H.aiNotu(k);
      met.appendChild(el("span", "oku-yazan", aiNot === "" ? "Yazan ve resimleyen: " + G.KID : "Yazan: " + G.KID + " · Resimler: Nova (yapay zekâ)" + (aiNot.indexOf("bazı") >= 0 ? " ve " + G.KID : "")));
      met.appendChild(el("small", "muted", k.bitisTarih ? tarihYazi(k.bitisTarih) : ""));
      var eksik = H.aiSirasi(k);
      if (eksik.length) {
        var ab = el("button", "key ai ai-oku", "✨ Resimleri Nova çizsin" + (eksik.length > 1 ? " (" + eksik.length + ")" : "")); ab.type = "button";
        ab.addEventListener("click", function () { aiBaslat(k, H.aiSirasi(k)); });
        met.appendChild(ab);
      }
    } else if (okuNo <= n) {
      var s = k.sayfalar[okuNo - 1];
      resimCiz(res, k, s, okuNo, false);
      var p = el("p", "oku-yazi", s.metin); p.lang = k.dil; met.appendChild(p);
      if (H.duzeltilebilir(s)) {
        var db = el("button", "key duzelt-oku", "✏️ Resmi değiştir"); db.type = "button";
        db.setAttribute("aria-label", "Sayfa " + okuNo + " resmini değiştir");
        (function (sno) { db.addEventListener("click", function () { duzeltAc(k, sno); }); })(okuNo);
        met.appendChild(db);
      }
    } else {
      res.appendChild(el("span", "son-yildiz", "★"));
      met.appendChild(el("b", "oku-kapak-ad", "Son"));
      met.appendChild(el("span", "oku-yazan", "Bu kitabı " + G.KID + (k.sayfalar.some(function (s) { return s.kim === "nova"; }) ? " Captain Nova ile birlikte yazdı." : " yazdı.")));
      var an = H.aiNotu(k);
      if (an) met.appendChild(el("p", "oku-ai-not", an));
      var kun = H.kunyeler(k, banka.resimler);
      if (kun.length) {
        var ul = el("ul", "kunye-liste");
        kun.forEach(function (x) {
          var li = el("li");
          li.appendChild(document.createTextNode("Resim: " + (x.cizer || "?") + ", “" + (x.hikaye || "") + "”" + (x.yazar ? " (" + x.yazar + ")" : "") + ", Pratham Books, StoryWeaver · "));
          if (x.lisansUrl) { var a = el("a", null, x.lisans); a.href = x.lisansUrl; a.target = "_blank"; a.rel = "noopener"; li.appendChild(a); }
          else li.appendChild(document.createTextNode(x.lisans || ""));
          ul.appendChild(li);
        });
        met.appendChild(ul);
      }
    }
    $("okuNo").textContent = okuNo === 0 ? "Kapak" : okuNo <= n ? okuNo + " / " + n : "Son";
    $("okuGeri").disabled = okuNo === 0;
    $("okuIleri").disabled = okuNo === n + 1;
    if (sesliAcik) sesliOku();
  }
  function tarihYazi(g) {
    try { return new Date(g + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return g; }
  }
  function okuGit(d) {
    var n = okunan.sayfalar.length;
    okuNo = Math.max(0, Math.min(n + 1, okuNo + d));
    okuCiz();
  }
  $("okuGeri").addEventListener("click", function () { okuGit(-1); });
  $("okuIleri").addEventListener("click", function () { okuGit(1); });
  (function () {
    var x0 = null;
    $("okuSayfa").addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    $("okuSayfa").addEventListener("pointerup", function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) okuGit(dx < 0 ? 1 : -1); });
  })();

  /* Sesli oku: cihazın konuşma sesi, kitabın dilinde (tr → tr-TR; ileride en → en-US) */
  var SES_DILI = { tr: "tr-TR", en: "en-US" };
  function sesliOku() {
    if (!("speechSynthesis" in window)) return;
    var k = okunan, n = k.sayfalar.length, t = "";
    if (okuNo === 0) t = k.baslik;
    else if (okuNo <= n) t = k.sayfalar[okuNo - 1].metin;
    else t = "Son.";
    try {
      speechSynthesis.cancel();
      var dil = SES_DILI[k.dil] || "tr-TR";
      var u = new SpeechSynthesisUtterance(t);
      var ses = (speechSynthesis.getVoices() || []).filter(function (v) { return v.lang && v.lang.replace("_", "-").toLowerCase().indexOf(dil.slice(0, 2).toLowerCase()) === 0; });
      u.lang = dil; if (ses[0]) u.voice = ses[0]; u.rate = 0.9;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  $("sesliBtn").addEventListener("click", function () {
    sesliAcik = !sesliAcik;
    this.setAttribute("aria-pressed", String(sesliAcik));
    this.textContent = sesliAcik ? "🔊 Sesli okuyor" : "🔊 Sesli oku";
    if (sesliAcik) sesliOku(); else try { speechSynthesis.cancel(); } catch (e) {}
  });
  if (!("speechSynthesis" in window)) $("sesliBtn").hidden = true;

  /* ---------------- Captain Nova (konusma/oturum.js) ---------------- */
  var bitis = null, bitisSaat = 0, novaTur = "";
  var notlar = { veda: T.hikayeNotu("veda", "tr"), sessiz: T.hikayeNotu("sessiz", "tr") };
  var K = window.GulceKapsul ? window.GulceKapsul.olustur({
    worklet: "../konusma/ses-worklet.js",
    notlar: notlar,
    kur: function () {
      var k = kitap;
      return {
        talimat: T.hikayeTalimati({ ad: G.KID, dil: k.dil, baslik: k.baslik, sayfalar: k.sayfalar.map(function (s) { return s.metin; }),
          enAz: H.SAYFA_EN_AZ, enCok: H.SAYFA_EN_COK }),
        acilis: T.hikayeNotu(k.sayfalar.length ? "devam" : "basla", k.dil, { ad: G.KID, n: k.sayfalar.length }),
        araclar: T.hikayeAraclari()
      };
    },
    ui: {
      basliyor: function (s) {
        s.kitap = kitap; s.durum = H.yeniDurum(); bitis = null; novaTur = "";
        notlar.veda = T.hikayeNotu("veda", kitap.dil); notlar.sessiz = T.hikayeNotu("sessiz", kitap.dil);
        $("novaBar").hidden = false; $("novaKalan").textContent = ""; $("novaKalan").hidden = false;
        novaNot(""); novaDugme();
      },
      durum: function (d) { $("novaBar").setAttribute("data-durum", d); if (NOVA_YAZI[d]) $("novaDurum").textContent = NOVA_YAZI[d]; },
      yazi: function (kim, parca) { if (kim !== "nova") return; novaTur += parca; soz(sonCumle(novaTur)); },
      turKapat: function () { novaTur = ""; if (bitis) bitis.hazir = true; },
      arac: aracCagrisi,
      duzey: function (x) { $("novaBar").style.setProperty("--duzey", x.toFixed(2)); },
      kalan: function (sn, az) { var e = $("novaKalan"); e.textContent = C.sureYazi(sn); e.classList.toggle("az", az); },
      basladi: function () { izinKapali = false; novaDugme(); renderAtolye(); },
      kalanDegisti: function () { novaDugme(); },
      bitti: novaBitti,
      hata: function (m) { $("novaBar").hidden = true; $("novaKalan").hidden = true; novaNot(m ? m + " " + KENDIN : SURE_DOLDU, m ? "err" : ""); novaDugme(); renderAtolye(); }
    }
  }) : null;
  var NOVA_YAZI = { izin: "Nova geliyor… Tarayıcı mikrofonu sorarsa Allow (İzin ver) de.", baglaniyor: "Nova geliyor…",
    dinliyorum: "Captain Nova dinliyor, anlat!", konusuyor: "Captain Nova konuşuyor", yeniden: "Bağlantı tazeleniyor…" };

  /* Araç çağrısı: etkisi ekrana, yanıt SILENT. hikaye_bitti: Nova'nın sözü bitince (tur sonu + ses sustu; gelmezse 10 sn)
     oturum kapanır, resim zamanı notu çıkar. */
  function aracCagrisi(a, s) {
    if (!s || s.kitap !== kitap || !kitap) return { result: "ignored", scheduling: "SILENT" };
    var r = H.aracIsle(s.durum, kitap, a), e = r.etki;
    if (e && e.tur === "sayfa") {
      save();
      if (duzenle && no === e.no) duzenle = false;
      if (!duzenle) { no = e.no; renderAtolye(); parla(); } else renderSekmeler();
      arkaPlanla(kitap, e.no);
    } else if (e && e.tur === "baslik") { save(); $("baslikGir").value = kitap.baslik; }
    else if (e && e.tur === "bitti") {
      arkaKalan(kitap);
      bitis = { zaman: Date.now(), hazir: false };
      clearInterval(bitisSaat);
      bitisSaat = setInterval(bitisDenetle, 150);
    }
    return r.yanit;
  }
  function bitisDenetle() {
    if (!bitis || !novaAktif()) { clearInterval(bitisSaat); return; }
    var gecen = Date.now() - bitis.zaman;
    if ((bitis.hazir && !K.caliyor() && gecen > 400) || gecen > 10000) { clearInterval(bitisSaat); K.bitir("bitti"); }
  }
  function soz(t) { $("soz").textContent = t || ""; }
  function sonCumle(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    var p = t.match(/[^.!?]+[.!?]*/g) || [];
    var son = p.slice(-2).join("").trim();
    if (son.length > 150) son = (p[p.length - 1] || "").trim();
    return son.length > 180 ? "…" + son.slice(-180) : son;
  }
  function novaNot(t, tur) { var e = $("novaNot"); e.textContent = t || ""; e.className = "nova-not small" + (tur ? " " + tur : ""); e.hidden = !t; }
  function novaAktif() { return !!(K && K.aktif()); }
  var izinKapali = false, KENDIN = "Yazıyı kendin yazabilir, resimleri seçip çizebilirsin.";
  var SURE_DOLDU = "Bugünlük Nova süren doldu. Hikâyeni kendin yazmaya devam edebilirsin, yarın Nova yine gelir!";
  function novaEngeli() {
    if (!K) return "Bu tarayıcıda Captain Nova gelemiyor. " + KENDIN;
    if (!K.girisVar()) return B && B.enabled ? "Captain Nova'nın gelmesi için ana sayfada şifreyle giriş yapılmalı. " + KENDIN
      : "Captain Nova bu cihazda kapalı (Gülce Hub girişi gerekir). " + KENDIN;
    if (K.kalan() === 0) return SURE_DOLDU;
    if (navigator.onLine === false) return "İnternet yok, Captain Nova bu sefer gelemedi. " + KENDIN;
    if (izinKapali) return "Mikrofon izni kapalı, Captain Nova seni duyamıyor. " + KENDIN +
      " (İzin için: adres çubuğundaki simge → Site settings → Microphone → Allow)";
    return "";
  }
  function novaDugme() {
    var b = $("novaBtn"), aktif = novaAktif();
    b.textContent = aktif ? "Nova'yı bitir" : "🚀 Nova'yı çağır";
    b.classList.toggle("primary", !aktif);
    b.hidden = !aktif && (!K || !K.girisVar() || K.kalan() === 0 || !!(kitap && kitap.bitti));
  }
  /* "Yeni hikâye" ya da "Nova'yı çağır" dokunuşunun içinde çağrılır (ses ve mikrofon bu kullanıcı hareketinde açılsın) */
  function novaBaslat() {
    var engel = novaEngeli();
    if (engel) { $("novaBar").hidden = true; novaNot(engel); novaDugme(); if (!sayfa()) metinDuzenle(); return; }
    $("novaBar").hidden = false; $("novaBar").setAttribute("data-durum", "izin"); $("novaDurum").textContent = NOVA_YAZI.izin;
    K.baslat();
  }
  $("novaBtn").addEventListener("click", function () { if (novaAktif()) K.bitir("dugme"); else novaBaslat(); });

  function novaBitti(neden, s, meta) {
    clearInterval(bitisSaat); bitis = null;
    $("novaBar").hidden = true; $("novaKalan").hidden = true;
    var k = s.kitap;
    if (k && meta.secs >= 5) { H.novaOturumu(data, k, meta); save(); }
    novaDugme();
    if (!$("atolye").classList.contains("on") || !kitap) return;
    var hazir = kitap && H.hazirMi(kitap);
    var arkada = arka.calisan || arka.kuyruk.length || Object.keys(arka.zaman).length;
    novaNot(neden === "bitti" ? (arkada ? "Hikâyen hazır! Nova resimleri arka planda çiziyor; bitince sayfalarında göreceksin. İstersen sonra Kitabı bitir'e dokun."
        : "Hikâyen hazır! Resimleri Nova çizsin mi? ✨ düğmesine dokun; istersen kendin çiz ya da seç, sonra Kitabı bitir'e dokun.")
      : neden === "sure" ? SURE_DOLDU
      : neden === "sessiz" ? "Captain Nova sesini duyamayınca ayrıldı. İstersen Nova'yı çağır'a dokun, istersen kendin devam et."
      : neden === "koptu" ? "Bağlantı koptu. Nova'yı çağır'a dokunursan kaldığın yerden devam eder."
      : neden === "dugme" ? (hazir && hazir.tamam ? "" : "Nova gitti. Hikâyeni kendin de yazabilirsin.")
      : "", neden === "koptu" ? "err" : "");
    renderAtolye();
  }

  /* ---------------- kutlama ---------------- */
  var partyKitap = null;
  function kutla(k) {
    partyKitap = k;
    $("partyTitle").textContent = "Kitabın rafta, " + G.KID + "!";
    $("partySub").textContent = "“" + k.baslik + "”, " + k.sayfalar.length + " sayfa.";
    $("partyCiz").hidden = !H.aiSirasi(k).length;
    burst(); fanfare();
    $("party").hidden = false;
  }
  $("partyCiz").addEventListener("click", function () {
    $("party").hidden = true; var k = partyKitap; kitap = null;
    renderRaf(); var kk = H.bul(data, k.id) || k; okuyucuAc(kk); aiBaslat(kk, H.aiSirasi(kk));
  });
  $("partyOku").addEventListener("click", function () {
    $("party").hidden = true; var k = partyKitap; kitap = null;
    renderRaf(); okuyucuAc(H.bul(data, k.id) || k);
  });
  function burst() {
    var b = $("burst"); b.textContent = "";
    var glyphs = ["★", "✦", "✧", "•"], colors = ["var(--star)", "var(--aurora)", "var(--nova)", "var(--sky)", "var(--coral)"];
    for (var i = 0; i < 26; i++) {
      var s = el("span", null, glyphs[i % glyphs.length]);
      var a = (i / 26) * Math.PI * 2, r = 120 + Math.random() * 180;
      s.style.setProperty("--x", Math.round(Math.cos(a) * r) + "px");
      s.style.setProperty("--y", Math.round(Math.sin(a) * r) + "px");
      s.style.color = colors[i % colors.length];
      b.appendChild(s);
    }
  }
  function fanfare() {
    try {
      var actx = new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784, 1046].forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.12;
        o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.start(t); o.stop(t + 0.4);
      });
      setTimeout(function () { try { actx.close(); } catch (e) {} }, 1500);
    } catch (e) {}
  }

  /* ---------------- gezinme ---------------- */
  function rafaDon() {
    if (novaAktif()) K.bitir("dugme");
    if (duzenle && kitap) metinKaydet(true);
    try { speechSynthesis.cancel(); } catch (e) {}
    $("secici").hidden = true; $("cizimKatman").hidden = true;
    $("party").hidden = true; duzeltKapat(true);
    kitap = null; okunan = null;
    renderRaf(); show("raf");
  }

  /* ---------------- Nova çizsin (yapay zekâ resimleri) ---------------- */
  function aiGiris() { return !!(B && B.enabled && B.session() && B.idToken); }
  var aiIs = null;
  function aiIstek(govde) {
    return B.idToken().then(function (id) {
      return fetch(WORKER + "/resim", { method: "POST", headers: { Authorization: "Bearer " + id, "Content-Type": "application/json" }, body: JSON.stringify(govde), cache: "no-store" });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { durum: r.status, j: j }; });
    }, function () { return { durum: 0, j: {} }; });
  }
  function aiYaz(t) { $("aiDurum").textContent = t; }
  function aiOnizle(v) {
    var o = $("aiOnizleme"); o.textContent = "";
    if (v) { var im = el("img"); im.alt = ""; im.src = v; o.appendChild(im); } else o.appendChild(el("span", "ai-firca", "🖌️"));
  }
  /* nolar: çizilecek sayfa numaraları (sırayla). Bitince atölye/okuyucu yenilenir. */
  function aiBaslat(k, nolar) {
    if (aiIs || !k || !nolar || !nolar.length) return;
    if (duzenle) metinKaydet(true);
    if (!aiGiris()) {
      var m = B && B.enabled ? H.aiHata(401, {}) : "Nova'nın çizmesi için Gülce Hub girişi gerekir. Şimdilik kendin çiz ya da seç.";
      if ($("atolye").classList.contains("on")) novaNot(m, "err"); else alert(m);
      return;
    }
    if (novaAktif()) K.bitir("dugme");
    /* pencereli çizim aynı sayfaları arka plan kuyruğundan alır; arka planda o an çizilen sayfa tekrar çizilmez */
    arka.kuyruk = arka.kuyruk.filter(function (x) { return x.id !== k.id || nolar.indexOf(x.no) < 0; });
    if (arka.calisan && arka.calisan.id === k.id) nolar = nolar.filter(function (n) { return n !== arka.calisan.no; });
    if (!nolar.length) return;
    aiIs = { k: k, nolar: nolar.slice(), i: 0, dur: false, cizilen: 0, hatalar: [] };
    $("aiBaslik").textContent = "✨ Nova çiziyor";
    $("aiDur").hidden = false; $("aiTamam").hidden = true;
    $("aiBar").style.width = "0%";
    aiOnizle(null);
    $("aiKatman").hidden = false;
    aiSonraki();
  }
  /* Tek sayfa çizimi (pencereli akış ve arka plan ortak). Sonuç: { v } (çizildi), { hata, dur } ya da {} (sayfa yok).
     dur: giriş, sınır, ağ ya da eski Worker; sıradakiler de olmaz. */
  function sayfaCiz(k, sno) {
    var metin = k.sayfalar[sno - 1] && k.sayfalar[sno - 1].metin;
    if (!metin) return Promise.resolve({});
    var kunyeI = k.kunye && k.kunye.i;
    return Promise.all(H.aiReferans(k, sno).map(cizimAl)).then(function (refs) {
      return aiIstek(H.aiGovde(k, sno, refs.filter(Boolean)));
    }).then(function (x) {
      var hata = H.aiHata(x.durum, x.j);
      if (hata) return { hata: hata, dur: !x.durum || x.durum === 401 || x.durum === 429 || x.durum === 404 };
      return kucult(x.j.resim, 768, 576, RESIM_UST).then(function (v) {
        if (!v) return { hata: H.aiHata(500, {}) };
        k = taze(k); if (!k) return {};
        /* bu arada düzeltmeyle değişen künyenin üstüne yazma */
        if ((k.kunye && k.kunye.i) === kunyeI) H.kunyeKoy(k, x.j.kunye);
        /* çizim sürerken sayfa silindi/taşındıysa resim yazısı aynı olan sayfaya gider; yoksa atılır
           (yazı değiştiyse yeni yazı için ayrıca planlanır) */
        if (!k.sayfalar[sno - 1] || k.sayfalar[sno - 1].metin !== metin) {
          var bul = 0;
          k.sayfalar.forEach(function (x, i) { if (!bul && x.metin === metin) bul = i + 1; });
          if (!bul) return {};
          sno = bul;
        }
        var s = k.sayfalar[sno - 1], eski = s && s.resim, anahtar = H.cizimAnahtari(k.id, sno);
        if (!s) return {};
        /* çizim sürerken sayfa elle çizildi ya da bankadan seçildiyse dokunma */
        if (eski && !eski.ai) return {};
        cizimOnbellek[anahtar] = v;
        Depo.koy(anahtar, v);
        if (eski && eski.tur === "cizim" && eski.anahtar !== anahtar) { geriTemizle(eski.anahtar); Depo.sil(eski.anahtar); buluttanSil(eski.anahtar); delete cizimOnbellek[eski.anahtar]; }
        H.resimKoy(k, sno, { tur: "cizim", anahtar: anahtar, ai: true });
        save();
        bulutaKoy(anahtar, v);
        return (sno === 1 ? kapakYenile(k) : Promise.resolve()).then(function () { return { v: v }; });
      });
    }).catch(function () { return { hata: H.aiHata(500, {}) }; });
  }
  function aiSonraki() {
    var is = aiIs, k = is.k, n = is.nolar.length;
    if (is.dur || is.i >= n) { aiBitir(); return; }
    var sno = is.nolar[is.i];
    if (!k.sayfalar[sno - 1] || !k.sayfalar[sno - 1].metin) { is.i++; aiSonraki(); return; }
    aiYaz((n > 1 ? (is.i + 1) + "/" + n + " · " : "") + "Sayfa " + sno + " çiziliyor…");
    $("aiBar").style.width = Math.round(100 * (is.i + 0.15) / n) + "%";
    sayfaCiz(k, sno).then(function (r) {
      if (r.hata) { is.hatalar.push({ no: sno, mesaj: r.hata }); if (r.dur) is.dur = true; }
      else if (r.v) { is.cizilen++; aiOnizle(r.v); }
      is.i++;
      $("aiBar").style.width = Math.round(100 * is.i / n) + "%";
      aiSonraki();
    });
  }

  /* ---------------- arka planda çizim (Nova sayfa yazdıkça) ----------------
     Kurucu isteği: Nova'yla yazılan her sayfanın resmi, sayfa yazılınca arka planda çizilsin; hikâye bitince kalanlar da.
     Sayfa yazılınca ARKA_BEKLE kadar beklenir (Nova aynı sayfayı düzeltirse süre baştan); sonra kuyruğa girer, tek tek
     çizilir. Pencere açılmaz, Nova konuşmayı sürdürür. Elle çizilmiş/seçilmiş resme dokunulmaz. Giriş/sınır/ağ hatasında
     arka plan çizimi o oturumda durur, not düşer; ✨ düğmesi her zaman kalır. */
  var ARKA_BEKLE = 6000;
  var arka = { kuyruk: [], calisan: null, zaman: {}, durdu: false };
  /* renderRaf kaydı depodan yeniden okur: kuyruk kitap kimliği tutar, çizimden önce ve sonra güncel nesne alınır */
  function taze(k) {
    if (!k) return null;
    if (data.kitaplar.indexOf(k) >= 0) return k;
    for (var i = 0; i < data.kitaplar.length; i++) if (data.kitaplar[i].id === k.id) return data.kitaplar[i];
    return null;
  }
  function arkaGerek(k, sno) {
    var s = k && k.sayfalar[sno - 1];
    return !!(s && s.metin && (!s.resim || (H.aiMi(s) && s.resim.eski)));
  }
  function arkaPlanla(k, sno, hemen) {
    if (!k || arka.durdu || !aiGiris()) return;
    var a = k.id + ":" + sno;
    clearTimeout(arka.zaman[a]);
    arka.zaman[a] = setTimeout(function () {
      delete arka.zaman[a];
      if (!arka.kuyruk.some(function (x) { return x.id === k.id && x.no === sno; })) arka.kuyruk.push({ id: k.id, no: sno });
      arkaYurut();
    }, hemen ? 300 : ARKA_BEKLE);
  }
  function arkaKalan(k) { esitPlanla(k); if (k) H.aiSirasi(k).forEach(function (n) { arkaPlanla(k, n, true); }); }
  function arkaYurut() {
    if (arka.calisan || aiIs) { arkaGoster(); return; }
    var x = arka.kuyruk.shift();
    if (!x) { arkaGoster(); return; }
    var k = taze({ id: x.id });
    if (!k || (x.esit ? H.esitSirasi(k).indexOf(x.no) < 0 : !arkaGerek(k, x.no))) { arkaYurut(); return; }
    /* Gülce tam bu sayfayı değiştiriyor: bitince */
    if (x.esit && duz && duz.calisiyor && duz.k.id === x.id && duz.sno === x.no) { setTimeout(function () { esitPlanla(taze({ id: x.id })); }, 4000); return; }
    arka.calisan = x; arkaGoster();
    (x.esit ? sayfaEsitle(k, x.no) : sayfaCiz(k, x.no)).then(function (r) {
      arka.calisan = null;
      if (x.esit && r.v && okunan && okunan.id === x.id && okuNo === x.no && $("okuyucu").classList.contains("on")) okuCiz();
      if (r.hata && r.dur) { arka.durdu = true; arka.kuyruk = []; if (kitap && kitap.id === x.id) novaNot(r.hata, "err"); }
      if (kitap && kitap.id === x.id && $("atolye").classList.contains("on")) {
        if (duzenle) renderSekmeler(); else renderAtolye();
      } else if ($("raf").classList.contains("on")) renderRaf();
      arkaYurut();
    });
  }
  function arkaGoster() {
    var e = $("arkaDurum"); if (!e) return;
    var id = kitap && kitap.id, simdi = arka.calisan && arka.calisan.id === id;
    var kalan = id ? arka.kuyruk.filter(function (x) { return x.id === id; }).length + (simdi ? 1 : 0) : 0;
    e.hidden = !kalan;
    if (kalan) {
      e.textContent = "🖌️ Nova resim çiziyor" + (simdi ? ": sayfa " + arka.calisan.no : "") + ((simdi ? kalan - 1 : kalan) > 0 ? " (" + (simdi ? kalan - 1 : kalan) + " sayfa sırada)" : "") + "…";
    }
  }
  function aiBitir() {
    var is = aiIs;
    $("aiDur").hidden = true; $("aiTamam").hidden = false;
    $("aiBaslik").textContent = is.hatalar.length ? (is.cizilen ? "✨ Bazı resimler hazır" : "Nova çizemedi") : "✨ Resimler hazır!";
    var t = is.cizilen ? is.cizilen + " resim çizildi." : "";
    if (is.hatalar.length) t += (t ? " " : "") + is.hatalar[is.hatalar.length - 1].mesaj + (is.hatalar.length > 1 || is.cizilen ? " (Çizilemeyen sayfa: " + is.hatalar.map(function (h) { return h.no; }).join(", ") + ")" : "");
    else if (is.dur && is.i < is.nolar.length) t += " Kalan sayfaları sonra çizdirebilirsin.";
    aiYaz(t);
    try { $("aiTamam").focus(); } catch (e) {}
  }
  $("aiDur").addEventListener("click", function () { if (aiIs) { aiIs.dur = true; aiYaz("Bu sayfa bitince duracak…"); } });
  $("aiTamam").addEventListener("click", function () {
    $("aiKatman").hidden = true; aiIs = null;
    setTimeout(arkaYurut, 0);
    if ($("atolye").classList.contains("on") && kitap) renderAtolye();
    else if ($("okuyucu").classList.contains("on") && okunan) okuCiz();
  });
  $("aiBtn").addEventListener("click", function () { if (kitap && sayfa()) aiBaslat(kitap, [no]); });
  $("aiHepsiBtn").addEventListener("click", function () { if (kitap) aiBaslat(kitap, H.aiSirasi(kitap)); });
  $("okuDuzenle").addEventListener("click", function () {
    var k = okunan; if (!k) return;
    try { speechSynthesis.cancel(); } catch (e) {}
    okunan = null; atolyeAc(k, false);
  });

  /* ---------------- resmi değiştir (Nova'nın çizdiği resme "şurasını değiştir") ----------------
     Kurucu isteği (15 Ara): kitap bitince Gülce her AI resmi için "şurasını değiştir" diyebilsin. Panel: büyük önizleme, metin
     kutusu (🎤 Türkçe konuşma tanıma, shared/mic.js), hazır öneri çipleri, "✨ Değiştir". Worker /resim duzelt: isteği önce metin
     modeli değerlendirir (uygun değilse 422 istek-uygun-degil, sayaç artmaz), sonra resim modeli düzeltilecek resmi (ilk görsel)
     ve komşu AI sayfalarını (H.aiKomsular) alır. Yeni resim sayfaCiz'deki gibi küçültülür, Depo'ya, buluta, 1. sayfaysa kapağa.
     Eskisine dön (tek adım): eski resim bu cihazda Depo'da kalır, "geri:<yeni anahtar>" kaydı eski anahtarı tutar; buluttan
     silinir (veli yeni resmi görür). Geri dönünce eski resim buluta yeniden yüklenir, yenisi silinir. Resim başka yolla atılırsa
     (yeniden çiz, elle çiz, seç, sayfa/kitap silme) geri kaydı ve eski resim de silinir (geriTemizle). */
  var DUZELT_SURE = 120000;
  var duz = null, duzMic = null;
  function geriAnahtari(a) { return "geri:" + a; }
  function kunyeAnahtari(a) { return "kunye:" + a; }
  function grupAnahtari(a) { return "grup:" + a; }
  /* Sayfanın AI resmini değiştirilmiş hâliyle değiştirir (tek adım geri kaydıyla). Dönüş: yeni anahtar */
  function resimDegistir(k, sno, v, istek) {
    var s = k.sayfalar[sno - 1], eskiAnahtar = s.resim.anahtar, anahtar = H.cizimAnahtari(k.id, sno);
    if (anahtar === eskiAnahtar) anahtar += "x";
    cizimOnbellek[anahtar] = v;
    Depo.koy(anahtar, v);
    /* tek adım geri: önceki geri kaydı (ve onun eski resmi) atılır, şimdiki resim "eskisi" olur */
    geriTemizle(eskiAnahtar);
    Depo.koy(geriAnahtari(anahtar), eskiAnahtar);
    buluttanSil(eskiAnahtar);
    H.resimKoy(k, sno, { tur: "cizim", anahtar: anahtar, ai: true, istekler: H.istekEkle(s.resim, istek) });
    save();
    bulutaKoy(anahtar, v);
    return anahtar;
  }
  /* ---- karakter görünümü değişince öbür sayfalar ----
     Kurucu isteği (27 Ara): "Tuna'nın saçı siyah olsun" denince künye güncellenir, Tuna'nın göründüğü öbür AI resimleri de arka
     planda tek tek düzeltilir. İşaret (resim.esit) kayıtta durur: uygulama kapanırsa kitap açılınca kalan sayfalar sürer.
     Eskisine dön: aynı değişikliğin öbür sayfaları da (grup kaydı) geri alınır, sıradakiler iptal olur. */
  function esitPlanla(k) {
    if (!k || arka.durdu || !aiGiris()) return;
    H.esitSirasi(k).forEach(function (n) {
      if (!arka.kuyruk.some(function (x) { return x.esit && x.id === k.id && x.no === n; }) &&
        !(arka.calisan && arka.calisan.esit && arka.calisan.id === k.id && arka.calisan.no === n)) arka.kuyruk.push({ id: k.id, no: n, esit: true });
    });
    setTimeout(arkaYurut, 0);
  }
  function sayfaEsitle(k, sno) {
    var s = k.sayfalar[sno - 1], es = s && s.resim && s.resim.esit;
    if (!es) return Promise.resolve({});
    var eskiAnahtar = s.resim.anahtar, metin = s.metin;
    function birak(kitapT) { var y = kitapT && kitapT.sayfalar[sno - 1]; if (y && y.resim && y.resim.anahtar === eskiAnahtar) { delete y.resim.esit; save(); } }
    return Promise.all([cizimAl(eskiAnahtar), es.ref ? cizimAl(es.ref) : null]).then(function (g) {
      if (!g[0]) { birak(taze(k)); return {}; }
      return (g[0].length <= 270000 ? Promise.resolve(g[0]) : kucult(g[0], 768, 576, 270000)).then(function (v0) {
        return aiIstek(H.aiGovde(k, sno, g[1] ? [g[1]] : [], { esitle: es.kimler, resim: v0 || "" }));
      }).then(function (y) {
        var hata = H.aiHata(y.durum, y.j, true), dur = !y.durum || y.durum === 401 || y.durum === 429;
        if (hata) { if (!dur) birak(taze(k)); return { hata: hata, dur: dur }; }
        return kucult(y.j.resim, 768, 576, RESIM_UST).then(function (v) {
          k = taze(k); var t = k && k.sayfalar[sno - 1];
          /* bu arada geri alındı (işaret silindi), sayfa değişti ya da yeniden çizildi: dokunma */
          if (!v || !t || t.metin !== metin || !t.resim || t.resim.anahtar !== eskiAnahtar || !t.resim.esit) return {};
          var anahtar = resimDegistir(k, sno, v, "Karakterin görünümü bütün sayfalarda aynı olsun");
          var grup = es.ref && k.sayfalar.some(function (z) { return z.resim && z.resim.anahtar === es.ref; }) ?
            Depo.al(grupAnahtari(es.ref)).then(function (l) { return Depo.koy(grupAnahtari(es.ref), (l ? l + "|" : "") + anahtar); }) : null;
          return Promise.all([grup, sno === 1 ? kapakYenile(k) : null]).then(function () { return { v: v }; });
        });
      });
    }).catch(function () { return { hata: H.aiHata(500, {}) }; });
  }
  /* ref resmindeki değişiklik geri alınınca: sıradaki sayfaların işareti silinir, güncellenmiş sayfalar eski resmine döner */
  function grupGeri(k, ref) {
    k.sayfalar.forEach(function (s) { if (s.resim && s.resim.esit && s.resim.esit.ref === ref) delete s.resim.esit; });
    return Depo.al(grupAnahtari(ref)).then(function (l) {
      Depo.sil(grupAnahtari(ref));
      return (l ? l.split("|") : []).reduce(function (soz, a) {
        return soz.then(function () {
          return Depo.al(geriAnahtari(a)).then(function (o) { return o ? cizimAl(o).then(function (v) { return [o, v]; }) : null; }).then(function (x) {
            if (!x || !x[1]) return;
            for (var i = 0; i < k.sayfalar.length; i++) {
              var s = k.sayfalar[i];
              if (!s.resim || s.resim.anahtar !== a) continue;
              H.resimKoy(k, i + 1, { tur: "cizim", anahtar: x[0], ai: true, eski: s.resim.eski, istekler: H.istekGeri(s.resim) });
              bulutaKoy(x[0], x[1]);
              Depo.sil(geriAnahtari(a)); Depo.sil(a); buluttanSil(a); delete cizimOnbellek[a];
              if (i === 0) return kapakYenile(k);
            }
          });
        });
      }, Promise.resolve());
    }).then(save);
  }
  function geriTemizle(a) {
    if (!a) return;
    Depo.al(geriAnahtari(a)).then(function (o) {
      if (typeof o === "string" && o && o !== a) { Depo.sil(o); delete cizimOnbellek[o]; }
      Depo.sil(geriAnahtari(a)); Depo.sil(kunyeAnahtari(a)); Depo.sil(grupAnahtari(a));
    });
  }
  function duzeltDurum(t, tur) { var e = $("duzeltDurum"); e.textContent = t || ""; e.className = "duzelt-durum" + (tur ? " " + tur : ""); }
  function duzeltCipler(liste) {
    var box = $("duzeltCipler"); box.textContent = "";
    liste.forEach(function (t) {
      var b = el("button", "cip", t); b.type = "button";
      b.addEventListener("click", function () {
        if (duz && duz.calisiyor) return;
        $("duzeltGir").value = t; duzeltDurum("");
        try { var g = $("duzeltGir"); g.focus(); g.setSelectionRange(t.length, t.length); } catch (e) {}
      });
      box.appendChild(b);
    });
  }
  function duzeltOnizle(v) {
    var o = $("duzeltOnizleme"); o.textContent = "";
    if (v) { var im = el("img"); im.alt = "Değiştirilecek resim"; im.src = v; o.appendChild(im); }
    else o.appendChild(el("span", "resim-bos", "Resim yükleniyor…"));
  }
  function duzeltKilit(on) {
    duz.calisiyor = on;
    $("duzeltKatman").classList.toggle("calisiyor", on);
    $("duzeltGir").disabled = on;
    ["duzeltBtn", "duzeltGeri", "duzeltKapat", "duzeltMic"].forEach(function (id) { $(id).disabled = on; });
    Array.prototype.forEach.call($("duzeltCipler").children, function (b) { b.disabled = on; });
  }
  /* Sayfadaki güncel AI resmi (yoksa null) */
  function duzeltSayfa() {
    if (!duz) return null;
    var k = taze(duz.k), s = k && k.sayfalar[duz.sno - 1];
    return s && H.duzeltilebilir(s) ? { k: k, s: s } : null;
  }
  function duzeltGeriGoster() {
    var x = duzeltSayfa();
    $("duzeltGeri").hidden = true;
    if (!x) return;
    var a = x.s.resim.anahtar;
    Depo.al(geriAnahtari(a)).then(function (o) {
      var y = duzeltSayfa();
      $("duzeltGeri").hidden = !(o && y && y.s.resim.anahtar === a);
    });
  }
  function duzeltAc(k, sno) {
    if (!k || !H.duzeltilebilir(k.sayfalar[sno - 1])) return;
    if (duzenle) metinKaydet(true);
    if (novaAktif()) K.bitir("dugme");
    try { speechSynthesis.cancel(); } catch (e) {}
    duz = { k: k, sno: sno, calisiyor: false };
    $("duzeltBaslik").textContent = "✏️ Sayfa " + sno + " resmini değiştir";
    $("duzeltGir").value = "";
    duzeltDurum(aiGiris() ? "" : (B && B.enabled ? H.aiHata(401, {}) : "Nova'nın çizmesi için Gülce Hub girişi gerekir."), aiGiris() ? "" : "err");
    duzeltCipler(H.DUZELT_CIP);
    duzeltKilit(false);
    duzeltOnizle(null);
    var a = k.sayfalar[sno - 1].resim.anahtar;
    cizimAl(a).then(function (v) { if (duz && duz.k === k && duz.sno === sno) duzeltOnizle(v || (sno === 1 && k.kapak) || null); });
    duzeltGeriGoster();
    $("duzeltKatman").hidden = false;
    if (!duzMic && window.GulceMic) {
      duzMic = window.GulceMic.create($("duzeltMic"), {
        lang: "tr-TR",
        onText: function (t) { if (t) $("duzeltGir").value = t.slice(0, H.DUZELT_UST); },
        onSend: function (t) { $("duzeltGir").value = String(t || "").slice(0, H.DUZELT_UST); duzeltDurum("Yazdım! Doğruysa ✨ Değiştir'e dokun."); },
        onState: function (st) { if (st === "dinliyor") duzeltDurum("🎤 Dinliyorum, söyle…"); },
        onHint: function (c, m) { duzeltDurum(m || ""); }
      });
    }
    if (!window.GulceMic || !window.GulceMic.supported) $("duzeltMic").hidden = true;
    try { $("duzeltGir").focus(); } catch (e) {}
  }
  function duzeltKapat(zorla) {
    if (!duz) { $("duzeltKatman").hidden = true; return; }
    if (duz.calisiyor && !zorla) return;
    if (duzMic) duzMic.cancel();
    $("duzeltKatman").hidden = true;
    duz = null;
    if ($("atolye").classList.contains("on") && kitap) renderAtolye();
    else if ($("okuyucu").classList.contains("on") && okunan) okuCiz();
  }
  /* Ekrandaki atölye/okuyucuyu yeni resimle tazeler (panel açık kalır) */
  function duzeltArkaTazele() {
    if ($("atolye").classList.contains("on") && kitap) renderAtolye();
    else if ($("okuyucu").classList.contains("on") && okunan) okuCiz();
  }
  function duzeltGonder() {
    if (!duz || duz.calisiyor) return;
    var x = duzeltSayfa();
    if (!x) { duzeltDurum("Bu sayfanın resmi değişmiş. Paneli kapatıp yeniden aç.", "err"); return; }
    var istek = H.duzeltIstek($("duzeltGir").value);
    if (!istek) { duzeltDurum("Önce neyi değiştireceğimizi yaz ya da 🎤 ile söyle.", "err"); try { $("duzeltGir").focus(); } catch (e) {} return; }
    if (!aiGiris()) { duzeltDurum(B && B.enabled ? H.aiHata(401, {}) : "Nova'nın çizmesi için Gülce Hub girişi gerekir.", "err"); return; }
    if (duzMic) duzMic.cancel();
    if (arka.calisan && arka.calisan.id === x.k.id && arka.calisan.no === duz.sno) { duzeltDurum("Nova bu sayfayı şu an güncelliyor. Birkaç saniye sonra yeniden dokun.", "err"); return; }
    var is = duz, k = x.k, sno = is.sno, eskiAnahtar = x.s.resim.anahtar, metin = x.s.metin, onceki = x.s.resim.istekler || [];
    duzeltKilit(true);
    duzeltDurum("🖌️ Nova değiştiriyor…");
    var sure = new Promise(function (coz) { setTimeout(function () { coz({ durum: 0, j: {}, sure: true }); }, DUZELT_SURE); });
    cizimAl(eskiAnahtar).then(function (v) {
      if (!v) return { yok: true };
      return (v.length <= 270000 ? Promise.resolve(v) : kucult(v, 768, 576, 270000)).then(function (eskiVeri) {
        if (!eskiVeri) return { yok: true };
        return Promise.all(H.aiKomsular(k, sno).map(cizimAl)).then(function (refs) {
          return Promise.race([aiIstek(H.aiGovde(k, sno, refs.filter(Boolean), { istek: istek, resim: eskiVeri, onceki: onceki })), sure]);
        });
      });
    }).then(function (y) {
      if (y.yok) return { hata: "Bu resim bu cihazda bulunamadı. Nova sayfayı yeniden çizebilir." };
      var hata = H.aiHata(y.durum, y.j, true);
      if (hata) return { hata: hata, uygunDegil: hata === H.UYGUN_DEGIL };
      return kucult(y.j.resim, 768, 576, RESIM_UST).then(function (v) {
        if (!v) return { hata: H.aiHata(500, {}) };
        k = taze(k); var s = k && k.sayfalar[sno - 1];
        /* çizim sürerken sayfa silindi, taşındı, yazısı ya da resmi değiştiyse dokunma */
        if (!s || s.metin !== metin || !s.resim || s.resim.anahtar !== eskiAnahtar) return { hata: "Bu sayfa bu arada değişti; yeni resmi koymadım." };
        var eskiKunye = k.kunye;
        H.kunyeKoy(k, y.j.kunye);
        var bekleyen = s.resim.esit, anahtar = resimDegistir(k, sno, v, istek);
        if (bekleyen) k.sayfalar[sno - 1].resim.esit = bekleyen; /* bu sayfanın sırası gelmemiş eşitlemesi kaybolmasın */
        /* karakterin kalıcı görünümü değiştiyse eski künye de saklanır (eskisine dön onu da geri alır) */
        if (eskiKunye) Depo.koy(kunyeAnahtari(anahtar), JSON.stringify(eskiKunye));
        var obur = H.esitIsaretle(k, sno, y.j.esitle, anahtar);
        save();
        esitPlanla(k);
        return (sno === 1 ? kapakYenile(k) : Promise.resolve()).then(function () { return { v: v, obur: obur }; });
      });
    }).catch(function () { return { hata: H.aiHata(500, {}) }; }).then(function (r) {
      if (duz !== is) return; /* panel kapatıldı */
      duzeltKilit(false);
      if (r.v) {
        duzeltOnizle(r.v);
        $("duzeltGir").value = "";
        duzeltCipler(H.DUZELT_CIP);
        if (r.obur && r.obur.length) duzeltDurum("✨ Oldu! Aynı görünsün diye " + (r.obur.length > 1 ? r.obur.join(", ") + ". sayfaları" : r.obur[0] + ". sayfayı") + " da güncelliyorum. Beğenmediysen ↩️ Eskisine dön.", "ok");
        else duzeltDurum("✨ Oldu! Başka bir şey de değiştirebilirsin. Beğenmediysen ↩️ Eskisine dön.", "ok");
        duzeltGeriGoster();
        duzeltArkaTazele();
      } else {
        duzeltDurum(r.hata, "err");
        if (r.uygunDegil) duzeltCipler(H.DUZELT_BASKA);
      }
    });
  }
  /* Eskisine dön: geri kaydındaki eski resim yerine konur, yenisi silinir (tek adım) */
  function duzeltGeriAl() {
    if (!duz || duz.calisiyor) return;
    var x = duzeltSayfa(); if (!x) return;
    var is = duz, k = x.k, sno = is.sno, simdiki = x.s.resim.anahtar;
    duzeltKilit(true);
    Promise.all([Depo.al(geriAnahtari(simdiki)), Depo.al(kunyeAnahtari(simdiki))]).then(function (g) {
      var onceki = g[0], eskiKunye = null;
      try { eskiKunye = JSON.parse(g[1] || "null"); } catch (e) {}
      if (!onceki) return { hata: "Eski resim bu cihazda yok." };
      return cizimAl(onceki).then(function (v) {
        if (!v) { Depo.sil(geriAnahtari(simdiki)); return { hata: "Eski resim bu cihazda bulunamadı." }; }
        k = taze(k); var s = k && k.sayfalar[sno - 1];
        if (!s || !s.resim || s.resim.anahtar !== simdiki) return { hata: "Bu sayfa bu arada değişti." };
        H.resimKoy(k, sno, { tur: "cizim", anahtar: onceki, ai: true, istekler: H.istekGeri(s.resim) });
        H.kunyeKoy(k, eskiKunye);
        var grup = grupGeri(k, simdiki);
        save();
        bulutaKoy(onceki, v);
        Depo.sil(geriAnahtari(simdiki)); Depo.sil(kunyeAnahtari(simdiki)); Depo.sil(simdiki); buluttanSil(simdiki); delete cizimOnbellek[simdiki];
        return grup.then(function () { return sno === 1 ? kapakYenile(k) : null; }).then(function () { return { v: v }; });
      });
    }).catch(function () { return { hata: "Eski resme dönülemedi." }; }).then(function (r) {
      if (duz !== is) return;
      duzeltKilit(false);
      if (r.v) { duzeltOnizle(r.v); duzeltDurum("↩️ Eski resim geri geldi.", "ok"); duzeltArkaTazele(); }
      else duzeltDurum(r.hata, "err");
      duzeltGeriGoster();
    });
  }
  $("resimDegistirBtn").addEventListener("click", function () { if (kitap && sayfa()) duzeltAc(kitap, no); });
  $("duzeltBtn").addEventListener("click", duzeltGonder);
  $("duzeltGeri").addEventListener("click", duzeltGeriAl);
  $("duzeltKapat").addEventListener("click", function () { duzeltKapat(false); });
  $("duzeltGir").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); duzeltGonder(); } });
  $("duzeltGir").addEventListener("input", function () { if (duz && !duz.calisiyor) duzeltDurum(""); });

  /* ---------------- uygulama içi onay penceresi ---------------- */
  var onayIs = null;
  function onay(o, evet) {
    onayIs = evet;
    $("onayBaslik").textContent = o.baslik; $("onayYazi").textContent = o.yazi || "";
    $("onayEvet").textContent = o.evet || "Sil";
    $("onayKatman").hidden = false;
    try { $("onayHayir").focus(); } catch (e) {}
  }
  $("onayHayir").addEventListener("click", function () { $("onayKatman").hidden = true; onayIs = null; });
  $("onayEvet").addEventListener("click", function () { var f = onayIs; $("onayKatman").hidden = true; onayIs = null; if (f) f(); });

  /* ---------------- bulut resim denkleştirme (açılışta bir kez) ---------------- */
  function bulutDenklestir() {
    if (!BULUT_RESIM || !B.session() || B.profile() !== "gulce") return;
    B.hikayeResim.liste().then(function (uzak) {
      if (!uzak) return;
      var kayit = H.oku(G.store.get(H.KEY, null));
      var kullanilan = {}, kitapVar = {}, silinen = {}, uzakta = {};
      kayit.kitaplar.forEach(function (k) { kitapVar[k.id] = 1; H.cizimler(k).forEach(function (a) { kullanilan[a] = 1; }); });
      kayit.silinen.forEach(function (x) { silinen[x.id] = 1; });
      uzak.forEach(function (x) {
        uzakta[x.anahtar] = 1;
        /* silinmiş kitabın ya da bu cihazda bilinen kitapta artık kullanılmayan resmin belgesi silinir; bilinmeyen kitaba dokunulmaz */
        if (silinen[x.kitap] || (kitapVar[x.kitap] && !kullanilan[x.anahtar])) B.hikayeResim.sil(x.anahtar);
      });
      var yukle = Object.keys(kullanilan).filter(function (a) { return !uzakta[a]; }).slice(0, 24);
      yukle.reduce(function (p, a) {
        return p.then(function () { return Depo.al(a); }).then(function (v) {
          if (!v) return;
          return (v.length <= RESIM_UST ? Promise.resolve(v) : kucult(v, 768, 576, RESIM_UST)).then(function (x) { if (x) return B.hikayeResim.yukle(a, x); });
        });
      }, Promise.resolve()).catch(function () {});
    });
  }
  setTimeout(bulutDenklestir, 4000);

  if (K) {
    K.durumYukle();
    K.izinDurumu(function (st) { izinKapali = st === "denied"; });
  }

  /* ---------------- yükleme ---------------- */
  var bankaSoz = null;
  function bankaYukle() {
    return bankaSoz || (bankaSoz = fetch("content/resimler.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (b) {
        banka = { resimler: (b.resimler || []).filter(function (r) { return r && r.id; }), etiketler: b.etiketler || [] };
        bankaBy = {}; banka.resimler.forEach(function (r) { bankaBy[r.id] = r; });
        sozcukler = null;
        return banka;
      })
      .catch(function () { bankaSoz = null; $("seciliKunye").textContent = "Resimler yüklenemedi. İnternete bağlanıp yeniden dene."; return banka; }));
  }
  bankaYukle();
  renderRaf();
  addEventListener("pageshow", function (e) { if (e.persisted && $("raf").classList.contains("on")) renderRaf(); });

  /* Deneme kancası (yalnız tarayıcı denetimi için): sahte araç çağrısı, Nova olmadan */
  window.GulceHikayeDeneme = {
    arac: function (ad, args) { return aracCagrisi({ ad: ad, args: args || {} }, { kitap: kitap, durum: H.yeniDurum() }); },
    ac: function (id) { var k = H.bul(data, id); if (k) { if (k.bitti) okuyucuAc(k); else atolyeAc(k, false); } return !!k; },
    seciciAc: seciciAc, cizimAc: cizimAc, rafaDon: rafaDon,
    ai: function () { if (kitap) aiBaslat(kitap, H.aiSirasi(kitap)); else if (okunan) aiBaslat(okunan, H.aiSirasi(okunan)); },
    duzenle: function (id) { var k = H.bul(data, id); if (k) atolyeAc(k, false); return !!k; },
    sil: function (id) { var k = H.bul(data, id); if (k) kitabiSil(k); return !!k; },
    duzelt: function (sno) { var k = kitap || okunan; if (k) duzeltAc(k, sno || no); return !!duz; }
  };
  G.registerSW("../sw.js");
})();
