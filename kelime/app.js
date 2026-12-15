/* Kelime Kâşifi: Novakid derslerindeki (ve Cambridge Movers/Flyers listelerindeki) kelimelerle resimli kelime testi.
   Kelimeler: content/kelimeler.json. Görseller: ../img/kelime/index.json (onaylı sembol setleri; görselsiz kelimede resim yok).
   "Nova'dan tekrar": Captain Nova sohbet analizlerinin tekrar kelimeleri (Gulce.store "gulce.nova", shared/nova.js)
   dinamik grup olarak kitaplığa katılır (görselsiz; yazılı sorular). Yıldıza çıkanlar listeden düşer.
   "Nova ile Dersler": ders terimleri (source "nova-ders") yalnız ders bitince açılır (gulce.dersler, dersKilidi).
   İlerleme: Gulce.store "gulce.kelime" (+ isim soneki). */
(function () {
  "use strict";
  var G = window.Gulce, K = window.KelimeLogic;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- kayıt ---------------- */
  var data = G.store.get("gulce.kelime", null) || {};
  if (!data.words) data.words = {};                        // id: {box, due, seen, right, wrong, last, ilk, ogr}
  if (!Array.isArray(data.sessions)) data.sessions = [];   // {date, total, correct, secs, up}
  function save() { G.store.set("gulce.kelime", data); }

  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Kelime Kâşifi";
    $("title").textContent = G.KIDS + " Kelime Kâşifi";
    $("homeLink").href = G.withKid("../");
  }

  /* ---------------- ses ---------------- */
  var voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices() || [];
    var gb = vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); });
    var en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var pref = function (l) { return l.filter(function (v) { return /google|natural|enhanced|premium/i.test(v.name); })[0] || l[0]; };
    voice = pref(gb) || pref(en) || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, rate, queue) {
    if (!window.speechSynthesis || !text) return;
    try {
      if (!queue) speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-GB"; if (voice) u.voice = voice; u.rate = rate || 0.85;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  /* Cevaptan sonra: önce kelime, ardından örnek cümle */
  function sayWordAndExample(w) { say(w.en); if (w.ex) say(w.ex, 0.8, true); }
  /* Soru yönergesi İngilizce; altında küçük Türkçe ipucu. speak: yönergeyi sesli de söyle */
  function ask(card, en, tr, speak) {
    var a = el("div", "ask");
    a.appendChild(el("span", "ask-en", en));
    if (tr) a.appendChild(el("span", "ask-tr", tr));
    card.appendChild(a);
    if (speak) setTimeout(function () { say(en, 0.9); }, 300);
  }
  var actx = null;
  function beep(good) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = "sine"; o.connect(g); g.connect(actx.destination);
      if (good) { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + .09); }
      else { o.frequency.setValueAtTime(240, t); o.frequency.setValueAtTime(180, t + .12); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      o.start(t); o.stop(t + .3);
    } catch (e) {}
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------------- içerik ---------------- */
  var lib = null, images = {};
  function loadAll() {
    var bank = fetch("content/kelimeler.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("bank"); return r.json(); });
    var pics = fetch("../img/kelime/index.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return Promise.all([bank, pics]).then(function (res) {
      lib = K.flatten(dersKilidi(res[0]), [K.novaGroup(novaKelimeleri())]);
      images = res[1] && typeof res[1] === "object" ? res[1] : {};
    });
  }

  /* Nova ile Dersler: "nova-ders" grupları yalnız dersi bitince açılır (gulce.dersler, dersler/logic.js).
     Betik yüklenemezse ders grupları gizli kalır. */
  function dersKilidi(bank) {
    var D = window.GulceDersler;
    if (D) return D.kelimeKilidi(bank, G.store.get("gulce.dersler", null));
    var out = {}; for (var k in bank) out[k] = bank[k];
    out.groups = (bank.groups || []).filter(function (g) { return g.source !== "nova-ders"; });
    return out;
  }

  /* Nova'dan tekrar kelimeleri; ezberlenenler (5. yörünge) düşer, değiştiyse kayıt güncellenir */
  function novaKelimeleri() {
    var Nv = window.GulceNova;
    if (!Nv) return [];
    var kayit = Nv.oku(G.store.get(Nv.KEY, null));
    if (Nv.kelimeleriBuda(kayit, data.words)) G.store.set(Nv.KEY, kayit);
    return kayit.kelimeler;
  }

  /* Resim kutusu: onaylı görsel varsa o; yoksa (kelime listesinde) kelimenin baş harfi. Emoji gösterilmez. */
  function pic(w, cls) {
    var box = el("div", "pic " + (cls || ""));
    var fallback = function () { box.innerHTML = ""; box.appendChild(el("span", "emo", w.en.charAt(0).toUpperCase())); };
    var src = images[w.id];
    if (src && /^img\/kelime\/[a-z0-9-]+\.(webp|png|jpg)$/.test(src)) {
      var im = new Image(); im.alt = ""; im.src = "../" + src; im.onerror = fallback;
      box.appendChild(im);
    } else fallback();
    return box;
  }
  function stars(box) { return box >= 5 ? "⭐" : box > 0 ? K.ORBIT[box - 1].icon : "·"; }

  /* ---------------- ana ekran ---------------- */
  function wordTile(w) {
    var s = data.words[w.id];
    var t = el("button", "wtile");
    t.appendChild(pic(w, "mini"));
    var g = el("div", "grow");
    g.appendChild(el("b", null, w.en)); g.appendChild(el("small", null, w.tr));
    t.appendChild(g);
    t.appendChild(el("span", "dot", stars(s ? s.box : 0)));
    t.onclick = function () { say(w.en); };
    t.setAttribute("aria-label", w.en + ", " + w.tr);
    return t;
  }
  function renderHome() {
    var today = G.today(), doneToday = G.doneOn(data.sessions, today);
    $("todayBadge").textContent = doneToday ? "Bugün tamam" : "Bugün yapılmadı";
    $("todayBadge").classList.toggle("on", doneToday);
    var run = data.run && data.run.date === today && data.run.queue.length ? data.run : null;
    var due = lib.words.filter(function (w) { return K.isDue(data.words[w.id], today); }).length;
    $("heroLine").textContent = doneToday ? "Bugünkü görev bitti!" : run ? "Kaldığın yerden devam" : "Bugünün kelime görevi hazır";
    $("heroSub").textContent = doneToday ? "İstersen bir tur daha yapabilirsin."
      : run ? run.queue.length + " kelime kaldı"
      : (due ? due + " tekrar + yeni kelimeler" : "Yeni kelimeler") + ", yaklaşık 5 dakika";
    $("startBtn").textContent = doneToday ? "Bir tur daha" : run ? "Devam et" : "Başla";

    var c = K.orbitCounts(lib, data), ob = $("orbits"); ob.innerHTML = "";
    var nw = el("div", "orbit new");
    nw.appendChild(el("div", "ic", "📦")); nw.appendChild(el("b", null, String(c[0]))); nw.appendChild(el("span", null, "Yeni"));
    ob.appendChild(nw);
    K.ORBIT.forEach(function (o) {
      var d = el("div", "orbit" + (o.box === 5 ? " star" : ""));
      d.appendChild(el("div", "ic", o.icon)); d.appendChild(el("b", null, String(c[o.box]))); d.appendChild(el("span", null, o.name));
      ob.appendChild(d);
    });

    var hl = $("hardList"); hl.innerHTML = "";
    var hard = lib.words.filter(function (w) { return K.isHard(data.words[w.id]); });
    if (!hard.length) hl.appendChild(el("div", "empty", "Şimdilik yok. Yanlış yaptığın kelimeler burada birikir ve ertesi gün yine gelir."));
    hard.slice(0, 12).forEach(function (w) { hl.appendChild(wordTile(w)); });

    var bl = $("bookList"); bl.innerHTML = "";
    lib.groups.forEach(function (g) {
      var ws = lib.words.filter(function (w) { return w.group === g.id; });
      var learned = ws.filter(function (w) { var s = data.words[w.id]; return s && s.box >= K.LEARNED_BOX; }).length;
      var d = el("details", "group"), sm = el("summary");
      var left = el("span", null, g.titleTr + " ");
      left.appendChild(el("small", null, lessonText(g)));
      sm.appendChild(left); sm.appendChild(el("small", null, learned + "/" + ws.length + " öğrenildi"));
      d.appendChild(sm);
      var grid = el("div", "wordgrid");
      ws.forEach(function (w) { grid.appendChild(wordTile(w)); });
      d.appendChild(grid);
      bl.appendChild(d);
    });
  }
  var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var YLE = { "yle-movers": "Cambridge A1 Movers", "yle-flyers": "Cambridge A2 Flyers" };
  function lessonText(g) {
    if (YLE[g.source]) return YLE[g.source];
    if (g.source === "nova") return "Captain Nova ile sohbetlerden";
    if (g.source === "nova-ders") return "Nova ile Dersler";
    if (g.lesson) { var p = g.lesson.split("-"); return +p[2] + " " + AY[+p[1] - 1] + " dersi"; }
    if (g.period) { var q = g.period.split("-"); return AY[+q[1] - 1] + " dersleri"; }
    return "";
  }

  /* ---------------- set akışı ---------------- */
  var run = null, cur = null, mic = null;
  /* Üst geri düğmesi (shared/geri.js): soru ve bitiş ekranından bölümün ana ekranına; Android geri tuşu da aynı */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function show(id) {
    ["home", "quiz", "done"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    scrollTo(0, 0);
    Geri.ayarla(id === "home" ? null : "Kelime Kâşifi", id === "quiz" ? araVer : anaEkranaDon, 1);
  }
  function startRun() {
    var today = G.today();
    if (data.run && data.run.date === today && data.run.queue.length) run = data.run;
    else run = data.run = { date: today, queue: K.buildSet(lib, data, today, images), total: 0, correct: 0, again: {}, missed: [], up: 0, started: Date.now() };
    run.total = run.total || run.queue.length;
    save(); show("quiz"); next();
  }
  function stopMic() { if (mic) { mic.cancel(); mic = null; } }
  function next() {
    stopMic();
    $("feedback").hidden = true;
    if (!run.queue.length) return finish();
    var q = run.queue[0];
    if (!lib.byId[q.id]) { run.queue.shift(); return next(); }
    cur = { q: q, w: lib.byId[q.id], answered: false };
    var answered = run.total - run.queue.length;
    $("progBar").style.width = Math.round(100 * answered / Math.max(1, run.total)) + "%";
    $("qTopic").textContent = cur.w.groupTr;
    $("qCount").textContent = (answered + 1) + " / " + run.total;
    var card = $("qCard"); card.innerHTML = "";
    var type = q.type;
    // görsel kalktıysa ya da tür bu kelimeye uymuyorsa uygun türe geç
    if ((type === "listenPic" || type === "picWord") && !K.hasPic(cur.w, images)) type = type === "listenPic" ? "listenTr" : "trWord";
    if (type === "spell" && !K.canSpell(cur.w)) type = "say";
    RENDER[type](card, cur.w);
  }
  /* ok: true/false. Yanlışta kelime setin sonunda kolay bir soruyla bir kez daha gelir. */
  function result(ok) {
    if (cur.answered) return; cur.answered = true;
    var q = run.queue.shift(), w = cur.w;
    var before = (data.words[w.id] || {}).box || 0;
    var s = K.record(data, w.id, ok, G.today());
    if (ok) { run.correct++; if (s.box > before && !run.again[w.id]) run.up++; }
    else {
      if (run.missed.indexOf(w.id) < 0) run.missed.push(w.id);
      if (!run.again[w.id]) {
        run.again[w.id] = 1;
        run.queue.push({ id: w.id, type: K.hasPic(w, images) ? "listenPic" : "trWord" });
        run.total++;
      }
    }
    save();
    beep(ok);
    var fb = $("feedback"); fb.className = "feedback " + (ok ? "good" : "bad");
    var box = $("fbWord"); box.innerHTML = "";
    box.appendChild(pic(w, "mini"));
    var t = el("div");
    t.appendChild(el("b", null, (ok ? "Correct! " : "The answer is: ") + w.en));
    t.appendChild(el("span", "tip", w.tr + (ok && s.box > before ? " · " + K.ORBIT[s.box - 1].name + " yörüngesine çıktı" : "")));
    if (w.ex) t.appendChild(el("span", "ex", "“" + w.ex + "”"));
    box.appendChild(t);
    var sb = el("button", "say", "🔊"); sb.setAttribute("aria-label", "Kelimeyi ve örnek cümleyi dinle");
    sb.onclick = function () { sayWordAndExample(w); };
    box.appendChild(sb);
    fb.hidden = false;
    setTimeout(function () { sayWordAndExample(w); }, 250);
    $("nextBtn").focus();
  }
  function finish() {
    var secs = Math.round((Date.now() - run.started) / 1000);
    data.sessions.push({ date: G.today(), total: run.total, correct: run.correct, secs: secs, up: run.up });
    var missed = run.missed.slice();
    data.run = null; save();
    $("progBar").style.width = "100%";
    $("doneTitle").textContent = "Görev tamam, " + G.KID + "!";
    $("doneSub").textContent = run.correct + " doğru · " + Math.max(1, Math.round(secs / 60)) + " dakika";
    $("doneUp").textContent = run.up ? run.up + " kelime bir üst yörüngeye çıktı 🚀" : "";
    var dh = $("doneHard"); dh.innerHTML = "";
    if (missed.length) {
      var h = el("h2", null, "Yarın bunlar yine gelecek"); h.style.gridColumn = "1 / -1"; dh.appendChild(h);
      missed.forEach(function (id) { dh.appendChild(wordTile(lib.byId[id])); });
    }
    show("done");
    /* "Gülce, well done!": önce isim Türkçe sesle (İngilizce sesle bozuk okunuyordu), ardından sıraya İngilizce övgü */
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    G.sayTr(G.KID); say("Well done!", 0.95, true);
  }

  /* ---------------- soru türleri ---------------- */
  function listenBtn(text) {
    var w = el("div", "listen");
    var b = el("button", "key listenbig", "🔊"); b.setAttribute("aria-label", "Dinle");
    b.onclick = function () { say(text); };
    var s = el("button", "key", "🐢 Yavaş"); s.onclick = function () { say(text, 0.55); };
    w.appendChild(b); w.appendChild(s);
    return w;
  }
  function textOptions(card, w, labelOf, needPic) {
    var opts = K.shuffle([w].concat(K.distractors(lib, w, 3, needPic, images)));
    var box = el("div", "opts"), locked = false;
    opts.forEach(function (o) {
      var b = el("button", "key opt", labelOf(o));
      b.onclick = function () {
        if (locked) return; locked = true;
        var ok = o.id === w.id;
        b.classList.add(ok ? "right" : "wrong");
        if (!ok) box.childNodes.forEach(function (x, i) { if (opts[i].id === w.id) x.classList.add("right"); });
        result(ok);
      };
      box.appendChild(b);
    });
    card.appendChild(box);
  }

  var RENDER = {
    listenPic: function (card, w) {
      ask(card, "Listen and find the picture.", "Dinle ve doğru resmi bul");
      card.appendChild(listenBtn(w.en));
      var opts = K.shuffle([w].concat(K.distractors(lib, w, 3, true, images)));
      var box = el("div", "picopts"), locked = false;
      opts.forEach(function (o) {
        var b = el("button", "key picopt"); b.setAttribute("aria-label", "Seçenek");
        b.appendChild(pic(o));
        b.onclick = function () {
          if (locked) return; locked = true;
          var ok = o.id === w.id;
          b.classList.add(ok ? "right" : "wrong");
          if (!ok) box.childNodes.forEach(function (x, i) { if (opts[i].id === w.id) x.classList.add("right"); });
          result(ok);
        };
        box.appendChild(b);
      });
      card.appendChild(box);
      setTimeout(function () { say(w.en); }, 350);
    },
    picWord: function (card, w) {
      ask(card, "What is this?", "Bu ne? İngilizcesini seç", true);
      card.appendChild(pic(w, "bigpic"));
      textOptions(card, w, function (o) { return o.en; }, false);
    },
    listenTr: function (card, w) {
      ask(card, "Listen. What does it mean?", "Dinle ve anlamını seç");
      card.appendChild(listenBtn(w.en));
      textOptions(card, w, function (o) { return o.tr; }, false);
      setTimeout(function () { say(w.en); }, 350);
    },
    trWord: function (card, w) {
      ask(card, "How do you say it in English?", "İngilizcesi hangisi?", true);
      var p = el("div", "prompt", w.tr);
      card.appendChild(p);
      textOptions(card, w, function (o) { return o.en; }, false);
    },
    spell: function (card, w) {
      ask(card, "Spell the word.", "Harfleri sıraya diz", true);
      var row = el("div", "row2");
      if (K.hasPic(w, images)) row.appendChild(pic(w, "bigpic"));
      var right = el("div");
      right.appendChild(el("div", "tr", w.tr));
      right.appendChild(listenBtn(w.en));
      row.appendChild(right);
      card.appendChild(row);
      var target = w.en.toLowerCase().split(""), pos = 0, mistakes = 0;
      var slots = el("div", "slots");
      target.forEach(function (_, i) { slots.appendChild(el("div", "slot" + (i === 0 ? " next" : ""))); });
      var letters = el("div", "letters");
      K.scramble(w.en).forEach(function (ch) {
        var b = el("button", "key letter", ch);
        b.onclick = function () {
          if (cur.answered || b.classList.contains("used")) return;
          if (ch === target[pos]) {
            b.classList.add("used");
            var s = slots.childNodes[pos]; s.textContent = ch; s.className = "slot on";
            pos++;
            if (slots.childNodes[pos]) slots.childNodes[pos].classList.add("next");
            if (pos === target.length) result(mistakes <= 1);
          } else {
            mistakes++; beep(false);
            b.classList.add("bad"); setTimeout(function () { b.classList.remove("bad"); }, 350);
          }
        };
        letters.appendChild(b);
      });
      card.appendChild(slots); card.appendChild(letters);
      card.appendChild(el("div", "muted small", "Bir kez karıştırmak sorun değil."));
    },
    say: function (card, w) {
      var resimli = K.hasPic(w, images);
      ask(card, resimli ? "What is this? Say it in English!" : "Say it in English!", "Bunun İngilizcesini sesli söyle", true);
      if (resimli) card.appendChild(pic(w, "bigpic"));
      card.appendChild(el("div", "tr", w.tr));
      var heard = el("div", "heard");
      if (!window.GulceMic || !GulceMic.supported) { selfCheck(card, w); return; }
      var box = el("div", "speakbox");
      var mbtn = el("button", "mic"); mbtn.setAttribute("aria-label", "Mikrofon");
      mbtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>';
      var info = el("div", "muted", "Dokun ve söyle. Bitince 2,5 saniye bekle.");
      box.appendChild(mbtn); box.appendChild(info);
      card.appendChild(box); card.appendChild(heard);
      var tries = 0, hinted = false;
      var help = el("button", "key", "İpucu: dinle"); help.onclick = function () { say(w.en, 0.7); hinted = true; };
      var skip = el("button", "key", "Bilmiyorum"); skip.onclick = function () { stopMic(); result(false); };
      var row = el("div", "selfrate"); row.appendChild(help); row.appendChild(skip);
      card.appendChild(row);
      mic = GulceMic.create(mbtn, {
        lang: "en-GB",
        onText: function (t) { heard.className = "heard"; heard.textContent = t; },
        onHint: function (code, msg) { heard.className = "heard hint"; heard.textContent = msg; },
        onSend: function (t, alts) {
          var all = [t].concat(alts || []);
          var ok = all.some(function (a) { return K.heardMatch(w.en, a); });
          if (ok) { result(!hinted); return; }   // ipucunu dinledikten sonra söylemek yörünge atlatmaz, ertesi gün yine sorar
          tries++;
          heard.className = "heard hint";
          heard.textContent = "“" + t + "” duydum. " + (tries >= 2 ? "Dinle ve bir kez daha dene." : "Bir daha dene!");
          beep(false);
          if (tries >= 2) { hinted = true; say(w.en, 0.7); }
        }
      });
    }
  };
  /* Ses tanıma yoksa: içinden söyle, cevabı gör, kendin değerlendir (kart yöntemi) */
  function selfCheck(card, w) {
    card.appendChild(el("div", "muted", "Sesli söyle, sonra cevabı gör."));
    var show = el("button", "key primary", "Cevabı göster");
    card.appendChild(show);
    show.onclick = function () {
      show.remove();
      card.appendChild(el("div", "reveal", w.en));
      say(w.en);
      var row = el("div", "selfrate");
      var y = el("button", "key primary", "✓ Bildim"), n = el("button", "key", "Bilemedim");
      y.onclick = function () { result(true); }; n.onclick = function () { result(false); };
      row.appendChild(y); row.appendChild(n); card.appendChild(row);
    };
  }

  /* ---------------- olaylar ---------------- */
  $("startBtn").onclick = startRun;
  $("nextBtn").onclick = next;
  function araVer() { stopMic(); renderHome(); show("home"); }
  function anaEkranaDon() { renderHome(); show("home"); }

  loadAll().then(function () { $("loading").hidden = true; renderHome(); })
    .catch(function () { $("loading").textContent = "Kelimeler yüklenemedi. İnternete bağlanıp tekrar aç."; });
  G.registerSW("../sw.js");

  window.__kelime = { data: data, lib: function () { return lib; }, K: K };
})();
