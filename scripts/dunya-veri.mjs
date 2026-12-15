// Dünya Kâşifi verisini üretir: dunya/content/harita.json (ülke yolları) ve dunya/bayrak/*.svg (yalnız kullanılan bayraklar).
// Kullanım: node scripts/dunya-veri.mjs            (harita + bayraklar)
//           node scripts/dunya-veri.mjs harita     (yalnız harita)
//           node scripts/dunya-veri.mjs bayrak     (yalnız bayraklar)
//           node scripts/dunya-veri.mjs turkiye    (yalnız Türkiye illeri: dunya/content/turkiye.json, Keşfet'in Türkiye katmanı)
// Ham veri depoya girmez; $DUNYA_HAM (yoksa sistemin geçici klasörü/dunya-ham) altına bir kez indirilir.
//
// Harita: Natural Earth 1:10m Admin 0 Countries, Türkiye bakış açısı (ne_10m_admin_0_countries_tur, sürüm v5.1.2, kamu malı;
//   https://www.naturalearthdata.com/about/terms-of-use/). Türkiye bakış açısında KKTC ayrı ülkedir, Somaliland Somali'nin içindedir.
//   Ülkeler dunya/content/ulkeler.json'daki a3 kodlarıyla eşlenir; listede olmayan kara parçaları (küçük adalar, Bir Tawil vb.)
//   "diger" katmanına girer. Hong Kong ve Makao Çin'e, Guantanamo Küba'ya, İngiliz üsleri Güney Kıbrıs'a katılır.
//   İzdüşüm Natural Earth I (dunya/logic.js ile aynı formül). Sadeleştirme: komşu ülkelerin ortak sınırları aynı noktalarda
//   bölünüp her parça bir kez Douglas-Peucker ile sadeleştirilir; böylece sınırlarda boşluk ya da üst üste binme olmaz.
// Bayraklar: flag-icons v7.8.0 (MIT, https://github.com/lipis/flag-icons), 4x3 SVG. flag-icons'ta KKTC bayrağı yok;
//   onu resmî bayrağın geometrisiyle bu betik çizer (dunya/bayrak/kktc.svg).
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const L = require(join(root, "dunya", "logic.js"));
const veri = JSON.parse(readFileSync(join(root, "dunya", "content", "ulkeler.json"), "utf8"));
const HAM = process.env.DUNYA_HAM || join(tmpdir(), "dunya-ham");
const NE_SURUM = "v5.1.2";
const NE_URL = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${NE_SURUM}/geojson/ne_10m_admin_0_countries_tur.geojson`;
const NE1_URL = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${NE_SURUM}/geojson/ne_10m_admin_1_states_provinces.geojson`;
const FI_SURUM = "v7.8.0";
const FI_URL = (id) => `https://raw.githubusercontent.com/lipis/flag-icons/${FI_SURUM}/flags/4x3/${id}.svg`;
const FI_LISANS = `https://raw.githubusercontent.com/lipis/flag-icons/${FI_SURUM}/LICENSE`;

const GENISLIK = 10000;          // harita birimi: x 0..10000
const TOLERANS = 3.2;            // Douglas-Peucker, harita birimi (1000 piksellik haritada 0,32 px)
const EN_KUCUK_ALAN = 60;        // bundan küçük halkalar (adacıklar) düşer; ülkenin en büyük parçası hep kalır
const KATILIR = { HKG: "CHN", MAC: "CHN", USG: "CUB", ESB: "CYP", WSB: "CYP" };

async function indir(url, hedef) {
  if (existsSync(hedef) && statSync(hedef).size > 0) return readFileSync(hedef);
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " → " + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  mkdirSync(dirname(hedef), { recursive: true });
  writeFileSync(hedef, b);
  return b;
}

/* Halkaları komşu sınırları ortak tutarak sadeleştirir: her halkaya sade (noktalar) ve alan yazar.
   Komşu halkaların ortak sınırları aynı noktalarda bölünür, her yay bir kez Douglas-Peucker ile sadeleşir. */
function sadelestir(halkalar, TOL) {
  // ortak noktalar: nokta → hangi halkalarda
  const key = (p) => p[0] + "," + p[1];
  const kim = new Map();
  halkalar.forEach((h, hi) => { for (const p of h.pts) { const k = key(p); let s = kim.get(k); if (!s) kim.set(k, (s = new Set())); s.add(hi); } });
  const imza = (p) => [...kim.get(key(p))].sort((a, b) => a - b).join(",");

  const onbellek = new Map();
  function dp(pts) {
    const n = pts.length; if (n <= 2) return pts.slice();
    const tut = new Uint8Array(n); tut[0] = tut[n - 1] = 1;
    const yigin = [[0, n - 1]];
    while (yigin.length) {
      const [a, b] = yigin.pop();
      const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, uz = Math.hypot(dx, dy);
      let enUzak = -1, idx = -1;
      for (let i = a + 1; i < b; i++) {
        const [px, py] = pts[i];
        const d = uz === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / uz;
        if (d > enUzak) { enUzak = d; idx = i; }
      }
      if (enUzak > TOL) { tut[idx] = 1; yigin.push([a, idx], [idx, b]); }
    }
    return pts.filter((_, i) => tut[i]);
  }
  /* Bir yayı yönünden bağımsız sadeleştir: komşu ülke aynı yayı ters yönde gezse de aynı noktalar kalır */
  function yaySade(yay) {
    const ilk = key(yay[0]), son = key(yay[yay.length - 1]);
    let ters = ilk > son;
    if (ilk === son && yay.length > 2) ters = key(yay[1]) > key(yay[yay.length - 2]);
    const kanon = ters ? yay.slice().reverse() : yay;
    const k = kanon.length + "|" + kanon.map(key).join(";");
    let s = onbellek.get(k);
    if (!s) { s = dp(kanon); onbellek.set(k, s); }
    return ters ? s.slice().reverse() : s;
  }

  const alan = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(a / 2); };
  for (const h of halkalar) {
    const n = h.pts.length, im = h.pts.map(imza);
    let kes = [];
    for (let i = 0; i < n; i++) if (im[i] !== im[(i + n - 1) % n] || im[i] !== im[(i + 1) % n] || im[i].split(",").length > 2) kes.push(i);
    if (!kes.length) {   // ortak sınırı olmayan ya da bütünüyle ortak halka: en küçük anahtarlı noktadan başla
      let m = 0; for (let i = 1; i < n; i++) if (key(h.pts[i]) < key(h.pts[m])) m = i;
      kes = [m];
    }
    const out = [];
    for (let j = 0; j < kes.length; j++) {
      const a = kes[j], b = kes[(j + 1) % kes.length];
      const yay = [];
      for (let i = a; ; i = (i + 1) % n) { yay.push(h.pts[i]); if (i === b && yay.length > 1) break; if (kes.length === 1 && yay.length > n) break; }
      const s = yaySade(yay);
      for (let i = 0; i < s.length - 1; i++) out.push(s[i]);
    }
    h.sade = out;
    h.alan = out.length >= 3 ? alan(out) : 0;
  }

}

/* ---------------- harita ---------------- */
async function haritaUret() {
  const g = JSON.parse((await indir(NE_URL, join(HAM, `ne_10m_admin_0_countries_tur-${NE_SURUM}.geojson`))).toString("utf8"));
  const a3id = {};
  for (const u of veri.ulkeler) a3id[u.a3] = u.id;
  const olcek = GENISLIK / (2 * L.izdusum(180, 0)[0]);
  const meta = { olcek, x0: GENISLIK / 2, y0: olcek * L.izdusum(0, 90)[1] };
  const yukseklik = Math.round(2 * meta.y0);
  const P = (lon, lat) => { const p = L.haritaya(meta, lon, lat); return [Math.round(p[0]), Math.round(p[1])]; };

  // halkalar: { id, dis: bool, poly: polygonNo, pts: [[x,y],...] } (kapanış noktası yok)
  const halkalar = [];
  let polyNo = 0;
  const bulunan = new Set();
  for (const f of g.features) {
    const a3 = f.properties.ADM0_A3;
    const id = a3id[KATILIR[a3] || a3] || "diger";
    if (id !== "diger") bulunan.add(id);
    const geo = f.geometry;
    const polys = geo.type === "Polygon" ? [geo.coordinates] : geo.type === "MultiPolygon" ? geo.coordinates : [];
    for (const poly of polys) {
      polyNo++;
      poly.forEach((ring, ri) => {
        const pts = [];
        for (const [lon, lat] of ring) {
          const p = P(lon, lat), s = pts[pts.length - 1];
          if (!s || s[0] !== p[0] || s[1] !== p[1]) pts.push(p);
        }
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        if (pts.length >= 3) halkalar.push({ id, dis: ri === 0, poly: polyNo, pts });
      });
    }
  }
  const eksik = veri.ulkeler.filter((u) => !bulunan.has(u.id)).map((u) => u.id);
  if (eksik.length) throw new Error("haritada bulunamayan ülkeler: " + eksik.join(", "));

  sadelestir(halkalar, TOLERANS);

  // ülkenin en büyük dış halkası hep kalır
  const enBuyuk = {};
  for (const h of halkalar) if (h.dis && (!enBuyuk[h.id] || h.alan > enBuyuk[h.id].alan)) enBuyuk[h.id] = h;
  const disKaldi = new Set();
  const kalan = halkalar.filter((h) => {
    if (h.sade.length < 3) return false;
    if (h.dis) { const ok = h === enBuyuk[h.id] || h.alan >= EN_KUCUK_ALAN; if (ok) disKaldi.add(h.poly); return ok; }
    return h.alan >= EN_KUCUK_ALAN;
  }).filter((h) => h.dis || disKaldi.has(h.poly));

  const yollar = {}, kutular = {};
  for (const h of kalan) {
    let d = "", [px, py] = h.sade[0];
    d += "M" + px + " " + py + "l";
    const parca = [];
    for (let i = 1; i < h.sade.length; i++) { const [x, y] = h.sade[i]; parca.push((x - px) + " " + (y - py)); px = x; py = y; }
    d += parca.join(" ").replace(/ -/g, "-") + "z";
    yollar[h.id] = (yollar[h.id] || "") + d;
    const k = kutular[h.id] || (kutular[h.id] = [Infinity, Infinity, -Infinity, -Infinity]);
    for (const [x, y] of h.sade) { if (x < k[0]) k[0] = x; if (y < k[1]) k[1] = y; if (x > k[2]) k[2] = x; if (y > k[3]) k[3] = y; }
  }
  const sirali = {};
  for (const id of Object.keys(yollar).sort((a, b) => (a === "diger") - (b === "diger") || a.localeCompare(b))) sirali[id] = yollar[id];
  const cikti = {
    schema: 1,
    kaynak: `Natural Earth 1:10m Admin 0 Countries, Türkiye bakış açısı (${NE_SURUM}), kamu malı. scripts/dunya-veri.mjs ile sadeleştirildi.`,
    genislik: GENISLIK, yukseklik,
    olcek: Math.round(meta.olcek * 1e6) / 1e6, x0: meta.x0, y0: Math.round(meta.y0 * 1e6) / 1e6,
    kutular, yollar: sirali
  };
  const yol = join(root, "dunya", "content", "harita.json");
  writeFileSync(yol, JSON.stringify(cikti) + "\n");
  const nokta = kalan.reduce((a, h) => a + h.sade.length, 0);
  console.log(`harita.json: ${Object.keys(yollar).length} yol, ${kalan.length} halka, ${nokta} nokta, ${(statSync(yol).size / 1024).toFixed(0)} KB`);
}

/* ---------------- Türkiye illeri (Keşfet: 7 bölge) ---------------- */
// Natural Earth 1:10m Admin 1 States, Provinces (v5.1.2, kamu malı): Türkiye'nin 81 ili, ISO 3166-2 koduyla (TR-01 … TR-81).
// İl adları ve bölgeleri NE'den değil dunya/content/kesfet.json'dan gelir (plaka koduyla eşlenir). Koordinatlar dünya haritasının
// biriminde, 10 ile çarpılıp tam sayıya yuvarlanır (SVG'de scale(0.1)); Türkiye yakınlaştırılınca ayrıntı yetsin diye.
const TR_CARPAN = 10, TR_TOLERANS = 4, TR_EN_KUCUK_ALAN = 40;
async function turkiyeUret() {
  const g = JSON.parse((await indir(NE1_URL, join(HAM, `ne_10m_admin_1_states_provinces-${NE_SURUM}.geojson`))).toString("utf8"));
  const kesfet = JSON.parse(readFileSync(join(root, "dunya", "content", "kesfet.json"), "utf8"));
  const harita = JSON.parse(readFileSync(join(root, "dunya", "content", "harita.json"), "utf8"));
  const P = (lon, lat) => { const p = L.haritaya(harita, lon, lat); return [Math.round(p[0] * TR_CARPAN), Math.round(p[1] * TR_CARPAN)]; };
  const halkalar = [];
  let polyNo = 0;
  const bulunan = new Set();
  for (const f of g.features) {
    if (f.properties.adm0_a3 !== "TUR") continue;
    const m = /^TR-(\d\d)$/.exec(f.properties.iso_3166_2 || "");
    if (!m || !kesfet.iller[m[1]]) throw new Error("bilinmeyen il: " + f.properties.iso_3166_2);
    const id = m[1]; bulunan.add(id);
    const geo = f.geometry;
    const polys = geo.type === "Polygon" ? [geo.coordinates] : geo.type === "MultiPolygon" ? geo.coordinates : [];
    for (const poly of polys) {
      polyNo++;
      poly.forEach((ring, ri) => {
        const pts = [];
        for (const [lon, lat] of ring) { const p = P(lon, lat), s = pts[pts.length - 1]; if (!s || s[0] !== p[0] || s[1] !== p[1]) pts.push(p); }
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        if (pts.length >= 3) halkalar.push({ id, dis: ri === 0, poly: polyNo, pts });
      });
    }
  }
  const eksik = Object.keys(kesfet.iller).filter((id) => !bulunan.has(id));
  if (eksik.length) throw new Error("haritada bulunamayan iller: " + eksik.join(", "));
  sadelestir(halkalar, TR_TOLERANS);
  const enBuyuk = {};
  for (const h of halkalar) if (h.dis && (!enBuyuk[h.id] || h.alan > enBuyuk[h.id].alan)) enBuyuk[h.id] = h;
  const disKaldi = new Set();
  const kalan = halkalar.filter((h) => {
    if (h.sade.length < 3) return false;
    if (h.dis) { const ok = h === enBuyuk[h.id] || h.alan >= TR_EN_KUCUK_ALAN; if (ok) disKaldi.add(h.poly); return ok; }
    return h.alan >= TR_EN_KUCUK_ALAN;
  }).filter((h) => h.dis || disKaldi.has(h.poly));
  const yollar = {}, kutu = [Infinity, Infinity, -Infinity, -Infinity];
  for (const h of kalan) {
    let [px, py] = h.sade[0];
    let d = "M" + px + " " + py + "l";
    const parca = [];
    for (let i = 1; i < h.sade.length; i++) { const [x, y] = h.sade[i]; parca.push((x - px) + " " + (y - py)); px = x; py = y; }
    yollar[h.id] = (yollar[h.id] || "") + d + parca.join(" ").replace(/ -/g, "-") + "z";
    for (const [x, y] of h.sade) { if (x < kutu[0]) kutu[0] = x; if (y < kutu[1]) kutu[1] = y; if (x > kutu[2]) kutu[2] = x; if (y > kutu[3]) kutu[3] = y; }
  }
  const sirali = {};
  for (const id of Object.keys(yollar).sort()) sirali[id] = yollar[id];
  const cikti = {
    schema: 1,
    kaynak: `Natural Earth 1:10m Admin 1 States, Provinces (${NE_SURUM}), kamu malı. scripts/dunya-veri.mjs turkiye ile sadeleştirildi.`,
    carpan: TR_CARPAN,
    kutu: kutu.map((v) => Math.round(v / TR_CARPAN * 10) / 10),
    yollar: sirali
  };
  const yol = join(root, "dunya", "content", "turkiye.json");
  writeFileSync(yol, JSON.stringify(cikti) + "\n");
  const nokta = kalan.reduce((a, h) => a + h.sade.length, 0);
  console.log(`turkiye.json: ${Object.keys(yollar).length} il, ${kalan.length} halka, ${nokta} nokta, ${(statSync(yol).size / 1024).toFixed(0)} KB`);
}

/* ---------------- bayraklar ---------------- */
// KKTC bayrağı: beyaz zemin, üstte ve altta kırmızı birer şerit, ortada kırmızı ay yıldız (3:2 bayrak 4:3 kutuya ortalanır).
const KKTC = `<svg xmlns="http://www.w3.org/2000/svg" id="flag-kktc" viewBox="50 0 800 600">
  <path fill="#fff" d="M0 0h900v600H0z"/>
  <path fill="#e30a17" d="M0 60h900v60H0zm0 420h900v60H0z"/>
  <circle cx="300" cy="300" r="150" fill="#e30a17"/>
  <circle cx="337.5" cy="300" r="120" fill="#fff"/>
  <path fill="#e30a17" d="m417.5 300 135.7-44.1-83.9 115.4V228.7l83.9 115.4z"/>
</svg>
`;
async function bayrakUret() {
  const klasor = join(root, "dunya", "bayrak");
  mkdirSync(klasor, { recursive: true });
  let toplam = 0, n = 0;
  for (const u of veri.ulkeler) {
    if (!(u.kademe >= 1)) continue;
    const hedef = join(klasor, u.id + ".svg");
    if (u.id === "kktc") writeFileSync(hedef, KKTC);
    else {
      const b = await indir(FI_URL(u.id), join(HAM, "flag-icons-" + FI_SURUM, u.id + ".svg"));
      writeFileSync(hedef, b.toString("utf8").replace(/\r\n/g, "\n"));
    }
    toplam += statSync(hedef).size; n++;
  }
  const lisans = await indir(FI_LISANS, join(HAM, "flag-icons-" + FI_SURUM, "LICENSE"));
  writeFileSync(join(klasor, "LICENSE-flag-icons.txt"),
    `Bu klasördeki bayraklar (kktc.svg dışında) flag-icons ${FI_SURUM} paketindendir: https://github.com/lipis/flag-icons\n` +
    "kktc.svg, KKTC'nin resmî bayrağının geometrisiyle scripts/dunya-veri.mjs tarafından çizildi.\n\n" + lisans.toString("utf8"));
  console.log(`bayraklar: ${n} dosya, ${(toplam / 1024).toFixed(0)} KB`);
}

const is = process.argv[2];
if (!is || is === "harita") await haritaUret();
if (!is || is === "bayrak") await bayrakUret();
if (!is || is === "turkiye") await turkiyeUret();
