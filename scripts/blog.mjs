// Face paginile blogului din blog/articole.mjs: public/blog/index.html, câte o pagină
// pe articol, stilul și partea vie, plus adresele din public/sitemap.xml.
// Rulează: node scripts/blog.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import { ARTICOLE } from "../blog/articole.mjs";

const SITE = "https://www.fulger.app";
const OUT = "public/blog";
mkdirSync(OUT, { recursive: true });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const zi = (d) => { const [y, m, z] = d.slice(0, 10).split("-").map(Number); return `${z} ${LUNI[m - 1]} ${y}`; };
// Ora României (iarna +02:00, vara +03:00).
const iso = (d) => { const m = +d.slice(5, 7); return `${d}:00${m >= 4 && m <= 10 ? "+03:00" : "+02:00"}`; };
const BOLT = "M13 2 4 14h7l-1 8 9-12h-7z";
const boltIc = (s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="${BOLT}"/></svg>`;

// Datele bucăților interactive (aceleași și în pagină, și în partea vie).
const TON = {
  a: "Îmi pare rău să aud asta! Iată câteva sugestii care te-ar putea ajuta: 1. Ia o pauză. 2. Hidratează-te corespunzător. 3. Practică tehnici de respirație. Dacă durerea persistă, consultă un specialist.",
  b: "Lasă laptopul 10 minute, bea un pahar de apă și ieși puțin la aer. Ce te-a stors așa azi?",
};
const DEMO = [
  { q: "Ce gătesc din 3 ouă și o ceapă?", a: "Omletă cu ceapă călită, simplu. Călești ceapa până se rumenește puțin, torni ouăle bătute cu sare și piper, capac 3 minute. Dacă ai și o roșie, pune-o cubulețe. Ai pâine?" },
  { q: "Scrie-i proprietarului că întârzii cu chiria", a: "Bună ziua, vă scriu ca să vă anunț din timp că luna asta chiria va intra pe 12, nu pe 5. Îmi cer scuze pentru întârziere și vă mulțumesc pentru înțelegere. O zi bună!" },
  { q: "Ce înseamnă „sold” pe factură?", a: "Soldul e cât mai ai de plătit în total. Dacă ai restanțe de luna trecută, ele intră aici, peste factura nouă. Dacă e negativ, ai plătit în plus și ți se scade data viitoare." },
];
const ZI = [
  { ora: "08:30", cand: "Dimineața", t: "Memento", m: "Azi ai de plătit întreținerea, iar la 10 ai programare la dentist." },
  { ora: "13:10", cand: "La prânz", t: "Mailuri", m: "Trei mailuri noi. Unul contează: curierul cere confirmarea adresei până diseară." },
  { ora: "18:05", cand: "Pe drum", t: "Apel vocal", m: "Îl suni din mașină și vorbiți ca la telefon. 4 min 12 s." },
  { ora: "21:30", cand: "Seara", t: "Îți scrie el", m: "Ai aflat ceva la interviu? Ziceai că te sună azi." },
];

// Ilustrații animate, câte una pe articol (desen, nu fotografie).
const fundal = (id) => `<defs><radialGradient id="${id}" cx="70%" cy="20%" r="70%"><stop offset="0" stop-color="#C6FF4A" stop-opacity=".22"/><stop offset="1" stop-color="#C6FF4A" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#${id})"/>`;
const mic = (x, y, s = 1) => `<path d="M${13 * s + x} ${2 * s + y}l${-9 * s} ${12 * s}h${7 * s}l${-1 * s} ${8 * s} ${9 * s}-${12 * s}h${-7 * s}z" fill="#C6FF4A" class="strike"/>`;
const ILU = {
  "chatgpt-in-romana": () => `
    <rect x="40" y="42" width="230" height="64" rx="22" fill="#262624"/><rect x="60" y="62" width="150" height="9" rx="4.5" fill="#55554F"/><rect x="60" y="80" width="110" height="9" rx="4.5" fill="#44443F"/>
    <rect x="150" y="124" width="210" height="52" rx="22" fill="#C6FF4A"/><text x="172" y="157" font-size="19" font-weight="600" fill="#0E0E0D">Salut, ce faci?</text>
    <rect x="40" y="190" width="86" height="34" rx="17" fill="#262624"/><circle class="d1" cx="66" cy="207" r="5" fill="#A3A39C"/><circle class="d2" cx="83" cy="207" r="5" fill="#A3A39C"/><circle class="d3" cx="100" cy="207" r="5" fill="#A3A39C"/>
    ${mic(318, 44, 2.6)}`,
  "chat-gpt-gratis": () => `
    <g transform="rotate(-8 130 100)"><path d="M60 60h120l34 40-34 40H60z" fill="#1A1A19" stroke="#C6FF4A" stroke-width="2.5"/><circle cx="188" cy="100" r="7" fill="#0E0E0D" stroke="#C6FF4A" stroke-width="2"/><text x="78" y="112" font-size="40" font-weight="700" fill="#F4F4F1">0 lei</text></g>
    <text x="40" y="186" font-size="14" fill="#A3A39C">Poze azi</text><rect x="40" y="196" width="320" height="16" rx="8" fill="#262624"/><rect class="fill" x="40" y="196" width="320" height="16" rx="8" fill="#C6FF4A"/><rect x="352" y="190" width="3" height="28" fill="#FF6B6B"/><text x="300" y="186" font-size="14" fill="#FF8B8B">limită</text>
    ${mic(300, 52, 2.4)}`,
  "chat-inteligenta-artificiala": () => `
    <rect x="110" y="18" width="180" height="210" rx="28" fill="#0B0B0A" stroke="#33332F" stroke-width="2"/>
    <g class="ln1"><rect x="128" y="44" width="110" height="26" rx="13" fill="#C6FF4A"/></g>
    <g class="ln2"><rect x="128" y="80" width="144" height="12" rx="6" fill="#3A3A37"/><rect x="128" y="98" width="120" height="12" rx="6" fill="#3A3A37"/></g>
    <g class="ln3"><rect x="128" y="116" width="134" height="12" rx="6" fill="#3A3A37"/><rect x="128" y="134" width="90" height="12" rx="6" fill="#3A3A37"/></g>
    <g class="ln4"><rect x="128" y="160" width="100" height="26" rx="13" fill="#C6FF4A"/><rect class="crs" x="236" y="164" width="3" height="18" fill="#C6FF4A"/></g>
    ${mic(36, 60, 2.6)}${mic(320, 140, 1.8)}`,
  "ai-gratis-sau-platit": () => `
    <rect x="196" y="100" width="8" height="110" rx="4" fill="#44443F"/><rect x="150" y="206" width="100" height="14" rx="7" fill="#33332F"/>
    <g class="beam"><rect x="80" y="96" width="240" height="8" rx="4" fill="#A3A39C"/><circle cx="200" cy="100" r="9" fill="#C6FF4A"/>
      <path d="M84 104l-26 52h52z" fill="none" stroke="#55554F" stroke-width="2"/><ellipse cx="84" cy="158" rx="34" ry="8" fill="#262624"/><text x="58" y="148" font-size="17" font-weight="700" fill="#C6FF4A">25 lei</text>
      <path d="M316 104l-26 52h52z" fill="none" stroke="#55554F" stroke-width="2"/><ellipse cx="316" cy="158" rx="34" ry="8" fill="#262624"/><circle cx="316" cy="134" r="16" fill="none" stroke="#F4F4F1" stroke-width="3"/><path d="M316 125v10l7 4" stroke="#F4F4F1" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    ${mic(34, 24, 2)}`,
  "asistent-ai-personal": () => `
    <circle class="wave" cx="200" cy="120" r="60" fill="none" stroke="#C6FF4A" stroke-width="2"/><circle class="wave b" cx="200" cy="120" r="60" fill="none" stroke="#C6FF4A" stroke-width="2"/><circle class="wave c" cx="200" cy="120" r="60" fill="none" stroke="#C6FF4A" stroke-width="2"/>
    <rect x="168" y="62" width="64" height="116" rx="14" fill="#1A1A19" stroke="#55554F" stroke-width="2"/><g transform="translate(186 104)"><path d="${BOLT}" fill="#C6FF4A" transform="scale(1.2)"/></g>
    <g class="bell"><rect x="40" y="40" width="96" height="40" rx="14" fill="#262624"/><text x="56" y="66" font-size="16" font-weight="600" fill="#F4F4F1">09:00</text><circle cx="120" cy="60" r="5" fill="#C6FF4A"/></g>
    <rect x="270" y="160" width="100" height="40" rx="14" fill="#262624"/><text x="286" y="186" font-size="15" font-weight="600" fill="#C6FF4A">Te sună</text>`,
};
let nIlu = 0;
const ilu = (slug) => { const id = `gl${++nIlu}`; return `<svg class="ilu" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${fundal(id)}${ILU[slug] ? ILU[slug]() : ""}</svg>`; };

// Bucățile interactive, gata desenate (merg de citit și fără JavaScript).
const calcRez = (h, v) => { const c = Math.round(h * v), r = c - 25; return r >= 0 ? `<b>+${r} lei pe lună</b>Timpul scutit valorează ${c} lei. Fulger costă 25. Ieși pe plus.` : `<b>Varianta gratuită îți ajunge</b>Timpul scutit valorează ${c} lei, mai puțin decât un abonament. Deocamdată nu plăti.`; };
const W = {
  ton: () => `<div class="w"><h3 class="wh">Aceeași întrebare, două tonuri</h3><p class="sub">Tu scrii: „Mă doare capul de atâta muncă azi.”</p><div class="tabs"><button type="button" id="t-a" aria-pressed="true">Sună a traducere</button><button type="button" id="t-b" aria-pressed="false">Sună a om</button></div><div class="msg me">Mă doare capul de atâta muncă azi.</div><div class="msg" id="t-out" aria-live="polite">${esc(TON.a)}</div><p class="ex">Exemplu scris de noi, ca să se vadă diferența.</p></div>`,
  preturi: () => `<div class="w"><h3 class="wh">Pe lună, la data scrierii</h3><div class="bars">${[["ChatGPT Free", 0, "0 lei"], ["Fulger", 25, "25 lei la lansare"], ["Fulger Pro", 75, "75 lei la lansare"], ["ChatGPT Plus", 100, "20 $, cam 100 lei"]].map(([n, v, t]) => `<div class="bar${n.startsWith("Fulger") ? " f" : ""}"><span>${n}</span><span class="t"><i style="width:${Math.max(v * 0.62, 3)}%"></i><b>${t}</b></span></div>`).join("")}</div></div>`,
  demo: () => `<div class="w"><h3 class="wh">Încearcă: alege o întrebare</h3><div class="chips">${DEMO.map((d, i) => `<button type="button" data-d="${i}">${esc(d.q)}</button>`).join("")}</div><div id="d-out" aria-live="polite"></div><p class="ex">Răspunsuri de exemplu, scrise de noi.</p></div>`,
  calc: () => `<div class="w"><h3 class="wh">Calculatorul de o oră</h3><p class="sub">Mută și vezi.</p><div class="rng"><label for="c-h">Ore scutite pe lună <output id="o-h">2</output></label><input type="range" id="c-h" min="0" max="10" step="0.5" value="2"></div><div class="rng"><label for="c-v">Cât valorează o oră din timpul tău <output id="o-v">40 lei</output></label><input type="range" id="c-v" min="10" max="200" step="5" value="40"></div><div class="res" id="c-r" aria-live="polite">${calcRez(2, 40)}</div></div>`,
  zi: () => `<div class="w"><div class="zi"><div class="st">${ZI.map((z, i) => `<button type="button" data-z="${i}" aria-pressed="${i === 0}"><small>${z.ora}</small>${z.cand}</button>`).join("")}</div><div class="ph" id="z-ph" aria-live="polite"><div class="nt"><span><b>${ZI[0].t} · ${ZI[0].ora}</b><span>${esc(ZI[0].m)}</span></span></div></div></div></div>`,
};

// Fișierele de stil și partea vie, cu numele schimbat la fiecare modificare (ca să nu rămână vechi în cache).
const v = (s) => createHash("sha1").update(s).digest("hex").slice(0, 8);
const css = readFileSync("blog/stil.css", "utf8");
const js = readFileSync("blog/viu.js", "utf8").replace("/*DATE*/", `const TON = ${JSON.stringify(TON)};\nconst DEMO = ${JSON.stringify(DEMO)};\nconst ZI = ${JSON.stringify(ZI)};`);
for (const f of readdirSync(OUT)) if (/^(stil|viu)\.[0-9a-f]{8}\.(css|js)$/.test(f)) unlinkSync(`${OUT}/${f}`);
const CSS = `/blog/stil.${v(css)}.css`, JS = `/blog/viu.${v(js)}.js`;
writeFileSync(`public${CSS}`, css);
writeFileSync(`public${JS}`, js);

const ORG = { "@type": "Organization", "@id": `${SITE}/#org`, name: "Fulger", url: `${SITE}/`, logo: `${SITE}/fulger-512.png` };
const antet = `<header class="hd"><a class="logo" href="/"><span class="bolt">${boltIc()}</span>Fulger</a><nav aria-label="Meniu"><a class="en" href="/en" lang="en">EN</a><a class="hs" href="/#ce-face">Ce face</a><a class="hs" href="/#urmeaza">Ce urmează</a><a href="/blog" aria-current="page">Blog</a><a class="in" href="/login">Intră</a></nav></header>`;
const subsol = `<footer class="ft"><div class="wrap"><span>Fulger</span><a href="/blog">Blog</a><a href="/termeni">Termeni</a><a href="/confidentialitate">Confidențialitate</a><span style="margin-left:auto">Făcut în România</span></div></footer>`;
const pagina = ({ titlu, descriere, url, tip, ld, corp }) => `<!DOCTYPE html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titlu)}</title>
<meta name="description" content="${esc(descriere)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/fulger.svg">
<link rel="apple-touch-icon" href="/fulger-192.png">
<meta name="theme-color" content="#0E0E0D">
<meta property="og:type" content="${tip}">
<meta property="og:site_name" content="Fulger">
<meta property="og:locale" content="ro_RO">
<meta property="og:title" content="${esc(titlu)}">
<meta property="og:description" content="${esc(descriere)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/fulger-banner.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Blog Fulger" href="${SITE}/blog/rss.xml">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": ld }).replace(/</g, "\\u003c")}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${CSS}">
</head>
<body>
${corp}
<script src="${JS}" defer></script>
</body>
</html>
`;

const lista = [...ARTICOLE].sort((a, b) => b.data.localeCompare(a.data));
const urlArt = (a) => `${SITE}/blog/${a.slug}`;
const zb = `<svg class="zb" width="100%" height="100%" aria-hidden="true"><polyline class="zline" style="--l:600" points="0,0 40,6 70,-2 110,5 150,0 190,6 230,-1 270,5 310,0 360,6 420,0" fill="none" stroke="#C6FF4A" stroke-width="2"/></svg>`;
const [prim, ...rest] = lista;

// Lista articolelor.
const BLOG_TITLU = "Blog Fulger: inteligența artificială pe înțeles, în română";
const BLOG_DESC = "Articole pe înțeles despre AI: cum folosești ChatGPT în română, ce primești gratis, cât costă un asistent AI și când merită să plătești.";
writeFileSync(`${OUT}/index.html`, pagina({
  titlu: BLOG_TITLU, descriere: BLOG_DESC, url: `${SITE}/blog`, tip: "website",
  ld: [ORG, { "@type": "Blog", "@id": `${SITE}/blog#blog`, name: "Blog Fulger", url: `${SITE}/blog`, inLanguage: "ro", description: BLOG_DESC, publisher: { "@id": `${SITE}/#org` }, blogPost: lista.map((a) => ({ "@type": "BlogPosting", headline: a.titlu, url: urlArt(a), datePublished: iso(a.data) })) },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Fulger", item: `${SITE}/` }, { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` }] }],
  corp: `${antet}
<main class="wrap">
  <div class="hero" id="hero" role="button" tabindex="0" aria-label="Lovește fulgerul">
    <div class="flash"></div>
    <div class="in">
      <div>
        <h1>Blog</h1>
        <p>Pe înțeles, despre inteligența artificială: cum o folosești, cât costă și ce merită.</p>
        <p class="hint">Apasă pe fulger.</p>
      </div>
      <svg class="big" viewBox="0 0 300 300" aria-hidden="true"><defs><radialGradient id="hg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#C6FF4A" stop-opacity=".45"/><stop offset="1" stop-color="#C6FF4A" stop-opacity="0"/></radialGradient></defs><circle cx="150" cy="150" r="140" fill="url(#hg)"/><g class="strike"><path d="M168 24 92 158h54l-16 118 86-150h-58z" fill="#C6FF4A"/><path d="M168 24 92 158h54l-16 118" fill="none" stroke="#EEFFC9" stroke-width="2.5" opacity=".7"/></g></svg>
    </div>
  </div>
  <a class="lead" href="/blog/${prim.slug}">${zb}<div class="art">${ilu(prim.slug)}</div><div class="tx"><span class="tag">${esc(prim.cuvant)}</span><h2>${esc(prim.titlu)}</h2><p>${esc(prim.descriere)}</p><span class="meta"><time datetime="${iso(prim.data)}">${zi(prim.data)}</time> · ${prim.minute} min de citit</span><span class="go">Citește ${boltIc(16)}</span></div></a>
  <div class="grid">${rest.map((a) => `<a class="card" href="/blog/${a.slug}">${zb}<div class="thumb">${ilu(a.slug)}</div><span class="tag">${esc(a.cuvant)}</span><h3>${esc(a.titlu)}</h3><p>${esc(a.descriere)}</p><span class="meta"><time datetime="${iso(a.data)}">${zi(a.data)}</time> · ${a.minute} min de citit</span></a>`).join("")}</div>
</main>
${subsol}`,
}));

// Câte o pagină pe articol.
for (const a of ARTICOLE) {
  const corp = a.corp.replace(/<div data-w="(\w+)"><\/div>/g, (_, k) => (W[k] ? W[k]() : "")).replace(/<table>/g, '<div class="tb"><table>').replace(/<\/table>/g, "</table></div>");
  const marca = /ChatGPT/.test(a.corp + a.titlu) ? `<p class="mark">ChatGPT este marcă înregistrată a OpenAI. Fulger nu este afiliat cu OpenAI.</p>` : "";
  writeFileSync(`${OUT}/${a.slug}.html`, pagina({
    titlu: a.titlu, descriere: a.descriere, url: urlArt(a), tip: "article",
    ld: [ORG, { "@type": "BlogPosting", "@id": `${urlArt(a)}#articol`, headline: a.titlu, description: a.descriere, url: urlArt(a), mainEntityOfPage: urlArt(a), inLanguage: "ro", datePublished: iso(a.data), dateModified: iso(a.data), keywords: a.cuvant, image: `${SITE}/fulger-banner.png`, author: { "@type": "Organization", name: "Echipa Fulger", url: `${SITE}/` }, publisher: { "@id": `${SITE}/#org` }, isPartOf: { "@id": `${SITE}/blog#blog` } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Fulger", item: `${SITE}/` }, { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` }, { "@type": "ListItem", position: 3, name: a.titlu, item: urlArt(a) }] }],
    corp: `${antet}
<div class="prog" aria-hidden="true"><i id="pg"></i></div>
<main><article class="ar">
<a class="back" href="/blog"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>Toate articolele</a>
<div class="ahero">${ilu(a.slug)}</div>
<h1>${esc(a.titlu)}</h1>
<p class="ds">${esc(a.descriere)}</p>
<span class="meta">Echipa Fulger · <time datetime="${iso(a.data)}">${zi(a.data)}</time> · ${a.minute} min de citit</span>
<div class="ps"><b>Dacă n-ai timp</b><p>${esc(a.pescurt)}</p></div>
<div class="body">${corp}</div>
${marca}
<div class="cta"><h2>Încearcă Fulger</h2><p>Vorbește ca tine, te sună și îți scrie primul. 25 de lei pe lună la lansare, te oprești oricând.</p><a href="/login?cont=nou">Pornește ${boltIc(16)}</a></div>
<nav class="more" aria-label="Mai citește"><h2>Mai citește</h2>${lista.filter((x) => x !== a).slice(0, 3).map((x) => `<a href="/blog/${x.slug}">${esc(x.titlu)}</a>`).join("")}</nav>
</article></main>
${subsol}`,
  }));
}

// RSS, pentru cititoare și pentru motoarele de căutare.
const rfc = (d) => new Date(iso(d)).toUTCString();
writeFileSync(`${OUT}/rss.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Blog Fulger</title><link>${SITE}/blog</link><description>${esc(BLOG_DESC)}</description><language>ro</language><lastBuildDate>${rfc(prim.data)}</lastBuildDate>
${lista.map((a) => `<item><title>${esc(a.titlu)}</title><link>${urlArt(a)}</link><guid>${urlArt(a)}</guid><pubDate>${rfc(a.data)}</pubDate><description>${esc(a.descriere)}</description></item>`).join("\n")}
</channel></rss>
`);

// Lista adreselor pentru rutare (proxy) și sitemap.
writeFileSync("src/lib/blog-adrese.ts", `// Făcut de scripts/blog.mjs; nu-l schimba de mână.\nexport const BLOG_SLUGS: readonly string[] = ${JSON.stringify(ARTICOLE.map((a) => a.slug))};\n`);
let sm = readFileSync("public/sitemap.xml", "utf8").replace(/\s*<url><loc>https:\/\/www\.fulger\.app\/blog[^\n]*<\/url>/g, "");
const blogUrls = [`  <url><loc>${SITE}/blog</loc><lastmod>${prim.data.slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`, ...lista.map((a) => `  <url><loc>${urlArt(a)}</loc><lastmod>${a.data.slice(0, 10)}</lastmod><priority>0.7</priority></url>`)];
sm = sm.replace("</urlset>", `${blogUrls.join("\n")}\n</urlset>`);
writeFileSync("public/sitemap.xml", sm);
console.log("blog:", ARTICOLE.length, "articole,", CSS, JS);
