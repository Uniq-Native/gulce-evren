// Aile Yarışması testleri: node scripts/test-yarisma.mjs
// Soru üretimi (her kategori ve seviyede geçerli, tekrarsız, cevabı depodaki içerikten), sayı boşluğu kuralları, puanlama,
// aynı tablet oyunu, kayıt, iki cihaz odası durum makinesi (Firestore'u taklit eden sahte kanalla tablet + veli),
// shared/bulut.js oda yolu istisnası, firestore.rules, modules.json / sw.js / veli ekranı bağlantıları.
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const L = require(join(root, "yarisma", "logic.js"));
const K = require(join(root, "yarisma", "kanal.js"));
const Y = require(join(root, "yolculuk", "logic.js"));
const B = require(join(root, "shared", "bulut.js"));
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const bilgi = json("content/bilgi.json"), duraklar = json("yolculuk/content/duraklar.json");
const kelimeler = json("kelime/content/kelimeler.json"), kelimeGorsel = json("img/kelime/index.json"), ulkeler = json("dunya/content/ulkeler.json");
const h = L.havuzKur({ bilgi, duraklar, durakAdlari: Y.DURAKLAR, kelimeler, kelimeGorsel, ulkeler });
const ulkeById = {}; ulkeler.ulkeler.forEach((u) => { ulkeById[u.id] = u; });

// --- havuz
ok(h.bilgi.length >= 30, "genel kültür havuzu: " + h.bilgi.length);
ok(h.uzayBilgi.length >= 20, "uzay bilgi havuzu: " + h.uzayBilgi.length);
ok(h.uzayResim.cocuk.length === L.UZAY_COCUK.length && h.uzayResim.yetiskin.length === L.UZAY_YETISKIN.length, "uzay resim havuzları tam");
ok(h.kelime.cocuk.length >= 100 && h.kelime.yetiskin.length >= 40, "kelime havuzları (A1 / B1)");
ok(h.ulke.cocuk.length >= 20 && h.ulke.yetiskin.length >= 100, "dünya havuzları (1. kademe / 2-3. kademe)");
eq(L.kategoriler(h).map((k) => k.id), ["matematik", "kelime", "bilgi", "uzay", "dunya"], "bütün kategoriler açık");
eq(L.kategoriler(L.havuzKur({})).map((k) => k.id), ["matematik"], "içerik yüklenemezse yalnız matematik");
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
  if (q.gorsel) ok(/^(img\/(kelime|yolculuk)\/[a-z0-9-]+\.webp|dunya\/bayrak\/[a-z]{2}\.svg)$/.test(q.gorsel) && existsSync(join(root, q.gorsel)), w + ": görsel dosyası var " + q.gorsel);
  if (kat === "matematik") {
    const m = /^(\d+) ([×÷]) (\d+) = \?$/.exec(q.metin);
    ok(m, w + ": işlem biçimi " + q.metin);
    const a = +m[1], b = +m[3], sonuc = m[2] === "×" ? a * b : a / b;
    ok(Number.isInteger(sonuc) && String(sonuc) === cevap, w + ": işlemin sonucu doğru " + q.metin + " " + cevap);
    if (sev === "cocuk") ok(m[2] === "×" ? a <= 10 && b <= 10 : b <= 10 && a / b <= 10 && a <= 100, w + ": çocukta çarpım tablosu içinde");
    else ok(m[2] === "×" ? a >= 11 : a >= 100, w + ": yetişkinde iki basamaklı çarpma / üç basamaklı bölme");
  } else if (kat === "kelime") {
    const kw = kelimeById[q.id.slice(2)];
    ok(kw, w + ": kelime bankada " + q.id);
    eq(kw.cefr, sev === "cocuk" ? "A1" : "B1", w + ": CEFR seviyesi");
    if (q.tur === "anlam") eq([q.metin, cevap], [kw.en, kw.tr], w + ": İngilizce → Türkçe");
    else if (q.tur === "resim") { eq(cevap, kw.en, w + ": resim → İngilizce"); eq(q.gorsel, kelimeGorsel[kw.id], w + ": onaylı görsel"); }
    else { eq(q.tur, "ceviri", w + ": yetişkin Türkçe → İngilizce"); eq([q.metin, cevap], [kw.tr, kw.en], w + ": çeviri"); }
  } else if (kat === "dunya") {
    const u = ulkeById[q.id.slice(2)];
    ok(u && u.kademe >= 1, w + ": ülke listede ve sorulabilir " + q.id);
    eq(sev === "cocuk" ? u.kademe === 1 : u.kademe >= 2, true, w + ": kademe seviyeye uygun");
    eq(q.gorsel, "dunya/bayrak/" + u.id + ".svg", w + ": ülkenin bayrağı");
    if (q.tur === "baskent") { ok(sev === "yetiskin" && u.baskentSoru !== false, w + ": başkent sorusu yalnız yetişkinde, başkenti kesin ülkede"); eq([q.metin, cevap], [u.tr, u.baskent], w + ": başkent"); }
    else { eq(q.tur, "resim", w + ": bayrak sorusu"); eq(cevap, u.tr, w + ": bayrak → ülke"); }
  } else if (q.tur === "bosluk") {
    ok(kaynakMi(q.aciklama), w + ": cümle depodaki doğrulanmış içerikten: " + q.aciklama);
    eq(q.metin.split("____").length, 2, w + ": tek boşluk");
    eq(q.metin.replace("____", cevap), q.aciklama, w + ": doğru cevap cümlenin kendisi");
    q.secenekler.forEach((s, i) => { if (i !== q.dogru) ok(q.metin.replace("____", s) !== q.aciklama, w + ": çeldirici yanlış"); });
  } else {
    eq([kat, q.tur], ["uzay", "resim"], w + ": uzay resim sorusu");
    const d = Y.DURAKLAR.find((x) => x.ad === cevap);
    ok(d && q.gorsel === "img/yolculuk/" + d.id + ".webp", w + ": resim ve ad aynı durak");
    ok((sev === "cocuk" ? L.UZAY_COCUK : L.UZAY_YETISKIN).includes(d.id), w + ": seviyeye uygun gök cismi");
  }
}

for (const kat of ["matematik", "kelime", "bilgi", "uzay", "dunya"]) {
  for (const sev of ["cocuk", "yetiskin"]) {
    for (let tohum = 1; tohum <= 60; tohum++) {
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
eq([0, 1, 2, 3, 4, 5].map((t) => L.turKategorisi("karisik", t, L.KATEGORILER)), ["matematik", "kelime", "bilgi", "uzay", "dunya", "matematik"], "karışık: turda bir konu, sırayla");
eq(L.turKategorisi("karisik", 1, [{ id: "matematik" }, { id: "uzay" }]), "uzay", "karışık yalnız açık kategorilerden");
eq(L.turKategorisi("uzay", 3), "uzay", "tek konu");

// --- puanlama ve aynı tablet oyunu
ok(L.puanla({ dogru: 2 }, 2) === 10 && L.puanla({ dogru: 2 }, 1) === 0 && L.puanla({ dogru: 2 }, -1) === 0, "doğruya 10, yanlış/süre bitti 0");
eq(L.oyunKur({ oyuncular: [{ ad: "Gülce" }] }), null, "tek oyuncuyla oyun yok");
const oyun = L.oyunKur({ oyuncular: [{ ad: "Gülce", seviye: "cocuk" }, { ad: "Baba", seviye: "yetiskin" }, { ad: "Anne", seviye: "yetiskin" }, { ad: "Dede" }, { ad: "Fazla" }], turSayisi: 3, kategori: "uzay" });
eq(oyun.oyuncular.length, 4, "en çok 4 oyuncu");
eq(oyun.oyuncular[3].seviye, "cocuk", "seviyesiz oyuncu çocuk sayılır");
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
eq(L.kayitOku("bozuk"), { sessions: [], oyuncular: [] }, "bozuk kayıt");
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
  const oda = await ev.ac({ tablet: { ad: "Gülce", seviye: "cocuk" }, veli: { ad: "Baba", seviye: "yetiskin" }, turSayisi: 3, kategori: "karisik" }, L.rastgele(9));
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
    return { tablet: L.soruUret(h, kat, "cocuk", rnd, kul), veli: L.soruUret(h, kat, "yetiskin", rnd, kul) };
  };
  // Tur 0: ikisi de doğru
  saat += 1000; ok(await ev.turBaslat(sorular()), "tur 0 başladı");
  let g = await m.adim();
  eq([g.faz, g.tur, g.soru.seviye, g.soru.kategori], ["soru", 0, "yetiskin", "matematik"], "veli kendi (yetişkin) sorusunu görüyor");
  ok(ev.oda.sorular.tablet.seviye === "cocuk" && ev.oda.sorular.tablet.kategori === g.soru.kategori, "tablette aynı konuda çocuk sorusu");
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
  saat += 20000 + L.VELI_PAYI + 10; await m.cevap(1, g.soru.dogru);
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
  "content/bilgi.json", "yolculuk/content/duraklar.json", "yolculuk/logic.js", "kelime/content/kelimeler.json"]) ok(shell.includes(f), "sw.js SHELL: " + f);
for (const f of shell) ok(existsSync(join(root, f)), "SHELL dosyası var: " + f);
ok(sw.indexOf("*/") > sw.indexOf("Aile Yarışması") && sw.indexOf("*/") < sw.indexOf("var VERSION"), "sw.js başlık yorumu tek parça");
ok(!/mp3/i.test(sw), "sw.js'te mp3 yok");
const html = read("yarisma/index.html"), app = read("yarisma/app.js"), kanalJs = read("yarisma/kanal.js");
for (const s of ["../shared/bulut-ayar.js", "../shared/bulut.js", "../shared/gulce.js", "../yolculuk/logic.js", "logic.js", "kanal.js", "app.js", "style.css"]) ok(html.includes('"' + s + '"'), "sayfa yükler: " + s);
ok(html.indexOf("bulut.js") < html.indexOf("gulce.js"), "bulut.js gulce.js'ten önce (veli eki)");
ok(!/<audio|\.mp3|\.wav|\.ogg/i.test(html + app), "kayıtlı ses dosyası yok (Web Audio)");
ok(/AudioContext/.test(app), "Web Audio sesleri");
ok(!/localStorage\.setItem\(\s*["']gulce\./.test(app + kanalJs), "gulce.* anahtarına yalnız Gulce.store yazar");
ok(/G\.store\.set\(L\.ANAHTAR/.test(app), "kayıt Gulce.store ile");
ok(!/gstatic|firebasejs|from ["']firebase/i.test(app + kanalJs + html), "Firebase SDK yüklenmez (REST)");
const veliHtml = read("veli/index.html"), veliApp = read("veli/app.js");
ok(veliHtml.includes('"../yarisma/logic.js"') && veliHtml.includes('id="yarismaKatil"') && veliHtml.includes('href="../yarisma/?katil=1"'), "veli ekranı: kart ve katıl düğmesi");
ok(/renderYarisma\(data\["gulce\.yarisma"\]\)/.test(veliApp) && veliApp.includes('"gulce.yarisma"]'), "veli ekranı: gulce.yarisma okunur");
const kontrol = read(".github/workflows/kontrol.yml");
ok(kontrol.includes("node scripts/test-yarisma.mjs"), "CI'da");

console.log("yarisma: " + n + " kontrol geçti");
