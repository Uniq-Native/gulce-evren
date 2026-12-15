/* Rover Görevleri: saf mantık (Blockly yok, ağ yok). Yorumlayıcı, yıldız hesabı, kayıt, ipuçları.
   - Program biçimi (Blockly bloklarından app.js çevirir; testte scripts/test-rover.mjs kısa yazımdan kurar):
     { ana: [düğüm...], A: [düğüm...] | null }  (A: "A görevi" fonksiyonunun gövdesi; tanım bloğu yoksa null)
     düğüm: { id?, t: "ileri"|"sol"|"sag"|"al"|"cagir" }
            { id?, t: "tekrar", n: 2-10, govde: [...] }
            { id?, t: "kadar", govde: [...] }                       üsse varana kadar tekrarla
            { id?, t: "eger", k: KOŞUL, govde: [...], degilse?: [...] }
     KOŞUL: "acik" (önü açık), "solu" (solu açık), "sagi" (sağı açık), "kaya" (önde kaya var), "numune" (burada numune var).
   - Harita satırları: "." zemin, "K" kaya, "N" numune, "U" üs. Harita dışı "kenar"dır (kaya gibi kapalı ama kaya sayılmaz).
   - Kazanma: rover üsteyken bütün numuneler alınmışsa program orada biter (başarı).
   - calistir → { sonuc, adimlar: [{ id, tur, x, y, yon, al?, deger? }], ... }; arayüz adımları sırayla canlandırır,
     çalışan bloğu id ile vurgular.
   - Kayıt "gulce.rover" (Gulce.store): { v:1, levels: { id: { stars, blocks, date, ilk, sayi } },
     sessions: [{ date, time, level, stars, blocks, secs, nova? }], taslak: { id: program (id'siz) }, hiz: 1-3 }.
     Her çözülen seviye bir oturumdur (Uzay Yolculuğu bu günlerden yakıt sayar).
   Tarayıcıda window.GulceRover, Node'da module.exports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceRover = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var KEY = "gulce.rover";
  var YONLER = ["kuzey", "dogu", "guney", "bati"];
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var EN_COK_ADIM = 2500, EN_DERIN = 40, OTURUM_UST = 200;
  var KOSULLAR = ["acik", "solu", "sagi", "kaya", "numune"];
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }

  /* Seviyeden dünya: boyut, hücre, numune listesi */
  function dunya(sev) {
    var h = dizi(sev.harita), w = h.length ? h[0].length : 0, numuneler = [];
    h.forEach(function (satir, y) { for (var x = 0; x < satir.length; x++) if (satir.charAt(x) === "N") numuneler.push(x + "," + y); });
    return {
      w: w, h: h.length, numuneler: numuneler,
      hucre: function (x, y) { return x < 0 || y < 0 || y >= h.length || x >= w ? "kenar" : h[y].charAt(x); }
    };
  }
  function yonNo(y) { var i = YONLER.indexOf(y); return i < 0 ? 1 : i; }

  /* Program çalıştırılır; bütün adımlar baştan hesaplanır (canlandırma sonra) */
  function calistir(sev, prog, secenek) {
    secenek = secenek || {};
    var D = dunya(sev), b = obj(sev.bas);
    var st = { x: b.x | 0, y: b.y | 0, yon: yonNo(b.yon), alinan: {} };
    var adimlar = [], sayac = 0, sinir = secenek.enCokAdim || EN_COK_ADIM;
    var DUR = {};
    var sonuc = null;
    prog = obj(prog);
    var A = Array.isArray(prog.A) ? prog.A : null;

    function kayit(id, tur, ek) {
      var a = { id: id || null, tur: tur, x: st.x, y: st.y, yon: st.yon, alinanSayi: Object.keys(st.alinan).length };
      if (ek) for (var k in ek) a[k] = ek[k];
      adimlar.push(a);
      if (++sayac > sinir) { sonuc = "sonsuz"; throw DUR; }
    }
    function numuneBurada() { return D.hucre(st.x, st.y) === "N" && !st.alinan[st.x + "," + st.y]; }
    function hepsiAlindi() { return Object.keys(st.alinan).length === D.numuneler.length; }
    function ussteMi() { return D.hucre(st.x, st.y) === "U"; }
    function bitti() { if (ussteMi() && hepsiAlindi()) { sonuc = "basari"; throw DUR; } }
    function acikMi(yon) { var c = D.hucre(st.x + DX[yon], st.y + DY[yon]); return c !== "kenar" && c !== "K"; }
    function kosul(k) {
      if (k === "acik") return acikMi(st.yon);
      if (k === "solu") return acikMi((st.yon + 3) % 4);
      if (k === "sagi") return acikMi((st.yon + 1) % 4);
      if (k === "kaya") return D.hucre(st.x + DX[st.yon], st.y + DY[st.yon]) === "K";
      if (k === "numune") return numuneBurada();
      return false;
    }

    function blok(l, derin) { for (var i = 0; i < l.length; i++) dugum(l[i], derin); }
    function dugum(d, derin) {
      if (!d || typeof d !== "object") return;
      var t = d.t;
      if (t === "ileri") {
        var nx = st.x + DX[st.yon], ny = st.y + DY[st.yon], c = D.hucre(nx, ny);
        if (c === "K" || c === "kenar") {
          sonuc = c === "K" ? "carpti" : "kenar";
          kayit(d.id, "carp", { hx: nx, hy: ny });
          throw DUR;
        }
        st.x = nx; st.y = ny;
        kayit(d.id, "ileri");
        bitti();
      } else if (t === "sol" || t === "sag") {
        st.yon = (st.yon + (t === "sol" ? 3 : 1)) % 4;
        kayit(d.id, t);
      } else if (t === "al") {
        if (!numuneBurada()) { sonuc = "bos"; kayit(d.id, "bos"); throw DUR; }
        var anahtar = st.x + "," + st.y;
        st.alinan[anahtar] = true;
        kayit(d.id, "al", { al: anahtar });
        bitti();
      } else if (t === "tekrar") {
        var n = Math.max(1, Math.min(20, Math.round(Number(d.n) || 0)));
        for (var i = 0; i < n; i++) { kayit(d.id, "dongu", { tur2: i + 1 }); blok(dizi(d.govde), derin); }
      } else if (t === "kadar") {
        while (!ussteMi()) { kayit(d.id, "dongu"); blok(dizi(d.govde), derin); }
        kayit(d.id, "kontrol", { deger: true });
      } else if (t === "eger") {
        var v = kosul(d.k);
        kayit(d.id, "kontrol", { deger: v });
        blok(v ? dizi(d.govde) : dizi(d.degilse), derin);
      } else if (t === "cagir") {
        if (!A) { sonuc = "tanimsiz"; kayit(d.id, "tanimsiz"); throw DUR; }
        if (derin >= EN_DERIN) { sonuc = "sonsuz"; kayit(d.id, "sonsuz"); throw DUR; }
        kayit(d.id, "cagir");
        blok(A, derin + 1);
      }
    }

    var ana = dizi(prog.ana);
    if (!ana.length) return { sonuc: "bosProgram", adimlar: [], son: st, numuneSayisi: D.numuneler.length, alinanSayisi: 0 };
    try { blok(ana, 0); } catch (e) { if (e !== DUR) throw e; }
    if (!sonuc) sonuc = ussteMi() ? "eksik" : "varmadi";
    return { sonuc: sonuc, adimlar: adimlar, son: st, numuneSayisi: D.numuneler.length, alinanSayisi: Object.keys(st.alinan).length };
  }

  /* Blok sayısı: her düğüm 1; A tanımı varsa tanım bloğu da 1 (Başla bloğu sayılmaz) */
  function say(l) {
    return dizi(l).reduce(function (a, d) {
      if (!d || typeof d !== "object") return a;
      return a + 1 + say(d.govde) + say(d.degilse);
    }, 0);
  }
  function blokSayisi(prog) { prog = obj(prog); return say(prog.ana) + (Array.isArray(prog.A) ? 1 + say(prog.A) : 0); }

  /* Yıldız: çözülünce en az 1; enAz blok ya da daha azı 3; enAz+2'ye kadar 2 */
  function yildiz(sev, blok) {
    var en = Number(sev && sev.enAz) || 1;
    return blok <= en ? 3 : blok <= en + 2 ? 2 : 1;
  }

  /* Program id'siz (taslak olarak saklamak için) */
  function sade(l) {
    return dizi(l).filter(function (d) { return d && typeof d === "object" && typeof d.t === "string"; }).map(function (d) {
      var o = { t: d.t };
      if (d.t === "tekrar") o.n = Math.max(1, Math.min(20, Math.round(Number(d.n) || 0)));
      if (d.t === "eger") o.k = KOSULLAR.indexOf(d.k) >= 0 ? d.k : "acik";
      if (d.govde) o.govde = sade(d.govde);
      if (d.t === "eger" && Array.isArray(d.degilse)) o.degilse = sade(d.degilse);
      return o;
    });
  }
  function sadeProgram(prog) { prog = obj(prog); return { ana: sade(prog.ana), A: Array.isArray(prog.A) ? sade(prog.A) : null }; }

  /* ---------------- kayıt ---------------- */
  function oku(k) {
    var o = obj(k), lv = {}, ham = obj(o.levels);
    Object.keys(ham).forEach(function (id) {
      var r = obj(ham[id]), s = Math.round(Number(r.stars) || 0);
      if (s < 1) return;
      lv[id] = { stars: Math.min(3, s), blocks: Math.max(0, Math.round(Number(r.blocks) || 0)),
        date: GUN_RE.test(r.date || "") ? r.date : "", ilk: GUN_RE.test(r.ilk || "") ? r.ilk : (GUN_RE.test(r.date || "") ? r.date : ""),
        sayi: Math.max(1, Math.round(Number(r.sayi) || 1)) };
    });
    var taslak = {};
    Object.keys(obj(o.taslak)).forEach(function (id) { taslak[id] = sadeProgram(o.taslak[id]); });
    return {
      v: 1, levels: lv,
      sessions: dizi(o.sessions).filter(function (s) { return s && GUN_RE.test(s.date || ""); }),
      taslak: taslak,
      hiz: [1, 2, 3].indexOf(o.hiz) >= 0 ? o.hiz : 2
    };
  }
  /* Çözülen seviye: en iyi yıldız ve en az blok kalır; her çözüm bir oturum.
     ek: { time, secs, nova } → dönüş { kayit, yildiz, ilk (ilk kez mi), rekor (daha iyi mi) } */
  function cozuldu(kayit, sev, blok, tarih, ek) {
    var k = oku(kayit), y = yildiz(sev, blok), eski = k.levels[sev.id];
    var rekor = !eski || y > eski.stars || blok < eski.blocks;
    k.levels[sev.id] = {
      stars: eski ? Math.max(eski.stars, y) : y,
      blocks: eski && eski.blocks ? Math.min(eski.blocks, blok) : blok,
      date: tarih, ilk: eski && eski.ilk ? eski.ilk : tarih, sayi: eski ? eski.sayi + 1 : 1
    };
    var s = { date: tarih, level: sev.id, stars: y, blocks: blok };
    ek = ek || {};
    if (ek.time) s.time = ek.time;
    if (ek.secs != null) s.secs = Math.max(0, Math.round(ek.secs));
    if (ek.nova) s.nova = true;
    k.sessions.push(s);
    if (k.sessions.length > OTURUM_UST) k.sessions = k.sessions.slice(-OTURUM_UST);
    return { kayit: k, yildiz: y, ilk: !eski, rekor: rekor };
  }

  /* i. seviye açık mı: ilki hep açık; önceki çözülmüşse ya da kendisi çözülmüşse açık */
  function acik(seviyeler, kayit, i) {
    if (i <= 0) return true;
    var lv = oku(kayit).levels;
    return !!(seviyeler[i] && lv[seviyeler[i].id]) || !!(seviyeler[i - 1] && lv[seviyeler[i - 1].id]);
  }

  /* Veli kartı ve liste üstü için özet */
  function ozet(icerik, kayit) {
    var sev = dizi(obj(icerik).seviyeler), kad = dizi(obj(icerik).kademeler), k = oku(kayit);
    var cozulen = 0, yildizT = 0, siradaki = null;
    sev.forEach(function (s) {
      var r = k.levels[s.id];
      if (r) { cozulen++; yildizT += r.stars; } else if (!siradaki) siradaki = s;
    });
    return {
      toplam: sev.length, cozulen: cozulen, yildiz: yildizT, enCok: sev.length * 3, siradaki: siradaki,
      kademeler: kad.map(function (c) {
        var l = sev.filter(function (s) { return s.kademe === c.id; });
        return { id: c.id, ad: c.ad, en: c.en, toplam: l.length,
          cozulen: l.filter(function (s) { return k.levels[s.id]; }).length,
          yildiz: l.reduce(function (a, s) { return a + (k.levels[s.id] ? k.levels[s.id].stars : 0); }, 0) };
      }),
      sonGun: k.sessions.length ? k.sessions[k.sessions.length - 1].date : ""
    };
  }

  /* Nazik ipucu (Türkçe). deneme: bu seviyede kaçıncı başarısız deneme; 2'den sonra seviyenin kendi ipucu da eklenir */
  var IPUCU = {
    carpti: "Hop! Rover kayaya çarpacaktı, son anda durdu. Kayadan önce dönmeyi dene.",
    kenar: "Dikkat, orası haritanın kenarı! Rover'ın burnu hangi yöne bakıyor? Önce dönmesi gerekebilir.",
    bos: "Burada numune yok. 'Topla' bloğunu rover numunenin üstündeyken kullan.",
    eksik: "Üsse vardın ama numune kaldı. Önce bütün numuneleri topla.",
    varmadi: "Rover durdu ama üsse varmadı. Birkaç blok daha ekle ya da sayıları kontrol et.",
    sonsuz: "Rover hep aynı yerde dönüp duruyor. Döngünün içine bak: rover gerçekten ilerliyor mu?",
    tanimsiz: "A görevi tanımlı değil. 'A görevi' bloğunu ekleyip içine blok koy.",
    bosProgram: "Önce 'Başla' bloğunun altına blok tak."
  };
  function ipucu(sonuc, sev, deneme) {
    var t = IPUCU[sonuc] || "";
    if (t && deneme >= 2 && sev && sev.ipucu && sonuc !== "bosProgram") t += " İpucu: " + sev.ipucu;
    return t;
  }

  return {
    KEY: KEY, YONLER: YONLER, DX: DX, DY: DY, KOSULLAR: KOSULLAR, EN_COK_ADIM: EN_COK_ADIM, IPUCU: IPUCU,
    dunya: dunya, yonNo: yonNo, calistir: calistir, blokSayisi: blokSayisi, yildiz: yildiz, sadeProgram: sadeProgram,
    oku: oku, cozuldu: cozuldu, acik: acik, ozet: ozet, ipucu: ipucu
  };
});
