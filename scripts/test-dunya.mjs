// Dünya Kâşifi testleri: node scripts/test-dunya.mjs
// Veri bütünlüğü (her ülkenin bayrağı, başkenti, Türkçe ve İngilizce adı, harita yolu), harita yollarının geçerliliği,
// izdüşüm ve okyanus bulma, Türkçe ekler, oyun mantığı (tur seçimi, şıklar, kademeler), kayıt ve damga, sw.js ve modules.json.
import { createRequire } from "node:module";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const L = require(join(root, "dunya", "logic.js"));
const veri = JSON.parse(readFileSync(join(root, "dunya", "content", "ulkeler.json"), "utf8"));
const hrt = JSON.parse(readFileSync(join(root, "dunya", "content", "harita.json"), "utf8"));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ---------- ülke listesi ----------
const KITA = new Set(L.KITALAR.map((k) => k.id));
const ids = new Set(), a3s = new Set(), trAd = new Set(), enAd = new Set();
ok(veri.schema === 1 && Array.isArray(veri.ulkeler), "schema 1");
eq(veri.kademeler.map((k) => k.no), [1, 2, 3], "üç kademe");
for (const u of veri.ulkeler) {
  const w = "ülke " + u.id;
  ok(/^[a-z]{2}$|^kktc$/.test(u.id), w + ": id iki harfli ISO kodu (KKTC: kktc)");
  ok(!ids.has(u.id), w + ": id tekrar"); ids.add(u.id);
  ok(/^[A-Z]{3}$/.test(u.a3) && !a3s.has(u.a3), w + ": a3 üç büyük harf, tekrarsız"); a3s.add(u.a3);
  ok(typeof u.tr === "string" && u.tr.trim() === u.tr && u.tr.length >= 2, w + ": Türkçe ad");
  ok(typeof u.en === "string" && /^[A-Za-zÜü][A-Za-zÜü .'-]+$/.test(u.en), w + ": İngilizce ad (Latin harfleri)");
  ok(Array.isArray(u.kita) && u.kita.every((k) => KITA.has(k)), w + ": kıta kodları");
  ok([0, 1, 2, 3].includes(u.kademe), w + ": kademe 0-3");
  ok(hrt.yollar[u.id], w + ": haritada yolu var");
  if (u.kademe >= 1) {
    ok(!trAd.has(u.tr) && !enAd.has(u.en), w + ": ad tekrar etmez"); trAd.add(u.tr); enAd.add(u.en);
    ok(u.kita.length >= 1, w + ": en az bir kıta");
    ok(typeof u.baskent === "string" && u.baskent.length >= 2, w + ": başkent");
    ok(existsSync(join(root, "dunya", "bayrak", u.id + ".svg")), w + ": bayrak dosyası");
    ok(hrt.kutular[u.id] && hrt.kutular[u.id].length === 4, w + ": harita kutusu");
    ok(L.bilgiMetni(u).length > 10, w + ": bilgi metni");
    if (u.bilgi) ok(!/\b(TODO|\?\?)\b/.test(u.bilgi), w + ": bilgi taslak değil");
  }
}
const sorulan = veri.ulkeler.filter(L.sorulur);
ok(sorulan.length >= 150, "en az 150 ülke sorulur: " + sorulan.length);
for (const k of [1, 2, 3]) ok(sorulan.filter((u) => u.kademe === k).length >= 20, "kademe " + k + " en az 20 ülke");
// Türkiye ve komşuları ilk kademede; KKTC var ve doğru adla
for (const id of ["tr", "gr", "bg", "ge", "am", "az", "ir", "iq", "sy", "kktc"]) ok(veri.ulkeler.find((u) => u.id === id)?.kademe === 1, id + " ilk kademede");
const kktc = veri.ulkeler.find((u) => u.id === "kktc");
eq([kktc.tr, kktc.baskent, kktc.a3], ["Kuzey Kıbrıs Türk Cumhuriyeti", "Lefkoşa", "CYN"], "KKTC adı, başkenti");
// tartışmalı yerler hiç sorulmaz
for (const id of ["cy", "il", "ps", "tw", "gl", "fk", "aq"]) ok(veri.ulkeler.find((u) => u.id === id)?.kademe === 0, id + " sorulmaz");
// bilinen başkentler (Dışişleri/TDK yazımı)
const B = Object.fromEntries(veri.ulkeler.map((u) => [u.id, u.baskent]));
eq([B.tr, B.us, B.gb, B.ru, B.cn, B.de, B.gr, B.ge, B.am, B.az, B.ir, B.iq, B.sy, B.au, B.ca, B.br, B.jp, B.kz],
  ["Ankara", "Vaşington", "Londra", "Moskova", "Pekin", "Berlin", "Atina", "Tiflis", "Erivan", "Bakü", "Tahran", "Bağdat", "Şam", "Kanberra", "Ottava", "Brasilia", "Tokyo", "Astana"], "başkentler");
eq(veri.ulkeler.filter((u) => u.baskentSoru === false).map((u) => u.id).sort(), ["bi", "bo", "id", "lk", "ss", "sz", "za"], "başkenti tek olmayanlar sorulmaz");
for (const u of veri.ulkeler.filter((x) => x.baskentSoru === false)) ok(u.kademe >= 1, u.id + ": baskentSoru yalnız sorulan ülkede");

// ---------- bayraklar ----------
const bayraklar = readdirSync(join(root, "dunya", "bayrak")).filter((f) => f.endsWith(".svg"));
eq(bayraklar.map((f) => f.slice(0, -4)).sort(), sorulan.map((u) => u.id).sort(), "yalnız kullanılan bayraklar");
ok(existsSync(join(root, "dunya", "bayrak", "LICENSE-flag-icons.txt")) && /MIT License/.test(readFileSync(join(root, "dunya", "bayrak", "LICENSE-flag-icons.txt"), "utf8")), "flag-icons lisansı");
for (const f of bayraklar) {
  const s = readFileSync(join(root, "dunya", "bayrak", f), "utf8");
  ok(/^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s) && /<\/svg>\s*$/.test(s), f + ": SVG");
  ok(!/<script|on[a-z]+=|href="http/i.test(s), f + ": betik ya da dış bağlantı yok");
}

// ---------- harita ----------
ok(hrt.schema === 1 && hrt.genislik === 10000 && hrt.yukseklik > 4000, "harita boyutu");
const PATH = /^(M-?\d+ -?\d+l(-?\d+[ -]?)*z)+$/;
let nokta = 0;
for (const [id, d] of Object.entries(hrt.yollar)) {
  ok(PATH.test(d), id + ": yol biçimi (M x y l ... z)");
  const say = d.replace(/[Mlz]/g, " ").trim().split(/\s+|(?=-)/).filter(Boolean);
  ok(say.length % 2 === 0, id + ": çift sayıda koordinat"); nokta += say.length / 2;
  if (id === "diger") continue;
  const k = hrt.kutular[id];
  ok(k[0] >= 0 && k[2] <= hrt.genislik && k[1] >= 0 && k[3] <= hrt.yukseklik && k[0] < k[2] && k[1] < k[3], id + ": kutu harita içinde");
}
ok(statSync(join(root, "dunya", "content", "harita.json")).size < 400 * 1024, "harita.json 400 KB'den küçük");
ok(nokta > 10000, "harita yeterince ayrıntılı");
// izdüşüm: kutular gerçek yerlerle uyumlu
const icinde = (id, lon, lat) => { const [x, y] = L.haritaya(hrt, lon, lat), k = hrt.kutular[id]; return x >= k[0] && x <= k[2] && y >= k[1] && y <= k[3]; };
ok(icinde("tr", 32.85, 39.93), "Ankara Türkiye'nin kutusunda");
ok(icinde("kktc", 33.36, 35.18), "Lefkoşa KKTC'nin kutusunda");
ok(icinde("fr", 2.35, 48.85) && icinde("au", 149.1, -35.3) && icinde("br", -47.9, -15.8), "Paris, Kanberra, Brasilia");
ok(hrt.kutular.kktc[3] <= hrt.kutular.cy[3] && hrt.kutular.kktc[1] < hrt.kutular.cy[1], "KKTC adanın kuzeyinde");
for (const [lon, lat] of [[0, 0], [33, 39], [-120, 45], [150, -30], [-170, -75], [179, 70]]) {
  const p = L.haritaya(hrt, lon, lat), r = L.haritadan(hrt, p[0], p[1]);
  ok(Math.abs(r[0] - lon) < 1e-6 && Math.abs(r[1] - lat) < 1e-6, "izdüşüm tersi " + lon + "," + lat);
}

// ---------- okyanuslar ----------
const su = (lon, lat) => { const r = L.suBul(lon, lat); return r.id || r.ad || r.tur; };
for (const [lon, lat, beklenen] of [
  [-150, 5, "pasifik"], [-35, 20, "atlas"], [78, -22, "hint"], [10, 80, "arktik"], [60, -63, "guney"],
  [135, 40, "pasifik"], [-90, 12, "pasifik"], [-80, 12, "atlas"], [-79.5, 8, "pasifik"], [-80.5, -2, "pasifik"],
  [-75, -30, "pasifik"], [-30, -30, "atlas"], [25, -40, "hint"], [-5, 45, "atlas"], [115, 10, "pasifik"],
  [-90, 25, "atlas"], [-112, 27, "pasifik"], [5, 0, "atlas"], [-170, 60, "pasifik"],
  [5, 40, "Akdeniz"], [34, 43, "Karadeniz"], [50, 42, "Hazar Denizi"], [38, 20, "Kızıldeniz"], [20, 58, "Baltık Denizi"]
]) eq(su(lon, lat), beklenen, "su " + lon + "," + lat);
for (const o of L.OKYANUSLAR) { const [lon, lat] = L.OKYANUS_MERKEZ[o.id]; eq(su(lon, lat), o.id, o.id + " etiketi kendi okyanusunda"); }
ok(L.suBul(NaN, 0) === null, "geçersiz nokta");

// ---------- Türkçe ekler ----------
eq(["Fransa", "Irak", "Peru", "Türkiye", "Mısır", "Çin", "Birleşik Krallık", "Laos", "Kuzey Kıbrıs Türk Cumhuriyeti"].map(L.tamlayan),
  ["Fransa'nın", "Irak'ın", "Peru'nun", "Türkiye'nin", "Mısır'ın", "Çin'in", "Birleşik Krallık'ın", "Laos'un", "Kuzey Kıbrıs Türk Cumhuriyeti'nin"], "tamlayan eki");
eq(["Fransa", "Irak", "Peru", "Türkiye", "Mısır", "Çin", "Atlas Okyanusu", "Büyük Okyanus", "Avrupa", "Asya", "Fildişi Sahili", "Mali"].map(L.belirtme),
  ["Fransa'yı", "Irak'ı", "Peru'yu", "Türkiye'yi", "Mısır'ı", "Çin'i", "Atlas Okyanusu'nu", "Büyük Okyanus'u", "Avrupa'yı", "Asya'yı", "Fildişi Sahili'ni", "Mali'yi"], "belirtme eki");

// ---------- kayıt ve damga ----------
let k = L.kayitOku(null);
eq(k, { countries: {}, kitalar: {}, sessions: [], gezi: { ulkeler: {}, kitalar: {}, bolgeler: {} } }, "boş kayıt");
eq(L.kayitOku({ countries: { fr: { box: 9, right: -2, wrong: "x", damga: "bozuk" } }, sessions: [{ date: "x" }, null, { date: "2026-12-12" }] }),
  { countries: { fr: { box: 5, right: 0, wrong: 0, last: "" } }, kitalar: {}, sessions: [{ date: "2026-12-12" }], gezi: { ulkeler: {}, kitalar: {}, bolgeler: {} } }, "bozuk kayıt temizlenir");
eq(L.cevapIsle(k, "fr", true, "2026-12-10"), { yeniDamga: false, box: 1 }, "1. doğru");
eq(L.cevapIsle(k, "fr", false, "2026-12-10"), { yeniDamga: false, box: 0 }, "yanlış bir basamak geri");
L.cevapIsle(k, "fr", true, "2026-12-11"); L.cevapIsle(k, "fr", true, "2026-12-11");
eq(L.cevapIsle(k, "fr", true, "2026-12-12"), { yeniDamga: true, box: 3 }, "3. basamakta damga");
eq(k.countries.fr, { box: 3, right: 4, wrong: 1, last: "2026-12-12", damga: "2026-12-12" }, "kayıt alanları");
L.cevapIsle(k, "fr", false, "2026-12-13"); L.cevapIsle(k, "fr", false, "2026-12-13");
ok(k.countries.fr.damga === "2026-12-12", "damga yanlışla silinmez");
eq(L.cevapIsle(k, "fr", true, "2026-12-14").yeniDamga, false, "damga ikinci kez verilmez");
for (let i = 0; i < 10; i++) L.cevapIsle(k, "fr", true, "2026-12-14");
ok(k.countries.fr.box === L.EN_UST_KUTU, "kutu en çok 5");
L.kitaIsle(k, "af", true); L.kitaIsle(k, "af", false); L.kitaIsle(k, "atlas", true);
eq(k.kitalar, { af: { right: 1, wrong: 1 }, atlas: { right: 1, wrong: 0 } }, "kıta sayaçları");
for (let i = 0; i < 205; i++) L.oturumEkle(k, { date: "2026-12-12", total: 8, correct: 6 });
ok(k.sessions.length === 200, "oturumlar 200 ile sınırlı");
eq(L.kayitOku(JSON.parse(JSON.stringify(k))).countries, k.countries, "kayıt JSON'dan aynı okunur");

// damgalar, kıta dağılımı, özet
const k2 = L.kayitOku({ countries: { fr: { box: 3, right: 3, damga: "2026-12-01" }, jp: { box: 4, right: 4, damga: "2026-12-05" }, de: { box: 1, right: 1 }, zz: { box: 3, damga: "2026-12-02" } } });
eq(L.damgalar(veri, k2).map((d) => d.id), ["jp", "fr"], "damgalar yeniden eskiye, bilinmeyen ülke yok");
eq(L.kitaDagilimi(veri, k2), { as: 1, eu: 1 }, "kıta dağılımı");
const oz = L.ozet(veri, k2, "2026-12-12");
eq([oz.damga, oz.ogreniliyor, oz.toplam], [2, 1, sorulan.length], "veli özeti");

// ---------- kademeler ----------
let ks = L.kademeler(veri, L.kayitOku(null));
eq(ks.map((x) => x.acik), [true, false, false], "başta yalnız 1. kademe açık");
eq(L.enUstAcik(ks), 1, "en üst açık kademe");
const k1 = sorulan.filter((u) => u.kademe === 1);
const yarim = { countries: {} };
k1.slice(0, Math.ceil(k1.length / 2)).forEach((u) => { yarim.countries[u.id] = { box: 3, right: 3, damga: "2026-12-01" }; });
ks = L.kademeler(veri, L.kayitOku(yarim));
eq(ks.map((x) => x.acik), [true, true, false], "1. kademenin yarısı damgalanınca 2. açılır");
ok(ks[2].gerek === Math.ceil(ks[1].toplam / 2), "3. kademe için gereken damga");

// ---------- tur seçimi ve şıklar ----------
let tohum = 7;
const rnd = () => { tohum = (tohum * 16807) % 2147483647; return (tohum - 1) / 2147483646; };
const U = L.harita(veri.ulkeler);
for (const oyun of ["harita", "bayrak", "baskent", "ingilizce"]) {
  for (const kd of [1, 2, 3]) {
    const t = L.turSec(veri, L.kayitOku(null), kd, oyun, 8, rnd);
    ok(t.length === 8 && new Set(t).size === 8, oyun + " k" + kd + ": 8 farklı ülke");
    ok(t.every((id) => L.uygun(U[id], oyun)), oyun + " k" + kd + ": hepsi uygun");
    ok(t.filter((id) => U[id].kademe === kd).length >= 6, oyun + " k" + kd + ": çoğu seçilen kademeden");
    ok(t.every((id) => U[id].kademe <= kd), oyun + " k" + kd + ": üst kademe yok");
  }
}
ok(!L.turSec(veri, L.kayitOku(null), 1, "harita", 8, rnd).includes("tr"), "Türkiye haritada sorulmaz (hep vurgulu)");
ok(L.turSec(veri, L.kayitOku(null), 3, "baskent", 40, rnd).every((id) => U[id].baskentSoru !== false), "başkenti tek olmayan sorulmaz");
// damgasız ve zayıf ülkeler öne gelir
const bildik = { countries: {} };
k1.forEach((u) => { if (u.id !== "fr" && u.id !== "jp") bildik.countries[u.id] = { box: 5, right: 5, damga: "2026-12-01" }; });
const t2 = L.turSec(veri, L.kayitOku(bildik), 1, "bayrak", 4, rnd);
ok(t2.includes("fr") && t2.includes("jp"), "damgasız ülkeler önce");
for (const alan of ["tr", "en", "baskent", "id"]) {
  for (const id of ["tr", "fr", "kktc", "br", "lu"]) {
    const s = L.secenekler(veri, id, alan, 4, rnd);
    ok(s.length === 4 && s.includes(id) && new Set(s.map((x) => alan === "id" ? x : U[x][alan])).size === 4, alan + " " + id + ": 4 farklı şık");
    ok(s.every((x) => L.sorulur(U[x])), alan + " " + id + ": şıklarda tartışmalı yer yok");
    if (alan === "baskent") ok(s.filter((x) => x !== id).every((x) => U[x].baskentSoru !== false), "başkent şıkları tek başkentli");
  }
}
ok(L.secenekler(veri, "fr", "tr", 4, rnd).filter((x) => U[x].kita[0] === "eu").length >= 3, "şıklar aynı kıtadan");
const kt = L.kitaTuru(L.kayitOku(null), 8, rnd);
ok(kt.length === 8 && new Set(kt.map((q) => q.id)).size === 8, "kıta turu 8 farklı soru");
ok(kt.every((q) => (q.tur === "kita" ? L.kitaAdi(q.id) : L.okyanusAdi(q.id))), "kıta turu soruları tanımlı");
ok(L.kitadaMi(U.tr, "eu") && L.kitadaMi(U.tr, "as") && !L.kitadaMi(U.tr, "af"), "Türkiye Asya ve Avrupa'da");
for (const k of L.KITALAR) ok(veri.ulkeler.some((u) => u.kita[0] === k.id), k.id + ": kıtada en az bir yer var");

// ---------- Keşfet: gezi sayacı (kayıt, geriye uyum) ----------
{
  const eski = L.kayitOku({ countries: { fr: { box: 3, right: 3, damga: "2026-12-01" } }, sessions: [{ date: "2026-12-01" }] });
  eq(eski.gezi, { ulkeler: {}, kitalar: {}, bolgeler: {} }, "eski kayıtta gezi boş başlar");
  eq(eski.countries.fr.damga, "2026-12-01", "eski kayıt bozulmaz");
  const g = L.kayitOku(null);
  ok(L.geziIsle(g, "ulke", "fr", "2026-12-15") === true, "ilk dokunuş yeni");
  ok(L.geziIsle(g, "ulke", "fr", "2026-12-16") === false, "ikinci dokunuş yeni değil");
  eq(g.gezi.ulkeler.fr, "2026-12-15", "ilk gün kalır");
  L.geziIsle(g, "kita", "as", "2026-12-15"); L.geziIsle(g, "kita", "pasifik", "2026-12-15"); L.geziIsle(g, "bolge", "karadeniz", "2026-12-15");
  L.geziIsle(g, "ulke", "tw", "2026-12-15"); L.geziIsle(g, "ulke", "jp", "2026-12-15");
  ok(L.geziIsle(g, "yok", "fr", "2026-12-15") === false && L.geziIsle(g, "ulke", "<x>", "2026-12-15") === false, "geçersiz tür ve kimlik yazılmaz");
  eq(L.geziOzet(veri, g), { ulke: 2, kita: 1, okyanus: 1, bolge: 1 }, "sayaç: tartışmalı yer sayılmaz, okyanus ayrı");
  const geri = L.kayitOku(JSON.parse(JSON.stringify(g)));
  eq(geri.gezi, g.gezi, "gezi JSON'dan aynı okunur (bulut eşitlemesi)");
  eq(L.kayitOku({ gezi: { ulkeler: { fr: "dün", de: "2026-12-01", "X!": "2026-12-01" }, kitalar: [], bolgeler: null } }).gezi,
    { ulkeler: { de: "2026-12-01" }, kitalar: {}, bolgeler: {} }, "bozuk gezi temizlenir");
  g.countries.jp = { box: 3, right: 3, wrong: 0, last: "", damga: "2026-12-10" };
  eq(L.gorulenler(veri, g).map((d) => d.id), ["fr"], "pasaportta görüldü: damgasız ve oyundaki ülke");
  eq([L.kitaNoktada(U.tr, 28.9, 41.0), L.kitaNoktada(U.tr, 32.8, 39.9), L.kitaNoktada(U.ru, 37.6, 55.7), L.kitaNoktada(U.ru, 104, 52),
    L.kitaNoktada(U.eg, 31.2, 30.0), L.kitaNoktada(U.eg, 33.8, 28.5), L.kitaNoktada(U.fr, 2, 48)], ["eu", "as", "eu", "as", "af", "as", "eu"], "iki kıtalı ülkede dokunulan yerin kıtası");
}

// ---------- Keşfet verisi ----------
const kes = JSON.parse(readFileSync(join(root, "dunya", "content", "kesfet.json"), "utf8"));
const trh = JSON.parse(readFileSync(join(root, "dunya", "content", "turkiye.json"), "utf8"));
ok(kes.schema === 1, "kesfet schema 1");
// Yasaklı konular (sözcük başında; "bölümü" içindeki "ölüm" sayılmaz)
const YASAK = /(?<![a-zçğıöşüâîû])(savaş|ölü[mn]|öldür|katliam|soykırım|terör|bomba|silah|asker|işgal|kan(?![a-zçğıöşü])|din(?![a-zçğıöşü])|dinî|cami|kilise|tapınak|mezar|peygamber|tanrı|allah|parti(?![a-zçğıöşü])|seçim|başkanı|kral|darbe|hapis|deprem|felaket|korku|canavar|zehir|hastalık|kürt|ermeni|ilhak|tartışmalı)/i;
const METIN_UST = 110;
const metinDenet = (m, w) => {
  ok(typeof m === "string" && m.trim() === m && m.length >= 8 && m.length <= METIN_UST, w + ": metin 8-" + METIN_UST + " karakter (" + (m || "").length + ")");
  ok(/[.!]$/.test(m), w + ": cümle noktayla biter");
  ok(!YASAK.test(m), w + ": yasaklı konu yok: " + m);
};
for (const x of L.KITALAR) { const c = kes.kitalar[x.id]; ok(Array.isArray(c) && c.length >= 2 && c.length <= 3, x.id + ": kıtada 2-3 cümle"); c.forEach((m, i) => metinDenet(m, "kıta " + x.id + "/" + i)); }
eq(Object.keys(kes.kitalar).sort(), L.KITALAR.map((x) => x.id).sort(), "yalnız bilinen kıtalar");
for (const x of L.OKYANUSLAR) { const c = kes.okyanuslar[x.id]; ok(Array.isArray(c) && c.length >= 2 && c.length <= 3, x.id + ": okyanusta 2-3 cümle"); c.forEach((m, i) => metinDenet(m, "okyanus " + x.id + "/" + i)); }
eq(Object.keys(kes.okyanuslar).sort(), L.OKYANUSLAR.map((x) => x.id).sort(), "yalnız bilinen okyanuslar");
const kesU = Object.entries(kes.ulkeler);
ok(kesU.length >= 60, "en az 60 ülkede ilginç bilgi: " + kesU.length);
for (const [id, b] of kesU) {
  const u = U[id];
  ok(u && L.sorulur(u), id + ": bilgi, ülke listesindeki oyun ülkesinin kimliğiyle eşleşir (tartışmalı yerde bilgi yok)");
  ok(Object.keys(b).every((x) => x === "dil" || x === "bilgiler"), id + ": yalnız dil ve bilgiler alanı");
  ok(typeof b.dil === "string" && b.dil.length >= 4 && b.dil.length <= 60 && !YASAK.test(b.dil), id + ": dil");
  ok(Array.isArray(b.bilgiler) && b.bilgiler.length >= 1 && b.bilgiler.length <= 2, id + ": 1-2 ilginç bilgi");
  b.bilgiler.forEach((m, i) => { metinDenet(m, "ülke " + id + "/" + i); ok(m !== u.bilgi, id + ": pasaport bilgisinin tekrarı değil"); });
}
// Türkiye bölgeleri ve illeri
const BOLGE_ID = ["marmara", "ege", "akdeniz", "icanadolu", "karadeniz", "doguanadolu", "guneydogu"];
eq(kes.bolgeler.map((b) => b.id), BOLGE_ID, "7 coğrafi bölge");
for (const b of kes.bolgeler) {
  ok(/Bölgesi$/.test(b.ad) && b.kisa && /^#[0-9A-F]{6}$/.test(b.renk), b.id + ": ad, kısa ad, renk");
  metinDenet(b.cumle.split(". ")[0] + (b.cumle.includes(". ") ? "." : ""), b.id + " cümle");
  ok(!YASAK.test(b.cumle) && b.cumle.length <= 2 * METIN_UST, b.id + ": bölge cümlesi kısa ve uygun");
  ok(b.sehirler.length >= 3 && b.sehirler.length <= 6 && b.yerler.length >= 2 && b.yerler.length <= 4, b.id + ": şehir ve ünlü yer sayısı");
  for (const y of b.yerler) ok(!YASAK.test(y) && y.length <= 45, b.id + ": ünlü yer uygun: " + y);
  ok(Array.isArray(b.etiket) && b.etiket.length === 2, b.id + ": etiket yeri");
  const [x, y] = L.haritaya(hrt, b.etiket[0], b.etiket[1]), kt = trh.kutu;
  ok(x >= kt[0] && x <= kt[2] && y >= kt[1] && y <= kt[3], b.id + ": etiket Türkiye'nin içinde");
}
const iller = Object.entries(kes.iller);
eq(iller.length, 81, "81 il");
eq(iller.map(([k]) => k).sort(), Array.from({ length: 81 }, (_, i) => String(i + 1).padStart(2, "0")), "plaka kodları 01-81");
const say = {}; iller.forEach(([, v]) => { ok(BOLGE_ID.includes(v.bolge), v.ad + ": bölgesi var"); say[v.bolge] = (say[v.bolge] || 0) + 1; });
eq(say, { akdeniz: 8, guneydogu: 9, ege: 8, doguanadolu: 14, karadeniz: 18, icanadolu: 13, marmara: 11 }, "bölgelerin il sayıları");
eq([kes.iller["06"].ad, kes.iller["34"].ad, kes.iller["35"].ad, kes.iller["61"].bolge, kes.iller["63"].bolge], ["Ankara", "İstanbul", "İzmir", "karadeniz", "guneydogu"], "il adları ve bölgeleri");
for (const b of kes.bolgeler) for (const sh of b.sehirler) ok(iller.some(([, v]) => v.ad === sh && v.bolge === b.id), b.id + ": büyük şehir " + sh + " bu bölgenin ili");
// il sınırları
ok(trh.schema === 1 && trh.carpan === 10 && /Natural Earth/.test(trh.kaynak), "turkiye.json kaynağı");
eq(Object.keys(trh.yollar).sort(), Object.keys(kes.iller).sort(), "her ilin sınırı var");
for (const [id, d] of Object.entries(trh.yollar)) ok(PATH.test(d), "il " + id + ": yol biçimi");
const tk = hrt.kutular.tr, trk = trh.kutu;
ok(Math.abs(trk[0] - tk[0]) < 8 && Math.abs(trk[2] - tk[2]) < 8 && Math.abs(trk[1] - tk[1]) < 8 && Math.abs(trk[3] - tk[3]) < 8, "il sınırları Türkiye'nin kutusuyla örtüşür");
ok(statSync(join(root, "dunya", "content", "turkiye.json")).size < 60 * 1024, "turkiye.json 60 KB'den küçük");
const readme = readFileSync(join(root, "README.md"), "utf8");
ok(/Admin 1/.test(readme) && /Keşfet/.test(readme), "README: Keşfet ve il sınırı kaynağı");
ok(/Türkiye il sınırları/.test(readFileSync(join(root, "dunya", "index.html"), "utf8")), "künye: il sınırları");

// ---------- kabuk ve modül kaydı ----------
const sw = readFileSync(join(root, "sw.js"), "utf8");
for (const f of ["dunya/", "dunya/index.html", "dunya/app.js", "dunya/logic.js", "dunya/harita.js", "dunya/style.css", "dunya/content/ulkeler.json", "dunya/content/kesfet.json", "dunya/content/turkiye.json", "img/moduller/dunya.svg"]) {
  ok(sw.includes('"' + f + '"'), "sw.js SHELL: " + f);
  ok(existsSync(join(root, f === "dunya/" ? "dunya/index.html" : f)), "dosya var: " + f);
}
ok(!sw.includes('"dunya/content/harita.json"'), "harita SHELL'de değil (açılınca önbelleğe girer)");
ok(/\\\/dunya\\\/bayrak\\\//.test(sw), "bayraklar çalışma anı önbelleğinde");
const mods = JSON.parse(readFileSync(join(root, "modules.json"), "utf8"));
const dm = mods.subjects.flatMap((s) => s.modules).find((m) => m.id === "dunya");
ok(dm && dm.progressKey === L.ANAHTAR && dm.daily === true && dm.href === "dunya/", "modules.json kaydı (günlük, gulce.dunya)");
eq(mods.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ilk sıralar bozulmadı");
const Y = require(join(root, "yolculuk", "logic.js"));
eq(Y.gunlukYakit([L.ANAHTAR], { [L.ANAHTAR]: { sessions: [{ date: "2026-12-12", oyun: "bayrak", total: 8, correct: 5 }] } }), { "2026-12-12": [L.ANAHTAR] }, "tur, Uzay Yolculuğu'na yakıt verir");
const html = readFileSync(join(root, "dunya", "index.html"), "utf8");
for (const s of ["../shared/gulce.js", "logic.js", "harita.js", "app.js", "style.css"]) ok(html.includes(s), "index.html yükler: " + s);
const veliApp = readFileSync(join(root, "veli", "app.js"), "utf8"), veliHtml = readFileSync(join(root, "veli", "index.html"), "utf8");
ok(veliApp.includes('"gulce.dunya"') && veliHtml.includes("../dunya/logic.js") && veliHtml.includes('id="dunya"'), "veli kartı");

// Keşfet ekranı ve geri ayarı
const app = readFileSync(join(root, "dunya", "app.js"), "utf8");
ok(html.includes('id="kesfet" class="screen fit"') && html.includes('id="kesfetKap"') && html.includes('id="kesfetPanel"'), "Keşfet ekranı sığma düzeninde");
for (const k of ["kita", "ulke", "turkiye"]) ok(html.includes('data-k="' + k + '"'), "Keşfet katmanı: " + k);
ok(/\["home", "oyun", "bitti", "pasaport", "kesfet"\]/.test(app), "Keşfet ekranlar listesinde");
ok(/Geri\.ayarla\(id === "home" \? null : "Dünya Kâşifi"/.test(app), "Keşfet'te geri düğmesi \"‹ Dünya Kâşifi\"");
ok(/Keşfet: Haritayı gez/.test(app) && /"🧭"/.test(app), "ana ekranda Keşfet kartı");
ok(/L\.geziIsle\(kayit/.test(app) && /kaydet\(\)/.test(app), "dokunuş gezi olarak kaydedilir");
ok(/soyle\(trMetin, true\)/.test(app) && /soyle\(o\.en\)/.test(app), "Türkçe metin Türkçe, İngilizce ad İngilizce sesle");

console.log("test-dunya: " + n + " kontrol geçti (" + sorulan.length + " ülke, " + bayraklar.length + " bayrak, " + Object.keys(hrt.yollar).length + " harita yolu)");
