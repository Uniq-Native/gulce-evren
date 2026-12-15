// Ekran açık kalsın (shared/uyanik.js): her sayfa yükler, SHELL'de, kilit mantığı sahte wakeLock ile denetlenir.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0;
function ok(c, m) { n++; if (!c) { fail++; console.error("HATA: " + m); } }

const sayfalar = ["index.html"].concat(readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "public" && d.name !== "node_modules" && existsSync(join(root, d.name, "index.html")))
  .map((d) => d.name + "/index.html"));
for (const p of sayfalar) {
  const s = readFileSync(join(root, p), "utf8");
  if (!/<script/.test(s)) continue;
  ok(s.includes('shared/uyanik.js"'), p + ": shared/uyanik.js yüklenmeli");
}
ok(readFileSync(join(root, "sw.js"), "utf8").includes('"shared/uyanik.js"'), "sw.js SHELL shared/uyanik.js içermeli");

// Sahte ortam
const src = readFileSync(join(root, "shared/uyanik.js"), "utf8");
function ortam() {
  const dinle = {}, aralik = [];
  const e = { istek: 0, birak: 0, simdi: 1000 };
  const doc = { visibilityState: "visible", addEventListener: (t, f) => { (dinle[t] = dinle[t] || []).push(f); } };
  const nav = { wakeLock: { request: () => { e.istek++; const l = { _r: [], addEventListener: (t, f) => l._r.push(f), release: () => { e.birak++; l._r.forEach((f) => f()); return Promise.resolve(); } }; return Promise.resolve(l); } } };
  const win = { navigator: nav, document: doc, setInterval: (f) => aralik.push(f) };
  const DateS = { now: () => e.simdi };
  new Function("window", "Date", src.replace(/typeof window !== "undefined" \? window : this/, "window"))(win, DateS);
  e.at = (t) => (dinle[t] || []).forEach((f) => f());
  e.tik = () => aralik.forEach((f) => f());
  e.doc = doc; e.win = win;
  return e;
}
const bekle = () => new Promise((r) => setTimeout(r, 0));
const e = ortam();
await bekle();
ok(e.istek === 1, "açılışta kilit alınır");
e.at("pointerdown"); await bekle();
ok(e.istek === 1, "kilit varken yeniden istenmez");
e.simdi += 11 * 60 * 1000; e.tik(); await bekle();
ok(e.birak === 1, "10 dakika dokunulmazsa kilit bırakılır");
e.at("pointerdown"); await bekle();
ok(e.istek === 2, "dokununca yeniden alınır");
e.doc.visibilityState = "hidden"; e.at("visibilitychange"); await bekle();
ok(e.istek === 2, "arka planda istenmez");
// tarayıcı arka planda bırakır
e.doc.visibilityState = "visible"; e.at("visibilitychange"); await bekle();
ok(e.istek >= 2, "öne dönüşte kilit var ya da yeniden alınır");
// destek yoksa sessiz
let hata = null;
try { new Function("window", src.replace(/typeof window !== "undefined" \? window : this/, "window"))({ navigator: {}, document: {} }); } catch (x) { hata = x; }
ok(!hata, "wakeLock desteği yoksa hata vermez");

// Ortak ekran: yüklü uygulamada alt gezinme çubuğu payı; İngilizce doğru cevapta geri sayım ve büyük Türkçe (15 Ara)
{
  const ui = readFileSync(join(root, "shared/ui.css"), "utf8");
  ok(/@media \(display-mode: standalone\)[\s\S]{0,200}padding-bottom: max\(env\(safe-area-inset-bottom\), 48px\)/.test(ui), "standalone: alt dolgu en az 48px");
  const ia = readFileSync(join(root, "ingilizce/app.js"), "utf8"), ic = readFileSync(join(root, "ingilizce/style.css"), "utf8");
  ok(/var OTO_SN = 2/.test(ia) && /if \(ok === true\) otoBasla\(\);/.test(ia) && /function next\(\) \{\s*otoDur\(\);/.test(ia), "İngilizce: doğruda 2 sn sonra kendiliğinden geçer, Devam basınca sayaç durur");
  ok(/\.tr \{[^}]*font-size: clamp\(18px/.test(ic), "İngilizce: Türkçe çeviri en az 18px");
}
console.log(fail ? `test-uyanik: ${fail}/${n} HATA` : `test-uyanik: ${n} kontrol geçti`);
process.exit(fail ? 1 : 0);
