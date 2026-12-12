// Duygu Pusulası testleri: node scripts/test-duygu.mjs
// İçerik bütünlüğü (duygular, görseller ve künye, durumlar, termometre, nefes desenleri), güvenli dil, etkinlik mantığı
// (eşleştirme şıkları, termometre notu, nefes zamanlaması), kayıt (yalnız sayılar, duygu içeriği atılır), günlük seçimin
// buluta GİTMEDİĞİ (shared/bulut.js eşitleme süzgeciyle), Uzay Yolculuğu yakıtı, veli kartı, modules.json, sw.js, sayfa.
import { createRequire } from "node:module";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const D = require(join(root, "duygu", "logic.js"));
const B = require(join(root, "shared", "bulut.js"));
const Y = require(join(root, "yolculuk", "logic.js"));
const IC = JSON.parse(readFileSync(join(root, "duygu", "content", "duygular.json"), "utf8"));
const oku = (...p) => readFileSync(join(root, ...p), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// Tohumlu rastgele (testler her çalıştırmada aynı)
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- duygular ----------
ok(IC.schema === 1, "schema 1");
const DY = IC.duygular, DH = D.duyguHaritasi(IC);
ok(DY.length >= 16 && DY.length <= 24, "16-24 duygu (" + DY.length + ")");
const ids = new Set(), enler = new Set(), trler = new Set(), refler = new Set();
const GRUPLAR = new Set(["nese", "huzun", "ofke", "korku", "saskin", "durgun", "utanc", "igrenme"]);
for (const d of DY) {
  const w = "duygu " + d.id;
  ok(/^[a-z]{2,20}$/.test(d.id) && !ids.has(d.id), w + ": id"); ids.add(d.id);
  ok(typeof d.tr === "string" && d.tr.length >= 3 && !trler.has(d.tr), w + ": Türkçe ad"); trler.add(d.tr);
  ok(typeof d.en === "string" && /^[a-z]+$/.test(d.en) && !enler.has(d.en), w + ": İngilizce kelime (tek, küçük harf)"); enler.add(d.en);
  ok(GRUPLAR.has(d.grup), w + ": grup");
  ok(typeof d.zor === "boolean", w + ": zor alanı");
  if (d.gorsel) {
    ok(d.gorsel.kaynak === "arasaac" && Number.isInteger(d.gorsel.ref) && !refler.has(d.gorsel.ref), w + ": görsel ARASAAC, tekrarsız"); refler.add(d.gorsel.ref);
    ok(existsSync(join(root, D.gorselYolu(d))), w + ": görsel dosyası var");
  } else {
    ok(d.gorsel === null && typeof d.gorselNot === "string" && d.gorselNot.length > 5, w + ": görselsizse nedeni yazılı");
    ok(!existsSync(join(root, "img", "duygu", d.id + ".webp")), w + ": görselsiz duygunun dosyası yok");
  }
}
for (const en of ["happy", "sad", "angry", "scared", "surprised", "excited", "bored", "proud", "embarrassed", "jealous", "worried", "calm", "lonely", "thankful", "disappointed"])
  ok(enler.has(en), "istenen duygu var: " + en);
const dosyalar = readdirSync(join(root, "img", "duygu"));
ok(dosyalar.every((f) => f.endsWith(".webp") && DH[f.slice(0, -5)] && DH[f.slice(0, -5)].gorsel), "img/duygu'da kaydı olmayan dosya yok");
ok(D.resimli(IC).length >= 12, "en az 12 resimli duygu (eşleştirme için)");
const html = oku("duygu", "index.html");
ok(/Sergio Palao/.test(html) && /arasaac\.org/.test(html) && /creativecommons\.org\/licenses\/by-nc-sa\/4\.0/.test(html) && /Gobierno de Arag/.test(html), "ARASAAC künyesi (yazar, sahip, kaynak, lisans)");

// ---------- durumlar, termometre, nefes ----------
ok(IC.durumlar.length >= 10, "en az 10 durum");
const dIds = new Set();
for (const s of IC.durumlar) {
  const w = "durum " + s.id;
  ok(/^[a-z]+$/.test(s.id) && !dIds.has(s.id), w + ": id"); dIds.add(s.id);
  ok(typeof s.metin === "string" && s.metin.length >= 10 && s.metin.length <= 70 && /[.!?]$/.test(s.metin), w + ": kısa metin");
  ok(s.duygular.length >= 3 && s.duygular.length <= 4 && s.duygular.every((id) => DH[id]) && new Set(s.duygular).size === s.duygular.length, w + ": 3-4 olası duygu");
  ok(s.yapabilirsin.length === 3 && s.yapabilirsin.every((m) => typeof m === "string" && m.length >= 10 && m.length <= 70), w + ": 3 sağlıklı seçenek");
  ok(s.buyuge === undefined || s.buyuge === true, w + ": buyuge alanı");
}
// Zorbalık/dışlanma durumlarında "güvendiğin bir büyüğe anlat" mesajı
for (const s of IC.durumlar.filter((x) => /alay|kimse seninle|vur|it(ti|iyor)|tehdit/i.test(x.metin)))
  ok(s.buyuge === true && s.yapabilirsin.some((m) => /büyü|öğretmen|aile/i.test(m)), "zor durumda büyüğe anlat: " + s.id);
ok(/güvendiğin bir büyüğe anlat/i.test(html), "menüde güvendiğin büyük mesajı");
ok(IC.termometre.length >= 6 && IC.termometre.every((t) => DH[t.duygu] && t.metin.length >= 10 && t.metin.length <= 60), "termometre durumları");
eq(IC.nefes.map((x) => x.id), ["kutu", "balon"], "iki nefes deseni");
eq(IC.nefes[0].adimlar.map((a) => a.sn), [4, 4, 4, 4], "kutu nefesi 4-4-4-4");
eq(IC.nefes[0].adimlar.map((a) => a.boy), [1, 1, 0, 0], "kutu: al, tut (büyük), ver, bekle (küçük)");
ok(IC.nefes[1].adimlar.length === 2 && IC.nefes[1].adimlar[0].boy === 1 && IC.nefes[1].adimlar[1].boy === 0, "balon: şişir, söndür");

// Güvenli dil: korkutucu, teşhis ya da terapi iddiası yok
const butunMetin = JSON.stringify(IC) + oku("duygu", "app.js") + html;
for (const yasak of [/terapi/i, /teşhis/i, /tedavi/i, /hastalı/i, /depresyon/i, /bozukluğ/i, /anksiyete/i, /(^|[^a-zçğıöşü])ölü/i, /(^|[^a-zçğıöşü])kan([^a-zçğıöşü]|$)/i, /intihar/i, /iyileştir/i])
  ok(!yasak.test(butunMetin), "metinlerde yok: " + yasak);

// ---------- etkinlik mantığı ----------
for (let seed = 1; seed <= 60; seed++) {
  const tur = D.eslestirmeTuru(IC, 6, rnd(seed));
  ok(tur.length === 6 && new Set(tur.map((q) => q.dogru)).size === 6, "eşleştirme: 6 farklı soru (" + seed + ")");
  for (const q of tur) {
    const gr = q.secenekler.map((id) => DH[id].grup);
    if (!(q.secenekler.length === 3 && q.secenekler.includes(q.dogru) && new Set(gr).size === 3 && q.secenekler.every((id) => DH[id].gorsel)))
      assert.fail("eşleştirme şıkları: 3 resimli, doğru dahil, gruplar farklı " + JSON.stringify(q));
  }
  n++;
  eq(tur.map((q) => q.mod), ["resim", "kelime", "resim", "kelime", "resim", "kelime"], "eşleştirme modları sırayla");
}
ok(D.durumTuru(IC, 3, rnd(3)).length === 3 && D.termometreTuru(IC, 3, rnd(3)).length === 3, "durum ve termometre turu 3 kart");
eq([1, 2, 3, 4, 5].map((v) => D.termometreNotu(v, true).nefes), [false, false, false, true, true], "güçlü zor duyguda nefes önerisi");
eq([4, 5].map((v) => D.termometreNotu(v, false).nefes), [false, false], "güçlü hoş duyguda nefes önerilmez");
eq(D.termometreNotu(9).seviye, 5, "termometre 1-5 sınırı");
eq(D.termometreNotu(0).seviye, 1, "termometre alt sınır");

const kutu = IC.nefes[0], balon = IC.nefes[1];
eq(D.nefesPlan(kutu, 1), { dongu: 4, sure: 64, dongusn: 16 }, "kutu 1 dk: 4 döngü");
eq(D.nefesPlan(balon, 2), { dongu: 12, sure: 120, dongusn: 10 }, "balon 2 dk: 12 döngü");
eq(D.nefesPlan(kutu, 3).dongu, 11, "kutu 3 dk: 11 döngü (176 sn)");
eq(D.nefesAn(kutu, 1, 0), { bitti: false, dongu: 0, adim: 0, kalan: 4, boy: 1 }, "başta: nefes al, 4");
eq(D.nefesAn(kutu, 1, 3.2).kalan, 1, "3.2 sn: 1 kaldı");
eq(D.nefesAn(kutu, 1, 4).adim, 1, "4. sn: tut");
eq(D.nefesAn(kutu, 1, 9).adim, 2, "9. sn: ver");
eq(D.nefesAn(kutu, 1, 15.9).adim, 3, "15.9 sn: bekle");
eq([D.nefesAn(kutu, 1, 16).dongu, D.nefesAn(kutu, 1, 16).adim], [1, 0], "16. sn: ikinci döngü");
ok(D.nefesAn(kutu, 1, 64).bitti, "64. sn: bitti");
eq(D.nefesAn(balon, 1, 5).boy, 0, "balon 5. sn: söndür");

// ---------- kayıt: yalnız sayılar ----------
let k = D.oku(null);
eq(k, { v: 1, sessions: [] }, "boş kayıt");
const kirli = { v: 1, duygu: "uzgun", gunluk: { "2026-12-12": "kizgin" }, sessions: [
  { date: "2026-12-12", time: "10:00", tur: "durum", secs: 40, duygular: ["kizgin"], secim: "uzgun", metin: "x" },
  { date: "2026-12-12", time: "10:05", tur: "termometre", secs: 30, seviye: 5, duygu: "korkmus" },
  { date: "2026-12-12", tur: "eslestir", secs: 50, dogru: 9, toplam: 6, yanlis: ["mutlu"] },
  { date: "bozuk", tur: "durum" }, { date: "2026-12-12", tur: "gunluk", duygu: "mutlu" }
] };
k = D.oku(kirli);
eq(k.sessions.length, 3, "bozuk ve bilinmeyen türdeki oturum atılır");
const izinli = new Set(["date", "time", "tur", "secs", "dogru", "toplam"]);
ok(k.sessions.every((s) => Object.keys(s).every((a) => izinli.has(a))), "oturumda yalnız izinli alanlar (duygu içeriği atılır)");
ok(!/uzgun|kizgin|korkmus|mutlu|seviye|metin/.test(JSON.stringify(k)), "kayıtta hiçbir duygu kimliği ya da termometre değeri yok");
eq(k.sessions[2], { date: "2026-12-12", time: "", tur: "eslestir", secs: 50, toplam: 6, dogru: 6 }, "eşleştirme doğru sayısı toplamı aşamaz");
let r = D.oturumEkle(null, { date: "2026-12-14", time: "09:00", tur: "nefes", secs: 20 });
ok(!r.eklendi && r.kayit.sessions.length === 0, "30 sn'den kısa nefes molası oturum sayılmaz");
r = D.oturumEkle(r.kayit, { date: "2026-12-14", time: "09:01", tur: "nefes", secs: 64 });
ok(r.eklendi, "1 dk nefes molası oturum");
r = D.oturumEkle(r.kayit, { date: "2026-12-15", time: "18:00", tur: "durum", secs: 90, duygu: "uzgun" });
ok(r.eklendi && !("duygu" in r.kayit.sessions[1]), "oturum eklerken de duygu alanı yazılmaz");
r = D.oturumEkle(r.kayit, { date: "2026-12-07", time: "18:00", tur: "eslestir", secs: 60, dogru: 5, toplam: 6 });
r = D.oturumEkle(r.kayit, { date: "2026-12-16", tur: "bilinmeyen", secs: 60 });
ok(!r.eklendi, "bilinmeyen tür eklenmez");
let kk = null; for (let i = 0; i < 320; i++) kk = D.oturumEkle(kk, { date: "2026-12-12", tur: "durum", secs: 5 }).kayit;
eq(kk.sessions.length, 300, "oturum listesi 300 ile sınırlı");
const h = D.haftalik(r.kayit, "2026-12-16");
eq([h.bas, h.son, h.nefes, h.nefesSn, h.etkinlik, h.toplam, h.bugun], ["2026-12-14", "2026-12-20", 1, 64, 1, 3, 0], "haftalık sayılar (pazartesi başlar, geçen hafta sayılmaz)");
eq(D.haftaBasi("2026-12-13"), "2026-12-07", "pazar günü haftası");
eq(Y.gunlukYakit(["gulce.duygu"], { "gulce.duygu": r.kayit }), { "2026-12-07": ["gulce.duygu"], "2026-12-14": ["gulce.duygu"], "2026-12-15": ["gulce.duygu"] }, "biten etkinlik Uzay Yolculuğu'na yakıt verir");

// ---------- günlük seçim: yalnız cihazda, buluta gitmez ----------
ok(B.syncable(D.KEY), "gulce.duygu (yalnız sayılar) eşitlenir");
for (const ns of ["", ".veli", ".mira"]) ok(!B.syncable(D.gunlukAnahtar(ns)), "günlük anahtar eşitlenmez: " + D.gunlukAnahtar(ns));
ok(!/^gulce\./.test(D.GUNLUK_ANAHTAR), "günlük anahtar gulce. ile başlamaz");
// Buluttaki bütün durum ve eşitleme planı: günlük anahtar ne gönderilir ne alınır
const yerel = { "gulce.duygu": JSON.stringify(r.kayit), [D.gunlukAnahtar("")]: JSON.stringify({ "2026-12-16": "uzgun" }) };
const plan = B.plan(yerel, {}, {});
eq(plan.push, ["gulce.duygu"], "eşitleme planı yalnız gulce.duygu'yu gönderir");
const plan2 = B.plan(yerel, {}, { [D.gunlukAnahtar("")]: { json: "{}", guncel: 1 } });
ok(!plan2.adopt.includes(D.gunlukAnahtar("")), "buluttan gelse bile günlük anahtar alınmaz");
const bulutJs = oku("shared", "bulut.js");
ok(/SYNC_RE = \/\^gulce\\\.\[A-Za-z0-9\]\+\$\//.test(bulutJs), "bulut.js eşitleme süzgeci beklenen biçimde (değişirse bu testi yeniden düşün)");
const gun = D.gunlukYaz({ "2026-12-01": "mutlu", "2026-12-10": "sakin", "2026-12-15": "kizgin", "2026-12-20": "uzgun", "2026-12-14": "<script>" }, "2026-12-16", "mutlu");
eq(gun, { "2026-12-10": "sakin", "2026-12-15": "kizgin", "2026-12-16": "mutlu" }, "günlük: en çok 7 gün, gelecek ve bozuk değer atılır");
eq(D.gunlukYaz(gun, "2026-12-16", null), { "2026-12-10": "sakin", "2026-12-15": "kizgin" }, "günlük: bugünkü seçim silinir");
const app = oku("duygu", "app.js");
eq((app.match(/localStorage\.setItem\(/g) || []).length, 1, "app.js localStorage'a yalnız bir yerde yazar (günlük seçim)");
ok(/localStorage\.setItem\(GUNLUK_KEY/.test(app) && /var GUNLUK_KEY = D\.gunlukAnahtar\(G\.NS\)/.test(app), "o yer günlük anahtar");
ok(!/G\.store\.set\((?!D\.KEY)/.test(app), "Gulce.store'a yalnız gulce.duygu yazılır");
ok(/G\.store\.set\(D\.KEY, data\)/.test(app) && /D\.oturumEkle\(/.test(app), "gulce.duygu oturumEkle süzgecinden geçer");
ok(!/fetch\((?!"content\/duygular\.json")/.test(app) && !/XMLHttpRequest|sendBeacon|WebSocket/.test(app), "app.js dışarı veri göndermez");
const veliApp = oku("veli", "app.js"), veliHtml = oku("veli", "index.html");
ok(!/duygupusulasi|gunlukOku|gunlukAnahtar/.test(veliApp + veliHtml), "veli ekranı günlük seçimi okumaz");
ok(veliApp.includes('"gulce.duygu"') && /DY\.haftalik\(/.test(veliApp) && veliHtml.includes("../duygu/logic.js") && veliHtml.includes('id="duygu"'), "veli kartı: haftalık sayılar");

// ---------- modules.json, sw.js, sayfa ----------
const reg = JSON.parse(oku("modules.json"));
const sub = reg.subjects.find((s) => s.modules.some((m) => m.id === "duygu"));
const mod = sub && sub.modules.find((m) => m.id === "duygu");
ok(mod && mod.href === "duygu/" && mod.progressKey === D.KEY && mod.daily === false, "modules.json: duygu, gulce.duygu, günlük değil");
ok(sub.title === "Ben ve duygularım", "konu: Ben ve duygularım");
ok(mod.image === "img/moduller/duygu.svg" && existsSync(join(root, mod.image)), "modül görseli");
eq(reg.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ilk beş sıra değişmedi");
ok(reg.homeOrder.includes("duygu"), "homeOrder'da");
const sw = oku("sw.js");
const shell = JSON.parse(sw.match(/var SHELL = (\[[\s\S]*?\]);/)[1]);
const gerekli = ["duygu/", "duygu/index.html", "duygu/app.js", "duygu/logic.js", "duygu/style.css", "duygu/content/duygular.json", "img/moduller/duygu.svg"]
  .concat(D.resimli(IC).map((d) => D.gorselYolu(d)));
for (const f of gerekli) { ok(shell.includes(f), "sw.js SHELL: " + f); ok(f.endsWith("/") || existsSync(join(root, f)), "dosya var: " + f); }
ok(!/mp3/i.test(sw), "sw.js'te mp3 yok");
const swBas = sw.slice(0, sw.indexOf("var VERSION"));
eq((swBas.match(/\*\//g) || []).length, 1, "sw.js başlık yorumunda fazladan */ yok");
ok(!/https?:\/\/(?!(www\.w3\.org|arasaac\.org|creativecommons\.org))/.test(html), "sayfa dış kaynağa bağlanmıyor (künye bağlantıları dışında)");
for (const s of ["../shared/bulut-ayar.js", "../shared/bulut.js", "../shared/gulce.js", "logic.js", "app.js"]) ok(html.includes('src="' + s + '"'), "sayfa yükler: " + s);
ok(/prefers-reduced-motion/.test(app) && /prefers-reduced-motion/.test(oku("duygu", "style.css")), "hareket azaltma tercihi");
ok(/AudioContext/.test(app) && !/new Audio\(|\.mp3|\.ogg|\.wav/.test(app), "ses yalnız Web Audio ve speechSynthesis");
ok(/nAyar = \{[^}]*ses: false/.test(app), "nefes sesi varsayılan kapalı (isteğe bağlı)");

console.log("test-duygu: " + n + " kontrol geçti (" + DY.length + " duygu, " + D.resimli(IC).length + " resimli, " + IC.durumlar.length + " durum)");
