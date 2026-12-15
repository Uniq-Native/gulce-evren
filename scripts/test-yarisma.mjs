// Aile Yarışması testleri: node scripts/test-yarisma.mjs
// Soru üretimi (her kategori ve seviyede geçerli, tekrarsız, cevabı depodaki içerikten), sayı boşluğu kuralları, puanlama,
// aynı tablet oyunu, kayıt, iki cihaz odası durum makinesi (Firestore'u taklit eden sahte kanalla tablet + veli),
// shared/bulut.js oda yolu istisnası, firestore.rules, modules.json / sw.js / veli ekranı bağlantıları.
// Çocuk seviyesi: elle seçilmiş dünya listesi ve benzemeyen bayraklar, elle yazılmış sorular (yarisma/content/sorular.json),
// yeni kategoriler (Türkçe, hayvanlar, duygular, şekiller, müzik, saat) her seviyede 30+ tekrarsız soru, SVG çizimleri,
// soru nesnesinin oda kanalından aynen geçmesi; tek kişilik oyun (rekor, yanlışlar, kayıt, yakıt).
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const L = require(join(root, "yarisma", "logic.js"));
const K = require(join(root, "yarisma", "kanal.js"));
const C = require(join(root, "yarisma", "cizim.js"));
const Y = require(join(root, "yolculuk", "logic.js"));
const B = require(join(root, "shared", "bulut.js"));
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const bilgi = json("content/bilgi.json"), duraklar = json("yolculuk/content/duraklar.json");
const kelimeler = json("kelime/content/kelimeler.json"), kelimeGorsel = json("img/kelime/index.json"), ulkeler = json("dunya/content/ulkeler.json");
const sorular = json("yarisma/content/sorular.json"), duygular = json("duygu/content/duygular.json");
const h = L.havuzKur({ bilgi, duraklar, durakAdlari: Y.DURAKLAR, kelimeler, kelimeGorsel, ulkeler, sorular, duygular });
const TUM = ["matematik", "kelime", "turkce", "fen", "hayat", "bilgi", "uzay", "dunya", "hayvan", "duygu", "sekil", "muzik", "saat"];
const SEVLER = ["cocuk", "yetiskin", "zor"];
const ulkeById = {}; ulkeler.ulkeler.forEach((u) => { ulkeById[u.id] = u; });

// --- havuz
ok(h.bilgi.length >= 30, "genel kültür havuzu: " + h.bilgi.length);
ok(h.uzayBilgi.length >= 20, "uzay bilgi havuzu: " + h.uzayBilgi.length);
ok(h.uzayResim.cocuk.length === L.UZAY_COCUK.length && h.uzayResim.yetiskin.length === L.UZAY_YETISKIN.length, "uzay resim havuzları tam");
ok(h.kelime.cocuk.length >= 100 && h.kelime.yetiskin.length >= 40, "kelime havuzları (A1 / B1)");
ok(h.ulke.yetiskin.length >= 100, "dünya yetişkin havuzu");
eq(L.kategoriler(h).map((k) => k.id), TUM, "bütün kategoriler açık");
eq(L.kategoriler(L.havuzKur({})).map((k) => k.id), ["matematik", "sekil", "muzik", "saat"], "içerik yüklenemezse yalnız hesaplanan kategoriler");
eq(L.KATEGORILER.map((k) => k.id), TUM, "kategori listesi");

// --- çocuk dünya listesi: elle seçilmiş, tanıdık ülkeler; bayrağı olan, sorulabilir
const cocukUlke = Object.keys(L.COCUK_ULKE);
ok(cocukUlke.length >= 20 && cocukUlke.length <= 25, "çocuk dünya listesi 20-25 ülke: " + cocukUlke.length);
for (const id of ["tr", "gr", "bg", "ge", "de", "fr", "it", "gb", "es", "us", "ca", "br", "jp", "cn", "in", "eg", "au", "ru", "mx", "ar", "kr", "nl"])
  ok(cocukUlke.includes(id), "çocuk listesinde: " + id);
for (const id of cocukUlke) {
  const u = ulkeById[id];
  ok(u && u.kademe >= 1 && existsSync(join(root, "dunya/bayrak/" + id + ".svg")), "çocuk ülkesi listede, bayrağı var: " + id);
  ok(/^[kbmcysat]+$/.test(L.COCUK_ULKE[id].r) && L.COCUK_ULKE[id].d, "bayrak özellikleri: " + id);
}
eq(h.ulke.cocuk.map((u) => u.id).sort(), cocukUlke.slice().sort(), "çocuk havuzu tam olarak bu liste");
ok(!h.ulke.yetiskin.some((u) => L.COCUK_ULKE[u.id]), "çocuk ülkeleri yetişkine sorulmaz (yetişkine daha zoru)");
ok(L.bayrakBenzer({ id: "it" }, { id: "mx" }) && L.bayrakBenzer({ id: "fr" }, { id: "ru" }) && L.bayrakBenzer({ id: "gb" }, { id: "au" }) && L.bayrakBenzer({ id: "de" }, { id: "es" }), "benzer bayraklar tanınır");
ok(!L.bayrakBenzer({ id: "tr" }, { id: "br" }) && !L.bayrakBenzer({ id: "jp" }, { id: "de" }), "farklı bayraklar benzer sayılmaz");
for (const id of cocukUlke) {
  const uygun = cocukUlke.filter((x) => x !== id && !L.bayrakBenzer({ id }, { id: x }));
  ok(uygun.some((a) => uygun.some((b) => a !== b && !L.bayrakBenzer({ id: a }, { id: b }))), "her ülkeye iki benzemeyen çeldirici bulunur: " + id);
}

// --- elle yazılmış sorular (sorular.json)
const duyguByAd = {}; duygular.duygular.forEach((d) => { duyguByAd[d.tr] = d; });
for (const kat of L.ELLE_KATEGORI) {
  for (const sev of SEVLER) {
    const l = (sorular[kat] && sorular[kat][sev]) || [];
    eq(h.elle[kat][sev].length, l.length, kat + "/" + sev + ": her elle soru geçerli");
    ok(new Set(l.map((x) => x.id)).size === l.length, kat + "/" + sev + ": id tekil");
    for (const it of l) {
      ok(L.elleGecerli(it, sev), kat + "/" + sev + "/" + it.id + ": geçerli (en az " + (L.SEVIYELER[sev].secenek - 1) + " yanlış şık)");
      ok(!it.y.some((y) => y.toLocaleLowerCase("tr-TR") === it.d.toLocaleLowerCase("tr-TR")), it.id + ": yanlış şıklarda doğru cevap yok");
      if (it.g) ok(existsSync(join(root, it.g)) && Object.values(kelimeGorsel).includes(it.g), it.id + ": görsel onaylı ve var");
      if (kat === "duygu" && it.id.indexOf("t-") !== 0) {
        const d = duyguByAd[it.d];
        ok(d, it.id + ": doğru cevap Duygu Pusulası duygusu");
        for (const y of it.y) ok(duyguByAd[y] && duyguByAd[y].grup !== d.grup, it.id + ": çeldirici başka duygu grubundan: " + y);
      }
    }
  }
}
for (const kat of L.ELLE_KATEGORI) ok(h.elle[kat].cocuk.length >= 20, kat + ": çocuğa en az 20 elle soru");
// Fen Bilimleri ve Hayat Bilgisi: üç düzeyde 40+ elle yazılmış soru, görselsiz, ekrana sığan uzunlukta
for (const kat of ["fen", "hayat"]) {
  for (const sev of SEVLER) {
    const l = sorular[kat][sev];
    ok(l.length >= 40 && h.elle[kat][sev].length === l.length, kat + "/" + sev + ": 40+ geçerli soru (" + l.length + ")");
    for (const it of l) {
      ok(!it.g && it.s.length <= 90 && it.d.length <= 30 && it.y.every((y) => y.length <= 30), kat + "/" + sev + "/" + it.id + ": görselsiz, kısa");
      ok(/[?]$/.test(it.s.trim()), kat + "/" + sev + "/" + it.id + ": soru cümlesi");
      ok(new Set(it.y.map((y) => y.toLocaleLowerCase("tr-TR"))).size === it.y.length, kat + "/" + sev + "/" + it.id + ": yanlış şıklar tekrarsız");
    }
  }
  ok(L.KATEGORILER.some((k) => k.id === kat) && L.kategoriler(h).some((k) => k.id === kat), kat + ": konu listesinde ve açık");
}
eq([L.KATEGORILER.find((k) => k.id === "fen").ikon, L.KATEGORILER.find((k) => k.id === "hayat").ikon], ["🔬", "🏡"], "yeni konu ikonları");
for (const [kat, id, d] of [["fen", "goz", "Göz"], ["fen", "ses-bosluk", "Hayır, yayılamaz"], ["hayat", "acil-112", "112"], ["hayat", "baskent", "Ankara"], ["hayat", "bolge-sayi", "7"], ["hayat", "il-sayi", "81"]])
  ok(SEVLER.some((sev) => sorular[kat][sev].some((x) => x.id === id && x.d === d)), "doğru cevap denetimi: " + kat + "/" + id);
for (const kat of ["hayvan", "turkce", "duygu", "muzik"]) ok(h.elle[kat].yetiskin.length >= 25, kat + ": yetişkine en az 25 elle soru");
ok(h.elle.bilgi.cocuk.length >= 30 && h.elle.turkce.cocuk.length >= 30 && h.elle.turkce.yetiskin.length >= 30 && h.elle.hayvan.yetiskin.length >= 30, "tek kaynaklı havuzlar 30+");

// --- görsel havuzları
eq(h.hayvanResim.length, L.HAYVAN_RESIM.length, "bütün hayvan resimleri onaylı kelime görseli");
for (const x of h.hayvanResim) ok(x.gorsel === kelimeGorsel[x.id] && existsSync(join(root, x.gorsel)), "hayvan görseli: " + x.id);
ok(!L.HAYVAN_RESIM.some((x) => x.id === "beetle"), "sinekle karışan böcek görseli yok");
const duyguGorselli = duygular.duygular.filter((d) => d.gorsel).map((d) => d.id);
eq(h.duyguResim.yetiskin.map((d) => d.id).sort(), duyguGorselli.sort(), "yetişkin duygu resimleri: görseli olan hepsi");
ok(!h.duyguResim.yetiskin.some((d) => d.id === "hayalkirikligi" || d.id === "rahatlamis"), "görselsiz duygu resimli soruya girmez");
ok(h.duyguResim.cocuk.every((d) => L.DUYGU_COCUK.includes(d.id) && existsSync(join(root, d.gorsel))), "çocuk duygu resimleri");

ok(!h.bilgi.some((x) => x.konu === "Uzay"), "Uzay bilgileri genel kültürde değil, uzayda");

// Doğrulanmış kaynak cümleler (bilgi.json + duraklar.json, durak cümlesine eklenen ad etiketi hariç)
const kaynaklar = new Set(bilgi.facts.map((f) => f.text));
duraklar.duraklar.forEach((d) => d.bilgiler.forEach((b) => kaynaklar.add(b.tr)));
const kaynakMi = (t) => kaynaklar.has(t) || kaynaklar.has(t.replace(/^[^:]+: /, ""));
const kelimeById = {};
kelimeler.groups.forEach((g) => g.words.forEach((w) => { kelimeById[w.id] = w; }));

function soruDenetle(q, kat, sev, w) {
  ok(q && typeof q === "object", w + ": soru üretildi");
  eq(q.kategori, kat, w + ": kategori"); eq(q.seviye, sev, w + ": seviye");
  ok(Array.isArray(q.secenekler) && q.secenekler.length === L.SEVIYELER[sev].secenek, w + ": seçenek sayısı");
  ok(new Set(q.secenekler.map((s) => s.toLocaleLowerCase("tr-TR"))).size === q.secenekler.length, w + ": seçenekler farklı " + q.secenekler);
  ok(q.secenekler.every((s) => typeof s === "string" && s.trim()), w + ": seçenek boş değil");
  ok(Number.isInteger(q.dogru) && q.dogru >= 0 && q.dogru < q.secenekler.length, w + ": doğru şık dizinde");
  ok(q.sureMs === L.SEVIYELER[sev].sureMs, w + ": süre");
  ok(q.baslik && typeof q.aciklama === "string" && q.aciklama, w + ": başlık ve açıklama");
  const cevap = q.secenekler[q.dogru];
  if (q.gorsel) ok(/^(img\/(kelime|yolculuk|duygu)\/[a-z0-9-]+\.webp|dunya\/bayrak\/[a-z]{2}\.svg)$/.test(q.gorsel) && existsSync(join(root, q.gorsel)), w + ": görsel dosyası var " + q.gorsel);
  if (q.cizim) ok(C.svg(q.cizim).startsWith("<svg") && !/NaN|undefined/.test(C.svg(q.cizim)), w + ": çizim geçerli");
  if (q.secenekGorsel) { eq(q.secenekGorsel.length, q.secenekler.length, w + ": resimli şık sayısı"); q.secenekGorsel.forEach((g) => ok(existsSync(join(root, g)), w + ": şık görseli var " + g)); }
  if (q.secenekCizim) {
    eq(q.secenekCizim.length, q.secenekler.length, w + ": çizimli şık sayısı");
    ok(q.secenekCizim.every((c) => C.svg(c).startsWith("<svg")), w + ": şık çizimleri geçerli");
    ok(new Set(q.secenekCizim.map((c) => c.k + c.r)).size >= 2, w + ": şık çizimleri farklı");
  }
  // soru nesnesi JSON'dan (oda belgesi) aynen geçer
  eq(JSON.parse(JSON.stringify(q)), q, w + ": JSON ile serileşir");
  /* zor listesi olmayan konuda Zor, Orta (yetişkin) havuzundan gelir */
  const elleHavuz = sev === "zor" && !((sorular[kat] || {}).zor || []).length ? "yetiskin" : sev;
  const elleIt = /^e:/.test(q.id) ? (sorular[kat][elleHavuz] || []).find((x) => "e:" + kat + ":" + x.id === q.id) : null;
  if (/^e:/.test(q.id)) {
    ok(elleIt, w + ": elle soru sorular.json'da " + q.id);
    eq([q.tur, q.metin, cevap], ["elle", elleIt.s, elleIt.d], w + ": elle sorunun doğru cevabı");
    q.secenekler.forEach((x, i) => { if (i !== q.dogru) ok(elleIt.y.includes(x), w + ": çeldirici elle yazılmış listeden"); });
    return;
  }
  if (kat === "matematik") {
    const m = /^(\d+) ([×÷]) (\d+) = \?$/.exec(q.metin);
    ok(m, w + ": işlem biçimi " + q.metin);
    const a = +m[1], b = +m[3], sonuc = m[2] === "×" ? a * b : a / b;
    ok(Number.isInteger(sonuc) && String(sonuc) === cevap, w + ": işlemin sonucu doğru " + q.metin + " " + cevap);
    if (sev === "cocuk") ok(m[2] === "×" ? a <= 10 && b <= 10 : b <= 10 && a / b <= 10 && a <= 100, w + ": çocukta çarpım tablosu içinde");
    else if (sev === "yetiskin") ok(m[2] === "×" ? a >= 11 : a >= 100 && a < 1000, w + ": yetişkinde iki basamaklı çarpma / üç basamaklı bölme");
    else ok(m[2] === "×" ? (a >= 101 || (a >= 21 && b >= 21)) : a >= 1000, w + ": zorda üç basamaklı × bir basamaklı, iki basamaklı × iki basamaklı, dört basamaklı bölme");
  } else if (kat === "kelime") {
    const kw = kelimeById[q.id.slice(2)];
    ok(kw, w + ": kelime bankada " + q.id);
    eq(kw.cefr, sev === "cocuk" ? "A1" : "B1", w + ": CEFR seviyesi");
    if (q.tur === "anlam") eq([q.metin, cevap], [kw.en, kw.tr], w + ": İngilizce → Türkçe");
    else if (q.tur === "resim") { eq(cevap, kw.en, w + ": resim → İngilizce"); eq(q.gorsel, kelimeGorsel[kw.id], w + ": onaylı görsel"); }
    else { eq(q.tur, "ceviri", w + ": yetişkin Türkçe → İngilizce"); eq([q.metin, cevap], [kw.tr, kw.en], w + ": çeviri"); }
  } else if (kat === "dunya") {
    const id = q.id.replace(/^db?:/, ""), u = ulkeById[id];
    ok(u && u.kademe >= 1, w + ": ülke listede ve sorulabilir " + q.id);
    eq(!!L.COCUK_ULKE[id], sev === "cocuk", w + ": çocukta yalnız çocuk listesi, yetişkinde geri kalanlar");
    if (q.tur !== "baskent") eq(cevap, u.tr, w + ": doğru ülke");
    if (sev === "cocuk") {
      const ids = q.secenekler.map((ad) => ulkeler.ulkeler.find((x) => x.tr === ad).id);
      ok(ids.every((x) => L.COCUK_ULKE[x]), w + ": çeldiriciler de çocuk listesinden");
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) ok(!L.bayrakBenzer({ id: ids[i] }, { id: ids[j] }), w + ": şık bayrakları birbirine benzemez " + ids[i] + "/" + ids[j]);
      if (q.tur === "bayrakSec") { ok(q.id.startsWith("db:") && !q.gorsel, w + ": ad → bayrak"); eq(q.secenekGorsel, ids.map((x) => "dunya/bayrak/" + x + ".svg"), w + ": şıklar bayraklar"); eq(q.metin, u.tr, w + ": soruda ülke adı"); }
      else { eq(q.gorsel, "dunya/bayrak/" + id + ".svg", w + ": bayrak → ad"); ok(!q.secenekGorsel, w + ": yazılı şıklar"); }
    } else {
      eq(q.gorsel, "dunya/bayrak/" + u.id + ".svg", w + ": ülkenin bayrağı");
      if (q.tur === "baskent") { ok(u.baskentSoru !== false, w + ": başkenti kesin ülke"); eq([q.metin, cevap], [u.tr, u.baskent], w + ": başkent"); eq(q.secenekler[q.dogru], u.baskent, w); }
      else { eq(q.tur, "resim", w + ": bayrak sorusu"); }
    }
  } else if (q.tur === "bosluk") {
    ok(sev !== "cocuk", w + ": sayı tahmini yalnız Orta ve Zor'da");
    ok(kaynakMi(q.aciklama), w + ": cümle depodaki doğrulanmış içerikten: " + q.aciklama);
    eq(q.metin.split("____").length, 2, w + ": tek boşluk");
    eq(q.metin.replace("____", cevap), q.aciklama, w + ": doğru cevap cümlenin kendisi");
    q.secenekler.forEach((s, i) => { if (i !== q.dogru) ok(q.metin.replace("____", s) !== q.aciklama, w + ": çeldirici yanlış"); });
  } else if (kat === "uzay") {
    eq(q.tur, "resim", w + ": uzay resim sorusu");
    const d = Y.DURAKLAR.find((x) => x.ad === cevap);
    ok(d && q.gorsel === "img/yolculuk/" + d.id + ".webp", w + ": resim ve ad aynı durak");
    ok((sev === "cocuk" ? L.UZAY_COCUK : L.UZAY_YETISKIN).includes(d.id), w + ": seviyeye uygun gök cismi");
  } else if (kat === "hayvan") {
    ok(sev === "cocuk" && q.tur === "resim", w + ": resimli hayvan sorusu yalnız Kolay'da");
    const x = L.HAYVAN_RESIM.find((a) => "h:" + a.id === q.id);
    ok(x && cevap === x.ad && q.gorsel === kelimeGorsel[x.id], w + ": resim ve ad aynı hayvan");
    const gr = q.secenekler.map((ad) => { const a = L.HAYVAN_RESIM.find((b) => b.ad === ad); return a.g || a.id; });
    ok(new Set(gr).size === gr.length, w + ": benzer çizimli hayvanlar aynı soruda yok " + q.secenekler);
  } else if (kat === "duygu") {
    eq(q.tur, "resim", w + ": duygu resmi");
    const d = duygular.duygular.find((x) => "y:" + x.id === q.id);
    ok(d && d.gorsel && cevap === d.tr && q.gorsel === "img/duygu/" + d.id + ".webp", w + ": resim ve ad aynı duygu");
    if (sev === "cocuk") ok(L.DUYGU_COCUK.includes(d.id) && q.secenekler.every((ad) => L.DUYGU_COCUK.includes(duyguByAd[ad].id)), w + ": çocukta tanıdık duygular");
    const gr = q.secenekler.map((ad) => duyguByAd[ad].grup);
    ok(new Set(gr).size === gr.length, w + ": şıklar farklı duygu gruplarından " + q.secenekler);
  } else if (kat === "sekil") {
    if (q.tur === "farkli") {
      const say = {}; q.secenekCizim.forEach((c) => { say[c.k] = (say[c.k] || 0) + 1; });
      eq(say[q.secenekCizim[q.dogru].k], 1, w + ": doğru şık tek farklı şekil");
      eq(Object.keys(say).length, 2, w + ": iki çeşit şekil");
      if (sev === "cocuk") { const ks = Object.keys(say).map((k) => L.SEKIL_KENAR[k]); ok(ks.includes(0) || Math.abs(ks[0] - ks[1]) >= 2, w + ": çocukta fark belirgin"); }
    } else if (q.tur === "oruntu") {
      const o = q.cizim.o, d = q.secenekCizim[q.dogru];
      ok(o[o.length - 1] === null && o.slice(0, -1).every((x) => x), w + ": son kutu soru işareti");
      ok(new Set(q.secenekCizim.map((c) => c.k + "-" + c.r)).size === q.secenekCizim.length, w + ": örüntü şıkları farklı");
      const s5 = o.slice(0, -1);
      // kural: periyot 2 ya da 3 olan tekrar (çocuk ve iki kural) ya da kenar sayısı birer artan (yetişkin)
      // kural: şekil ve renk ayrı ayrı 1, 2 ya da 3'lük periyotla tekrar eder, ya da (yetişkin) kenar sayısı birer artar
      const periyot = (f) => [1, 2, 3].find((p) => p < s5.length - 1 && s5.every((x, i) => i < p || f(x) === f(s5[i - p])));
      const pk = periyot((x) => x.k), pr = periyot((x) => x.r);
      const artan = s5.every((x, i) => i === 0 || L.SEKIL_KENAR[x.k] === L.SEKIL_KENAR[s5[i - 1].k] + 1);
      if (artan && sev !== "cocuk") eq([L.SEKIL_KENAR[d.k], d.r], [L.SEKIL_KENAR[s5[s5.length - 1].k] + 1, s5[0].r], w + ": artan örüntü");
      else { ok(pk && pr, w + ": tekrarlayan örüntü"); eq([d.k, d.r], [s5[s5.length - pk].k, s5[s5.length - pr].r], w + ": örüntünün devamı doğru"); }
      if (sev === "cocuk") ok(s5.every((x, i) => i < pk || (x.k === s5[i - pk].k && x.r === s5[i - pk].r)), w + ": çocukta tek kural (şekil ve renk birlikte)");
    } else if (/toplam/.test(q.baslik)) {
      eq(Number(cevap), q.cizim.o.reduce((a, x) => a + L.SEKIL_KENAR[x.k], 0), w + ": toplam kenar");
      ok(sev !== "cocuk", w + ": toplam yalnız Orta ve Zor'da");
    } else if (/kenar/.test(q.baslik)) {
      eq(Number(cevap), L.SEKIL_KENAR[q.cizim.k], w + ": kenar sayısı");
      ok(sev === "cocuk" ? L.SEKIL_KENAR[q.cizim.k] <= 6 : L.SEKIL_KENAR[q.cizim.k] >= 5, w + ": seviyeye uygun şekil");
    } else {
      eq(cevap, L.SEKIL_AD[q.cizim.k], w + ": şeklin adı");
      if (q.cizim.k === "kare") ok(!q.secenekler.includes("Dikdörtgen"), w + ": kare sorusunda dikdörtgen şık yok");
    }
  } else if (kat === "saat") {
    const c = q.cizim;
    if (sev === "cocuk") {
      ok([0, 15, 30, 45].includes(c.d), w + ": çocukta tam, buçuk, çeyrek");
      eq(cevap, L.saatSoz(c.s, c.d), w + ": saatin sözle söylenişi");
    } else {
      if (sev === "yetiskin") ok(c.d % 5 === 0, w + ": Orta'da 5 dakikalık");
      const m = /(\d+) dakika sonra/.exec(q.baslik), ek = m ? +m[1] : 0, top = (c.s % 12) * 60 + c.d + ek;
      eq(cevap, L.saatYaz(Math.floor(top / 60) % 12 || 12, top % 60), w + ": okunan saat");
    }
  } else if (kat === "muzik") {
    if (q.tur === "dinle") {
      const n = q.ses.notalar;
      eq(n.length, q.secenekler.length, w + ": her şık bir ses");
      ok(n.every((x) => Number.isInteger(x) && x >= 36 && x <= 96), w + ": nota aralığı");
      const hedef = /ince/.test(q.baslik) ? Math.max(...n) : Math.min(...n);
      eq(n[q.dogru], hedef, w + ": doğru ses");
      const ara = Math.min(...n.flatMap((a, i) => n.filter((b, j) => j !== i).map((b) => Math.abs(a - b))));
      ok(sev === "cocuk" ? ara >= 5 : ara >= 2, w + ": sesler ayırt edilebilir");
    } else {
      eq(q.tur, "nota", w + ": nota sırası");
      const parca = q.metin.split(" · "), bos = parca.indexOf("?");
      const tam = q.aciklama.split(" · ").map((x) => L.NOTA_AD.indexOf(x));
      ok(tam.every((x) => x >= 0) && parca.every((x, i) => x === "?" || L.NOTA_AD[tam[i]] === x), w + ": dizi tutarlı");
      eq(cevap, L.NOTA_AD[tam[bos]], w + ": eksik nota");
      const adim = (tam[1] - tam[0] + 7) % 7;
      ok(tam.every((x, i) => i === 0 || (x - tam[i - 1] + 7) % 7 === adim), w + ": düzenli adım");
      if (sev === "cocuk") eq(adim, 1, w + ": çocukta ileri, birer birer");
    }
  } else {
    ok(false, w + ": bilinmeyen soru " + q.id);
  }
}

for (const kat of TUM) {
  for (const sev of SEVLER) {
    for (let tohum = 1; tohum <= 40; tohum++) {
      const rnd = L.rastgele(tohum * 7919 + kat.length), kullanilan = {}, idler = [];
      for (let t = 0; t < 8; t++) {
        const q = L.soruUret(h, kat, sev, rnd, kullanilan);
        soruDenetle(q, kat, sev, kat + "/" + sev + "/" + tohum + "/" + t);
        idler.push(q.id);
      }
      ok(new Set(idler).size === idler.length, kat + "/" + sev + ": bir oyunda soru tekrar etmez " + idler);
    }
  }
}
// Her kategori ve seviyede en az 30 soru tekrarsız gelir (kullanılanlar sıfırlanmadan)
for (const kat of TUM) {
  for (const sev of SEVLER) {
    const rnd = L.rastgele(kat.length * 31 + SEVLER.indexOf(sev) + 1), kullanilan = {}, idler = new Set();
    for (let t = 0; t < 30; t++) {
      const q = L.soruUret(h, kat, sev, rnd, kullanilan);
      ok(q && !idler.has(q.id), kat + "/" + sev + ": 30 soruda tekrar yok (" + t + ")");
      idler.add(q.id);
    }
    eq(Object.keys(kullanilan).length, 30, kat + "/" + sev + ": havuz 30 soruda bitmedi");
  }
}
// Havuz bitince yalnız o kategori sıfırlanır
{
  const rnd = L.rastgele(8), kullanilan = { "k:cat": "kelime" };
  for (let t = 0; t < 80; t++) L.soruUret(h, "dunya", "cocuk", rnd, kullanilan);
  ok(kullanilan["k:cat"] === "kelime", "başka kategorinin kullanılanları korunur");
}
// Çizimler: geçersiz veri çizilmez, değerler beyaz listeden
eq(C.svg({ t: "saat", s: 13, d: 0 }), "", "geçersiz saat çizilmez");
eq(C.svg({ t: "sekil", k: "<script>", r: "kirmizi" }), "", "bilinmeyen şekil çizilmez");
eq(C.svg({ t: "sekil", k: "kare", r: "red;" }), "", "bilinmeyen renk çizilmez");
eq(C.svg({ t: "dizi", o: [null, null, null, null, null, null, null] }), "", "en çok 6 kutu");
eq(C.svg({ t: "x" }) + C.svg(null), "", "bilinmeyen çizim");
for (const k of Object.keys(C.SEKILLER)) ok(/^<svg[^]*<\/svg>$/.test(C.svg({ t: "sekil", k, r: "mavi" })) && !/NaN|undefined/.test(C.svg({ t: "sekil", k, r: "mavi" })), "şekil çizilir: " + k);
ok(/<line[^>]*stroke="#E8590C"/.test(C.svg({ t: "saat", s: 3, d: 30 })), "saat: akrep ve yelkovan");
for (const k of Object.keys(L.SEKIL_KENAR)) eq(L.SEKIL_KENAR[k], C.SEKILLER[k].kenar, "logic ve çizim kenar sayıları aynı: " + k);
eq([L.saatSoz(3, 0), L.saatSoz(3, 30), L.saatSoz(3, 15), L.saatSoz(3, 45), L.saatSoz(12, 45), L.saatSoz(6, 15), L.saatSoz(11, 45)],
  ["Saat üç", "Saat üç buçuk", "Üçü çeyrek geçiyor", "Dörde çeyrek var", "Bire çeyrek var", "Altıyı çeyrek geçiyor", "On ikiye çeyrek var"], "saatin sözle söylenişi");

// Havuz bitince oyun durmaz (çocuk uzay havuzu 10 resim)
{
  const rnd = L.rastgele(3), kullanilan = {};
  for (let t = 0; t < 25; t++) ok(L.soruUret(h, "uzay", "cocuk", rnd, kullanilan), "havuz bitince yeniden başlar " + t);
}
// Her bilgi cümlesi her iki seviyede soruya dönüşür
for (const x of h.bilgi.concat(h.uzayBilgi)) {
  for (const sev of ["cocuk", "yetiskin"]) {
    const b = L.sayiBosluk(x.text);
    const c = L.sayiCeldirici(b, sev, L.rastgele(x.text.length), L.SEVIYELER[sev].secenek - 1);
    ok(c.length === L.SEVIYELER[sev].secenek - 1, "çeldirici yetti: " + sev + " " + x.text);
    ok(!c.includes(b.sayi), "çeldirici doğru cevaba eşit değil: " + x.text);
  }
}

// --- sayı boşluğu kuralları
eq(L.sayiBosluk("Türkiye Cumhuriyeti 29 Ekim 1923'te ilan edildi.").sayi, "1923", "ay adından önceki gün atlanır");
eq(L.sayiBosluk("Voyager 1 uzay aracı 5 Eylül 1977'de fırlatıldı.").sayi, "1977", "araç numarası atlanır");
eq(L.sayiBosluk("Atatürk, 23 Nisan'ı dünyanın bütün çocuklarına bayram olarak armağan etti."), null, "yalnız gün varsa soru olmaz");
eq(L.sayiBosluk("Çarpmada sıra önemli değildir: 3 × 4 de 4 × 3 de 12 eder."), null, "işlem cümlesi atlanır");
eq(L.sayiBosluk("Asal sayılar yalnız 1'e ve kendisine bölünür: 2, 3, 5, 7, 11…"), null, "liste cümlesi atlanır");
eq(L.sayiBosluk("Bir yılda 52 hafta ve 1 gün vardır; artık yıllarda 52 hafta ve 2 gün.").sayi, "1", "iki kez geçen sayı boşluk olmaz");
eq(L.sayiBosluk("Yüzeyi −235 °C kadar soğuktur.").deger, -235, "eksi sayı");
const ay = L.sayiBosluk("Ay, Dünya'dan ortalama 384.400 km uzaktadır.");
ok(ay.bicim.nokta && L.sayiCeldirici(ay, "yetiskin", L.rastgele(1), 3).every((s) => /^\d{1,3}(\.\d{3})+$/.test(s)), "binlik noktalı biçim korunur");
const pi = L.sayiBosluk("Pi sayısı yaklaşık 3,14'tür; basamakları hiç bitmez ve hiç tekrar etmez.");
ok(L.sayiCeldirici(pi, "yetiskin", L.rastgele(2), 3).every((s) => /^\d+(,\d+)?$/.test(s)), "ondalık virgülle");
const yuz = L.sayiBosluk("Dünya yüzeyinin yaklaşık yüzde 70'i sularla kaplıdır.");
ok(yuz.bicim.yuzde && L.sayiCeldirici(yuz, "cocuk", L.rastgele(3), 2).every((s) => +s > 0 && +s < 100), "yüzde 0-100 arası");
const yil = L.sayiBosluk("Türkiye'nin ilk astronotu Alper Gezeravcı, 2024'te Uluslararası Uzay İstasyonu'na gitti.");
for (let t = 1; t < 30; t++) ok(L.sayiCeldirici(yil, "yetiskin", L.rastgele(t), 3).every((s) => +s <= 2026), "gelecek yıl çeldirici olmaz");

// --- karışık oyun kategorisi
eq([0, 1, 2, 3, 4, 5].map((t) => L.turKategorisi("karisik", t, L.KATEGORILER)), TUM.slice(0, 6), "karışık: turda bir konu, sırayla");
{
  const acik = L.kategoriler(h), sira = L.karisikSira(L.rastgele(4), acik);
  eq(sira.slice().sort(), TUM.slice().sort(), "karışık sıra: her konu bir kez");
  eq(TUM.map((x, t) => L.turKategorisi("karisik", t, acik, sira)), sira, "karışık sıra turlara dağılır");
  const ilkBes = new Set();
  for (let t = 1; t <= 40; t++) ilkBes.add(L.karisikSira(L.rastgele(t), acik).slice(0, 5).join());
  ok(ilkBes.size > 30, "karışıkta 5 soruluk oyun hep aynı konularla başlamaz");
  eq(L.turKategorisi("uzay", 2, acik, sira), "uzay", "tek konuda sıra yok sayılır");
}
eq(L.turKategorisi("karisik", 1, [{ id: "matematik" }, { id: "uzay" }]), "uzay", "karışık yalnız açık kategorilerden");
eq(L.turKategorisi("uzay", 3), "uzay", "tek konu");

// --- çoklu konu seçimi (en çok 3) ve karışık
eq(L.EN_COK_KONU, 3, "en çok 3 konu");
{
  let r = L.konuSec([], "fen"); eq(r, { secili: ["fen"], uyari: null }, "bir konu seçilince karışık kalkar");
  r = L.konuSec(r.secili, "matematik"); r = L.konuSec(r.secili, "hayat");
  eq(r.secili, ["matematik", "fen", "hayat"], "3 konu, KATEGORILER sırasıyla");
  const dort = L.konuSec(r.secili, "uzay");
  eq(dort, { secili: ["matematik", "fen", "hayat"], uyari: "en-cok" }, "4. konu eklenmez, uyarı");
  eq(L.konuSec(r.secili, "karisik"), { secili: [], uyari: null }, "karışık seçilince öteki seçimler kalkar");
  eq(L.konuSec(r.secili, "fen").secili, ["matematik", "hayat"], "seçili konuya dokununca çıkar");
  eq(L.konuSec(["fen"], "fen").secili, [], "son konu çıkınca karışığa döner");
  eq(L.konuSec(["fen"], "yok").secili, ["fen"], "bilinmeyen konu yok sayılır");
  eq([L.konuAnahtari([]), L.konuAnahtari(["uzay"]), L.konuAnahtari(["uzay", "matematik"]), L.konuAnahtari(["uzay", "uzay"])], ["karisik", "uzay", "matematik+uzay", "uzay"], "kayıt yazısı");
  eq([L.konuListesi("karisik"), L.konuListesi("hayat+fen"), L.konuListesi("a+b"), L.konuListesi("matematik+uzay+fen+hayat")], [[], ["fen", "hayat"], [], []], "kayıt yazısından konular (geçersiz/4 konu → karışık)");
  eq([L.konuAdi("karisik"), L.konuAdi("uzay"), L.konuAdi("fen+matematik")], ["Karışık", "Uzay", "Matematik + Fen Bilimleri"], "konu adı");
  const acik = L.kategoriler(h);
  for (let tohum = 1; tohum <= 30; tohum++) {
    for (const kat of ["matematik+fen", "fen+hayat+uzay"]) {
      const rnd = L.rastgele(tohum), sira = L.karisikSira(rnd, acik, kat), sec = L.konuListesi(kat), kul = {};
      eq(sira.slice().sort(), sec.slice().sort(), kat + ": sıra yalnız seçilen konular");
      const gelen = [];
      for (let t = 0; t < 8; t++) {
        const k = L.turKategorisi(kat, t, acik, sira), q = L.soruUret(h, k, "yetiskin", rnd, kul);
        ok(sec.includes(q.kategori), kat + ": soru seçilen konudan " + q.kategori);
        gelen.push(q.kategori);
      }
      ok(gelen.every((k, i) => i === 0 || k !== gelen[i - 1]), kat + ": aynı konu art arda gelmez " + gelen);
      ok(sec.every((k) => gelen.includes(k)), kat + ": her seçilen konu gelir");
    }
  }
  eq(L.turKategorisi("matematik+uzay", 3), "uzay", "sırasız çoklu seçim de döner");
  eq(L.karisikSira(L.rastgele(1), acik, "karisik").length, acik.length, "karışık: bütün açık konular");
  eq(L.oyunKur({ oyuncular: [{ ad: "A" }, { ad: "B" }], kategori: "uzay+matematik" }).kategori, "matematik+uzay", "oyunda çoklu kategori düzgün yazılır");
  eq(L.oyunKur({ oyuncular: [{ ad: "A" }, { ad: "B" }], kategori: "a+b+c+d" }).kategori, "karisik", "geçersiz seçim karışık");
  const ot2 = L.oturum([{ ad: "Gülce" }, { ad: "Baba" }], [20, 10], "fen+hayat", "tablet", "2026-12-15", "10:00", "orta");
  eq([ot2.kategori, ot2.zorluk], ["fen+hayat", "orta"], "oturumda çoklu kategori ve zorluk");
  ok(!("zorluk" in L.oturum([{ ad: "Gülce" }, { ad: "Baba" }], [20, 10], "uzay", "tablet", "2026-12-15")), "zorluksuz eski biçim de yazılabilir");
  eq(L.kayitOku({ sessions: [ot2, { date: "2026-12-01", kategori: "uzay", mod: "tablet", oyuncular: ["Gülce", "Baba"], kazanan: "Gülce", puan: [10, 0] }] }).sessions.length, 2, "eski ve yeni oturumlar birlikte okunur");
}

// --- zorluk: Kolay / Orta / Zor, herkese aynı soru
eq(L.ZORLUKLAR.map((z) => [z.id, z.seviye]), [["kolay", "cocuk"], ["orta", "yetiskin"], ["zor", "zor"]], "zorluk eşlemesi");
eq([L.zorlukOf(), L.zorlukOf("x"), L.zorlukOf("zor"), L.VARSAYILAN_ZORLUK], ["orta", "orta", "zor", "orta"], "varsayılan Orta");
for (const sev of SEVLER) ok(L.SEVIYELER[sev].sureMs > 0, "süre seviyeye (zorluğa) bağlı, oyuncuya değil: " + sev);
{
  // Zor yalnız anlamlı konularda farklı; ötekilerde Orta havuzundan gelir ama seviye/süre Zor
  const q = L.soruUret(h, "hayvan", "zor", L.rastgele(5), {});
  eq([q.seviye, q.sureMs, q.secenekler.length], ["zor", L.SEVIYELER.zor.sureMs, 4], "zor istenen konuda Orta havuzu, Zor etiketi");
  for (const kat of ["fen", "hayat"]) ok(h.elle[kat].zor.length >= 40, kat + ": Zor listesi 40+");
  for (let t = 1; t <= 20; t++) {
    const m = L.soruUret(h, "matematik", "zor", L.rastgele(t), {});
    const x = /^(\d+) ([×÷]) (\d+)/.exec(m.metin);
    ok(x[2] === "×" ? +x[1] * +x[3] >= 303 : +x[1] >= 1000, "zor matematik büyük sayılar " + m.metin);
  }
  let birDakika = 0;
  for (let t = 1; t <= 40; t++) if (L.soruUret(h, "saat", "zor", L.rastgele(t), {}).cizim.d % 5) birDakika++;
  ok(birDakika > 10, "zor saat: 1 dakikalık okuma");
  // aynı tablet: tur başına bir soru, herkes aynı soruyu cevaplar
  const o = L.oyunKur({ oyuncular: [{ ad: "Gülce", seviye: "cocuk" }, { ad: "Baba", seviye: "yetiskin" }], kategori: "hayvan", turSayisi: 3 });
  const rnd = L.rastgele(11), kul = {};
  while (!o.bitti) {
    const q2 = L.soruUret(h, o.kategori, o.seviye, rnd, kul);
    eq(q2.seviye, "yetiskin", "aile oyununda soru oyunun zorluğunda (Orta)");
    L.oyunCevap(o, q2, q2.dogru); L.oyunCevap(o, q2, (q2.dogru + 1) % 4);
  }
  eq([o.puan, o.dogru], [[30, 0], [3, 0]], "aynı soruya iki cevap: yalnız doğruya puan");
}

// --- puanlama ve aynı tablet oyunu
ok(L.puanla({ dogru: 2 }, 2) === 10 && L.puanla({ dogru: 2 }, 1) === 0 && L.puanla({ dogru: 2 }, -1) === 0, "doğruya 10, yanlış/süre bitti 0");
eq(L.oyunKur({ oyuncular: [{ ad: "Gülce" }] }), null, "aile oyunu tek oyuncuyla kurulmaz");
const oyun = L.oyunKur({ oyuncular: [{ ad: "Gülce", seviye: "cocuk" }, { ad: "Baba", seviye: "yetiskin" }, { ad: "Anne", seviye: "yetiskin" }, { ad: "Dede" }, { ad: "Fazla" }], turSayisi: 3, kategori: "uzay" });
eq(oyun.oyuncular.length, 4, "en çok 4 oyuncu");
eq(oyun.oyuncular.map((o) => o.seviye), ["yetiskin", "yetiskin", "yetiskin", "yetiskin"], "herkes aynı seviyede: varsayılan Orta (eski yetişkin düzeyi)");
eq([oyun.zorluk, oyun.seviye], ["orta", "yetiskin"], "varsayılan zorluk Orta");
eq(L.oyunKur({ oyuncular: [{ ad: "A" }, { ad: "B" }], turSayisi: 99 }).turSayisi, 5, "geçersiz tur sayısı 5");
const q = { dogru: 0 };
const sira = [];
while (!oyun.bitti) { sira.push(oyun.sira); L.oyunCevap(oyun, q, oyun.sira === 0 || oyun.sira === 1 ? 0 : 1); }
eq(sira, [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], "sırayla, oyuncu başına 3 tur");
eq(oyun.puan, [30, 30, 0, 0], "puanlar");
eq(oyun.dogru, [3, 3, 0, 0], "doğru sayıları");
eq(L.oyunCevap(oyun, q, 0), 0, "bitmiş oyunda puan yok");
eq(L.kazananlar(oyun.puan), [0, 1], "berabere");
eq(L.siralama([10, 30, 30, 0]).map((x) => [x.i, x.yer]), [[1, 1], [2, 1], [0, 3], [3, 4]], "sıralama, eşit puan aynı yer");

// --- tek kişilik oyun
{
  ok(L.oyunKur({ oyuncular: [{ ad: "Gülce" }], tek: true }).zorluk === "orta", "tek kişide de varsayılan Orta");
  const t = L.oyunKur({ oyuncular: [{ ad: "Gülce", seviye: "yetiskin" }, { ad: "Baba" }], tek: true, kategori: "saat", turSayisi: 3, zorluk: "kolay" });
  ok(t && t.tek && t.oyuncular.length === 1 && t.oyuncular[0].seviye === "cocuk" && t.seviye === "cocuk", "tek kişilik oyun: tek oyuncu, Kolay = çocuk seviyesi");
  eq(t.sureli, false, "tek kişide süre varsayılan kapalı");
  ok(L.oyunKur({ oyuncular: [{ ad: "Gülce" }], tek: true, sureli: true }).sureli, "süreli anahtarı");
  eq(L.oyunKur({ oyuncular: [], tek: true }), null, "oyuncusuz tek oyun yok");
  const rnd = L.rastgele(2), kul = {}, sorulanlar = [];
  while (!t.bitti) {
    const q = L.soruUret(h, t.kategori, t.oyuncular[0].seviye, rnd, kul); sorulanlar.push(q);
    L.oyunCevap(t, q, t.tur === 1 ? (q.dogru + 1) % q.secenekler.length : q.dogru);
  }
  eq([t.puan[0], t.dogru[0], t.tur], [20, 2, 3], "tek kişi: sıra hep aynı oyuncuda, 3 tur");
  eq(t.yanlislar.length, 1, "yanlış soru tekrar için tutulur");
  eq(t.yanlislar[0].dogru, sorulanlar[1].secenekler[sorulanlar[1].dogru], "yanlışın doğru cevabı");
  ok(t.yanlislar[0].aciklama && t.yanlislar[0].baslik, "yanlışın açıklaması");
  const g = L.oyunKur({ oyuncular: [{ ad: "Gülce" }], tek: true, turSayisi: 3 });
  L.oyunCevap(g, { dogru: 0, secenekler: ["a", "b"], baslik: "x", aciklama: "y", secenekGorsel: ["a", "b"] }, -1);
  ok(g.yanlislar[0].sureBitti && g.yanlislar[0].dogru === "", "resimli şıkta doğru cevap yazısı yerine açıklama");
  // rekor
  let r1 = L.tekKaydet(null, t, "2026-12-13", "10:00");
  ok(r1.yeniRekor && !r1.onceki && r1.rekor.dogru === 2, "ilk oyun rekor");
  eq(r1.kayit.sessions[0], { date: "2026-12-13", time: "10:00", oyuncular: ["Gülce"], kazanan: "", kategori: "saat", mod: "tek", puan: [20], dogru: 2, toplam: 3, sureli: false, zorluk: "kolay" }, "tek oturum kaydı (zorlukla)");
  const az = Object.assign({}, t, { dogru: [1], puan: [10] });
  let r2 = L.tekKaydet(r1.kayit, az, "2026-12-14", "10:00");
  ok(!r2.yeniRekor && r2.rekor.dogru === 2 && r2.kayit.sessions.length === 2, "daha az doğru rekor değil");
  const cok = Object.assign({}, t, { dogru: [3], puan: [30] });
  let r3 = L.tekKaydet(r2.kayit, cok, "2026-12-15", "10:00");
  ok(r3.yeniRekor && r3.onceki.dogru === 2 && r3.kayit.rekorlar["saat/3"].dogru === 3, "yeni rekor, önceki hatırlanır (Kolay: eski anahtar biçimi)");
  // zorluk ve konu kombinasyonu başına rekor; eski kayıt (zorluksuz, "saat/3") Kolay rekoru sayılır
  const orta = Object.assign({}, t, { zorluk: "orta", dogru: [1], puan: [10] });
  const r4 = L.tekKaydet(r3.kayit, orta, "2026-12-16");
  ok(r4.yeniRekor && !r4.onceki && r4.kayit.rekorlar["saat/3/orta"].dogru === 1 && r4.kayit.rekorlar["saat/3"].dogru === 3, "Orta rekoru ayrı, Kolay rekoru korunur");
  const coklu = Object.assign({}, t, { kategori: "uzay+matematik", zorluk: "zor", dogru: [2], puan: [20] });
  const r5 = L.tekKaydet(r4.kayit, coklu, "2026-12-16");
  ok(r5.yeniRekor && r5.kayit.rekorlar["matematik+uzay/3/zor"], "çoklu konu rekoru KATEGORILER sırasıyla, zorlukla");
  eq(r5.kayit.sessions[r5.kayit.sessions.length - 1].kategori, "uzay+matematik", "oturuma oyunun kategorisi yazılır");
  eq(L.rekorAnahtari("uzay+matematik", 5, "orta"), L.rekorAnahtari("matematik+uzay", 5, "orta"), "rekor anahtarı seçim sırasından bağımsız");
  eq([L.rekorAnahtari("saat", 3), L.rekorAnahtari("saat", 3, "kolay"), L.rekorAnahtari("karisik", 8, "zor")], ["saat/3", "saat/3", "karisik/8/zor"], "rekor anahtarları");
  const eskiYeni = L.kayitOku(JSON.parse(JSON.stringify(r5.kayit)));
  eq(Object.keys(eskiYeni.rekorlar).sort(), ["matematik+uzay/3/zor", "saat/3", "saat/3/orta"].sort(), "eski ve yeni rekor anahtarları birlikte okunur");
  const bes = Object.assign({}, t, { turSayisi: 5, dogru: [1], puan: [10] });
  ok(L.tekKaydet(r3.kayit, bes, "2026-12-15").yeniRekor, "rekor kategori ve soru sayısına göre ayrı");
  const sifir = Object.assign({}, t, { kategori: "uzay", dogru: [0], puan: [0] });
  ok(!L.tekKaydet(null, sifir, "2026-12-15").yeniRekor, "hiç doğru yoksa rekor yok");
  // kayıt okuma rekorları korur, bozukları atar
  const ko = L.kayitOku({ sessions: [], rekorlar: { "saat/3": { dogru: 3, toplam: 3, date: "x" }, "bozuk": { dogru: 1, toplam: 3 }, "uzay/5": { dogru: 9, toplam: 5 }, "kelime/5": "x",
    "a+b+c+d/5": { dogru: 1, toplam: 5 }, "saat/5/cokzor": { dogru: 1, toplam: 5 }, "fen+hayat/5/orta": { dogru: 2, toplam: 5 } } });
  eq(Object.keys(ko.rekorlar), ["saat/3", "fen+hayat/5/orta"], "rekorlar okunur, bozukları atılır");
  eq(L.kayitEkle(r3.kayit, null, [{ ad: "Gülce", seviye: "cocuk" }, { ad: "Baba", seviye: "yetiskin" }]).rekorlar["saat/3"].dogru, 3, "aile oyunu kaydı rekorları silmez");
  // özet: tek oyunlar ayrı
  const karma = { sessions: r3.kayit.sessions.concat([L.oturum([{ ad: "Gülce" }, { ad: "Baba" }], [20, 10], "kelime", "tablet", "2026-12-15")]), rekorlar: r3.kayit.rekorlar };
  const oz2 = L.ozet(karma, "Gülce");
  eq([oz2.oyun, oz2.cocukKazandi, oz2.tek.oyun, oz2.tek.dogru, oz2.tek.toplam, oz2.tek.rekorSayisi], [1, 1, 3, 6, 9, 1], "veli özeti: aile ve tek ayrı");
  // yakıt: tek kişilik oyun günü de yakıt verir
  const yk = Y.gunlukYakit(["gulce.yarisma"], { "gulce.yarisma": r1.kayit });
  ok(yk["2026-12-13"] && yk["2026-12-13"][0] === "gulce.yarisma", "tek kişilik oyun günü yolculuğa yakıt verir");
}

// --- kayıt
eq(L.adTemizle("  baba@ornek.com 123 "), "Babaornekcom", "ad: yalnız harf");
eq(L.adTemizle("Ayşe Yılmazoğlu Uzun"), "Ayşe Yılmazo", "ad en çok 12 karakter");
const ot = L.oturum(oyun.oyuncular, oyun.puan, "uzay", "tablet", "2026-12-12", "19:05");
eq(ot, { date: "2026-12-12", time: "19:05", oyuncular: ["Gülce", "Baba", "Anne", "Dede"], kazanan: "berabere", kategori: "uzay", mod: "tablet", puan: [30, 30, 0, 0] }, "oturum kaydı");
eq(L.oturum([{ ad: "Gülce" }, { ad: "Baba" }], [20, 10], "kelime", "iki-cihaz", "2026-12-12").kazanan, "Gülce", "kazanan adı");
let kayit = null;
for (let i = 0; i < 105; i++) kayit = L.kayitEkle(kayit, Object.assign({}, ot, { time: String(i) }), i === 0 ? oyun.oyuncular : null);
eq(kayit.sessions.length, 100, "son 100 oyun");
eq(kayit.sessions[99].time, "104", "en yenisi sonda");
eq(kayit.oyuncular.map((o) => o.ad), ["Gülce", "Baba", "Anne", "Dede"], "oyuncu listesi hatırlanır");
eq(L.kayitOku("bozuk"), { sessions: [], oyuncular: [], rekorlar: {} }, "bozuk kayıt");
const oz = L.ozet({ sessions: [ot, Object.assign({}, ot, { kazanan: "Gülce" }), Object.assign({}, ot, { kazanan: "Baba" })] }, "Gülce");
eq([oz.oyun, oz.cocukKazandi, oz.berabere, oz.son[0].kazanan], [3, 1, 1, "Baba"], "veli özeti");
ok(Y.gunlukYakit(["gulce.yarisma"], { "gulce.yarisma": { sessions: [ot] } })["2026-12-12"][0] === "gulce.yarisma", "oyun günü yolculuğa yakıt verir");

// --- iki cihaz: durum makinesi (saf)
{
  const oda = L.odaKur("4821", { tablet: { ad: "Gülce" }, veli: {}, turSayisi: 3, kategori: "karisik" }, 1000);
  eq([oda.durum, oda.oyuncular[0].yer, oda.oyuncular[1].ad, oda.oyuncular[1].seviye], ["bekliyor", "tablet", "Baba", "yetiskin"], "oda kuruldu");
  eq(L.odaKur("12a4", {}, 0), null, "kod 4 rakam");
  ok(!L.turBaslat(oda, { tablet: {}, veli: {} }, 1000), "veli katılmadan tur başlamaz");
  ok(L.katilimUygula(oda, { ad: "Anne", cevaplar: {} }, 1100) && oda.veliKatildi && oda.oyuncular[1].ad === "Anne", "veli katıldı, adı işlendi");
  ok(!L.katilimUygula(oda, { ad: "Başka" }, 1200), "ikinci katılım değiştirmez");
  const qt = { secenekler: ["a", "b", "c"], dogru: 1, sureMs: 30000 }, qv = { secenekler: ["a", "b", "c", "d"], dogru: 3, sureMs: 20000 };
  ok(L.turBaslat(oda, { tablet: qt, veli: qv }, 2000) && oda.tur === 0 && oda.faz === "soru", "tur 0 başladı");
  ok(!L.turBaslat(oda, { tablet: qt, veli: qv }, 2001), "soru açıkken yeni tur yok");
  ok(!L.cevapKaydet(oda, "veli", 9, 2100), "geçersiz şık");
  ok(!L.cevapKaydet(oda, "baska", 1, 2100), "bilinmeyen yer");
  ok(L.cevapKaydet(oda, "tablet", 1, 3000), "tablet cevapladı");
  ok(!L.cevapKaydet(oda, "tablet", 0, 3100), "ikinci cevap sayılmaz");
  ok(!L.turTamamMi(oda, 5000), "veli daha cevaplamadı");
  ok(!L.katilimUygula(oda, { cevaplar: { 0: 3 } }, 2000 + 20000 + L.VELI_PAYI + 1) || !oda.cevaplar.veli, "süre + pay dolunca veli cevabı reddedilir");
  ok(L.turTamamMi(oda, 2000 + 20000 + L.VELI_PAYI + 1), "süre dolunca tur tamam");
  eq(L.turKapat(oda, 26000), [true, false], "tur sonucu: tablet doğru, veli süre bitti");
  eq([oda.puan, oda.faz, L.veliGorunumu(oda).sonuc.sonuc], [[10, 0], "sonuc", [true, false]], "puan ve sonuç fazı");
  ok(L.turBaslat(oda, { tablet: qt, veli: qv }, 30000) && oda.tur === 1, "tur 1");
  ok(L.katilimUygula(oda, { cevaplar: { 0: 3, 1: 3 } }, 31000), "veli tur 1 cevabı (eski tur cevabı karışmaz)");
  eq(oda.cevaplar.veli, { secim: 3 }, "veli cevabı kayıtlı");
  ok(L.cevapKaydet(oda, "tablet", 0, 32000) && L.turTamamMi(oda, 32000), "ikisi de cevaplayınca süre beklemeden tamam");
  eq(L.turKapat(oda, 32000), [false, true], "tur 1 sonucu");
  ok(!L.sonTurMu(oda) && L.turBaslat(oda, { tablet: qt, veli: qv }, 33000) && L.sonTurMu(oda), "son tur");
  L.turKapat(oda, 99999);
  ok(!L.turBaslat(oda, { tablet: qt, veli: qv }, 100000), "tur sayısı dolunca yeni tur yok");
  ok(L.bitir(oda, 100000) && oda.durum === "bitti" && !L.bitir(oda, 100001), "oyun bitti");
  ok(!L.eskiMi(oda, 100000 + 60000) && L.eskiMi(oda, 100000 + 11 * 60000), "biten oda 10 dakika sonra eski");
  ok(L.eskiMi({ olusturma: 0, durum: "oyun" }, L.ODA_OMRU + 1) && !L.eskiMi({ olusturma: 0, durum: "oyun" }, L.ODA_OMRU - 1), "2 saat kuralı");
  eq(L.acikOdalar([oda, { kod: "1111", durum: "bekliyor", olusturma: 99000 }, { kod: "2222", durum: "bekliyor", olusturma: -9e9 }, null], 100000).map((o) => o.kod), ["1111"], "açık odalar: biten ve eski yok");
  ok(L.odaKodu(L.rastgele(1), []).match(/^\d{4}$/), "oda kodu 4 hane");
}

// --- iki cihaz: tablet + veli, sahte Firestore kanalıyla uçtan uca
async function ikiCihaz() {
  const kanal = K.sahte(); let saat = 1_000_000;
  const now = () => saat;
  // eski ve biten odalar açılışta temizlenir
  await kanal.yaz("oda/1111", { kod: "1111", durum: "oyun", olusturma: saat - L.ODA_OMRU - 1 });
  await kanal.yaz("oda/1111/katilim/veli", { ad: "Baba" });
  await kanal.yaz("oda/2222", { kod: "2222", durum: "bitti", olusturma: saat - 60 * 60000, bitis: saat - 30 * 60000 });
  const ev = new K.EvSahibi(kanal, now), m = new K.Misafir(kanal, now);
  const oda = await ev.ac({ tablet: { ad: "Gülce", seviye: "cocuk" }, veli: { ad: "Baba", seviye: "yetiskin" }, turSayisi: 3, kategori: "karisik", zorluk: "orta" }, L.rastgele(9));
  eq([oda.zorluk, oda.oyuncular.map((o) => o.seviye)], ["orta", ["yetiskin", "yetiskin"]], "odada oyunun zorluğu, ikisine aynı seviye");
  eq(await kanal.oku("oda/1111"), null, "eski oda silindi");
  eq(await kanal.oku("oda/1111/katilim/veli"), null, "eski odanın katılımı silindi");
  eq(await kanal.oku("oda/2222"), null, "biten oda silindi");
  ok(/^\d{4}$/.test(oda.kod) && (await kanal.oku("oda/" + oda.kod)).durum === "bekliyor", "oda belgesi yazıldı");
  const bul = await m.odalar();
  eq(bul.map((o) => o.kod), [oda.kod], "veli açık odayı buluyor");
  await assert.rejects(m.katil("9999", "Baba"), /ODA_YOK/); n++;
  saat += 1000;
  const g0 = await m.katil(oda.kod, "Baba");
  eq(g0.durum, "bekliyor", "veli katıldı, bekliyor");
  await ev.adim();
  ok(ev.oda.veliKatildi, "tablet katılımı gördü");
  ok((await kanal.oku("oda/" + oda.kod)).veliKatildi, "katılım oda belgesine işlendi");
  const rnd = L.rastgele(5), kul = {};
  const sorular = () => {
    const kat = L.turKategorisi(ev.oda.kategori, ev.oda.tur + 1, L.KATEGORILER);
    const q = L.soruUret(h, kat, L.zorlukSeviye(ev.oda.zorluk), rnd, kul);
    return { tablet: q, veli: q };
  };
  // Tur 0: ikisi de doğru
  saat += 1000; ok(await ev.turBaslat(sorular()), "tur 0 başladı");
  let g = await m.adim();
  eq([g.faz, g.tur, g.soru.seviye, g.soru.kategori], ["soru", 0, "yetiskin", "matematik"], "veli sorusunu görüyor (Orta)");
  eq(ev.oda.sorular.tablet, g.soru, "tablet ve veli aynı soruyu alır");
  saat += 4000; ok(await m.cevap(0, g.soru.dogru), "veli cevap yazdı");
  ok(!(await m.cevap(0, 0)), "veli aynı tura ikinci kez yazamaz");
  let r = await ev.adim();
  ok(r.degisti && !r.kapandi && ev.oda.cevaplar.veli, "tablet veli cevabını aldı, tur açık");
  saat += 2000; r = await ev.cevap(ev.oda.sorular.tablet.dogru);
  eq(r.kapandi, [true, true], "tablet de cevaplayınca tur kapandı");
  g = await m.adim();
  eq([g.faz, g.sonuc.sonuc, g.puan], ["sonuc", [true, true], [10, 10]], "veli sonucu görüyor");
  // Tur 1: veli geç kalır, tablet yanlış
  saat += 3000; await ev.turBaslat(sorular());
  g = await m.adim(); eq(g.tur, 1, "tur 1 veliye ulaştı");
  const yanlis = (ev.oda.sorular.tablet.dogru + 1) % ev.oda.sorular.tablet.secenekler.length;
  saat += 1000; r = await ev.cevap(yanlis);
  ok(r && !r.kapandi, "tablet cevapladı, veli bekleniyor");
  saat += L.SEVIYELER.yetiskin.sureMs + L.VELI_PAYI + 10; await m.cevap(1, g.soru.dogru);
  r = await ev.adim();
  eq(r.kapandi, [false, false], "veli süre + pay sonrası yazdı: sayılmadı, tur kapandı");
  eq(ev.oda.puan, [10, 10], "puan değişmedi");
  // Tur 2 (son): veli doğru, tablet süre bitti
  saat += 2000; await ev.turBaslat(sorular());
  g = await m.adim(); saat += 3000; await m.cevap(2, g.soru.dogru);
  await ev.adim(); ok(!ev.oda.faz || ev.oda.faz === "soru", "tablet hâlâ süre içinde");
  saat += 31000; r = await ev.adim();
  eq(r.kapandi, [false, true], "tablet süresi doldu, tur kapandı");
  ok(L.sonTurMu(ev.oda) && !(await ev.turBaslat(sorular())), "son turdan sonra yeni tur yok");
  await ev.bitir();
  g = await m.adim();
  eq([g.durum, g.puan], ["bitti", [10, 20]], "veli oyun sonunu görüyor");
  eq(L.oturum(ev.oda.oyuncular, ev.oda.puan, ev.oda.kategori, "iki-cihaz", "2026-12-12").kazanan, "Baba", "kazanan");
  await ev.sil();
  eq([await kanal.oku("oda/" + oda.kod), await kanal.oku("oda/" + oda.kod + "/katilim/veli")], [null, null], "oyun sonu: oda ve katılım silindi");
  eq(await m.adim(), null, "veli odanın kapandığını görüyor");
  eq((await kanal.liste()).length, 0, "geride oda kalmadı");
}
await ikiCihaz();

// --- yeni soru türleri oda kanalından aynen geçer (veli cihazı aynı nesneyi çizer)
async function kanaldanGecer() {
  for (const kat of TUM) {
    const kanal = K.sahte(); let saat = 5_000_000; const now = () => saat;
    const ev = new K.EvSahibi(kanal, now), m = new K.Misafir(kanal, now);
    const oda = await ev.ac({ tablet: { ad: "Gülce" }, veli: { ad: "Anne" }, turSayisi: 8, kategori: kat }, L.rastgele(3));
    await m.katil(oda.kod, "Anne"); await ev.adim();
    const rnd = L.rastgele(kat.length), kul = {};
    for (let t = 0; t < 4; t++) {
      const sorular2 = { tablet: L.soruUret(h, kat, "cocuk", rnd, kul), veli: L.soruUret(h, kat, "yetiskin", rnd, kul) };
      saat += 1000; ok(await ev.turBaslat(sorular2), kat + ": tur başladı");
      const g = await m.adim();
      eq(g.soru, sorular2.veli, kat + ": veli kendi sorusunu aynen alır (" + (g.soru.tur) + ")");
      if (g.soru.cizim) eq(C.svg(g.soru.cizim), C.svg(sorular2.veli.cizim), kat + ": velide aynı çizim");
      eq((await kanal.oku("oda/" + oda.kod)).sorular.tablet, sorular2.tablet, kat + ": tablet sorusu belgeye aynen yazıldı");
      saat += 1000; await m.cevap(t, g.soru.dogru); await ev.adim();
      const r = await ev.cevap(sorular2.tablet.dogru);
      eq(r.kapandi, [true, true], kat + ": iki doğru cevap");
    }
    ok(JSON.stringify(await kanal.oku("oda/" + oda.kod)).length < 60000, kat + ": oda belgesi küçük");
  }
}
await kanaldanGecer();

// --- shared/bulut.js: oda yolu istisnası (dar)
ok(B.odaYolu("oda/4821", "gulce", true) && B.odaYolu("oda/4821/katilim/veli", "gulce", true), "Gülce oda ve katılımı yazabilir (temizlik)");
ok(B.odaYolu("oda/4821/katilim/veli", "veli", true), "veli yalnız katılım belgesini yazar");
ok(!B.odaYolu("oda/4821", "veli", true), "veli oda belgesini yazamaz");
ok(B.odaYolu("oda/4821", "veli", false) && B.odaYolu("oda", "veli", false), "veli odaları okuyabilir");
ok(!B.odaYolu("oda", "gulce", true), "koleksiyona yazma yok");
for (const y of ["kayit/gulce.stats", "oda/12345", "oda/abcd", "oda/4821/katilim/gulce", "oda/4821/../kayit", "../kayit/x", "oda/4821/katilim/veli/x", ""])
  ok(!B.odaYolu(y, "veli", true) && !B.odaYolu(y, "gulce", false), "yasak yol: " + y);
const alan = B.odaAlanlari({ a: 1 }, 1_700_000_000_000);
eq(Object.keys(alan).sort(), ["guncel", "json", "silinme"], "oda belgesi alanları (kuralla aynı)");
ok(alan.silinme.timestampValue === new Date(1_700_000_000_000 + 2 * 3600e3).toISOString(), "silinme 2 saat sonra (TTL)");
eq(B.odaOku({ fields: alan }), { a: 1 }, "oda belgesi okunur");
ok(!B.syncable("gulce.yarisma.veli") && B.syncable("gulce.yarisma"), "kayıt Gülce'de eşitlenir, veli ekiyle eşitlenmez");

// --- firestore.rules
const rules = read("firestore.rules");
ok(/match \/hub\/gulce\/oda\/\{oda\}\/katilim\/veli \{/.test(rules), "kural: veli katılım belgesi");
ok(/allow create, update: if request\.auth != null\s+&& request\.auth\.token\.email == "gulce\.veli@example\.com"/.test(rules), "kural: yalnız veli hesabı, yalnız create/update");
ok(rules.includes("oda.matches('^[0-9]{4}$')") && rules.includes("exists(/databases/$(database)/documents/hub/gulce/oda/$(oda))"), "kural: 4 haneli kod, oda var");
ok(rules.includes("keys().hasOnly(['json', 'guncel', 'silinme'])") && rules.includes("json.size() < 4000"), "kural: alan ve boyut sınırı");
const ayar = read("shared/bulut-ayar.js");
for (const e of rules.match(/"[^"]+@[^"]+"/g)) ok(ayar.includes(e), "kuraldaki hesap bulut-ayar.js'te: " + e);

// --- modules.json, sw.js, sayfalar
const reg = json("modules.json");
const mod = reg.subjects.flatMap((s) => s.modules).find((m) => m.id === "yarisma");
ok(mod && mod.href === "yarisma/" && mod.progressKey === "gulce.yarisma" && mod.image === "img/moduller/yarisma.svg" && mod.daily === false, "modules.json kaydı");
eq(reg.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ana sayfada ilk beş bozulmadı");
ok(reg.homeOrder.includes("yarisma"), "homeOrder'da");
ok(read("img/moduller/yarisma.svg").startsWith("<svg") && /viewBox="0 0 512 512"/.test(read("img/moduller/yarisma.svg")), "kutucuk görseli 512 kare SVG");
const sw = read("sw.js");
const shell = JSON.parse(sw.match(/var SHELL = (\[[\s\S]*?\]);/)[1]);
for (const f of ["yarisma/", "yarisma/index.html", "yarisma/app.js", "yarisma/logic.js", "yarisma/kanal.js", "yarisma/style.css", "img/moduller/yarisma.svg",
  "content/bilgi.json", "yolculuk/content/duraklar.json", "yolculuk/logic.js", "kelime/content/kelimeler.json",
  "yarisma/cizim.js", "yarisma/content/sorular.json", "duygu/content/duygular.json", "dunya/content/ulkeler.json"]) ok(shell.includes(f), "sw.js SHELL: " + f);
for (const f of shell) ok(existsSync(join(root, f)), "SHELL dosyası var: " + f);
ok(sw.indexOf("*/") > sw.indexOf("Aile Yarışması") && sw.indexOf("*/") < sw.indexOf("var VERSION"), "sw.js başlık yorumu tek parça");
ok(!/mp3/i.test(sw), "sw.js'te mp3 yok");
const html = read("yarisma/index.html"), app = read("yarisma/app.js"), kanalJs = read("yarisma/kanal.js");
for (const s of ["../shared/bulut-ayar.js", "../shared/bulut.js", "../shared/gulce.js", "../yolculuk/logic.js", "logic.js", "cizim.js", "kanal.js", "app.js", "style.css"]) ok(html.includes('"' + s + '"'), "sayfa yükler: " + s);
for (const u of ["content/sorular.json", "../duygu/content/duygular.json"]) ok(app.includes('"' + u + '"'), "içerik yüklenir: " + u);
for (const id of ["giris", "tekSec", "aileSec", "sureliBtn", "tekOzet", "tekYanlis", "soruCizim"]) ok(html.includes('id="' + id + '"'), "sayfada: " + id);
ok(/class="cipler izgara"/.test(html), "kategori seçimi ızgara");
for (const id of ["konuSayac", "zorluklar", "turlar"]) ok(html.includes('id="' + id + '"'), "kurulumda: " + id);
ok(!/id="adil"/.test(html) && !/"seviye "/.test(app), "oyuncu başına seviye düğmesi ve 'çocuğa çocuk sorusu' açıklaması yok");
ok(/turSoru = L\.soruUret\(havuz, kat, oyun\.seviye/.test(app), "aynı tablet: turun sorusu bir kez üretilir");
ok(/if \(!son\) \{[^}]*cevapAlindi\(soru, secim/.test(app), "aynı tablette tur bitmeden doğru şık gösterilmez");
ok(/var sorular = \{ tablet: soru, veli: soru \}/.test(app), "iki cihaz: ikisine aynı soru");
ok(/cevapAlindi\(soru, secim, \{ diger: g\.oyuncular\[g\.cocuk\]/.test(app), "veli cihazında doğru şık tur kapanınca");
ok(/localStorage\.setItem\("yarisma\.zorluk"/.test(app), "zorluk hatırlanır");
ok(html.indexOf("bulut.js") < html.indexOf("gulce.js"), "bulut.js gulce.js'ten önce (veli eki)");
ok(!/<audio|\.mp3|\.wav/i.test(html + app), "kayıtlı ses dosyası yok (Web Audio)");
ok((app.match(/\.ogg/g) || []).length === 1 && app.includes('fetch("../piyano/ses/" + ad + ".ogg")'), "müzik notaları yalnız Piyano Stüdyosu örnekleri");
for (const [ad] of [["A3"], ["C4"], ["Ds4"], ["Fs4"], ["A4"], ["C5"], ["Ds5"], ["Fs5"], ["A5"], ["C6"]]) ok(existsSync(join(root, "piyano/ses/" + ad + ".ogg")) && app.includes('"' + ad + '"'), "piyano örneği var: " + ad);
ok(/AudioContext/.test(app), "Web Audio sesleri");
ok(!/localStorage\.setItem\(\s*["']gulce\./.test(app + kanalJs), "gulce.* anahtarına yalnız Gulce.store yazar");
ok(/G\.store\.set\(L\.ANAHTAR/.test(app), "kayıt Gulce.store ile");
ok(!/gstatic|firebasejs|from ["']firebase/i.test(app + kanalJs + html), "Firebase SDK yüklenmez (REST)");
const veliHtml = read("veli/index.html"), veliApp = read("veli/app.js");
ok(veliHtml.includes('"../yarisma/logic.js"') && veliHtml.includes('id="yarismaKatil"') && veliHtml.includes('href="../yarisma/?katil=1"'), "veli ekranı: kart ve katıl düğmesi");
ok(veliHtml.indexOf('id="yarismaKatil"') > veliHtml.indexOf("</header>") && veliHtml.indexOf('id="yarismaKatil"') < veliHtml.indexOf("<main>"), "veli ekranı: katıl düğmesi başlığın hemen altında, en üstte");
ok(/renderYarisma\(data\["gulce\.yarisma"\]\)/.test(veliApp) && veliApp.includes('"gulce.yarisma"]'), "veli ekranı: gulce.yarisma okunur");
ok(/o\.tek\.son/.test(veliApp) && veliApp.includes("Tek başına"), "veli ekranı: tek kişilik oyunlar ayrı");
const kontrol = read(".github/workflows/kontrol.yml");
ok(kontrol.includes("node scripts/test-yarisma.mjs"), "CI'da");

console.log("yarisma: " + n + " kontrol geçti");
