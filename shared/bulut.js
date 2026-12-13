/* Gülce Hub bulut kaydı: açılış şifresi + Firestore eşitleme.
   Firebase SDK kullanılmaz; Auth ve Firestore'un REST API'leri doğrudan çağrılır
   (dosya küçük kalır, internet yokken sayfa yine açılır).

   - Ayar shared/bulut-ayar.js'te (window.GULCE_BULUT). Ayar yoksa bu dosya hiçbir şey yapmaz.
   - Şifre: iki sabit Firebase hesabı var: Gülce (ayardaki email) ve veli (ayardaki veliEmail).
     Girilen kod hangisinin şifresiyse o profil açılır: Gülce'nin şifresi Gülce'nin panosunu,
     velinin şifresi veli ekranını açar. Şifre ekranında seçim düğmesi yoktur.
     Firebase parolası kodun kendisi değil, koddan türetilen uzun bir dizedir (SHA-256),
     kodlar repoda yazmaz. Bir hesap ilk kez, yeni kod iki kez yazılıp "Bu şifre kimin?"
     sorusu yanıtlanınca açılır; iki hesap da açıldıktan sonra yeni kod "yanlış"tır.
   - Cihaz profili: "gulce" ya da "veli" (girişteki hesaptan). Veli cihazında modüller ayrı
     anahtarlara (.veli eki) yazar ve buluta hiçbir şey göndermez; Gülce'nin verisine karışmaz.
   - Eşitleme yalnız Gülce profilinde ve "gulce.<ad>" biçimindeki anahtarlarda çalışır
     (isimli kayıtlar "gulce.stats.mira" ve iç anahtarlar "gulce.bulut.*" dışarıda kalır).
     Her anahtar Firestore'da hub/gulce/kayit/{anahtar} belgesidir: {json, guncel, cihaz}.
     Gülce hesabı yazar ve okur, veli hesabı yalnız okur (firestore.rules).
     Yerelde her anahtarın son değişiklik zamanı tutulur; yeni olan kazanır.
   - Aile Yarışması odası (yarisma/, dar istisna): ilerleme kaydı değil, kısa ömürlü oyun belgesi.
     hub/gulce/oda/{4 hane} (oda, yalnız Gülce hesabı yazar) ve hub/gulce/oda/{4 hane}/katilim/veli (velinin katılımı ve
     cevapları; veli cihazının buluta yazdığı TEK belge). Başka yol reddedilir (odaYolu). Oyun bitince ya da 2 saat sonra
     tablet siler. Belgede {json, guncel, silinme}: silinme zaman damgasıdır (Firestore TTL ilkesi açılırsa kendiliğinden silinir).
   - Hikâye atölyesi kaydı (gulce.hikaye) "yeni olan kazanır" yerine BİRLEŞTİRİLİR (hikayeBirlestir): kitaplar kimliğe göre
     (daha yeni guncel kazanır), silinme işaretleri (silinen) birleşir ve işaretli kitap iki tarafta da düşer. Böylece bir
     cihazda silinen kitap başka cihazın eski kopyasından geri dirilmez, iki cihazda yazılan kitaplar kaybolmaz.
   - Hikâye resimleri (dar istisna): her çizim/AI resmi ayrı küçük belge hub/gulce/hikayeResim/<kitap>_<sayfa>-<zaman>
     {veri (WebP/JPEG dataURL, en çok RESIM_BELGE_UST karakter), kitap, guncel}. Yalnız Gülce profili yazar ve siler; veli okur
     (mevcut firestore.rules hub/gulce/** kuralı; kural değişikliği yok). Belge kimliği hikayeResimId ile denetlenir.
   Tarayıcıda window.GulceBulut, Node'da module.exports (scripts/test-bulut.mjs). */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceBulut = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SYNC_RE = /^gulce\.[A-Za-z0-9]+$/;
  var K_OTURUM = "gulce.bulut.oturum", K_CIHAZ = "gulce.bulut.cihaz", K_META = "gulce.bulut.meta",
      K_KIRLI = "gulce.bulut.kirli", K_SON = "gulce.bulut.son";

  /* ---------------- saf mantık (testli) ---------------- */

  function syncable(k) { return SYNC_RE.test(k); }

  /* Koddan Firebase parolası: "gulce-evren|v1|<kod>" SHA-256, onaltılık. */
  function derivePassword(code, subtle) {
    var data = new TextEncoder().encode("gulce-evren|v1|" + String(code));
    return subtle.digest("SHA-256", data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    });
  }

  /* Yerel ve uzak durumu karşılaştırıp ne yapılacağını söyler.
     local:  { anahtar: ham JSON metni }        (yalnız eşitlenebilir anahtarlar)
     meta:   { anahtar: son değişiklik ms }     (eşitleme açıldıktan sonraki değişiklikler)
     remote: { anahtar: {json, guncel} }
     Dönüş:  { adopt: [anahtar], push: [anahtar], backup: [anahtar] }
     - Uzakta var, yerelde yok: al.
     - İkisinde de var, yerel zamanı yok (eşitlemeden önceki kayıt): daha uzun olan kazanır
       (daha çok ilerleme), kaybeden yerel kopya yedeklenir.
     - İkisinin de zamanı var: yeni olan kazanır.
     - Yerelde var, uzakta yok: gönder. */
  function plan(local, meta, remote) {
    var adopt = [], push = [], backup = [];
    Object.keys(remote).forEach(function (k) {
      if (!syncable(k)) return;
      var r = remote[k], raw = local[k], lm = meta[k] || 0;
      if (raw == null) { adopt.push(k); return; }
      if (raw === r.json) return;
      if (!lm) {
        if (r.json.length >= raw.length) { backup.push(k); adopt.push(k); } else push.push(k);
        return;
      }
      if (lm > r.guncel) push.push(k);
      else if (lm < r.guncel) adopt.push(k);
    });
    Object.keys(local).forEach(function (k) {
      if (syncable(k) && local[k] != null && !remote[k]) push.push(k);
    });
    return { adopt: adopt, push: push, backup: backup };
  }

  /* Firestore REST belge biçimi */
  function toFields(raw, guncel, cihaz) {
    return { json: { stringValue: raw }, guncel: { integerValue: String(guncel) }, cihaz: { stringValue: cihaz || "" } };
  }
  function fromDoc(doc) {
    var f = (doc && doc.fields) || {}, name = String(doc && doc.name || "");
    return {
      key: name.slice(name.lastIndexOf("/") + 1),
      json: f.json && typeof f.json.stringValue === "string" ? f.json.stringValue : null,
      guncel: f.guncel ? Number(f.guncel.integerValue || 0) : 0
    };
  }

  /* Aile Yarışması odası: izinli yol mu. yol hub/gulce altına göredir ("oda/1234", "oda/1234/katilim/veli", liste için "oda").
     Veli profili yalnız kendi katılım belgesini yazıp silebilir; okuma ikisine de açık. */
  var ODA_RE = /^oda(\/\d{4}(\/katilim\/veli)?)?$/;
  function odaYolu(yol, profil, yazma) {
    yol = String(yol || "");
    if (!ODA_RE.test(yol)) return false;
    if (!yazma) return true;
    if (yol === "oda") return false;
    return profil === "veli" ? /\/katilim\/veli$/.test(yol) : true;
  }
  function odaAlanlari(nesne, simdi) {
    return { json: { stringValue: JSON.stringify(nesne) }, guncel: { integerValue: String(simdi) },
      silinme: { timestampValue: new Date(simdi + 2 * 3600 * 1000).toISOString() } };
  }
  function odaOku(doc) {
    try { return JSON.parse(doc.fields.json.stringValue); } catch (e) { return null; }
  }

  /* ---------------- hikâye kaydı birleştirme ---------------- */
  var SILINEN_UST = 200, OTURUM_UST = 200;
  function jsonOku(t) { try { var v = JSON.parse(t); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function diziOf(v) { return Array.isArray(v) ? v : []; }
  /* yerel, uzak: ham JSON metni. Dönüş: birleşmiş JSON metni (biri bozuksa diğeri aynen) */
  function hikayeBirlestir(yerelHam, uzakHam) {
    var y = jsonOku(yerelHam), u = jsonOku(uzakHam);
    if (!y) return uzakHam; if (!u) return yerelHam;
    var sil = {};
    diziOf(u.silinen).concat(diziOf(y.silinen)).forEach(function (x) {
      if (x && x.id) sil[x.id] = Math.max(sil[x.id] || 0, Number(x.zaman) || 0);
    });
    var silinen = Object.keys(sil).map(function (id) { return { id: id, zaman: sil[id] }; })
      .sort(function (a, b) { return a.zaman - b.zaman; }).slice(-SILINEN_UST);
    var kitap = {};
    diziOf(u.kitaplar).concat(diziOf(y.kitaplar)).forEach(function (k) {
      if (!k || !k.id || sil[k.id] != null) return;
      var o = kitap[k.id];
      if (!o || (Number(k.guncel) || 0) > (Number(o.guncel) || 0)) kitap[k.id] = k;
    });
    var kitaplar = Object.keys(kitap).map(function (id) { return kitap[id]; })
      .sort(function (a, b) { return (Number(b.olustu) || 0) - (Number(a.olustu) || 0); });
    var gor = {}, sessions = [];
    diziOf(u.sessions).concat(diziOf(y.sessions)).forEach(function (x) {
      if (!x || !x.date) return;
      var k = [x.date, x.time, x.kitap, x.tur, x.secs].join("|");
      if (gor[k]) return; gor[k] = 1; sessions.push(x);
    });
    sessions.sort(function (a, b) { var ka = a.date + " " + (a.time || ""), kb = b.date + " " + (b.time || ""); return ka < kb ? -1 : ka > kb ? 1 : 0; });
    var out = {};
    Object.keys(u).forEach(function (k) { out[k] = u[k]; });
    Object.keys(y).forEach(function (k) { out[k] = y[k]; });
    out.kitaplar = kitaplar; out.sessions = sessions.slice(-OTURUM_UST); out.silinen = silinen;
    out.acik = kitap[y.acik] && !kitap[y.acik].bitti ? y.acik : null;
    return JSON.stringify(out);
  }
  var BIRLESTIR = { "gulce.hikaye": hikayeBirlestir };
  /* plan sonrası: birleştirilen anahtarlar için ne yapılacak. Dönüş {k: {json, yerelDegisti, gonder}} */
  function birlestirPlan(local, remote) {
    var out = {};
    Object.keys(BIRLESTIR).forEach(function (k) {
      if (local[k] == null || !remote[k] || local[k] === remote[k].json) return;
      var m = BIRLESTIR[k](local[k], remote[k].json);
      out[k] = { json: m, yerelDegisti: m !== local[k], gonder: m !== remote[k].json };
    });
    return out;
  }

  /* ---------------- hikâye resim belgeleri ---------------- */
  var RESIM_BELGE_UST = 150 * 1024;   /* dataURL karakteri (base64 ~150 KB): Firestore 1 MiB belge sınırının çok altında */
  var RESIM_ANAHTAR_RE = /^([A-Za-z0-9]{2,40})\/(\d{1,2}-[a-z0-9]{1,12})$/;
  function hikayeResimId(anahtar) {
    var m = RESIM_ANAHTAR_RE.exec(String(anahtar || ""));
    return m ? m[1] + "_" + m[2] : null;
  }
  function hikayeResimAlanlari(anahtar, veri, simdi) {
    var id = hikayeResimId(anahtar);
    if (!id || typeof veri !== "string" || veri.length > RESIM_BELGE_UST || !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(veri)) return null;
    return { veri: { stringValue: veri }, kitap: { stringValue: id.split("_")[0] }, guncel: { integerValue: String(simdi || Date.now()) } };
  }
  function hikayeResimOku(doc) {
    var f = (doc && doc.fields) || {}, v = f.veri && f.veri.stringValue;
    return typeof v === "string" && /^data:image\/(webp|jpeg|png);base64,/.test(v) && v.length <= RESIM_BELGE_UST ? v : null;
  }

  var api = { syncable: syncable, hikayeBirlestir: hikayeBirlestir, birlestirPlan: birlestirPlan, RESIM_BELGE_UST: RESIM_BELGE_UST,
    hikayeResimId: hikayeResimId, hikayeResimAlanlari: hikayeResimAlanlari, hikayeResimOku: hikayeResimOku, derivePassword: derivePassword, plan: plan, toFields: toFields, fromDoc: fromDoc,
    odaYolu: odaYolu, odaAlanlari: odaAlanlari, odaOku: odaOku };
  if (typeof window === "undefined" || typeof document === "undefined") return api;

  /* ---------------- tarayıcı ---------------- */

  var AYAR = root.GULCE_BULUT || null;
  var enabled = !!(AYAR && AYAR.apiKey && AYAR.projectId && AYAR.email);
  /* Sitenin kökü (bulut.js'in bir üst klasörü): veli ekranına ve panoya yönlendirmek için */
  var KOK = (function () { try { return new URL("../", document.currentScript.src).href; } catch (e) { return null; } })();
  var LS = (function () { try { var s = root.localStorage; s.setItem("gulce.bulut.t", "1"); s.removeItem("gulce.bulut.t"); return s; } catch (e) { return null; } })();
  function lget(k, d) { if (!LS) return d; try { var v = LS.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { if (!LS) return; try { if (v == null) LS.removeItem(k); else LS.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function profile() { return lget(K_CIHAZ, "gulce") === "veli" ? "veli" : "gulce"; }
  function session() { var s = lget(K_OTURUM, null); return s && s.refreshToken && s.uid ? s : null; }
  function active() { return enabled && profile() === "gulce" && !!session(); }

  var AUTH = "https://identitytoolkit.googleapis.com/v1/accounts:";
  var TOKEN = "https://securetoken.googleapis.com/v1/token?key=";
  function docsBase() { return "https://firestore.googleapis.com/v1/projects/" + AYAR.projectId + "/databases/(default)/documents"; }
  function colPath() { return "projects/" + AYAR.projectId + "/databases/(default)/documents/hub/gulce/kayit"; }
  function emailOf(who) { return who === "veli" ? AYAR.veliEmail : AYAR.email; }

  function errCode(j) { var m = j && j.error && j.error.message; return m ? String(m).split(" ")[0] : "HATA"; }
  function postJSON(url, body) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(errCode(j)); e.code = errCode(j); throw e; } return j; }); });
  }
  function saveSession(uid, idToken, refreshToken, expiresIn) {
    lset(K_OTURUM, { uid: uid, idToken: idToken, refreshToken: refreshToken, exp: Date.now() + (Number(expiresIn) || 3600) * 1000 });
  }

  /* Geçerli idToken; süresi dolmuşsa yeniler. Oturum geçersizse kapatır. */
  var refreshing = null;
  function token() {
    var s = session();
    if (!s) return Promise.reject(new Error("OTURUM_YOK"));
    if (s.idToken && s.exp > Date.now() + 60000) return Promise.resolve(s);
    if (refreshing) return refreshing;
    refreshing = fetch(TOKEN + encodeURIComponent(AYAR.apiKey), {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(s.refreshToken)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var c = errCode(j);
          if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT_TYPE/.test(c)) lset(K_OTURUM, null);
          throw new Error(c);
        }
        saveSession(j.user_id, j.id_token, j.refresh_token, j.expires_in);
        return session();
      });
    });
    refreshing.then(function () { refreshing = null; }, function () { refreshing = null; });
    return refreshing;
  }

  /* Giriş. Kod önce Gülce, sonra veli hesabında denenir; tutan hesabın profili döner.
     create ("gulce" | "veli") verilirse o hesap bu kodla açılır (ilk kurulum).
     Dönüş: {res: "ok" | "yanlis" | "ilk" (kodu tekrar iste) | "cok" (çok deneme) | "ag" (internet yok), who} */
  function login(code, create) {
    if (!enabled || !root.crypto || !root.crypto.subtle) return Promise.resolve({ res: "ag" });
    var key = "?key=" + encodeURIComponent(AYAR.apiKey);
    return derivePassword(code, root.crypto.subtle).then(function (pw) {
      function done(who) { return function (j) { saveSession(j.localId, j.idToken, j.refreshToken, j.expiresIn); return { res: "ok", who: who }; }; }
      if (create) {
        if (!emailOf(create)) return { res: "yanlis" };
        return postJSON(AUTH + "signUp" + key, { email: emailOf(create), password: pw, returnSecureToken: true }).then(done(create), function (e) {
          return e.code === "EMAIL_EXISTS" || /OPERATION_NOT_ALLOWED|ADMIN_ONLY/.test(e.code) ? { res: "yanlis" } : failure(e);
        });
      }
      var sira = AYAR.veliEmail ? ["gulce", "veli"] : ["gulce"];
      function dene(i) {
        if (i >= sira.length) return { res: "ilk" };
        var who = sira[i];
        return postJSON(AUTH + "signInWithPassword" + key, { email: emailOf(who), password: pw, returnSecureToken: true }).then(done(who), function (e) {
          /* "Hesap yok" ve "parola yanlış" (e-posta korumalı projelerde ikisi de INVALID_LOGIN_CREDENTIALS):
             sıradaki hesap denenir; hiçbiri tutmazsa kod bir kez daha istenir, sonra kimin olduğu sorulur.
             İki hesap da açıksa hesap açma EMAIL_EXISTS ile "yanlış" olur. */
          if (/EMAIL_NOT_FOUND|INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD/.test(e.code)) return dene(i + 1);
          return failure(e);
        });
      }
      return dene(0);
    }).catch(failure);
    function failure(e) {
      if (e && /TOO_MANY_ATTEMPTS/.test(e.code || e.message)) return { res: "cok" };
      if (e && e.code && e.code !== "HATA") return { res: "yanlis" };
      return { res: "ag" };
    }
  }

  /* ---------------- eşitleme ---------------- */

  function listRemote() {
    return token().then(function (s) {
      var out = {};
      function page(tok) {
        var url = docsBase() + "/hub/gulce/kayit?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : "");
        return fetch(url, { headers: { Authorization: "Bearer " + s.idToken } })
          .then(function (r) { if (!r.ok) throw new Error("LISTE_" + r.status); return r.json(); })
          .then(function (j) {
            (j.documents || []).forEach(function (d) { var x = fromDoc(d); if (x.key && x.json != null) out[x.key] = x; });
            return j.nextPageToken ? page(j.nextPageToken) : out;
          });
      }
      return page(null);
    });
  }

  function commit(keys, keepalive) {
    if (!keys.length) return Promise.resolve();
    return token().then(function (s) {
      var meta = lget(K_META, {}), writes = [], sent = {};
      keys.forEach(function (k) {
        var raw = LS.getItem(k); if (raw == null) return;
        var t = meta[k] || Date.now(); meta[k] = t; sent[k] = t;
        writes.push({ update: { name: colPath() + "/" + k, fields: toFields(raw, t, navigator.userAgent.slice(0, 80)) } });
      });
      lset(K_META, meta);
      if (!writes.length) return;
      return fetch(docsBase() + ":commit", {
        method: "POST", keepalive: !!keepalive,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + s.idToken },
        body: JSON.stringify({ writes: writes })
      }).then(function (r) {
        if (!r.ok) throw new Error("YAZMA_" + r.status);
        /* Gönderim sırasında yeniden değişmeyenler temizlenir */
        var kirli = lget(K_KIRLI, {}), m2 = lget(K_META, {});
        Object.keys(sent).forEach(function (k) { if (m2[k] === sent[k]) delete kirli[k]; });
        lset(K_KIRLI, kirli); lset(K_SON, Date.now());
      });
    });
  }

  var timer = null;
  function flush(keepalive) {
    clearTimeout(timer); timer = null;
    if (!active() || !LS) return Promise.resolve();
    return commit(Object.keys(lget(K_KIRLI, {})), keepalive).catch(function () {});
  }

  /* Modüllerin store.set'i her değişiklikte çağırır (anahtar, ad eki dahil). */
  function changed(k) {
    if (!active() || !syncable(k) || !LS) return;
    var meta = lget(K_META, {}), kirli = lget(K_KIRLI, {});
    meta[k] = Date.now(); kirli[k] = 1;
    lset(K_META, meta); lset(K_KIRLI, kirli);
    clearTimeout(timer); timer = setTimeout(flush, 2000);
  }

  /* Açılışta: uzaktakini çek, yeni olanı al, yereldekini gönder.
     Dönüş: yerelde değişen anahtarlar. */
  function sync() {
    if (!active() || !LS) return Promise.resolve([]);
    return listRemote().then(function (remote) {
      var local = {}, meta = lget(K_META, {});
      for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (syncable(k)) local[k] = LS.getItem(k); }
      var p = plan(local, meta, remote);
      /* birleştirilen anahtarlar (gulce.hikaye): yeni olan kazanır yerine birleşim */
      var bp = birlestirPlan(local, remote), simdi = Date.now();
      Object.keys(bp).forEach(function (k) {
        var x = bp[k];
        p.adopt = p.adopt.filter(function (a) { return a !== k; });
        p.push = p.push.filter(function (a) { return a !== k; });
        p.backup = p.backup.filter(function (a) { return a !== k; });
        if (x.yerelDegisti) { try { LS.setItem(k, x.json); } catch (e) {} p.adopt.push(k); }
        if (x.gonder) { meta[k] = simdi; p.push.push(k); } else meta[k] = remote[k].guncel;
        delete remote[k];
      });
      p.backup.forEach(function (k) { try { LS.setItem("gulce.yedek." + k.slice(6), local[k]); } catch (e) {} });
      p.adopt.forEach(function (k) {
        if (!remote[k]) return; /* birleştirilen anahtar: yukarıda yazıldı */
        try { LS.setItem(k, remote[k].json); } catch (e) {}
        meta[k] = remote[k].guncel;
      });
      lset(K_META, meta);
      var kirli = lget(K_KIRLI, {});
      p.push.forEach(function (k) { kirli[k] = 1; });
      lset(K_KIRLI, kirli);
      return flush().then(function () { lset(K_SON, Date.now()); return p.adopt; });
    });
  }

  /* Veli ekranı için: Gülce'nin buluttaki kayıtları {anahtar: nesne}, guncel en yeni zaman */
  function readCloud() {
    return listRemote().then(function (remote) {
      var data = {}, newest = 0;
      Object.keys(remote).forEach(function (k) {
        try { data[k] = JSON.parse(remote[k].json); } catch (e) {}
        if (remote[k].guncel > newest) newest = remote[k].guncel;
      });
      return { data: data, guncel: newest };
    });
  }

  /* ---------------- şifre ekranı ---------------- */

  var CSS = "" +
    "#gb-gate{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;" +
    "background:radial-gradient(1.5px 1.5px at 14% 22%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 72% 14%,#cfd6ff 50%,transparent 51%)," +
    "radial-gradient(1.5px 1.5px at 86% 70%,#ffe9a8 50%,transparent 51%),radial-gradient(60% 50% at 100% 100%,rgba(155,140,255,.2) 0%,transparent 70%)," +
    "linear-gradient(180deg,#0E1433 0%,#0A0F24 70%);color:#EEF1FF;font-family:'Avenir Next',Avenir,'Segoe UI',Roboto,sans-serif;-webkit-tap-highlight-color:transparent}" +
    "#gb-gate .gb-box{width:min(380px,100%);text-align:center}" +
    "#gb-gate .gb-planet{width:84px;height:84px;margin:0 auto 14px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#FFE9A8,#FFD166 45%,#C99A2E);" +
    "box-shadow:0 0 0 7px rgba(155,140,255,.35),0 10px 40px rgba(255,209,102,.3)}" +
    "#gb-gate h1{margin:0 0 4px;font-size:26px;font-weight:800}" +
    "#gb-gate .gb-sub{color:#A3AACD;margin:0 0 18px;min-height:22px;font-size:16px}" +
    "#gb-gate .gb-sub.err{color:#FF8A6B;font-weight:700}" +
    "#gb-gate .gb-dots{display:flex;gap:12px;justify-content:center;margin-bottom:20px;min-height:20px}" +
    "#gb-gate .gb-dots i{width:18px;height:18px;border-radius:50%;border:2px solid #6A7299}" +
    "#gb-gate .gb-dots i.on{background:#A8E86A;border-color:#A8E86A;box-shadow:0 0 12px rgba(168,232,106,.6)}" +
    "#gb-gate .gb-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}" +
    "#gb-gate button{font:inherit;color:inherit;border:0;cursor:pointer}" +
    "#gb-gate .gb-k{height:64px;border-radius:16px;font-size:26px;font-weight:800;background:#27305C;box-shadow:inset 0 1px 0 #343F73,0 4px 0 #070B1C}" +
    "#gb-gate .gb-k:active{transform:translateY(3px);box-shadow:inset 0 1px 0 #343F73,0 1px 0 #070B1C}" +
    "#gb-gate .gb-k.gb-go{background:#FFD166;color:#2A1E00;box-shadow:inset 0 1px 0 #FFF1C2,0 4px 0 #C99A2E;font-size:20px}" +
    "#gb-gate .gb-k[disabled]{opacity:.5}" +
    "#gb-gate .gb-who{margin-top:22px;display:none;gap:12px;justify-content:center}" +
    "#gb-gate .gb-who.on{display:flex}" +
    "#gb-gate .gb-who button{padding:12px 22px;border-radius:999px;font-size:17px;font-weight:800;background:#6FC8FF;color:#0A0F24}" +
    "#gb-gate .gb-note{color:#6A7299;font-size:13px;margin-top:10px;min-height:18px}";

  function gate() {
    var code = "", firstCode = null, pending = null, busy = false;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var g = document.createElement("div"); g.id = "gb-gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-label", "Giriş");
    g.innerHTML = '<div class="gb-box"><div class="gb-planet" aria-hidden="true"></div><h1>Gülce Hub</h1>' +
      '<p class="gb-sub" id="gb-sub">Şifreni gir</p><div class="gb-dots" id="gb-dots"></div><div class="gb-pad" id="gb-pad"></div>' +
      '<div class="gb-who" id="gb-who"><button type="button" data-w="gulce">Gülce</button><button type="button" data-w="veli">Veli</button></div>' +
      '<div class="gb-note" id="gb-note"></div></div>';
    document.body.appendChild(g);
    document.documentElement.style.overflow = "hidden";
    var $ = function (id) { return document.getElementById(id); };
    var pad = $("gb-pad");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "sil", "0", "gir"].forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "gb-k" + (k === "gir" ? " gb-go" : "");
      b.textContent = k === "sil" ? "⌫" : k === "gir" ? "Gir" : k; b.setAttribute("aria-label", k === "sil" ? "Sil" : k === "gir" ? "Gir" : k);
      b.onclick = function () { press(k); }; pad.appendChild(b);
    });
    /* Yalnız ilk kurulumda görünür: yeni şifre iki kez yazılınca kimin olduğu sorulur */
    var whoBox = $("gb-who");
    if (!AYAR.veliEmail) whoBox.removeChild(whoBox.lastChild);
    Array.prototype.forEach.call(whoBox.children, function (b) {
      b.onclick = function () { if (pending !== null && !busy) create(pending, b.getAttribute("data-w")); };
    });
    addEventListener("keydown", function (e) {
      if (!document.getElementById("gb-gate")) return;
      if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("sil"); else if (e.key === "Enter") press("gir");
    });
    function dots() {
      var d = $("gb-dots"); d.textContent = "";
      for (var i = 0; i < Math.max(4, code.length); i++) { var x = document.createElement("i"); if (i < code.length) x.className = "on"; d.appendChild(x); }
    }
    function say(t, err) { var s = $("gb-sub"); s.textContent = t; s.classList.toggle("err", !!err); }
    function ask(on) { whoBox.classList.toggle("on", on); $("gb-note").textContent = on ? "İlk kurulum: bu şifre kimin olacak?" : ""; }
    function press(k) {
      if (busy) return;
      if (pending !== null) { pending = null; ask(false); say("Şifreni gir"); }
      if (k === "sil") { code = code.slice(0, -1); dots(); return; }
      if (k === "gir") { submit(); return; }
      if (code.length < 8) { code += k; dots(); }
    }
    function result(r) {
      busy = false; code = ""; dots(); firstCode = null; pending = null;
      if (r.res === "ok") { welcome(r.who); return; }
      if (r.res === "cok") say("Çok deneme oldu, biraz sonra tekrar dene", true);
      else if (r.res === "ag") say("İnternete bağlanıp tekrar dene", true);
      else say("Şifre yanlış", true);
    }
    function welcome(who) {
      lset(K_CIHAZ, who);
      say(who === "veli" ? "Veli ekranı açılıyor…" : "Hoş geldin!");
      busy = true;
      var go = function () { if (!yonlendir(who)) location.reload(); };
      if (who === "gulce") sync().then(go, go); else go();
    }
    function create(c, who) {
      busy = true; ask(false); say("Bağlanıyor…");
      login(c, who).then(result);
    }
    function submit() {
      if (code.length < 4) { say("Şifre en az 4 rakam", true); return; }
      var c = code;
      if (firstCode !== null) {
        var f = firstCode; firstCode = null; code = ""; dots();
        if (c !== f) { say("İki şifre aynı değil, baştan gir", true); return; }
        pending = c; say("Bu şifre kimin?"); ask(true);
        return;
      }
      busy = true; say("Bağlanıyor…");
      login(c, null).then(function (r) {
        if (r.res === "ilk") { busy = false; code = ""; dots(); firstCode = c; say("Şifreyi bir kez daha gir"); return; }
        result(r);
      });
    }
    dots();
  }

  /* Profile uygun sayfaya gönderir: veli → veli ekranı, Gülce veli ekranındaysa → pano.
     Yönlendirdiyse true döner. */
  function yonlendir(who) {
    if (!KOK) return false;
    var veliSayfasi = location.href.indexOf(KOK + "veli/") === 0;
    if (who === "veli" && !veliSayfasi) { location.href = KOK + "veli/"; return true; }
    if (who === "gulce" && veliSayfasi) { location.href = KOK; return true; }
    return false;
  }

  /* ---------------- başlangıç ---------------- */

  if (enabled) {
    var start = function () {
      if (!session()) { gate(); return; }
      if (profile() !== "gulce") return;
      if (yonlendir("gulce")) return;
      sync().then(function (changedKeys) {
        if (!changedKeys.length) return;
        /* Başka cihazdaki yeni ilerleme geldi: sayfa güncel veriyle açılsın (döngüye girmeden) */
        var last = 0; try { last = Number(sessionStorage.getItem("gulce.bulut.yenile") || 0); } catch (e) {}
        if (Date.now() - last < 15000) return;
        try { sessionStorage.setItem("gulce.bulut.yenile", String(Date.now())); } catch (e) {}
        location.reload();
      }).catch(function () {});
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
    addEventListener("online", function () { flush(); });
    addEventListener("pagehide", function () { flush(true); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(true); });
  }

  api.enabled = enabled;
  api.profile = profile;
  api.session = session;
  api.changed = changed;
  api.sync = sync;
  api.flush = flush;
  api.readCloud = readCloud;
  /* Oturumdaki geçerli Firebase ID token'ı (konuşma Worker'ı için). Oturum yoksa reddeder. */
  api.idToken = function () {
    if (!enabled) return Promise.reject(new Error("BULUT_KAPALI"));
    return token().then(function (s) { return s.idToken; });
  };
  api.lastSync = function () { return lget(K_SON, 0); };
  /* Hikâye resim belgeleri (yukarıdaki dar istisna). Okuma: oturumlu iki profil; yazma/silme: yalnız Gülce profili (active). */
  function resimIstek(yol, method, body) {
    return token().then(function (s) {
      var h = { Authorization: "Bearer " + s.idToken };
      if (body) h["Content-Type"] = "application/json";
      return fetch(docsBase() + "/hub/gulce/" + yol, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    });
  }
  api.hikayeResim = {
    al: function (anahtar) {
      var id = hikayeResimId(anahtar);
      if (!enabled || !session() || !id) return Promise.resolve(null);
      return resimIstek("hikayeResim/" + id, "GET").then(function (r) {
        if (!r.ok) return null;
        return r.json().then(hikayeResimOku);
      }).catch(function () { return null; });
    },
    yukle: function (anahtar, veri) {
      var f = hikayeResimAlanlari(anahtar, veri, Date.now());
      if (!active() || !f) return Promise.resolve(false);
      return resimIstek("hikayeResim/" + hikayeResimId(anahtar), "PATCH", { fields: f }).then(function (r) { return r.ok; }).catch(function () { return false; });
    },
    sil: function (anahtar) {
      var id = hikayeResimId(anahtar);
      if (!active() || !id) return Promise.resolve(false);
      return resimIstek("hikayeResim/" + id, "DELETE").then(function (r) { return r.ok || r.status === 404; }).catch(function () { return false; });
    },
    /* Buluttaki resim anahtarları (yalnız kimlik ve kitap; veri inmez): [{anahtar, kitap}] */
    liste: function () {
      if (!enabled || !session()) return Promise.resolve(null);
      var out = [];
      function sayfa(tok) {
        return resimIstek("hikayeResim?pageSize=300&mask.fieldPaths=kitap" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""), "GET").then(function (r) {
          if (!r.ok) throw new Error("RESIM_LISTE_" + r.status);
          return r.json();
        }).then(function (j) {
          (j.documents || []).forEach(function (d) {
            var id = String(d.name || "").split("/").pop(), i = id.indexOf("_");
            if (i > 0) out.push({ anahtar: id.slice(0, i) + "/" + id.slice(i + 1), kitap: id.slice(0, i) });
          });
          return j.nextPageToken ? sayfa(j.nextPageToken) : out;
        });
      }
      return sayfa(null).catch(function () { return null; });
    }
  };
  /* Aile Yarışması odası (yukarıdaki dar istisna). Oturum gerekir; profil ne olursa olsun yalnız odaYolu'nun izin verdiği yol. */
  function odaIstek(yol, yazma, method, body) {
    if (!enabled) return Promise.reject(new Error("BULUT_KAPALI"));
    if (!odaYolu(yol, profile(), yazma)) return Promise.reject(new Error("YOL_YASAK"));
    return token().then(function (s) {
      var h = { Authorization: "Bearer " + s.idToken };
      if (body) h["Content-Type"] = "application/json";
      return fetch(docsBase() + "/hub/gulce/" + yol + (method === "GET" && yol === "oda" ? "?pageSize=50" : ""),
        { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    });
  }
  api.oda = {
    oku: function (yol) {
      return odaIstek(yol, false, "GET").then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error("ODA_" + r.status);
        return r.json().then(odaOku);
      });
    },
    liste: function () {
      return odaIstek("oda", false, "GET").then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error("ODA_" + r.status);
        return r.json().then(function (j) { return (j.documents || []).map(odaOku).filter(Boolean); });
      });
    },
    yaz: function (yol, nesne) {
      return odaIstek(yol, true, "PATCH", { fields: odaAlanlari(nesne, Date.now()) }).then(function (r) {
        if (!r.ok) { var e = new Error("ODA_" + r.status); e.status = r.status; throw e; }
      });
    },
    sil: function (yol) {
      return odaIstek(yol, true, "DELETE").then(function (r) { if (!r.ok && r.status !== 404) throw new Error("ODA_" + r.status); });
    }
  };
  return api;
});
