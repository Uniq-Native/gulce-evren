/* Rover Görevleri: Blockly ile blokla kodlama. Mars aracı ızgara haritada yürür; sıralama → döngü → koşul → iç içe → fonksiyon.
   - Seviyeler content/seviyeler.json; yorumlayıcı, yıldız, kayıt logic.js (GulceRover); bloklar ve çeviri bloklar.js (RoverBloklar).
   - Blockly yerelden (lib/blockly, Apache 2.0), medya da yerelden: çevrimdışı çalışır, CDN'e gidilmez.
   - Çalıştır: program baştan yorumlanır, adımlar sırayla canlandırılır; çalışan blok vurgulanır, koşulun cevabı rover'ın üstünde
     (✓/✗) görünür. Hız üç kademe; "Baştan" rover'ı başa alır. Hata olursa nazik ipucu (ikinci hatadan sonra seviyenin ipucu da).
   - "Nova'ya anlat" (isteğe bağlı): Captain Nova ile kısa sesli oturum (konusma/oturum.js; talimat konusma/talimat.js roverTalimati:
     harita ve hedef metin olarak). Gülce planını İngilizce anlatır, Nova tek tek ipucu verir, çözümü söylemez. Aynı günlük Nova süresi.
     3 dk'da toparlama notu, 4 dk'da kapanır; Nova vedalaşınca da kapanır. Nova gelemezse modül olduğu gibi çalışır.
   - Kayıt Gulce.store "gulce.rover": seviye başına en iyi yıldız ve en az blok, her çözüm bir oturum (Uzay Yolculuğu yakıtı),
     seviye başına son program taslağı (id'siz), hız. localStorage'a doğrudan yazılmaz. */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, T = window.GulceTalimat, C = window.GulceCanli, R = window.GulceRover, RB = window.RoverBloklar;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");

  /* ---------------- kayıt ---------------- */
  var data = R.oku(G.store.get(R.KEY, null));
  function save() { G.store.set(R.KEY, data); }

  var icerik = null, SEV = [], KAD = {}, idx = -1, sev = null, ws = null;
  var HIZ = { 1: { ad: "🐢 Yavaş", ms: 650 }, 2: { ad: "🚙 Orta", ms: 380 }, 3: { ad: "🚀 Hızlı", ms: 170 } };

  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today(); }).length;
    var b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " görev ✓" : "Bugün görev yok";
    b.classList.toggle("on", n > 0);
  }
  function yildizYazi(n, top) { var s = ""; for (var i = 0; i < (top || 3); i++) s += i < n ? "★" : "☆"; return s; }

  /* ---------------- seviye listesi ---------------- */
  function renderListe() {
    var oz = R.ozet(icerik, data);
    $("ozBaslik").textContent = oz.cozulen === 0 ? "Mars'ta keşif seni bekliyor" : oz.cozulen === oz.toplam ? "Bütün görevler tamam, kâşif!" : "Harika gidiyorsun, " + G.KID + "!";
    $("ozAlt").textContent = oz.cozulen + "/" + oz.toplam + " görev · ★ " + oz.yildiz + "/" + oz.enCok + " yıldız";
    var hedef = oz.siradaki ? SEV.indexOf(oz.siradaki) : 0;
    $("devamBtn").textContent = oz.cozulen === 0 ? "Başla" : oz.siradaki ? "Sıradaki görev" : "Yeniden oyna";
    $("devamBtn").onclick = function () { seviyeAc(hedef); };
    var box = $("kademeler"); box.textContent = "";
    icerik.kademeler.forEach(function (k, ki) {
      var bol = el("section", "kademe");
      var h = el("h2"); h.appendChild(el("span", "k-no", String(ki + 1))); h.appendChild(document.createTextNode(k.ad + " "));
      var en = el("small", null, k.en); en.lang = "en"; h.appendChild(en);
      var kz = oz.kademeler[ki]; h.appendChild(el("span", "k-say", kz.cozulen + "/" + kz.toplam));
      bol.appendChild(h);
      bol.appendChild(el("p", "muted small k-ac", k.aciklama));
      var g = el("div", "sgrid");
      SEV.forEach(function (s, i) {
        if (s.kademe !== k.id) return;
        var r = data.levels[s.id], acik = R.acik(SEV, data, i);
        var b = el("button", "sv" + (r ? " bitti" : "") + (acik ? "" : " kilit") + (oz.siradaki === s ? " sira" : "")); b.type = "button";
        b.appendChild(el("span", "sv-no", String(i + 1)));
        b.appendChild(el("span", "sv-ad", s.ad));
        b.appendChild(el("span", "sv-y", r ? yildizYazi(r.stars) : acik ? "" : "🔒"));
        b.setAttribute("aria-label", (i + 1) + ". " + s.ad + (r ? ", " + r.stars + " yıldız" : acik ? "" : ", kilitli"));
        if (acik) b.addEventListener("click", function () { seviyeAc(i); });
        else b.disabled = true;
        g.appendChild(b);
      });
      bol.appendChild(g);
      box.appendChild(bol);
    });
    badge();
  }

  function show(id) {
    ["liste", "oyun"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
    /* Liste kendi kutusunda kayar: sıradaki seviye kutunun içinde görünsün (sayfa kaymaz) */
    if (id === "liste") { var sira = document.querySelector("#kademeler .sv.sira"), kutu = $("kademeler");
      if (sira && kutu) { var a = sira.getBoundingClientRect(), k = kutu.getBoundingClientRect();
        if (a.bottom > k.bottom || a.top < k.top) kutu.scrollTop += a.top - k.top - 40; } }
    Geri.ayarla(id === "liste" ? null : "Seviyeler", listeyeDon, 1);
  }
  /* Üst geri düğmesi (shared/geri.js): görevden seviye listesine; Android geri tuşu da aynı. listeyeDon Nova'yı kapatır. */
  var Geri = window.GulceGeri || { ayarla: function () {} };

  /* ---------------- harita (SVG) ---------------- */
  var DEFS = '<defs>' +
    '<radialGradient id="rvZemin" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#C86A3E"/><stop offset="1" stop-color="#9B4526"/></radialGradient>' +
    '<g id="rvKaya"><ellipse cx="52" cy="80" rx="34" ry="9" fill="rgba(40,10,0,.35)"/>' +
      '<path d="M16 72 L24 42 L42 24 L66 28 L84 48 L82 72 L58 84 L30 82 Z" fill="#6B4436" stroke="#3E241A" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M26 44 L42 28 L62 31 L50 46 L32 52 Z" fill="#8E5E4B"/><path d="M58 60 L76 54 L78 70 L62 76 Z" fill="#573427"/></g>' +
    '<g id="rvNumune"><circle class="rv-parilti" cx="50" cy="52" r="30" fill="rgba(94,230,200,.22)"/>' +
      '<path d="M50 20 L66 44 L50 82 L34 44 Z" fill="#5EE6C8" stroke="#1E8F78" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M50 20 L58 44 L50 82 Z" fill="#B8FFF0"/><path d="M34 44 L66 44" stroke="#1E8F78" stroke-width="2"/></g>' +
    '<g id="rvUs"><circle cx="50" cy="54" r="40" fill="rgba(255,209,102,.14)" stroke="#FFD166" stroke-width="3" stroke-dasharray="8 7"/>' +
      '<path d="M20 68 A30 30 0 0 1 80 68 Z" fill="#E9EDF9" stroke="#8F9AC2" stroke-width="3"/>' +
      '<rect x="16" y="66" width="68" height="10" rx="4" fill="#B9C2E3" stroke="#8F9AC2" stroke-width="2"/>' +
      '<rect x="42" y="50" width="16" height="16" rx="3" fill="#6FC8FF" stroke="#3C7DB0" stroke-width="2"/>' +
      '<path d="M66 44 L74 22" stroke="#C9CEE3" stroke-width="3" stroke-linecap="round"/><circle cx="74" cy="20" r="5" fill="#FF8A6B"/></g>' +
    '<g id="rvRover"><ellipse cx="50" cy="58" rx="36" ry="36" fill="rgba(30,8,0,.28)"/>' +
      '<g fill="#262A40" stroke="#14172A" stroke-width="2"><rect x="12" y="18" width="15" height="19" rx="5"/><rect x="12" y="41" width="15" height="19" rx="5"/><rect x="12" y="64" width="15" height="19" rx="5"/>' +
      '<rect x="73" y="18" width="15" height="19" rx="5"/><rect x="73" y="41" width="15" height="19" rx="5"/><rect x="73" y="64" width="15" height="19" rx="5"/></g>' +
      '<rect x="25" y="22" width="50" height="58" rx="10" fill="#EEF0F8" stroke="#8F9AC2" stroke-width="3"/>' +
      '<rect x="31" y="44" width="38" height="30" rx="4" fill="#3953C9" stroke="#24368A" stroke-width="2"/>' +
      '<path d="M31 54 H69 M31 64 H69 M44 44 V74 M56 44 V74" stroke="#7F98FF" stroke-width="1.5"/>' +
      '<rect x="46" y="14" width="8" height="16" fill="#C9CEE3"/><rect x="37" y="5" width="26" height="13" rx="5" fill="#EEF0F8" stroke="#8F9AC2" stroke-width="2.5"/>' +
      '<circle cx="45" cy="11.5" r="3.4" fill="#6FC8FF"/><circle cx="55" cy="11.5" r="3.4" fill="#6FC8FF"/>' +
      '<circle cx="35" cy="30" r="3" fill="#FFD166"/><circle cx="65" cy="30" r="3" fill="#FFD166"/></g>' +
    '</defs>';

  function hash(x, y) { var h = (x * 73856093) ^ (y * 19349663); return Math.abs(h) % 97; }
  var rov = null, rovIc = null, soru = null, iz = [], aci = 0;
  function haritaCiz() {
    var D = R.dunya(sev), W = D.w * 100, H = D.h * 100, s = [];
    s.push('<svg viewBox="-6 -6 ' + (W + 12) + " " + (H + 12) + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">');
    s.push(DEFS);
    s.push('<rect x="-6" y="-6" width="' + (W + 12) + '" height="' + (H + 12) + '" rx="16" fill="#5A2414"/>');
    s.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="url(#rvZemin)"/>');
    for (var y = 0; y < D.h; y++) for (var x = 0; x < D.w; x++) {
      var hh = hash(x, y);
      if ((x + y) % 2) s.push('<rect x="' + x * 100 + '" y="' + y * 100 + '" width="100" height="100" fill="rgba(255,255,255,.035)"/>');
      if (hh % 4 === 0 && D.hucre(x, y) === ".") s.push('<ellipse cx="' + (x * 100 + 25 + hh % 50) + '" cy="' + (y * 100 + 30 + hh % 40) + '" rx="' + (7 + hh % 6) + '" ry="' + (4 + hh % 4) + '" fill="rgba(70,20,5,.35)" stroke="rgba(255,190,150,.25)" stroke-width="1.5"/>');
    }
    for (var gx = 1; gx < D.w; gx++) s.push('<line x1="' + gx * 100 + '" y1="0" x2="' + gx * 100 + '" y2="' + H + '" stroke="rgba(60,15,0,.28)" stroke-width="2"/>');
    for (var gy = 1; gy < D.h; gy++) s.push('<line x1="0" y1="' + gy * 100 + '" x2="' + W + '" y2="' + gy * 100 + '" stroke="rgba(60,15,0,.28)" stroke-width="2"/>');
    for (y = 0; y < D.h; y++) for (x = 0; x < D.w; x++) {
      var c = D.hucre(x, y), tx = 'transform="translate(' + x * 100 + " " + y * 100 + ')"';
      if (c === "K") { var r = (hash(x, y) % 4) * 90; s.push('<g ' + tx + ' class="rv-kaya" data-k="' + x + "," + y + '"><use href="#rvKaya" transform="rotate(' + r + ' 50 50)"/></g>'); }
      else if (c === "N") s.push('<g ' + tx + ' class="rv-numune" data-k="' + x + "," + y + '"><use href="#rvNumune"/></g>');
      else if (c === "U") s.push('<g ' + tx + ' class="rv-us"><use href="#rvUs"/></g>');
    }
    s.push('<polyline id="rvIz" fill="none" stroke="rgba(255,240,200,.7)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 14"/>');
    s.push('<g id="rvRov"><g id="rvRovIc"><use href="#rvRover"/></g><g id="rvSoru" class="rv-soru" opacity="0"><circle cx="50" cy="-6" r="20"/><text x="50" y="2" text-anchor="middle"></text></g></g>');
    s.push("</svg>");
    $("harita").innerHTML = s.join("");
    rov = $("rvRov"); rovIc = $("rvRovIc"); soru = $("rvSoru");
    sifirla();
  }
  function rovKonum(x, y, anim) {
    rov.style.transition = anim ? "" : "none";
    rov.style.transform = "translate(" + x * 100 + "px, " + y * 100 + "px)";
  }
  function rovAci(anim) { rovIc.style.transition = anim ? "" : "none"; rovIc.style.transform = "rotate(" + aci + "deg)"; }
  function izCiz() { $("rvIz").setAttribute("points", iz.map(function (p) { return (p[0] * 100 + 50) + "," + (p[1] * 100 + 50); }).join(" ")); }
  function sifirla() {
    durdur();
    var b = sev.bas;
    aci = R.yonNo(b.yon) * 90;
    rovKonum(b.x, b.y, false); rovAci(false);
    rov.getBoundingClientRect();
    iz = [[b.x, b.y]]; izCiz();
    Array.prototype.forEach.call($("harita").querySelectorAll(".rv-numune"), function (n) { n.classList.remove("alindi"); });
    Array.prototype.forEach.call($("harita").querySelectorAll(".rv-kaya"), function (n) { n.classList.remove("carpti"); });
    $("harita").classList.remove("kenar");
    rovIc.classList.remove("sars");
    soru.setAttribute("opacity", "0");
    if (ws) ws.highlightBlock(null);
  }

  /* ---------------- çalıştırma ve canlandırma ---------------- */
  var BASA_DON_MS = 1600, basaDonSaat = 0;
  var calisiyor = false, saat = 0, deneme = 0, sonSonuc = "", basZaman = 0, novaKullandi = false;
  function hizMs() { return HIZ[data.hiz] ? HIZ[data.hiz].ms : 380; }
  function durdur() {
    clearTimeout(saat); calisiyor = false;
    $("calistirBtn").innerHTML = '<span aria-hidden="true">▶</span> Çalıştır';
    $("oyun").classList.remove("calisiyor");
    if (ws) ws.highlightBlock(null);
  }
  function calistir() {
    clearTimeout(basaDonSaat);
    if (calisiyor) { durdur(); return; }
    sifirla();
    var prog = RB.program(ws), blok = R.blokSayisi(prog), r = R.calistir(sev, prog);
    mesaj("");
    if (r.sonuc === "bosProgram") { bitir(r, blok); return; }
    calisiyor = true;
    $("oyun").classList.add("calisiyor");
    $("calistirBtn").innerHTML = '<span aria-hidden="true">■</span> Dur';
    var ms = hizMs();
    document.documentElement.style.setProperty("--rv-sure", Math.round(ms * 0.85) + "ms");
    var i = 0;
    (function adim() {
      if (!calisiyor) return;
      if (i >= r.adimlar.length) { saat = setTimeout(function () { durdur(); bitir(r, blok); }, ms * 0.4); return; }
      var a = r.adimlar[i++], bekle = uygula(a, ms);
      if (a.id) ws.highlightBlock(a.id);
      saat = setTimeout(adim, bekle);
    })();
  }
  function uygula(a, ms) {
    if (a.tur === "ileri") { rovKonum(a.x, a.y, true); iz.push([a.x, a.y]); izCiz(); ses("ileri"); return ms; }
    if (a.tur === "sol" || a.tur === "sag") { aci += a.tur === "sol" ? -90 : 90; rovAci(true); return ms; }
    if (a.tur === "al") {
      var n = $("harita").querySelector('.rv-numune[data-k="' + a.al + '"]'); if (n) n.classList.add("alindi");
      ses("al"); return ms;
    }
    if (a.tur === "carp") {
      var dx = (a.hx - a.x) * 28, dy = (a.hy - a.y) * 28;
      rov.style.transition = ""; rov.style.transform = "translate(" + (a.x * 100 + dx) + "px, " + (a.y * 100 + dy) + "px)";
      setTimeout(function () { rovKonum(a.x, a.y, true); }, ms * 0.5);
      var k = $("harita").querySelector('.rv-kaya[data-k="' + a.hx + "," + a.hy + '"]');
      if (k) k.classList.add("carpti"); else $("harita").classList.add("kenar");
      ses("hata"); return ms;
    }
    if (a.tur === "bos" || a.tur === "tanimsiz" || a.tur === "sonsuz") { rovIc.classList.remove("sars"); rovIc.getBoundingClientRect(); rovIc.classList.add("sars"); ses("hata"); return ms; }
    if (a.tur === "kontrol" && typeof a.deger === "boolean") {
      soru.querySelector("text").textContent = a.deger ? "✓" : "✗";
      soru.setAttribute("class", "rv-soru " + (a.deger ? "evet" : "hayir"));
      soru.setAttribute("opacity", "1");
      setTimeout(function () { soru.setAttribute("opacity", "0"); }, ms * 0.7);
      return Math.max(120, ms * 0.6);
    }
    return Math.max(80, ms * 0.35);
  }
  function bitir(r, blok) {
    sonSonuc = r.sonuc;
    if (r.sonuc === "basari") {
      var now = new Date();
      var c = R.cozuldu(data, sev, blok, G.today(), { time: pad2(now.getHours()) + ":" + pad2(now.getMinutes()), secs: (Date.now() - basZaman) / 1000, nova: novaKullandi });
      data = c.kayit; data.taslak[sev.id] = R.sadeProgram(RB.program(ws)); save(); badge();
      ses("basari");
      if (novaAktif()) { K.metin(T.roverSonucNotu("basari")); kapanacak = true; }
      kutla(c, blok);
      deneme = 0; basZaman = Date.now();
    } else {
      deneme++;
      mesaj(R.ipucu(r.sonuc, sev, deneme), "hata");
      /* kurucu isteği: başarısız denemede rover görüntüde başa döner (hata yeri kısa süre görünsün diye bekleyerek) */
      clearTimeout(basaDonSaat);
      basaDonSaat = setTimeout(function () { if (!calisiyor) sifirla(); }, BASA_DON_MS);
      if (novaAktif()) K.bilgi(T.roverSonucNotu(r.sonuc));
    }
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function mesaj(t, tur) { var m = $("mesaj"); m.textContent = t || ""; m.className = "mesaj" + (tur ? " " + tur : ""); }

  /* Kısa sesler (Web Audio; ses dosyası yok) */
  var actx = null;
  function ses(tur) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var notlar = { ileri: [[300, 0, .06]], al: [[880, 0, .1], [1320, .08, .12]], hata: [[220, 0, .14], [170, .12, .18]],
        basari: [[523, 0, .14], [659, .12, .14], [784, .24, .14], [1046, .36, .3]] }[tur] || [];
      notlar.forEach(function (n) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + n[1];
        o.type = tur === "ileri" ? "square" : "triangle"; o.frequency.value = n[0]; o.connect(g); g.connect(actx.destination);
        var v = tur === "ileri" ? .025 : .14;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + n[2]);
        o.start(t); o.stop(t + n[2] + .02);
      });
    } catch (e) {}
  }

  /* ---------------- seviye ekranı ---------------- */
  function sayacYaz() {
    if (!ws || !sev) return;
    var n = R.blokSayisi(RB.program(ws)), e = $("sayac");
    e.textContent = "Blok " + n + "/" + sev.sinir + " · ★★★ ≤ " + sev.enAz;
    e.classList.toggle("fazla", n > sev.enAz);
  }
  var taslakSaat = 0;
  function degisti(e) {
    if (e.isUiEvent) return;
    sayacYaz();
    clearTimeout(taslakSaat);
    taslakSaat = setTimeout(function () { if (ws && sev) { data.taslak[sev.id] = R.sadeProgram(RB.program(ws)); save(); } }, 800);
    if (!calisiyor && e.type !== Blockly.Events.FINISHED_LOADING) { var m = $("mesaj"); if (m.classList.contains("hata")) mesaj(""); }
  }

  var tema = null;
  function kurWs() {
    if (ws) { ws.dispose(); ws = null; }
    if (!tema) tema = Blockly.Theme.defineTheme("rover", {
      base: Blockly.Themes.Classic, startHats: true,
      componentStyles: { workspaceBackgroundColour: "#121838", toolboxBackgroundColour: "#1B2350", flyoutBackgroundColour: "#1B2350",
        flyoutOpacity: 1, scrollbarColour: "#3A4580", scrollbarOpacity: .7, insertionMarkerColour: "#FFFFFF", insertionMarkerOpacity: .35, cursorColour: "#FFD166" },
      fontStyle: { family: "Avenir Next, Avenir, Segoe UI, Roboto, sans-serif", weight: "700", size: 14 }
    });
    var dar = Math.min(innerWidth, innerHeight) < 600;
    ws = Blockly.inject("blokAlan", {
      toolbox: RB.aracKutusu(sev), renderer: "zelos", theme: tema, media: "lib/blockly/media/", sounds: false, trashcan: true,
      maxBlocks: sev.sinir + 1, maxInstances: { rover_basla: 1, rover_tanim: 1 },
      move: { scrollbars: true, drag: true, wheel: false },
      zoom: { controls: true, wheel: true, startScale: dar ? 0.56 : 0.9, maxScale: 1.6, minScale: 0.45, scaleSpeed: 1.15, pinch: true },
      grid: { spacing: 36, length: 3, colour: "#222B5C", snap: false }
    });
    RB.yukle(ws, data.taslak[sev.id] || null, sev.bloklar);
    ws.addChangeListener(Blockly.Events.disableOrphans);
    ws.addChangeListener(degisti);
    /* kurucu isteği: çalışma alanındaki "Başla" bloğuna dokunmak Çalıştır düğmesi gibi (çalışırken dokunmak durdurur).
       CLICK olayı sürüklemede gelmez; yalnız dokunma/tıklama. */
    ws.addChangeListener(function (e) {
      if (e.type !== Blockly.Events.CLICK || e.targetType !== "block" || !e.blockId) return;
      var b = ws.getBlockById(e.blockId);
      if (b && b.type === "rover_basla") calistir();
    });
    sayacYaz();
  }

  function seviyeAc(i) {
    if (!SEV[i] || !R.acik(SEV, data, i)) return;
    if (novaAktif()) K.bitir("dugme");
    idx = i; sev = SEV[i]; deneme = 0; sonSonuc = ""; basZaman = Date.now(); novaKullandi = false;
    $("party").hidden = true;
    $("oAd").textContent = (i + 1) + ". " + sev.ad;
    var k = KAD[sev.kademe] || {};
    $("oKademe").textContent = (k.ad || "") + (k.en ? " · " + k.en : "");
    $("oHedef").textContent = sev.hedef;
    mesaj(sev.yeni ? "Yeni: " + sev.yeni : "", sev.yeni ? "yeni" : "");
    show("oyun");
    haritaCiz();
    requestAnimationFrame(function () { kurWs(); });
    novaDugme();
  }
  function listeyeDon() {
    durdur();
    if (novaAktif()) K.bitir("dugme");
    if (ws) { ws.dispose(); ws = null; }
    sev = null; $("party").hidden = true;
    renderListe(); show("liste");
  }
  $("calistirBtn").addEventListener("click", calistir);
  $("bastanBtn").addEventListener("click", function () { sifirla(); mesaj(""); });
  function hizYaz() { $("hizBtn").textContent = (HIZ[data.hiz] || HIZ[2]).ad; }
  $("hizBtn").addEventListener("click", function () { data.hiz = data.hiz >= 3 ? 1 : (data.hiz || 2) + 1; save(); hizYaz(); });
  addEventListener("resize", function () { if (ws) Blockly.svgResize(ws); });

  /* ---------------- kutlama ---------------- */
  function kutla(c, blok) {
    var y = $("partyYildiz"); y.textContent = "";
    for (var i = 0; i < 3; i++) { var s = el("span", i < c.yildiz ? "dolu" : "", "★"); s.style.animationDelay = (i * 0.18) + "s"; y.appendChild(s); }
    $("partyTitle").textContent = c.yildiz === 3 ? "Mükemmel, " + G.KID + "!" : "Görev tamam!";
    $("partySub").textContent = blok + " blokla çözdün." + (c.yildiz < 3 ? " 3 yıldız için en çok " + sev.enAz + " blok dene." : " En kısa programlardan biri!");
    var not = $("partyNot");
    not.hidden = !(c.rekor && !c.ilk);
    not.textContent = "Yeni rekor!";
    var son = idx >= SEV.length - 1;
    $("sonrakiBtn").textContent = son ? "Seviyelere dön" : "Sonraki görev ›";
    burst();
    $("party").hidden = false;
    $("sonrakiBtn").focus();
  }
  $("sonrakiBtn").addEventListener("click", function () {
    $("party").hidden = true;
    if (idx < SEV.length - 1) seviyeAc(idx + 1);
    else listeyeDon();
  });
  $("tekrarBtn").addEventListener("click", function () { $("party").hidden = true; sifirla(); });
  function burst() {
    var b = $("burst"); b.textContent = "";
    var glyphs = ["★", "✦", "✧", "•"], colors = ["var(--star)", "var(--aurora)", "var(--nova)", "var(--sky)", "var(--coral)"];
    for (var i = 0; i < 24; i++) {
      var s = el("span", null, glyphs[i % glyphs.length]), a = (i / 24) * Math.PI * 2, r = 110 + Math.random() * 160;
      s.style.setProperty("--x", Math.round(Math.cos(a) * r) + "px"); s.style.setProperty("--y", Math.round(Math.sin(a) * r) + "px");
      s.style.color = colors[i % colors.length]; b.appendChild(s);
    }
  }

  /* ---------------- Captain Nova: "Nova'ya anlat" ---------------- */
  var novaTur = "", kapanacak = false, sureSaat = 0, kapatSaat = 0, bekleSaat = 0;
  var K = window.GulceKapsul && T && T.roverTalimati ? window.GulceKapsul.olustur({
    worklet: "../konusma/ses-worklet.js",
    notlar: { veda: T.NOT.roverVeda, sessiz: T.NOT.sessiz },
    kur: function () {
      return { talimat: T.roverTalimati({ ad: G.KID, seviye: sev, no: idx + 1, bloklar: RB.enAdlar(sev), sonDeneme: sonSonuc }), acilis: T.roverBasNotu(G.KID) };
    },
    ui: {
      basliyor: function () { novaTur = ""; kapanacak = false; $("novaBar").hidden = false; $("novaBtn").hidden = true; $("novaSoz").textContent = ""; $("novaKalan").textContent = ""; },
      durum: function (d) { $("novaBar").setAttribute("data-durum", d); if (NOVA_YAZI[d]) $("novaDurum").textContent = NOVA_YAZI[d]; },
      yazi: function (kim, parca) { if (kim !== "nova") return; novaTur += parca; $("novaSoz").textContent = sonCumle(novaTur); },
      turKapat: function () { if (kapanacak || C.vedaMi(novaTur)) bitisBekle(); novaTur = ""; },
      duzey: function (x) { $("novaBar").style.setProperty("--duzey", x.toFixed(2)); },
      kalan: function (sn, az) { var e = $("novaKalan"); e.textContent = C.sureYazi(sn); e.classList.toggle("az", az); },
      basladi: function () {
        novaKullandi = true;
        clearTimeout(sureSaat); clearTimeout(kapatSaat);
        sureSaat = setTimeout(function () { if (novaAktif()) { K.metin(T.NOT.roverSure); kapanacak = true; } }, 3 * 60 * 1000);
        kapatSaat = setTimeout(function () { if (novaAktif()) K.bitir("kisa"); }, 4 * 60 * 1000);
      },
      bitti: function (neden, s, meta) {
        clearTimeout(sureSaat); clearTimeout(kapatSaat); clearInterval(bekleSaat);
        $("novaBar").hidden = true; novaDugme();
        if (sev && meta && meta.secs >= 10 && neden !== "arka") mesaj(neden === "sure" ? SURE_DOLDU : "Captain Nova ile konuştun. Şimdi planını dene!", "yeni");
      },
      hata: function (m) { $("novaBar").hidden = true; novaDugme(); if (m) mesaj(m + " Sen yine oynamaya devam edebilirsin.", "hata"); }
    }
  }) : null;
  var NOVA_YAZI = { izin: "Nova geliyor… Mikrofonu sorarsa Allow (İzin ver) de.", baglaniyor: "Nova geliyor…",
    dinliyorum: "Nova dinliyor: planını anlat!", konusuyor: "Captain Nova konuşuyor", yeniden: "Bağlantı tazeleniyor…" };
  var SURE_DOLDU = "Bugünlük Nova süren doldu. Görevlere kendin devam edebilirsin!";
  function sonCumle(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    var p = t.match(/[^.!?]+[.!?]*/g) || [];
    var son = p.slice(-2).join("").trim();
    return son.length > 160 ? "…" + son.slice(-160) : son;
  }
  function bitisBekle() {
    clearInterval(bekleSaat);
    var bas = Date.now();
    bekleSaat = setInterval(function () {
      if (!novaAktif()) { clearInterval(bekleSaat); return; }
      if ((!K.caliyor() && Date.now() - bas > 500) || Date.now() - bas > 9000) { clearInterval(bekleSaat); K.bitir("veda"); }
    }, 150);
  }
  function novaAktif() { return !!(K && K.aktif()); }
  var izinKapali = false;
  function novaEngeli() {
    if (!K) return "Bu tarayıcıda Captain Nova gelemiyor.";
    if (!K.girisVar()) return B && B.enabled ? "Captain Nova'nın gelmesi için ana sayfada şifreyle giriş yapılmalı." : "Captain Nova bu cihazda kapalı (Gülce Hub girişi gerekir).";
    if (K.kalan() === 0) return SURE_DOLDU;
    if (navigator.onLine === false) return "İnternet yok, Captain Nova bu sefer gelemedi.";
    if (izinKapali) return "Mikrofon izni kapalı, Captain Nova seni duyamıyor. (Adres çubuğundaki simge → Site settings → Microphone → Allow)";
    return "";
  }
  /* Nova gidince düğme aynı yerde yeniden görünür; 2,5 sn basılmaz ki "Bitir"e ikinci dokunuş Nova'yı yeniden çağırmasın */
  var novaKilitSaat = 0;
  function novaDugme() {
    var b = $("novaBtn"), aktif = novaAktif(), az = b.hidden && !aktif;
    b.hidden = aktif;
    if (az) { b.disabled = true; clearTimeout(novaKilitSaat); novaKilitSaat = setTimeout(function () { b.disabled = false; }, 2500); }
  }
  $("novaBtn").addEventListener("click", function () {
    var engel = novaEngeli();
    if (engel) { mesaj(engel + " Sen yine oynamaya devam edebilirsin.", "yeni"); return; }
    $("novaBtn").hidden = true; /* şerit aynı hücreye girer; ikisi bir an bile alt alta durmaz */
    $("novaBar").hidden = false; $("novaBar").setAttribute("data-durum", "izin"); $("novaDurum").textContent = NOVA_YAZI.izin;
    K.baslat();
  });
  $("novaBitir").addEventListener("click", function () { if (K) K.bitir("dugme"); });
  if (K) { K.durumYukle(); K.izinDurumu(function (st) { izinKapali = st === "denied"; }); }

  /* ---------------- yükleme ---------------- */
  hizYaz();
  if (!window.Blockly || !RB) { $("loading").textContent = "Blok kütüphanesi yüklenemedi. Sayfayı yenile."; return; }
  RB.tanimla();
  fetch("content/seviyeler.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) {
      icerik = j; SEV = j.seviyeler || [];
      (j.kademeler || []).forEach(function (k) { KAD[k.id] = k; });
      $("loading").hidden = true;
      renderListe();
    })
    .catch(function () { $("loading").textContent = "Görevler yüklenemedi. İnternete bağlanıp yeniden dene."; });

  addEventListener("pageshow", function (e) { if (e.persisted && icerik) { data = R.oku(G.store.get(R.KEY, null)); if (!sev) renderListe(); } });
  /* Deneme kancası (yalnız tarayıcı denetimi için): seviye aç, programı bloklara yükle, çalıştır */
  window.GulceRoverDeneme = {
    ac: function (i) { seviyeAc(i); return !!sev; },
    yukle: function (prog) { RB.yukle(ws, prog, sev.bloklar); sayacYaz(); },
    calistir: calistir, program: function () { return RB.program(ws); }
  };
  G.registerSW("../sw.js");
})();
