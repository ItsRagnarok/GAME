// Partea vie a blogului Fulger: bucățile interactive din articole, fulgerele din erou,
// scânteile după cursor și bara de citit. Se copiază în public/blog cu: node scripts/blog.mjs
(() => {
const TON = {"a":"Îmi pare rău să aud asta! Iată câteva sugestii care te-ar putea ajuta: 1. Ia o pauză. 2. Hidratează-te corespunzător. 3. Practică tehnici de respirație. Dacă durerea persistă, consultă un specialist.","b":"Lasă laptopul 10 minute, bea un pahar de apă și ieși puțin la aer. Ce te-a stors așa azi?"};
const DEMO = [{"q":"Ce gătesc din 3 ouă și o ceapă?","a":"Omletă cu ceapă călită, simplu. Călești ceapa până se rumenește puțin, torni ouăle bătute cu sare și piper, capac 3 minute. Dacă ai și o roșie, pune-o cubulețe. Ai pâine?"},{"q":"Scrie-i proprietarului că întârzii cu chiria","a":"Bună ziua, vă scriu ca să vă anunț din timp că luna asta chiria va intra pe 12, nu pe 5. Îmi cer scuze pentru întârziere și vă mulțumesc pentru înțelegere. O zi bună!"},{"q":"Ce înseamnă „sold” pe factură?","a":"Soldul e cât mai ai de plătit în total. Dacă ai restanțe de luna trecută, ele intră aici, peste factura nouă. Dacă e negativ, ai plătit în plus și ți se scade data viitoare."}];
const ZI = [{"ora":"08:30","cand":"Dimineața","t":"Memento","m":"Azi ai de plătit întreținerea, iar la 10 ai programare la dentist."},{"ora":"13:10","cand":"La prânz","t":"Mailuri","m":"Trei mailuri noi. Unul contează: curierul cere confirmarea adresei până diseară."},{"ora":"18:05","cand":"Pe drum","t":"Apel vocal","m":"Îl suni din mașină și vorbiți ca la telefon. 4 min 12 s."},{"ora":"21:30","cand":"Seara","t":"Îți scrie el","m":"Ai aflat ceva la interviu? Ziceai că te sună azi."}];
const $ = (i) => document.getElementById(i);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BOLT = "M13 2 4 14h7l-1 8 9-12h-7z";

// Două tonuri pentru aceeași întrebare.
if ($("t-out")) {
  const set = (k) => { $("t-out").textContent = TON[k]; $("t-a").setAttribute("aria-pressed", String(k === "a")); $("t-b").setAttribute("aria-pressed", String(k === "b")); };
  $("t-a").onclick = () => set("a"); $("t-b").onclick = () => set("b");
}

// Întrebări de încercat, cu răspunsul scris pe loc.
if ($("d-out")) {
  let gen = 0;
  document.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => {
    const d = DEMO[+b.dataset.d], g = ++gen;
    $("d-out").innerHTML = `<div class="msg me">${esc(d.q)}</div><div class="msg" id="d-a"></div>`;
    if (calm) return void ($("d-a").textContent = d.a);
    let i = 0; const pas = () => { if (g !== gen || !$("d-a")) return; i += 2; $("d-a").textContent = d.a.slice(0, i); if (i < d.a.length) setTimeout(pas, 18); };
    setTimeout(pas, 350);
  }));
}

// Calculatorul: merită sau nu.
if ($("c-r")) {
  const f = () => {
    const h = +$("c-h").value, v = +$("c-v").value, castig = Math.round(h * v), rest = castig - 25;
    $("o-h").textContent = String(h).replace(".", ","); $("o-v").textContent = v + " lei";
    $("c-r").innerHTML = rest >= 0 ? `<b>+${rest} lei pe lună</b>Timpul scutit valorează ${castig} lei. Fulger costă 25. Ieși pe plus.` : `<b>Varianta gratuită îți ajunge</b>Timpul scutit valorează ${castig} lei, mai puțin decât un abonament. Deocamdată nu plăti.`;
  };
  $("c-h").oninput = f; $("c-v").oninput = f;
}

// O zi cu Fulger: notificările de pe telefon.
if ($("z-ph")) {
  let cur = 0, auto;
  const ic = ["M12 8v4l3 2", "M4 6h16v12H4zM4 7l8 6 8-6", "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z", BOLT];
  const arata = (i) => {
    cur = i;
    document.querySelectorAll("[data-z]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.z === i)));
    $("z-ph").innerHTML = ZI.slice(0, i + 1).reverse().map((z, k) => { const n = ZI.indexOf(z); return `<div class="nt" style="${k ? "opacity:.45" : ""}"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="${n === 3 ? "#C6FF4A" : "none"}" stroke="#C6FF4A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ic[n]}"/></svg></span><span><b>${z.t} · ${z.ora}</b><span>${esc(z.m)}</span></span></div>`; }).join("");
  };
  document.querySelectorAll("[data-z]").forEach((b) => (b.onclick = () => { clearInterval(auto); arata(+b.dataset.z); }));
  arata(0);
  if (!calm) auto = setInterval(() => arata((cur + 1) % ZI.length), 3200);
}

// Erou: steluțe care fug de cursor și fulgere unde dai click.
const hero = $("hero");
if (hero) {
  const cv = document.createElement("canvas");
  cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:1";
  hero.prepend(cv);
  const cx = cv.getContext("2d");
  let Wd = 0, Ht = 0, mx = -999, my = -999, bolts = [], pts = [], sparks = [];
  const size = () => { const r = hero.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); Wd = r.width; Ht = r.height; cv.width = Wd * dpr; cv.height = Ht * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!pts.length) pts = Array.from({ length: 90 }, () => ({ x: Math.random() * Wd, y: Math.random() * Ht, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: .6 + Math.random() * 1.6 })); };
  new ResizeObserver(size).observe(hero);
  const ramura = (x1, y1, x2, y2, adanc, arr) => {
    const segs = 14, p = [[x1, y1]];
    for (let i = 1; i < segs; i++) { const t = i / segs; p.push([x1 + (x2 - x1) * t + (Math.random() - .5) * 46 * (1 - t * .5), y1 + (y2 - y1) * t + (Math.random() - .5) * 10]); }
    p.push([x2, y2]); arr.push({ p, w: adanc ? 1.2 : 3 });
    if (adanc < 2) for (let k = 0; k < 2; k++) { const s = p[3 + Math.floor(Math.random() * (segs - 5))]; ramura(s[0], s[1], s[0] + (Math.random() - .5) * 160, s[1] + 40 + Math.random() * 90, adanc + 1, arr); }
  };
  const loveste = (x, y) => {
    const arr = []; ramura(x + (Math.random() - .5) * 120, -10, x, y, 0, arr);
    bolts.push({ arr, t: 0 });
    for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 4; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t: 0 }); }
    pts.forEach((p) => { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1; if (d < 220) { p.vx += dx / d * (220 - d) / 40; p.vy += dy / d * (220 - d) / 40; } });
    hero.classList.remove("hit"); void hero.offsetWidth; hero.classList.add("hit");
  };
  hero.addEventListener("pointermove", (e) => { const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  hero.addEventListener("pointerleave", () => { mx = my = -999; });
  hero.addEventListener("click", (e) => { const r = hero.getBoundingClientRect(); loveste(e.clientX - r.left, e.clientY - r.top); });
  hero.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loveste(Wd * .7, Ht * .6); } });
  const desen = () => {
    cx.clearRect(0, 0, Wd, Ht);
    for (const p of pts) {
      const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
      if (d < 130 && d > 0) { p.vx += dx / d * .35; p.vy += dy / d * .35; }
      p.vx *= .96; p.vy *= .96; p.vx += (Math.random() - .5) * .02; p.vy += (Math.random() - .5) * .02;
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x += Wd; if (p.x > Wd) p.x -= Wd; if (p.y < 0) p.y += Ht; if (p.y > Ht) p.y -= Ht;
      const near = d < 160 ? 1 - d / 160 : 0;
      cx.fillStyle = `rgba(198,255,74,${.25 + near * .75})`;
      cx.beginPath(); cx.arc(p.x, p.y, p.r + near * 1.8, 0, 7); cx.fill();
      if (near > .35) { cx.strokeStyle = `rgba(198,255,74,${near * .5})`; cx.lineWidth = .8; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(mx + (Math.random() - .5) * 8, my + (Math.random() - .5) * 8); cx.stroke(); }
    }
    bolts = bolts.filter((b) => (b.t += 1) < 26);
    for (const b of bolts) {
      const a = b.t < 3 ? 1 : Math.max(0, 1 - b.t / 26) * (b.t % 4 < 2 ? 1 : .55);
      cx.save(); cx.shadowColor = "#C6FF4A"; cx.shadowBlur = 24; cx.lineCap = "round"; cx.lineJoin = "round";
      for (const s of b.arr) { cx.strokeStyle = `rgba(238,255,201,${a})`; cx.lineWidth = s.w; cx.beginPath(); s.p.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke(); }
      cx.restore();
      if (b.t < 4) { cx.fillStyle = `rgba(198,255,74,${.12 - b.t * .03})`; cx.fillRect(0, 0, Wd, Ht); }
    }
    sparks = sparks.filter((s) => (s.t += 1) < 40);
    for (const s of sparks) { s.vy += .12; s.x += s.vx; s.y += s.vy; cx.fillStyle = `rgba(198,255,74,${1 - s.t / 40})`; cx.fillRect(s.x, s.y, 2.2, 2.2); }
  };
  let viz = true;
  new IntersectionObserver(([e]) => (viz = e.isIntersecting)).observe(hero);
  let nextAuto = performance.now() + 1500;
  const bucla = (t) => {
    if (viz && !document.hidden) {
      if (t > nextAuto) { loveste(Wd * (.55 + Math.random() * .4), Ht * (.4 + Math.random() * .5)); nextAuto = t + 4500 + Math.random() * 3000; }
      desen();
    }
    requestAnimationFrame(bucla);
  };
  if (calm) { size(); desen(); } else requestAnimationFrame(bucla);
}

// Pe toată pagina: scântei mici care se iau după cursor (doar cu mouse).
if (!calm && matchMedia("(pointer:fine)").matches) {
  const tc = document.createElement("canvas");
  tc.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:30";
  tc.setAttribute("aria-hidden", "true");
  document.body.append(tc);
  const tx = tc.getContext("2d"); let sc = [], merge = false;
  const ts = () => { const d = Math.min(2, devicePixelRatio || 1); tc.width = innerWidth * d; tc.height = innerHeight * d; tx.setTransform(d, 0, 0, d, 0, 0); };
  ts(); addEventListener("resize", ts);
  const tl = () => { tx.clearRect(0, 0, innerWidth, innerHeight); sc = sc.filter((s) => (s.t += 1) < 28); for (const s of sc) { s.vy += .06; s.x += s.vx; s.y += s.vy; tx.fillStyle = `rgba(198,255,74,${.9 - s.t / 31})`; tx.fillRect(s.x, s.y, 2, 2); } if (sc.length) requestAnimationFrame(tl); else merge = false; };
  addEventListener("pointermove", (e) => { for (let i = 0; i < 2; i++) sc.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 1.6, vy: (Math.random() - .5) * 1.6 - .4, t: 0 }); if (!merge) { merge = true; requestAnimationFrame(tl); } });
}

// Bara de citit, cu fulgerul pe ea.
const pg = $("pg");
if (pg) addEventListener("scroll", () => { const h = document.documentElement; const p = Math.min(100, (h.scrollTop / Math.max(1, h.scrollHeight - innerHeight)) * 100); pg.style.width = p + "%"; pg.classList.toggle("on", p > 1); }, { passive: true });
})();
