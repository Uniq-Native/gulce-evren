/* Gülce sayfası service worker.
   - Uygulama dosyaları: önce önbellek, arkada tazele (offline açılır, güncelleme bir sonraki açılışta gelir).
   - İçerik (modules.json, <modül>/content/<ad>.json, shared/bulut-ayar.js): önce ağ, olmazsa önbellek (yeni dersler hemen görünsün).
   Ortak üst geri düğmesi (shared/geri.js) bütün bölümlerde ve veli ekranında yüklenir, kabukta.
   Dosya eklenince/değişince VERSION artırılır. Kurulum ve arka plan tazeleme tarayıcı HTTP önbelleğini atlar,
   yoksa yeni sürüm eski dosyayı önbelleğe alabilir.
   Captain Nova Konuşma Atölyesi: Worker (workers.dev: token, süre sayacı, durum, ayar, sohbet analizi) ve Gemini Live (WebSocket)
   başka kökendir; aşağıdaki fetch dinleyicisi başka kökenli ve GET olmayan istekleri hiç ele almaz, önbelleğe asla girmezler.
   Okuma köşesi kitapları (Global Storybooks, Book Dash, African Storybook; okuma/content/<id>/) SHELL'de değil: yalnız
   hikayeler.json kabukta, resimler açılınca önbelleğe girer.
   Okuma köşesinde hikâye açılınca başlayan Nova ile sesli okuma aynı konusma/ dosyalarını (canli.js, talimat.js, oturum.js, ses-worklet.js) kullanır.
   Nova ile Dersler (dersler/) aynı oturum motorunu kullanır; Kelime Kâşifi ve veli ekranı dersler/logic.js'i de yükler.
   Hikâye atölyesi (hikaye/) de aynı oturum motorunu kullanır; resim bankası SHELL'de değil, açılınca önbelleğe girer.
   Hikâye atölyesinde "Nova çizsin" resimleri Worker'ın /resim ucundan (POST, başka köken) gelir; IndexedDB'de ve Firestore'daki
   resim belgelerinde durur, servis çalışanı önbelleğine girmez. Veli ekranı biten kitapları aynı belgelerden okur.
   "Resmi değiştir" paneli de aynı /resim ucunu (duzelt) kullanır; sesle istek için shared/mic.js (kabukta) yüklenir.
   Ana sayfanın "Günün bilgisi" kutusu content/bilgi.json ve shared/bilgi.js ile çalışır (eski content/uzay.json artık okunmuyor).
   Uzay Yolculuğu (yolculuk/): ana sayfa şeridi ve veli kartı yolculuk/logic.js'i yükler; durak görselleri img/yolculuk/ kurulumda iner.
   Rover Görevleri (rover/): Blockly kütüphanesi ve medyası rover/lib/blockly altında, kurulumda iner (CDN yok, çevrimdışı çalışır).
   Dünya Kâşifi (dunya/): kabuk ve ülke listesi kurulumda iner; harita (dunya/content/harita.json) içerik kuralıyla açılınca,
   bayraklar (dunya/bayrak/) ilk görüldüklerinde önbelleğe girer. Veli kartı dunya/logic.js'i yükler.
   Keşfet modunun bilgileri (dunya/content/kesfet.json) ve Türkiye il sınırları (dunya/content/turkiye.json, küçük) kabukta.
   Aile Yarışması (yarisma/): aynı tablet oyunu internetsiz çalışır; iki cihaz odası Firestore REST'e gider (başka köken, önbelleğe girmez).
   Aile Yarışması müzik soruları Piyano Stüdyosu'nun örneklerini (piyano/ses/) kullanır; onlar da ilk çalınışta önbelleğe girer.
   Nova ile Dersler "Deneyle": PhET simülasyonları (dersler/phet/, her biri 1-5 MB) SHELL'de değil; yalnız katalog
   (dersler/content/deneyler.json) kabukta. Bir sim ilk açılınca önbelleğe girer, sonra internetsiz açılır.
   Şekil Atölyesi (sekil/): bütün dosyaları ve bulmaca içerikleri kurulumda iner, internetsiz oynanır; veli kartı sekil/logic.js'i yükler.
   BİLSEM "Kayıp parça" soruları bilsem/parca.js'te üretilir ve çizilir (resim ve parçalar SVG, dosya indirilmez).
   Küp modeli (shared/kup3b.js: duruş, açınım katlama, izometrik çizim) BİLSEM "Küp çevirme" ve "Küp açınımı" soruları ile
   Şekil Atölyesi "Küp çevir" oyununda ortaktır; veli ekranı da yükler.
   Duygu Pusulası (duygu/): kabuk, içerik ve ARASAAC duygu resimleri (img/duygu/) kurulumda iner; nefes sesi Web Audio ile üretilir.
   Veli kartı duygu/logic.js'i yükler (yalnız haftalık sayılar).
   Piyano Stüdyosu (piyano/): kabuk ve şarkı listesi kurulumda iner; piyano örnekleri (piyano/ses/, ogg, Salamander CC BY 3.0)
   SHELL'de değil, ilk çalınışta önbelleğe girer. İnmemiş örnek yerine ses sentezlenir. Mikrofon sesi hiçbir isteğe girmez. */
var VERSION = "gulce-v67";
var SHELL = [
  "./", "index.html", "modules.json", "content/bilgi.json", "shared/bilgi.js", "manifest.webmanifest", "shared/gulce.js", "shared/mic.js", "shared/ui.css", "shared/bulut.js", "shared/bulut-ayar.js", "shared/guncelle.js", "shared/nova.js", "shared/kup3b.js", "shared/uyanik.js", "shared/geri.js",
  "icons/icon-192.png", "icons/icon-512.png",
  "img/moduller/carpim.webp", "img/moduller/bolme.webp", "img/moduller/ingilizce.webp", "img/moduller/okuma.webp", "img/moduller/hikaye.webp", "img/moduller/ses.svg", "img/moduller/dersler.svg", "img/moduller/rover.svg", "img/moduller/dunya.svg", "img/moduller/yarisma.svg", "img/moduller/sekil.svg", "img/moduller/piyano.svg",
  "carpim/", "carpim/index.html",
  "ingilizce/", "ingilizce/index.html", "ingilizce/app.js", "ingilizce/style.css", "ingilizce/content/index.json",
  "bolme/", "bolme/index.html", "bolme/app.js", "bolme/logic.js", "bolme/style.css",
  "veli/", "veli/index.html", "veli/app.js", "veli/hafta.js", "veli/grafik.js",
  "kelime/", "kelime/index.html", "kelime/app.js", "kelime/logic.js", "kelime/style.css", "kelime/content/kelimeler.json",
  "ses/", "ses/index.html", "ses/app.js", "ses/logic.js", "ses/style.css", "ses/content/dolch.json", "ses/content/phonics.json",
  "bilsem/", "bilsem/index.html", "bilsem/app.js", "bilsem/logic.js", "bilsem/parca.js", "bilsem/style.css",
  "okuma/", "okuma/index.html", "okuma/app.js", "okuma/hizala.js", "okuma/style.css", "okuma/content/hikayeler.json",
  "konusma/", "konusma/index.html", "konusma/app.js", "konusma/canli.js", "konusma/talimat.js", "konusma/oturum.js", "konusma/ses-worklet.js", "konusma/style.css",
  "dersler/", "dersler/index.html", "dersler/app.js", "dersler/logic.js", "dersler/style.css", "dersler/content/dersler.json", "dersler/content/deneyler.json",
  "rover/", "rover/index.html", "rover/app.js", "rover/logic.js", "rover/bloklar.js", "rover/style.css", "rover/content/seviyeler.json",
  "rover/lib/blockly/blockly_compressed.js", "rover/lib/blockly/msg/tr.js",
  "rover/lib/blockly/media/1x1.gif", "rover/lib/blockly/media/delete-icon.svg", "rover/lib/blockly/media/dropdown-arrow.svg", "rover/lib/blockly/media/foldout-icon.svg", "rover/lib/blockly/media/handclosed.cur", "rover/lib/blockly/media/handdelete.cur", "rover/lib/blockly/media/handopen.cur", "rover/lib/blockly/media/pilcrow.png", "rover/lib/blockly/media/quote0.png", "rover/lib/blockly/media/quote1.png", "rover/lib/blockly/media/resize-handle.svg", "rover/lib/blockly/media/sprites.svg",
  "yolculuk/", "yolculuk/index.html", "yolculuk/app.js", "yolculuk/logic.js", "yolculuk/style.css", "yolculuk/content/duraklar.json",
  "img/yolculuk/ay.webp", "img/yolculuk/venus.webp", "img/yolculuk/merkur.webp", "img/yolculuk/gunes.webp", "img/yolculuk/mars.webp", "img/yolculuk/jupiter.webp", "img/yolculuk/io.webp", "img/yolculuk/europa.webp", "img/yolculuk/ganymede.webp", "img/yolculuk/kallisto.webp", "img/yolculuk/saturn.webp", "img/yolculuk/titan.webp", "img/yolculuk/enceladus.webp", "img/yolculuk/uranus.webp", "img/yolculuk/neptun.webp", "img/yolculuk/triton.webp", "img/yolculuk/pluton.webp", "img/yolculuk/voyager.webp", "img/yolculuk/ulker.webp", "img/yolculuk/orion.webp", "img/yolculuk/samanyolu.webp", "img/yolculuk/andromeda.webp",
  "hikaye/", "hikaye/index.html", "hikaye/app.js", "hikaye/logic.js", "hikaye/depo.js", "hikaye/cizim.js", "hikaye/style.css", "hikaye/content/resimler.json",
  "dunya/", "dunya/index.html", "dunya/app.js", "dunya/logic.js", "dunya/harita.js", "dunya/style.css", "dunya/content/ulkeler.json", "dunya/content/kesfet.json", "dunya/content/turkiye.json",
  "yarisma/", "yarisma/index.html", "yarisma/app.js", "yarisma/logic.js", "yarisma/kanal.js", "yarisma/cizim.js", "yarisma/style.css", "yarisma/content/sorular.json",
  "sekil/", "sekil/index.html", "sekil/app.js", "sekil/logic.js", "sekil/tangram.js", "sekil/pentomino.js", "sekil/simetri.js", "sekil/kup.js", "sekil/cevir.js", "sekil/style.css",
  "sekil/content/tangram.json", "sekil/content/pentomino.json", "sekil/content/simetri.json",
  "duygu/", "duygu/index.html", "duygu/app.js", "duygu/logic.js", "duygu/style.css", "duygu/content/duygular.json", "img/moduller/duygu.svg",
  "img/duygu/endiseli.webp", "img/duygu/gururlu.webp", "img/duygu/heyecanli.webp", "img/duygu/igrenmis.webp", "img/duygu/kiskanc.webp", "img/duygu/kizgin.webp", "img/duygu/korkmus.webp", "img/duygu/merakli.webp", "img/duygu/minnettar.webp", "img/duygu/mutlu.webp", "img/duygu/sakin.webp", "img/duygu/saskin.webp", "img/duygu/sevilmis.webp", "img/duygu/sikilmis.webp", "img/duygu/utanmis.webp", "img/duygu/uzgun.webp", "img/duygu/yalniz.webp", "img/duygu/yorgun.webp",
  "piyano/", "piyano/index.html", "piyano/app.js", "piyano/logic.js", "piyano/ses.js", "piyano/klavye.js", "piyano/porte.js", "piyano/mikrofon.js", "piyano/style.css", "piyano/content/sarkilar.json"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  var path = new URL(req.url).pathname;
  var isContent = /\/content\/[^/]+\.json$/.test(path) || /\/modules\.json$/.test(path) || /\/shared\/bulut-ayar\.js$/.test(path);
  if (isContent) {
    e.respondWith(fetch(req.url, { cache: "no-cache" }).then(function (res) {
      if (!res.ok) return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || res; });
      var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
    return;
  }
  /* Okuma köşesi resimleri değişmez ve kurulumda indirilmez (SHELL'de yok, yalnız hikayeler.json var):
     önbellekte varsa ağa hiç gidilmez, yoksa ilk açılışta önbelleğe girer. Böylece bir kez açılan hikâye internetsiz de okunur
     (Nova internetsiz gelmez). Kayıtlı sesler artık yok. */
  /* Hikâye atölyesinin resim bankası (hikaye/resim/, küçükleri resim/k/) da aynı yolla: kurulumda inmez, açılan resim önbelleğe girer. */
  /* Dünya Kâşifi bayrakları da: yalnız görülen bayrak iner ve önbellekte kalır. */
  /* Piyano Stüdyosu örnekleri (piyano/ses/*.ogg) da: çalınan örnek iner ve önbellekte kalır. */
  /* Dersler'in PhET simülasyonları (dersler/phet/ altındaki html dosyaları) da: iframe "?yotta=false" ile açar, önbellek anahtarı sorgusuz yol. */
  if (/\/dersler\/phet\/[a-z-]+_en\.html$/.test(path)) {
    var anahtar = new URL(req.url); anahtar.search = "";
    e.respondWith(caches.match(anahtar.href).then(function (hit) {
      return hit || fetch(anahtar.href).then(function (res) {
        if (res.status === 200) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(anahtar.href, copy); }); }
        return res;
      });
    }));
    return;
  }
  if (/\/okuma\/content\/.+\.webp$/.test(path) || /\/hikaye\/resim\/.+\.webp$/.test(path) || /\/dunya\/bayrak\/[a-z]+\.svg$/.test(path) || /\/piyano\/ses\/[A-Gs0-9]+\.ogg$/.test(path)) {
    e.respondWith(caches.match(req.url).then(function (hit) {
      return hit || fetch(req.url).then(function (res) {
        if (res.status === 200) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req.url, copy); }); }
        return res;
      });
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req.url, { cache: "no-cache" }).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
