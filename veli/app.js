/* Veli ekranı: Gülce'nin ilerlemesi. Üstte "Bu hafta" kartı (yığılmış çubuk grafik, öne çıkan sayılar, modül payı halkası,
   geçen haftayla kıyas çubukları), altında Captain Nova Konuşma Atölyesi, Kelime Kâşifi seviyeleri, Nova ile Dersler,
   Ses ve kelime oyunları, Okuma köşesi, modül kartları (son 7 gün mini grafiği, tekrar listesi), veli deneme alanı ve sürüm satırı.
   Grafikler veli/grafik.js'te (saf SVG fonksiyonları), haftalık hesap veli/hafta.js'te (pazartesi başlar, Europe/Istanbul).
   Veri buluttan okunur (shared/bulut.js). Bulut kapalıysa ya da internet yoksa bu cihazdaki Gülce kaydı gösterilir.
   Gülce kaydına hiçbir şey yazmaz; veli cihazında "Veli olarak oyna" panoya götürür, "Deneme kayıtlarımı sil"
   yalnız gulce.*.veli anahtarlarını siler (iki dokunuşla onay).
   Captain Nova Konuşma Atölyesi: günlük süre sınırı ve "Bugün +15 dk" konusma-worker'da (GET /durum, POST /ayar; ayarı yalnız
   veli hesabı değiştirebilir), sohbet, sesli okuma ve ders raporları "gulce.nova" kaydından (shared/nova.js).
   Nova ile Dersler: "gulce.dersler" (dersler/logic.js); ders raporları (tur "ders") Nova kartında "Ders" etiketiyle.
   Rover Görevleri: "gulce.rover" (rover/logic.js özet): çözülen görev, yıldız, kademe ilerlemesi.
   Piyano Stüdyosu: "gulce.piyano" (piyano/logic.js özet): bu haftanın pratik dakikası, öğrenilen notalar, çalışılan şarkılar.
   Aile yarışması: "gulce.yarisma" (yarisma/logic.js özet): son oyunlar. Veli cihazında "Aile yarışmasına katıl" düğmesi
   yarisma/?katil=1'i açar (Gülce tablette "Ailemi davet et" ile oda açınca). ?sahte=1 ile deneme kanalı.
   Şekil Atölyesi: "gulce.sekil" (sekil/logic.js özet): tangram, pentomino, simetri çözülen sayısı, ipucu, küp açınımı doğruları, küp çevir turları.
   Gülce'nin kitapları: biten hikâye kitapları salt okunur okuyucuda (resimler buluttaki hikayeResim belgelerinden).
   Duygu Pusulası: "gulce.duygu" (duygu/logic.js haftalik): bu hafta kaç nefes molası ve kaç etkinlik. Duygu içeriği gösterilmez
   (kayıtta da yoktur); çocuğun günlük duygu seçimi tabletteki yerel anahtarda kalır, burada okunmaz. */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, N = window.GulceNova, SL = window.SesLogic, GR = window.GulceGrafik;
  var WORKER = "https://gulce-konusma.erkayaemre.workers.dev";
  var SINIRLAR = [15, 30, 45, 60, 90, 120];
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* grafik.js'in döndürdüğü SVG metni (içindeki bütün metinler kaçışlı) */
  function grafik(svg, cls) { var d = el("div", cls); d.innerHTML = svg; return d; }

  var KEYS = ["gulce.stats", "gulce.bolme", "gulce.en", "gulce.kelime", "gulce.ses", "gulce.bilsem", "gulce.okuma", "gulce.konusma", "gulce.dersler", "gulce.rover", "gulce.dunya", "gulce.sekil", "gulce.piyano"];
  var NAMES = { "gulce.stats": "Çarpım Makinesi", "gulce.bolme": "Bölme Atölyesi", "gulce.en": "Novakid çalışması", "gulce.kelime": "Kelime Kâşifi", "gulce.ses": "Ses ve kelime oyunları", "gulce.bilsem": "BİLSEM denemesi", "gulce.okuma": "Okuma köşesi", "gulce.konusma": "Captain Nova Konuşma Atölyesi", "gulce.dersler": "Nova ile Dersler", "gulce.rover": "Rover Görevleri", "gulce.dunya": "Dünya Kâşifi", "gulce.sekil": "Şekil Atölyesi", "gulce.piyano": "Piyano Stüdyosu" };
  /* Modül görselleri (modules.json image, sw.js SHELL'de); görseli olmayanda simge */
  var GORSEL = { "gulce.stats": "carpim.webp", "gulce.bolme": "bolme.webp", "gulce.en": "ingilizce.webp", "gulce.ses": "ses.svg", "gulce.okuma": "okuma.webp", "gulce.dersler": "dersler.svg", "gulce.rover": "rover.svg", "gulce.dunya": "dunya.svg", "gulce.sekil": "sekil.svg", "gulce.piyano": "piyano.svg" };
  var GLIF = { "gulce.kelime": "Aa", "gulce.bilsem": "◈", "gulce.konusma": "N" };
  var BIRIM = { "gulce.okuma": "hikâye", "gulce.konusma": "sohbet", "gulce.dersler": "ders", "gulce.rover": "görev", "gulce.sekil": "bulmaca", "gulce.piyano": "çalışma" };
  var GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

  function localData() {
    var out = {};
    KEYS.concat(["gulce.nova", "gulce.yolculuk", "gulce.hikaye", "gulce.yarisma", "gulce.duygu"]).forEach(function (k) { try { var v = localStorage.getItem(k); if (v) out[k] = JSON.parse(v); } catch (e) {} });
    return out;
  }
  function sessionsOf(key, d) {
    return ((d && d.sessions) || []).filter(function (s) { return s && s.date; }).map(function (s) {
      if (key === "gulce.rover") return { key: key, date: s.date, time: s.time || "", total: 0, correct: 0, secs: Number(s.secs) || 0, title: roverAdi(s.level) };
      if (key === "gulce.sekil") return { key: key, date: s.date, time: s.time || "", total: Number(s.toplam) || 0, correct: Number(s.dogru) || 0, secs: Number(s.secs) || 0,
        title: ({ tangram: "Tangram", pentomino: "Pentomino", simetri: "Simetri", kup: "Küp açınımı", cevir: "Küp çevir" })[s.tur] || "" };
      if (key === "gulce.piyano") return { key: key, date: s.date, time: s.time || "", total: Number(s.soru) || 0, correct: Number(s.dogru) || 0, secs: Number(s.secs) || 0, title: PIYANO_TUR[s.tur] || "" };
      if (key === "gulce.dersler") return { key: key, date: s.date, time: s.time || "", total: Number(s.soru) || 0, correct: Number(s.dogru) || 0, secs: Number(s.secs) || 0, title: dersAdi(s.ders) };
      return { key: key, date: s.date, time: s.time || "", total: Number(key === "gulce.stats" ? s.asked : s.total) || 0, correct: Number(s.correct) || 0, secs: Number(s.secs) || 0, title: s.title || "" };
    });
  }
  /* Bugün dahil son 7 gün (cihazın yerel günü), eskiden yeniye */
  function dayList() {
    var d = new Date(), out = [];
    for (var i = 6; i >= 0; i--) out.push(G.dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i)));
    return out;
  }
  function gunKisa(g) { var p = g.split("-"); return ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"][new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; }
  function pct(c, t) { return t ? Math.round(100 * c / t) : 0; }
  function accCls(p) { return "acc " + (p >= 85 ? "ok" : p >= 65 ? "mid" : "low"); }
  function mins(secs) { var m = Math.round(secs / 60); return m < 1 && secs > 0 ? "<1 dk" : m + " dk"; }
  function sure(secs) { var m = Math.round(secs / 60); return m >= 60 ? Math.floor(m / 60) + " sa" + (m % 60 ? " " + (m % 60) + " dk" : "") : mins(secs); }
  function gunAy(g) { return (+g.slice(8)) + " " + AYLAR[+g.slice(5, 7) - 1]; }
  function tarih(g, t) { return g.slice(8) + "." + g.slice(5, 7) + (t ? " " + t : ""); }
  function aralik(bas, son) { return bas.slice(5, 7) === son.slice(5, 7) ? (+bas.slice(8)) + "–" + gunAy(son) : gunAy(bas) + " – " + gunAy(son); }
  function cipler(list, cls) {
    var d = el("div", "cipler");
    list.forEach(function (x) { d.appendChild(el("span", "cip" + (cls ? " " + cls : ""), x)); });
    return d;
  }
  function bolum(kutu, baslik, icerik) {
    var w = el("div"); w.appendChild(el("div", "et", baslik)); w.appendChild(icerik); kutu.appendChild(w);
  }
  function ministat(list) {
    var d = el("div", "ministat");
    list.forEach(function (x) { var c = el("div"); c.appendChild(el("b", null, x[0])); c.appendChild(el("span", null, x[1])); d.appendChild(c); });
    return d;
  }
  function halkaFig(svg, baslik, alt) {
    var f = el("figure"); f.innerHTML = svg;
    var c = el("figcaption"); c.appendChild(el("b", null, baslik)); if (alt) c.appendChild(document.createTextNode(alt)); f.appendChild(c);
    return f;
  }

  /* ---------------- tekrar listesi (modül kartlarında açılır) ---------------- */
  function hardCarpim(d) {
    var f = (d && d.facts) || {}, out = [];
    Object.keys(f).forEach(function (k) {
      var x = f[k], p = k.split("x"), w = (x.wrong || 0) - (x.right || 0) * 0.4;
      if (x.wrong > 0 && w > 0) out.push({ w: w, text: p[0] + " × " + p[1] + " = " + (+p[0] * +p[1]), small: x.wrong + " yanlış, " + (x.right || 0) + " doğru" });
    });
    return out.sort(function (a, b) { return b.w - a.w; }).slice(0, 12);
  }
  function hardBolme(d) {
    var it = (d && d.items) || {}, out = [];
    Object.keys(it).forEach(function (k) {
      var x = it[k]; if (!(x.wrong > 0 && x.streak < 2)) return;
      var q = x.q || {}, text;
      if (q.t === "terim") text = "Terim adı: " + (q.role || "");
      else if (q.a != null && q.b != null) text = q.a + " ÷ " + q.b + (q.q != null ? " = " + q.q + (q.r ? ", kalan " + q.r : "") : "");
      else text = k;
      out.push({ last: x.last || "", text: text, small: x.wrong + " yanlış" });
    });
    return out.sort(function (a, b) { return b.last.localeCompare(a.last); }).slice(0, 12);
  }
  function hardEn(d, lessons) {
    var it = (d && d.items) || {}, out = [];
    Object.keys(it).forEach(function (k) {
      var x = it[k]; if (!(x.wrong > 0 && x.streak < 2)) return;
      var item = lessons[k];
      out.push({ last: x.last || "", text: item ? (item.prompt || item.answer || k) : k,
        small: (item && item.answer && item.prompt ? "cevap: " + item.answer + ", " : "") + x.wrong + " yanlış" });
    });
    return out.sort(function (a, b) { return b.last.localeCompare(a.last); }).slice(0, 12);
  }
  function hardKelime(d, words) {
    var w = (d && d.words) || {}, out = [];
    Object.keys(w).forEach(function (k) {
      var x = w[k]; if (!(x.wrong > 0 && x.box <= 1 && x.seen > 0)) return;
      var info = words[k];
      out.push({ last: x.last || "", text: info ? info.en + " · " + info.tr : k, small: x.wrong + " yanlış" });
    });
    return out.sort(function (a, b) { return b.last.localeCompare(a.last); }).slice(0, 12);
  }

  /* BİLSEM: son 5 oturumda başarısı %60'ın altında kalan soru türleri */
  var BILSEM_TUR = { oruntu: "Örüntü", matris: "Tablo", analoji: "Şekil benzetme", farkli: "Farklı olan", sayi: "Sayı dizisi", kodlama: "Şifre çözme", ayna: "Ayna ve su", kup: "Küp sayma", "kup-cevir": "Küp çevirme", "kup-acinim": "Küp açınımı", hafiza: "Görsel hafıza", parca: "Kayıp parça" };
  function hardBilsem(d) {
    var sum = {};
    ((d && d.sessions) || []).slice(-5).forEach(function (s) {
      Object.keys(s.byType || {}).forEach(function (t) { var x = s.byType[t]; sum[t] = sum[t] || [0, 0]; sum[t][0] += x[0]; sum[t][1] += x[1]; });
    });
    return Object.keys(sum).filter(function (t) { return sum[t][1] >= 2 && sum[t][0] / sum[t][1] < 0.6; })
      .sort(function (a, b) { return sum[a][0] / sum[a][1] - sum[b][0] / sum[b][1]; })
      .map(function (t) { return { text: BILSEM_TUR[t] || t, small: "son denemelerde " + sum[t][0] + "/" + sum[t][1] + " doğru" }; });
  }

  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  /* İngilizce soru metinleri: "dersId:soruId" -> soru */
  function loadLessons() {
    return getJSON("../ingilizce/content/index.json").then(function (idx) {
      return Promise.all((idx.lessons || []).map(function (L) {
        return getJSON("../ingilizce/content/" + L.file).then(function (les) {
          var out = {};
          (les.topics || []).forEach(function (t) { (t.items || []).forEach(function (q) { out[les.id + ":" + q.id] = q; }); });
          return out;
        }).catch(function () { return {}; });
      }));
    }).then(function (parts) { return parts.reduce(function (a, p) { for (var k in p) a[k] = p[k]; return a; }, {}); })
      .catch(function () { return {}; });
  }
  var bankP = null;
  function loadBank() { return bankP || (bankP = getJSON("../kelime/content/kelimeler.json").catch(function () { bankP = null; return null; })); }
  /* Kelime kimliği → {en, tr} (emoji alanı kullanılmaz) */
  function loadWords() {
    return loadBank().then(function (bank) {
      if (!bank) return {};
      var out = {};
      (bank.groups || []).forEach(function (g) { (g.words || []).forEach(function (w) { out[w.id] = { en: w.en, tr: w.tr }; }); });
      return out;
    });
  }

  /* Modül kartlarına "Tekrar edilecekler" açılır listesi */
  function renderHard(data) {
    Promise.all([loadLessons(), loadWords()]).then(function (r) {
      N.oku(data["gulce.nova"]).kelimeler.forEach(function (w) { if (!r[1][w.id]) r[1][w.id] = w; });
      [
        ["gulce.stats", hardCarpim(data["gulce.stats"])],
        ["gulce.bolme", hardBolme(data["gulce.bolme"])],
        ["gulce.en", hardEn(data["gulce.en"], r[0])],
        ["gulce.kelime", hardKelime(data["gulce.kelime"], r[1])],
        ["gulce.bilsem", hardBilsem(data["gulce.bilsem"])]
      ].forEach(function (g) {
        var kart = document.querySelector('.mkart[data-key="' + g[0] + '"]');
        if (!kart || !g[1].length) return;
        var det = el("details"); det.appendChild(el("summary", null, "Tekrar edilecekler (" + g[1].length + ")"));
        var ul = el("ul");
        g[1].forEach(function (x) { var li = el("li", null, x.text + " "); li.appendChild(el("small", null, "(" + x.small + ")")); ul.appendChild(li); });
        det.appendChild(ul); kart.appendChild(det);
      });
    });
  }

  /* ---------------- modül kartları ---------------- */
  function renderModuller(all) {
    var box = $("moduller"), days = dayList(), today = G.today(), etiket = days.map(gunKisa);
    box.textContent = "";
    var acilmadi = [];
    KEYS.forEach(function (k) {
      var ses = all.filter(function (x) { return x.key === k; });
      if (!ses.length) { acilmadi.push(NAMES[k]); return; }
      var hafta = ses.filter(function (x) { return days.indexOf(x.date) >= 0; });
      var son = ses.reduce(function (a, x) { return (x.date + x.time) > (a.date + a.time) ? x : a; });
      var t = hafta.reduce(function (a, x) { return a + x.total; }, 0), c = hafta.reduce(function (a, x) { return a + x.correct; }, 0);
      var sn = hafta.reduce(function (a, x) { return a + x.secs; }, 0), nBugun = hafta.filter(function (x) { return x.date === today; }).length;
      var dakika = days.map(function (g) { return hafta.filter(function (x) { return x.date === g; }).reduce(function (a, x) { return a + x.secs; }, 0) / 60; });
      var sayiyla = !dakika.some(Boolean);   /* eski kayıtta süre yoksa set sayısı çizilir */
      var seri = sayiyla ? days.map(function (g) { return hafta.filter(function (x) { return x.date === g; }).length; }) : dakika;
      var birim = BIRIM[k] || "set";

      var kart = el("article", "mkart"); kart.setAttribute("data-key", k); kart.style.setProperty("--c", GR.renk(k));
      var bas = el("div", "mbas");
      if (GORSEL[k]) { var im = el("img"); im.src = "../img/moduller/" + GORSEL[k]; im.alt = ""; im.loading = "lazy"; bas.appendChild(im); }
      else bas.appendChild(el("span", "glif", GLIF[k] || "•"));
      var ad = el("div"); ad.appendChild(el("b", null, NAMES[k])); ad.appendChild(el("span", null, "Son çalışma: " + gunAy(son.date))); bas.appendChild(ad);
      kart.appendChild(bas);

      var ort = el("div", "mort"), sayiB = el("b");
      if (t) { var p = pct(c, t); sayiB.className = accCls(p); sayiB.textContent = "%" + p; sayiB.appendChild(el("small", null, "doğru")); }
      else { sayiB.textContent = String(hafta.length); sayiB.appendChild(el("small", null, birim)); }
      ort.appendChild(sayiB);
      ort.appendChild(grafik(GR.sparkline(seri, { renk: GR.renk(k), etiketler: etiket, birim: sayiyla ? birim : "dk", baslik: NAMES[k] + ", son 7 gün" })));
      kart.appendChild(ort);
      var alt = hafta.length
        ? "7 günde " + hafta.length + " " + birim + (t ? " · " + c + "/" + t + " doğru" : "") + (sn ? " · " + sure(sn) : "") + (nBugun ? " · bugün " + nBugun : "")
        : "Son 7 günde çalışma yok · toplam " + ses.length + " " + birim;
      kart.appendChild(el("div", "malt", alt));
      box.appendChild(kart);
    });
    if (!box.children.length) box.appendChild(el("p", "empty", "Henüz çalışma yok."));
    var ac = $("acilmadi"); ac.hidden = !acilmadi.length || acilmadi.length === KEYS.length;
    ac.textContent = "Henüz açılmadı: " + acilmadi.join(", ");
  }

  function renderRecent(all) {
    var box = $("recent"); box.textContent = "";
    var list = all.slice().sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); }).slice(0, 12);
    if (!list.length) { box.appendChild(el("p", "empty", "Henüz çalışma yok.")); return; }
    var tb = el("table");
    list.forEach(function (s) {
      var tr = el("tr");
      tr.appendChild(el("td", null, tarih(s.date, s.time)));
      if (s.key === "gulce.okuma" || s.key === "gulce.konusma" || (s.key === "gulce.dersler" && !s.total)) {
        tr.appendChild(el("td", null, NAMES[s.key] + (s.title ? ": " + s.title : "")));
        tr.appendChild(el("td", "n", mins(s.secs)));
        tr.appendChild(el("td", "n", "✓"));
      } else {
        var p = pct(s.correct, s.total);
        tr.appendChild(el("td", null, NAMES[s.key]));
        tr.appendChild(el("td", "n", s.correct + "/" + s.total));
        var td = el("td", "n"); td.appendChild(el("span", s.total ? accCls(p) : "muted", s.total ? "%" + p : "-")); tr.appendChild(td);
      }
      tb.appendChild(tr);
    });
    box.appendChild(tb);
  }

  /* ---------------- Okuma köşesi ---------------- */
  function renderOkuma(d) {
    var box = $("okuma"); box.textContent = "";
    var ses = ((d && d.sessions) || []).filter(function (s) { return s && s.date; });
    var days = dayList(), today = G.today();
    var nToday = ses.filter(function (s) { return s.date === today; }).length;
    var nWeek = ses.filter(function (s) { return days.indexOf(s.date) >= 0; }).length;
    box.appendChild(ministat([[String(nToday), "bugün · hikâye"], [String(nWeek), "son 7 gün · hikâye"], [String(ses.length), "toplam · hikâye"]]));
    var by = {};
    ses.forEach(function (s) {
      var id = s.story || s.title; if (!id) return;
      var x = by[id] || (by[id] = { title: s.title || id, level: s.level, n: 0, last: "" });
      x.n++; if (s.date > x.last) x.last = s.date;
    });
    var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.last.localeCompare(a.last); });
    if (!list.length) { box.appendChild(el("p", "empty", "Henüz bitirilen hikâye yok.")); return; }
    var satir = function (x) {
      var li = el("li");
      li.appendChild(el("span", null, x.title));
      if (x.level) li.appendChild(el("span", "pil", "Seviye " + x.level));
      li.appendChild(el("em", null, x.n + "× · " + tarih(x.last)));
      return li;
    };
    box.appendChild(el("h3", null, "Okuduğu hikâyeler"));
    var ul = el("ul", "liste"); list.slice(0, 5).forEach(function (x) { ul.appendChild(satir(x)); }); box.appendChild(ul);
    if (list.length > 5) {
      var det = el("details", "ac"); det.appendChild(el("summary", null, "Bütün hikâyeler (" + list.length + ")"));
      var ul2 = el("ul", "liste"); list.slice(5).forEach(function (x) { ul2.appendChild(satir(x)); }); det.appendChild(ul2);
      box.appendChild(det);
    }
  }

  /* ---------------- Ses ve kelime oyunları ---------------- */
  function renderSes(d) {
    var box = $("ses"); box.textContent = "";
    if (!SL) { box.appendChild(el("p", "empty", "Özet yüklenemedi.")); return; }
    Promise.all([getJSON("../ses/content/dolch.json"), getJSON("../ses/content/phonics.json")]).then(function (r) {
      var sm = SL.summary(SL.build(r[0], r[1]), d);
      var hal = el("div", "halkalar");
      hal.appendChild(halkaFig(GR.dolum(sm.step + 1, sm.steps, { etiket: (sm.step + 1) + "/" + sm.steps, renk: GR.renk("gulce.ses"), baslik: "Phonics basamağı" }), "Phonics", "basamak"));
      hal.appendChild(halkaFig(GR.dolum(sm.dolchLearned, sm.dolchTotal, { alt: "/ " + sm.dolchTotal, renk: "#FFD166", baslik: "Öğrenilen Dolch kelime" }), "Dolch", "öğrenilen kelime"));
      hal.appendChild(halkaFig(GR.dolum(sm.levelSeen, sm.levelTotal, { alt: "/ " + sm.levelTotal, renk: "#6FC8FF", baslik: sm.levelTitle + " seviyesinde başlanan kelime" }), sm.levelTitle || "Seviye", sm.levelTitleTr ? sm.levelTitleTr + " · başladı" : "başladı"));
      box.appendChild(hal);
      box.appendChild(el("p", "not", "Phonics: " + sm.stepTitle + " (" + sm.stepDone + "/" + sm.stepTotal + " ses oturdu) · Dolch: " + sm.dolchSeen + " kelime görüldü, " + sm.levelSeen + "/" + sm.levelTotal + " " + sm.levelTitle + " kelimesi başladı."));
      if (sm.hard.length) {
        box.appendChild(el("h3", null, "Zorlandıkları"));
        box.appendChild(cipler(sm.hard.slice(0, 12).map(function (h) { return h.word + " · " + h.tr; })));
      }
    }).catch(function () { box.appendChild(el("p", "empty", "Özet yüklenemedi. İnternete bağlanıp sayfayı yenile.")); });
  }

  /* ---------------- Captain Nova Konuşma Atölyesi ---------------- */
  var novaBugunSn = 0;
  function novaHalka(kullanilanSn, sinirSn) {
    var m = Math.round((kullanilanSn || 0) / 60), s = Math.round((sinirSn || 0) / 60);
    $("novaHalka").innerHTML = GR.dolum(m, s, { alt: s ? "/ " + s + " dk" : "dk bugün", renk: "#9B8CFF", baslik: "Bugün Nova ile", birim: "dk" });
  }
  function renderKonusma(d, nova) {
    var box = $("konusma"); box.textContent = "";
    var ses = ((d && d.sessions) || []).filter(function (s) { return s && s.date; });
    var days = dayList(), today = G.today();
    var top = function (list) { return list.reduce(function (a, s) { return a + (Number(s.secs) || 0); }, 0); };
    var bugun = ses.filter(function (s) { return s.date === today; }), hafta = ses.filter(function (s) { return days.indexOf(s.date) >= 0; });
    novaBugunSn = top(bugun);
    if (!$("konusmaAyar").children.length) {
      novaHalka(novaBugunSn, 0);
      $("konusmaAyar").appendChild(el("p", "muted small", B && B.enabled && B.session() ? "Süre ayarı yükleniyor…" : "Günlük sınır ve \"Bugün +15 dk\" bulut girişiyle açılır."));
    }
    box.appendChild(ministat([[mins(top(bugun)), "bugün · " + bugun.length + " sohbet"], [mins(top(hafta)), "son 7 gün · " + hafta.length + " sohbet"], [String(ses.length), "toplam sohbet"]]));
    renderNova(nova);
  }

  /* Raporlar: son 7 günün en sık zorlandıkları (çip bulutu) + sohbet, sesli okuma ve ders raporları (en yeni önce, kompakt kartlar) */
  var AKICILIK = { akici: "Akıcı", gelisiyor: "Gelişiyor", zorlaniyor: "Zorlanıyor" };
  function raporKart(o) {
    var okuma = N.okumaMi(o), ders = N.dersMi && N.dersMi(o), ok = o.okuma || {}, x = o.ders || {};
    var det = el("details", "rapor"), sm = el("summary");
    sm.appendChild(el("span", "tarih", tarih(o.date, o.time)));
    sm.appendChild(el("span", "tur" + (okuma ? " okuma" : ders ? " ders" : ""), okuma ? "Sesli okuma" : ders ? "Ders · " + (o.dersBaslik || dersAdi(o.dersId) || "") : "Sohbet"));
    sm.appendChild(el("span", "sure", mins(o.secs) + (ders && x.soruSayisi ? " · " + x.dogruCevap + "/" + x.soruSayisi + " doğru" : o.seviye && !ders ? " · " + o.seviye : "")));
    var ana = ders ? (x.veliOzeti || o.ozet) : okuma && ok.veliOzeti ? ok.veliOzeti : o.ozet;
    var tek = okuma && o.hikaye ? o.hikaye + (ana ? ": " + ana : "") : ana;
    if (tek) sm.appendChild(el("span", "tek", tek));
    det.appendChild(sm);
    var ic = el("div", "ic");
    if (okuma) {
      var ak = AKICILIK[ok.akicilik], akm = (ak || "") + (ak && ok.oran != null ? " · " : "") + (ok.oran != null ? "okunan kelime %" + Math.round(ok.oran * 100) : "");
      if (o.hikaye || akm) ic.appendChild(el("p", "small muted", (o.hikaye ? "Hikâye: " + o.hikaye : "") + (o.hikaye && akm ? " · " : "") + (akm ? "Akıcılık: " + akm : "")));
    }
    if (ana) ic.appendChild(el("p", null, ana));
    if (okuma && ok.takildigi && ok.takildigi.length) bolum(ic, "Takıldığı kelimeler", cipler(ok.takildigi));
    if (ders) {
      if (x.anladigi && x.anladigi.length) bolum(ic, "Anladıkları", cipler(x.anladigi, "ok"));
      var zd = x.zorlandigi && x.zorlandigi.length ? x.zorlandigi : o.zorlandigi;
      if (zd && zd.length) bolum(ic, "Zorlandıkları", cipler(zd));
      if (o.tekrar && o.tekrar.length) bolum(ic, "Tekrar edilecek terimler", cipler(o.tekrar, "mavi"));
    } else {
      if (o.zorlandigi && o.zorlandigi.length) bolum(ic, "Zorlandıkları", cipler(o.zorlandigi));
      if (o.hatalar && o.hatalar.length) {
        var hd = el("div", "cipler");
        o.hatalar.forEach(function (h) {
          var c = el("span", "hata");
          c.appendChild(el("s", null, h.soyledigi)); c.appendChild(document.createTextNode("→")); c.appendChild(el("b", null, h.dogrusu));
          if (h.aciklama) c.appendChild(el("small", null, h.aciklama));
          hd.appendChild(c);
        });
        bolum(ic, "Hatalar · söylediği → doğrusu", hd);
      }
      if (o.iyiKullandigi && o.iyiKullandigi.length) bolum(ic, "İyi kullandıkları", cipler(o.iyiKullandigi, "ok"));
      if (o.tekrar && o.tekrar.length) bolum(ic, "Kelime Kâşifi'ne eklenenler", cipler(o.tekrar, "mavi"));
    }
    det.appendChild(ic);
    return det;
  }
  function renderNova(nova) {
    var box = $("novaRapor"); box.textContent = "";
    var kayit = N.oku(nova), list = kayit.oturumlar.slice().reverse();
    var sik = N.sikZorlanan(kayit, dayList(), 14);
    if (sik.length) {
      box.appendChild(el("h3", null, "Zorlandığı kelimeler · son 7 gün"));
      var cp = el("div", "cipler");
      sik.forEach(function (x) { cp.appendChild(el("span", "cip" + (x.sayi >= 3 ? " b3" : x.sayi === 2 ? " b2" : ""), x.metin + (x.sayi > 1 ? " ×" + x.sayi : ""))); });
      box.appendChild(cp);
    }
    box.appendChild(el("h3", null, "Son raporlar"));
    if (!list.length) { box.appendChild(el("p", "empty", "Henüz rapor yok. En az 1 dakikalık her sohbet, sesli okuma ya da dersten sonra burada bir özet çıkar.")); return; }
    list.slice(0, 5).forEach(function (o, i) { var k = raporKart(o); if (i === 0) k.open = true; box.appendChild(k); });
    if (list.length > 5) {
      var eski = el("details", "eski"); eski.appendChild(el("summary", null, "Daha eski raporlar (" + (list.length - 5) + ")"));
      list.slice(5).forEach(function (o) { eski.appendChild(raporKart(o)); });
      box.appendChild(eski);
    }
  }

  /* ---------------- Nova ile Dersler ---------------- */
  var dersListesi = null, dersAdlari = {};
  function dersAdi(id) { return dersAdlari[id] || id || ""; }
  function loadDersler() {
    return dersListesi || (dersListesi = getJSON("../dersler/content/dersler.json").then(function (b) {
      (b.lessons || []).forEach(function (d) { dersAdlari[d.id] = d.baslik; });
      return b.lessons || [];
    }).catch(function () { dersListesi = null; return []; }));
  }
  var KONU_AD = { math: "Math", science: "Science" }, KONU_TR = { math: "matematik", science: "fen" };
  function renderDersler(d) {
    var box = $("dersler"); box.textContent = "";
    var DL = window.GulceDersler; if (!DL) return;
    var kayit = DL.oku(d);
    loadDersler().then(function (lessons) {
      box.textContent = "";
      var il = DL.ilerleme(lessons, kayit), tamam = il.math.tamam + il.science.tamam;
      var hal = el("div", "halkalar");
      hal.appendChild(halkaFig(GR.dolum(tamam, lessons.length, { alt: "/ " + lessons.length, renk: GR.renk("gulce.dersler"), baslik: "Biten ders" }), "Biten ders", "toplam"));
      ["math", "science"].forEach(function (k) {
        hal.appendChild(halkaFig(GR.dolum(il[k].tamam, il[k].toplam, { alt: "/ " + il[k].toplam, renk: k === "math" ? "#A8E86A" : "#5EE6C8", baslik: KONU_AD[k] + " biten ders" }), KONU_AD[k], KONU_TR[k]));
      });
      box.appendChild(hal);
      if (!kayit.sessions.length) { box.appendChild(el("p", "empty", "Henüz ders yok.")); return; }
      var dz = el("p", "duz");
      dz.appendChild(el("span", null, kayit.sessions.length + " oturum"));
      dz.appendChild(el("span", null, "toplam " + sure(kayit.sessions.reduce(function (a, s) { return a + (Number(s.secs) || 0); }, 0))));
      box.appendChild(dz);
      var biten = lessons.filter(function (x) { return kayit.dersler[x.id] && kayit.dersler[x.id].tamam; });
      if (biten.length) {
        box.appendChild(el("h3", null, "Biten dersler"));
        box.appendChild(cipler(biten.map(function (x) { var r = kayit.dersler[x.id]; return x.baslik + " (" + x.baslikTr + ") " + new Array((r.yildiz || 1) + 1).join("★"); }), "ok"));
      }
      box.appendChild(el("p", "not", "Ders raporları Captain Nova kartında, \"Ders\" etiketiyle."));
    });
  }

  /* Rover Görevleri: çözülen görev ve yıldız, kademe ilerlemesi (rover/logic.js; seviyeler rover/content/seviyeler.json) */
  var roverP = null, roverAd = {};
  function loadRover() {
    return roverP || (roverP = getJSON("../rover/content/seviyeler.json").then(function (j) {
      (j.seviyeler || []).forEach(function (x, i) { roverAd[x.id] = (i + 1) + ". " + x.ad; });
      return j;
    }).catch(function () { roverP = null; return null; }));
  }
  function roverAdi(id) { return roverAd[id] ? "Görev " + roverAd[id] : ""; }
  function renderRover(d) {
    var RV = window.GulceRover, box = $("rover"); if (!RV || !box) return;
    loadRover().then(function (ic) {
      box.textContent = "";
      if (!ic) { box.appendChild(el("p", "empty", "Özet yüklenemedi.")); return; }
      var oz = RV.ozet(ic, d), k = RV.oku(d);
      var hal = el("div", "halkalar");
      hal.appendChild(halkaFig(GR.dolum(oz.cozulen, oz.toplam, { alt: "/ " + oz.toplam, renk: GR.renk("gulce.rover"), baslik: "Çözülen görev" }), "Görev", "çözüldü"));
      hal.appendChild(halkaFig(GR.dolum(oz.yildiz, oz.enCok, { alt: "/ " + oz.enCok, renk: "#FFD166", baslik: "Toplanan yıldız" }), "Yıldız", "toplanan"));
      box.appendChild(hal);
      if (!oz.cozulen) { box.appendChild(el("p", "empty", "Henüz görev çözülmedi.")); return; }
      box.appendChild(cipler(oz.kademeler.map(function (x) { return x.ad + " " + x.cozulen + "/" + x.toplam; }), "ok"));
      var bugun = k.sessions.filter(function (s) { return s.date === G.today(); }).length, nova = k.sessions.filter(function (s) { return s.nova; }).length;
      box.appendChild(el("p", "not", (oz.siradaki ? "Sıradaki: " + roverAd[oz.siradaki.id] + ". " : "Bütün görevler bitti. ") +
        (bugun ? "Bugün " + bugun + " görev çözdü. " : "") + (nova ? nova + " görevde Captain Nova'dan ipucu aldı." : "")));
    });
  }

  /* Şekil Atölyesi: "gulce.sekil" (sekil/logic.js). Üç oyunda çözülen bulmaca, ipucusuz çözülen, küp açınımı doğruları. */
  var sekilP = null;
  function loadSekil() {
    return sekilP || (sekilP = Promise.all(["tangram", "pentomino", "simetri"].map(function (t) { return getJSON("../sekil/content/" + t + ".json"); }))
      .then(function (j) { return { tangram: j[0], pentomino: j[1], simetri: j[2] }; })
      .catch(function () { sekilP = null; return null; }));
  }
  function renderSekil(d) {
    var SK = window.GulceSekil, box = $("sekil"); if (!SK || !box) return;
    loadSekil().then(function (ic) {
      box.textContent = "";
      if (!ic) { box.appendChild(el("p", "empty", "Bulmaca listesi yüklenemedi.")); return; }
      var o = SK.ozet(ic, d, G.today());
      box.appendChild(ministat([[o.tangram.cozulen + "/" + o.tangram.toplam, "tangram"], [o.pentomino.cozulen + "/" + o.pentomino.toplam, "pentomino"], [o.simetri.cozulen + "/" + o.simetri.toplam, "simetri"]]));
      if (!o.sessions) { box.appendChild(el("p", "empty", "Henüz bulmaca çözülmedi.")); return; }
      var ipsuz = o.tangram.ipucsuz + o.pentomino.ipucsuz + o.simetri.ipucsuz;
      var c = [ipsuz + " bulmaca ipucusuz", o.ipucu + " ipucu kullandı"];
      if (o.kup.toplam) c.push("Küp açınımı: " + o.kup.dogru + "/" + o.kup.toplam + " doğru (" + o.kup.tur + " tur)");
      if (o.cevir && o.cevir.tur) c.push("Küp çevir: " + o.cevir.tur + " tur, " + o.cevir.enKisa + "/" + o.cevir.gorev + " görev en kısa yoldan");
      if (o.bugun) c.push("Bugün " + o.bugun + " bulmaca");
      box.appendChild(cipler(c, "ok"));
    });
  }

  /* Duygu Pusulası: "gulce.duygu" (duygu/logic.js). Yalnız bu haftanın sayıları; hangi duygu seçildiği yoktur. */
  function renderDuygu(d) {
    var DY = window.GulceDuygu, box = $("duygu"); if (!DY || !box) return;
    box.textContent = "";
    var h = DY.haftalik(d, G.today());
    box.appendChild(ministat([[String(h.nefes), "nefes molası"], [mins(h.nefesSn), "nefes süresi"], [String(h.etkinlik), "etkinlik"]]));
    if (!h.toplam) box.appendChild(el("p", "empty", "Henüz Duygu Pusulası etkinliği yapılmadı."));
  }

  /* Günlük süre sınırı (Worker). Ayarı yalnız veli hesabı değiştirebilir; Gülce hesabında yalnız okunur. */
  function istek(yol, govde) {
    return B.idToken().then(function (id) {
      var h = { Authorization: "Bearer " + id };
      if (govde) h["Content-Type"] = "application/json";
      return fetch(WORKER + yol, { method: govde ? "POST" : "GET", headers: h, body: govde ? JSON.stringify(govde) : undefined, cache: "no-store" });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.hata || r.status); return j; }); });
  }
  function renderSure(j, mesaj) {
    var box = $("konusmaAyar"); box.textContent = "";
    var veli = B.profile() === "veli";
    var g = j.gulce || {};
    novaHalka(g.kullanilanSn || 0, g.sinirSn || 0);
    var ust = el("p", "small");
    ust.appendChild(el("b", null, "Kalan " + mins(g.kalanSn || 0)));
    ust.appendChild(document.createTextNode(" · bugün " + mins(g.kullanilanSn || 0) + " / " + mins(g.sinirSn || 0) + (j.ekDk ? " (bugün +" + j.ekDk + " dk ek)" : "")));
    box.appendChild(ust);
    var sec = el("div", "secim"); sec.setAttribute("role", "group"); sec.setAttribute("aria-label", "Günlük sınır");
    sec.appendChild(el("span", "muted small", "Günlük sınır:"));
    SINIRLAR.forEach(function (dk) {
      var b = el("button", "sec", dk + " dk"); b.type = "button";
      b.setAttribute("aria-pressed", String(j.gunlukDk === dk)); b.disabled = !veli;
      b.addEventListener("click", function () { ayarYaz({ gunlukDk: dk }); });
      sec.appendChild(b);
    });
    box.appendChild(sec);
    if (veli) {
      var ek = el("button", "ekle", "Bugün +15 dk"); ek.type = "button";
      ek.addEventListener("click", function () { ayarYaz({ bugunEkDk: 15 }); });
      box.appendChild(ek);
      if (j.veli && j.veli.kullanilanSn) box.appendChild(el("p", "muted small", "Senin denemelerin bugün " + mins(j.veli.kullanilanSn) + " (Gülce'nin süresinden düşmez)."));
    } else box.appendChild(el("p", "muted small", "Sınırı veli hesabı değiştirebilir."));
    if (mesaj) box.appendChild(el("p", "muted small", mesaj));
  }
  function ayarYaz(govde) {
    istek("/ayar", govde).then(function (j) { renderSure(j, "Kaydedildi."); }, function () {
      var p = el("p", "err small", "Kaydedilemedi. İnternete bağlanıp tekrar dene."); $("konusmaAyar").appendChild(p);
    });
  }
  function sureYukle() {
    if (!(B && B.enabled && B.session())) return;
    istek("/durum").then(function (j) { renderSure(j); }, function () {
      var box = $("konusmaAyar"); box.textContent = "";
      novaHalka(novaBugunSn, 0);
      box.appendChild(el("p", "muted small", "Süre ayarına şu an ulaşılamadı."));
    });
  }

  /* ---------------- Bu hafta (veli/hafta.js + veli/grafik.js) ---------------- */
  var haftaGeri = 0, haftaData = {};
  function fark(bu, once, birim) {
    var f = bu - once;
    return el("small", f > 0 ? "up" : f < 0 ? "down" : "same", f > 0 ? "▲ " + f + " " + birim : f < 0 ? "▼ " + (-f) + " " + birim : "= geçen haftayla aynı");
  }
  function renderHafta(data) {
    if (data) haftaData = data;
    var H = window.GulceHafta, box = $("hafta"); if (!H || !box || !GR) return;
    var o;
    try { o = H.ozet(haftaData, Date.now(), haftaGeri); } catch (e) { $("haftaKart").hidden = true; return; }
    var on = o.onceki;
    $("haftaKart").hidden = false;
    $("haftaBaslik").textContent = o.buHafta ? "Bu hafta" : "Geçen hafta";
    $("haftaAralik").textContent = aralik(o.bas, o.son);
    $("haftaBu").setAttribute("aria-pressed", String(o.buHafta));
    $("haftaGecen").setAttribute("aria-pressed", String(!o.buHafta));
    box.textContent = "";
    if (o.bos) { box.appendChild(el("p", "empty", o.buHafta ? "Bu hafta henüz çalışma yok." : "Geçen hafta çalışma yok.")); return; }

    /* Gün gün dakika (yığılmış) + öne çıkan sayılar */
    var ust = el("div", "hust");
    box.appendChild(ust);
    /* çizim genişliği kutunun genişliği: geniş ekranda sol sütun (~%60), dar ekranda tamamı */
    var gen = box.clientWidth * (matchMedia("(min-width: 900px)").matches ? 0.6 : 1);
    ust.appendChild(grafik(GR.yiginCubuk(o.gunluk.map(function (g, i) {
      return { etiket: GUN_KISA[i], vurgu: g.gun === o.bugun, parcalar: g.parcalar.map(function (p) { return { key: p.key, ad: p.ad, deger: p.sn / 60 }; }) };
    }), { baslik: "Gün gün çalışma dakikası", genislik: gen }), "yigin"));
    var tiles = el("div", "oneler");
    [[o.aktifGun + "/7", "çalıştığı gün", o.aktifGun, on.aktifGun, "gün"],
      [sure(o.sn), "toplam süre", Math.round(o.sn / 60), Math.round(on.sn / 60), "dk"],
      [String(o.kelime.yeni), "yeni kelime", o.kelime.yeni, on.kelime.yeni, "kelime"],
      [mins(o.novaSn), "Nova ile (sohbet, ders)", Math.round(o.novaSn / 60), Math.round(on.novaSn / 60), "dk"]].forEach(function (x) {
      var c = el("div", "one"); c.appendChild(el("b", null, x[0])); c.appendChild(el("span", null, x[1]));
      if (o.oncekiVeriVar) c.appendChild(fark(x[2], x[3], x[4]));
      tiles.appendChild(c);
    });
    var sag = el("div"); sag.appendChild(tiles);
    if (!o.oncekiVeriVar) sag.appendChild(el("p", "not", o.buHafta ? "Geçen hafta veri yok." : "Bir önceki hafta veri yok."));
    ust.appendChild(sag);

    var alt = el("div", "halt");
    /* Modül payı (halka) + açıklama; ayrıntı tablosu açılır */
    var payKutu = el("div");
    payKutu.appendChild(el("h3", null, "Modüllere göre süre"));
    var sureli = o.moduller.filter(function (m) { return m.sn > 0; }).sort(function (a, b) { return b.sn - a.sn; });
    if (sureli.length) {
      var pay = el("div", "pay");
      pay.appendChild(grafik(GR.halka(sureli.map(function (m) { return { key: m.key, ad: m.ad, deger: m.sn / 60 }; }), { merkez: String(Math.round(o.sn / 60)), alt: "dakika", baslik: "Modüllere göre süre payı" })));
      var lj = el("ul", "lejant");
      sureli.forEach(function (m) {
        var li = el("li"), i = el("i"); i.style.background = GR.renk(m.key); li.appendChild(i);
        li.appendChild(el("span", null, m.ad)); li.appendChild(el("em", null, mins(m.sn) + " · %" + Math.round(100 * m.sn / o.sn)));
        lj.appendChild(li);
      });
      pay.appendChild(lj); payKutu.appendChild(pay);
    } else payKutu.appendChild(el("p", "empty small", "Bu haftanın kayıtlarında süre yok."));
    if (o.moduller.length) {
      var det = el("details", "ac"); det.appendChild(el("summary", null, "Modül ayrıntısı"));
      var tb = el("table");
      o.moduller.forEach(function (m) {
        var tr = el("tr");
        tr.appendChild(el("td", null, m.ad));
        tr.appendChild(el("td", "n", m.gun + " gün"));
        tr.appendChild(el("td", "n", m.birim === "soru" ? (m.soru ? m.soru + " soru" : m.oturum + " set") : m.oturum + " " + m.birim));
        tr.appendChild(el("td", "n", m.sn ? mins(m.sn) : "-"));
        tb.appendChild(tr);
      });
      det.appendChild(tb); payKutu.appendChild(det);
    }
    alt.appendChild(payKutu);

    /* Geçen haftayla: her ölçü için iki ince çubuk */
    var kk = el("div");
    kk.appendChild(el("h3", null, o.buHafta ? "Geçen haftayla" : "Bir önceki haftayla"));
    if (o.oncekiVeriVar && o.kiyas.length) {
      var lg = el("div", "klejant"), g1 = el("span"), g2 = el("span"), i1 = el("i"), i2 = el("i");
      i1.style.background = "#6A7299"; i2.style.background = "#5EE6C8";
      g1.appendChild(i1); g1.appendChild(document.createTextNode(o.buHafta ? "geçen hafta" : "önceki hafta"));
      g2.appendChild(i2); g2.appendChild(document.createTextNode(o.buHafta ? "bu hafta" : "geçen hafta"));
      lg.appendChild(g1); lg.appendChild(g2); kk.appendChild(lg);
      var RK = { "Çalıştığı gün": "#5EE6C8", "Toplam süre": "#6FC8FF", "Çözdüğü soru": "#A8E86A", "Yeni kelime": "#FFD166", "Nova ile dakika": "#9B8CFF" };
      var ks = el("div", "kiyas");
      o.kiyas.forEach(function (x) {
        var r = el("div", "krow");
        r.appendChild(el("span", null, x.ad));
        r.appendChild(grafik(GR.kiyasCubuk(x.onceki, x.bu, { ad: x.ad, birim: x.birim, renk: RK[x.ad] || "#5EE6C8" })));
        var em = el("em", null, x.bu + " " + x.birim + " "); em.appendChild(el("small", null, "/ " + x.onceki)); r.appendChild(em);
        ks.appendChild(r);
      });
      kk.appendChild(ks);
      if (o.buHafta) kk.appendChild(el("p", "not", "Hafta sürüyor; kıyas geçen haftanın tamamıyla."));
    } else kk.appendChild(el("p", "empty small", o.buHafta ? "Geçen hafta veri yok; kıyas gelecek hafta başlar." : "Bir önceki hafta veri yok."));
    alt.appendChild(kk);
    box.appendChild(alt);

    /* Kelime ve ders satırı */
    var k = o.kelime, dz = el("p", "duz"), kp = [];
    if (k.yeni) kp.push([k.yeni, " yeni kelimeyle tanıştı"]);
    if (k.ogrenilen) kp.push([k.ogrenilen, " kelimeyi öğrendi (Jüpiter yörüngesi)"]);
    if (k.novaEklenen) kp.push([k.novaEklenen, " kelime Nova'dan tekrara eklendi"]);
    if (o.dersler && o.dersler.tamam) kp.push([o.dersler.tamam, " Nova dersi bitti"]);
    if (o.okuma.sayi) kp.push([o.okuma.sayi, " hikâye okudu"]);
    kp.forEach(function (x) { var s = el("span"); s.appendChild(el("b", null, String(x[0]))); s.appendChild(document.createTextNode(x[1])); dz.appendChild(s); });
    if (kp.length) box.appendChild(dz);
  }
  var boyutT = 0, sonGen = 0;
  addEventListener("resize", function () {
    clearTimeout(boyutT);
    boyutT = setTimeout(function () { var w = $("hafta").clientWidth; if (w && Math.abs(w - sonGen) > 40) { sonGen = w; renderHafta(); } }, 200);
  });
  $("haftaBu").addEventListener("click", function () { haftaGeri = 0; renderHafta(); });
  $("haftaGecen").addEventListener("click", function () { haftaGeri = 1; renderHafta(); });

  /* Hikâye atölyesi: "gulce.hikaye" (hikaye/logic.js). Biten kitap sayısı, son kitabın kapağı ve başlığı.
     Çizimler bulutta yok; kapak çizimiyse kayıttaki küçük kopyası görünür, banka resmiyse resim dosyası. */
  function renderHikaye(d) {
    var box = $("hikaye"), HK = window.GulceHikaye; box.textContent = "";
    if (!HK) return;
    var o = HK.ozet(d, G.today());
    box.appendChild(ministat([[String(o.biten), "rafta · kitap"], [String(o.sayfa), "toplam · sayfa"], [String(o.novaDk), "Nova ile · dk"]]));
    if (!o.son) { box.appendChild(el("p", "empty", o.taslak ? "Yarım kalan " + o.taslak + " hikâyesi var, henüz biten kitap yok." : "Henüz yazılan kitap yok.")); return; }
    var son = el("div", "hk-son"), kp = el("span", "hk-kapak", "✎");
    if (o.son.kapak) { kp.textContent = ""; var im = el("img"); im.alt = ""; im.src = o.son.kapak.tur === "banka" ? "../hikaye/resim/k/" + o.son.kapak.deger + ".webp" : o.son.kapak.deger; kp.appendChild(im); }
    son.appendChild(kp);
    var y = el("div");
    y.appendChild(el("em", null, "Son kitap · " + tarih(o.son.tarih) + " · " + o.son.sayfa + " sayfa"));
    y.appendChild(el("b", null, o.son.baslik));
    if (o.son.ilk) y.appendChild(el("q", null, o.son.ilk));
    son.appendChild(y); box.appendChild(son);
    if (o.kitaplar.length > 1) {
      var det = el("details", "ac"); det.appendChild(el("summary", null, "Bütün kitaplar (" + o.biten + ")"));
      var ul = el("ul", "liste");
      o.kitaplar.forEach(function (x) { var li = el("li"); li.appendChild(el("span", null, x.baslik)); li.appendChild(el("em", null, x.sayfa + " sayfa · " + tarih(x.tarih))); ul.appendChild(li); });
      det.appendChild(ul); box.appendChild(det);
    }
    if (o.taslak) box.appendChild(el("p", "empty", "Yarım kalan hikâye: " + o.taslak));
  }

  /* Gülce'nin kitapları: yalnız biten kitaplar (hikaye/logic.js veliKitaplari; taslak ve silinen görünmez), salt okunur
     okuyucu. Resimler: banka resmi dosyadan, çizim ve AI resimleri buluttaki resim belgesinden (shared/bulut.js hikayeResim;
     veli hesabı yalnız okur). Düzenleme ve silme yok. */
  var vkResim = {};
  function vkResimAl(anahtar) {
    if (vkResim[anahtar]) return vkResim[anahtar];
    vkResim[anahtar] = B && B.hikayeResim ? B.hikayeResim.al(anahtar) : Promise.resolve(null);
    return vkResim[anahtar];
  }
  function vkResimKoy(kutu, k, s, i, kucuk) {
    kutu.textContent = "";
    var r = s && s.resim;
    if (!r) { if (i === 0 && k.kapak) { var im0 = el("img"); im0.alt = ""; im0.src = k.kapak; kutu.appendChild(im0); } else kutu.appendChild(el("span", null, kucuk ? "✎" : "Bu sayfanın resmi yok")); return; }
    var img = el("img"); img.alt = "";
    if (r.tur === "banka") { img.src = "../hikaye/resim/" + (kucuk ? "k/" : "") + r.id + ".webp"; kutu.appendChild(img); return; }
    if (kucuk && k.kapak) { img.src = k.kapak; kutu.appendChild(img); return; }
    kutu.appendChild(el("span", null, kucuk ? "…" : "Resim yükleniyor…"));
    vkResimAl(r.anahtar).then(function (v) {
      kutu.textContent = "";
      if (v) { img.src = v; kutu.appendChild(img); }
      else if (i === 0 && k.kapak) { img.src = k.kapak; kutu.appendChild(img); }
      else kutu.appendChild(el("span", null, kucuk ? "✎" : "Bu resim henüz buluta gelmedi."));
    });
  }
  function renderKitaplar(d) {
    var box = $("kitaplar"), HK = window.GulceHikaye; if (!box) return; box.textContent = "";
    if (!HK) return;
    var liste = HK.veliKitaplari(d);
    if (!liste.length) { box.appendChild(el("p", "empty", "Gülce kitabını bitirince burada okuyabilirsin.")); return; }
    var g = el("div", "kitaplar");
    liste.forEach(function (k) {
      var b = el("button", "vk"); b.type = "button";
      var kp = el("span", "vk-kapak"); vkResimKoy(kp, k, k.sayfalar[0], 0, true); b.appendChild(kp);
      b.appendChild(el("b", null, k.baslik || "Adsız hikâye"));
      b.appendChild(el("em", null, k.sayfalar.length + " sayfa · " + tarih(k.bitisTarih)));
      b.addEventListener("click", function () { okurAc(k); });
      g.appendChild(b);
    });
    box.appendChild(g);
  }
  var okurK = null, okurNo = 0, okurSesli = false;
  /* Üst geri düğmesi (shared/geri.js, "Uygulamaya dön"ün solunda): kitap okuyucusu açıkken "‹ Veli ekranı";
     Android geri tuşu da okuyucuyu kapatır, sayfadan çıkmaz. */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  if (window.GulceGeri) GulceGeri.kur(".ust .don");
  function okurKapat() { $("okur").hidden = true; try { speechSynthesis.cancel(); } catch (e) {} Geri.ayarla(null); }
  function okurAc(k) { okurK = k; okurNo = 0; $("okurBaslik").textContent = k.baslik; $("okur").hidden = false; okurCiz(); Geri.ayarla("Veli ekranı", okurKapat, 1); }
  function okurCiz() {
    var k = okurK, n = k.sayfalar.length, HK = window.GulceHikaye, res = $("okurResim"), met = $("okurMetin");
    met.textContent = "";
    if (okurNo === 0) {
      vkResimKoy(res, k, k.sayfalar[0], 0, false);
      met.appendChild(el("p", "ad", k.baslik));
      met.appendChild(el("small", null, "Yazan: Gülce · " + tarih(k.bitisTarih)));
    } else if (okurNo <= n) {
      vkResimKoy(res, k, k.sayfalar[okurNo - 1], okurNo - 1, false);
      var p = el("p", null, k.sayfalar[okurNo - 1].metin); p.lang = k.dil; met.appendChild(p);
    } else {
      res.textContent = ""; res.appendChild(el("span", null, "★"));
      met.appendChild(el("p", "ad", "Son"));
      var an = HK && HK.aiNotu(k); if (an) met.appendChild(el("small", null, an));
      if (k.sayfalar.some(function (s) { return s.resim && s.resim.tur === "banka"; })) met.appendChild(el("small", null, "Bazı resimler Pratham Books (StoryWeaver) resim bankasından, CC BY 4.0."));
    }
    $("okurNo").textContent = okurNo === 0 ? "Kapak" : okurNo <= n ? okurNo + " / " + n : "Son";
    $("okurGeri").disabled = okurNo === 0; $("okurIleri").disabled = okurNo === n + 1;
    if (okurSesli) okurOku();
  }
  function okurOku() {
    if (!("speechSynthesis" in window) || !okurK) return;
    var k = okurK, n = k.sayfalar.length, t = okurNo === 0 ? k.baslik : okurNo <= n ? k.sayfalar[okurNo - 1].metin : "Son.";
    try {
      speechSynthesis.cancel();
      var dil = k.dil === "en" ? "en-US" : "tr-TR", u = new SpeechSynthesisUtterance(t);
      var ses = (speechSynthesis.getVoices() || []).filter(function (v) { return v.lang && v.lang.replace("_", "-").toLowerCase().indexOf(dil.slice(0, 2)) === 0; });
      u.lang = dil; if (ses[0]) u.voice = ses[0]; u.rate = 0.9; speechSynthesis.speak(u);
    } catch (e) {}
  }
  $("okurGeri").addEventListener("click", function () { okurNo = Math.max(0, okurNo - 1); okurCiz(); });
  $("okurIleri").addEventListener("click", function () { okurNo = Math.min(okurK.sayfalar.length + 1, okurNo + 1); okurCiz(); });
  $("okurSesli").addEventListener("click", function () {
    okurSesli = !okurSesli; this.setAttribute("aria-pressed", String(okurSesli)); this.textContent = okurSesli ? "🔊 Sesli okuyor" : "🔊 Sesli oku";
    if (okurSesli) okurOku(); else try { speechSynthesis.cancel(); } catch (e) {}
  });
  if (!("speechSynthesis" in window)) $("okurSesli").hidden = true;
  (function () {
    var x0 = null;
    $("okurSayfa").addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    $("okurSayfa").addEventListener("pointerup", function (e) { if (x0 == null || !okurK) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) { okurNo = Math.max(0, Math.min(okurK.sayfalar.length + 1, okurNo + (dx < 0 ? 1 : -1))); okurCiz(); } });
  })();

  /* Dünya Kâşifi: "gulce.dunya" (dunya/logic.js). Damga sayısı, kıta dağılımı, kademeler, son damgalar. */
  function renderDunya(d) {
    var box = $("dunya"), DL = window.DunyaLogic; box.textContent = "";
    if (!DL) return;
    getJSON("../dunya/content/ulkeler.json").then(function (veri) {
      var o = DL.ozet(veri, d, G.today());
      box.appendChild(ministat([[String(o.damga), "damga · " + o.toplam + " ülkeden"], [String(o.ogreniliyor), "öğreniliyor · ülke"], [String(o.tur), "toplam · tur"]]));
      var kt = DL.KITALAR.filter(function (k) { return o.kitalar[k.id]; }).map(function (k) { return k.ad + " " + o.kitalar[k.id]; });
      bolum(box, "Kıtalara göre damgalar", cipler(kt.length ? kt : ["Henüz damga yok"], kt.length ? "ok" : ""));
      bolum(box, "Kademeler", cipler(o.kademeler.map(function (k) { return k.no + ". " + k.ad + ": " + k.damga + "/" + k.toplam + (k.acik ? "" : " (kilitli)"); })));
      if (o.son.length) bolum(box, "Son damgalar", cipler(o.son.map(function (x) { return (x.ulke.kisa || x.ulke.tr) + " · " + tarih(x.tarih); })));
    }).catch(function () { box.appendChild(el("p", "empty", "Ülke listesi yüklenemedi.")); });
  }

  /* Piyano Stüdyosu: "gulce.piyano" (piyano/logic.js). Bu hafta pratik dakikası, öğrenilen notalar, çalışılan şarkılar. */
  var PIYANO_TUR = { serbest: "Serbest çalma", nota: "Nota okuma", kulak: "Kulak eğitimi", ritim: "Ritim", metronom: "Metronom", sarki: "Şarkı" };
  function renderPiyano(d) {
    var box = $("piyano"), PL = window.PiyanoLogic; if (!box || !PL) return;
    box.textContent = "";
    getJSON("../piyano/content/sarkilar.json").catch(function () { return { sarkilar: [] }; }).then(function (j) {
      var o = PL.ozet(d, G.today(), j.sarkilar), ogr = o.ogrenilen.sol.length + o.ogrenilen.fa.length;
      box.appendChild(ministat([[String(o.haftaDk), "dk · bu hafta"], [String(o.haftaGun), "gün · bu hafta"], [String(ogr), "öğrenilen · nota"]]));
      var turlar = o.turlar.map(function (t) { return t.ad + " " + (t.dk < 1 ? "<1" : t.dk) + " dk"; });
      if (turlar.length) bolum(box, "Bu hafta neye çalıştı", cipler(turlar, "mavi"));
      var adlar = function (l) { return l.map(PL.notaIdAdi).join(" "); };
      var nl = [];
      if (o.ogrenilen.sol.length) nl.push("Sol anahtarı: " + adlar(o.ogrenilen.sol));
      if (o.ogrenilen.fa.length) nl.push("Fa anahtarı: " + adlar(o.ogrenilen.fa));
      bolum(box, "Öğrenilen notalar", cipler(nl.length ? nl : ["Henüz yok (bir nota 3 kez ilk denemede bilinince)"], nl.length ? "ok" : "mavi"));
      bolum(box, "Çalışılan şarkılar", cipler(o.sarkilar.length ? o.sarkilar.slice(0, 8).map(function (x) { return x.ad + " · en iyi %" + x.best + (x.date ? " · " + tarih(x.date) : ""); }) : ["Henüz şarkı çalışılmadı"], o.sarkilar.length ? "ok" : "mavi"));
    });
  }

  /* Kelime Kâşifi seviye ilerlemesi (CEFR-J): A1, A2, B1 için öğrenilen / toplam (ilerleme halkası) */
  function renderSeviye(data) {
    var H = window.GulceHafta, sec = $("seviyeKart");
    loadBank().then(function (bank) {
      /* kilitli ders kelimeleri (bitmemiş dersin "nova-ders" grubu) sayılmaz */
      if (bank && window.GulceDersler) bank = window.GulceDersler.kelimeKilidi(bank, data["gulce.dersler"]);
      else if (bank) bank = { groups: (bank.groups || []).filter(function (g) { return g.source !== "nova-ders"; }) };
      var list = bank && H ? H.seviyeIlerlemesi(bank, ((data["gulce.kelime"] || {}).words)) : [];
      var box = $("seviye"); box.textContent = "";
      sec.hidden = !list.length;
      var RK = { A1: "#A8E86A", A2: "#FFD166", B1: "#FF8A6B" };
      var hal = el("div", "halkalar");
      list.forEach(function (x) {
        var p = x.toplam ? Math.round(100 * x.ogrenilen / x.toplam) : 0;
        hal.appendChild(halkaFig(GR.dolum(x.ogrenilen, x.toplam, { alt: "/ " + x.toplam, renk: RK[x.seviye], baslik: x.seviye + " öğrenilen kelime" }), x.seviye, "%" + p + " öğrenildi"));
      });
      box.appendChild(hal);
      var dz = el("p", "duz"), nk = N.oku(data["gulce.nova"]).kelimeler.length, w = H ? H.ozet(data, Date.now(), 0).kelime : null;
      var ekle = function (n, t) { var s = el("span"); s.appendChild(el("b", null, String(n))); s.appendChild(document.createTextNode(t)); dz.appendChild(s); };
      ekle(nk, " kelime Nova'dan tekrarda");
      if (w) { ekle(w.yeni, " yeni kelime bu hafta"); if (w.ogrKaydiVar) ekle(w.ogrenilen, " öğrenilen bu hafta"); }
      box.appendChild(dz);
    });
  }

  /* Uzay yolculuğu: şu anki durak, sıradaki hedef, rozetler (hesap yolculuk/logic.js; buradan kayda yazılmaz) */
  function renderYolculuk(data) {
    var Y = window.GulceYolculuk, box = $("yolculuk");
    if (!Y || !box) return;
    var r = Y.hesapla(data["gulce.yolculuk"], KEYS, data, G.today()), k = r.konum;
    box.textContent = "";
    if (!r.toplam) { $("yolKart").hidden = true; return; }
    $("yolKart").hidden = false;
    var son = k.ulasilan ? Y.DURAKLAR[k.ulasilan - 1] : null;
    var ust = el("div", "yol-ust");
    if (son) { var im = new Image(); im.alt = ""; im.src = "../img/yolculuk/" + son.id + ".webp"; ust.appendChild(im); }
    else ust.appendChild(el("div", "bos", "Dünya"));
    var t = el("div");
    t.appendChild(el("b", null, son ? "Şu an: " + son.ad : "Henüz Dünya'da"));
    t.appendChild(el("span", null, k.bitti ? "Bütün rota tamam" : Y.serit(k)));
    ust.appendChild(t);
    box.appendChild(ust);
    if (!k.bitti) { var bar = el("div", "yol-bar"), i = el("i"); i.style.width = Math.round(100 * k.dolu / k.bacak) + "%"; bar.appendChild(i); box.appendChild(bar); }
    var rz = r.kayit.rozetler, ad = Y.ROZETLER.filter(function (x) { return rz[x.id]; }).map(function (x) { return x.ad; });
    box.appendChild(cipler(ad.length ? ad : ["Henüz seri rozeti yok"], "ok"));
    $("yolOzet").textContent = k.ulasilan + "/" + Y.DURAKLAR.length + " durak · toplam " + r.toplam + " yakıt · seri " + r.seri.simdi + " gün";
  }

  /* Aile yarışması: son 5 oyun (oyuncular yalnız ad), kim kazandı, konu */
  function renderYarisma(d) {
    var YR = window.GulceYarisma, box = $("yarisma");
    if (!YR || !box) return;
    box.textContent = "";
    var o = YR.ozet(d, "Gülce");
    box.appendChild(ministat([[String(o.oyun), "aile · oyun"], [String(o.cocukKazandi), "Gülce · kazandı"], [String(o.tek.oyun), "tek başına · oyun"]]));
    /* konu: tek, karışık ya da çoklu ("matematik+uzay" → "Matematik + Uzay"); zorluk yeni kayıtlarda var */
    function konuYazi(x) {
      var k = YR.konuAdi ? YR.konuAdi(x.kategori) : String(x.kategori || "");
      return k + (x.zorluk && YR.zorlukAdi ? " · " + YR.zorlukAdi(x.zorluk) : "");
    }
    /* Tek başına oyunlar ayrı: son 5 oyun, doğru sayısı, rekor */
    if (o.tek.son.length) {
      box.appendChild(el("p", "muted", "Tek başına: " + o.tek.dogru + "/" + o.tek.toplam + " doğru · " + o.tek.rekorSayisi + " konuda rekor"));
      var ut = el("ul", "liste");
      o.tek.son.forEach(function (x) {
        var li = el("li");
        li.appendChild(el("span", null, "Tek başına · " + (x.dogru != null ? x.dogru + "/" + x.toplam + " doğru" : x.puan + " puan")));
        li.appendChild(el("em", null, konuYazi(x) + (x.sureli ? " · süreli" : "") + " · " + tarih(x.date, x.time)));
        ut.appendChild(li);
      });
      box.appendChild(ut);
    }
    if (!o.son.length) { if (!o.tek.son.length) box.appendChild(el("p", "empty", "Henüz oyun yok. Gülce tabletinde Aile Yarışması'nı açınca tek başına, aynı tablette ya da \"Ailemi davet et\" ile buradan \"Oyuna katıl\"la oynanır.")); return; }
    var ul = el("ul", "liste");
    o.son.forEach(function (x) {
      var li = el("li");
      li.appendChild(el("span", null, (x.kazanan === "berabere" ? "Berabere" : "🏆 " + x.kazanan) + " · " + (x.oyuncular || []).join(", ")));
      li.appendChild(el("em", null, konuYazi(x) + (x.mod === "iki-cihaz" ? " · iki cihaz" : "") + " · " + tarih(x.date, x.time)));
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  function render(data) {
    renderYolculuk(data);
    renderHafta(data);
    renderSeviye(data);
    renderOkuma(data["gulce.okuma"]);
    renderSes(data["gulce.ses"]);
    renderHikaye(data["gulce.hikaye"]);
    renderKitaplar(data["gulce.hikaye"]);
    renderDunya(data["gulce.dunya"]);
    renderPiyano(data["gulce.piyano"]);
    renderKonusma(data["gulce.konusma"], data["gulce.nova"]);
    renderDersler(data["gulce.dersler"]);
    renderRover(data["gulce.rover"]);
    renderYarisma(data["gulce.yarisma"]);
    renderSekil(data["gulce.sekil"]);
    renderDuygu(data["gulce.duygu"]);
    var all = [];
    KEYS.forEach(function (k) { all = all.concat(sessionsOf(k, data[k])); });
    renderModuller(all);
    renderRecent(all);
    /* ders adları dersler.json'dan gelince son çalışmalar ve raporlar yeniden (ders kimliği yerine başlık) */
    Promise.all([loadDersler(), loadRover()]).then(function () {
      var all2 = []; KEYS.forEach(function (k) { all2 = all2.concat(sessionsOf(k, data[k])); }); renderRecent(all2);
      renderNova(data["gulce.nova"]);
    });
    renderHard(data);
  }

  function when(ms) {
    if (!ms) return "";
    try { return new Date(ms).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }

  function showLocal(msg, err) {
    $("src").textContent = "Bu cihaz";
    var n = $("note"); n.textContent = msg; n.classList.toggle("err", !!err);
    render(localData());
  }

  if (B && B.enabled && B.session()) {
    B.readCloud().then(function (res) {
      $("src").textContent = "Bulut";
      $("note").textContent = res.guncel ? "Son değişiklik: " + when(res.guncel) : "Bulutta henüz kayıt yok.";
      render(res.data);
    }).catch(function () {
      if (B.profile() === "gulce") showLocal("Buluta ulaşılamadı, bu cihazdaki kayıt gösteriliyor.", true);
      else { $("src").textContent = "Bağlantı yok"; var n = $("note"); n.textContent = "Buluta ulaşılamadı. İnternete bağlanıp sayfayı yenile."; n.classList.add("err"); render({}); }
    });
  } else {
    showLocal(B && B.enabled ? "" : "Bulut henüz açık değil; bu cihazdaki kayıt gösteriliyor.");
  }
  /* Veli cihazında: "Veli olarak oyna" (panoya geçiş) ve velinin kendi deneme kayıtları.
     Deneme kayıtları gulce.*.veli anahtarlarıdır (shared/gulce.js NS); buluta gitmez, Gülce'ninkine dokunulmaz. */
  if (B && B.enabled && B.session() && B.profile() === "veli") {
    var DENEME = /^gulce\..+\.veli$/;
    var denemeAnahtarlari = function () {
      var out = [];
      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (DENEME.test(k)) out.push(k); } } catch (e) {}
      return out;
    };
    var sil = $("denemeSil"), onay = 0;
    var ozet = function () {
      var n = denemeAnahtarlari().length;
      sil.hidden = !n;
      $("denemeOzet").textContent = n ? "Bu cihazda deneme kaydın var." : "";
    };
    sil.addEventListener("click", function () {
      if (Date.now() - onay > 4000) { onay = Date.now(); sil.textContent = "Emin misin? Silmek için yine dokun"; sil.classList.add("onay"); return; }
      denemeAnahtarlari().forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      onay = 0; sil.textContent = "Deneme kayıtlarımı sil"; sil.classList.remove("onay"); ozet();
      $("denemeOzet").textContent = "Deneme kayıtların silindi.";
    });
    $("deneme").hidden = false;
    ozet();
  }
  /* Aile yarışmasına katıl: veli hesabıyla girişli cihazda (ya da ?sahte=1 deneme kanalında) */
  var sahteYr = /[?&]sahte=1(&|$)/.test(location.search);
  if (sahteYr || (B && B.enabled && B.session() && B.profile() === "veli")) {
    var yk = $("yarismaKatil"); yk.hidden = false; if (sahteYr) yk.href += "&sahte=1";
  }
  sureYukle();
  /* Bu cihazdaki uygulama sürümü (servis çalışanının önbellek adı, ör. gulce-v24): tablette eski sürüm kaldı mı görmek için */
  try {
    if (window.caches && caches.keys) caches.keys().then(function (ks) {
      var v = ks.filter(function (k) { return /^gulce-v\d+$/.test(k); }).sort(function (a, b) { return +b.slice(7) - +a.slice(7); })[0];
      $("surum").textContent = "Bu cihazdaki uygulama sürümü: " + (v || "henüz önbellek yok");
    }).catch(function () {});
  } catch (e) {}
  G.registerSW("../sw.js");
})();
