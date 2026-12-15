// Ekrana sığma (statik): kurucu, 15 Ara: "her ekranda bir bakışta bütün butonlar gözükmeli, kaydırmaya gerek olmadan".
// Düzeltilen her açılış ekranı sayfa kaydırmayan düzeni kullanır (shared/ui.css ".screen.fit", ".ana-izgara", ".kay");
// uzun listeler yalnız kendi kutusunda kayar. Gerçek ölçüm başsız Chrome ile scripts/sigma-denetim.mjs (elle çalıştırılır).
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0;
function ok(c, m) { n++; if (!c) { fail++; console.error("HATA: " + m); } }
const oku = (p) => readFileSync(join(root, p), "utf8");
const yorumsuz = (s) => s.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");

/* shared/ui.css: ortak düzen ve yüklü uygulamanın alt dolgusu */
const ui = yorumsuz(oku("shared/ui.css"));
ok(/body:has\(\.screen\.fit\.on\)\s*\{[^}]*height:\s*100dvh[^}]*overflow:\s*hidden/.test(ui), "ui.css: .screen.fit açıkken sayfa pencere yüksekliğinde, kaymaz");
ok(/\.screen\.fit\.on \.kay\s*\{[^}]*overflow-y:\s*auto/.test(ui), "ui.css: .kay kendi kutusunda kayar");
ok(/\.screen\.fit\.on \.ana-izgara\s*\{[^}]*display:\s*grid/.test(ui), "ui.css: iki sütunlu açılış ızgarası (.ana-izgara)");
ok(/@media \(max-width: 600px\), \(max-height: 500px\)\s*\{[^@]*\.ana-izgara\s*\{[^}]*overflow-y:\s*auto/.test(ui), "ui.css: telefonda ızgara tek kutuda kayar");
ok(/display-mode: standalone[^{]*\{[^@]*max\(env\(safe-area-inset-bottom\), 48px\)/.test(ui), "ui.css: yüklü uygulamada alt dolgu en az 48px");

/* Ana sayfa: sayfa kaymaz, kart ızgarası kalan yeri alır; tablette kartlar container query ile küçülür */
const ana = yorumsuz(oku("index.html"));
ok(/body\s*\{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden/.test(ana), "ana sayfa: body pencere yüksekliğinde, kaymaz");
ok(/\.tiles\s*\{[^}]*flex:\s*1 1 auto;[^}]*overflow-y:\s*auto/.test(ana), "ana sayfa: kart ızgarası kendi kutusunda kayar (gerekirse)");
ok(/grid-template-rows:\s*repeat\(var\(--satirY/.test(ana) && /grid-template-rows:\s*repeat\(var\(--satirD/.test(ana), "ana sayfa: tablette sıralar yüksekliği eşit böler");
ok(/container-type:\s*size/.test(ana) && /cqh/.test(ana), "ana sayfa: kart içi kendi boyuna göre küçülür (container query)");
ok(/--sutunY/.test(ana) && /Math\.ceil\(n \/ 2\)/.test(ana), "ana sayfa: yatayda iki sıra (sütun = kart sayısının yarısı)");
ok(/display-mode: standalone[^{]*\{[^}]*max\(env\(safe-area-inset-bottom\), 48px\)/.test(ana), "ana sayfa: yüklü uygulamada alt dolgu en az 48px");

/* Çarpım: yüklü uygulamada alt dolgu; sayı seçici kaymaz, sarar */
const carpim = yorumsuz(oku("carpim/app.html"));
ok(/display-mode: standalone[^{]*\{\s*\.app\s*\{[^}]*max\(env\(safe-area-inset-bottom\), 48px\)/.test(carpim), "çarpım: yüklü uygulamada alt dolgu en az 48px");
const picker = (carpim.match(/\.picker\s*\{[^}]*\}/) || [""])[0];
ok(/flex-wrap:\s*wrap/.test(picker) && !/overflow-x:\s*auto/.test(picker), "çarpım: sayı seçici sarar, yana kaymaz (🦁10 kırpılmaz)");
ok(/\.studytop\s*\{[^}]*flex-wrap:\s*wrap/.test(carpim), "çarpım: sesli okuma dar ekranda alt satıra iner");
ok(oku("carpim/index.html").includes("max(env(safe-area-inset-bottom), 48px)"), "çarpım: index.html derlenmiş (build-carpim)");

/* Açılış ekranı ".screen.fit" + ".ana-izgara" olan bölümler ve kutuda kayan listeleri */
const IZGARA = {
  bolme: ["hardList"], bilsem: ["recent"], ingilizce: ["hardList", "lessonList"], ses: ["path", "hardList"], kelime: ["hardList", "bookList"]
};
for (const [m, listeler] of Object.entries(IZGARA)) {
  const html = yorumsuz(oku(m + "/index.html"));
  ok(/<section id="home" class="screen fit on">/.test(html), m + ": açılış ekranı .screen.fit (sayfa kaymaz)");
  ok(/<div class="ana-izgara">\s*<div class="ana-sol">/.test(html) && html.includes('<div class="ana-sag">'), m + ": açılış iki sütunlu ızgara (.ana-izgara)");
  for (const id of listeler) ok(new RegExp('id="' + id + '" class="[^"]*\\bkay\\b').test(html) || new RegExp('class="[^"]*\\bkay\\b[^"]*" id="' + id + '"').test(html), m + ": #" + id + " kendi kutusunda kayar (.kay)");
  ok(/<section id="quiz" class="screen fit">/.test(html) && /<section id="done" class="screen fit">/.test(html), m + ": soru ve bitiş ekranları .screen.fit");
}
/* Liste ekranları: üst kısım sabit, liste kutuda */
const dersler = yorumsuz(oku("dersler/index.html"));
ok(/<section id="secim" class="screen fit on">/.test(dersler) && /class="kartlar kay"/.test(dersler), "dersler: ders seçimi .screen.fit, kartlar kutuda kayar");
const rover = yorumsuz(oku("rover/index.html"));
ok(/<section id="liste" class="screen fit on">/.test(rover) && /id="kademeler" class="kay"/.test(rover), "rover: seviye listesi .screen.fit, seviyeler kutuda kayar");
ok(/getElementById\("kademeler"\)|\$\("kademeler"\)/.test(oku("rover/app.js")) && /kutu\.scrollTop/.test(oku("rover/app.js")), "rover: sıradaki seviye kutunun içinde görünür kaydırılır");
const veli = yorumsuz(oku("veli/index.html"));
ok(/<main class="kay">/.test(veli) && /body\s*\{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden/.test(veli) && /\.sayfa > main\.kay\s*\{[^}]*overflow-y:\s*auto/.test(veli), "veli: başlık şeridi sabit, rapor kendi kutusunda kayar");

/* Yarışma: kurulumdaki iç "Geri" kalktı (üstteki "‹ Oyun seçimi" aynı işi yapıyor) */
ok(!oku("yarisma/index.html").includes('id="modDegis"') && !oku("yarisma/app.js").includes("modDegis"), "yarışma: kurulumda ikinci geri düğmesi yok");

/* Denetim aracı: yüklü uygulama kipi, gezinme çubuğu şeridi, iç ekran senaryoları */
const sigma = oku("scripts/sigma-denetim.mjs");
ok(/GEZINME = STANDALONE \? 48 : 0/.test(sigma) && /display-mode:\\s\*standalone/.test(sigma), "sigma-denetim: --standalone sayfaların kendi kipini açar, alt 48px gezinme çubuğu");
for (const b of ["carpim", "bolme", "bilsem", "ingilizce", "ses", "kelime", "rover", "dersler", "yarisma"]) ok(new RegExp("\\b" + b + "\\b[^\\n]*(soruSenaryo|,)").test(sigma.slice(sigma.indexOf("const SENARYO"))), "sigma-denetim: senaryo " + b);

const kontrol = oku(".github/workflows/kontrol.yml");
ok(kontrol.includes("node scripts/test-sigma.mjs"), "CI'da test-sigma");
console.log(fail ? fail + " / " + n + " kontrol başarısız" : "sığma: " + n + " kontrol geçti");
process.exit(fail ? 1 : 0);
