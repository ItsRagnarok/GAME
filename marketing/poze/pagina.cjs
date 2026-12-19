// Face pagina cu toate pozele (marketing/poze/pagina/index.html)
const fs=require('fs'),path=require('path');
const out=path.join(__dirname,'out'),pg=path.join(__dirname,'pagina');
fs.mkdirSync(path.join(pg,'img'),{recursive:true});
for(const f of fs.readdirSync(out).filter(f=>f.endsWith('.png')))fs.copyFileSync(path.join(out,f),path.join(pg,'img',f));
const G=[
 ['01-gand-','Fulger, pe gânduri','6 postări simple + 6 story-uri, câte una pe fiecare temă','Postează-le pe rând, câte una. Merg și ca un carusel de 6.','Fulger are și el gânduri. Pe care l-ai simțit personal?'],
 ['02-ok','Răspunsul „ok”','Postare + story','','Ce dai, aia primești. Fulger îți scrie primul, îți ține minte tot, iar tu îi zici „ok”.'],
 ['03-breton','Breton','Postare + story','','Fulger ține minte și ce i-ai zis în martie. Mai ales ce i-ai zis în martie.'],
 ['04-frigider','Frigiderul','Postare + story','Poza din frigider e reală.','I-am trimis o poză cu frigiderul. A venit cu rețeta și cu reguli.'],
 ['05-suna','Te sună','Postare + story','','Fulger te poate suna când contează. Doar dacă vrei tu, între 9 și 21.'],
 ['06-notite','Ce i-am cerut săptămâna asta','Postare + story','','Ce i-ai cerut tu lui Fulger săptămâna asta? Zi sincer.'],
 ['07-ana','Ziua Anei','Carusel de 3 + 3 story-uri','Story-urile se pun unul după altul, în ordine.','Ai zis o dată, în treacăt. Fulger a ținut minte. Tu doar iei laudele.'],
 ['08-mesaje','4 mesaje pe care le amâni','Carusel de 6 + story','Bun de salvat. Pune-l la începutul săptămânii.','Salvează postarea. Data viitoare doar copiezi. Și zi-ne în comentarii ce mesaj tot amâni tu.'],
 ['09-comentarii','Fulger răspunde la comentarii','3 postări + 3 story-uri','Se pot face oricând din comentariile reale de sub postări.','Ați întrebat, Fulger a răspuns. Lăsați întrebarea voastră în comentarii.'],
 ['10-pret','Cât costă','Carusel de 3 + 3 story-uri','E bun de fixat sus pe profil.','Fulger costă 25 de lei pe lună. Prețul de lansare ține până pe 1 februarie 2027, apoi devine 35. Cine intră până atunci rămâne la 25. fulger.app'],
];
const all=fs.readdirSync(path.join(pg,'img')).sort();
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const sec=G.map(([p,t,fmt,nota,desc],i)=>{
 const po=all.filter(f=>f.startsWith(p)&&f.includes('postare')),st=all.filter(f=>f.startsWith(p)&&f.includes('story'));
 const row=(fs,cls)=>`<div class="row ${cls}">${fs.map(f=>`<a href="img/${f}" target="_blank"><img src="img/${f}" alt="${esc(t)}" loading="lazy"></a>`).join('')}</div>`;
 return `<section><h2><span>${i+1}</span>${t}</h2><p class="fmt">${fmt}${nota?' · '+nota:''}</p>
 <h3>Postare</h3>${row(po,'p')}<h3>Story</h3>${row(st,'s')}
 <div class="desc"><p id="d${i}">${esc(desc)}</p><button data-c="d${i}">Copiază descrierea</button></div></section>`}).join('');
fs.writeFileSync(path.join(pg,'index.html'),`<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Postări foto Fulger</title>
<meta name="claude:search" content="Galerie cu postările foto pentru Instagram ale aplicației Fulger: carusele și postări 4:5 și story-uri 9:16, cu descrierea de copiat la fiecare. Pagină întunecată, cu imaginile în rânduri care se derulează pe orizontală.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#0E0E0D;--ink:#F4F4F1;--mu:#A3A39C;--l:#C6FF4A}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Geist,system-ui,sans-serif;overflow-x:clip}
header{padding:40px 18px 10px;max-width:1240px;margin:auto}
h1{font-size:clamp(34px,7vw,52px);line-height:1.05;margin:0;letter-spacing:-.03em}
header p{color:var(--mu);max-width:62ch}
header b{color:var(--l)}
section{max-width:1240px;margin:auto;padding:26px 18px;border-top:1px solid #222}
h2{font-size:26px;margin:0;display:flex;gap:12px;align-items:center;letter-spacing:-.02em}
h2 span{width:36px;height:36px;border-radius:11px;background:var(--l);color:#0E0E0D;display:grid;place-items:center;font-size:17px;flex:none}
.fmt{color:var(--mu);margin:6px 0 0}
h3{font-size:14px;color:var(--mu);font-weight:600;margin:16px 0 8px}
.row{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px}
.row a{flex:none;scroll-snap-align:start}
.row img{display:block;border-radius:12px;background:#1a1a19;border:1px solid #2e2e2c}
.p img{width:min(62vw,300px);aspect-ratio:4/5}
.s img{width:min(46vw,210px);aspect-ratio:9/16}
.desc{margin-top:14px;padding:14px 16px;border-radius:14px;background:#171716;display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.desc p{margin:0;flex:1 1 280px}
button{font:600 15px Geist,system-ui,sans-serif;min-height:44px;padding:0 18px;border-radius:12px;border:0;background:var(--l);color:#0E0E0D;cursor:pointer}
button:focus-visible{outline:3px solid #fff;outline-offset:2px}
footer{max-width:1240px;margin:auto;padding:24px 18px 60px;color:var(--mu);font-size:14px}
</style></head><body>
<header><h1>Postări foto Fulger</h1><p>10 idei, fiecare în două mărimi: <b>postare</b> (4:5, merge și în carusel) și <b>story</b> (9:16). Apasă pe o imagine ca s-o deschizi mare, apoi ține degetul pe ea ca s-o salvezi.</p></header>
${sec}
<footer>Imaginile au 1080 × 1350 (postare) și 1080 × 1920 (story).</footer>
<script>{document.addEventListener('click',async e=>{const b=e.target.closest('button[data-c]');if(!b)return;try{await navigator.clipboard.writeText(document.getElementById(b.dataset.c).textContent);b.textContent='Copiat'}catch{b.textContent='Selectează textul și copiază-l'}setTimeout(()=>b.textContent='Copiază descrierea',1800)})}</script>
</body></html>`);
console.log(all.length);
