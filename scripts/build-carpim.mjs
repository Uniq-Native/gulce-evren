// carpim/app.html (kaynak) -> carpim/index.html (yayınlanan sürüm)
// Kullanım: node scripts/build-carpim.mjs        (yazar)
//           node scripts/build-carpim.mjs --check (fark varsa hata verir)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "carpim/app.html"), "utf8");
const nl = src.indexOf("\n");
const title = src.slice(0, nl);
if (!/^<title>.*<\/title>$/.test(title)) throw new Error("app.html ilk satırı <title> olmalı");
const body = src.slice(nl + 1);

const head = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Çarpım">
<meta name="theme-color" content="#12181D">
<link rel="manifest" href="../manifest.webmanifest">
<link rel="icon" href="../icons/icon-192.png">
<link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">
${title}
<style>html,body{margin:0;padding:0;background:#12181D}*{-webkit-touch-callout:none}</style>
<script src="../shared/bulut-ayar.js"></script>
<script src="../shared/bulut.js"></script>
<script src="../shared/guncelle.js"></script>
<script src="../shared/uyanik.js"></script>
<script src="../shared/geri.js"></script>
<script>if(window.GulceGuncelle)GulceGuncelle("../sw.js");</script>
</head>
<body>
`;
const out = head + body + "</body>\n</html>\n";
const target = join(root, "carpim/index.html");
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) { console.error("carpim/index.html güncel değil: node scripts/build-carpim.mjs"); process.exit(1); }
  console.log("carpim/index.html güncel");
} else { writeFileSync(target, out); console.log("carpim/index.html yazıldı"); }
