/* Okuma köşesi: İngilizce resimli hikâyeler (resim, İngilizce metin; Gülce sesli okur, Captain Nova dinler).
   İçerik: content/hikayeler.json; Global Storybooks (scripts/okuma-indir.py, id 0001-0342), Book Dash (scripts/okuma-bookdash.py,
   bdNN) ve African Storybook (scripts/okuma-asb.py, asNN). Resimler content/<id>/NN.webp; sayfada "ar" varsa resim yatay
   (en/boy oranı; Book Dash çift sayfa ~2), okuyucu o sayfada resmi üste, metni alta koyar. Kayıtlı ses yok.
   Raf kaydırmasız: seviye sekmeleri ve ekrana sığan kadar kitap (rafSayfala); fazlası ‹ › ya da yana kaydırmayla.
   İlerleme: Gulce.store "gulce.okuma" → { sessions: [{date, time, story, title, level, pages, secs}],
   stories: { <id>: { reads, last, page } }, trAcik, trNova }. Bir hikâyeyi "Bitti" ile bitirmek bir oturumdur.
   Nova ile sesli okuma hikâye kartına dokununca kendiliğinden başlar (ses ve mikrofon bu dokunuşun içinde açılır;
   düğme yok). Hikâyeden çıkınca, rafa dönünce ya da sekme gizlenince oturum kapanır, süre sayımı durur. Nova gelemezse
   (girişsiz, günlük süre dolmuş, mikrofon izni yok, internet yok) sayfalar yine okunur; kısa bir not nedenini söyler.
   Gülce sayfayı kendi sesiyle okur, Captain Nova (Gemini Live; Captain Nova Konuşma Atölyesi'nin oturum motoru
   konusma/oturum.js) dinler, takıldığı kelimeyi söyler, sayfa sonunda kısa över. Talimat konusma/talimat.js okumaTalimati;
   sayfa değişince yeni metin modele bağlam notu olarak gider (clientContent). Sayfa doğru okununca Nova "Great! Next page!" der ve
   sonraki_sayfa aracını çağırır (Gemini Live function calling); ileri düğmesi parlar, sayfayı Gülce çevirir (aracCagrisi).
   Türkçesi (hikayeler.json "tr") İngilizcenin altında küçük ve soluk: sesli okumada varsayılan açık (trNova), normal okumada
   "Türkçesi" anahtarıyla (trAcik). Türkçe metin Nova'ya gitmez. Gülce'nin transkripsiyonu sayfa metniyle
   hizalanır (hizala.js): okunan yeşil, atlanan/takılınan turuncu. Aynı günlük Nova süresinden düşer. En az 1 dk süren
   oturumun dökümü, sayfa metinleri ve hizalama POST /analiz'e tur:"okuma" ile gider; sonuç gulce.nova'ya (veli raporu
   "Sesli okuma", Kelime Kâşifi "Nova'dan tekrar"). Döküm saklanmaz. */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, H = window.GulceHizala, T = window.GulceTalimat, C = window.GulceCanli;
  var KEY = "gulce.okuma";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------------- kayıt ---------------- */
  var data = G.store.get(KEY, null) || {};
  if (!Array.isArray(data.sessions)) data.sessions = [];
  if (!data.stories || typeof data.stories !== "object") data.stories = {};
  /* Türkçe satır: normal okumada istenirse açılır (trAcik), Nova ile sesli okumada varsayılan açık (trNova) */
  if (typeof data.trAcik !== "boolean") data.trAcik = false;
  if (typeof data.trNova !== "boolean") data.trNova = true;
  function save() { G.store.set(KEY, data); }

  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Okuma Köşesi";
    $("title").textContent = G.KIDS + " Okuma Köşesi";
    $("homeLink").href = G.withKid("../");
  }

  var LEVELS = {
    1: { name: "Seviye 1", tip: "Kısa cümleler, ilk okumalar" },
    2: { name: "Seviye 2", tip: "Biraz daha uzun cümleler" },
    3: { name: "Seviye 3", tip: "Kısa paragraflar" },
    4: { name: "Seviye 4", tip: "Uzun hikâyeler" },
    5: { name: "Seviye 5", tip: "En uzun hikâyeler" }
  };

  var bank = null, story = null, idx = 0, startedAt = 0;

  function readsOf(id) { var s = data.stories[id]; return (s && s.reads) || 0; }
  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today(); }).length;
    var b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " hikâye ✓" : "Bugün okunmadı";
    b.classList.toggle("on", n > 0);
  }

  /* ---------------- raf ---------------- */
  function credits(c) {
    var parts = [["Yazan", c.author], ["Çizen", c.illustrator]];
    if (c.designer) parts.push(["Tasarım", c.designer]);
    if (c.editor) parts.push(["Editör", c.editor]);
    if (c.adaptation) parts.push(["Uyarlayan", c.adaptation]);
    if (c.translator) parts.push(["Çeviren", c.translator]);
    if (c.trTranslator) parts.push(["Türkçesi", c.trTranslator]);
    return parts;
  }
  function licenseLinks(box, c) {
    var L = c.licenses || {}, seen = {}, n = 0;
    ["text", "images"].forEach(function (k) {
      var x = L[k]; if (!x || !x.url || seen[x.url]) return; seen[x.url] = 1;
      if (n++) box.appendChild(document.createTextNode(", "));
      var a = el("a", null, x.name); a.href = x.url; a.target = "_blank"; a.rel = "noopener license"; box.appendChild(a);
    });
  }
  function link(text, href) { var a = el("a", null, text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; }
  /* Künye (CC BY atfı): yazar, çizer (Book Dash'te tasarımcı ve editör de), kaynak, lisans, yapılan değişiklik, Türkçe notu */
  function creditBlock(s, withTitle) {
    var c = s.credit, box = el("div", "cr");
    if (withTitle) box.appendChild(el("b", null, s.title));
    var line = el("span");
    line.textContent = credits(c).map(function (p) { return p[0] + ": " + p[1]; }).join(" · ");
    box.appendChild(line);
    var src = el("span");
    src.appendChild(document.createTextNode("Kaynak: "));
    src.appendChild(link(c.sourceTitle || s.title, c.sourceUrl));
    src.appendChild(document.createTextNode(" (" + (c.source || "African Storybook") + ")"));
    if (c.storybooksUrl) { src.appendChild(document.createTextNode(", ")); src.appendChild(link("Global Storybooks", c.storybooksUrl)); }
    if (c.originalSource) src.appendChild(document.createTextNode(", özgün kaynak: " + c.originalSource));
    box.appendChild(src);
    if (c.attribution) box.appendChild(el("span", null, c.attribution));
    var lic = el("span"); lic.appendChild(document.createTextNode("Lisans: ")); licenseLinks(lic, c);
    if (c.copyright) lic.appendChild(document.createTextNode(" · © " + c.copyright));
    box.appendChild(lic);
    if (c.changes) box.appendChild(el("span", null, "Değişiklik: " + c.changes));
    if (c.trNote) box.appendChild(el("span", null, c.trNote));
    return box;
  }

  /* Raf: seviye sekmeleri + sayfalı ızgara. Bir rafta ekrana sığan kadar kitap durur (sütun ve satır sayısı pencereye göre),
     sayfa kaydırılmaz; ‹ › düğmeleri ya da ızgarada yana kaydırma sonraki rafa geçer. */
  var raf = { lv: null, sayfa: 0, adet: 0 };
  function byLevel() {
    var m = {};
    bank.stories.forEach(function (s) { (m[s.level] = m[s.level] || []).push(s); });
    return m;
  }
  function renderShelf() {
    var m = byLevel(), lvs = Object.keys(m).sort();
    if (raf.lv == null || !m[raf.lv]) {
      var son = data.sessions.length ? data.sessions[data.sessions.length - 1].level : null;
      raf.lv = m[data.rafSeviye] ? String(data.rafSeviye) : m[son] ? String(son) : lvs[0];
    }
    var tabs = $("tabs"); tabs.textContent = "";
    lvs.forEach(function (lv) {
      var info = LEVELS[lv] || { name: "Seviye " + lv }, list = m[lv];
      var read = list.filter(function (s) { return readsOf(s.id) > 0; }).length;
      var b = el("button", "tab" + (lv === String(raf.lv) ? " on" : "")); b.type = "button";
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", lv === String(raf.lv) ? "true" : "false");
      b.appendChild(el("span", null, info.name));
      b.appendChild(el("small", null, read + "/" + list.length));
      b.addEventListener("click", function () { if (raf.lv === lv) return; raf.lv = lv; raf.sayfa = 0; data.rafSeviye = Number(lv); save(); renderShelf(); });
      tabs.appendChild(b);
    });
    var info = LEVELS[raf.lv] || { tip: "" }, list = m[raf.lv];
    var read = list.filter(function (s) { return readsOf(s.id) > 0; }).length;
    $("tabTip").textContent = info.tip + " · " + list.length + " hikâye, " + read + " tanesi okundu";
    rafSayfala();
    var cl = $("creditList"); cl.textContent = "";
    bank.stories.forEach(function (s) { var li = el("li"); li.appendChild(creditBlock(s, true)); cl.appendChild(li); });
    var total = bank.stories.length, readAll = bank.stories.filter(function (s) { return readsOf(s.id) > 0; }).length;
    $("heroSub").textContent = readAll
      ? total + " hikâyeden " + readAll + " tanesini okudun. Sen sesli oku, Captain Nova dinlesin."
      : "İngilizce resimli hikâyeler. Sen sesli oku, Captain Nova dinlesin.";
    $("heroLine").textContent = G.KID + ", bugün hangi hikâyeyi okuyacaksın?";
    badge();
  }
  function kitapKarti(s) {
    var n = readsOf(s.id), st = data.stories[s.id] || {};
    var card = el("button", "book" + (n ? " read" : ""));
    card.type = "button";
    var cov = el("div", "cover");
    var img = new Image(); img.alt = ""; img.loading = "lazy"; img.src = "content/" + s.pages[0].img;
    cov.appendChild(img);
    if (n) cov.appendChild(el("span", "ribbon", n > 1 ? "✓ " + n + " kez" : "✓ Okundu"));
    card.appendChild(cov);
    card.appendChild(el("b", null, s.title));
    var resume = st.page > 0 && st.page < s.pages.length - 1;
    card.appendChild(el("small", null, resume ? "Kaldığın yer: " + (st.page + 1) + ". sayfa" : (s.pages.length - 1) + " sayfa"));
    /* dokunuş: hikâye açılır ve Nova aynı kullanıcı hareketi içinde başlar (tarayıcı sesi ve mikrofonu engellemesin) */
    card.addEventListener("click", function () { openStory(s, resume ? st.page : 0); novaBaslat(); });
    return card;
  }
  /* Kaç kitap sığar: bir kart çizilip kapak dışı yüksekliği ölçülür; her sütun sayısı için sığan satır hesaplanır,
     en çok kitap gösteren (eşitse kartı büyük olan) seçilir. Telefon dikeyde en az 1 satır x 2 sütun. */
  function rafSayfala() {
    var grid = $("grid"), list = byLevel()[raf.lv] || [], gap = 14;
    if (!$("shelf").classList.contains("on")) return;
    grid.textContent = ""; grid.style.gridTemplateColumns = "";
    var W = grid.clientWidth || 320;
    var olcu = kitapKarti(list[0]); olcu.style.width = "150px"; olcu.style.visibility = "hidden"; grid.appendChild(olcu);
    var ek = olcu.offsetHeight - olcu.querySelector(".cover").offsetHeight;
    grid.textContent = "";
    var pager = $("pager"), cb = $("creditsBox");
    var alt = (pager.offsetHeight || 64) + 18 + (cb ? cb.offsetHeight + 16 : 0) + 12;
    var H = window.innerHeight - grid.getBoundingClientRect().top - window.scrollY * 0 - alt;
    var best = null;
    for (var cols = 2; cols <= 10; cols++) {
      var cw = (W - gap * (cols - 1)) / cols;
      if (cw < 140 && cols > 2) break;
      for (var rows = 1; rows <= 6; rows++) {
        /* kart boyu: sütun genişliği, 230 px ve satıra düşen yükseklikten küçüğü; 120 px'ten küçük kart yok (tek satır hariç) */
        var kenar = Math.min(cw, 230, Math.floor((H + gap) / rows - gap - ek));
        if (rows > 1 && kenar < 120) break;
        var adet = cols * rows;
        if (!best || adet > best.adet || (adet === best.adet && kenar > best.cw)) best = { cols: cols, rows: rows, adet: adet, cw: Math.max(100, kenar) };
      }
    }
    raf.adet = best.adet;
    var sayfaSay = Math.max(1, Math.ceil(list.length / raf.adet));
    raf.sayfa = Math.max(0, Math.min(sayfaSay - 1, raf.sayfa));
    grid.style.gridTemplateColumns = "repeat(" + best.cols + ", minmax(0, " + Math.floor(best.cw) + "px))";
    list.slice(raf.sayfa * raf.adet, (raf.sayfa + 1) * raf.adet).forEach(function (s) { grid.appendChild(kitapKarti(s)); });
    pager.classList.toggle("tek", sayfaSay < 2);
    $("pgInfo").textContent = sayfaSay > 1 ? (raf.sayfa + 1) + " / " + sayfaSay : "";
    $("pgPrev").disabled = raf.sayfa === 0;
    $("pgNext").disabled = raf.sayfa >= sayfaSay - 1;
  }
  function rafGit(d) {
    var list = byLevel()[raf.lv] || [], sayfaSay = Math.ceil(list.length / (raf.adet || 1));
    var n = raf.sayfa + d;
    if (n < 0 || n >= sayfaSay) return;
    raf.sayfa = n; rafSayfala();
    $("grid").classList.remove("in-l", "in-r"); void $("grid").offsetWidth; $("grid").classList.add(d > 0 ? "in-r" : "in-l");
  }
  $("pgPrev").addEventListener("click", function () { rafGit(-1); });
  $("pgNext").addEventListener("click", function () { rafGit(1); });
  (function () {
    var sx = 0, sy = 0, on = false, g = $("grid");
    g.addEventListener("touchstart", function (e) { if (e.touches.length !== 1) { on = false; return; } on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    g.addEventListener("touchend", function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) rafGit(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();
  var rafZaman = 0;
  addEventListener("resize", function () { clearTimeout(rafZaman); rafZaman = setTimeout(function () { if (bank && !story) rafSayfala(); }, 150); });
  $("creditsBox").addEventListener("toggle", function () { if (!$("creditsBox").open && bank && !story) rafSayfala(); });

  function show(id) {
    ["shelf", "reader"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    document.body.classList.toggle("reading", id === "reader");
    window.scrollTo(0, 0);
  }

  /* ---------------- okuyucu ---------------- */
  function openStory(s, page) {
    story = s; startedAt = Date.now(); nv = null; novaNot("");
    $("rTitle").textContent = s.title;
    var dots = $("dots"); dots.textContent = "";
    s.pages.forEach(function () { dots.appendChild(el("i")); });
    var fin = $("pageCredit"); fin.textContent = "";
    fin.appendChild(el("div", "crh", "Hikâyenin künyesi"));
    fin.appendChild(creditBlock(s, false));
    show("reader");
    if (history.state !== "okuyucu") history.pushState("okuyucu", "");
    go(page || 0, 0);
  }

  function go(n, dir) {
    ileriParla(false);
    if (!story) return;
    n = Math.max(0, Math.min(story.pages.length - 1, n));
    idx = n;
    var p = story.pages[n], last = n === story.pages.length - 1;
    var page = $("page");
    page.classList.remove("in-l", "in-r", "cover-page");
    void page.offsetWidth;
    if (dir) page.classList.add(dir > 0 ? "in-r" : "in-l");
    page.classList.toggle("cover-page", n === 0);
    /* "ar": resmin en/boy oranı (yoksa kare). Yatay çift sayfa (ar >= 1.3) resmi üste, metni alta alır. */
    var ar = p.ar > 0 ? p.ar : 1;
    page.style.setProperty("--ar", String(ar));
    page.classList.toggle("wide", ar >= 1.3);
    $("pImg").src = "content/" + p.img;
    $("pImg").alt = n === 0 ? story.title : "";
    if (novaAktif() && nv && nv.story === story && n !== nv.idx) sayfaDegisti(n);
    cizMetin();
    $("finish").hidden = !last;
    $("pageCredit").hidden = !last;
    $("metin").scrollTop = 0;
    $("prevBtn").disabled = n === 0;
    $("nextBtn").disabled = last;
    $("pCount").textContent = (n + 1) + " / " + story.pages.length;
    Array.prototype.forEach.call($("dots").children, function (d, i) { d.className = i < n ? "past" : i === n ? "now" : ""; });
    if (story.pages[n + 1]) { var pre = new Image(); pre.src = "content/" + story.pages[n + 1].img; }
    var st = data.stories[story.id] || (data.stories[story.id] = { reads: 0 });
    if (st.page !== n) { st.page = n; save(); }
  }

  $("prevBtn").addEventListener("click", function () { go(idx - 1, -1); });
  $("nextBtn").addEventListener("click", function () { go(idx + 1, 1); });

  /* kaydırarak sayfa çevirme */
  (function () {
    var sx = 0, sy = 0, st = 0, on = false;
    var stage = $("stage");
    stage.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { on = false; return; }
      on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
    }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && Date.now() - st < 900) {
        if (dx < 0) { if (idx < story.pages.length - 1) go(idx + 1, 1); }
        else if (idx > 0) go(idx - 1, -1);
      }
    }, { passive: true });
  })();
  document.addEventListener("keydown", function (e) {
    if (!story || !$("reader").classList.contains("on") || !$("party").hidden) return;
    if (e.key === "ArrowRight") go(idx + 1, 1);
    else if (e.key === "ArrowLeft") go(idx - 1, -1);
  });

  function closeStory() {
    if (novaAktif()) K.bitir("dugme");
    story = null; nv = null; show("shelf"); renderShelf();
  }
  $("backBtn").addEventListener("click", function () { if (history.state === "okuyucu") history.back(); else closeStory(); });
  addEventListener("popstate", function () { $("party").hidden = true; if (story) closeStory(); });


  /* ---------------- Nova ile sesli oku ---------------- */
  /* nv: bu hikâyedeki sesli okuma oturumunun sayfa kayıtları
     { story, idx (Nova'nın bildiği sayfa), sayfalar: { <i>: { okunan, novaTurlar: [], yardim: [], gecildi } }, novaTur } */
  var nv = null, novaSonuc = null;
  var K = window.GulceKapsul ? window.GulceKapsul.olustur({
    worklet: "../konusma/ses-worklet.js",
    dokumUst: 28000, /* sayfa metinleri de aynı istekle gider; Worker 40 KB'tan büyüğünü almaz */
    notlar: { veda: T.NOT.okumaVeda, sessiz: T.NOT.sessiz },
    kur: function () {
      var p = story.pages[idx];
      return { talimat: T.okumaTalimati({ ad: G.KID, hikaye: story.title, sayfaNo: idx + 1, sayfaSayisi: story.pages.length, metin: p.text }),
        acilis: T.okumaBasNotu(G.KID, idx + 1), araclar: T.okumaAraclari() };
    },
    ui: {
      basliyor: function () {
        nv = { story: story, idx: idx, sayfalar: {}, novaTur: "" };
        sayfaKaydi(idx);
        $("novaSoz").textContent = "";
        $("novaBar").hidden = false; $("novaKalan").textContent = "";
        novaNot("");
        cizMetin();
      },
      durum: function (d) {
        var y = NOVA_YAZI[d]; $("novaBar").setAttribute("data-durum", d);
        if (y) $("novaDurum").textContent = y;
        if (nv && nv.bekleyenNot && (d === "dinliyorum" || d === "konusuyor") && K.bilgi(nv.bekleyenNot)) nv.bekleyenNot = null;
      },
      yazi: function (kim, parca) {
        if (!nv) return;
        if (kim === "ben") { sayfaKaydi(idx).okunan += parca; cizSonra(); }
        else { nv.novaTur += parca; $("novaSoz").textContent = nv.novaTur.replace(/\s+/g, " ").trim(); }
      },
      arac: aracCagrisi,
      turKapat: function () {
        if (!nv || !nv.novaTur.trim()) return;
        var k = sayfaKaydi(idx);
        /* Gülce bu sayfayı okumaya başladıktan sonraki kısa Nova turları yardım sayılır (açılış cümlesi sayılmaz) */
        if (k.okunan.trim()) { k.novaTurlar.push(nv.novaTur); k.yardim = H.yardimKelimeleri(k.novaTurlar, story.pages[idx].text); cizSonra(); }
        nv.novaTur = "";
      },
      duzey: function (x) { $("novaBar").style.setProperty("--duzey", x.toFixed(2)); },
      kalan: function (sn, az) { var e = $("novaKalan"); e.textContent = C.sureYazi(sn); e.classList.toggle("az", az); },
      basladi: function () { izinKapali = false; },
      kalanDegisti: function (sn) { if (sn === 0 && story && !novaAktif() && $("novaNot").hidden) novaNot(SURE_DOLDU); },
      bitti: novaBitti,
      hata: function (m) { $("novaBar").hidden = true; cizMetin(); novaNot(m ? m + " " + KENDIN : "", "err"); }
    }
  }) : null;
  var NOVA_YAZI = { izin: "Nova geliyor… Tarayıcı mikrofonu sorarsa Allow (İzin ver) de.", baglaniyor: "Nova geliyor…",
    dinliyorum: "Oku, Captain Nova dinliyor", konusuyor: "Captain Nova konuşuyor", yeniden: "Bağlantı tazeleniyor…" };

  /* Nova sayfanın doğru okunduğuna karar verip sonraki_sayfa'yı çağırdı ("Great! Next page!"): sayfa kendiliğinden GEÇMEZ,
     ileri düğmesi parlar; sayfayı Gülce çevirir (go → parlama söner). Son sayfada parlama yok (kapanış övgüsü kalır).
     Yanıt SILENT: model yanıta konuşmaz. */
  function aracCagrisi(a) {
    var sessiz = { result: "ok", scheduling: "SILENT" };
    if (!nv || !story || nv.story !== story || a.ad !== T.SONRAKI_SAYFA) return sessiz;
    if (idx >= story.pages.length - 1) return { result: "This is the last page. Praise the whole story instead.", scheduling: "SILENT" };
    ileriParla(true);
    return sessiz;
  }
  function ileriParla(acik) { var b = $("nextBtn"); if (b) b.classList.toggle("parla", !!acik); }

  function novaAktif() { return !!(K && K.aktif()); }
  function sayfaKaydi(i) { return nv.sayfalar[i] || (nv.sayfalar[i] = { okunan: "", novaTurlar: [], yardim: [], gecildi: false }); }
  function novaNot(t, tur) { var e = $("novaNot"); e.textContent = t || ""; e.className = "nova-not small" + (tur ? " " + tur : ""); e.hidden = !t; }

  /* Nova'yı çağırır (hikâye kartına ya da "Baştan oku"ya dokunuşun içinde). Gelemiyorsa sayfalar yine okunur;
     kısa, sıcak bir not nedenini söyler (uyarı penceresi yok). */
  var izinKapali = false, KENDIN = "Hikâyeyi şimdilik kendin okuyabilirsin.";
  var SURE_DOLDU = "Bugünlük Nova süren doldu. Hikâyeyi kendin oku, yarın yine birlikte okuruz!";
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
  function novaBaslat() {
    if (!story) return;
    $("partyNot").hidden = true;
    var engel = novaEngeli();
    if (engel) { novaNot(engel); return; }
    novaNot("");
    K.baslat();
  }

  /* Sayfa metni: oturumda (ya da oturumdan sonra bu hikâyede) okunanlara göre renkli */
  function cizMetin() {
    if (!story) return;
    var p = story.pages[idx], k = nv && nv.story === story ? nv.sayfalar[idx] : null, box = $("pText");
    $("lejant").hidden = !k;
    cizTr();
    if (!k) { box.textContent = p.text; return; }
    var r = H.hizala(p.text, k.okunan, { yardim: k.yardim, bitti: k.gecildi }), i = 0;
    box.textContent = "";
    H.parcala(p.text).forEach(function (x) {
      if (x.ayrac) { box.appendChild(document.createTextNode(x.yazi)); return; }
      var w = r.kelimeler[i++];
      box.appendChild(el("span", "w-" + w.durum, x.yazi));
    });
  }
  /* Türkçe satır: İngilizcenin altında küçük ve soluk. Nova'ya gitmez (talimatta ve sayfa notunda yalnız İngilizce). */
  function trGorunur() { return novaAktif() ? data.trNova : data.trAcik; }
  function cizTr() {
    var p = story.pages[idx], t = $("pTr"), b = $("trBtn"), var_ = !!p.tr;
    var acik = var_ && trGorunur();
    t.textContent = acik ? p.tr : "";
    t.hidden = !acik;
    b.hidden = !story.pages.some(function (x) { return x.tr; });
    b.setAttribute("aria-pressed", trGorunur() ? "true" : "false");
    b.title = trGorunur() ? "Türkçesini gizle" : "Türkçesini göster";
  }
  $("trBtn").addEventListener("click", function () {
    if (novaAktif()) data.trNova = !data.trNova; else data.trAcik = !data.trAcik;
    save(); if (story) cizTr();
  });
  var cizBekliyor = false;
  function cizSonra() {
    if (cizBekliyor) return; cizBekliyor = true;
    requestAnimationFrame(function () { cizBekliyor = false; cizMetin(); });
  }

  /* Sayfa değişti: önceki sayfa geçildi sayılır, Nova'ya yeni sayfanın metni bağlam notu olarak gider (bağlantı açık kalır) */
  function sayfaDegisti(n) {
    var onceki = nv.sayfalar[nv.idx];
    if (onceki && onceki.okunan.trim()) onceki.gecildi = true;
    nv.idx = n; nv.novaTur = ""; ileriParla(false);
    sayfaKaydi(n);
    $("novaSoz").textContent = "";
    var not_ = T.sayfaNotu({ ad: G.KID, sayfaNo: n + 1, sayfaSayisi: story.pages.length, metin: story.pages[n].text });
    nv.bekleyenNot = K.bilgi(not_) ? null : not_; /* bağlantı tazelenirken gidemezse hazır olunca gider */
  }

  /* Analiz için sayfa özetleri (okunan sırasıyla); sayfa metinleri toplamı sınırlı */
  function sayfaOzetleri() {
    var butce = 9000, out = [];
    Object.keys(nv.sayfalar).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) {
      var k = nv.sayfalar[i], metin = nv.story.pages[i].text;
      if (!k.okunan.trim() && !k.novaTurlar.length) return;
      var r = H.hizala(metin, k.okunan, { yardim: k.yardim, bitti: true });
      metin = metin.replace(/\s+/g, " ").trim();
      var pay = Math.max(80, Math.min(1200, butce)); butce -= Math.min(metin.length, pay);
      out.push({ no: i + 1, metin: metin.slice(0, pay), oran: r.oran, atlanan: r.atlanan.slice(0, 30), yardim: r.yardim.slice(0, 30), _r: r });
    });
    return out;
  }

  function novaBitti(neden, s, meta) {
    $("novaBar").hidden = true;
    var simdiki = nv;
    if (simdiki) Object.keys(simdiki.sayfalar).forEach(function (i) { if (simdiki.sayfalar[i].okunan.trim()) simdiki.sayfalar[i].gecildi = true; });
    cizMetin();
    var secs = meta.secs, okunan = 0, toplam = 0, takildi = [], gor = {};
    var sayfalar = simdiki ? sayfaOzetleri() : [];
    sayfalar.forEach(function (p) {
      okunan += p._r.okunan; toplam += p._r.toplam;
      p.yardim.concat(p.atlanan).forEach(function (w) { var k = w.toLowerCase(); if (!gor[k]) { gor[k] = 1; takildi.push(w); } });
      delete p._r;
    });
    var oran = toplam ? Math.round((okunan / toplam) * 100) / 100 : null;
    var mesaj = secs < 5 ? "" : neden === "sure" ? SURE_DOLDU
      : neden === "sessiz" ? "Captain Nova sesini duyamayınca ayrıldı. Rafa dönüp hikâyeyi yeniden açınca yine gelir."
      : neden === "koptu" ? "Bağlantı koptu. " + KENDIN + " Rafa dönüp hikâyeyi yeniden açınca Nova yine gelir."
      : "Harika okudun, " + G.KID + "!" + (toplam ? " " + okunan + " kelimeyi okudun." : "");
    if (mesaj) novaNot(mesaj, neden === "koptu" ? "err" : "ok");
    if (secs >= 60 && simdiki) {
      meta.tur = "okuma"; meta.hikaye = simdiki.story.title; meta.okuma = { oran: oran, takildigi: takildi.slice(0, 10) };
      K.analizGonder(s, meta, { tur: "okuma", hikaye: simdiki.story.title, sayfalar: sayfalar }).then(function (a) {
        var n = a ? (a.tekrarKelimeleri || []).length : 0;
        if (!n) return;
        var t = "🚀 Captain Nova, Kelime Kâşifi'ne " + n + " tekrar kelimesi bıraktı.";
        if (!$("party").hidden) { $("partyNot").textContent = t; $("partyNot").hidden = false; }
        else if (story === simdiki.story) novaNot(t, "ok");
      });
    }
  }

  $("novaBitir").addEventListener("click", function () { if (K) K.bitir("dugme"); });
  if (K) {
    K.durumYukle();
    K.izinDurumu(function (st) { izinKapali = st === "denied"; });
  }

  /* ---------------- bitiş ---------------- */
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  $("doneBtn").addEventListener("click", function () {
    if (!story) return;
    $("partyNot").hidden = true;
    if (novaAktif()) K.bitir("bitti");
    var now = new Date(), st = data.stories[story.id] || (data.stories[story.id] = { reads: 0 });
    st.reads = (st.reads || 0) + 1; st.last = G.today(); st.page = 0;
    data.sessions.push({ date: G.today(), time: pad2(now.getHours()) + ":" + pad2(now.getMinutes()),
      story: story.id, title: story.title, level: story.level, pages: story.pages.length,
      secs: Math.min(3600, Math.round((Date.now() - startedAt) / 1000)) });
    if (data.sessions.length > 400) data.sessions = data.sessions.slice(-400);
    save();
    var today = data.sessions.filter(function (s) { return s.date === G.today(); }).length;
    var distinct = bank.stories.filter(function (s) { return readsOf(s.id) > 0; }).length;
    $("partyTitle").textContent = "Harika, " + G.KID + "! Hikâye bitti.";
    $("partySub").textContent = "“" + story.title + "”" + (st.reads > 1 ? " hikâyesini " + st.reads + ". kez okudun." : " hikâyesini okudun.") +
      " Bugün " + today + " hikâye, toplam " + distinct + "/" + bank.stories.length + ".";
    burst(); fanfare();
    $("party").hidden = false;
    badge();
  });
  $("againBtn").addEventListener("click", function () { $("party").hidden = true; startedAt = Date.now(); nv = null; go(0, -1); novaBaslat(); });
  $("shelfBtn").addEventListener("click", function () { $("party").hidden = true; if (history.state === "okuyucu") history.back(); else closeStory(); });

  function burst() {
    var b = $("burst"); b.textContent = "";
    var glyphs = ["★", "✦", "✧", "•"], colors = ["var(--star)", "var(--aurora)", "var(--nova)", "var(--sky)", "var(--coral)"];
    for (var i = 0; i < 26; i++) {
      var s = el("span", null, glyphs[i % glyphs.length]);
      var a = (i / 26) * Math.PI * 2, r = 120 + Math.random() * 180;
      s.style.setProperty("--x", Math.round(Math.cos(a) * r) + "px");
      s.style.setProperty("--y", Math.round(Math.sin(a) * r) + "px");
      s.style.color = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.15).toFixed(2) + "s";
      b.appendChild(s);
    }
  }
  var actx = null;
  function fanfare() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784, 1046].forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.12;
        o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.start(t); o.stop(t + 0.4);
      });
    } catch (e) {}
  }

  /* ---------------- yükleme ---------------- */
  fetch("content/hikayeler.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (b) {
      bank = b; bank.stories = (b.stories || []).filter(function (s) { return s.pages && s.pages.length > 1; });
      $("loading").hidden = true;
      renderShelf();
    })
    .catch(function () { $("loading").textContent = "Hikâyeler yüklenemedi. İnternete bağlanıp yeniden dene."; });

  addEventListener("pageshow", function (e) { if (e.persisted && bank) renderShelf(); });
  G.registerSW("../sw.js");
})();
