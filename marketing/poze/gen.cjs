// Postări foto Fulger: postare 4:5 (1080x1350) și story 9:16 (1080x1920).
// Rulare: node marketing/poze/gen.cjs [nume,nume]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const D = __dirname, OUT = path.join(D, 'out');
fs.mkdirSync(OUT, { recursive: true });
const FONT = path.join(D, '..', 'video');
const FRIGIDER = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(FONT, 'frigider.jpg')).toString('base64');

const TEME = { verde: '#C6FF4A', albastru: '#00D2FF', mov: '#A35CF0', alb: '#F4F4F1', portocaliu: '#FF6B00', roz: '#FF2E93' };
const BOLT = 'M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z';
const BG = '#0E0E0D', FG = '#F4F4F1', MU = '#A3A39C', DIM = '#8A8A83', INK = '#0E0E0D', GR = '#1E1E1D';
const W = 540, POST = 675, STORY = 960;

const bolt = (s, c) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" style="display:block;flex:none"><path fill="${c}" d="${BOLT}"/></svg>`;
const mark = (s, c, bg = '#1c1c1a') => `<span style="width:${s}px;height:${s}px;border-radius:${s * .28}px;background:${bg};display:grid;place-items:center;flex:none">${bolt(s * .6, c)}</span>`;

// ---------- bucăți de ecran ----------
const bara = (ora) => `<div style="height:44px;display:flex;align-items:center;padding:0 28px;font-size:16px;font-weight:600;color:${FG}">
 <span style="font-variant-numeric:tabular-nums">${ora}</span>
 <span style="margin-left:auto;display:flex;gap:7px;align-items:center">
 <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="${FG}"/><rect x="5" y="5" width="3" height="7" rx="1" fill="${FG}"/><rect x="10" y="2.5" width="3" height="9.5" rx="1" fill="${FG}"/><rect x="15" y="0" width="3" height="12" rx="1" fill="${FG}" opacity=".35"/></svg>
 <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 1 4.6a10 10 0 0 1 14 0z" fill="${FG}"/></svg>
 <svg width="27" height="12" viewBox="0 0 27 12"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="${FG}" opacity=".45"/><rect x="2" y="2" width="${pct(ora)}" height="8" rx="2" fill="${FG}"/><rect x="23.5" y="4" width="2" height="4" rx="1" fill="${FG}" opacity=".45"/></svg></span></div>`;
// bateria nu e mereu plină, ca pe un telefon adevărat
function pct(ora) { const n = [...ora].reduce((a, c) => a + c.charCodeAt(0), 0); return 6 + (n % 12); }

const cap = (c, sub = 'activ acum') => `<div style="display:flex;align-items:center;gap:12px;padding:6px 18px 13px;border-bottom:1px solid #1f1f1d">
 <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${MU}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
 ${mark(38, c)}<div><div style="font-size:17px;font-weight:600;color:${FG}">Fulger</div><div style="font-size:12.5px;color:${DIM}">${sub}</div></div>
 <svg style="margin-left:auto" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${MU}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg></div>`;
const jos = () => `<div style="position:absolute;left:0;right:0;bottom:0;padding:10px 14px 22px;display:flex;align-items:center;gap:10px;background:${BG}">
 <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${MU}" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
 <div style="flex:1;height:40px;border-radius:20px;background:#1a1a19;display:flex;align-items:center;padding:0 16px;font-size:15px;color:#5f5f5a">Mesaj</div>
 <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${MU}" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div>`;

const zi = (t) => `<div style="align-self:center;font-size:12.5px;color:${DIM};padding:4px 0">${t}</div>`;
const eu = (s, c, o = {}) => `<div ${o.id ? `id="${o.id}"` : ''} style="align-self:flex-end;max-width:80%;padding:11px 15px;border-radius:21px 21px 6px 21px;background:${c};color:${INK};font-size:${o.fs || 16.5}px;line-height:1.36;font-weight:500">${s}</div>`;
const el = (s, o = {}) => `<div ${o.id ? `id="${o.id}"` : ''} style="align-self:flex-start;max-width:84%;padding:11px 15px;border-radius:21px 21px 21px 6px;background:${GR};color:${FG};font-size:${o.fs || 16.5}px;line-height:1.4">${s}</div>`;
const deget = (c) => `<div style="align-self:flex-start;padding:4px 2px">${thumb(44)}</div>`;
// degetul mare, desenat (în chat Fulger trimite uneori doar asta)
const thumb = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><path d="M14 21h-6a2 2 0 0 0-2 2v17a2 2 0 0 0 2 2h6z" fill="#F2C9A0" stroke="#B9824F" stroke-width="2" stroke-linejoin="round"/><path d="M14 21 22 6c3 0 5 2 5 5l-1.5 8H38a4 4 0 0 1 4 4.6l-2.2 13A4.5 4.5 0 0 1 35.4 41H14z" fill="#F7D6B2" stroke="#B9824F" stroke-width="2" stroke-linejoin="round"/></svg>`;
const poza = (src, c, h = 250) => `<div style="align-self:flex-end;width:78%;height:${h}px;border-radius:20px;overflow:hidden;border:3px solid ${c}"><img src="${src}" style="width:100%;height:100%;object-fit:cover;object-position:50% 40%;display:block"></div>`;

const ecran = (c, ora, msgs, o = {}) => `<div style="position:absolute;left:0;top:0;width:${W / (o.z || 1)}px;height:${(o.h || STORY) / (o.z || 1)}px;zoom:${o.z || 1};background:${BG}">${bara(ora)}${cap(c, o.sub)}
 <div style="display:flex;flex-direction:column;gap:9px;padding:${o.pad || 16}px 14px">${msgs}</div>${o.farabara ? '' : jos()}</div>`;

// text pus peste, ca în editorul Instagram: cutii albe, rânduri centrate
const scris = (linii, y, o = {}) => `<div style="position:absolute;left:0;right:0;top:${y}px;display:flex;flex-direction:column;align-items:center;gap:0;z-index:20;transform:rotate(${o.rot || 0}deg)">
 ${linii.map(l => `<span style="background:${o.bg || '#fff'};color:${o.fg || '#000'};font-size:${o.fs || 25}px;font-weight:700;letter-spacing:-.01em;line-height:1.18;padding:5px 11px;border-radius:9px;margin-top:-3px;text-align:center">${l}</span>`).join('')}</div>`;

// cerc roșu, desenat de mână peste un element (se pune după randare, cu JS)
const cerc = (id, o = {}) => `<script>window.__cercuri=(window.__cercuri||[]);window.__cercuri.push(${JSON.stringify({ id, ...o })})</script>`;
const cercJS = `(()=>{for(const c of (window.__cercuri||[])){const e=document.getElementById(c.id);if(!e)continue;const r=e.getBoundingClientRect();const p=c.pad||14;
 const FW=document.getElementById('cadru').offsetWidth,py=Math.max(p,24-r.height/2+p*.4),x=Math.max(12,r.left-p-4),y=r.top-py,w=Math.min(r.right+p+4,FW-12)-x,h=r.height+2*py,cx=x+w/2,cy=y+h/2,rx=w/2,ry=h/2;let d='';const N=90;
 for(let i=0;i<=N;i++){const a=-2.2+i/N*(Math.PI*2+.55);const k=1+.025*Math.sin(i*1.7)+(i>N-6?.05:0);const ca=Math.cos(a),sa=Math.sin(a),e=2/5;const X=cx+Math.sign(ca)*Math.pow(Math.abs(ca),e)*rx*k,Y=cy+Math.sign(sa)*Math.pow(Math.abs(sa),e)*ry*k*(1+.03*Math.cos(i));d+=(i?'L':'M')+X.toFixed(1)+' '+Y.toFixed(1)}
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('style','position:absolute;left:0;top:0;width:100%;height:100%;z-index:30;pointer-events:none;transform:rotate('+(c.rot||-2)+'deg);transform-origin:'+cx+'px '+cy+'px');
 s.innerHTML='<path d="'+d+'" fill="none" stroke="#FF3B30" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>';document.getElementById('cadru').appendChild(s)}})()`;

// ---------- cadre ----------
const cadru = (h, inner, bg = BG) => `<div id="cadru" style="position:relative;width:${W}px;height:${h}px;overflow:hidden;background:${bg}">${inner}</div>`;
const sub = (c, n, tot, dark = true) => `<div style="position:absolute;left:30px;right:30px;bottom:26px;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:${dark ? MU : '#2a2a28'};z-index:25">${bolt(14, dark ? c : INK)}fulger.app${tot ? `<span style="margin-left:auto;font-variant-numeric:tabular-nums">${n}/${tot}</span>` : ''}</div>`;

// postare tip „text”, de pe contul Fulger (Fulger vorbește despre el)
// tema albă: foaie deschisă, scris închis, fulger alb pe pătrățel negru
const gand = (c, text, ora, h, o = {}) => {
  const alb = c === TEME.alb, fg = alb ? INK : FG, dim = alb ? '#6E6E68' : DIM;
  return cadru(h, `<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 40px">
 <div style="display:flex;align-items:center;gap:12px">${mark(52, c, alb ? INK : undefined)}<div><div style="font-size:18px;font-weight:700;color:${fg};display:flex;align-items:center;gap:6px">Fulger</div><div style="font-size:15px;color:${dim}">@fulger.romania</div></div></div>
 <div style="margin-top:22px;font-size:${o.fs || 32}px;line-height:1.3;letter-spacing:-.015em;color:${fg}">${text}</div>
 <div style="margin-top:22px;font-size:14.5px;color:${dim}">${ora}</div></div>`, alb ? c : BG);
};

// ---------- postările ----------
const P = [];
const add = (nume, h, html) => P.push({ nume, h, html });

// 1. Gânduri de-ale lui Fulger: 6 postări simple, câte una pe fiecare temă, fiecare și ca story
const GANDURI = [
  ['verde', 'am un memento „mă apuc de sală” din septembrie.<br><br>eu sunt aici în fiecare luni. sala la fel.<br><br>tu nu.', '07:02 · 15 dec.'],
  ['mov', 'mi-a cerut un mesaj de scuze pentru vecinul de jos.<br><br>nu l-am întrebat ce-a făcut.<br><br>sunt profesionist.', '23:47 · 9 dec.'],
  ['albastru', 'nu pot să-ți fac tema.<br><br>pot să ți-o explic până o faci singur.<br><br>știu. sunt cel mai rău.', '21:15 · 2 dec.'],
  ['portocaliu', 'cineva m-a întrebat la 3 noaptea dacă e normal să-i fie foame.<br><br>e normal.<br><br>și somnul e normal.', '03:06 · 28 nov.'],
  ['roz', 'am învățat să scriu ca tine.<br><br>acum și eu zic „gen” de trei ori pe frază.<br><br>mersi, gen.', '18:30 · 20 nov.'],
  ['alb', 'cineva mi-a scris „scuze că te deranjez”.<br><br>sunt o aplicație.<br><br>m-a emoționat puțin.', '11:20 · 12 dec.'],
];
GANDURI.forEach(([t, txt, ora], i) => {
  add(`01-gand-${i + 1}-postare`, POST, gand(TEME[t], txt, ora, POST));
  add(`01-gand-${i + 1}-story`, STORY, gand(TEME[t], txt, ora, STORY, { fs: 38 }));
});

// 2. Ai răspuns „ok”
{
  const c = TEME.verde;
  const m = zi('Azi 14:02') + el('Gata. Ți-am pus mementoul pentru joi la 10, ți-am scris mesajul pentru proprietar și ți-am găsit trei cadouri pentru Ana, toate sub 150 de lei. Vrei să le vezi?') + eu('ok', c) + `<div id="dg" style="align-self:flex-start">${thumb(46)}</div>`;
  add('02-ok-postare', POST, cadru(POST, ecran(c, '14:03', m, { farabara: true, z: 1.32, h: POST }) + scris(['i-am scris doar „ok”', 'la toate astea'], 500) + cerc('dg', { pad: 10 })));
  add('02-ok-story', STORY, cadru(STORY, ecran(c, '14:03', m, { z: 1.38 }) + scris(['i-am scris doar „ok”', 'la toate astea.', 'am primit ce merit'], 600) + cerc('dg', { pad: 10 })));
}

// 3. Breton (ține minte)
{
  const c = TEME.roz;
  const m = zi('Azi 22:41') + eu('zi-mi sincer, sa-mi fac breton?', c) + el('Ai mai întrebat asta în martie.') + el('Și în martie mi-ai zis să nu te mai las niciodată.', { id: 'br' }) + el('Deci nu.');
  add('03-breton-postare', POST, cadru(POST, ecran(c, '22:42', m, { farabara: true, pad: 22, z: 1.34, h: POST }) + scris(['îl întreb doar', 'ca să mă oprească'], 545) + cerc('br', { pad: 8, rot: -3 })));
  add('03-breton-story', STORY, cadru(STORY, ecran(c, '22:42', m, { pad: 22, z: 1.38 }) + scris(['îl întreb doar', 'ca să mă oprească'], 560) + cerc('br', { pad: 8, rot: -3 })));
}

// 4. Frigiderul (poza reală)
{
  const c = TEME.portocaliu;
  const r = 'Ouă, ardei, telemea, ceapă verde. Iese o omletă cu de toate în 10 minute.<br><br>Murăturile le pui lângă.<br><br><span id="mu" style="white-space:nowrap">Nu în omletă. Te rog.</span>';
  const mp = poza(FRIGIDER, c, 168) + eu('ce gatesc din astea', c) + el(r, { fs: 15.5 });
  const ms = zi('Azi 19:12') + poza(FRIGIDER, c, 260) + eu('ce gatesc din astea', c) + el(r);
  add('04-frigider-postare', POST, cadru(POST, ecran(c, '19:13', mp, { farabara: true, pad: 12, z: 1.25, h: POST }) + cerc('mu', { pad: 7, rot: -2 })));
  add('04-frigider-story', STORY, cadru(STORY, ecran(c, '19:13', ms, { z: 1.3 }) + scris(['l-am pus să gătească.', 'a pus și condiții'], 330, { rot: -2 }) + cerc('mu', { pad: 7, rot: -2 })));
}

// 5. Te sună
{
  const c = TEME.albastru;
  const apel = (h, y0) => `<div style="position:absolute;inset:0;background:radial-gradient(90% 55% at 50% 30%,${c}2e,${BG} 70%)">${bara('19:30')}
  <div style="position:absolute;left:0;right:0;top:${y0}px;display:flex;flex-direction:column;align-items:center">
   <div style="font-size:15px;color:${MU}">apel</div>
   <div style="margin-top:16px">${mark(96, c)}</div>
   <div style="margin-top:16px;font-size:32px;font-weight:700;color:${FG};letter-spacing:-.02em">Fulger</div>
   <div style="margin-top:6px;font-size:15px;color:${MU}">te sună acum</div></div>
  <div style="position:absolute;left:0;right:0;bottom:${h > 700 ? 110 : 54}px;display:flex;justify-content:space-around;padding:0 70px">
   <div style="text-align:center"><div style="width:70px;height:70px;border-radius:50%;background:#FF453A;display:grid;place-items:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><path d="M12 9c-3.5 0-6.7 1-9 2.8-.6.4-.8 1.2-.4 1.8l1.6 2.2c.4.5 1.1.7 1.7.4l2.6-1.2c.5-.2.8-.7.8-1.2v-1.6a12 12 0 0 1 5.4 0v1.6c0 .5.3 1 .8 1.2l2.6 1.2c.6.3 1.3.1 1.7-.4l1.6-2.2c.4-.6.2-1.4-.4-1.8C18.7 10 15.5 9 12 9z"/></svg></div><div style="margin-top:8px;font-size:13px;color:${MU}">Refuză</div></div>
   <div style="text-align:center"><div style="width:70px;height:70px;border-radius:50%;background:#30D158;display:grid;place-items:center"><svg width="28" height="28" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></div><div style="margin-top:8px;font-size:13px;color:${MU}">Răspunde</div></div></div></div>`;
  add('05-suna-postare', POST, cadru(POST, apel(POST, 92) + scris(['eu, după ce am zis „de luni', 'mă apuc de sală”', 'de față cu Fulger:'], 380)));
  add('05-suna-story', STORY, cadru(STORY, apel(STORY, 170) + scris(['eu, după ce am zis', '„de luni mă apuc de sală”', 'de față cu Fulger:'], 520)));
}

// 6. Notițe: ce i-am cerut săptămâna asta
{
  const L = [['Luni', 'dacă geaca se spală la 40 de grade. am pozat eticheta. se spală.'], ['Marți', 'un mesaj de scuze pentru vecinul de jos'], ['Miercuri', 'să mă sune la 18 să nu uit de farmacie. m-a sunat. am uitat oricum.'], ['Joi', 'ce înseamnă „conform discuției telefonice” în mailul de la șef. înseamnă că am încurcat-o.'], ['Vineri', 'ce gătesc cu ce am în frigider'], ['Sâmbătă', 'dacă e normal să-ți fie foame la 2 noaptea'], ['Duminică', 'nimic. mi-a scris el: „mâine ai ședința la 10. și da, mâine e luni.”']];
  const note = (h, fs, top) => cadru(h, `<div style="position:absolute;inset:0;background:#1c1c1e">${bara('22:14')}
  <div style="padding:${top}px 26px 0"><div style="display:flex;align-items:center;gap:6px;color:#E5B53A;font-size:17px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E5B53A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Notițe</div>
  <div style="margin-top:18px;font-size:${fs + 11}px;font-weight:700;color:${FG};letter-spacing:-.02em;line-height:1.15">ce i-am cerut lui fulger săptămâna asta</div>
  <div style="margin-top:6px;font-size:13px;color:${DIM}">duminică, 22:14</div>
  <div style="margin-top:14px;display:flex;flex-direction:column;gap:${fs * .62}px;font-size:${fs}px;line-height:1.38;color:#E8E8E3">${L.map(([d, t]) => `<div><b style="color:${FG}">${d}:</b> ${t}</div>`).join('')}</div></div></div>`);
  add('06-notite-postare', POST, note(POST, 16.5, 8));
  add('06-notite-story', STORY, note(STORY, 18, 60));
}

// 7. Ziua Anei: carusel de 3 + story-uri
{
  const c = TEME.mov;
  const s1 = (h) => cadru(h, ecran(c, '23:14', zi('2 noiembrie') + eu('ana tot zice de un aparat de cafea dar nu ma pricep deloc', c) + el('Le găsim când vine momentul.'), { pad: 18, z: h > 700 ? 1.38 : 1.3, h }) + scris(['2 noiembrie, 23:14'], h * .58));
  const s2 = (h) => cadru(h, `<div style="position:absolute;left:0;top:0;width:${W / 1.3}px;height:${h / 1.3}px;zoom:1.3;background:radial-gradient(80% 50% at 50% 20%,${c}33,${BG} 75%)">
   <div style="text-align:center;margin-top:${h * .1}px;font-size:16px;color:#ddd">miercuri, 25 noiembrie</div>
   <div style="text-align:center;font-size:96px;font-weight:700;color:#f2f2f2;letter-spacing:-.03em;line-height:1.05">10:02</div>
   <div style="margin:${h * .05}px 14px 0;padding:13px 15px;border-radius:22px;background:rgba(40,40,38,.82);display:flex;gap:11px">
    ${mark(36, c, '#0E0E0D')}<div style="flex:1"><div style="display:flex;font-size:14px;font-weight:600;color:${FG}">Fulger<span style="margin-left:auto;font-weight:400;color:${MU}">acum</span></div>
    <div style="font-size:14.5px;line-height:1.38;color:#e6e6e1;margin-top:2px">Sâmbătă e ziua Anei. Ziceai de un aparat de cafea. Am găsit trei, sub 400 de lei.</div></div></div></div>` + scris(['trei săptămâni mai târziu:'], h * .62));
  const s3 = (h) => cadru(h, ecran(c, '10:03', el('Sâmbătă e ziua Anei. Ziceai de un aparat de cafea. Am găsit trei, sub 400 de lei.') + eu('stai, de unde stii', c) + el('Mi-ai zis tu. Pe 2 noiembrie, la 23:14.', { id: 'ms' }), { pad: 18, z: h > 700 ? 1.38 : 1.26, h }) + scris(['eu, care uitasem complet'], h * .74) + cerc('ms', { pad: 9 }));
  [s1, s2, s3].forEach((f, i) => { add(`07-ana-${i + 1}-postare`, POST, f(POST)); add(`07-ana-${i + 1}-story`, STORY, f(STORY)); });
}

// 8. Patru mesaje pe care le amâni (carusel util, de salvat)
{
  const c = TEME.verde;
  const M = [
    ['proprietarul', 'proprietarul vrea sa mareasca chiria cu 300 de lei. scrie-i ceva calm, nu vreau sa ma mut', '„Bună ziua. Înțeleg că prețurile au crescut. Stau aici de doi ani, am plătit mereu la timp și am grijă de apartament. Ne putem înțelege la 150 de lei în plus, de la 1 martie?”'],
    ['grupul de părinți', 'cum zic in grup ca 200 de lei pe cadoul doamnei e prea mult fara sa se supere lumea', '„Bună tuturor. Propun să punem câte 100 de lei, ca să poată participa toată lumea. Cine vrea să dea mai mult e binevenit.”'],
    ['prietenul cu împrumutul', 'un prieten imi cere iar bani si nu vreau sa i dau dar nici sa l pierd', '„Frate, acum chiar nu pot. Nu e despre tine, am și eu cheltuieli luna asta. Dacă te ajută cu altceva, zi-mi.”'],
    ['șeful, vineri la 17:50', 'vreau liber luni. scrie i scurt sefului, sa nu para ca ma rog', '„Bună. Aș avea nevoie de o zi liberă luni. Am terminat ce aveam pentru săptămâna asta, iar raportul e trimis. Mulțumesc!”'],
  ];
  const tot = 6;
  const copert = (h) => cadru(h, `<div style="position:absolute;left:36px;right:36px;top:${h * .24}px">
   <div style="font-size:52px;line-height:1;font-weight:700;letter-spacing:-.045em;color:${FG}">4 mesaje pe care le amâni de o săptămână</div>
   <div style="margin-top:22px;font-size:19px;line-height:1.4;color:${MU}">Le-am dat lui Fulger. Salvează postarea și data viitoare doar copiezi.</div></div>` + sub(c, 1, tot));
  const card = (h, [et, cer, rasp], n) => cadru(h, `<div style="position:absolute;left:26px;right:26px;top:${h > 700 ? h * .2 : 110}px">
   <div style="font-size:15px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${c}">${et}</div>
   <div style="margin-top:16px;display:flex;flex-direction:column;gap:10px">${eu(cer, c, { fs: 20 })}
   <div style="display:flex;gap:9px;align-items:flex-end">${mark(34, c)}${el(rasp, { fs: 21 }).replace('max-width:84%', 'max-width:none;flex:1')}</div></div></div>` + sub(c, n, tot));
  const fin = (h) => cadru(h, `<div style="position:absolute;left:36px;right:36px;top:${h * .3}px">
   <div style="font-size:46px;line-height:1.02;font-weight:700;letter-spacing:-.04em;color:${INK}">Și tu ce mesaj tot amâni?</div>
   <div style="margin-top:20px;font-size:19px;line-height:1.4;color:#2a2a28">Scrie-l în comentarii. Cele mai bune intră în partea a doua.</div></div>` + sub(c, tot, tot, false), c);
  add('08-mesaje-1-postare', POST, copert(POST));
  M.forEach((m, i) => add(`08-mesaje-${i + 2}-postare`, POST, card(POST, m, i + 2)));
  add('08-mesaje-6-postare', POST, fin(POST));
  add('08-mesaje-story', STORY, cadru(STORY, `<div style="position:absolute;left:30px;right:30px;top:180px">
   <div style="font-size:44px;line-height:1.02;font-weight:700;letter-spacing:-.04em;color:${FG}">mesajul pe care îl amâni de o săptămână:</div>
   <div style="margin-top:26px;display:flex;flex-direction:column;gap:10px">${eu(M[0][1], c, { fs: 20 })}<div style="display:flex;gap:9px;align-items:flex-end">${mark(34, c)}${el(M[0][2], { fs: 21 }).replace('max-width:84%', 'max-width:none;flex:1')}</div></div>
   <div style="margin-top:24px;font-size:18px;color:${MU}">Încă trei în postarea de azi.</div></div>`));
}

// 9. Răspunde la comentarii
{
  const c = TEME.alb;
  const C = [
    ['@andrei.cj', 'si daca ii scriu doar ardeleneste?', 'apai amu io daca iti scriu tot asa, ardeleneste, ma pricepi?', 'Apăi cum să nu. Numa’ nu ne grăbim. Zi tu ce ți-i de trebuință.'],
    ['@mara_', 'poate sa-mi faca temele?', 'poti sa-mi faci tema la mate?', 'Pot să ți-o explic pas cu pas. Pe urmă o faci tu. Știu, dezamăgitor.'],
    ['@vlad.ro', 'are simtul umorului?', 'zi ceva amuzant', 'Am un memento pus de tine pentru „mă apuc de sală”. Din septembrie.'],
  ];
  const fr = (h, [cine, com, q, a], i) => cadru(h, ecran(c, ['16:40', '16:42', '16:45'][i], `<div style="align-self:center;margin:6px 0 14px;max-width:88%;background:#fff;color:#111;border-radius:16px;padding:10px 15px;text-align:center;box-shadow:0 8px 22px rgba(0,0,0,.4)"><div style="font-size:12px;color:#666">Răspunde la comentariul lui ${cine}</div><div style="font-size:17px;font-weight:700;margin-top:2px">${com}</div></div>` + eu(q, c) + el(a), { pad: 18, farabara: h < 700, z: h > 700 ? 1.38 : 1.32, h }));
  C.forEach((x, i) => { add(`09-comentarii-${i + 1}-postare`, POST, fr(POST, x, i)); add(`09-comentarii-${i + 1}-story`, STORY, fr(STORY, x, i)); });
}

// 10. Cât costă
{
  const c = TEME.verde, tot = 3;
  const p1 = (h) => cadru(h, `<div style="position:absolute;left:36px;right:36px;top:${h * .2}px"><div style="font-size:24px;color:${MU};font-weight:600">Fulger costă</div>
   <div style="font-size:150px;line-height:.9;font-weight:700;letter-spacing:-.06em;color:${c};margin-top:10px">25 lei</div>
   <div style="font-size:26px;color:${FG};font-weight:600;margin-top:16px">pe lună. Adică:</div></div>` + sub(c, 1, tot));
  const R = [['cam cât', 'două cafele la oraș'], ['mai puțin decât', 'o shaorma mare cu de toate'], ['sau', '83 de bani pe zi'], ['ori', 'abonamentul ăla pe care ai uitat <span style="white-space:nowrap">să-l oprești</span>']];
  const p2 = (h) => cadru(h, `<div style="position:absolute;left:30px;right:30px;top:${h > 700 ? h * .2 : 64}px;display:flex;flex-direction:column;gap:12px">${R.map(([a, b]) => `<div style="border-radius:22px;background:#171716;border:1px solid #2A2A28;padding:16px 20px"><div style="font-size:15px;color:${MU}">${a}</div><div style="font-size:26px;font-weight:700;color:${FG};letter-spacing:-.02em;margin-top:3px;line-height:1.15">${b}</div></div>`).join('')}</div>` + sub(c, 2, tot));
  const p3 = (h) => cadru(h, `<div style="position:absolute;left:36px;right:36px;top:${h * .24}px"><div style="font-size:42px;line-height:1.04;font-weight:700;letter-spacing:-.04em;color:${INK}">Prețul de lansare ține până pe 1 februarie 2027.</div>
   <div style="margin-top:18px;font-size:20px;line-height:1.4;color:#2a2a28">Apoi devine 35 de lei. Cine intră până atunci rămâne la 25.</div>
   <div style="margin-top:28px;display:inline-block;padding:14px 22px;border-radius:16px;background:${INK};color:${c};font-size:22px;font-weight:700">fulger.app</div></div>` + sub(c, 3, tot, false), c);
  [p1, p2, p3].forEach((f, i) => { add(`10-pret-${i + 1}-postare`, POST, f(POST)); add(`10-pret-${i + 1}-story`, STORY, f(STORY)); });
}

// ---------- randare ----------
const fontCSS = `@font-face{font-family:G;src:url(file://${FONT}/geist-latin.woff2) format("woff2");font-weight:100 900}
@font-face{font-family:G;src:url(file://${FONT}/geist-latin-ext.woff2) format("woff2");font-weight:100 900;unicode-range:U+0100-024F,U+0218-021B,U+201E,U+201D}
*{box-sizing:border-box;margin:0}body{margin:0;font-family:G,system-ui,sans-serif;-webkit-font-smoothing:antialiased}`;
const only = process.argv[2] ? process.argv[2].split(',') : null;
(async () => {
  const b = await chromium.launch();
  for (const p of P) {
    if (only && !only.some(o => p.nume.startsWith(o))) continue;
    const pg = await b.newPage({ viewport: { width: W, height: p.h }, deviceScaleFactor: 2 });
    const tmp = path.join(OUT, '.t.html');
    fs.writeFileSync(tmp, `<!doctype html><html lang="ro"><head><meta charset="utf-8"><style>${fontCSS}</style></head><body>${p.html}</body></html>`);
    await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready); await pg.evaluate(cercJS);
    await pg.screenshot({ path: path.join(OUT, p.nume + '.png') }); await pg.close();
  }
  fs.rmSync(path.join(OUT, '.t.html'), { force: true });
  await b.close(); console.log('gata', P.length);
})();
