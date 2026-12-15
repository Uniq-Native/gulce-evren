// Nova ile Dersler denetimi: içerik şeması (en az 10 matematik + 10 fen dersi), terim alanları, Kelime Kâşifi grupları,
// araç işleme ve çift tetikleme, kayıt ve sıradaki ders, sayfa düzeni. Kullanım: node scripts/test-dersler.mjs
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dersGruplari, yeniMetin } from "./dersler-kelime.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(import.meta.url);
const D = req(join(root, "dersler/logic.js"));
const read = (f) => readFileSync(join(root, f), "utf8");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.error("HATA: " + msg); } };

/* ---------------- içerik ---------------- */
const icerik = JSON.parse(read("dersler/content/dersler.json"));
const L = icerik.lessons;
ok(icerik.schema === 1 && Array.isArray(L), "dersler.json schema:1 ve lessons[]");
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, EN = /^[A-Za-z][A-Za-z ' -]*$/;
const ids = new Set();
for (const d of L) {
  const w = "ders " + d.id;
  ok(ID.test(d.id || "") && !ids.has(d.id), w + ": id küçük harf/tire ve tekil"); ids.add(d.id);
  ok(d.konu === "math" || d.konu === "science", w + ": konu math ya da science");
  ok(typeof d.baslik === "string" && /^[A-Za-z ]+$/.test(d.baslik), w + ": baslik İngilizce");
  ok(typeof d.baslikTr === "string" && d.baslikTr.length > 2, w + ": baslikTr");
  ok(d.seviye === "G2" || d.seviye === "G3", w + ": seviye G2/G3");
  ok(typeof d.emoji === "string" && d.emoji.length <= 8 && d.emoji.length > 0, w + ": emoji");
  ok(typeof d.standart === "string" && d.standart.length > 3, w + ": standart kodu (Common Core / NGSS)");
  ok(Array.isArray(d.hedefler) && d.hedefler.length >= 2 && d.hedefler.length <= 3 && d.hedefler.every((h) => typeof h === "string" && h.length <= 80 && /^[A-Z]/.test(h)), w + ": 2-3 kısa İngilizce hedef");
  ok(Array.isArray(d.terimler) && d.terimler.length >= 6 && d.terimler.length <= 10, w + ": 6-10 terim");
  const ens = new Set();
  for (const t of d.terimler || []) {
    const tw = w + "/" + t.en;
    ok(EN.test(t.en || "") && t.en.length <= 30, tw + ": en yalnız harf");
    ok(!ens.has(t.en.toLowerCase()), tw + ": derste tekrar"); ens.add(t.en.toLowerCase());
    ok(typeof t.tr === "string" && t.tr && !/[<>]|https?:/.test(t.tr), tw + ": tr gerekli, HTML yok");
    ok(typeof t.ex === "string" && t.ex.split(/\s+/).length <= 14 && !/[<>]/.test(t.ex), tw + ": ex en çok 14 kelime");
    ok(new RegExp("\\b" + t.en.split(" ")[0].replace(/[-']/g, "."), "i").test(t.ex), tw + ": ex terimi içerir");
    ok(t.emoji == null, tw + ": terimde emoji yok (kart görseli kelime/content/gorsel-secim.json'da)");
  }
  ok(Array.isArray(d.ornekler) && d.ornekler.length >= 4 && d.ornekler.length <= 6 && d.ornekler.every((x) => x && x.soru && x.cevap && x.soru.length <= 200 && x.cevap.length <= 200), w + ": 4-6 örnek, cevaplı");
}
const mat = L.filter((d) => d.konu === "math"), fen = L.filter((d) => d.konu === "science");
ok(mat.length >= 10 && fen.length >= 10, "en az 10 matematik ve 10 fen dersi: " + mat.length + "+" + fen.length);
// İstenen konular ve terimler
const terimVar = (id, list) => { const d = L.find((x) => x.id === id); return d && list.every((e) => d.terimler.some((t) => t.en.toLowerCase() === e)); };
const istenen = {
  "place-value": ["ones", "tens", "hundreds"], addition: ["sum", "regroup"], subtraction: ["difference"], multiplication: ["times", "product", "factor", "equal groups", "array"],
  division: ["divide", "quotient", "share equally"], fractions: ["half", "third", "quarter", "numerator", "denominator"], "telling-time": ["o'clock", "half past", "quarter past", "quarter to"],
  money: ["penny", "nickel", "dime", "quarter", "dollar"], measurement: ["inch", "foot", "centimeter", "meter"], shapes: ["triangle", "rectangle", "square", "pentagon", "hexagon", "side", "corner"],
  "comparing-numbers": ["greater than", "less than", "equal to"], "word-problems": ["word problem"], "even-odd": ["even", "odd"],
  plants: ["root", "stem", "leaf", "seed", "sunlight"], habitats: ["habitat"], "life-cycles": ["egg", "larva", "pupa"], "states-of-matter": ["solid", "liquid", "gas", "melt", "freeze"],
  forces: ["push", "pull", "gravity"], magnets: ["attract", "repel"], "weather-seasons": ["season", "weather"], "day-night": ["earth", "spin", "sun"],
  "human-body": ["heart", "lungs", "bones", "muscles"], "water-cycle": ["evaporation", "condensation", "precipitation"]
};
for (const [id, list] of Object.entries(istenen)) ok(terimVar(id, list), "ders ve terimleri var: " + id + " " + list.join(", "));
// Bilinen doğrular (yanlış bilgi girmesin)
const ornekMetni = (id) => L.find((x) => x.id === id).ornekler.map((x) => x.soru + " " + x.cevap).join(" ");
ok(/12 inches/.test(ornekMetni("measurement")) && /100 centimeters/.test(ornekMetni("measurement")), "1 foot = 12 inch, 1 m = 100 cm");
ok(/5 cents/.test(ornekMetni("money")) && /4 quarters/.test(ornekMetni("money")) && /10 pennies/.test(ornekMetni("money")), "para değerleri");
ok(/12 apples: 3 times 4 is 12/.test(ornekMetni("multiplication")) && /4:45/.test(ornekMetni("telling-time")) && /4:15/.test(ornekMetni("telling-time")), "çarpma ve saat örnekleri");
ok(/Egg, larva, pupa, adult/.test(ornekMetni("life-cycles")), "yaşam döngüsü sırası");

/* ---------------- Kelime Kâşifi grupları ---------------- */
const bankMetin = read("kelime/content/kelimeler.json"), bank = JSON.parse(bankMetin);
ok(yeniMetin(bankMetin, dersGruplari(bank, icerik)) === bankMetin, "kelimeler.json ders grupları güncel (node scripts/dersler-kelime.mjs)");
const gruplar = bank.groups.filter((g) => g.source === "nova-ders");
ok(gruplar.length === L.length && gruplar.every((g) => ids.has(g.ders)), "her dersin grubu var");
for (const g of gruplar) {
  const d = L.find((x) => x.id === g.ders);
  ok(g.words.length >= 4, g.id + ": en az 4 kelime");
  ok(g.title === (d.konu === "math" ? "Math words: " : "Science words: ") + d.baslik, g.id + ": başlık");
  ok(g.words.every((w) => w.flux == null && w.emoji == null && d.terimler.some((t) => t.en === w.en && t.tr === w.tr && t.ex === w.ex)), g.id + ": kelimeler dersin terimleri, emoji/flux alanı yok");
}
ok(gruplar.flatMap((g) => g.words).filter((w) => w.cefr).length > 50, "ders kelimelerinde CEFR etiketleri (scripts/cefr-ekle.py)");
// Soyut terimler görselsiz (kurucu kuralı): gorsel-secim.json'da "yok"
{
  const secim = JSON.parse(readFileSync(join(root, "kelime", "content", "gorsel-secim.json"), "utf8"));
  const soyut = ["product", "factor", "quotient", "gravity", "attract", "repel", "sum", "difference", "numerator", "denominator", "evaporation", "force"];
  const ws = gruplar.flatMap((g) => g.words).filter((w) => soyut.includes(w.en));
  ok(ws.length > 0 && ws.every((w) => secim[w.id] && secim[w.id].karar === "yok"), "soyut terimler görselsiz (gorsel-secim.json: yok)");
}

/* ---------------- araçlar ve çift tetikleme ---------------- */
const m = L.find((x) => x.id === "multiplication");
{
  const du = D.yeniDurum(m);
  ok(du.terim === -1 && du.hedefler.length === m.hedefler.length && du.hedefler.every((x) => !x) && !du.bitti, "yeni durum");
  let r = D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "times" } });
  ok(r.etki && r.etki.tur === "terim" && r.etki.index === 1 && r.yanit.scheduling === "SILENT" && du.gorulen[1], "terimi_goster: kart öne çıkar, yanıt SILENT");
  r = D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "Times" } });
  ok(r.etki === null && r.yanit.result === "ok", "aynı terim art arda: etki yok (çift tetikleme)");
  ok(D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "the product" } }).etki.index === 6, "küçük farkla terim bulunur (the product)");
  ok(D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "products" } }).etki === null, "çoğul aynı terim: etki yok");
  ok(D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "factors" } }).etki.index === 5, "çoğul terim bulunur");
  r = D.aracIsle(du, m, { ad: "terimi_goster", args: { en: "banana" } });
  ok(r.etki === null && /Unknown/.test(r.yanit.result) && r.yanit.scheduling === "SILENT", "bilinmeyen terim: etki yok");
  ok(D.aracIsle(du, m, { ad: "terimi_goster", args: {} }).etki === null, "boş terim");
  r = D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: 1 } });
  ok(r.etki && r.etki.tur === "hedef" && r.etki.index === 0 && du.hedefler[0], "hedef_tamam: 1 → ilk hedef");
  ok(D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: 1 } }).etki === null, "aynı hedef iki kez: etki yok");
  ok(D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: "2" } }).etki.index === 1, "index metin de olabilir");
  ok(D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: 0 } }).etki === null && D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: 9 } }).etki === null && D.aracIsle(du, m, { ad: "hedef_tamam", args: { index: "x" } }).etki === null, "geçersiz hedef numarası");
  ok(!D.tamamMi(du) && D.hedefSay(du) === 2, "iki hedef: henüz tamam değil");
  r = D.aracIsle(du, m, { ad: "ders_bitti", args: {} });
  ok(r.etki && r.etki.tur === "bitti" && du.bitti && D.tamamMi(du), "ders_bitti: kutlama");
  ok(D.aracIsle(du, m, { ad: "ders_bitti" }).etki === null, "ikinci ders_bitti: etki yok (çift tetikleme)");
  ok(D.aracIsle(du, m, { ad: "sonraki_sayfa" }).etki === null && D.aracIsle(null, m, { ad: "ders_bitti" }).etki === null, "bilinmeyen araç ve durumsuz çağrı zararsız");
  const du2 = D.yeniDurum(m);
  m.hedefler.forEach((_, i) => D.aracIsle(du2, m, { ad: "hedef_tamam", args: { index: i + 1 } }));
  ok(D.tamamMi(du2) && !du2.bitti, "bütün hedefler işaretlenince de ders tamam");
}

/* ---------------- kayıt, yıldız, sıradaki ders ---------------- */
{
  const k = D.oku(null);
  ok(k.sessions.length === 0 && Object.keys(k.dersler).length === 0 && k.sekme === "math", "boş kayıt");
  ok(D.oku({ sessions: [null, { date: "x" }], dersler: { a: 5 }, sekme: "science" }).sessions.length === 0 && D.oku({ dersler: { a: 5 } }).dersler.a === undefined && D.oku({ sekme: "science" }).sekme === "science", "bozuk kayıt ayıklanır");
  const sir1 = D.siradaki(L, k);
  ok(sir1 && sir1.id === mat[0].id, "hiç ders yokken sıradaki: ilk matematik dersi");
  const du = D.yeniDurum(m); D.aracIsle(du, m, { ad: "ders_bitti" });
  const o = D.oturumKaydet(k, m, du, { date: "2026-12-12", time: "17:00", secs: 410, t: 111 });
  ok(o.tamam && o.ders === "multiplication" && o.konu === "math" && o.secs === 410 && o.hedef === 0 && o.hedefSayisi === 3 && o.t === 111, "oturum kaydı");
  ok(D.bittiMi(k, "multiplication") && k.dersler.multiplication.tarih === "2026-12-12" && k.dersler.multiplication.yildiz === 1 && k.dersler.multiplication.sayi === 1, "ders tamam, tarih, yıldız 1");
  ok(D.ilerleme(L, k).math.tamam === 1 && D.ilerleme(L, k).science.tamam === 0 && D.ilerleme(L, k).math.toplam === mat.length, "konu ilerlemesi");
  ok(D.siradaki(L, k).konu === "science" && D.siradaki(L, k).id === fen[0].id, "sıradaki ders en az bitirilen konudan (fen)");
  D.analizIsle(k, 111, { ders: { dogruCevap: 4, soruSayisi: 5 } });
  ok(o.dogru === 4 && o.soru === 5 && k.dersler.multiplication.dogru === 4 && k.dersler.multiplication.yildiz === 2, "analiz: doğru/soru ve yıldız");
  ok(D.analizIsle(k, 999, { ders: {} }) === null, "bilinmeyen oturum");
  D.analizIsle(k, 111, { ders: { dogruCevap: 90, soruSayisi: 70 } });
  ok(o.soru === 50 && o.dogru === 50, "doğru ≤ soru ≤ 50");
  // yarım ders
  const p = L.find((x) => x.id === "plants");
  const yarim = D.oturumKaydet(k, p, D.yeniDurum(p), { date: "2026-12-12", secs: 90 });
  ok(!yarim.tamam && !D.bittiMi(k, "plants"), "yarım ders bitmiş sayılmaz");
  ok(D.yildiz(3, 3, 5, 5) === 3 && D.yildiz(1, 3, 1, 5) === 1 && D.yildiz(3, 3, 0, 0) === 2, "yıldız kuralı");
  // hepsi bitince: en az yıldızlı
  const hepsi = { dersler: Object.fromEntries(L.map((d, i) => [d.id, { tamam: true, yildiz: d.id === "magnets" ? 1 : 3, tarih: "2026-12-0" + (1 + (i % 9)) }])) };
  ok(D.siradaki(L, hepsi).id === "magnets", "hepsi bitince en az yıldızlı ders");
  ok(D.siradaki([], null) === null, "ders yoksa öneri yok");
}

/* ---------------- sayfa ve bağlantılar ---------------- */
const app = read("dersler/app.js"), html = read("dersler/index.html"), css = read("dersler/style.css");
ok(!/localStorage/.test(app) && /G\.store\.set\(D\.KEY/.test(app), "kayıt Gulce.store ile (localStorage'a doğrudan yazmaz)");
ok(/GulceKapsul\.olustur\(/.test(app) && !/new C\.Oturum/.test(app) && !/getUserMedia/.test(app) && !/visibilitychange/.test(app), "oturum motoru konusma/oturum.js (kod kopyası yok)");
ok(/T\.dersTalimati\(/.test(app) && /T\.dersAraclari\(\)/.test(app) && /T\.dersBasNotu\(/.test(app) && /dersHafizasi/.test(app), "ders talimatı, araçlar ve açılış notu");
ok(/D\.aracIsle\(/.test(app) && /arac: aracCagrisi/.test(app) && /K\.bitir\("bitti"\)/.test(app) && /caliyor\(\)/.test(app), "araçlar istemcide işlenir; ders_bitti sözü bitince kapatır");
ok(/function dersAc\(d\)[\s\S]*?novaBaslat\(\);\s*\}/.test(app) && /addEventListener\("click", function \(\) \{ dersAc\(d\); \}\)/.test(app), "ders kartına dokununca Nova aynı dokunuşta başlar");
ok(/K\.analizGonder\(s, m, \{ tur: "ders"/.test(app) && /meta\.secs >= 60/.test(app) && /D\.analizIsle\(/.test(app), "1 dk'dan uzun ders analize tur:\"ders\" ile gider");
ok(/T\.NOT\.dersSure/.test(app) && /8 \* 60 \* 1000/.test(app), "8 dk dolunca toparlama notu");
ok(/veda: T\.NOT\.dersVeda, sessiz: T\.NOT\.sessiz/.test(app), "veda ve sessizlik notları oturum motoruna");
ok(/Nova geliyor/.test(app) && /novaEngeli/.test(app), "Nova geliyor… ve gelemezse not");
const sir = ["bulut-ayar.js", "shared/bulut.js", "shared/gulce.js", "shared/nova.js", "konusma/canli.js", "konusma/talimat.js", "konusma/oturum.js", 'src="logic.js"', 'src="app.js"'].map((x) => html.indexOf(x));
ok(sir.every((x, i) => x > 0 && (i === 0 || x > sir[i - 1])), "betik sırası");
for (const id of ["secim", "ders", "siradaki", "sekmeMath", "sekmeScience", "kartlar", "terimler", "hedefler", "soz", "novaBar", "bitirBtn", "party", "homeLink"]) ok(html.includes('id="' + id + '"'), "sayfada #" + id);
ok(/id="ders" class="screen fit"/.test(html), "ders ekranı sığar (fit)");
ok(/id="secim" class="screen fit on"/.test(html) && /class="kartlar kay"/.test(html), "ders seçimi sığar (fit), yalnız kartlar kendi kutusunda kayar (sayfa kaymaz)");
ok(/worklet: "\.\.\/konusma\/ses-worklet\.js"/.test(app), "ses işçisi konusma/'dan");
ok(/min-aspect-ratio: 1\/1/.test(css) && /max-aspect-ratio: 1\/1/.test(css), "yatay ve dikey düzen");
const reg = JSON.parse(read("modules.json"));
const mod = reg.subjects.flatMap((s) => s.modules).find((x) => x.id === "dersler");
ok(mod && mod.href === "dersler/" && mod.progressKey === "gulce.dersler" && mod.daily === false && mod.title === "Nova ile Dersler" && mod.image === "img/moduller/dersler.svg", "modules.json kaydı");
ok(reg.homeOrder[0] === "konusma" && reg.homeOrder[1] === "dersler", "ana sayfada konusma'dan hemen sonra (2. sıra)");
ok(/^<svg[\s\S]*viewBox="0 0 256 256"[\s\S]*<\/svg>\s*$/.test(read("img/moduller/dersler.svg")), "modül görseli SVG");
const sw = read("sw.js");
ok(Number(/gulce-v(\d+)/.exec(sw)[1]) >= 31, "sw.js VERSION artırıldı");
for (const f of ["dersler/", "dersler/index.html", "dersler/app.js", "dersler/logic.js", "dersler/style.css", "dersler/content/dersler.json", "img/moduller/dersler.svg"]) {
  ok(sw.includes('"' + f + '"'), "sw.js SHELL: " + f);
  if (!f.endsWith("/")) ok(existsSync(join(root, f)), "dosya var: " + f);
}
ok(/^\/\*[\s\S]*?\*\/\s*var VERSION =/.test(sw), "sw.js baş yorumu tek parça");
const veli = read("veli/app.js"), veliHtml = read("veli/index.html");
ok(/renderDersler\(/.test(veli) && veliHtml.includes('id="dersler"') && veliHtml.includes("../dersler/logic.js") && /Nova ile Dersler/.test(veliHtml), "veli ekranında Nova ile Dersler bölümü");
ok(/"gulce\.dersler"/.test(read("veli/hafta.js")), "haftalık özette dersler");
const readme = read("README.md");
ok(/corestandards\.org/.test(readme) && /nextgenscience\.org/.test(readme) && /Nova ile Dersler/.test(readme), "README: kaynaklar (Common Core, NGSS)");
ok(read(".github/workflows/kontrol.yml").includes("node scripts/test-dersler.mjs"), "CI'da test-dersler");

/* ---------------- Deneyle: PhET simülasyonları (dersler/content/deneyler.json, dersler/phet/) ---------------- */
const dny = JSON.parse(read("dersler/content/deneyler.json"));
ok(dny.schema === 1 && Array.isArray(dny.sims) && dny.sims.length >= 6 && dny.sims.length <= 12, "deneyler.json: 6-12 sim");
ok(dny.attribution === "Simulation by PhET Interactive Simulations, University of Colorado Boulder, licensed under CC BY 4.0 (https://phet.colorado.edu)", "PhET'in istediği künye metni aynen");
ok(dny.license && dny.license.name === "CC BY 4.0" && dny.license.url === "https://creativecommons.org/licenses/by/4.0/" && /phet\.colorado\.edu\/en\/licensing\/html/.test(dny.license.terms), "lisans CC BY 4.0 ve PhET lisans sayfası");
ok(typeof dny.changesTr === "string" && /izleme/.test(dny.changesTr) && typeof dny.changes === "string", "değişiklikler künyede (CC BY 4.0)");
const simIds = new Set(), simDersleri = new Set();
let simBayt = 0;
const shellListesi = /var SHELL = \[([\s\S]*?)\];/.exec(sw)[1];
for (const x of dny.sims) {
  const w = "sim " + x.id;
  ok(/^[a-z]+(-[a-z]+)*$/.test(x.id || "") && !simIds.has(x.id), w + ": id tekil"); simIds.add(x.id);
  ok(x.license === "CC BY 4.0", w + ": lisans CC BY 4.0 (NC/ND yok)");
  ok(/^\d{4}-\d\d-\d\d$/.test(x.published || "") && x.published < "2026-03-29", w + ": yayın 29 Mart 2026'dan önce (CC BY 4.0 olan tarihsel sürüm): " + x.published);
  ok(/^\d+\.\d+\.\d+$/.test(x.version || ""), w + ": sürüm");
  ok(x.file === "phet/" + x.id + "_en.html", w + ": dosya phet/<id>_en.html");
  ok(x.sourceUrl === "https://phet.colorado.edu/sims/html/" + x.id + "/" + x.version + "/" + x.id + "_en.html", w + ": kaynak sürümlü PhET adresi");
  ok(/^[0-9a-f]{64}$/.test(x.sha256Original || ""), w + ": orijinal dosyanın SHA-256'sı");
  ok(typeof x.title === "string" && x.title && typeof x.titleTr === "string" && x.titleTr, w + ": adlar");
  ok(typeof x.nova === "string" && x.nova.length > 20 && x.nova.length <= 200 && !/[<>]/.test(x.nova), w + ": Nova notu kısa");
  ok(Array.isArray(x.lessons) && x.lessons.length >= 1 && x.lessons.every((id) => ids.has(id) && !simDersleri.has(id)), w + ": dersler var, her derse tek sim");
  (x.lessons || []).forEach((id) => simDersleri.add(id));
  const f = join(root, "dersler", x.file || "-");
  if (!existsSync(f)) { ok(false, w + ": dosya yok " + x.file); continue; }
  const h = readFileSync(f, "utf8");
  simBayt += Buffer.byteLength(h);
  ok(Buffer.byteLength(h) === x.bytes, w + ": bytes alanı dosyayla aynı");
  ok(h.includes("phet.chipper.version = '" + x.version + "'") && h.includes("phet.chipper.buildTimestamp = '" + x.published + " "), w + ": dosyadaki sürüm ve derleme tarihi katalogla aynı");
  ok(!/yotta\/immediate\.gif|googletagmanager\.com|google-analytics\.com\/analytics|cloudflareinsights/.test(h), w + ": izleme betiği yok");
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(h);
  ok(csp && /default-src 'none'/.test(csp[1]) && /connect-src 'self' data: blob:;/.test(csp[1]) && /img-src 'self' data: blob:;/.test(csp[1]) && !/https?:/.test(csp[1]) && h.indexOf(csp[0]) < 1024, w + ": dış isteği engelleyen CSP başta");
  ok(/<meta charset="utf-8"\s*\/?>/.test(h.slice(0, 1024)), w + ": charset ilk 1024 baytta");
  ok(!/^<<<<<<<|^=======$|^>>>>>>>/m.test(h), w + ": derleme artığı yok");
  ok(!shellListesi.includes(x.id + "_en.html"), w + ": SHELL'de değil (açılınca önbelleğe girer)");
}
ok(["fractions", "states-of-matter", "forces", "magnets", "multiplication"].every((id) => simDersleri.has(id)), "temel dersler simle eşli");
ok(simBayt < 30 * 1048576, "simler toplamı 30 MB'tan küçük: " + (simBayt / 1048576).toFixed(1) + " MB");
{
  const { readdirSync } = req("node:fs");
  const fazla = readdirSync(join(root, "dersler/phet")).filter((f) => !dny.sims.some((x) => x.file === "phet/" + f));
  ok(fazla.length === 0, "dersler/phet'te katalogda olmayan dosya yok: " + fazla.join(", "));
}
ok(sw.includes('"dersler/content/deneyler.json"'), "sw.js SHELL: deneyler.json");
ok(/\\\/dersler\\\/phet\\\/\[a-z-\]\+_en\\\.html\$\/\.test\(path\)/.test(sw) && /anahtar\.search = ""/.test(sw), "sw.js: simler ilk açılışta önbelleğe (sorgusuz anahtar)");
ok(/id="deneyleBtn"/.test(html) && /id="deney" [^>]*hidden/.test(html) && !/id="deneyGeri"/.test(html) && /id="deneyKunye"/.test(html), "sayfada Deneyle düğmesi, tam ekran katman, künye (geri üst şeritte)");
ok(/<iframe id="deneyCerceve"[^>]*sandbox="allow-scripts allow-same-origin"/.test(html) && !/allow-popups|allow-top-navigation/.test(html), "iframe açılır pencere ve üst gezinme izni yok");
ok(/fetch\("content\/deneyler\.json"/.test(app) && /sim\.file \+ "\?yotta=false"/.test(app) && /cloneNode\(false\)/.test(app) && /deneyler\.attribution/.test(app), "sim yerelden, künyeyle açılır");
ok(/Geri\.ayarla\("Ders", deneyKapat, 2\)/.test(app) && /if \(ders\) dersGeri\(\)/.test(app) && /"about:blank"/.test(app), "geri (düğme ve tuş) simi kapatır, ders açık kalır; kapanınca sim durur");
ok(/if \(novaAktif\(\)\) K\.bilgi\("Note: "/.test(app), "Nova açıksa sim notu sessiz bağlam olarak gider");
ok(/PhET/.test(readme) && readme.includes(dny.attribution) && /phet-indir\.py/.test(readme), "README: PhET künyesi, lisans ve betik");

if (fails) { console.error(fails + " / " + checks + " kontrol başarısız"); process.exit(1); }
console.log("Nova ile Dersler: " + mat.length + " matematik + " + fen.length + " fen dersi, " + dny.sims.length + " PhET simi (" + (simBayt / 1048576).toFixed(1) + " MB); " + checks + " kontrol geçti");
