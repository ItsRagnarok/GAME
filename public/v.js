// Vizitele de pe site, pentru admin: ce pagină s-a deschis, de unde și cât s-a stat pe ea.
// Fără cookie-uri și fără să păstrăm ceva în telefon. Scrie-ne: contact@fulger.app
(function () {
  if (window.__fv || navigator.webdriver || /(^|; )fulger_al_meu=1/.test(document.cookie)) return;
  window.__fv = 1;
  var BUNE = /^\/(en|iphone|en\/iphone|login|plata|chat|blog(\/[a-z0-9-]+)?|termeni|confidentialitate|suport)?\/?$/;
  // Panourile de peste chat (Setări, Chogni...) sunt tot aplicația.
  var CHAT = /^\/(setari|personalizare|chogni|conexiuni|nucleu|consum|fulger)\/?$/;
  var id = "", pag = "", vazut = 0, dela = 0, ultim = -1, batai = 0;

  function spune(d) {
    var t = JSON.stringify(d);
    try { if (navigator.sendBeacon && navigator.sendBeacon("/api/vizita", t)) return; } catch (e) {}
    try { fetch("/api/vizita", { method: "POST", body: t, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  function secunde() { return Math.round((vazut + (dela ? Date.now() - dela : 0)) / 1000); }
  function semn(gata, sigur) {
    if (!id) return;
    var s = secunde();
    if (s === ultim && !gata && !sigur) return;
    ultim = s;
    spune({ i: id, s: s, g: gata ? 1 : 0 });
  }
  function deschide(prima) {
    var p = location.pathname;
    if (CHAT.test(p)) p = "/chat";
    if (!BUNE.test(p) || p === pag) return;
    if (id) semn(1);
    var a = new Uint8Array(8);
    crypto.getRandomValues(a);
    id = Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    pag = p; vazut = 0; ultim = -1; batai = 0;
    dela = document.visibilityState === "visible" ? Date.now() : 0;
    var u = new URLSearchParams(location.search);
    spune({ i: id, p: p, r: prima ? document.referrer : location.origin, u: u.get("utm_source") || undefined, k: u.get("utm_campaign") || u.get("utm_content") || undefined, c: u.has("ttclid") ? "tt" : u.has("gclid") ? "g" : undefined });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { if (!dela) dela = Date.now(); batai = 0; semn(0, 1); }
    else { if (dela) vazut += Date.now() - dela; dela = 0; semn(1); }
  });
  addEventListener("pagehide", function () { if (dela) { vazut += Date.now() - dela; dela = 0; semn(1); } });
  // Cât e pagina în față, un semn pe minut (cel mult o jumătate de oră): așa se vede cine e pe site acum.
  setInterval(function () { deschide(false); if (dela && batai < 30) { batai++; semn(0); } }, 60000);
  ["pushState", "replaceState"].forEach(function (f) {
    var v = history[f];
    history[f] = function () { var r = v.apply(this, arguments); setTimeout(function () { deschide(false); }, 0); return r; };
  });
  // Un semn mai devreme, dacă telefonul închide pagina fără să mai apuce să spună.
  setTimeout(function () { if (dela) semn(0); }, 10000);
  addEventListener("popstate", function () { deschide(false); });
  deschide(true);
})();
