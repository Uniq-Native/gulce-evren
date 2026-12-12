/* Piyano Stüdyosu: saf mantık (ağ ve DOM yok). Tarayıcıda window.PiyanoLogic, Node'da module.exports (scripts/test-piyano.mjs).
   - Nota/frekans tablosu: MIDI numarası, Türkçe ad (Do Re Mi Fa Sol La Si), harf adı (C D E F G A B), eşit tamperaman (La4 = 440 Hz).
   - Perde algılama: YIN (de Cheveigné ve Kawahara 2002), kendi kodumuz. Mikrofondan gelen kısa ses parçası (ör. 2048 örnek)
     yalnız bellekte işlenir; ses kaydı tutulmaz, hiçbir yere gönderilmez. NotaIzleyici art arda gelen sonuçlardan
     "yeni nota basıldı" olayı çıkarır (aynı notanın yeniden basılışı ses enerjisinin yeniden yükselmesinden anlaşılır).
   - Nota okuma: porte konumu (sol ve fa anahtarı, ek çizgiler), kademeler, Leitner kutuları (0-5; doğru +1, yanlış 1'e iner).
   - Kulak eğitimi, ritim kalıpları ve değerlendirme, metronom yardımcıları, şarkı verisi doğrulama.
   - Kayıt "gulce.piyano" (Gulce.store):
     { v:1, notaOkuma: { "s:C4": {box, right, wrong, last, ms} }, sarkilar: { id: {best, date, sayi} },
       sessions: [{date, time, dk, secs, tur, soru?, dogru?, tamam?}], kulak: {yukseklik, aralik, simon}, ritim: {kademe, enIyi},
       ayar: {isim, harf, mic, bpm} }
     Nota anahtarı "s:" sol anahtarı, "f:" fa anahtarı. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PiyanoLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ANAHTAR = "gulce.piyano";
  var OTURUM_SINIRI = 300, EN_UST_KUTU = 5, OGRENILDI_KUTU = 3;
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;

  /* ---------------- notalar ---------------- */
  var ADLAR = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
  var HARFLER = ["C", "D", "E", "F", "G", "A", "B"];
  var YARIM = [0, 2, 4, 5, 7, 9, 11];           // harfin oktav içindeki yarım ses konumu
  /* 12 yarım sesin adı (diyezli yazım; siyah tuşlar ♯ ile) */
  var KROMA = [
    { h: 0, d: 0 }, { h: 0, d: 1 }, { h: 1, d: 0 }, { h: 1, d: 1 }, { h: 2, d: 0 }, { h: 3, d: 0 },
    { h: 3, d: 1 }, { h: 4, d: 0 }, { h: 4, d: 1 }, { h: 5, d: 0 }, { h: 5, d: 1 }, { h: 6, d: 0 }
  ];
  var NOTA_RE = /^([A-G])(#|b)?(-?\d)$/;

  /* "C4", "F#3", "Bb4" → MIDI (C4 = 60). Geçersizse null. */
  function midi(ad) {
    var m = NOTA_RE.exec(String(ad || ""));
    if (!m) return null;
    var n = YARIM[HARFLER.indexOf(m[1])] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return (Number(m[3]) + 1) * 12 + n;
  }
  /* MIDI → { ad:"Do", harf:"C", oktav:4, diyez:false, kod:"C4", tam:"Do", tamHarf:"C4" } */
  function bilgi(m) {
    var k = KROMA[((m % 12) + 12) % 12], o = Math.floor(m / 12) - 1;
    var ad = ADLAR[k.h] + (k.d ? "♯" : ""), harf = HARFLER[k.h] + (k.d ? "♯" : "");
    return { ad: ad, harf: harf, oktav: o, diyez: !!k.d, kod: HARFLER[k.h] + (k.d ? "#" : "") + o, harfIndex: k.h };
  }
  function kod(m) { return bilgi(m).kod; }
  function adi(m) { return bilgi(m).ad; }
  function siyahMi(m) { return bilgi(m).diyez; }
  function frekans(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  /* Frekans → kesirli MIDI */
  function midiKesir(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  /* Frekans → en yakın nota ve sapma (cent) */
  function enYakin(f) {
    if (!(f > 0)) return null;
    var k = midiKesir(f), m = Math.round(k);
    return { midi: m, cent: Math.round((k - m) * 100) };
  }
  /* Diyatonik sıra (C0 = 0, D0 = 1 ... C4 = 28); yalnız beyaz tuşlar için anlamlı */
  function diyatonik(m) { var b = bilgi(m); return b.oktav * 7 + b.harfIndex; }

  /* ---------------- porte ---------------- */
  /* Alt çizgi: sol anahtarında Mi4, fa anahtarında Sol2. Konum: alt çizgiden yukarı yarım aralık sayısı
     (0 alt çizgi, 1 ilk boşluk, 8 üst çizgi). */
  var PORTE_ALT = { s: diyatonik(64), f: diyatonik(43) };
  function porteKonum(m, anahtar) { return diyatonik(m) - PORTE_ALT[anahtar === "f" ? "f" : "s"]; }
  /* Ek çizgiler: konum < 0 ise altta (-2, -4, ...), > 8 ise üstte (10, 12, ...) */
  function ekCizgiler(konum) {
    var out = [], i;
    for (i = -2; i >= konum; i -= 2) out.push(i);
    for (i = 10; i <= konum; i += 2) out.push(i);
    return out;
  }

  /* ---------------- perde algılama (YIN) ---------------- */
  function rms(buf) {
    var s = 0, i;
    for (i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / (buf.length || 1));
  }
  /* buf: Float32Array (ya da dizi), sr: örnekleme hızı. Dönüş: { freq, clarity } ya da null.
     opts.minF/maxF: aranacak frekans aralığı (varsayılan 60–2100 Hz: Si1'den Do7'ye), opts.esik: YIN eşiği (0.15). */
  function yin(buf, sr, opts) {
    opts = opts || {};
    var minF = opts.minF || 60, maxF = opts.maxF || 2100, esik = opts.esik || 0.15;
    var W = Math.floor(buf.length / 2);
    var tauMin = Math.max(2, Math.floor(sr / maxF)), tauMax = Math.min(W - 1, Math.ceil(sr / minF));
    if (tauMax <= tauMin + 2) return null;
    var d = new Float32Array(tauMax + 2), tau, i, delta, sum;
    for (tau = 1; tau <= tauMax + 1; tau++) {
      sum = 0;
      for (i = 0; i < W; i++) { delta = buf[i] - buf[i + tau]; sum += delta * delta; }
      d[tau] = sum;
    }
    /* birikimli ortalamayla normalleştirilmiş fark */
    var cmnd = new Float32Array(tauMax + 2), run = 0;
    cmnd[0] = 1;
    for (tau = 1; tau <= tauMax + 1; tau++) { run += d[tau]; cmnd[tau] = run > 0 ? d[tau] * tau / run : 1; }
    var best = -1;
    for (tau = tauMin; tau <= tauMax; tau++) {
      if (cmnd[tau] < esik) {
        /* eşiğin altındaki çukurun en dibi (gürültülü eğride ilk küçük kıpırtıda durmamak için bütün çukur taranır) */
        best = tau;
        while (tau + 1 <= tauMax && cmnd[tau + 1] < esik) { tau++; if (cmnd[tau] < cmnd[best]) best = tau; }
        break;
      }
    }
    if (best < 0) {
      /* eşiğin altı yoksa en küçük değer (güvenilirlik düşük döner) */
      var mn = Infinity;
      for (tau = tauMin; tau <= tauMax; tau++) if (cmnd[tau] < mn) { mn = cmnd[tau]; best = tau; }
      if (mn > 0.35) return null;
    }
    /* parabolik ara değer */
    var t = best;
    if (best > 1 && best < tauMax) {
      var a = cmnd[best - 1], b = cmnd[best], c = cmnd[best + 1], den = a - 2 * b + c;
      if (den !== 0) t = best + 0.5 * (a - c) / den;
    }
    return { freq: sr / t, clarity: Math.max(0, Math.min(1, 1 - cmnd[best])) };
  }
  /* Tek parça: ses yeterince güçlü ve perde net ise MIDI notası */
  var SES_ESIGI = 0.008, NETLIK_ESIGI = 0.8;
  function analiz(buf, sr, opts) {
    opts = opts || {};
    var r = rms(buf), q = Math.floor(buf.length / 4);
    /* son çeyreğin enerjisi: yeni basışı (çekiç vuruşu) geniş pencereden daha çabuk gösterir */
    var out = { rms: r, rmsSon: rms(buf.subarray ? buf.subarray(buf.length - q) : buf.slice(buf.length - q)), midi: null, freq: 0, clarity: 0, cent: 0 };
    if (r < (opts.sesEsigi || SES_ESIGI)) return out;
    var y = yin(buf, sr, opts);
    if (!y || y.clarity < (opts.netlik || NETLIK_ESIGI)) return out;
    var n = enYakin(y.freq);
    if (!n) return out;
    out.midi = n.midi; out.freq = y.freq; out.clarity = y.clarity; out.cent = n.cent;
    return out;
  }

  /* Art arda analiz sonuçlarından nota başlangıcı (basış) olayları.
     - Bir nota KARARLI parça boyunca aynı kalınca "basıldı" sayılır (tek parçalık yanlış sonuçlar elenir).
     - Aynı nota yeniden basılırsa: parçanın son çeyreğinin enerjisi (rmsSon) son basıştan beri en düşük değerinin YENIDEN_ORAN
       katına ve bir önceki parçanın SICRAMA katına çıkınca yeni basış (piyano sesi basıştan sonra söner; ani yükseliş ancak yeni
       vuruşla olur). Sönerken perde bir oktav kayarsa yeni vuruş yoksa aynı nota sayılır (gerçek piyano kayıtlarında görülür).
     - Kısa sessizlik tutulan notayı unutturmaz (sönen ses eşiğin altına düşebilir); yeni basış her zaman enerji sıçramasıyla gelir. */
  function NotaIzleyici(opts) {
    opts = opts || {};
    var KARARLI = opts.kararli || 3, YENIDEN_ORAN = opts.yenidenOran || 1.5, SICRAMA = opts.sicrama || 1.4;
    var TEPE_SONUM = opts.tepeSonum || 0.96, UZUN_SESSIZLIK = opts.uzunSessizlik || 60;
    var esik = opts.sesEsigi || SES_ESIGI;
    var aday = null, adaySayi = 0, tutulan = null, enDusuk = Infinity, tepe = 0, sessiz = 0, sonRms = 0, yukselis = false;
    function enerji(r) { return r.rmsSon != null ? r.rmsSon : r.rms; }
    function besle(r) {
      var cikti = null, e = r ? enerji(r) : 0;
      /* tepe yavaşça söner; ses birden kesilirse (tuş bırakıldı, susturucu indi) tepe de düşer ki kısık yeni vuruş kaçmasın */
      tepe = Math.min(tepe * TEPE_SONUM, e * 6);
      /* sessizlik: tutulan nota unutulmaz (sönen sesin kısık ucu sessizliğe düşebilir); yeni vuruş zaten enerji sıçramasıyla gelir.
         Çok uzun sessizlikten sonra (≈ 1,2 sn) temiz başlangıç. */
      if (!r || r.rms < esik) {
        sessiz++; aday = null; adaySayi = 0;
        enDusuk = Math.min(enDusuk, e);
        if (sessiz >= UZUN_SESSIZLIK) { tutulan = null; enDusuk = Infinity; tepe = 0; }
        sonRms = e;
        return null;
      }
      sessiz = 0;
      /* yeni vuruş: enerji son basıştan beri en düşük değerinin YENIDEN_ORAN, bir önceki parçanın SICRAMA katına çıkar ve sönen
         tepe seviyesini aşar (tellerin vuruşu: üçlü tellerin dalgalanması sönen tepenin altında kalır, yeni basış sayılmaz) */
      if (tutulan !== null && !yukselis && e > enDusuk * YENIDEN_ORAN && e > sonRms * SICRAMA && e > tepe * 0.9) {
        yukselis = true; aday = null; adaySayi = 0;
      }
      tepe = Math.max(tepe, e);
      if (r.midi === null) { sonRms = e; if (tutulan !== null && !yukselis) enDusuk = Math.min(enDusuk, e); return null; }
      if (r.midi === aday) adaySayi++; else { aday = r.midi; adaySayi = 1; }
      if (adaySayi >= KARARLI) {
        /* sönerken perde bir oktav kayarsa (üst ses baskın çıkar) yeni vuruş yoksa aynı nota sayılır */
        if (aday !== tutulan && tutulan !== null && !yukselis && Math.abs(aday - tutulan) % 12 === 0) enDusuk = Math.min(enDusuk, e);
        else if (aday !== tutulan || yukselis) { tutulan = aday; cikti = aday; enDusuk = e; yukselis = false; }
        else enDusuk = Math.min(enDusuk, e);
      } else if (tutulan !== null && !yukselis) enDusuk = Math.min(enDusuk, e);
      sonRms = e;
      return cikti;
    }
    function sifirla() { aday = null; adaySayi = 0; tutulan = null; enDusuk = Infinity; tepe = 0; sessiz = 0; sonRms = 0; yukselis = false; }
    return { besle: besle, sifirla: sifirla, get tutulan() { return tutulan; } };
  }
  /* Uzun bir sinyali parçalara bölüp nota olaylarını çıkarır (test ve deneme için; tarayıcı canlı akışta aynı adımları izler) */
  function sinyaldenNotalar(sinyal, sr, opts) {
    opts = opts || {};
    var N = opts.pencere || 2048, adim = opts.adim || 1024, iz = NotaIzleyici(opts), out = [], i;
    for (i = 0; i + N <= sinyal.length; i += adim) {
      var r = analiz(sinyal.subarray ? sinyal.subarray(i, i + N) : sinyal.slice(i, i + N), sr, opts);
      var m = iz.besle(r);
      if (m !== null) out.push({ midi: m, t: i / sr });
    }
    return out;
  }
  /* Algılanan nota beklenenle aynı mı. oktavSerbest: aynı ad başka oktavda da doğru (gerçek piyanoda yaygın; algılamanın
     oktav hatasına da dayanıklı). */
  function ayniNota(algilanan, beklenen, oktavSerbest) {
    if (algilanan == null || beklenen == null) return false;
    return oktavSerbest ? ((algilanan - beklenen) % 12 + 12) % 12 === 0 : algilanan === beklenen;
  }

  /* ---------------- nota okuma ---------------- */
  function beyazlar(bas, son) {
    var out = [], m;
    for (m = midi(bas); m <= midi(son); m++) if (!siyahMi(m)) out.push(m);
    return out;
  }
  var KADEMELER = [
    { no: 1, ad: "Do'dan Sol'e", alt: "Sol anahtarı · Do4–Sol4", anahtar: "s", bas: "C4", son: "G4" },
    { no: 2, ad: "Bir oktav", alt: "Sol anahtarı · Do4–Do5", anahtar: "s", bas: "C4", son: "C5" },
    { no: 3, ad: "Bütün porte", alt: "Sol anahtarı · Re4–Sol5", anahtar: "s", bas: "D4", son: "G5" },
    { no: 4, ad: "Ek çizgiler", alt: "Sol anahtarı · La3–Do6", anahtar: "s", bas: "A3", son: "C6" },
    { no: 5, ad: "Fa anahtarı: Do'dan Sol'e", alt: "Fa anahtarı · Do3–Sol3", anahtar: "f", bas: "C3", son: "G3" },
    { no: 6, ad: "Fa anahtarı: bir oktav", alt: "Fa anahtarı · Do3–Do4", anahtar: "f", bas: "C3", son: "C4" },
    { no: 7, ad: "Fa anahtarı: ek çizgiler", alt: "Fa anahtarı · Mi2–Mi4", anahtar: "f", bas: "E2", son: "E4" },
    { no: 8, ad: "İki anahtar karışık", alt: "Sol ve fa anahtarı", karisik: [3, 7] }
  ];
  /* Kademenin nota havuzu: [{anahtar, midi, id}] */
  function havuz(no) {
    var k = KADEMELER[no - 1];
    if (!k) return [];
    if (k.karisik) return k.karisik.reduce(function (a, n) { return a.concat(havuz(n)); }, []);
    return beyazlar(k.bas, k.son).map(function (m) { return { anahtar: k.anahtar, midi: m, id: k.anahtar + ":" + kod(m) }; });
  }
  /* Klavyede gösterilecek aralık: havuzun en alçağının Do'sundan en tizinin Si'sine (en tiz nota Do ise o Do'ya; en az iki oktav) */
  function klavyeAraligi(midiler) {
    var mn = Math.min.apply(null, midiler), mx = Math.max.apply(null, midiler);
    var bas = mn - (((mn % 12) + 12) % 12), son = mx % 12 === 0 ? mx : mx + (11 - (((mx % 12) + 12) % 12));   // en tiz Do ise orada biter
    if (son - bas < 23) son = bas + 23;
    return { bas: bas, son: son };
  }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function sayi(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  /* Sıradaki nota: düşük kutular ve son yanlışlar daha sık; aynı nota üst üste gelmez.
     rng: 0-1 arası sayı veren fonksiyon (testte sabit) */
  function notaSec(kayit, havuzu, onceki, rng) {
    rng = rng || Math.random;
    var no = obj(kayit && kayit.notaOkuma), list = havuzu.filter(function (n) { return n.id !== onceki; });
    if (!list.length) list = havuzu.slice();
    var agir = list.map(function (n) {
      var x = no[n.id], box = x ? Math.min(EN_UST_KUTU, sayi(x.box)) : 0;
      var w = [6, 5, 4, 2.5, 1.5, 1][box];
      if (!x) w = 5;                                   // hiç görülmeyen nota
      if (x && x.wrong > x.right) w += 2;
      return w;
    });
    var top = agir.reduce(function (a, b) { return a + b; }, 0), r = rng() * top, i;
    for (i = 0; i < list.length; i++) { r -= agir[i]; if (r < 0) return list[i]; }
    return list[list.length - 1];
  }
  /* Cevabı kayda işler. Doğru: kutu +1 (en çok 5); yanlış: kutu 1'e iner (Leitner). ms: cevap süresi */
  function notaCevap(kayit, id, dogru, ms, gun) {
    kayit.notaOkuma = obj(kayit.notaOkuma);
    var x = kayit.notaOkuma[id] = obj(kayit.notaOkuma[id]);
    x.box = sayi(x.box); x.right = sayi(x.right); x.wrong = sayi(x.wrong);
    if (dogru) { x.box = Math.min(EN_UST_KUTU, x.box + 1); x.right++; }
    else { x.box = Math.min(x.box, 1); x.wrong++; }
    if (ms > 0 && dogru) x.ms = x.ms ? Math.round(x.ms * 0.7 + ms * 0.3) : Math.round(ms);
    if (gun) x.last = gun;
    return x;
  }
  /* Kademe ilerlemesi: öğrenilen (kutu >= 3) / toplam */
  function kademeIlerleme(kayit, no) {
    var h = havuz(no), n = obj(kayit && kayit.notaOkuma);
    var ogr = h.filter(function (x) { return n[x.id] && sayi(n[x.id].box) >= OGRENILDI_KUTU; }).length;
    return { ogrenilen: ogr, toplam: h.length };
  }
  /* Önerilen kademe: öğrenilmemiş notası olan ilk kademe */
  function onerilenKademe(kayit) {
    for (var i = 1; i <= KADEMELER.length; i++) {
      var p = kademeIlerleme(kayit, i);
      if (p.ogrenilen < Math.ceil(p.toplam * 0.8)) return i;
    }
    return KADEMELER.length;
  }
  /* Nota kimliği ("s:C4") → okunur ad ("Do4 · sol anahtarı") */
  function notaIdAdi(id) {
    var p = String(id).split(":"), m = midi(p[1]);
    if (m === null) return String(id);
    return adi(m) + bilgi(m).oktav;
  }

  /* ---------------- kulak eğitimi ---------------- */
  var YUKSEKLIK_ARALIKLARI = [12, 7, 5, 4, 3, 2, 1];   // seviye 1-7: iki ses arası yarım ses
  /* İki ses: { ilk, ikinci, cevap: 1 | 2 } (cevap: hangisi daha yüksek) */
  function yukseklikSorusu(seviye, rng) {
    rng = rng || Math.random;
    var fark = YUKSEKLIK_ARALIKLARI[Math.max(0, Math.min(YUKSEKLIK_ARALIKLARI.length - 1, (seviye || 1) - 1))];
    var alt = 55 + Math.floor(rng() * (79 - 55 - fark));          // Sol3 ile Sol5 arası
    var ust = alt + fark;
    return rng() < 0.5 ? { ilk: alt, ikinci: ust, cevap: 2, fark: fark } : { ilk: ust, ikinci: alt, cevap: 1, fark: fark };
  }
  var ARALIKLAR = [
    { id: "2", ad: "İkili", yarim: 2, ipucu: "Frère Jacques'ın ilk iki sesi (Do Re)" },
    { id: "3", ad: "Üçlü", yarim: 4, ipucu: "Do Mi" },
    { id: "4", ad: "Dörtlü", yarim: 5, ipucu: "Do Fa" },
    { id: "5", ad: "Beşli", yarim: 7, ipucu: "Twinkle Twinkle'ın başı (Do Do Sol Sol)" },
    { id: "6", ad: "Altılı", yarim: 9, ipucu: "Do La" },
    { id: "8", ad: "Oktav", yarim: 12, ipucu: "Do'dan bir üst Do'ya" }
  ];
  var ARALIK_KADEMELERI = [["2", "5", "8"], ["2", "3", "5", "8"], ["2", "3", "4", "5", "8"], ["2", "3", "4", "5", "6", "8"]];
  function aralikSorusu(seviye, rng) {
    rng = rng || Math.random;
    var ids = ARALIK_KADEMELERI[Math.max(0, Math.min(ARALIK_KADEMELERI.length - 1, (seviye || 1) - 1))];
    var id = ids[Math.floor(rng() * ids.length)];
    var a = ARALIKLAR.filter(function (x) { return x.id === id; })[0];
    var kok = [60, 62, 65, 67][Math.floor(rng() * 4)];             // Do, Re, Fa, Sol üzerinden, yukarı doğru
    return { kok: kok, ust: kok + a.yarim, cevap: a.id, secenekler: ids.slice() };
  }
  /* Seviye ayarı: art arda 4 doğru bir üst seviye, yanlış bir alt seviye */
  function seviyeAyarla(seviye, seri, dogru, enUst) {
    if (dogru) { seri = seri + 1; if (seri >= 4 && seviye < enUst) return { seviye: seviye + 1, seri: 0 }; return { seviye: seviye, seri: seri }; }
    return { seviye: Math.max(1, seviye - 1), seri: 0 };
  }
  /* Simon: uzunluk notalık ezgi; 5 notaya kadar Do–Sol, sonra Do4–Do5 beyaz tuşlar. Komşu notalar arası en çok 4 diyatonik adım. */
  function melodiUret(uzunluk, rng) {
    rng = rng || Math.random;
    var h = uzunluk <= 5 ? beyazlar("C4", "G4") : beyazlar("C4", "C5"), out = [], i = Math.floor(rng() * h.length), j;
    for (j = 0; j < uzunluk; j++) {
      if (j) {
        var adim = Math.floor(rng() * 9) - 4;                          // -4 … +4
        if (adim === 0) adim = rng() < 0.5 ? 1 : -1;
        i = Math.max(0, Math.min(h.length - 1, i + adim));
      }
      out.push(h[i]);
    }
    return out;
  }
  var SIMON_EN_AZ = 3, SIMON_EN_COK = 8;

  /* ---------------- ritim ---------------- */
  /* Kalıp: 4/4 ölçünün değerleri (vuruş). Eksi değer sus. 4 birlik, 2 ikilik, 1 dörtlük, 0.5 sekizlik. */
  var RITIM_KADEMELERI = [
    { no: 1, ad: "Dörtlük ve ikilik", kaliplar: [[1, 1, 1, 1], [2, 2], [2, 1, 1], [1, 1, 2], [4], [1, 2, 1]] },
    { no: 2, ad: "Sekizlik", kaliplar: [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 2], [0.5, 0.5, 1, 0.5, 0.5, 1], [1, 0.5, 0.5, 2]] },
    { no: 3, ad: "Sus ve karışık", kaliplar: [[1, -1, 1, 1], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], [-1, 1, 1, 1], [2, 0.5, 0.5, 1], [1, 0.5, 0.5, -1, 1], [0.5, 0.5, -1, 0.5, 0.5, 1]] }
  ];
  var DEGER_ADI = { 4: "birlik", 2: "ikilik", 1: "dörtlük", 0.5: "sekizlik" };
  function kalipGecerli(k) {
    if (!Array.isArray(k) || !k.length) return false;
    var top = 0, ses = 0;
    for (var i = 0; i < k.length; i++) {
      var v = Math.abs(k[i]);
      if ([4, 2, 1, 0.5].indexOf(v) < 0) return false;
      top += v; if (k[i] > 0) ses++;
    }
    return Math.abs(top - 4) < 1e-9 && ses > 0;
  }
  /* Kalıbın vuruş başlangıçları (vuruş cinsinden; suslar atlanır) */
  function kalipZamanlari(k) {
    var t = 0, out = [];
    k.forEach(function (v) { if (v > 0) out.push(t); t += Math.abs(v); });
    return out;
  }
  /* Dokunuşları değerlendirir. dokunuslar: ölçü başından saniye; bpm. Her beklenen vuruşa en yakın eşleşmemiş dokunuş
     tolerans içinde ise isabet. Tolerans: çeyrek vuruş, en az 0.12 sn, en çok 0.22 sn.
     Dönüş: { isabet, toplam, fazla, sapmalar:[ms], dogru } (dogru: hepsi isabet ve fazla dokunuş yok) */
  function ritimDegerlendir(kalip, dokunuslar, bpm) {
    var vurus = 60 / bpm, tol = Math.max(0.12, Math.min(0.22, vurus / 4));
    var bek = kalipZamanlari(kalip).map(function (b) { return b * vurus; });
    var kullanildi = dokunuslar.map(function () { return false; }), isabet = 0, sapmalar = [];
    bek.forEach(function (t) {
      var en = -1, enFark = Infinity;
      dokunuslar.forEach(function (d, i) {
        if (kullanildi[i]) return;
        var f = Math.abs(d - t);
        if (f < enFark) { enFark = f; en = i; }
      });
      if (en >= 0 && enFark <= tol) { kullanildi[en] = true; isabet++; sapmalar.push(Math.round((dokunuslar[en] - t) * 1000)); }
      else sapmalar.push(null);
    });
    var fazla = kullanildi.filter(function (x) { return !x; }).length;
    return { isabet: isabet, toplam: bek.length, fazla: fazla, sapmalar: sapmalar, dogru: isabet === bek.length && fazla === 0 };
  }

  /* ---------------- metronom ---------------- */
  var BPM_EN_AZ = 40, BPM_EN_COK = 208;
  function bpmSinirla(b) { b = Math.round(Number(b) || 80); return Math.max(BPM_EN_AZ, Math.min(BPM_EN_COK, b)); }
  /* Dokunarak tempo: son dokunuş zamanları (ms) → bpm (aralıkların ortancası); 2 sn'den uzun ara yeni seri başlatır */
  function tempoDokun(zamanlar) {
    var z = zamanlar.slice(-8), ara = [], i;
    for (i = 1; i < z.length; i++) { var a = z[i] - z[i - 1]; if (a > 2000) ara = []; else if (a > 150) ara.push(a); }
    if (ara.length < 2) return null;
    ara.sort(function (a, b) { return a - b; });
    var o = ara.length % 2 ? ara[(ara.length - 1) / 2] : (ara[ara.length / 2 - 1] + ara[ara.length / 2]) / 2;
    return bpmSinirla(60000 / o);
  }
  /* İtalyanca tempo terimi (küçük not olarak gösterilir) */
  function tempoAdi(b) {
    if (b < 60) return "Largo";
    if (b < 76) return "Adagio";
    if (b < 108) return "Andante";
    if (b < 120) return "Moderato";
    if (b < 168) return "Allegro";
    return "Presto";
  }

  /* ---------------- şarkılar ---------------- */
  /* Şarkı: { id, ad, alt, kaynak, seviye, bpm, olcu:[vuruş, birim], sag:[[nota, süre], ...], sol?:[[nota|"-", süre], ...] }
     Süre vuruş cinsinden; "-" sus. sag ve sol aynı toplam süreyi taşır. */
  function sarkiHatalari(s) {
    var h = [];
    if (!s || !/^[a-z0-9-]+$/.test(s.id || "")) h.push("id");
    if (!s || !s.ad) h.push("ad");
    if (!s || !s.kaynak || s.kaynak.length < 20) h.push("kaynak (kamu malı gerekçesi)");
    if (!s || !(s.bpm >= 40 && s.bpm <= 160)) h.push("bpm");
    if (!s || !Array.isArray(s.olcu) || [2, 3, 4].indexOf(s.olcu[0]) < 0) h.push("olcu");
    if (!s || [1, 2, 3, 4].indexOf(s.seviye) < 0) h.push("seviye");
    var toplam = {};
    ["sag", "sol"].forEach(function (el) {
      if (!s || s[el] == null) { if (el === "sag") h.push("sag yok"); return; }
      if (!Array.isArray(s[el]) || !s[el].length) { h.push(el + " boş"); return; }
      var t = 0;
      s[el].forEach(function (x, i) {
        if (!Array.isArray(x) || x.length !== 2) { h.push(el + "[" + i + "] biçim"); return; }
        if (x[0] !== "-" && midi(x[0]) === null) h.push(el + "[" + i + "] nota: " + x[0]);
        var m = midi(x[0]);
        if (m !== null && (m < 36 || m > 96)) h.push(el + "[" + i + "] aralık dışı: " + x[0]);
        if (!(x[1] > 0) || Math.round(x[1] * 4) !== x[1] * 4) h.push(el + "[" + i + "] süre: " + x[1]);
        t += x[1];
      });
      toplam[el] = t;
    });
    if (toplam.sol != null && Math.abs(toplam.sol - toplam.sag) > 1e-9) h.push("sol ve sağ el süresi farklı: " + toplam.sag + " / " + toplam.sol);
    return h;
  }
  /* Olaylar: [{ midi, bas (vuruş), sure, el }] başlangıca göre sıralı. el: "sag" | "sol" | "iki" */
  function sarkiOlaylari(s, el) {
    var out = [];
    (el === "iki" ? ["sag", "sol"] : [el === "sol" ? "sol" : "sag"]).forEach(function (e) {
      var t = 0;
      dizi(s[e]).forEach(function (x) {
        var m = x[0] === "-" ? null : midi(x[0]);
        if (m !== null) out.push({ midi: m, bas: t, sure: x[1], el: e });
        t += x[1];
      });
    });
    return out.sort(function (a, b) { return a.bas - b.bas || a.midi - b.midi; });
  }
  /* Aynı anda başlayan olaylar tek grup (iki elde akor gibi) */
  function gruplar(olaylar) {
    var out = [];
    olaylar.forEach(function (o) {
      var g = out[out.length - 1];
      if (g && Math.abs(g.bas - o.bas) < 1e-6) g.notalar.push(o); else out.push({ bas: o.bas, notalar: [o] });
    });
    return out;
  }
  function sarkiSuresi(s) { return dizi(s.sag).reduce(function (a, x) { return a + x[1]; }, 0); }
  /* Sağ el Do konumunda mı (Do4–Sol4 arası, beş parmak): parmak numarası gösterilebilir */
  function parmak(m, el) {
    if (el === "sol") { var p = [5, 4, 3, 2, 1]; var i = [48, 50, 52, 53, 55].indexOf(m); return i >= 0 ? p[i] : null; }
    var j = [60, 62, 64, 65, 67].indexOf(m); return j >= 0 ? j + 1 : null;
  }
  function doKonumunda(s, el) {
    return sarkiOlaylari(s, el).every(function (o) { return parmak(o.midi, o.el) !== null; });
  }
  /* Puan: ilk denemede doğru çalınan notaların yüzdesi */
  function puan(dogruIlk, toplam) { return toplam ? Math.round(100 * dogruIlk / toplam) : 0; }

  /* ---------------- kayıt ---------------- */
  function kayitOku(v) {
    var k = obj(v);
    var out = {
      v: 1,
      notaOkuma: {}, sarkilar: {}, sessions: [],
      kulak: { yukseklik: 1, aralik: 1, simon: 0 },
      ritim: { kademe: 1, enIyi: 0 },
      ayar: { isim: true, harf: false, mic: false, bpm: 80, olcu: 4 }
    };
    Object.keys(obj(k.notaOkuma)).forEach(function (id) {
      if (!/^[sf]:[A-G]#?-?\d$/.test(id)) return;
      var x = obj(k.notaOkuma[id]);
      out.notaOkuma[id] = { box: Math.min(EN_UST_KUTU, sayi(x.box)), right: sayi(x.right), wrong: sayi(x.wrong) };
      if (typeof x.last === "string" && GUN_RE.test(x.last)) out.notaOkuma[id].last = x.last;
      if (sayi(x.ms)) out.notaOkuma[id].ms = Math.round(sayi(x.ms));
    });
    Object.keys(obj(k.sarkilar)).forEach(function (id) {
      if (!/^[a-z0-9-]+$/.test(id)) return;
      var x = obj(k.sarkilar[id]);
      out.sarkilar[id] = { best: Math.min(100, sayi(x.best)), sayi: sayi(x.sayi) };
      if (typeof x.date === "string" && GUN_RE.test(x.date)) out.sarkilar[id].date = x.date;
    });
    out.sessions = dizi(k.sessions).filter(function (s) { return s && typeof s.date === "string" && GUN_RE.test(s.date); }).slice(-OTURUM_SINIRI);
    var ku = obj(k.kulak);
    out.kulak.yukseklik = Math.max(1, Math.min(YUKSEKLIK_ARALIKLARI.length, sayi(ku.yukseklik) || 1));
    out.kulak.aralik = Math.max(1, Math.min(ARALIK_KADEMELERI.length, sayi(ku.aralik) || 1));
    out.kulak.simon = Math.min(SIMON_EN_COK, sayi(ku.simon));
    var ri = obj(k.ritim);
    out.ritim.kademe = Math.max(1, Math.min(RITIM_KADEMELERI.length, sayi(ri.kademe) || 1));
    out.ritim.enIyi = sayi(ri.enIyi);
    var ay = obj(k.ayar);
    if (typeof ay.isim === "boolean") out.ayar.isim = ay.isim;
    if (typeof ay.harf === "boolean") out.ayar.harf = ay.harf;
    if (typeof ay.mic === "boolean") out.ayar.mic = ay.mic;
    if (ay.bpm) out.ayar.bpm = bpmSinirla(ay.bpm);
    if ([2, 3, 4].indexOf(ay.olcu) >= 0) out.ayar.olcu = ay.olcu;
    return out;
  }
  /* Pratik oturumu ekler. secs: saniye; 12 saniyeden kısa oturum yazılmaz (döner: eklendi mi) */
  var EN_KISA_SN = 12, EN_UZUN_SN = 3600;
  function oturumEkle(kayit, o) {
    var secs = Math.min(EN_UZUN_SN, Math.round(sayi(o.secs)));
    if (secs < EN_KISA_SN && !o.tamam) return false;
    var s = { date: o.date, time: o.time || "", dk: Math.round(secs / 6) / 10, secs: secs, tur: o.tur };
    if (o.soru) { s.soru = sayi(o.soru); s.dogru = sayi(o.dogru); }
    if (o.tamam) s.tamam = true;
    if (o.sarki) s.sarki = o.sarki;
    if (o.mic) s.mic = true;
    kayit.sessions = dizi(kayit.sessions).concat([s]).slice(-OTURUM_SINIRI);
    return true;
  }
  /* Uzay Yolculuğu yakıtı: o günün oturumu en az 2 dakika ya da biten bir tur/şarkı (yolculuk/logic.js aynı kuralı uygular) */
  function yakitSayilir(s) { return !!s && ((Number(s.dk) || 0) >= 2 || !!s.tamam); }
  function sarkiSonuc(kayit, id, p, gun) {
    kayit.sarkilar = obj(kayit.sarkilar);
    var x = kayit.sarkilar[id] = obj(kayit.sarkilar[id]);
    x.sayi = sayi(x.sayi) + 1;
    var yeni = p > sayi(x.best);
    if (yeni) x.best = p;
    else x.best = sayi(x.best);
    x.date = gun;
    return yeni;
  }
  function gunEkle(gun, n) {
    var p = gun.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    var z = function (x) { return (x < 10 ? "0" : "") + x; };
    return d.getUTCFullYear() + "-" + z(d.getUTCMonth() + 1) + "-" + z(d.getUTCDate());
  }
  function haftaBasi(gun) {
    var p = gun.split("-"), hg = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    return gunEkle(gun, -((hg + 6) % 7));
  }
  var TUR_ADI = { serbest: "Serbest çalma", nota: "Nota okuma", kulak: "Kulak eğitimi", ritim: "Ritim", metronom: "Metronom", sarki: "Şarkı" };
  /* Veli kartı özeti: bu haftanın (pazartesi başlar) pratik dakikası, öğrenilen notalar, çalışılan şarkılar */
  function ozet(v, bugun, sarkiListesi) {
    var k = kayitOku(v), bas = haftaBasi(bugun), son = gunEkle(bas, 6);
    var hafta = k.sessions.filter(function (s) { return s.date >= bas && s.date <= son; });
    var sn = hafta.reduce(function (a, s) { return a + sayi(s.secs); }, 0);
    var turlar = {};
    hafta.forEach(function (s) { turlar[s.tur] = (turlar[s.tur] || 0) + sayi(s.secs); });
    var gunler = {};
    hafta.forEach(function (s) { gunler[s.date] = true; });
    var ogr = Object.keys(k.notaOkuma).filter(function (id) { return k.notaOkuma[id].box >= OGRENILDI_KUTU; });
    var sira = function (id) { var p = id.split(":"); return (p[0] === "f" ? 0 : 1000) + midi(p[1]); };
    ogr.sort(function (a, b) { return sira(a) - sira(b); });
    var adlar = {};
    dizi(sarkiListesi).forEach(function (s) { adlar[s.id] = s.ad; });
    var sarkilar = Object.keys(k.sarkilar).map(function (id) {
      return { id: id, ad: adlar[id] || id, best: k.sarkilar[id].best, date: k.sarkilar[id].date || "", sayi: k.sarkilar[id].sayi };
    }).sort(function (a, b) { return b.date.localeCompare(a.date) || b.best - a.best; });
    return {
      haftaDk: Math.round(sn / 60), haftaGun: Object.keys(gunler).length,
      turlar: Object.keys(turlar).map(function (t) { return { tur: t, ad: TUR_ADI[t] || t, dk: Math.round(turlar[t] / 60) }; }).sort(function (a, b) { return b.dk - a.dk; }),
      ogrenilen: { sol: ogr.filter(function (id) { return id[0] === "s"; }), fa: ogr.filter(function (id) { return id[0] === "f"; }) },
      sarkilar: sarkilar, simon: k.kulak.simon, toplamOturum: k.sessions.length
    };
  }

  return {
    ANAHTAR: ANAHTAR, ADLAR: ADLAR, HARFLER: HARFLER, OGRENILDI_KUTU: OGRENILDI_KUTU, EN_UST_KUTU: EN_UST_KUTU,
    midi: midi, bilgi: bilgi, kod: kod, adi: adi, siyahMi: siyahMi, frekans: frekans, midiKesir: midiKesir, enYakin: enYakin,
    diyatonik: diyatonik, porteKonum: porteKonum, ekCizgiler: ekCizgiler,
    rms: rms, yin: yin, analiz: analiz, NotaIzleyici: NotaIzleyici, sinyaldenNotalar: sinyaldenNotalar, ayniNota: ayniNota,
    SES_ESIGI: SES_ESIGI,
    KADEMELER: KADEMELER, havuz: havuz, beyazlar: beyazlar, klavyeAraligi: klavyeAraligi, notaSec: notaSec, notaCevap: notaCevap,
    kademeIlerleme: kademeIlerleme, onerilenKademe: onerilenKademe, notaIdAdi: notaIdAdi,
    YUKSEKLIK_ARALIKLARI: YUKSEKLIK_ARALIKLARI, yukseklikSorusu: yukseklikSorusu, ARALIKLAR: ARALIKLAR, ARALIK_KADEMELERI: ARALIK_KADEMELERI,
    aralikSorusu: aralikSorusu, seviyeAyarla: seviyeAyarla, melodiUret: melodiUret, SIMON_EN_AZ: SIMON_EN_AZ, SIMON_EN_COK: SIMON_EN_COK,
    RITIM_KADEMELERI: RITIM_KADEMELERI, DEGER_ADI: DEGER_ADI, kalipGecerli: kalipGecerli, kalipZamanlari: kalipZamanlari, ritimDegerlendir: ritimDegerlendir,
    BPM_EN_AZ: BPM_EN_AZ, BPM_EN_COK: BPM_EN_COK, bpmSinirla: bpmSinirla, tempoDokun: tempoDokun, tempoAdi: tempoAdi,
    sarkiHatalari: sarkiHatalari, sarkiOlaylari: sarkiOlaylari, gruplar: gruplar, sarkiSuresi: sarkiSuresi, parmak: parmak, doKonumunda: doKonumunda, puan: puan,
    kayitOku: kayitOku, oturumEkle: oturumEkle, yakitSayilir: yakitSayilir, sarkiSonuc: sarkiSonuc, haftaBasi: haftaBasi, gunEkle: gunEkle,
    TUR_ADI: TUR_ADI, ozet: ozet
  };
});
