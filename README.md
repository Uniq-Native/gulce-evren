# Gülce Hub

Gülce'nin bütün çalışma uygulamalarını tek yerde toplayan keşif üssü. Ana sayfanın asıl öğesi yan yana uygulama kutucukları (bugün sırada olanlar "Sırada", bitenler "Bugün tamam ✓" işaretli); üstte selam ve sağ üstte "Günün bilgisi" kutusu (telefonda selamın altında). Tema gece gökyüzü: lacivert zemin, yıldız sarısı, mor ve aurora yeşili. Kurulum, sunucu veya hesap gerektirmez; ilk açılıştan sonra internetsiz de çalışır.

**Yayında:** https://uniq-native.github.io/gulce-evren/

Tablette Chrome'da açıp menüden **"Ana ekrana ekle" / "Uygulamayı yükle"** denince tam ekran, uygulama gibi çalışır (iPad'de Safari paylaş menüsü → "Ana Ekrana Ekle").

| Klasör | Ne |
|---|---|
| `/` | Ana sayfa (pano). Kutucuklar `modules.json`, günün bilgisi `content/bilgi.json` dosyasından gelir. |
| `img/moduller/` | Kutucuk görselleri (Flux), modül başına bir tane. |
| `carpim/` | Matematik → Çarpım Makinesi (eski adres artık bu klasörde). |
| `bolme/` | Matematik → Bölme Atölyesi (bölünen, bölen, bölüm, kalan). |
| `ingilizce/` | İngilizce → Novakid derslerinden günlük çalışma seti. |
| `kelime/` | İngilizce → Kelime Kâşifi: resimli kelime testi, aralıklı tekrar. |
| `ses/` | İngilizce → Ses ve kelime oyunları: phonics (harf-ses) basamakları ve Dolch sık kelimeleri, günlük kısa set. |
| `konusma/` | İngilizce → Captain Nova Konuşma Atölyesi: Gemini Live ile gerçek zamanlı sesli İngilizce sohbet (internet ve giriş gerekir). |
| `okuma/` | Türkçe ve okuma → Okuma köşesi: 52 İngilizce resimli kitap (Global Storybooks, Book Dash, African Storybook), sayfa sayfa sesli okuma. |
| `hikaye/` | Türkçe ve okuma → Hikâye atölyesi: Captain Nova ile sesli konuşarak Türkçe kendi hikâyesini kurar; resimlerini Nova yapay zekâyla çizer (ya da kendisi çizer, seçer); bitenler kitap rafına girer, düzenlenir, veli ekranından okunur. |
| `bilsem/` | BİLSEM hazırlık → Deneme Uçuşu: tablet sınavına benzer süreli deneme (40 ya da 24 soru; tam denemede 12 türden tablo, küp çevirme, küp açınımı ve kayıp parçadan 4, diğer sekizinden 3; kısada her türden 2) ve 12 soru türünde çalışma. Gerçek sınavdaki gibi soru yazısı (kök) ekranda yok: soru yalnız şekil ve şıklarla gelir, kök metin `aria-label` olarak durur, cevaptan sonraki açıklama kalır. Tür çalışmasında "Alıştırma" anahtarı (varsayılan kapalı) kökü gösterir; denemede hiç görünmez. Görsel hafızanın "bak" aşaması göz işareti ve geri sayımla anlatılır. Şıklar sınavdaki gibi 2×2 (A B üstte, C D altta), harfli büyük kutular. Sorular her açılışta `bilsem/logic.js` tarafından yeniden üretilir. MEB soru sayısını, süresini ve içeriğini yayımlamadığı için sayı ve süreler tahmindir. **Küp çevirme** (🎲): hazırlık kaynaklarında anlatılan "dönen küp dizisi" biçimi: beş kutuda aynı küp her adımda aynı yöne çeyrek tur döner (topaç gibi ya da takla atarak), bir kutu soru işaretli; yüzler düz renk, 4 şık (ayna görüntüsü, karşılıklı iki renk birlikte, başka kutunun kopyası çeldirici), 60 sn. **Yüz sorusu** (sınavdaki biçim; kolay seviyede çoğunlukla bu, ortada yarı yarıya, zorda az): tek çerçevede dört küp, 2.-4. küplerden birinin tek yüzü beyaz ve "?", şıklar tek renkli kareler (önceki küpteki aynı yüzün rengi ve dizide görünen öteki renkler çeldirici); cevabı `kupYuzCoz` aynı 24 dönmeyle denetler, görünen yüzlerden belirlenemeyen soru üretilmez. 1. seviye topaç ve soru ortada, 2. seviye takla da var, 3. seviyede soru işareti çoğunlukla dizinin başında ya da sonunda. Küp modeli `shared/kup3b.js` (24 duruş, yüz/sembol yönü, izometrik çizim); her sorunun görünen kutulardan tek cevabı olduğunu `kupCevirCoz` 24 olası dönmeyi deneyerek doğrular. **Küp açınımı** (📦): sınavdaki biçim: üstte tek izometrik küp, altta 2×2 dört açınım ("Bu küpün açınımı hangisidir?"); 2-3. seviyede yaklaşık her üç sorudan biri ters yönde (üstte açınım, şıklarda dört küp: "Bu açınım katlanınca hangi küp olur?"), 60 sn. 1. seviye iki renk, renk sayısına bakmak yeter (çeldirici: 5 ya da 7 kare, renk sayıları ters, küpte olmayan renk); 2. seviye üç renk görünür (çeldirici: renk sayıları farklı geçerli açınım, 11 açınımdan olmayan 6 kare, küpte olmayan renk); 3. seviye altı yüz ayrı renk (çeldirici: görünen iki renk karşılıklı, ayna düzeni, geçersiz 6 kare). Doğruluk gerçek katlamayla denetlenir: `Kup3B.katla` açınımı küpün kâğıt arkasında yuvarlanmasıyla katlar (renkli yüz dışarıda, ayna düzeni korunur; 6 kare değilse, bağlı değilse ya da iki kare aynı yüze düşüyorsa null), `acinimGosterir` katlanan küpün 24 duruştan birinde resimdeki üst-sol-sağ renkleri verip veremediğine bakar. Her soruda bunu yalnız doğru şık sağlar; testler 11 açınımı (8 duruş × 6 başlangıç karesi), Şekil Atölyesi'nin 35 altılı denetimiyle aynı kararı, aynaların ayrı küp olduğunu ve binlerce üretilmiş soruyu denetler. **Kayıp parça** (🧩): sınavdaki "parça tamamlama" biçimi: desenli bir resimden (yumurta, halı ya da balon) dikdörtgen bir parça kesilir, 4 parçadan doğrusu seçilir. Desen `bilsem/parca.js` ile her açılışta yeniden üretilir: satır satır renkli nokta sıraları (renk sırası tekrar eder), aralıklı büyük şekiller (çiçek, daire, kalp, yıldız), zikzak ve şerit. Kesik yer, en az bir yarım şekil kenardan taşacak ve bir nokta sırası içinden geçecek biçimde seçilir. Çeldiriciler: başka bölgeden parça (1. seviye; içindeki şekiller de farklı), aynı satırlarda yana kaymış parça, aynası ya da baş aşağısı (simetrikse kullanılmaz), nokta renk sırası bir adım kaymış parça, bir şekli eksik ya da fazla parça (2. ve 3. seviye). Şıkların birbirinden farkı parçalar 48×34 ızgarada örneklenerek denetlenir. 55 sn; yatay ekranda resim solda, parçalar sağda 2×2; cevaptan sonra doğru parça resme yerleşir. |
| `sekil/` | BİLSEM hazırlık → Şekil Atölyesi: tangram (39 gölge), pentomino (21 kutu), simetri (24 ızgara), küp açınımı ve küp çevir (3B küp); sürükle, döndür, çevir. |
| `rover/` | Kodlama → Rover Görevleri: Blockly ile blokla kodlama, Mars aracı ızgara haritada yürür (25 görev: sıralama, döngü, koşul, iç içe, fonksiyon). |
| `dunya/` | Dünya ve bilim → Dünya Kâşifi: harita (dokunmatik yakınlaştırma), kıtalar, okyanuslar, ülkeler, bayraklar, başkentler, İngilizce ülke adları; bilinen ülkeler pasaporta damga olur. |
| `duygu/` | Ben ve duygularım → Duygu Pusulası: 20 duygu kelimesi (Türkçe + İngilizce, ARASAAC resimleri), "Ne hissederdin?" durum kartları, yüz-kelime eşleştirme, duygu termometresi, nefes molası. Günlük duygu seçimi yalnız tablette kalır. |
| `piyano/` | Müzik → Piyano Stüdyosu: ekran klavyesi, nota okuma (sol ve fa anahtarı), kulak eğitimi, ritim ve metronom, düşen notalarla kamu malı şarkılar; isteğe bağlı mikrofonla gerçek piyanoyu dinler (ses kaydedilmez). |
| `yarisma/` | Aile → Aile Yarışması: Gülce tek başına (rekor, isteğe bağlı süre) ya da 2-4 kişi sırayla süreli sorular (aynı tablet) ya da Gülce tablette, veli kendi telefonundan (iki cihaz). Herkese kendi seviyesinde soru; 11 konu. |
| `yolculuk/` | Uzay Yolculuğu: bütün modüllerin ortak ilerleme ve ödül döngüsü (kutucuk değil; ana sayfada selamın altındaki gemi şeridinden açılır). |
| `shared/` | Ortak parçalar: `gulce.js` (isim, kayıt, gün serisi), `mic.js` (sesli giriş), `ui.css` (renkler, düğmeler). |

## Başka bir çocuğa vermek

Adresin sonuna `?ad=` eklemek yeter:

```
https://uniq-native.github.io/gulce-evren/?ad=Mira
```

- Ad bütün modüllere taşınır (kart bağlantıları `?ad=` ile açılır), hitaplar o isimle değişir. Tamlayan eki ünlü uyumuna göre kurulur: *Mira'nın, Zeynep'in, Öykü'nün.*
- Her isim **kendi kaydını** tutar (`gulce.stats.<isim>`, `gulce.en.<isim>` …). Parametresiz açılış Gülce'dir ve onun kayıtları eski anahtarlarında kalır.
- İsim 16 karaktere kadar; harf, boşluk ve tire dışındaki her şey ayıklanır.
- Android'de "Uygulamayı yükle" ile kurulan simge her zaman Gülce olarak açılır; başka çocuk için tarayıcıdaki `?ad=` bağlantısı (ya da ona ait bir ana ekran kısayolu) kullanılır.

İlerleme yalnızca tarayıcının localStorage'ında saklanır; hiçbir veri dışarı gönderilmez. Kayıt **cihaza ve tarayıcıya özeldir**, cihazlar arası eşitleme yoktur. Bütün modüller aynı adreste (`uniq-native.github.io`) olduğu için çarpım tablosunun eski kayıtları taşınmadan yerinde durur.

## Yeni modül ekleme

1. Modülü kendi klasöründe yaz (`klasor/index.html`). Ortak parçaları `../shared/` altından kullan; ana sayfaya dönüş için `../` bağlantısına `Gulce.withKid("../")` ver.
2. Modül ilerlemesini `Gulce.store` ile `gulce.<modul>` anahtarına kaydet; içinde `sessions: [{ date: "YYYY-MM-DD", ... }]` dizisi olsun. Pano "bugün tamam" ve gün serisini buradan okur.
3. `modules.json` içinde ilgili derse bir kayıt ekle:

```json
{ "id": "bolme", "href": "bolme/", "title": "Bölme Atölyesi", "text": "Bölen, bölünen, bölüm…",
  "glyph": "÷", "color": "amber", "image": null, "progressKey": "gulce.bolme", "daily": true }
```

- `soon: true` olan kayıt soluk "Yakında" kartı olarak görünür (`href`/`progressKey` gerekmez).
- `daily: false` olan modül bugünkü görev sayısına girmez ama kartı ve gün kayıtları görünür.
- `color`: `lime`, `sky`, `amber`, `coral`.
- `image`: kutucuk görseli, `img/moduller/<id>.png`, **512×512 PNG**, kenarlara kadar dolu kare (köşeler sayfada yuvarlatılır, yazı yok). Yoksa ya da yüklenemezse `glyph` gösterilir.
4. `sw.js` içindeki `SHELL` listesine modülün dosyalarını ekle ve `VERSION` değerini artır (yoksa tabletteki eski önbellek kalır).
5. Ana sayfadaki yerini `modules.json` kökündeki `homeOrder` dizisinde belirle: kartlar konuya göre gruplanmadan bu sırayla tek liste olarak dizilir (yeni modül için id'yi istenen yere yaz). Şu anki sıra: Captain Nova Konuşma Atölyesi, Nova ile Dersler, Kelime Kâşifi, Okuma köşesi, BİLSEM Deneme Uçuşu, Aile Yarışması, Şekil Atölyesi, Rover Görevleri, Dünya Kâşifi, Duygu Pusulası, Piyano Stüdyosu, Ses ve kelime oyunları, Novakid çalışması, Çarpım Makinesi, Bölme Atölyesi, Hikâye atölyesi, sonra yakında kartları. Her modül dizide tam bir kez bulunur; "yakında" kartları en sonda durur. Konu (ders) bilgisi kartta ve veli ekranında aynen kalır.
6. `node scripts/validate-modules.mjs` çalıştır (`homeOrder` dahil).

## Ortak sesli giriş (`shared/mic.js`)

Ekranda görünen bir mikrofon düğmesi; cihazın kendi konuşma tanımasını (Web Speech, Chrome) kullanır. Konuşma bitip **2,5 saniye sessizlik** olunca söylenen kendiliğinden gönderilir; gönder düğmesi yoktur. Dinlerken düğmeye dokunmak hemen gönderir (hiç ses duyulmadıysa iptal eder). Tanıma desteklenmiyorsa düğme gizlenir ve modül sessiz yola geçer. Mantık BilBil uygulamasındaki sesli girişten uyarlandı.

```js
GulceMic.create(button, {
  lang: "en-GB",
  onText(text) { /* ara sonuç */ },
  onSend(text, alternatives) { /* 2,5 sn sessizlikten sonra */ },
  onHint(code, message) { /* duyamadim, izin_yok, calismiyor */ }
});
```

## İngilizce (`ingilizce/`)

Novakid derslerinin geri bildirimlerinden çıkan konulardan her gün **10 soruluk** set: dinle-seç, boşluk doldur, kelime eşleştir, cümle diz ve cümleyi sesli söyle. Önce daha önce yanlış yaptıkları ("Zorlandıkların"), sonra yeni sorular gelir; yanlış soru aynı sette bir kez daha sorulur. Sesler cihazın İngilizce (en-GB) sesiyle okunur.

### Yeni ders içeriği

Her ders `ingilizce/content/` altında bir JSON dosyasıdır ve `content/index.json` listesine eklenir. Yeni geri bildirim geldiğinde yapılacak tek şey yeni bir dosya + listeye bir satırdır; uygulama kodu değişmez. En yeni ders listede en üstte görünür.

```json
{
  "schema": 1,
  "id": "2026-12-08-luna-park",
  "lessonDate": "2026-12-08",
  "source": "novakid",
  "title": "Lunaparkta",
  "focus": "remember + geçmiş zaman, lunapark kelimeleri",
  "topics": [
    { "id": "rides", "title": "Rides", "titleTr": "Oyuncaklar", "tip": "Kısa Türkçe ipucu",
      "items": [
        { "type": "choose", "prompt": "I ___ the big rollercoaster.", "options": ["remember", "remembers"], "answer": "remember", "tr": "…", "explain": "…" },
        { "type": "listen", "say": "waterslide", "options": ["waterslide", "rollercoaster"], "answer": "waterslide", "tr": "su kaydırağı" },
        { "type": "match", "pairs": [["tower", "kule"], ["ride", "binmek"]] },
        { "type": "order", "sentence": "We went on the big wheel.", "tr": "…" },
        { "type": "speak", "sentence": "I remember the tower.", "tr": "…" }
      ] }
  ]
}
```

Kurallar (`node scripts/validate-content.mjs` denetler): `id` dosya adıyla aynı; `lessonDate` (YYYY-MM-DD) ya da tarihsiz dersler için `period` (YYYY-MM); seçeneklerde 2–4 şık ve doğru cevap içlerinde; `prompt` içinde en fazla bir `___`; eşleştirmede 2–6 çift; dizilecek cümle en çok 12 kelime; bağlantı ya da HTML yok. İçerikte çocuğun adı dışında kişisel bilgi bulunmaz.

## Kelime Kâşifi (`kelime/`)

Novakid derslerindeki kelimelerle resimli kelime testi; Novakid kelimeleri bitince Cambridge Young Learners **A1 Movers** ve **A2 Flyers** konu paketleri devreye girer. Her gün en çok **12 kelime**: önce vakti gelen tekrarlar, sonra yeni kelimeler (en yeni Novakid dersi önce, en çok 8).

- **Novakid önce**: yeni kelime seçilirken önce Novakid gruplarına bakılır; Cambridge paketlerinden yeni kelime yalnız Novakid'de yeni kelime kalmayınca, önce Movers sonra Flyers sırasıyla gelir. Yeni bir Novakid dersi eklenince ertesi setten itibaren yine o öne geçer. Kelime defterinde de Novakid dersleri üstte, Cambridge paketleri altta ("Cambridge A1 Movers" / "Cambridge A2 Flyers" etiketiyle) durur.

- **Aralıklı tekrar (Leitner)**: her kelime bir yörüngede durur: Fırlatma rampası → Ay → Mars → Jüpiter → Yıldızlar. Doğru bilince bir üst yörüngeye çıkar ve 1, 2, 4, 7, 14 gün sonra tekrar gelir. Yanlışta rampaya döner, aynı setin sonunda kolay bir soruyla bir kez daha ve ertesi gün yine sorulur.
- **Soru türleri yörüngeyle zorlaşır**: tanıma (dinle ve doğru resmi bul, resme bak ve kelimeyi seç; resmi olmayan kelimede dinle ve anlamını seç, Türkçesinden İngilizcesini seç) → hatırlama (harfleri sıraya diz, resme bakıp sesli söyle). Görselsiz kelime resimli soru türüne hiç girmez; harf dizme ve sesli söylemede resim yerine Türkçe anlamı görünür. Sesli söylemede ipucu dinlenirse kelime yörünge atlamaz.
- Ses tanıma yoksa "Cevabı göster" ile kendi değerlendirmesini yapar (Bildim / Bilemedim).
- Kelime defteri: ders ders bütün kelimeler, dokununca okunur; yanındaki simge yörüngesini gösterir.
- **Nova'dan tekrar**: Captain Nova Konuşma Atölyesi'ndeki sohbet analizinin tekrar kelimeleri (`tekrarKelimeleri`: Gülce'nin zorlandığı ya da sohbette yeni karşılaştığı A1-A2 kelimeler, çocuğa uygun örnek cümleyle) ayrı bir grupta, "Nova'dan tekrar" (`source: "nova"`, "Captain Nova ile sohbetlerden"). Bu kelimeler statik JSON'da değil, Gülce'nin `gulce.nova` kaydındadır (`shared/nova.js`); `kelime/logic.js` `novaGroup()` ile dinamik grup olarak kitaplığa katar (`flatten(bank, [novaGroup(...)])`). Sıra: Novakid → Nova'dan tekrar → Movers → Flyers; günlük sette Novakid'in yeni kelimesi çok olsa da Nova kelimelerine en çok 3 yer ayrılır. Görselleri yoktur, yazılı sorularda (dinle ve anlamını seç, Türkçesinden İngilizcesini seç) çıkar. Aynı kelime yine gelirse tek kayıtta birleşir; en çok 40 kelime tutulur, Yıldızlar'a (5. yörünge) çıkan kelime listeden düşer, fazlalıkta önce yüksek yörüngedekiler çıkar. Kimlikler `nova-<kelime>` biçimindedir; bu önek ve `source: "nova"` statik bankada kullanılamaz (`test-kelime` denetler).
- Kayıt `gulce.kelime` anahtarında: `words` (kelime başına yörünge, sonraki tarih, doğru/yanlış, `ilk` ilk karşılaşma günü, `ogr` 4. yörüngeye ilk çıktığı gün), `sessions`, `run` (yarım kalan set, "Ara ver").

### Kelime ekleme

`kelime/content/kelimeler.json` içinde ders başına bir grup. Yeni ders gelince yeni grup (en az 4 kelime) ya da var olan gruba kelime eklenir; kod değişmez. Hangi öğretmen notundan hangi grubun çıktığı `novakid/islenen-mailler.md`'de tutulur (tarih, öğretmenin ilk adı, konu, grup; mail kimliği ve bağlantı yazılmaz); yeni not işlenince oraya da bir satır eklenir.

```json
{ "id": "lunapark", "title": "Theme park", "titleTr": "Lunapark", "lesson": "2026-12-08",
  "words": [ { "id": "ferris-wheel", "en": "Ferris wheel", "tr": "dönme dolap", "ex": "We can see the city from the Ferris wheel." } ] }
```

- `id` aynı zamanda görsel adıdır (`img/kelime/<id>.webp`); küçük harf, rakam, tire.
- Görsel kararı kelime satırında değil, `kelime/content/gorsel-secim.json`'dadır (aşağıda "Görseller"). `emoji` ve `flux` alanları artık kullanılmaz; `test-kelime` bunları reddeder.
- `ex`: kelimeyi içeren en çok 14 kelimelik örnek cümle; doğru/yanlış sonrası gösterilir ve okunur.
- `cefr`: CEFR-J seviyesi (`"A1"`, `"A2"` ya da `"B1"`); elle yazılmaz, `scripts/cefr-ekle.py` yazar (aşağıda). Seviyesi bulunamayan ya da B2 olan kelimede alan yoktur.

### CEFR-J seviyeleri

Her kelimenin `cefr` alanı **CEFR-J Wordlist Version 1.6**'dan (Tono Laboratuvarı, Tokyo Yabancı Diller Üniversitesi) türetilir. Veli ekranındaki "Kelime Kâşifi: seviyeler" bölümü A1, A2 ve B1 için öğrenilen (4. yörünge ve üstü) / toplam kelimeyi gösterir.

```
python3 scripts/cefr-ekle.py          # kelimeler.json'daki bütün kelimeleri etiketler
python3 scripts/cefr-ekle.py --kuru   # yalnız sayar
```

- Betik listeyi resmî adresten (`https://www.cefr-j.org/data/CEFRJ_wordlist_ver1.6.zip`) indirip `~/.cache/gulce-evren/` altında saklar; elle indirilmiş dosya `--kaynak <xlsx ya da zip>` ile verilebilir. **Liste depoya kopyalanmaz**; yalnız bizim kelimelerimize düşen seviye `kelimeler.json`'a yazılır.
- Yeniden çalıştırılabilir: her seferinde bütün kelimeler baştan hesaplanır, değişmeyen satıra dokunulmaz. Kelime satırı tek satırda kalmalıdır (bugünkü biçim).
- **Yeni Novakid kelimeleri**: her akşam 20:41'de Novakid'den kelime ekleyen rutin, kelimeleri ekledikten sonra `python3 scripts/cefr-ekle.py` çalıştırmalı; yeni kelimeler de böylece etiketlenir. Unutulursa kelime yalnız seviye ilerlemesinde sayılmaz, başka bir şey bozulmaz. Aynı rutin yeni kelimenin görsel kaydını da açmalıdır (aşağıda "Yeni kelimede görsel"); kaydı olmayan kelimede `test-kelime` kırmızıya döner.
- Eşleme: küçük harf; tam eşleşme yoksa tire/boşluk değişkeni ve çoğul eki atılmış hâl (`noodles` → `noodle`). Bir başlık birden çok sözcük türünde geçiyorsa en düşük seviye alınır. Listede olmayan çok kelimeli ifadeler (`bumper cars`, `life jacket`…) ve listede bulunmayan kelimeler etiketsiz kalır.
- `node scripts/test-kelime.mjs`, `cefr` alanının yalnız `A1`, `A2`, `B1` alabildiğini denetler.

> Kaynak: The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. https://www.cefr-j.org/download.html (erişim: 12 Aralık 2026). Lisans: telif hakkı Tokyo Yabancı Diller Üniversitesi Tono Laboratuvarı'na aittir; uygun kaynak gösterilerek araştırma, eğitim ve ticari amaçla ücretsiz kullanılabilir, kaynak gösterilerek değiştirilip başka bir kelime listesi türetilebilir. Liste hata içerebilir; laboratuvar kullanımından doğan zarardan sorumlu değildir. Dosyanın kendisinin yeniden dağıtımı açıkça izinli olmadığı için depoya konmaz.

**Cambridge paketleri** (`source: "yle-movers"` ya da `"yle-flyers"`): Cambridge'in *Pre A1 Starters, A1 Movers and A2 Flyers Wordlists* belgesindeki konu listesinden (thematic vocabulary list) konu başına 6–14 kelimelik gruplar. Bu gruplarda `lesson`/`period` yoktur; `source` alanı yalnız bu iki değeri alabilir, Novakid gruplarında hiç yazılmaz. Novakid'de zaten olan kelimeler, dilbilgisi kelimeleri (edat, zarf, sayı), özel adlar ve eş anlamlı tekrarlar alınmadı. Yeni Novakid dersi her zamanki gibi `lesson` tarihiyle eklenir; Cambridge gruplarına dokunmak gerekmez.

### Görseller

Kart görselleri **yalnız onaylı sembol setlerinden** gelir ve **her biri gözle doğrulanır**; gerçek fotoğraf ve bizim ürettiğimiz (Flux vb.) görsel kullanılmaz. Görsel kelimenin anlamını 8–9 yaşındaki bir çocuğa açıkça göstermiyorsa (soyut kelimeler: *comedy, idea, because, important*; ay ve gün adları; aynı gruptaki başka kelimeyle karışan görsel) kelime **görselsiz** kalır: emoji ya da "yakın" bir resim de gösterilmez, kelime yalnız yazılı/sesli sorularda çıkar. Yanıltıcı bir görsel, görselsiz karttan kötüdür (ör. eskiden *comedy* kartında gülen yüz emojisi vardı; o komediyi değil gülmeyi gösteriyordu).

- Kararlar: `kelime/content/gorsel-secim.json`, kelime başına bir satır: `{"<id>": {"kaynak", "ref", "karar", "not", "onceki"}}`.
  - `karar`: `uygun` (eski görsel gözle doğrulandı), `degis` (yeni görsel seçildi, gözle doğrulandı), `yok` (görselsiz; `not` alanında neden), `bekliyor` (otomatik aday, gözle doğrulanmadı: **gösterilmez**).
  - `kaynak`/`ref`: `arasaac` + piktogram no, `mulberry` + `EN/<ref>.svg` adı, `openmoji` + hexcode. `onceki`: değişen kaydın eski görseli (`flux` ya da `arasaac:<no>`).
- Kurulum: `python3 scripts/kelime-gorsel.py kur` (Pillow; Mulberry için `cairosvg` ya da `rsvg-convert`): `uygun`/`degis` kayıtlarının görselini kaynaktan indirir, beyaz zeminli **384×384 webp** yazar (`img/kelime/<id>.webp`), diğer kelimelerin webp'sini siler ve `img/kelime/index.json`'u (`{"<id>": "img/kelime/<id>.webp"}`) yeniden yazar. İndirmeler `~/.cache/gulce-evren/kelime-gorsel/` altında tutulur, depoya girmez.
- Uygulama yalnız `index.json`'daki kelimeye resim koyar (`K.hasPic`); dizinde olmayan kelime resimli soru türüne (dinle-resmi bul, resme bak-seç) girmez, resimli soruda yanlış şıklar da yalnız resimli kelimelerden seçilir. Kelime defterinde görselsiz kelimenin yanında yalnız baş harfi durur.
- `node scripts/test-kelime.mjs` denetler: her kelimenin kaydı var; gösterilen her görselin kaydı `uygun`/`degis` ve kaynağı arasaac/mulberry/openmoji; Flux kaydı yok; `yok`/`bekliyor` görsel gösterilmez; iki kelime aynı görseli paylaşmaz; dizinde olmayan dosya yok; kullanılan her kaynak `.credit` satırında lisansıyla anılıyor; görselsiz kelimeler hiçbir yörüngede resimli soruya girmiyor.

#### Yeni kelimede görsel (20:41 Novakid rutini dahil)

1. Kelimeyi `kelimeler.json`'a ekle, sonra `python3 scripts/kelime-gorsel.py denetle` (kaydı olmayanları listeler).
2. `python3 scripts/kelime-gorsel.py aday <id> [<id> ...]` (gerekirse `--sorgu "roller coaster,big dipper"`): ARASAAC (`api.arasaac.org/api/pictograms/en/bestsearch|search/<kelime>`), Mulberry (ad eşleşmesi) ve OpenMoji (ad/etiket eşleşmesi) adaylarını getirir, kodlu bir **temas tablosu PNG'si** yazar ve kaydı olmayan kelimeye ilk adayla `bekliyor` kaydı açar. `bekliyor` kelime gösterilmez; test geçer, kelime yazılı sorularda çalışır.
3. **Tabloya gözle bak.** Görsel anlamı çocuğa açıkça gösteriyor ve aynı gruptaki bir kelimeyle karışmıyorsa `python3 scripts/kelime-gorsel.py onayla <id> <kod>` (ör. `A2`, `M1`, `O1`); göstermiyorsa `python3 scripts/kelime-gorsel.py yok <id> --not "neden"`. Öncelik: ARASAAC → Mulberry → OpenMoji (OpenMoji yalnız nesnenin kendisini birebir gösteriyorsa).
4. `python3 scripts/kelime-gorsel.py kur`, `node scripts/test-kelime.mjs`, `sw.js` VERSION artır.

Görseli gözle doğrulayamayan otomatik bir akış (ör. görüntüye bakamayan rutin) 2. adımda durur: kelime `bekliyor` kalır ve görselsiz çalışır; onay kurucuya ya da bir sonraki el ile çalışmaya bırakılır. Otomatik akış `onayla` çalıştırmaz.

> Görsel kaynakları ve lisansları (resmî sayfalardan doğrulandı, 12 Aralık 2026):
> - **ARASAAC** piktogramları: yazar Sergio Palao, sahibi Gobierno de Aragón (İspanya), kaynak https://arasaac.org. Lisans **CC BY-NC-SA 4.0** (arasaac.org kullanım koşulları; sitedeki lisans bağlantısı `creativecommons.org/licenses/by-nc-sa/4.0`). Ticari olmayan kullanım içindir; türev aynı lisansla paylaşılır; yazar, sahip, kaynak ve lisans anılır.
> - **Mulberry Symbols**: © 2018-2026 Steve Lee (tasarım Garry Paxton), https://mulberrysymbols.org. Lisans **CC BY-SA 4.0** (resmî depo `github.com/mulberrysymbols/mulberry-symbols`, `LICENSE.txt` ve site metni `docs/README.md`). Önerilen atıf: "Mulberry Symbols by Steve Lee are licenced under CC BY-SA 4.0".
> - **OpenMoji** (sürüm 17.0.0): https://openmoji.org, lisans **CC BY-SA 4.0** (openmoji.org/faq). Önerilen atıf: "All emojis designed by OpenMoji – the open-source emoji and icon project. License: CC BY-SA 4.0".
> - Değişiklik: görseller yeniden boyutlandırılıp 384 px beyaz zemine yerleştirildi (webp). Atıf kelime sayfasının altındaki `.credit` satırındadır.

## Ses ve kelime oyunları (`ses/`)

Okumanın temeli için iki yol birlikte yürür: **phonics** (harfin sesi, sesten kelime) ve **Dolch sık kelimeleri** (sight words). Günlük set **12 soru** (6 phonics + 6 Dolch), 3–5 dakika. Ses tarayıcının `speechSynthesis`'iyle, Amerikan İngilizcesi (en-US).

- **Sesi duy, harfi seç**: kelime okunur, ekranda boşluklu yazılır (`_un`, `c_t`, `__ip`); boşluğa gelen harf ya da harf grubu 4 şıktan seçilir. Tek harf sesi yalnız okunmaz, kelimenin içinde duyulur ("the first sound in sun"). Sesi aynı olan birimler (c/k/ck/q) aynı soruda şık olmaz.
- **Kelimeyi kur**: CVC, digraph, karışım, sessiz e ve ünlü takımı kelimeleri; söylenen kelime ses kartlarıyla (sh, ck, ai tek kart) sırayla dizilir, bir şaşırtma kartı vardır. En çok bir yanlış doğru sayılır; üç yanlıştan sonra doğru kart parlar.
- **Hızlı bakış (sight word flash)**: Dolch kelimesi kısa süre görünür (0,9–1,8 sn, yörünge yükseldikçe kısalır), sonra okunur ve 4 şıktan seçilir. Şıklar önce aynı seviyeden, baş harfi ya da boyu benzeyenlerden; okunuşu aynı kelimeler (to/two/too, there/their, I/eye…) şık olmaz. Yanlışta örnek cümle okunur.
- **Aralıklı tekrar**: Kelime Kâşifi'yle aynı yörüngeler (1, 2, 4, 7, 14 gün). Yanlış öğe setin sonunda bir kez daha ve ertesi gün yine gelir.
- **Phonics basamakları** (`content/phonics.json`, 11 basamak, basamak başına 10–20 kelime): Harf sesleri 1 (a m s t p f i n o d c u g) → bu harflerle CVC → Harf sesleri 2 → bütün kısa ünlülerle CVC → sh, ch → th, ck → başta karışım (fl, st…) → sonda karışım (nd, mp…) → sessiz e (a_e, i_e / o_e, u_e) → ünlü takımları (ai, ee, oa). Bir basamağın %80'i Ay yörüngesine çıkınca (iki ayrı günde doğru) sonraki açılır; harf basamağındayken o harflerle kurulan kelime basamağı da açıktır. Sıra UFLI Foundations'ın kapsam ve sırasını genel hatlarıyla izler; kelimeler, Türkçe karşılıklar ve basamaklar bu proje için yazıldı, UFLI materyali kopyalanmadı.
- **Dolch** (`content/dolch.json`): 220 servis kelimesi (Pre-primer 40, Primer 52, 1st grade 41, 2nd grade 46, 3rd grade 41) ve 95 isim, her kelimede Türkçe karşılık ve A1 örnek cümle. Yeni kelimeler seviye sırasıyla gelir; her 4 yeni kelimeden biri isimdir.
- Kayıt `gulce.ses` anahtarında (`Gulce.store`; buluta eşitlenir, veli cihazında `.veli` ekiyle ayrı): `items` (`p:<id>` / `d:<id>` başına yörünge, sonraki tarih, doğru/yanlış), `sessions`, `run` (yarım kalan set).
- Veli ekranında: Dolch seviyesi, öğrenilen Dolch kelime sayısı (4. yörünge ve üstü), phonics basamağı ve zorlandıkları.
- `node scripts/test-ses.mjs` içeriği (Dolch 220+95, tekrar yok, her kelimede örnek cümle; phonics birimleri) ve mantığı (şık üretimi, Leitner, günlük set, basamak ilerlemesi) denetler.

### Kaynak

- Dolch listesi: E. W. Dolch, "A Basic Sight Vocabulary", *The Elementary School Journal* 36(6), 1936; kamu malı. Doğrulama: Wikipedia, [Dolch word list](https://en.wikipedia.org/wiki/Dolch_word_list) (servis kelimeleri güncel sürümden, 2. sınıfa sonradan kaynaksız eklenen *left* hariç; 95 isim [22 Ekim 2021 sürümünden](https://en.wikipedia.org/w/index.php?oldid=1051238310), sonraki sürümde *good-bye* çıkarılıp *goat, woman, women* eklenmiş) ve dolchword.net'in 220 kelimelik sıklık listesi (iki kaynak 220 kelimede birebir aynı).
- Phonics sırası: UFLI Foundations (University of Florida Literacy Institute) kapsam ve sırası esas alındı; içerik özgündür.

## Captain Nova Konuşma Atölyesi (`konusma/`)

"Captain Nova" adlı uzay kâşifiyle gerçek zamanlı, sesten sese İngilizce sohbet (Gemini Live, `models/gemini-4-live`). Büyük **Konuşmaya başla** düğmesi; ilk seferde tarayıcı mikrofon izni ister. Durumlar: bağlanıyor (yörünge döner), dinliyorum (yeşil gezegen sesle büyür), konuşuyor (sarı dalgalar). Gülce konuşunca model susar (sunucu tarafı ses algılama, `interrupted`). İsteğe bağlı altyazı son 3 satırı gösterir. Günlük görev değildir (`daily: false`).

- **Süre: günlük sınır** (oturum sınırı yok): Gülce'nin hesabına günde toplam **30 dk** (veli 15/30/45/60/90/120 dk seçer, "Bugün +15 dk" ekler). Sayım Worker'da (Cloudflare KV, gün Europe/Istanbul): bağlıyken dakikada bir `POST /sayac`, oturum biterken kalan saniyeler (sayfa kapanırken de, `keepalive`). Velinin denemeleri ayrı sayılır, Gülce'nin süresinden düşmez. Token yanıtındaki `kalanSn` ekranda geri sayılır; **2 dk kala** Nova'ya not gider (son bir soru, dinle, öv, vedalaş), Nova "goodbye" deyip ses bitince ya da süre sıfırlanınca oturum kapanır. Token'ın ömrü kalan + 1 dk olduğundan istemci kapatmasa da Gemini keser; bağlantı süre bitimine yakın koparsa istemci bunu "süre doldu" sayar. Sınır doluysa (`/token` 429) sayfa "Bugünlük Nova ile konuşma süren doldu, yarın görüşürüz!" der ve başlat düğmesi gizlenir. Kalan süre sayfa açılınca `GET /durum`'dan okunup "Bugün kalan süren" olarak yazılır.
- **Açık unutulmasın**: Gülce 2 dk hiç konuşmazsa (girişte ses etkinliği, yani transkripsiyon ya da araya girme yok) Nova'ya not gider, "Are you still there?" diye sorar; sonraki 1 dk da sessizse oturum kapanır. Sekme arkaya giderse oturum kapanır.
- Sohbet günlük sorularla ("How was your day?") başlar, konu 8–9 yaşa uygun alanlarda kendiliğinden ilerler; uzay yalnız Nova'nın karakterinde.
- **Token**: sayfa API anahtarı görmez. Giriş yapılmış hesabın Firebase ID token'ıyla (`GulceBulut.idToken()`) `konusma-worker`'dan tek kullanımlık token alınır. Giriş yoksa "Konuşmak için önce giriş yapılmalı" görünür.
- **Sohbet analizi**: oturum boyunca giriş/çıkış transkripsiyonları sırayla tutulur (yalnız bellekte). En az 1 dk süren sohbetin dökümü `POST /analiz` ile Worker'a gider; Worker bunu Gemini metin modeline (`gemini-3.5-flash-lite`, JSON çıktı + `responseSchema`) verir ve denetlenmiş sonucu döner: `ozet` (veliye Türkçe), `zorlandigi`, `hatalar` (`soyledigi` → `dogrusu`, kısa Türkçe açıklama), `iyiKullandigi`, `tekrarKelimeleri` (`en`, `tr`, `ex`), `sonrakiSohbet` (Nova'ya İngilizce not), `seviye` (A1/A2). Analiz talimatı: yalnız gerçekten olan hatalar, ses tanıma yanlışları hata sayılmaz, kişisel bilgi (adres, okul adı, telefon) özete yazılmaz. **Tam döküm hiçbir yerde saklanmaz**; analiz `gulce.nova` kaydına (`shared/nova.js`) son 30 oturum olarak yazılır ve bulut eşitlemesiyle veli ekranına gider.
- **Nova'nın hafızası**: yeni sohbette talimata son 3 analizin `sonrakiSohbet` notları ve `zorlandigi` listesi eklenir ("LAST TIME": doğal sohbette nazikçe yeniden kullan, sınav yapma, liste okuma). Hafıza varsa Nova açılışta geçen sohbete bir cümleyle değinir.
- **Protokol** (`konusma/canli.js`): SDK yok, çıplak WebSocket: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=<token>`. Giriş sesi 16 kHz 16-bit PCM (`realtimeInput.audio`, `audio/pcm;rate=16000`), çıkış 24 kHz. Bağlantı ~10 dakikada kapanır: `sessionResumption` açık, `goAway` gelince son handle ile yeni bağlantı açılır (belgeye göre aynı token `expireTime` içinde yeniden bağlanmada kullanılabilir; reddedilirse Worker'dan yeni token alınır). `contextWindowCompression` açık.
- **Ses** (`konusma/ses-worklet.js`): AudioWorklet. Mikrofon 16 kHz'e indirilip 100 ms'lik parçalarla gönderilir (yankı giderme, gürültü azaltma, otomatik kazanç açık); model sesi sırayla, 100 ms tamponla çalınır, araya girmede sıra temizlenir.
- **Talimat** (`konusma/talimat.js`, düzenlemek için tek dosya): A1-A2 kısa cümleler, her seferinde tek soru, nazik düzeltme, gerekirse çok kısa Türkçe yardım; çocuk güvenliği kuralları (kişisel bilgi yok, yaşa uygun konular, tıbbi/hukuki tavsiye yok). Konular `kelime/content/kelimeler.json`'dan: en yeni 3 Novakid dersi + rastgele 2 Cambridge grubu; kişisel bilgi çağrıştıran kelimeler (address, phone…) katılmaz.
- Kayıt `gulce.konusma` anahtarında (`Gulce.store`): `sessions` (`date`, `time`, `secs`, `topics`, `end`: `veda`, `sure`, `sessiz`, `dugme`, `arka`, `koptu`), `altyazi`. Analizler `gulce.nova`: `oturumlar` (son 30: tarih, süre, analiz alanları, `tekrar`), `kelimeler` ("Nova'dan tekrar", en çok 40).
- **Veli ekranı** "Captain Nova Konuşma Atölyesi" bölümü: günlük sınır seçimi (15/30/45/60/90/120 dk, yalnız veli hesabı değiştirebilir), "Bugün +15 dk", bugünkü kullanım / sınır / kalan; bugün / son 7 gün dakika ve sohbet sayısı; son 7 günde en sık zorlandıkları; her sohbetin raporu (tarih, süre, seviye, özet, zorlandıkları, hatalar söylediği → doğrusu, iyi kullandıkları, Kelime Kâşifi'ne eklenenler).
- **Oturum motoru** (`konusma/oturum.js`, `GulceKapsul`): token, mikrofon ve ses, günlük süre, 2 dk kala veda, sessizlik, sayaç, sekme arkaya gidince kapanış ve analiz gönderimi tek yerde. Captain Nova Konuşma Atölyesi ve Okuma köşesindeki "Nova ile sesli oku" aynı motoru kullanır; sayfaya özgü olan yalnız talimat, açılış notu ve görünüm.
- **Worker** (`konusma-worker/`, ayrıntı onun README'sinde): `POST /token`, `POST /sayac`, `GET /durum`, `POST /ayar`, `POST /analiz`; KV `GULCE_KONUSMA`.
- Test: `node scripts/test-konusma.mjs` (talimat ve hafıza, günlük süre ve sessizlik zamanlayıcısı, `gulce.nova` kaydı, protokol mesajları, sahte WebSocket'le yeniden bağlanma, ses işçileri, sayfa düzeni) ve `node scripts/test-konusma-worker.mjs` (Worker'ın saf mantığı ve uçları: gün anahtarı, sayaç üst sınırı, kalan süre, token ömrü, yetki, analiz şeması; sahte KV ve sahte Gemini ile). Gerçek Gemini denemesi elle: `GEMINI_API_KEY=… node scripts/gercek-deneme-nova.mjs analiz|canli|okuma|ders|hikaye` (CI'da yok; `okuma` sesli okuma, `ders` Nova ile Dersler, `hikaye` Hikâye atölyesi denemesi).

## Nova ile Dersler (`dersler/`)

Captain Nova (Gemini Live; Captain Nova Konuşma Atölyesi'nin oturum motoru `konusma/oturum.js`) Amerikan ilkokulunda 2–3. sınıfta görülen matematik ve fen konularını **İngilizce** anlatır. Gülce Türkçesini okulda bildiği konuların İngilizce terimlerini öğrenir: Nova terimi tanıtır, söyletir, soru sorar, yanlışta ipucu verir, över. Günlük görev değildir (`daily: false`); ana sayfada Captain Nova Konuşma Atölyesi'nin hemen arkasında.

- **İçerik** `dersler/content/dersler.json`: 13 matematik + 10 fen dersi. Her ders: `id`, `konu` (`math`/`science`), `baslik` (İngilizce), `baslikTr`, `seviye` (`G2`/`G3`), `standart` (Common Core / NGSS kodu), `emoji`, `hedefler` (2–3 kısa İngilizce madde), `terimler` (`[{en, tr, ex}]`, 6–10; terimde emoji yok, kart görseli `kelime/content/gorsel-secim.json`'da), `ornekler` (`[{soru, cevap}]`, 4–6 gündelik örnek ya da problem). Ders eklemek için bu dosyaya kayıt ekle, `node scripts/dersler-kelime.mjs` ve `python3 scripts/cefr-ekle.py` çalıştır; yeni terimlerin görselini Kelime Kâşifi'ndeki gibi seç (`python3 scripts/kelime-gorsel.py aday …`, gözle bak, `onayla`/`yok`, `kur`).
- **Akış**: ders seçimi (Math / Science sekmeleri, ders kartları, biten derste yıldız, en az ders bitirilen konudan "Sıradaki ders"; liste kayar). Ders kartına dokununca Nova aynı dokunuşta kendiliğinden başlar (ses bağlamı ve mikrofon izni bu kullanıcı hareketinde, "Nova geliyor…"). Ders ekranı kaydırmadan sığar: terim kartları (İngilizce + küçük Türkçe), Nova'nın şu anki cümlesi büyük yazıyla (çıkış transkripsiyonundan), hedefler.
- **Talimat** `konusma/talimat.js` `dersTalimati(ders, ad, hafiza)`: A1–A2 çok basit İngilizce, kısa turlar, her terimi tanıt → söylet → terimle soru sor; yanlışta ipucu; iki kez takılırsa tek kısa Türkçe ipucu; 3–5 anlama sorusu; 6–8 dk, sonra kısa özet ve veda; en az her iki turda bir Gülce konuşur. Güvenlik bölümü sohbet ve okumayla ortak. Hafıza: yalnız önceki derslerin analiz notları (`GulceNova.dersHafizasi`). 8 dk dolunca istemci toparlama notu yollar.
- **Araçlar** (function calling, `NON_BLOCKING`, yanıt `SILENT`): `terimi_goster({en})` terim kartını öne çıkarır, `hedef_tamam({index})` (1'den) hedefi işaretler, `ders_bitti()` Nova'nın sözü bitince oturumu kapatır ve kutlamayı açar. Çift tetikleme `dersler/logic.js` `aracIsle`'de süzülür (aynı terim art arda, işaretli hedef, ikinci `ders_bitti` etki üretmez).
- **Süre**: aynı günlük Nova süresinden düşer (`/token`, `/sayac`); sessizlik, 2 dk kala veda (`NOT.dersVeda`) ve sekme gizlenince kapanma `oturum.js`'ten.
- **Analiz**: en az 1 dk süren dersin dökümü `POST /analiz`'e `tur: "ders"` ile gider (ders başlığı, konu, terimler, hedefler). Worker ortak alanların üstüne `ders: {anladigi, zorlandigi, dogruCevap, soruSayisi, veliOzeti}` döndürür; `tekrarKelimeleri` dersin terimleriyle sınırlanır. Sonuç `gulce.nova`'ya `tur: "ders"` ile yazılır (ders terimleri "Nova'dan tekrar"a ikinci kez girmez, zaten ders grubunda). Eski Worker `ders` alanı döndürmezse kayıt yine olur, yalnız sayılar boş kalır.
- **Kayıt** `gulce.dersler` (`Gulce.store`, bulut eşitlemesi kapsar): `sessions` (`date`, `time`, `t`, `ders`, `konu`, `secs`, `tamam`, `hedef`, `hedefSayisi`, `dogru`, `soru`), `dersler` (ders başına `tamam`, `tarih`, `ilk`, `sayi`, `dogru`, `soru`, `yildiz`), `sekme`. Ders, Nova `ders_bitti` çağırınca ya da bütün hedefler işaretlenince biter. Yıldız: bitirmek 1, bütün hedefler +1, analizde doğru/soru en az %70 +1 (en iyisi kalır).
- **Kelime Kâşifi**: her dersin terimleri `kelimeler.json`'da ders başına bir statik grup (`source: "nova-ders"`, `ders: <id>`, başlık "Math words: …" / "Science words: …"). Gruplar `node scripts/dersler-kelime.mjs` ile üretilir (CI'da `--check`); bankada zaten olan kelime (ör. *leaf*, *square*, *weather*) gruba ikinci kez girmez. Grup yalnız ders bitince açılır (`GulceDersler.kelimeKilidi`, `gulce.dersler`'den); veli ekranındaki CEFR sayımı da kilitli kelimeleri saymaz. Görsel: öteki kelimeler gibi onaylı sembol setlerinden, gözle seçilir (`kelime/content/gorsel-secim.json`): işlem ve karşılaştırma işaretleri, saatler, kesirler, şekiller, bitki/hayvan/beden terimleri resimli; soyut terimler (product, factor, gravity, attract…) ve aynı derste başka terimle karışacak olanlar görselsizdir, Kelime Kâşifi'nde yazılı/sesli sorularda çıkar. Emoji ve `flux` alanı yoktur.
- **Nova gelemezse** (girişsiz, süre dolmuş, izin yok, internet yok) ders ekranı yine açılır: terimlere dokununca tarayıcı okur, örnekler "Cevabı göster / Sonraki örnek" ile kendi kendine çalışılır; ders bitmiş sayılmaz.
- **Veli ekranı** "Nova ile Dersler": biten ders sayısı, konu başına ilerleme çubuğu, biten dersler (yıldız), son derslerin raporu (veli özeti, anladıkları, zorlandıkları, doğru/soru). Haftalık özet (`veli/hafta.js`) dersleri de sayar.
- **Deneyle (PhET simülasyonları)**: dersle eşleşen bir simülasyon varsa ders ekranında "🧪 Deneyle" düğmesi çıkar. Sim tam ekran açılır (`iframe`, `sandbox="allow-scripts allow-same-origin"`: açılır pencere ve dış bağlantı açılmaz), üstte büyük "‹ Derse dön" düğmesi, tabletin geri tuşu da kapatır. Nova dersi sürüyorsa sim açılınca ve kapanınca Nova'ya sessiz bağlam notu gider (`K.bilgi`), Nova Gülce'ye ne gördüğünü sorabilir.
  | Simülasyon | Sürüm (yayın) | Ders | Boyut |
  |---|---|---|---|
  | Make a Ten | 1.0.32 (2025-09-03) | `addition` | 3.1 MB |
  | Number Compare | 1.0.11 (2026-03-10) | `comparing-numbers` | 2.4 MB |
  | Arithmetic | 1.2.7 (2026-03-27) | `multiplication`, `division` | 2.9 MB |
  | Fractions: Intro | 1.0.31 (2025-12-15) | `fractions` | 2.4 MB |
  | Area Builder | 1.1.36 (2026-03-16) | `shapes` | 1.2 MB |
  | States of Matter: Basics | 1.2.21 (2026-02-10) | `states-of-matter` | 1.8 MB |
  | Forces and Motion: Basics | 2.6.2 (2026-02-24) | `forces` | 4.6 MB |
  | Faraday's Electromagnetic Lab | 1.0.5 (2026-02-09) | `magnets` | 2.7 MB |

  Toplam ~21 MB. Dosyalar `dersler/phet/<sim>_en.html`, katalog `dersler/content/deneyler.json` (sim, sürüm, yayın tarihi, dersler, Nova notu, kaynak, orijinal dosyanın SHA-256'sı). Simler `sw.js` SHELL'inde **yok**: bir sim ilk açılınca önbelleğe girer, sonra internetsiz açılır.
  - **Lisans**: PhET'in 29 Mart 2026'dan **önce** yayımlanan HTML simülasyonları **CC BY 4.0** ([phet.colorado.edu/en/licensing/html](https://phet.colorado.edu/en/licensing/html), 12 Aralık 2026'da okundu). Sitedeki güncel sürümler 2026 sonbaharında yeniden derlenmiş ve bu metnin dışında kalıyor (yeni lisans: kurucu kararı bekliyor), bu yüzden her simin 29 Mart 2026 öncesi derlenmiş sürümü adıyla indirilir; betik dosyadaki `phet.chipper.buildTimestamp`'i denetler.
  - **Künye** (lisansın istediği metin, simin hemen altında): "Simulation by PhET Interactive Simulations, University of Colorado Boulder, licensed under CC BY 4.0 (https://phet.colorado.edu)". PhET logosu simin içinde görünür kalır.
  - **Değişiklikler** (künyede yazar): izleme betikleri (PhET sayım pikseli, Google Tag Manager, Google Analytics ve PhET sunucusunun eklediği Cloudflare Web Analytics) çıkarıldı; `<head>`'e dış kökene her isteği engelleyen bir Content-Security-Policy eklendi (güncelleme denetimi dahil); iframe ayrıca `?yotta=false` ile açar. area-builder dosyasının başındaki PhET derleme artığı `<<<<<<< HEAD` satırı silindi.
  - Yeniden indirme / sim ekleme: `python3 scripts/phet-indir.py` (listesi betiğin başında; 29 Mart 2026 sonrası sürümde durur). Sonra `sw.js` `VERSION` artırılır.
- Test: `node scripts/test-dersler.mjs` (şema, en az 10+10 ders, terim alanları, Kelime Kâşifi grupları, araç işleme ve çift tetikleme, kayıt, sayfa düzeni, PhET katalogu: dosyalar, sürüm ve yayın tarihi, izleme betiği ve CSP, künye, `sw.js` kuralı). Gerçek deneme elle: `GEMINI_API_KEY=… node scripts/gercek-deneme-nova.mjs ders`.

### Kaynaklar

Konu ve terim seçimi ABD'nin resmî standartlarına dayanır; ders kayıtlarındaki `standart` alanı ilgili kodu verir.

- Matematik: [Common Core State Standards for Mathematics](https://www.corestandards.org/Math/), 2. sınıf ([corestandards.org/Math/Content/2/](https://www.corestandards.org/Math/Content/2/)) ve 3. sınıf ([corestandards.org/Math/Content/3/](https://www.corestandards.org/Math/Content/3/)): 2.NBT.A.1 (basamak değeri), 2.NBT.A.4 (karşılaştırma), 2.NBT.B.5 (toplama/çıkarma), 2.OA.C.3 (tek/çift), 2.OA.C.4 ve 3.OA.A.1, 3.OA.C.7 (çarpma), 3.OA.A.2, 3.OA.B.6 (bölme), 3.NF.A.1 ve 2.G.A.3 (kesirler), 2.MD.C.7 (saat), 2.MD.C.8 (para), 2.MD.A.1 (uzunluk), 2.G.A.1 ve 3.G.A.1 (şekiller), 2.OA.A.1 ve 3.OA.D.8 (problemler). Erişim: 12 Aralık 2026.
- Fen: [Next Generation Science Standards](https://www.nextgenscience.org/), 2. ve 3. sınıf performans beklentileri: 2-LS2-1 (bitkilerin ışık ve suya ihtiyacı), 2-LS4-1 (yaşam alanları), 3-LS1-1 (yaşam döngüleri), 2-PS1-1 ve 2-PS1-4 (maddenin halleri, ısıtma/soğutma), 3-PS2-1 (kuvvet), 3-PS2-3 ve 3-PS2-4 (mıknatıslar), 3-ESS2-1 (hava ve mevsimler), 2-ESS2-3 (yeryüzünde su; katı ve sıvı). NGSS'te 2–3. sınıfa düşmeyen ama bu yaşta okutulan üç konu komşu sınıflara bağlıdır: gece-gündüz 1-ESS1-1 ve 5-ESS1-2, insan vücudu 4-LS1-1 (hazırlık), su döngüsü 2-ESS2-3 ve 2-PS1-4 üzerine (hazırlık). Erişim: 12 Aralık 2026.
- Terimlerin Türkçe karşılıkları ve örnek cümleler bu depo için yazıldı; bilgiler yalnız kesin doğru olanlardan seçildi (ör. 1 foot = 12 inç, 1 m = 100 cm, mıknatıs demir ve çeliği çeker, alüminyumu çekmez).

## Okuma köşesi (`okuma/`)

İngilizce resimli kitaplar (Global Storybooks, Book Dash, African Storybook; 52 kitap): rafta seviye sekmeleri ve kaydırmasız sayfalı raf (ekrana sığan kadar kitap, ‹ › ya da yana kaydırma), okuyucuda büyük resim ve büyük İngilizce metin. Hikâye kartına dokununca hikâye açılır ve Captain Nova kendiliğinden dinlemeye gelir (düğme yok; kayıtlı ses ve "Dinle" de yok). Sayfa düğmelerle, sağa/sola kaydırarak ya da Nova'nın kendiliğinden geçişiyle çevrilir. Son sayfada **Bitti** ile kısa bir kutlama çıkar ve hikâye rafta "Okundu" olarak işaretlenir. Yarım bırakılan hikâye kaldığı sayfadan açılır.

- Kayıt `gulce.okuma` anahtarında (`Gulce.store`): `sessions` (bitirilen her hikâye bir oturum: `date`, `time`, `story`, `title`, `level`, `pages`, `secs`), `stories` (hikâye başına `reads`, `last`, `page`), `trAcik`, `trNova` (Türkçe satır). Eski kayıtlardaki `auto` alanı artık okunmaz. Panoda günlük görevdir: günde bir hikâye bitirmek görevi tamamlar. Veli ekranında "Okuma köşesi" bölümü bugün/son 7 gün okunan hikâyeleri ve hikâye listesini gösterir.
- İçerik `okuma/content/hikayeler.json` (seviye, başlık, sayfalar `[{text, tr, img, ar?}]`, `credit`, ek kaynaklar `sources`) ve `okuma/content/<id>/NN.webp`. Sayfa `01` kapaktır (metni başlık). id: Global Storybooks `0001`-`0342`, Book Dash `bdNN`, African Storybook `asNN`. `ar` resmin en/boy oranıdır (yoksa kare); Book Dash çift sayfaları (~2) okuyucuda resmi üste, metni alta alır.
- Raf: `rafSayfala` (app.js) bir kartı ölçüp pencereye sığan sütun × satırı hesaplar; sayfa kaydırılmaz. Seçili seviye `gulce.okuma.rafSeviye`'de durur. Alçak yatay ekranda karşılama kutusu gizlenir.
- **Nova ile sesli okuma**: hikâye kartına (ya da kutlamadaki "Baştan oku"ya) dokununca kendiliğinden başlar. `K.baslat()` bu dokunuşun içinde çağrılır: ses bağlamı (`AudioContext`, hemen `resume`) ve mikrofon izni kullanıcı hareketinde açılır, tarayıcı sesi engellemez. Bağlanırken üstte "Nova geliyor…" göstergesi görünür. Hikâyeden çıkınca (Raf, geri tuşu), kutlamada ya da sekme gizlenince oturum kapanır ve süre sayımı durur. Gülce sayfayı kendi sesiyle okur; Captain Nova (Gemini Live, Captain Nova Konuşma Atölyesi'nin oturum motoru `konusma/oturum.js`) dinler. Talimat `konusma/talimat.js` `okumaTalimati`: takıldığı, atladığı ya da yanlış okuduğu kelimeyi tek başına söyler, Gülce tekrar eder; sohbete dalmaz. Sayfa değişince yeni sayfanın metni modele bağlam notu olarak gider (`clientContent`, `turnComplete: false`; yanıt beklemez, bağlantı açık kalır).
  - **Sayfa kendiliğinden geçer** (Gemini Live function calling): setup'ta `tools` içinde tek araç `sonraki_sayfa` (`talimat.js` `okumaAraclari`, `behavior: NON_BLOCKING`). Nova sayfa baştan sona doğru okununca (düzeltmelerden sonra) yalnız kısa bir övgü söyler ("Great! Next one.", "Well done, next page!") ve aracı çağırır; istemci (`okuma/app.js` `aracCagrisi`) `toolResponse`'u hemen yollar (`scheduling: SILENT`: model yanıta konuşmaz), Nova'nın turu bitip sesi susunca sayfa ilerler (tur sonu gelmezse 8 sn sonra). Çift tetikleme koruması: sayfa başına tek bekleyen geçiş; Gülce bu arada elle geçerse bekleyen silinir; bir sayfa iki kez geçilmez. Son sayfada araç çağrılmaz, kapanış övgüsü kalır: son sayfanın notu (`sayfaNotu`) bunun son sayfa olduğunu, `sonraki_sayfa`'nın çağrılmayacağını ve "next page" denmeyeceğini açıkça yazar (araç tanımdan çıkarılmaz; nota güvenilir). "Turn the page", "press next" gibi yönergeler talimatta yasak. Elle geçiş düğmeleri durur. Token `fieldMask: "model"` olduğundan setup istemciden gelir ve `tools` çalışır (12 Ara 2026 gerçek denemesi: `node scripts/gercek-deneme-nova.mjs okuma`).
  - **Türkçesi**: okuyucuda İngilizce metnin altında Türkçesi küçük ve soluk yazar. Nova ile sesli okumada varsayılan açık, normal okumada üstteki **Türkçesi** anahtarıyla açılır (kayıtta `trNova`, `trAcik`). Türkçe metin Nova'nın talimatına ve sayfa notlarına girmez; Nova yalnız İngilizceyi dinler.
  - **Hizalama** (`okuma/hizala.js`, saf, `scripts/test-okuma.mjs`): Gülce'nin transkripsiyonu sayfa metniyle en uzun ortak alt dizi ile eşlenir; okunan kelimeler yeşil, atlanan ya da Nova'nın yardım ettiği kelimeler turuncu (dalgalı alt çizgi). ASR'ye hoşgörülü: büyük/küçük harf, noktalama, aksan yok sayılır; kısaltmalar (don't, Mr), rakamlar (3, 21) ve sondaki -s farkı eşleşir.
  - **Süre**: Captain Nova Konuşma Atölyesi'yle aynı günlük Nova süresinden düşer (aynı `/token`, `/sayac`); sessizlik, 2 dk kala veda ve süre sonu aynı kurallarla.
  - **Analiz**: en az 1 dk süren oturumun dökümü, okunan sayfaların metni ve hizalaması `POST /analiz`'e `tur: "okuma"` ile gider; çıktıya ortak alanlara ek olarak `okuma` (`akicilik`: akici/gelisiyor/zorlaniyor, `takildigi`, `veliOzeti`) eklenir. Sonuç `gulce.nova`'ya `tur: "okuma"`, `hikaye`, `okuma` alanlarıyla yazılır: veli raporunda **"Sesli okuma"** etiketiyle, tekrar kelimeleri Kelime Kâşifi'nin "Nova'dan tekrar" grubunda. Döküm saklanmaz.
  - **Nova gelemezse** sayfalar yine okunur, yalnız Nova olmadan; sayfanın altında kısa, sıcak bir not nedenini söyler (uyarı/onay penceresi yok): girişsiz kullanım, günlük süre dolmuş, mikrofon izni reddedilmiş (izin yolu notta), internet yok. Bağlantı sırasında hata olursa da aynı not çıkar. Nova kapandıktan sonra rafa dönüp hikâyeyi yeniden açınca yine gelir.
- Servis çalışanı yalnız modül dosyalarını ve `hikayeler.json`'u kurulumda indirir; resimler ilk açılışta önbelleğe girer, açılan hikâye sonra internetsiz de okunur (Nova internetsiz gelmez).

### Hikâye ekleme

```
python3 scripts/okuma-indir.py 3 4 5     # Pillow gerekir; var olan hikâyeler korunur (Türkçesi de eklenir)
python3 scripts/okuma-indir.py --tr      # yalnız Türkçe metinleri yenile (medya inmez)
GEMINI_API_KEY=… python3 scripts/okuma-indir.py --tr --cevir   # Türkçesi olmayan sayfaları bir kez makineyle çevir
python3 scripts/okuma-bookdash.py        # Book Dash (GitHub bookdash/bookdash-books + bookdash.org künye), listesi betikte
python3 scripts/okuma-asb.py             # African Storybook (okuyucu sayfası), listesi betikte
python3 scripts/okuma-bookdash.py --tr-dosya ceviri.json   # Türkçe çeviri ekle ({"bd01": [kapak, sayfa2, ...]}); okuma-asb.py de aynı
node scripts/test-okuma.mjs
```

Betik seviye listesini ve hikâye sayfalarını siteden okur, resimleri 640 px'e kadar WebP'ye çevirir ve `hikayeler.json`'u yeniler; kayıtlı sesleri indirmez. Metin ve resim lisansı ikisi de **CC BY** olmayan (ör. CC BY-NC) ya da lisansı bulunamayan hikâye eklenmez; nedeniyle `skipped` listesine yazılır. Yeni hikâye eklendiyse `sw.js` içindeki `VERSION` artırılır. `node scripts/test-okuma.mjs` her sayfanın metnini, Türkçesini (`tr`, sayfa sayısı eşleşmesi), resmini ve atıf/lisans alanlarını denetler; kayıtlı ses (mp3, `audio`) kalmadığını da denetler.

**Türkçe metinlerin kaynağı:** Global Storybooks'un Türkçe sürümü (`https://global-asp.github.io/storybooks-english/stories/tr/<id>/`, aynı sayfa düzeni, CC BY; çevirmen künyede `trTranslator`, lisans `licenses.textTr`). Global Storybooks'tan gelen 15 hikâyenin 161 sayfasının hepsi bu kaynaktan. Book Dash ve African Storybook kitaplarının Türkçe sürümü yok: 37 kitabın 462 sayfası yapay zekâ (Claude) çevirisidir, sayfada `"trMakine": true`, künyede `credit.trNote` yazar. Türkçesi bulunmayan hikâye ya da sayfa eklenirse `--cevir` onu derleme zamanında bir kez `gemini-3.5-flash-lite` ile çevirir ve sayfaya `"trMakine": true` yazar; makine çevirisi olan metinler bu alandan bilinir (README'deki sayı da güncellenir). Anahtar yalnız kabuk değişkeninde tutulur.

### Kaynak ve lisans

- Kaynak: [Global Storybooks: Multilingual English Storybooks](https://global-asp.github.io/storybooks-english/) (kod: [global-asp/storybooks-english](https://github.com/global-asp/storybooks-english)). Hikâyeler aslen [African Storybook](https://africanstorybook.org/) hikâyeleridir.
- Resimler: [global-asp/gsn-imagebank](https://github.com/global-asp/gsn-imagebank); deponun README tablosu her hikâyenin resim lisansını ayrı ayrı verir. Kayıtlı sesler (gsn-audio) artık kullanılmıyor ve depoda yok.
- Eklenen hikâyelerin hepsi CC BY'dir (sürüm hikâyeye göre 3.0 ya da 4.0; `credit.licenses` alanında metin ve resim için ayrı ayrı yazar). Resimler WebP'ye çevrildi ve küçültüldü; metin değiştirilmedi.
- Atıf (yazan, çizen, çeviren, Türkçesi, kaynak bağlantısı, lisans) her hikâyenin son sayfasında ve rafın altındaki "Hikâyeler ve lisanslar" bölümünde görünür.
- Book Dash: [bookdash.org](https://bookdash.org/), CC BY 4.0 (her kitabın sayfasındaki JSON-LD lisansı denetlenir). Metin ve yazısız resimler [bookdash/bookdash-books](https://github.com/bookdash/bookdash-books) deposundan; künye (yazar, çizer, tasarımcı) kitap sayfasından; künyede Book Dash'in istediği "Originally published by Book Dash under a Creative Commons CC BY 4.0 license." cümlesi ve yapılan değişiklik yazar. Depoda resmi olmayan 9 kitap ve uygun bulunmayan (korkutucu, üzücü, siyasi, uzun) kitaplar alınmadı.
- African Storybook: [africanstorybook.org](https://africanstorybook.org/) ([kullanım koşulları](https://africanstorybook.org/terms.php)); yalnız arka kapakta "Creative Commons: Attribution 4.0" yazanlar. Çizer adı olmayan (Abby and Layla) alınmadı.
- Seviye 1 ve 2'deki 26 hikâyeden 11'i (Look at the animals, School clothes, Where is my cat?, Feelings, Cooking, My body, Hair, Lazy little brother, Weather book, Two, Andiswa Soccer Star) **CC BY-NC** olduğu için eklenmedi. Seviye 3-5'teki CC BY hikâyeler içerik (üzücü/korkutucu, dinî motif) ve uzunluk nedeniyle alınmadı.

## Hikâye atölyesi (`hikaye/`)

Gülce Captain Nova ile **Türkçe** sesli konuşarak istediği uzunlukta (en az 4 sayfa, üst sınır yok) kendi hikâyesini kurar; her sayfanın resmini kendisi çizer ya da açık lisanslı resim bankasından seçer. Biten hikâye kapaklı bir kitap olarak rafa girer, rafta sayfa sayfa okunur.

- **Akış**: Rafta "Yeni hikâye" → atölye açılır ve Nova aynı dokunuşta kendiliğinden gelir (`K.baslat()` dokunuşun içinde). Nova kısa, sıcak Türkçe cümlelerle sorar (kahraman kim, nerede, ne oluyor, nasıl çözülüyor, nasıl bitiyor), Gülce'nin fikirlerini kullanır, kendi fikrini dayatmaz. Her adımdan sonra bir sayfayı `sayfa_yaz` ile yazar; metin ekranda belirir, Nova okuyup "değiştirmek ister misin?" diye sorar. En az 4 sayfa ve bir son olunca başlığı sorar (`baslik_yaz`), sonra `hikaye_bitti` ile vedalaşır; Nova susunca oturum kapanır ve "resim zamanı" notu çıkar. Yarım hikâye rafta "Yarım kalan" olarak durur, "Nova'yı çağır" ile sürer.
- **Elle düzenleme**: her sayfa "Değiştir" ile yazılabilir, silinebilir, "+" ile yeni sayfa eklenir; başlık üstte yazılır. Nova açıkken yapılan değişiklik modele sessiz bağlam notu olarak gider (`hikayeNotu("duzenledi")`). "Kitabı bitir" en az 4 sayfa ve başlık ister; resmi olmayan sayfa varsa sorar.
- **Nova yokken**: giriş yoksa, günlük süre bittiyse, mikrofon izni yoksa ya da internet yoksa atölye yine çalışır: yazı elle yazılır, resim seçilir ya da çizilir; altta nedenini söyleyen kısa not görünür.
- **Talimat ve araçlar** (`konusma/talimat.js`): `hikayeTalimati({ad, dil, baslik, sayfalar, enAz, enCok})`, `hikayeAraclari()` (`sayfa_yaz {no, metin}`, `baslik_yaz {baslik}`, `hikaye_bitti`; hepsi `NON_BLOCKING`), `hikayeNotu(tur, dil, v)`. `dil: "tr" | "en"`: şimdilik Türkçe kullanılıyor, İngilizce kip aynı parametreyle açılır (okuyucunun `speechSynthesis` dili de `dil`'den gelir). Ortak `guvenlik()` uygulanır: hikâyeye Gülce dışında gerçek ad-soyad, okul, adres, telefon yazılmaz (Nova uydurma bir masal adı önerir); korkutucu ya da şiddet içeren fikirler nazikçe yumuşatılır. İstemci de metni süzer (`logic.js` `metinTemizle`: e-posta, bağlantı ve uzun rakam dizileri maskelenir, sayfa en çok 240 karakter). Nova bütün hikâyeyi tek sayfaya yazmaya kalkarsa (3'ten çok cümle) istemci metni 2'şer cümlelik sayfalara böler ve Nova'ya bildirir. Araç yanıtları `scheduling: SILENT`.
- **Süre**: Nova süresi ortak günlük sınırdan düşer (aynı `/token` akışı, `fieldMask: "model"`, setup ve araçlar istemciden). Worker'da değişiklik yok; hikâye dökümü `/analiz`'e gitmez, saklanmaz.
- **Nova çizsin (yapay zekâ resimleri)**: hikâye bitince (Nova'nın "resim zamanı" notu, atölyede ve kutlamada) ve rafta resmi eksik kitapta (okuyucunun kapağında, rafta "✨ N resim yok" rozeti) büyük "✨ Resimleri Nova çizsin" düğmesi resimsiz ve yazısı değişmiş AI sayfalarını sırayla çizdirir ("3/5 · Sayfa 3 çiziliyor…", önizleme, "Dur"). Atölyede tek sayfa için "✨ Nova çizsin / 🔄 Yeniden çiz"; elle çizim ve resim bankası aynen duruyor. Eski kitaplar da sonradan resimlenir.
- **Arka planda çizim**: Nova'yla yazılan her sayfanın resmi, sayfa yazıldıktan 6 sn sonra (Nova aynı sayfayı düzeltirse süre baştan) arka planda sırayla çizilir; pencere açılmaz, sohbet sürer ("🖌️ Nova resim çiziyor: sayfa 3…" notu). Nova hikâyeyi bitirince kalan resimsiz sayfalar da kuyruğa girer. Nova sayfayı yeniden yazarsa AI resmi kendiliğinden yeniden çizilir; elle yapılan düzenlemede yalnız "yeniden çiz" önerisi çıkar. Elle çizilen ya da seçilen resme dokunulmaz. Giriş/sınır/ağ hatasında arka plan çizimi o oturumda durur.
  - **Akış**: istemci `konusma-worker` `POST /resim`'e yalnız kitabın metnini (başlık, dil, sayfalar), sayfa numarasını ve aynı kitabın önceki AI resimlerini (kapak + bir önceki, en çok 2, referans) gönderir (`logic.js` `aiGovde`). Serbest prompt alanı yok; prompt Worker'da kurulur (`konusma-worker/README.md`). Gelen resim 768×576'ya küçültülüp WebP olarak (en çok 150 KB dataURL) IndexedDB'ye ve buluttaki resim belgesine yazılır (`{tur: "cizim", anahtar, ai: true}`); 1. sayfanın resmi kapak kopyası olur (192×144, `KAPAK_UST`).
  - **Tutarlılık**: Worker önce kitabın bütününden bir karakter/üslup kartı çıkarır (karakterler adsız, sabit görünüm; her sayfaya sahne), aynı kitabın bütün sayfaları aynı kartı ve önceki sayfaların resmini referans alır. 13 Ara 2026 denemesinde (5 sayfa) tavşan, atkısı, kız ve canavar bütün sayfalarda aynı kaldı.
  - **Künye** (kitabın karakter hafızası): ilk resimde yazılan sabit görünümler (göz, saç/tüy, ten, boy, her zamanki kıyafet) ve tekrar eden mekânlar `kitap.kunye`'de durur (`{v, i}`, Worker imzalı; imzası tutmayan yok sayılır, serbest prompt giremez) ve her resim isteğiyle gider. Hikâye uzayınca eskiler aynen kalır, yalnız yeni karakter eklenir. Kıyafet ortama göre değişebilir (karda mont), göz ve saç değişmez. Künyesi olmayan eski kitapta görünümler çizilmiş resimlerden okunur.
  - **Resmi değiştir bağlamı**: metin modeli resmin şimdiki hâlini, sayfanın sahnesini, bütün hikâyeyi ve bu resme önceki istekleri (`resim.istekler`, son 8) görür; tek kelimelik istek ("şapka") bunların üstüne konur. Kalıcı görünüm değişirse ("Tuna'nın saçını siyah yap") künye güncellenir ve Worker karakterin göründüğü öbür sayfaları döner (`esitle`); istemci o AI resimlerini arka planda tek tek düzeltir (`resim.esit`, uygulama kapanırsa kitap açılınca sürer). Eskisine dön hepsini ve künyeyi geri alır. Deneme: `sigma-denetim.mjs --bolum hikaye-esitle`.
  - **Güvenlik ve sınır**: korkutucu/şiddet/gerçek kişi/marka/yazı yok (kart talimatı + sabit kurallar + Google güvenlik filtreleri en sıkı düzey); engellenen sayfada nazik mesaj ve "yeniden dene / kendin çiz". günlük resim sınırı yok (yalnız 500 resim emniyeti); emniyete takılırsa "Bugünlük resim hakkın doldu" (`aiHata`). Yazısı değişen AI sayfası "yeniden çiz" önerisiyle işaretlenir (`eski`), kendiliğinden yeniden çizilmez.
  - **Künye**: okuyucunun kapağında "Resimler: Nova (yapay zekâ)", son sayfada "resimleri yapay zekâ (Google Gemini) ile üretildi", rafın altında not.
- **Düzenleme**: rafta her kitapta büyük "✎ Düzenle", okuyucuda "✎ Düzenle"; taslak ve biten kitap aynı atölyede: başlık, sayfa yazısı (karakter adları dahil), sayfa ekleme ("+"), silme, "◀ Öne / Arkaya ▶", "🗑️ Kitabı sil". Silmeler uygulama içi onay penceresiyle. Elle yazılan ve Nova'nın yazdığı metne soyadı süzgeci (`soyadSil`: "Ayşe Yılmaz" → "Ayşe"; "Mavi Kedi", "Ayşe Teyze" gibi unvan/masal sözcükleri kalır) ve 240 karakter sınırı uygulanır. Kitap silinince çizim/AI resimleri cihazdan ve buluttan silinir, kayda silinme işareti (`silinen`) yazılır.
- **Bulut eşitlemesi**: `gulce.hikaye` kaydı "yeni olan kazanır" yerine birleştirilir (`shared/bulut.js` `hikayeBirlestir`): kitaplar kimliğe göre (yeni `guncel` kazanır), silinme işaretleri birleşir; silinen kitap başka cihazın eski kopyasından geri dirilmez. Resimler ayrı belgelerde: `hub/gulce/hikayeResim/<kitap>_<sayfa>-<zaman>` `{veri, kitap, guncel}`, en çok 150 KB; yalnız Gülce profili yazar/siler, veli okur (mevcut `firestore.rules`, kural değişikliği yok). Atölye açılışında denkleştirme: buluta çıkmamış resimler yüklenir, silinmiş kitapların ve kullanılmayan resimlerin belgeleri silinir; başka cihazda eksik resim buluttan iner.
- **Veli ekranı "Gülce'nin kitapları"**: yalnız biten kitaplar (taslak ve silinen görünmez, `veliKitaplari`), salt okunur okuyucu (resim + metin, kaydırma, "Sesli oku"); düzenleme ve silme yok.
- **Çizim** (`hikaye/cizim.js`): 800×600 tuval, 10 renk, 3 kalem kalınlığı, silgi, geri al (25 adım), temizle; dış servis yok.
- **Kayıt ve bulut kararı**: kitaplar `gulce.hikaye` anahtarında (`Gulce.store`): başlık, sayfa metinleri, banka resim kimlikleri, Nova oturumları, silinme işaretleri. Çizimler ve AI resimleri cihazda IndexedDB'de (`gulce-hikaye`, `hikaye/depo.js`) ve her biri ayrı küçük bulut belgesinde (yukarıda); kayıt belgesine girmez: Firestore belgesi 1 MiB ile sınırlı. Buluta yalnız 1. sayfa çizildiyse küçük bir kapak kopyası (192×144 JPEG, en çok 14 000 karakter) gider; `bulutSigdir` kaydı 400 000 karakterin altında tutar (önce en eski kapaklar, sonra oturumlar düşer; metin ve kitap hiç düşmez). Başka cihazda kitap metinle ve banka resimleriyle açılır, çizilmiş iç sayfalarda "Bu çizim başka bir cihazda kaldı" yazar.
- **Okuyucu**: kapak, sayfalar (büyük resim, büyük metin), son sayfada atıflar; düğmeler ya da kaydırma ile çevrilir. "Sesli oku" cihazın `tr-TR` `speechSynthesis` sesiyle okur.
- **Veli ekranı**: "Hikâyeler" kartı (raftaki kitap, toplam sayfa, Nova dakikası, son kitabın kapağı ve başlığı, yarım kalan sayısı).
- Ekran 1280×800, 800×1280 ve 390×844'te kaydırmasız sığar.
- Test: `node scripts/test-hikaye.mjs` (kayıt mantığı, araç işleme, metin süzgeci, sayfa bölme, bulut sınırı, talimat ve araçlar, resim bankası dosyaları ve lisansları, arama, veli özeti, sayfa düzeni, `sw.js`; Nova çizsin sırası/referans/gövde/mesajlar, düzenleme, soyadı süzgeci, silinme işaretiyle birleştirme, veli kitapları, resim belgesi sınırı). Worker tarafı `node scripts/test-konusma-worker.mjs`. Gerçek deneme elle: `GEMINI_API_KEY=… node scripts/gercek-deneme-nova.mjs hikaye` (Gülce'nin sesi `say -v Yelda`).

### Resim bankası

- Kaynak: [Pratham Books pb-imagebank](https://github.com/PrathamBooks/pb-imagebank) (StoryWeaver hikâyelerinin resimleri). 228 resim, çocuğa uygun olanlar tek tek gözle seçildi (korkutucu, şiddet içeren, yazılı resimler alınmadı). Yalnız **CC BY 4.0** (227) ve kamu malı (1) lisanslılar alınır; lisans her hikâyenin `metadata/<hikaye>.md` dosyasından okunur.
- Dosyalar `hikaye/resim/<id>.webp` (en çok 640×480) ve küçükleri `hikaye/resim/k/<id>.webp` (200×150); toplam ~5,6 MB. `hikaye/content/resimler.json`: her resim için `id`, boyut, İngilizce açıklama, etiket, Türkçe arama kelimeleri ve `kunye` (hikâye, bağlantı, yazar, çizer, lisans). Seçicide arama ve 10 etiket (uzay, hayvan, doğa, deniz, hava, çocuk, ev, taşıt, yemek, oyun) var; sayfa metnindeki kelimelerden öneri çıkar.
- Atıf: seçicide seçilen resmin künyesi, okuyucuda kitabın son sayfasında kullanılan her resmin çizeri, hikâyesi, Pratham Books / StoryWeaver ve lisansı görünür.
- Servis çalışanı bankayı kuruluşta indirmez: `resimler.json` kabukta, resimler açıldıkça önbelleğe girer.
- Resim ekleme: `python3 scripts/hikaye-resim.py kur <id> …` (Pillow gerekir; pb-imagebank'tan indirir, lisansı denetler, WebP'ye çevirir, `resimler.json`'u yeniler), çıkarma `cikar <id> …`. Sonra `node scripts/test-hikaye.mjs` ve `sw.js` `VERSION` artırılır.

## Çarpım Makinesi (`carpim/`)

Yatay kullanım için çarpım tablosu.

### Çalışma sekmesi

- 1–10 arası her sayı kendi renginde bir sütun; her sütunun tepesinde bir hayvan ve `5 ×` başlığı.
- Tüm tablo tek ekranda görünür, kaydırma gerekmez.
- **Başlıktaki rakama dokununca** o tablo baştan sona sesli okunur ve okunan satır sırayla vurgulanır. Tekrar dokununca durur.
- Tek bir satıra dokunmak yalnız o çarpımı okur.
- Üstteki rakamlardan birine dokununca o sayının çarpanları büyük punto ile ayrı gösterilir.

Sesli okuma tarayıcının Türkçe konuşma motorunu kullanır (`tr-TR`).

### Oyun sekmesi

- Soru başına **8 saniye** (sabit). Tüm rakamlar sorulur; ayar sorulmaz.
- **20 doğru** cevapta antrenman tamamlanır ve o gün için kaydedilir. Başlıktaki rozet "Bugün N kez · son saat" gösterir.
- Yanlış cevapta yanlış çarpılanır, doğrusu büyük gösterilir ve **Devam** butonu beklenir — otomatik geçmez.
- Süre dolduğunda uyarı sesi çalar ve doğru cevap gösterilir.
- Üst üste iki soruya hiç dokunulmazsa oyun bekler ve bunu "bilemedi" olarak **kaydetmez** (boşta kalınca istatistik şişmesin diye).
- Bilinemeyen çarpımlar aynı turda ve sonraki antrenmanlarda tekrar sorulur.
- Kedi ve köpek puan arttıkça neşelenir, 20'de birlikte zıplar.
- Bitişte en çok bilinemeyen 5 çarpım "Gülce, bunları ezberleyelim" başlığıyla listelenir.
- **Genelde Zorlandıkların** ekranı: tamamlanan antrenman sayısı, gün serisi, isabet oranı ve en çok takılınan çarpımlar.

İlerleme tarayıcının localStorage'ında tutulur. Bulut kaydı açıksa (aşağıda "Bulut kaydı ve veli ekranı") Gülce'nin kaydı Firestore'a da yazılır ve başka cihazda girişte geri gelir; kapalıysa kayıt cihaza ve tarayıcıya özeldir.


## Bölme Atölyesi (`bolme/`)

MEB 3. sınıf bölme kazanımları (MAT.3.2.3, MAT.3.2.4): bölünen en çok 100, bölen 2–10, bölüm 1–10, kalan bölenden küçük. Terimlerin rengi her ekranda aynıdır: **bölünen mavi, bölen sarı, bölüm yeşil, kalan mercan**.

- **Terim kartı** (ana ekran): aynı bölme hem yan yana (`23 ÷ 5 = 4, kalan 3`) hem alt alta (okulda yazıldığı gibi) gösterilir, altında sağlaması durur. Sayıya ya da terim adına dokununca sesli okunur ve tanımı yazılır. "Başka örnek" yeni bir bölme getirir.
- **Günlük set**: 8 soru, her gün bir paylaştırma oyunu içerir. Yanlış bilinen soru aynı setin sonunda bir kez daha sorulur, sonraki günlerde de iki kez üst üste doğru bilinene kadar "Zorlandıkların" listesinden sete girer. "Ara ver" ile çıkılıp aynı gün kaldığı yerden devam edilir.
- **Oyunlar** (5 soruluk serbest oyun, günlük seti tamamlamış saymaz):
  - *Eşit paylaştır*: çilekleri tabaklara, yıldız taşlarını roketlere, enerji hücrelerini uydulara sürükleyerek ya da tabağa dokunarak dağıtır. Fazla verilen tabağa izin verilmez; her birine yetmeyenler kalan kutusuna gider. İlk turdan sonra "Her birine birer tane daha" düğmesi açılır. Sonunda bölüm ve kalan sorulur.
  - *Grupla*: kalemleri demetlere, astronotları kapsüllere tek tek seçerek ayırır (bölmenin "kaç tane sığar" anlamı).
  - *Terim avı*: işlemde parlayan sayının adı.
  - *Sağlama*: bölüm × bölen + kalan = ?
  - *Doğru mu?*: kalanı bölenden büyük ya da sağlaması tutmayan bölmeleri yakalar.
  - *Terim bulmacası*: "Bölen 6, bölüm 4, kalan 2. Bölünen kaç?" ve tersleri.
- Sayı cevapları tuş takımıyla ya da mikrofonla verilir: "yirmi üç" ya da "23" demek yeter, 2,5 saniye sessizlikte kendiliğinden gönderilir (`tr-TR`).
- Sesli okuma düğmesi Çarpım Makinesi ile aynı ayarı paylaşır. Dokunarak istenen okumalar ayar kapalıyken de çalışır.
- Kayıt `gulce.bolme` anahtarında: `items` (soru başına doğru/yanlış/seri), `sessions` (yalnız günlük setler), `run` (yarım kalan set).
- Soru üretimi ve sesli sayı çözümü `bolme/logic.js`'te; `node scripts/test-bolme.mjs` binlerce rastgele soruyu sınırlara ve cevaplara karşı denetler.

## Rover Görevleri (`rover/`)

Blokla kodlama: Gülce blokları sürükleyip birleştirir, Mars aracı (rover) ızgara haritada yürür, numune toplar, üsse varır. Günlük görevdir (`daily: true`); çözülen her görev bir oturumdur, Uzay Yolculuğu'na yakıt verir.

- **Blockly** 13.5.1 ([github.com/RaspberryPiFoundation/blockly](https://github.com/RaspberryPiFoundation/blockly), eski adı google/blockly), **Apache 2.0**. `rover/lib/blockly/` altında yalnız gerekenler: `blockly_compressed.js` (~650 KB), `msg/tr.js`, `media/` (ses dosyaları yok) ve `LICENSE`. CDN'e gidilmez, kurulumda önbelleğe girer, internetsiz çalışır. Görünüm `zelos` (büyük, dokunmaya uygun bloklar), sürükle, iki parmakla yakınlaştır.
- **Bloklar** (`rover/bloklar.js`): Türkçe etiket, altında küçük İngilizce adı: ileri git (move forward), sola/sağa dön (turn left/right), topla (collect), tekrarla N kez (repeat), üsse varana kadar tekrarla (repeat until base), eğer … (if) ve eğer … değilse (if / else; koşullar: önü/solu/sağı açık, önde kaya var, burada numune var), A görevi ve A görevini yap (function). Her seviyenin araç kutusunda yalnız o seviyenin blokları; blok sınırı Blockly `maxBlocks` ile.
- **Seviyeler** `rover/content/seviyeler.json`: 25 görev, beş kademe (sıralama 5, döngü 5, koşul 6, iç içe 4, fonksiyon 5). Harita satırları (`.` zemin, `K` kaya, `N` numune, `U` üs), başlangıç yeri ve yönü, bloklar, `sinir` (en çok blok), `enAz` (3 yıldız için en çok blok), hedef, ipucu, yeni bloğun tanıtımı. Bir görev, öncekisi çözülünce açılır. Çizimler kendi SVG'miz (rover, kaya, numune, üs; telifli karakter yok).
- **Yorumlayıcı** `rover/logic.js` (`GulceRover`, Node'da da çalışır): program bütünüyle önceden yorumlanır, adımlar sırayla canlandırılır; çalışan blok vurgulanır, koşulun cevabı rover'ın üstünde ✓/✗ görünür. Hız üç kademe (kayıtta), **Baştan** rover'ı başa alır. Kayaya çarpma, harita kenarı, numunesiz yerde "al", numune bırakıp üsse varma, varamama, bitmeyen döngü ve tanımsız fonksiyonda nazik Türkçe ipucu; ikinci hatadan sonra seviyenin kendi ipucu da eklenir. Rover üsteyken bütün numuneler alınmışsa program orada başarıyla biter.
- **Yıldız**: çözünce 1; `enAz` ya da daha az blok 3; `enAz`+2'ye kadar 2. Başla bloğu sayılmaz; A tanımı 1 blok sayılır.
- **Captain Nova** ("Nova'ya anlat", isteğe bağlı): takılınca kısa sesli oturum (`konusma/oturum.js`, aynı günlük Nova süresi). Talimat `konusma/talimat.js` `roverTalimati`: seviyenin haritası metin olarak (satır satır, rover'ın yeri ve yönü), hedef, kullanılabilen blokların İngilizce adları, son denemenin sonucu. Nova "What's your plan?" diye sorar, tek tek küçük ipucu verir, çözümü ve blok sırasını asla söylemez, kodlama sözcüklerini İngilizce söyletir. Oturum sırasında program çalıştırılırsa sonuç Nova'ya sessiz not olarak gider; çözülünce Nova över ve vedalaşır. 3 dk'da toparlama notu, 4 dk'da kapanır. Analiz gönderilmez. Nova gelemezse (giriş yok, süre dolmuş, internet yok, izin yok) kısa not çıkar, modül olduğu gibi çalışır.
- **Kayıt** `gulce.rover` (`Gulce.store`, bulut eşitlemesi kapsar): `levels` (görev başına `stars`, `blocks`, `date`, `ilk`, `sayi`; en iyisi kalır), `sessions` (`date`, `time`, `level`, `stars`, `blocks`, `secs`, `nova`; son 200), `taslak` (görev başına son program, id'siz), `hiz`.
- **Ekran**: 1280×800 yatay tablette solda harita ve düğmeler, sağda bloklar; dikeyde ve telefonda harita üstte, bloklar altta. Oyun ekranı kaydırmadan sığar.
- **Veli ekranı** "Rover Görevleri" kartı: çözülen görev ve yıldız halkası, kademe başına ilerleme, sıradaki görev, Nova'dan ipucu alınan görev sayısı; modül kartı ve haftalık özet de sayar.
- Test: `node scripts/test-rover.mjs` (şema; her seviyenin örnek çözümü yorumlayıcıda üsse varır ve blok sayısı `enAz`'a eşittir; döngü seviyelerinde düz sıra sınıra sığmaz; yorumlayıcının hata durumları ve koşulları; yıldız; kayıt; Nova talimatı; modules.json, sw.js, sayfa bağlantıları). Seviye eklerken örnek çözümünü de bu dosyadaki `COZUM` listesine yaz.

## Aile Yarışması (`yarisma/`)

Gülce'nin tek başına ya da ailesiyle oynadığı bilgi yarışması. Açılışta iki büyük seçenek: **Tek başıma oyna** ve **Ailemle yarış**. Kategoriler (kaydırmasız ızgara): çarpma ve bölme, İngilizce kelime, Türkçe, genel kültür, uzay, bayraklar, hayvanlar, duygular, şekiller, müzik, saat okuma, karışık. Karışıkta her turda herkese aynı konu gelir; konu sırası her oyunun başında karıştırılır (5 soruluk oyun hep aynı konularla başlamaz). Oyuncu başına 3, 5 ya da 8 soru.

- **Adalet**: her oyuncunun seviyesi var (Çocuk / Yetişkin). Çocuğa 3 seçenek ve 30 saniye, yetişkine 4 seçenek ve 20 saniye. Hız puanı yok: doğru cevap 10 puan.
- **Çocuk seviyesi (3. sınıf, 8-9 yaş)**:
  - Matematik: çarpım tablosu (2-10) ve tablodan bölme. Yetişkin: iki basamaklı çarpma, üç basamaklı bölme.
  - Bayraklar: yalnız elle seçilmiş 24 tanıdık ülke (`COCUK_ULKE`: Türkiye, komşular, Almanya, Fransa, İtalya, Birleşik Krallık, İspanya, ABD, Kanada, Brezilya, Japonya, Çin, Hindistan, Mısır, Avustralya, Rusya, Meksika, Arjantin, Güney Kore, Hollanda…). Soru ya bayrak → ülke ya da ülke → bayrak (resimli şıklar). Her ülkenin bayrak renkleri ve deseni listede; renkleri ya da deseni çok benzeyen bayraklar (İtalya/Meksika, Fransa/Rusya, Birleşik Krallık/Avustralya…) aynı soruda şık olmaz. Yetişkin: geri kalan ülkeler, bayrak → ülke ya da ülke → başkent.
  - Genel kültür ve uzay: çocuğa sayı tahmini sorulmaz; `yarisma/content/sorular.json`'daki yaşa uygun, elle yazılmış çoktan seçmeli sorular ("Gezegenimizin adı nedir?", "Arılar çiçeklerden topladıklarıyla ne yapar?") ve gezegen resimleri. Yetişkine Günün bilgisi / durak cümlelerinde sayı boşluğu (aşağıda).
- **Yeni kategoriler** (her biri çocuk ve yetişkin sorusu üretir, her seviyede en az 30 tekrarsız soru):
  - Türkçe: çocuk zıt ve eş anlamlı kelimeler, bilmeceler; yetişkin daha zor eş/zıt anlamlılar, deyim ve atasözü anlamı, dil bilgisi ve yazım.
  - Hayvanlar: çocuk resimden hayvanı bulur (Kelime Kâşifi'nin onaylı görselleri; benzer çizimler, ör. köpekbalığı/yunus/balina, aynı soruda şık olmaz) ya da sınıflama ("Hangisi yumurtlar?"); yetişkin daha zor sınıflama ve bilgi.
  - Duygular: Duygu Pusulası'nın görselli duyguları (resim → duygu; çeldirici başka duygu grubundan) ve durum soruları; yetişkinde duygu tarifleri. Görselsiz duygular (hayal kırıklığı, rahatlamış) resimli soruya girmez.
  - Şekiller: kendi SVG çizimimiz (`yarisma/cizim.js`): kenar sayısı, şeklin adı, hangisi farklı, örüntü tamamlama; yetişkinde toplam kenar, yakın kenarlı "hangisi farklı", büyüyen ve iki kurallı örüntü. Kare sorusunda "Dikdörtgen" şık olmaz.
  - Müzik: "hangi ses en ince?" (sesler Piyano Stüdyosu'nun Salamander örnekleriyle Web Audio'da çalar, çalan şık parlar; "Yeniden dinle"), nota sırası (Do Re Mi…; yetişkinde geriye ya da birer atlayarak), çalgılar ve müzik bilgisi. Çalgı resmi yalnız onaylı kelime görseli olan davul ve kemanda; ötekiler yazılı.
  - Saat okuma: SVG analog saat; çocukta tam, buçuk, çeyrek (sözle: "Üçü çeyrek geçiyor", "Dörde çeyrek var"), yetişkinde 5 dakikalık okuma ve "… dakika sonra saat kaç?".
- **Elle yazılan sorular** `yarisma/content/sorular.json`: kategori → seviye → `{id, s (soru), d (doğru), y (yanlışlar), b? (başlık), a? (açıklama), g? (onaylı görsel)}`. Bilgiler denetlendi; dini, siyasi ya da korkutucu içerik yok; yanlış şıkların hiçbiri doğru sayılabilecek olmamalı. Yeni soru eklemek için yalnız bu dosya değişir.
- **İçerik uydurulmaz**: yetişkinin bilgi soruları `content/bilgi.json` (Günün bilgisi) ve `yolculuk/content/duraklar.json` cümlelerindeki bir sayının boşluğa çevrilmesiyle kurulur; doğru cevap cümlenin kendisidir, cevaptan sonra cümle tam gösterilir. İşlem/liste cümleleri, tarihteki gün, araç numarası (Apollo 11) ve cümlede iki kez geçen sayı atlanır. Kelimeler `kelime/content/kelimeler.json`'dan (CEFR-J seviyesiyle).
- **Soru nesnesi** iki cihaz odasında veli cihazına aynen gider: `{id, kategori, seviye, tur, baslik, metin, gorsel?, cizim? (çizim verisi; SVG her cihazda cizim.js ile üretilir, değerler beyaz listeden), ses? ({notalar: [midi]}), secenekler, secenekGorsel? / secenekCizim? (resimli şıklar), dogru, aciklama, sureMs}`.
- **Tek başına**: Gülce tek oyuncu, çocuk seviyesi. "Sıra sende" ekranı ve puan tablosu yok, üstte kendi skoru. Süre varsayılan kapalı; kurulumdaki "Süreli" anahtarıyla açılır (hatırlanır). Oyun sonunda doğru/yanlış sayısı, konu ve soru sayısı başına kişisel rekor ("Yeni rekor!", konfeti) ve yanlış soruların doğrusuyla kısa tekrarı.
- **Aynı tablet**: her soruda "Sıra Baba'da!" ekranı (tableti uzat), süreli soru, puan tablosu; sonunda kupa, konfeti, sıralama. Sesler Web Audio ile üretilir.
- **İki cihaz**: Gülce hesabıyla girişli tablette "Ailemi davet et" oda açar (kod yok). Veli kendi cihazında (veli hesabıyla girişli) Veli ekranı → "Oyuna katıl"; en yeni açık oda kendiliğinden bulunur, Baba/Anne tek dokunuşla seçilir. Her turda ikisi aynı anda kendi seviyesindeki soruyu cevaplar; tur ikisi de cevaplayınca ya da süre bitince kapanır, sonuç iki ekranda görünür. Turu tablet ilerletir.
  - Kanal: Firestore REST (Firebase SDK yok, `onSnapshot` yok), saniyede bir yoklama. Oda `hub/gulce/oda/{kod}` (yalnız tablet yazar), velinin katılımı ve cevapları `hub/gulce/oda/{kod}/katilim/veli` (veli cihazının buluta yazdığı tek belge; `shared/bulut.js` `odaYolu` başka yolu reddeder). Oyun bitince (20 sn sonra) ya da tablet bir sonraki odayı açarken 2 saatten eski / biten odalar silinir. Belgelerdeki `silinme` zaman damgası, istenirse Firebase konsolunda TTL ilkesiyle kendiliğinden silme için.
  - **Kural**: velinin katılım belgesini yazabilmesi için `firestore.rules`'taki `hub/gulce/oda/{oda}/katilim/veli` kuralının yayınlanması gerekir (`firebase deploy --only firestore:rules`, kurucu onayıyla). Yayınlanana kadar aynı tablet oyunu çalışır; veli katılmaya çalışınca "bulut kuralı henüz yayınlanmadı" uyarısı görür.
  - Deneme: `yarisma/?sahte=1` (tablet) ve `veli/?sahte=1` → "Aile yarışmasına katıl" aynı tarayıcıda iki sekmede, buluta gitmeden (localStorage üstünde sahte kanal).
- Kayıt `gulce.yarisma` (yalnız oyunu yöneten cihazda): `{ sessions: [{date, time, oyuncular: [ad], kazanan (ad, "berabere" ya da tek oyunda ""), kategori, mod: "tablet" | "iki-cihaz" | "tek", puan, dogru?, toplam?, sureli?}], oyuncular: [{ad, seviye}], rekorlar: {"<kategori>/<soru sayısı>": {dogru, toplam, date}} }`. Adlar yalnız ilk ad/hitap (en çok 12 harf). Oyun günü (tek başına dahil) Uzay Yolculuğu'na 1 yakıt verir; `daily: false`. Veli ekranında "Aile yarışması" kartı aile oyunlarını ve tek başına oyunları (doğru sayısı, rekor sayısı, son 5 oyun) ayrı gösterir.
- Görseller: bayraklar `dunya/bayrak/` (flag-icons, MIT), hayvan ve çalgı resimleri `img/kelime/` (ARASAAC CC BY-NC-SA 4.0 / Mulberry / OpenMoji, Kelime Kâşifi'nde gözle doğrulandı), duygu resimleri `img/duygu/` (ARASAAC), gezegenler `img/yolculuk/`; şekiller ve saat kendi SVG çizimimiz. Piyano sesi: Salamander Grand Piano (Alexander Holm, CC BY 3.0).
- Testler: `node scripts/test-yarisma.mjs` (her kategori ve seviyede soru üretimi ve 30 soruda tekrar olmaması, çocuk dünya listesi ve bayrak benzerliği, elle soruların biçimi, çizimler, soru nesnesinin oda kanalından aynen geçmesi, tek kişilik oyun/rekor/yakıt, puanlama, oda durum makinesi ve sahte kanalla tablet + veli uçtan uca).

## Şekil Atölyesi (`sekil/`)

Uzamsal düşünme için elle oynanan bulmacalar (BİLSEM'in şekil soruları için; BİLSEM modülündeki ayna, katlama, küp sayma soru türlerini tekrar etmez, onları elle kurdurur). Günlük modüldür (`daily: true`); çözülen her bulmaca bir oturumdur, Uzay Yolculuğu'na yakıt verir. Kendi kodumuz: kütüphane, CDN, çevrimiçi hizmet yok (Polypad/GeoGebra kullanılmaz); bütün dosyalar kurulumda önbelleğe girer, internetsiz oynanır.

- **Tangram** (`sekil/tangram.js`, içerik `sekil/content/tangram.json`): 7 parça (2 büyük, 1 orta, 2 küçük üçgen, kare, paralelkenar). Sürükle; seçili parçaya yeniden dokun ya da düğmeyle 45° döndür; iki parmakla çevir (bırakınca en yakın 45°'ye oturur); paralelkenar ters çevrilir. Bırakılan parça mıknatısla oturur: çözümdeki aynı biçimli boş yere yakınsa tam oraya, değilse en yakın köşeye. Gölgenin içi örnek noktalarla taranır; neredeyse tamamı örtülünce biter, örnek çözümden başka diziliş de kabul edilir. 39 gölge, üç kademe: Isınma (12, gölgenin içinde parça çizgileri), Kâşif (14, yalnız gölge), Usta (13, az dizilişli gölgeler ve 45° döndürülmüş büyük kare). Gölgeler bizim çizimimiz: yarım hücreli ızgara (`cizim`: `#` dolu, `◤◥◢◣` yarım hücre) ve 7 parçalı örnek çözüm (`cozum`: `[parça, dönüş, çevirme, x, y]`). Yeni gölge eklerken alanın 8 olduğuna ve örnek çözümün çizime tam oturduğuna test bakar. İpucu: sıradaki boş parçanın yerini kesik çizgiyle gösterir.
- **Pentomino** (`sekil/pentomino.js`, `content/pentomino.json`): 12 beşli kare parça (F I L N P T U V W X Y Z). Verilen parçalarla dikdörtgen kutuyu doldur: 3×5'ten 6×10'a 21 kutu (3-12 parça; her birinin örnek çözümü harf satırları olarak dosyada, çözücüyle bulundu ve testte doğrulanır). Parça kutuda küçük durur, tutunca gerçek boyuna gelir, en yakın karelere oturur; sığmazsa kutuya döner. 90° döndür, ters çevir. İpucu: bir parçanın örnek çözümdeki yeri renkli kesik çizgiyle.
- **Simetri** (`sekil/simetri.js`, `content/simetri.json`): ızgarada şeklin yarısı verilir, sarı çizgi ayna (dikey, yatay, çapraz, ters çapraz). Renk seç, dokun ya da parmağını kaydırarak boya; aynı renkli kareye dokunmak siler, silgi de var. Boyama hedefe tam eşleşince biter. 24 seviye (6×6 ve 8×8, 1-3 renk; roket, uzaylı, uzay gemisi, kelebek gibi çizimler ve üretilmiş desenler). İpucu: yanlış ya da eksik bir kareyi yanıp söndürür.
- **Küp açınımı** (`sekil/kup.js`): 6 soruluk tur, dört açınımdan hangisi katlanınca küp olur (ya da olmaz). Sorular her turda `GulceSekil.kupSoru` ile kurulur: 35 altılıdan 11'i küp olur, zar yuvarlanarak denetlenir.
- **Küp çevir** (`sekil/cevir.js`, model `shared/kup3b.js`): ekranda CSS 3B küp; yüzlerde renk + koyu sembol (yıldız, daire, üçgen, kare, ay, kalp). Sağa/sola kaydırınca küp topaç gibi, yukarı/aşağı kaydırınca takla atarak çeyrek tur döner (ok düğmeleri ve klavye okları da var). 5 görevlik tur: yıldızı üste getir, şunu üste getir, "şu üstte, şu solda olsun", iki kez "küpü yandaki gibi çevir" (hedef izometrik resim). En az hamle 24 duruş üzerinde genişlik öncelikli aramayla bulunur; ipucu sıradaki en iyi hamlenin düğmesini yakar. Hareket azaltma tercihinde dönüş animasyonsuzdur. Tur bitince bir oturum (yakıt).
- **Kayıt** `gulce.sekil` (`Gulce.store`, bulut eşitlemesi kapsar): `tangram`, `pentomino`, `simetri` (bulmaca başına `done`, `date`, `hint`; en az ipuçlu çözüm kalır), `kup` (`tur`, `dogru`, `toplam`, `date`), `cevir` (`tur`, `gorev`, `enKisa`, `date`), `sessions` (`date`, `time`, `tur`, `id`, `hint`, `secs`; son 300). Bir oyunda ilk üç bulmaca açıktır, sonrakiler önceki çözülünce açılır.
- **Ses**: yalnız Web Audio ile kısa "tık" ve kutlama; ses dosyası yok.
- **Veli ekranı** "Şekil Atölyesi" kartı: üç oyunda çözülen sayısı, ipucusuz çözülen, kullanılan ipucu, küp açınımı doğruları, küp çevir turları ve en kısa yoldan çözülen görevler; modül kartı ve haftalık özet de sayar.
- Test: `node scripts/test-sekil.mjs` (her tangram gölgesinin örnek çözümü çizime tam oturur, üst üste binme yok, örtme denetimi ve mıknatıs; her pentomino çözümü geçerli; her simetri resmi eksene göre simetrik ve fark denetimi; 35 altılı / 11 küp açınımı; küp çevir hamleleri, en kısa yol (kaba kuvvetle karşılaştırma), ipucu yolu; kayıt, yakıt, veli kartı, modules.json, sw.js, sayfa bağlantıları).

## Duygu Pusulası (`duygu/`)

Sosyal-duygusal öğrenme için sakin, kısa bir modül: puan, süre baskısı, kutlama patlaması yok. Günlük değildir (`daily: false`); biten her etkinlik bir oturumdur ve Uzay Yolculuğu'na günde 1 yakıt verir (nefes molası en az 30 sn sürdüyse). Kendi kodumuz, internetsiz çalışır.

- **Duygular** (`duygu/content/duygular.json`): 20 duygu, Türkçe ad + İngilizce kelime (happy, sad, angry, scared, surprised, excited, bored, proud, embarrassed, jealous, worried, calm, lonely, thankful, disappointed, tired, curious, disgusted, relieved, loved). İngilizcesi dokununca cihazın sesiyle (speechSynthesis, en-GB) okunur. `grup` alanı eşleştirmede yakın duyguların (mutlu-heyecanlı gibi) aynı soruda yanlış şık olmasını önler.
- **Görseller** (`img/duygu/<id>.webp`, 256 px beyaz zemin): ARASAAC piktogramları (Sergio Palao, Gobierno de Aragón, CC BY-NC-SA 4.0; künye sayfanın "Duygu kelimeleri" ekranında). Her biri gözle seçildi ve doğrulandı: yüz ifadesi duyguya gerçekten uymalı, mümkünse aynı çizim dizisinden (sarı saçlı kız). Emin olunmayan duygu görselsizdir (`gorsel: null`, `gorselNot`'ta neden): şu an *hayal kırıklığı* (uygun piktogram yok) ve *rahatlamış* (aday sıcak/yorgun gibi de okunuyor). Görselsiz duygu eşleştirmeye girmez, başka yerlerde baş harfiyle görünür. Kurulum: `python3 scripts/duygu-gorsel.py kur` (yalnız standart kitaplık + `cwebp`), denetim `… denetle`.
- **Bugün nasıl hissediyorsun?** (menünün üstü, isteğe bağlı tek dokunuş): seçince kısa, yargısız bir cümle (zor duygularda "İstersen bir nefes molası ver ya da güvendiğin bir büyüğe anlat") ve son 7 günün küçük şeridi. Değiştirilebilir, silinebilir.
- **Ne hissederdin?** 3 kısa durum kartı (16 durumdan). 1-3 duygu seçilir ya da "Emin değilim"; doğru/yanlış yok, "Hepsi olabilir" ve başkalarının hissedebilecekleri gösterilir. Sonra "Ne yapabilirsin?" için 3 sağlıklı seçenek. Dışlanma ve alay durumlarında (`buyuge: true`) "güvendiğin bir büyüğe anlat" kutusu çıkar.
- **Yüz ve kelime**: 6 soruluk eşleştirme (burada doğru cevap var): resme bak, kelimeyi seç; İngilizce kelimeyi dinle, yüzü seç. Yanlışta doğru cevap nazikçe gösterilir.
- **Duygu termometresi**: 3 durum + duygu; gücü 1 (biraz) ile 5 (çok güçlü) arasında göster. Not yargısızdır; 4-5'te bitişte nefes molası önerilir. Seçilen güç kaydedilmez.
- **Nefes molası**: kutu nefesi (4 al, 4 tut, 4 ver, 4 bekle) ya da balon nefesi (4 şişir, 6 söndür), 1/2/3 dakika (en yakın tam döngü). Şekil nefesle büyüyüp küçülür, ortada geri sayım. İsteğe bağlı yumuşak ses (varsayılan kapalı): Web Audio ile nefes alırken yükselen, verirken alçalan kısık ton; ses dosyası yok. Hareket azaltma tercihinde şekil büyüyüp küçülmez, yalnız yazı, sayaç ve yavaş renk değişimi kalır. Sayfa arka plana geçince ara verir.
- **Mahremiyet** (bilerek iki ayrı kayıt):
  - `gulce.duygu` (`Gulce.store`, bulut eşitlemesi kapsar): **yalnız sayılar**, `{ v, sessions: [{date, time, tur, secs, dogru?, toplam?}] }`, `tur` = `durum` | `eslestir` | `termometre` | `nefes`. Hangi duygunun seçildiği, termometre değeri ya da hangi durumun açıldığı yazılmaz; `GulceDuygu.oku()` bilinmeyen her alanı atar.
  - Günlük duygu seçimi: `localStorage["duygupusulasi.gunluk" + Gulce.NS]` = `{ "YYYY-MM-DD": duyguId }`, en çok son 7 gün. Anahtar `gulce.` ile başlamaz; `shared/bulut.js` yalnız `/^gulce\.[A-Za-z0-9]+$/` anahtarlarını eşitlediği için buluta gitmez. Oturum sayılmaz, yakıt vermez.
  - Veli ekranı "Duygu Pusulası" kartı yalnız bu haftanın nefes molası sayısını, nefes süresini ve etkinlik sayısını gösterir; günlük seçimi okumaz.
- **Dil**: metinler korkutucu değil; teşhis, tedavi ya da terapi iddiası yok (test denetler).
- Test: `node scripts/test-duygu.mjs` (içerik ve görseller, künye, güvenli dil, eşleştirme şıkları, termometre, nefes zamanlaması, kaydın yalnız sayı tutması, günlük anahtarın `bulut.js` eşitleme süzgecinden ve planından geçmediği, yakıt, veli kartı, modules.json, sw.js, sayfa).

## Uzay Yolculuğu (`yolculuk/`)

Bütün modülleri bağlayan uzun hedef: günün işi gemiye yakıt olur, gemi Ay'dan Andromeda'ya 22 durak gider.

- **Yakıt kuralı**: `modules.json`'da `progressKey`'i olan her modül, o gün en az bir oturum bitince 1 yakıt verir (modül başına günde en çok 1; Nova ile Derslerde yalnız biten ders `tamam`, Konuşma Atölyesinde en az 60 sn'lik sohbet). Yeni veri toplanmaz, modüllerin `sessions` kayıtları okunur. İlk durak 4, ikincisi 6, sonrakiler 8 yakıt: günde 3-4 modülle 2-3 günde bir durak, rotanın tamamı 170 yakıt.
- **Rota** (`yolculuk/logic.js` `DURAKLAR`): Ay, Venüs, Merkür, Güneş, Mars, Jüpiter, Io, Europa, Ganymede, Kallisto, Satürn, Titan, Enceladus, Uranüs, Neptün, Triton, Plüton, Yıldızlararası uzay (Voyager 1), Ülker, Orion Bulutsusu, Samanyolu'nun merkezi, Andromeda.
- **Durak kartı** (`yolculuk/content/duraklar.json`): görsel, 3-4 kısa Türkçe bilgi ve aynı bilginin basit İngilizcesi (dokununca cihazın sesiyle okunur, "Hepsini dinle"). Bilgiler her durağın `kaynaklar` alanındaki NASA Science sayfalarından doğrulandı; metinlerde "NASA'ya göre" gibi atıf yazılmaz (NASA'nın yapay zekâ kuralı, test denetler).
- **Görseller** (`img/yolculuk/*.webp`, 640 px'e küçültülmüş): yalnız images.nasa.gov'daki NASA görevleri görüntüleri (ABD'de kamu malı, logosuz). Künye (NASA kimliği, başlık, kredi satırı, sayfa) her durağın `kunye` alanında ve kartın altında yazar. Yapay zekâ üretimi ya da telifli görsel yok.
- **Rozetler**: her durak bir rozet; ayrıca 3/7/14/30 gün üst üste, bir günde 4 yakıt, her uygulamadan yakıt.
- **Kayıt** `gulce.yolculuk` (`Gulce.store`, bulut eşitlemesi öbür `gulce.*` anahtarları gibi): `gunler` (gün → yakıt veren modüller; modüllerin eski oturumları silinse de yakıt kaybolmasın diye saklanır), `rozetler` (kazanma günü, bir kez kazanılan kalır), `gorulen` (kartı açılmış duraklar; yeni durağın kartı yolculuk sayfası açılınca kendiliğinden çıkar). Kayıt yalnız değişince yazılır.
- **Ana sayfa şeridi**: "Merhaba Gülce"nin altında ince gemi + yakıt hücreleri + "Mars'a 2 yakıt kaldı"; yeni durak açılınca "Yeni durak: Mars!". Veli ekranında "Uzay yolculuğu" kartı (şu anki durak, ilerleme, rozetler).
- Test: `node scripts/test-yolculuk.mjs` (yakıt kuralı, durak eşikleri, seriler, rozetler, kaydın korunması, içerik ve görseller, `sw.js` kabuğu).

## Bulut kaydı ve veli ekranı

Gülce'nin ilerlemesi Firebase'de (ayrı bir proje, Uniq ve Bilbil'den bağımsız) yedeklenir; tablet bozulsa da yeni cihazda şifreyle girince geri gelir.

- **Açılış şifresi**: bulut açıkken giriş yapılmamış her sayfada tuş takımlı şifre ekranı çıkar. Girilen kod, `shared/bulut-ayar.js`'teki sabit Firebase hesabına (e-posta/parola) bağlanır: Firebase parolası kodun kendisi değil, koddan türetilen 64 haneli SHA-256 dizesidir; kod repoda yazmaz. Hesap ilk girişte, kod iki kez yazılınca açılır. Bir cihazda bir kez giriş yapılır, oturum kalır.
- **İki şifre, iki panel**: şifre ekranında seçim yok; girilen şifre kiminse o açılır. Gülce'nin şifresi Gülce'nin panosunu, velinin şifresi doğrudan veli ekranını açar. Şifreler repoda yazmaz: her biri ilk kez iki kez yazılıp "Bu şifre kimin?" sorusuna Gülce ya da Veli denince kaydedilir (iki hesap açıldıktan sonra bu soru bir daha çıkmaz).
- **Cihaz profili**: girişteki şifreden gelir. Veli cihazında modüller ayrı anahtarlara (`.veli` eki) yazar ve buluta bir şey göndermez; denemeler Gülce'nin kaydına karışmaz. Panonun altında **Veli ekranı** bağlantısı çıkar.
- **Eşitleme** (`shared/bulut.js`, Firebase SDK'sız REST): yalnız Gülce profilinde ve `gulce.<ad>` anahtarlarında (`gulce.stats`, `gulce.bolme`, `gulce.en`, `gulce.kelime`, `gulce.bilsem`, `gulce.okuma`, `gulce.konusma`, `gulce.nova`, `gulce.hikaye`, ayarlar). Her değişiklik 2 sn içinde, sayfa kapanırken de Firestore'a yazılır (`kullanicilar/{uid}/gulce/{anahtar}`: `json`, `guncel`, `cihaz`). Açılışta buluttaki kayıtla karşılaştırılır, yeni olan kazanır; internet yoksa sayfa yerel kayıtla çalışır, bekleyen değişiklikler bağlantı gelince gider. Eşitleme açılmadan önceki yerel kayıt ilk girişte buluta taşınır; bulutta da kayıt varsa uzun olan (daha çok ilerleme) kalır, diğeri `gulce.yedek.<ad>` olarak cihazda saklanır.
- **Bu hafta kartı** (veli ekranının en üstü, `veli/hafta.js`): pazartesiden pazara (saat dilimi Europe/Istanbul) modül modül çalıştığı gün, soru/hikâye/sohbet sayısı ve süre; toplam süre, çözdüğü soru, Kelime Kâşifi'nde yeni tanıştığı (`ilk`) ve öğrendiği (4. yörüngeye çıktığı gün, `ogr`) kelimeler, Nova'dan tekrara eklenenler, Nova ile konuşma ve okuma dakikaları, Nova analizlerinde (sohbet ve sesli okuma) en sık zorlandıkları ve geçen haftayla kıyas. "Geçen hafta" düğmesi bir önceki haftayı gösterir. Mevcut kayıtlardan hesaplanır, sunucu gerekmez; verisi olmayan satır görünmez. `ilk`/`ogr` alanları bu sürümle yazılmaya başladı: daha önce görülen kelimelerde "yeni kelime" yalnız bir kez görülmüşse sayılır, "öğrendi" eski kelimeler için sayılmaz. Bildirim gönderilmez. Test: `node scripts/test-hafta.mjs` (hafta sınırı, saat dilimi, boş veri, kıyas).
- **Veli ekranı** (`veli/`): ortalanmış (en çok 1040 px), geniş ekranda iki sütunlu kartlar. Üstte "Veli ekranı" başlığı ve yanında "‹ Uygulamaya dön". "Bu hafta" kartında gün gün dakikanın yığılmış çubuk grafiği (renk modüle göre, bugün vurgulu), öne çıkan sayılar (çalıştığı gün, toplam süre, yeni kelime, Nova dakikası; geçen haftaya göre ▲/▼), modüllere göre süre halkası ve geçen haftayla kıyas çubukları (geçen haftada veri yoksa yalnız not). Captain Nova kartında bugünkü kullanım dolum halkası, sınır seçimi, zorlandığı kelimeler çip bulutu ve sohbet / sesli okuma / ders raporları; Kelime Kâşifi, Nova ile Dersler ve Ses oyunlarında ilerleme halkaları; modül kartlarında son 7 günün mini grafiği, doğru oranı ve açılır tekrar listesi (çarpım: en çok yanlış yapılanlar; bölme, İngilizce: iki kez üst üste doğru bilinene kadar; kelime: 1. yörüngedeki yanlışlar); en altta "Veli deneme alanı" ("Veli olarak oyna", "Deneme kayıtlarımı sil") ve sürüm satırı. Grafikler kütüphanesiz SVG (`veli/grafik.js`, test: `node scripts/test-grafik.mjs`). Sadece okur.
- **Güvenlik**: `firestore.rules` yalnız hesabın kendi `kullanicilar/{uid}` ağacına ve yalnız ayardaki e-postaya izin verir. `apiKey` gizli değildir.
- **Kurulum**: `bash scripts/firebase-kurulum.sh [proje-id]` (firebase CLI'ın giriş yapılmış olduğu makinede) projeyi, web uygulamasını, Firestore'u (europe-west1), e-posta/parola girişini ve kuralları kurar, `shared/bulut-ayar.js`'i doldurur. Ayar `null` iken her şey eskisi gibi çalışır, şifre ekranı çıkmaz.
- Test: `node scripts/test-bulut.mjs` (eşitleme kararı, parola türetme, sayfaların betik sırası).

## Dosyalar ve üretim

- `carpim/app.html`: çarpım uygulamasının **kaynak dosyası**. Değişiklikler buraya yapılır.
- `carpim/index.html`: `node scripts/build-carpim.mjs` ile `app.html`'den üretilir (ilk satırdaki `<title>` head'e alınır, meta etiketleri, manifest ve service worker eklenir). **Elle düzenlenmez.** `node scripts/build-carpim.mjs --check` güncel olup olmadığını söyler.
- `modules.json`: panodaki dersler ve kartlar.
- `ingilizce/content/*.json`: İngilizce dersleri.
- `kelime/content/kelimeler.json`: Kelime Kâşifi kelime bankası; `img/kelime/`: kelime görselleri.
- `content/bilgi.json`: panodaki "Günün bilgisi" (şema 1: `konular` ve `facts: [{konu, text}]`; 10 konu: Uzay, Hayvanlar, İnsan vücudu, Doğa ve dünya, Bilim, Matematik, Tarih, Bitkiler, Okyanus, İcatlar; her konudan en az 15, toplam en az 150 kısa Türkçe bilgi). `shared/bilgi.js` bilgileri konulara göre karıştırır: aynı konu arka arkaya gelmez, her gün sıradaki bilgi gösterilir, "Bir tane daha" farklı konudan sonrakine geçer. Bilginin üstünde küçük konu etiketi görünür. Test: `node scripts/test-bilgi.mjs`. Eski `content/uzay.json` (yalnız uzay) korunuyor; içindeki bilgiler `bilgi.json`'da "Uzay" konusu olarak yer alıyor.
- `manifest.webmanifest`, `sw.js`, `icons/`: uygulama gibi kurulum ve internetsiz çalışma. Simgeler `icons/icon-1024.png` ile aynı tasarım (sarı gezegen, mor halka). Dosya değişince `sw.js` içindeki `VERSION` artırılır.
- `public/index.html`: eski Firebase Hosting kopyası, kullanılmıyor. `firebase.json`: yalnız `firestore.rules` yayını için kullanılır.
- `shared/bulut.js`, `shared/bulut-ayar.js`, `firestore.rules`, `veli/`: bulut kaydı ve veli ekranı.

Derleme adımı yoktur; dosyalar olduğu gibi yayınlanır. Değişiklikten önce:

```
node scripts/build-carpim.mjs && node scripts/validate-modules.mjs && node scripts/validate-content.mjs && node scripts/test-bolme.mjs && node scripts/test-kelime.mjs && node scripts/test-hafta.mjs && node scripts/test-bulut.mjs && node scripts/test-bilsem.mjs && node scripts/test-bilgi.mjs && node scripts/test-okuma.mjs && node scripts/test-konusma.mjs && node scripts/test-konusma-worker.mjs && node scripts/test-dersler.mjs && node scripts/test-hikaye.mjs && node scripts/test-yolculuk.mjs
```

## Yayınlama

`main` dalına gelen değişiklikler GitHub Pages tarafından kök dizinden otomatik yayınlanır. Firebase Hosting yapılandırması repoda duruyor, ancak hesabın Google Cloud proje kotası dolu olduğu için kullanılmıyor.

## Dünya Kâşifi (`dunya/`)

Kısa turlar (8 soru): **kıtalar ve okyanuslar** (haritada bul), **ülkeyi bul** (haritaya dokun; iki parmakla yakınlaştırma, +/− düğmeleri), **bayraklar** (bayrağı ya da adı seç), **başkentler** (seçmeli), **İngilizce adlar** (cihazın İngilizce sesiyle söylenir). Üç kademe: 1) Türkiye, komşuları (KKTC dahil) ve büyük ülkeler, 2) Avrupa, 3) dünya; bir kademe öncekinin yarısı damgalanınca açılır. Bir ülke 3 kez doğru bilinince (yanlış bir basamak geri götürür) pasaporta damga olur; damgaya dokununca bayrak, başkent, İngilizce ad ve kısa bir bilgi açılır.

**Keşfet: Haritayı gez** (ana ekrandaki ilk büyük kart): soru yok, gezilen ve anlatan harita. Üstteki sekmelerle üç katman: **kıtalar ve okyanuslar** (dokununca kıta renklenir; Türkçe ve İngilizce ad, 2-3 kısa cümle), **ülkeler** (bayrak, ad, başkent, kıta, dil, 1-2 ilginç bilgi; bilgisi olmayan ülkede yalnız temel alanlar, tartışmalı yerlerde yalnız ad ve kıta), **Türkiye** (7 coğrafi bölge renkli; dokununca bölge, dokunulan il, büyük şehirler, ünlü yerler). Bilgi paneli yatayda haritanın yanında, dikeyde altında; yakınlaştırmayı bozmaz. Metin Türkçe sesle, İngilizce ad İngilizce sesle okunur. İlk dokunulan ülke, kıta, okyanus ve bölge "gezi"ye yazılır ("Gezdiklerim" sayacı); damgası olmayan gezilmiş ülkeler pasaportta soluk "görüldü" damgasıyla durur. Keşfet tur sayılmaz (yakıt vermez).

- Keşfet bilgileri: `dunya/content/kesfet.json` (kıtalar, okyanuslar, 70 ülkede dil ve ilginç bilgi, 7 bölge, 81 ilin bölgesi; illerin bölgelere bağlanışı yaygın okul ataması). Türkiye il sınırları: Natural Earth 1:10m Admin 1 States, Provinces (v5.1.2, kamu malı), `node scripts/dunya-veri.mjs turkiye` ile sadeleştirilmiş `dunya/content/turkiye.json` (~22 KB, Türkiye katmanı açılınca yüklenir). Testler bilgilerin ülke kimliğiyle eşleşmesini, uzunluk sınırını ve yasaklı konuları (siyaset, din, savaş, korkutucu) denetler.
- Ülkeler, başkentler, bilgiler: `dunya/content/ulkeler.json` (Türkçe adlar Dışişleri/TDK yazımıyla). Tartışmalı ya da ülke olmayan yerler (`kademe: 0`) haritada çizilir ama sorulmaz; başkenti tek olmayan ülkeler başkent oyununa girmez.
- Harita: Natural Earth 1:10m, Türkiye bakış açısı (kamu malı), `node scripts/dunya-veri.mjs harita` ile sadeleştirilmiş `dunya/content/harita.json` (~125 KB). Bayraklar: flag-icons (MIT, lisans `dunya/bayrak/LICENSE-flag-icons.txt`), yalnız kullanılanlar, `node scripts/dunya-veri.mjs bayrak`. KKTC bayrağını betik çizer. Ham veri depoya girmez.
- Kayıt: `gulce.dunya` = `{ countries: {iso: {box, right, wrong, last, damga}}, kitalar: {...}, sessions: [{date, oyun, kademe, total, correct, secs}], gezi: {ulkeler: {iso: gün}, kitalar: {kıta ya da okyanus: gün}, bolgeler: {bölge: gün}} }` (`gezi` sonradan eklendi; eski kayıtta boş başlar, buluta aynı anahtarla eşitlenir). Biten her tur Uzay Yolculuğu'na günde 1 yakıt verir; veli ekranında damga sayısı ve kıta dağılımı görünür.
- Test: `node scripts/test-dunya.mjs`.

## Piyano Stüdyosu (`piyano/`)

Gerçek piyano dersine yardımcı çalışma alanı. Nota adları Türkçe (Do Re Mi Fa Sol La Si); C D E harfleri isteğe bağlı ve küçük. Günlük görevdir (`daily: true`): en az 2 dakikalık çalışma ya da biten bir tur Uzay Yolculuğu'na yakıt verir.

- **Serbest çal**: 3 oktavlık çok parmaklı klavye (kaydırarak glissando), oktav kaydırma; basılan nota büyük yazılır ve portede gösterilir.
- **Nota okuma**: 8 kademe (sol anahtarı Do–Sol, bir oktav, bütün porte, ek çizgiler; fa anahtarı Do–Sol, bir oktav, ek çizgiler; karışık). 12 soruluk tur, ekran tuşuyla ya da gerçek piyanoyla cevap. Yanlışta doğru tuş parlar ve ona basılır. Leitner kutuları (0–5): doğru +1, yanlış 1'e; kutu 3 ve üstü "öğrenildi". Süre ve doğruluk tutulur.
- **Kulak eğitimi**: hangisi daha tiz (aralık seviyeyle daralır), aralık tanıma (2'li, 3'lü, 4'lü, 5'li, 6'lı, oktav; bilinen şarkılardan ipucu), melodi tekrarı (Simon, 3'ten 8 notaya, 3 hak).
- **Ritim ve metronom**: büyük metronom (40–208, dokunarak tempo bul, 2/4 3/4 4/4, sekizlik tık, vurgu, ekran açık kalır). Ritim oyununda kalıp dinlenir, bir ölçü sayıştan sonra dokunarak tekrarlanır (dörtlük, sekizlik, ikilik, sus).
- **Şarkılar** `piyano/content/sarkilar.json`: 12 kamu malı ezgi (her birinde `kaynak` gerekçesi), notaları biz yazdık. Düşen notalar (ad ve parmak numarası), sağ el / sol el / iki el, yavaş / normal, "Beni bekle" ya da "Akış", "Dinle" gösterimi. Tek el çalışılırken öbür el kısık eşlik eder. Puan: ilk denemede doğru nota yüzdesi.
- **Gerçek piyano (mikrofon)**: `piyano/mikrofon.js` + `PiyanoLogic.yin` (kendi YIN perde algılamamız, harici servis yok). Ses yalnız bellekte çözümlenir; kaydedilmez, hiçbir yere gönderilmez. Tek tek notalar (akor ve iki el değil); oktav farkı hoş görülür. İzin yoksa ekran klavyesiyle devam edilir. Uygulama ses çalarken mikrofon kısa süre susturulur.
- **Ses**: Salamander Grand Piano (Alexander Holm, **CC BY 3.0**), 21 örnek (C2–C7, küçük üçlü aralıklarla), 3,5 sn'ye kısaltılmış ogg, toplam ~600 KB; lisans `piyano/ses/LISANS.txt`, atıf sayfanın altında. Örnekler çalışma anı önbelleğine girer; yüklenemezse Web Audio sentezi çalar.
- **Kayıt** `gulce.piyano`: `notaOkuma` (nota başına `box`, `right`, `wrong`, `last`), `sarkilar` (şarkı başına `best`, `date`), `sessions` (`date`, `time`, `dk`, `secs`, `tur`, `soru`, `dogru`, `tamam`, `sarki`, `mic`; son 300), `kulak`, `ritim`, `ayar`.
- **Veli ekranı** "Piyano Stüdyosu" kartı: bu haftaki pratik dakikası ve gün sayısı, öğrenilen notalar (anahtara göre), bölüm başına dakika, çalışılan şarkılar ve en iyi puanları.
- Test: `node scripts/test-piyano.mjs` (nota/frekans tablosu; sentetik sinüs ve piyano benzeri sinyallerde perde algılama, gürültüde kararlılık, ezgi izleme; şarkı verisi; ritim; Leitner; kayıt; modules.json, sw.js, veli kartı).
