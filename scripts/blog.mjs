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

// Câte o fotografie pe articol (mare în articol, mică pe cardurile din listă).
const FOTO = {
  "asistent-ai-personal": "Telefon cu un apel primit, pe o masă de bucătărie seara, lângă o cană de ceai",
  "chatgpt-in-romana": "Mâini care scriu la un laptop, la lumina unei lămpi, cu luminile orașului în spate",
  "chat-gpt-gratis": "Monede, un bon și un telefon întors pe o masă de cafenea, lângă un espresso",
  "chat-inteligenta-artificiala": "Mâinile unei femei în vârstă care ține un telefon, deasupra unei fețe de masă brodate",
  "ai-gratis-sau-platit": "O clepsidră, un teanc de monede și un caiet, văzute de sus",
};
const foto = (slug, { mic = false, grabit = false } = {}) => `<img class="foto" src="/blog/img/${slug}${mic ? "-mic" : ""}.jpg" alt="${esc(FOTO[slug] || "")}" width="${mic ? 640 : 1400}" height="${mic ? 360 : 788}"${grabit ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

// Bucățile interactive, gata desenate (merg de citit și fără JavaScript).
// Prețul scris în pagini e cel de lansare (25 / 75 lei); din 1 ianuarie 2027, blog/viu.js pune singur 99,99 / 249,99 ([data-apoi]).
const PLAN = 25;
const calcRez = (h, v) => { const c = Math.round(h * v), r = c - PLAN; return r >= 0 ? `<b id="c-num">+${r} lei pe lună</b><span id="c-tx">Timpul scutit valorează ${c} lei, Fulger costă ${PLAN}. Ieși pe plus.${Math.floor(c / PLAN) >= 2 ? ` Primești de ${Math.floor(c / PLAN)} ori cât dai.` : ""}</span>` : `<b id="c-num">−${-r} lei pe lună</b><span id="c-tx">Timpul scutit valorează ${c} lei, mai puțin decât abonamentul. Deocamdată varianta gratuită îți ajunge.</span>`; };
const W = {
  ton: () => `<div class="w"><h3 class="wh">Aceeași întrebare, două răspunsuri</h3><p class="sub">Tu scrii: „Mă doare capul de atâta muncă azi.”</p><div class="tabs"><button type="button" id="t-a" aria-pressed="false">Un AI obișnuit</button><button type="button" id="t-b" aria-pressed="true">${boltIc(15)} Fulger</button></div><div class="msg me">Mă doare capul de atâta muncă azi.</div><div class="cine fu" id="t-cine">${boltIc(14)} Fulger îți răspunde așa</div><div class="msg fu" id="t-out" aria-live="polite">${esc(TON.b)}</div><p class="ex">Exemplu scris de noi, ca să se vadă diferența.</p></div>`,
  preturi: () => `<div class="w"><h3 class="wh">Pe lună, la data scrierii</h3><div class="bars">${[["ChatGPT Free", 0, "0 lei"], ["Fulger", 25, "25 lei", 99.99], ["Fulger Pro", 75, "75 lei", 249.99], ["ChatGPT Plus", 100, "20 $, cam 100 lei"]].map(([n, v, t, dupa]) => `<div class="bar${n.startsWith("Fulger") ? " f" : ""}"><span>${n}</span><span class="t"><i style="width:${Math.max(v / 3.6, 3)}%"${dupa ? ` data-lat="${Math.round(dupa / 3.6)}%"` : ""}></i><b${dupa ? ` data-apoi="${String(dupa).replace(".", ",")} lei"` : ""}>${t}</b></span></div>`).join("")}</div></div>`,
  demo: () => `<div class="w"><h3 class="wh">Încearcă: alege o întrebare</h3><div class="chips">${DEMO.map((d, i) => `<button type="button" data-d="${i}">${esc(d.q)}</button>`).join("")}</div><div id="d-out" aria-live="polite"></div><p class="ex">Răspunsuri de exemplu, scrise de noi.</p></div>`,
  calc: () => `<div class="w"><h3 class="wh">Calculatorul de o oră</h3><p class="sub">Mută și vezi dacă merită.</p><div class="tabs" role="group" aria-label="Alege abonamentul"><button type="button" data-pl="25" aria-pressed="true">Fulger · 25 lei</button><button type="button" data-pl="75" aria-pressed="false">Fulger Pro · 75 lei</button></div><div class="rng"><label for="c-h">Ore scutite pe lună <output id="o-h">3 ore</output></label><input type="range" id="c-h" min="0" max="20" step="0.5" value="3"><p class="ex">Un mail lung, o cerere, o factură lămurită, o seară de căutat pe net.</p></div><div class="rng"><label for="c-v">Cât valorează o oră din timpul tău <output id="o-v">40 lei</output></label><input type="range" id="c-v" min="10" max="200" step="5" value="40"></div><div class="cmp" aria-hidden="true"><div><span>Timpul scutit</span><i><b id="c-b1" style="width:100%"></b></i><em id="c-t1">120 lei</em></div><div><span id="c-pn">Fulger</span><i><b id="c-b2" class="p" style="width:20.8%"></b></i><em id="c-t2">25 lei</em></div></div><div class="res" id="c-r" aria-live="polite">${calcRez(3, 40)}</div></div>`,
  zi: () => `<div class="w"><div class="zi"><div class="st">${ZI.map((z, i) => `<button type="button" data-z="${i}" aria-pressed="${i === 0}"><small>${z.ora}</small>${z.cand}</button>`).join("")}</div><div class="ph" id="z-ph" aria-live="polite"><div class="nt"><span><b>${ZI[0].t} · ${ZI[0].ora}</b><span>${esc(ZI[0].m)}</span></span></div></div></div></div>`,
};

// Fișierele de stil și partea vie, cu numele schimbat la fiecare modificare (ca să nu rămână vechi în cache).
const v = (s) => createHash("sha1").update(s).digest("hex").slice(0, 8);
const css = readFileSync("blog/stil.css", "utf8");
const text = (h) => h.replace(/<\/h[2-4]>/g, ". ").replace(/<div data-w="\w+"><\/div>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const CAUTA = [...ARTICOLE].sort((a, b) => b.data.localeCompare(a.data)).map((a) => ({ s: a.slug, t: a.titlu, c: a.cuvant, d: a.descriere, p: a.pescurt, x: text(a.corp), z: zi(a.data), m: a.minute }));
const js = readFileSync("blog/viu.js", "utf8").replace("/*DATE*/", `const TON = ${JSON.stringify(TON)};\nconst DEMO = ${JSON.stringify(DEMO)};\nconst ZI = ${JSON.stringify(ZI)};\nconst CAUTA = ${JSON.stringify(CAUTA)};`);
for (const f of readdirSync(OUT)) if (/^(stil|viu)\.[0-9a-f]{8}\.(css|js)$/.test(f)) unlinkSync(`${OUT}/${f}`);
const CSS = `/blog/stil.${v(css)}.css`, JS = `/blog/viu.${v(js)}.js`;
writeFileSync(`public${CSS}`, css);
writeFileSync(`public${JS}`, js);

const ORG = { "@type": "Organization", "@id": `${SITE}/#org`, name: "Fulger", url: `${SITE}/`, logo: `${SITE}/fulger-512.png` };
const antet = `<header class="hd"><a class="logo" href="/"><span class="bolt">${boltIc()}</span>Fulger</a><nav aria-label="Meniu"><a class="en" href="/en" lang="en">EN</a><a class="hs" href="/#ce-face">Ce face</a><a class="hs" href="/#urmeaza">Ce urmează</a><a href="/blog" aria-current="page">Blog</a><button class="cb" type="button" data-cauta aria-haspopup="dialog" aria-label="Caută în blog"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Caută</span></button><a class="in" href="/login">Intră</a></nav></header>`;
const subsol = `<footer class="ft"><div class="wrap"><span>Fulger</span><a href="/blog">Blog</a><a href="/termeni">Termeni</a><a href="/confidentialitate">Confidențialitate</a><span style="margin-left:auto">Făcut în România</span></div></footer>`;
const pagina = ({ titlu, descriere, url, tip, ld, corp, img = `${SITE}/fulger-banner.png`, imgW = 1200, imgH = 630 }) => `<!DOCTYPE html>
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
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="${imgW}">
<meta property="og:image:height" content="${imgH}">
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
      <svg class="big" viewBox="0 0 300 300" aria-hidden="true"><defs><filter id="ub" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter><linearGradient id="bf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E4FF9A"/><stop offset=".45" stop-color="#C6FF4A"/><stop offset="1" stop-color="#9BD62A"/></linearGradient></defs><path d="M168 24 92 158h54l-16 118 86-150h-58z" fill="#000" opacity=".55" filter="url(#ub)" transform="translate(16 20)"/><path d="M168 24 92 158h54l-16 118 86-150h-58z" fill="#5E8A16" transform="translate(5 6)"/><g class="strike"><path d="M168 24 92 158h54l-16 118 86-150h-58z" fill="url(#bf)"/><path d="M168 24 92 158h54l-16 118" fill="none" stroke="#F3FFD6" stroke-width="2.5" stroke-linejoin="round" opacity=".75"/></g></svg>
    </div>
  </div>
  <a class="lead" href="/blog/${prim.slug}"><div class="art">${foto(prim.slug)}</div><div class="tx"><span class="tag">${esc(prim.cuvant)}</span><h2>${esc(prim.titlu)}</h2><p>${esc(prim.descriere)}</p><span class="meta"><time datetime="${iso(prim.data)}">${zi(prim.data)}</time> · ${prim.minute} min de citit</span><span class="go">Citește ${boltIc(16)}</span></div></a>
  <div class="grid">${rest.map((a) => `<a class="card" href="/blog/${a.slug}"><div class="thumb">${foto(a.slug, { mic: true })}</div><span class="tag">${esc(a.cuvant)}</span><h3>${esc(a.titlu)}</h3><p>${esc(a.descriere)}</p><span class="meta"><time datetime="${iso(a.data)}">${zi(a.data)}</time> · ${a.minute} min de citit</span></a>`).join("")}</div>
</main>
${subsol}`,
}));

// Câte o pagină pe articol.
for (const a of ARTICOLE) {
  const corp = a.corp.replace(/<div data-w="(\w+)"><\/div>/g, (_, k) => (W[k] ? W[k]() : "")).replace(/<table>/g, '<div class="tb"><table>').replace(/<\/table>/g, "</table></div>");
  const marca = /ChatGPT/.test(a.corp + a.titlu) ? `<p class="mark">ChatGPT este marcă înregistrată a OpenAI. Fulger nu este afiliat cu OpenAI.</p>` : "";
  writeFileSync(`${OUT}/${a.slug}.html`, pagina({
    titlu: a.titlu, descriere: a.descriere, url: urlArt(a), tip: "article", img: `${SITE}/blog/img/${a.slug}.jpg`, imgW: 1400, imgH: 788,
    ld: [ORG, { "@type": "BlogPosting", "@id": `${urlArt(a)}#articol`, headline: a.titlu, description: a.descriere, url: urlArt(a), mainEntityOfPage: urlArt(a), inLanguage: "ro", datePublished: iso(a.data), dateModified: iso(a.data), keywords: a.cuvant, image: { "@type": "ImageObject", url: `${SITE}/blog/img/${a.slug}.jpg`, width: 1400, height: 788 }, author: { "@type": "Organization", name: "Echipa Fulger", url: `${SITE}/` }, publisher: { "@id": `${SITE}/#org` }, isPartOf: { "@id": `${SITE}/blog#blog` } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Fulger", item: `${SITE}/` }, { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` }, { "@type": "ListItem", position: 3, name: a.titlu, item: urlArt(a) }] }],
    corp: `${antet}
<div class="prog" aria-hidden="true"><i id="pg"></i></div>
<main><article class="ar">
<a class="back" href="/blog"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>Toate articolele</a>
<div class="ahero">${foto(a.slug, { grabit: true })}</div>
<h1>${esc(a.titlu)}</h1>
<p class="ds">${esc(a.descriere)}</p>
<span class="meta">Echipa Fulger · <time datetime="${iso(a.data)}">${zi(a.data)}</time> · ${a.minute} min de citit</span>
<div class="ps"><b>Dacă n-ai timp</b><p>${esc(a.pescurt)}</p></div>
<div class="body">${corp}</div>
${marca}
<div class="cta"><h2>Încearcă Fulger</h2><p>Vorbește ca tine, te sună și îți scrie primul. <span data-apoi="99,99 lei pe lună">25 de lei pe lună dacă intri până pe 31 decembrie, și păstrezi prețul</span>. Te oprești oricând.</p><a href="/login?cont=nou">Pornește ${boltIc(16)}</a></div>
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
