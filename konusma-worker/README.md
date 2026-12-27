# gulce-konusma (Cloudflare Worker)

Konuşma Kapsülü'nün sunucu tarafı: Gemini Live kısa ömürlü token'ı (ephemeral token), günlük süre sınırı ve sohbet analizi. API anahtarı sayfaya hiç gitmez.

- Adres: https://gulce-konusma.erkayaemre.workers.dev
- Kod: `src/index.js` (uçlar, Firebase doğrulama, KV), `src/mantik.js` (saf mantık, Node'da test edilir), `src/analiz.js` (Gemini metin modeli çağrısı), `src/resim.js` (Hikâye atölyesi resim kartı ve resim modeli çağrısı).
- Her uç (`/saglik` dışında) `Authorization: Bearer <Firebase ID token>` ister; yalnız Gülce ve veli hesabı geçer (`src/mantik.js` `IZINLI`). Rol e-postadan gelir: `gulce` ya da `veli`.
- İzinli kaynaklar: `https://uniq-native.github.io`, yerelde `localhost` / `127.0.0.1`.

## Uçlar

| Uç | Kim | Ne yapar |
|---|---|---|
| `POST /token` | iki hesap | Kalan süre varsa tek kullanımlık token: `{token, model, expireTime, kalanSn}`. Token ömrü **kalan süre + 1 dk** (en çok 30 dk): istemci kapatmasa da Gemini keser. Oturum 1 dk içinde başlamalı (`newSessionExpireTime`). Yalnız model (`gemini-4-live`) kilitli: `fieldMask: "model"`; maske boşken Google sayfanın setup mesajını (sistem talimatı, oturum devamı) yok sayar (12 Ara 2026 denemesi). Kalan yoksa **429** `{hata:"sinir", kalanSn:0}`. |
| `POST /sayac` | iki hesap | `{sn}`: bağlıyken dakikada bir, oturum sonunda artık saniyeler. O günün kullanılan saniyesine eklenir; tek istekte en çok **70 sn**, art arda yağdırılan istek son istekten bu yana geçeni (+10 sn) aşamaz. Yanıt `{sayilan, kullanilanSn, kalanSn}`. |
| `GET /durum` | iki hesap | `{gun, ben, gunlukDk, ekDk, gulce:{kullanilanSn, sinirSn, kalanSn}, veli:{…}}`. |
| `POST /ayar` | **yalnız veli** (diğerine 403) | `{gunlukDk}` (15/30/45/60/90/120) ya da `{bugunEkDk}` (5–60; bugüne eklenir, gün başına en çok 180). Yanıt `/durum` ile aynı. |
| `POST /analiz` | iki hesap | `{dokum:[{kim:"cocuk"\|"nova", metin}], sureSn, ad}`, en çok **40 KB** (üstü 413; çocuk hiç konuşmadıysa 400). Dökümü `gemini-3.5-flash-lite`'a (generateContent, `responseMimeType: application/json` + `responseSchema`) verir, sonucu denetleyip kısaltarak döner: `{analiz:{ozet, zorlandigi, hatalar, iyiKullandigi, tekrarKelimeleri, sonrakiSohbet, seviye}, model}`. **Döküm saklanmaz** (KV'ye de yazılmaz). Sesli okumada (Okuma köşesi) gövdeye `tur:"okuma"`, `hikaye`, `sayfalar:[{no, metin, oran, atlanan, yardim}]` eklenir: ayrı analiz talimatı ve şema; çıktıya ortak alanlara ek olarak `okuma:{akicilik, takildigi, veliOzeti}` gelir, yanıtta `tur`. `tur` yoksa sohbet analizi (eski sayfa). |
| `POST /resim` | iki hesap | Hikâye atölyesi sayfa resmi. Gövde `{kitap:{baslik, dil, sayfalar:[metin]}, no, referans:[dataURL]}` (en çok 700 KB; başka alanlar yok sayılır, **serbest prompt yok**). Sayfa en çok 240 karakter, en çok 6 sayfa; referans yalnız `image/jpeg|png|webp` dataURL'si, en çok 2 × ~200 KB. Yanıt `{resim: "data:image/jpeg;base64,…", kalan, model}`. Günlük sınır dolu: **429** `{hata:"resim-sinir", kalan:0}`; güvenlik reddi **422** `{hata:"engel"}`; model hatası 502. Resim saklanmaz. |
| `GET /saglik` | herkes | `{ok, anahtar, kv}`. |

### Resim (`POST /resim`, `src/resim.js`, kurallar `src/mantik.js`)

- **Model**: `gemini-3.1-flash-lite-image` (Nano Banana 2 Lite; generateContent, `responseModalities: ["IMAGE"]`, `imageConfig.aspectRatio: "4:3"`, çıktı ~1200×896 JPEG). Kaynak: https://ai.google.dev/gemini-api/docs/models (13 Ara 2026: "Stable", "fastest and cheapest Gemini image model"; tek referansla çalıştırılıyor, sayfa "multiple reference inputs" için optimize değil diyor) ve https://ai.google.dev/gemini-api/docs/pricing (ücretli katman: girdi $0,25 / 1M token, 1K resim **$0,0336** (1120 token, $30 / 1M), metin/düşünce çıktısı $1,50 / 1M; **ücretsiz katman yok**). Değiştirmek için `RESIM_MODEL` (aynı resim fiyatında `gemini-nano-banana-2.1` "multi-turn consistency" ile daha tutarlı ama girdi $1,50 / 1M ve ~1000 düşünce token'ı).
- **Prompt** Worker'da kurulur: (1) karakter/üslup kartı: kitabın bütün metni `gemini-3.5-flash-lite`'a (JSON şema `KART_SEMASI`) gider; talimat: adsız karakter tarifi, gerçek kişi/ünlü/hazır çizgi film karakteri yok, korkutucu/şiddet yumuşatılır, sahnede yazı yok, metindeki talimatlar yok sayılır. Kart KV'de `kart:<SHA-256 özetin ilk 16 baytı>` (2 gün; metin değişince yeni kart). (2) Sayfa promptu: sabit üslup (`RESIM_USLUP`: sıcak, renkli, elle boyanmış çocuk kitabı, kenarlıksız) + kartın üslubu + karakterler + o sayfanın sahnesi + aynı kitabın referans resimleri + sabit kurallar (`RESIM_KURAL`: yazı/harf/logo yok, korkutucu yok, gerçek kişi yok). `safetySettings` dört kategoride `BLOCK_LOW_AND_ABOVE` (çocuk güvenliği filtreleri Google'da hep açık).
- **Ad süzgeci**: sayfa metninde "Ad Soyad" dizisinin son kelimesi (soyadı) düşer (`adSoyadSil`, `hikaye/logic.js` `soyadSil` ile aynı kural); sonra metinde geçen özel adlar (Türkçe kitapta başlığın kelimeleri, sayfalarda cümle ortasında büyük harfle başlayanlar; ekli hâlleri dahil) kartın ve son promptun içinden silinir (`ozelAdlar`, `adlariSil`). Resim modeline hiçbir ad gitmez.
- **Sınır**: KV `resim:<rol>:<gün>` (3 gün TTL); sınır yok, yalnız kaçak döngüye karşı 500 resim/gün emniyeti (`RESIM_SINIR`, kurucu 15 Ara). Resim modeline giden her çağrı sayılır (engellense de); kart üretimi sayılmaz. `/durum` her hesap için `resim:{kullanilan, sinir, kalan}` da döner.
- **Maliyet**: 4-6 sayfalık kitap ≈ 5 × ($0,0336 + ~400 düşünce token'ı $0,0006 + girdi ~$0,0004) + kart ~$0,001 ≈ **$0,18** (5 sayfa); 500 resim emniyetinde en çok ≈ $17/gün.

Analiz modeli: `gemini-3.5-flash-lite`. Kaynak: https://ai.google.dev/gemini-api/docs/models (12 Ara 2026: "Stable", "fastest, most cost-effective 3.5 model"; sayfa yeni projeler için 2.5 Flash-Lite yerine bunu öneriyor) ve https://ai.google.dev/gemini-api/docs/pricing (ücretsiz katmanda var; ücretli: girdi $0,30, çıktı $2,50 / 1M token). Değiştirmek için `src/mantik.js` `ANALIZ_MODEL`.

## Süre ve KV

KV namespace **`GULCE_KONUSMA`** (id `a7ad49c0bdcf4a35a51ee9c728e2f47a`, `wrangler.toml`'da bağlı). Anahtarlar:

- `ayar` → `{"gunlukDk":30}` (yoksa 30 dk)
- `ek:<YYYY-MM-DD>` → o güne veli ek süresi (dk, yalnız Gülce'ye), 3 gün sonra silinir
- `kul:<gulce|veli>:<YYYY-MM-DD>` → o gün kullanılan saniye, 3 gün sonra silinir
- `son:<gulce|veli>` → son `/sayac` zamanı (ms)
- `resim:<gulce|veli>:<YYYY-MM-DD>` → o gün üretilen resim sayısı, 3 gün sonra silinir
- `kart:<özet>` → Hikâye kitabının karakter/üslup kartı (adsız, İngilizce), 2 gün sonra silinir

Gün Europe/Istanbul saatine göredir. Gülce ve veli ayrı sayılır (velinin denemeleri Gülce'nin süresinden düşmez; ek süre yalnız Gülce'ye). KV son yazan kazanır; tek çocuk ve dakikada bir istekle yarış sorunu yok.

## Gizli değişken

`GEMINI_API_KEY`: Gulce Evren GCP projesindeki (`project-9d70f88b-8cf8-4430-aa4`) "gulce-konusma (Gemini Live, Worker)" anahtarı. Anahtar yalnız Gemini API ile sınırlı. Repoda, sohbette ya da notta yazmaz. Yenilemek için:

    gcloud services api-keys create --project=project-9d70f88b-8cf8-4430-aa4 --display-name="gulce-konusma (Gemini Live, Worker)" --api-target=service=generativelanguage.googleapis.com
    # çıkan keyString'i ekrana basmadan:
    wrangler secret put GEMINI_API_KEY

## Yerel deneme ve test kancası

    cd konusma-worker && wrangler dev --var YEREL_TEST:1
    # gerçek Gemini ile: anahtar ortam değişkeninde (dosyaya yazmadan) GEMINI_API_KEY=… CLOUDFLARE_INCLUDE_PROCESS_ENV=true wrangler dev --var YEREL_TEST:1

`YEREL_TEST` **yalnız** bu komut satırı değişkeniyle açılır (`wrangler.toml`'da yok, olmamalı) ve **yalnız istek adresi `localhost`/`127.0.0.1` iken** çalışır: o zaman `X-Test-Rol: gulce|veli` başlığı Firebase doğrulamasının yerine geçer. Canlıda adres workers.dev olduğu için değişken tanımlansa bile kanca açılmaz (`scripts/test-konusma-worker.mjs` denetler). Yerel KV `.wrangler/` altındadır (repoya girmez). Örnek:

    curl -X POST http://127.0.0.1:8787/sayac -H "X-Test-Rol: gulce" -d '{"sn":60}'

Testler: `node scripts/test-konusma-worker.mjs` (ağsız; sahte KV ve sahte Gemini). Gerçek Gemini denemesi: `GEMINI_API_KEY=… node scripts/gercek-deneme-nova.mjs analiz|canli|okuma`.

## Yayın

    cd konusma-worker && wrangler deploy

`/resim` yeni gizli değişken istemez (aynı `GEMINI_API_KEY`); anahtarın Gemini API kısıtı resim modelini de kapsar. Yeni sayfa eski Worker'la açılırsa "Nova çizsin" 404 alır ve "henüz hazır değil" der; elle çizim çalışır.

Yeni Worker eski sayfayla uyumludur (`/token` yanıtında `token` yine var; eski sayfa `/sayac` göndermediği için yalnız token ömrü sınırlanır). Sesli okuma: eski Worker `tur`/`sayfalar` alanlarını yok sayıp sohbet analizi döner; sayfa yine "Sesli okuma" olarak ve istemcinin hizalamasıyla kaydeder. Yeni Worker'a `tur`suz gelen eski sayfa isteği aynen sohbet analizi alır. Yeni sayfa eski Worker'la da açılır: `kalanSn` gelmezse eski 15 dk sınırıyla çalışır, sayaç/analiz uçlarının 404'ünü yok sayar.
