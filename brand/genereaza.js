// Imaginile lui Fulger: logo, logo cu scris, produs Stripe, banner, story.
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const F = "/home/user/GAME/nativ/node_modules/@expo-google-fonts/geist";
const font = (w, file) => `@font-face{font-family:G;font-weight:${w};src:url(file://${F}/${file})}`;
const FONTS = [font(400, "400Regular/Geist_400Regular.ttf"), font(500, "500Medium/Geist_500Medium.ttf"), font(600, "600SemiBold/Geist_600SemiBold.ttf"), font(700, "700Bold/Geist_700Bold.ttf"), font(800, "800ExtraBold/Geist_800ExtraBold.ttf")].join("");
const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const LIME = "#C6FF4A", INK = "#0E0E0D";
const bolt = (size, color) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${BOLT}" fill="${color}"/></svg>`;
// lumina blândă în spatele fulgerului
const glow = (x, y, r, a = 0.22) => `radial-gradient(circle at ${x} ${y}, rgba(198,255,74,${a}) 0, rgba(198,255,74,0) ${r})`;
const grain = `<svg style="position:absolute;inset:0;width:100%;height:100%;opacity:.07;mix-blend-mode:overlay"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;

const page = (w, h, body, bg = "transparent") => `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}html,body{width:${w}px;height:${h}px;background:${bg};font-family:G,sans-serif;-webkit-font-smoothing:antialiased}
.abs{position:absolute}</style></head><body><div style="position:relative;width:${w}px;height:${h}px;overflow:hidden">${body}</div></body></html>`;

const ASSETS = {
  // Iconița aplicației: fundal închis, fulger lime.
  "fulger-logo-inchis": [1024, 1024, `<div class="abs" style="inset:0;border-radius:230px;background:${glow("50%", "46%", "62%", 0.16)},#141413;display:grid;place-items:center">${bolt(560, LIME)}</div>`],
  // Varianta lime: fulger închis pe lime.
  "fulger-logo-lime": [1024, 1024, `<div class="abs" style="inset:0;border-radius:230px;background:${LIME};display:grid;place-items:center">${bolt(560, INK)}</div>`],
  // Doar fulgerul, fără fundal.
  "fulger-simbol": [1024, 1024, `<div class="abs" style="inset:0;display:grid;place-items:center">${bolt(900, LIME)}</div>`],
  // Logo cu scris, pentru fundal închis.
  "fulger-scris-alb": [2000, 640, `<div class="abs" style="inset:0;display:flex;align-items:center;justify-content:center;gap:56px">
      <div style="width:400px;height:400px;border-radius:96px;background:${LIME};display:grid;place-items:center">${bolt(240, INK)}</div>
      <span style="font-size:330px;font-weight:700;letter-spacing:-.055em;color:#F4F4F1;line-height:1">Fulger</span></div>`],
  // Logo cu scris, pentru fundal deschis.
  "fulger-scris-negru": [2000, 640, `<div class="abs" style="inset:0;display:flex;align-items:center;justify-content:center;gap:56px">
      <div style="width:400px;height:400px;border-radius:96px;background:${INK};display:grid;place-items:center">${bolt(240, LIME)}</div>
      <span style="font-size:330px;font-weight:700;letter-spacing:-.055em;color:${INK};line-height:1">Fulger</span></div>`],
  // Imaginea produsului în Stripe (pătrată).
  "stripe-produs": [1200, 1200, `<div class="abs" style="inset:0;background:${glow("72%", "30%", "55%", 0.25)},${INK}"></div>${grain}
      <div class="abs" style="right:-150px;top:-110px;opacity:.95;transform:rotate(8deg)">${bolt(820, LIME)}</div>
      <div class="abs" style="left:96px;bottom:96px;color:#F4F4F1">
        <p style="font-size:44px;font-weight:600;color:#A3A39C;letter-spacing:-.01em">Abonament lunar</p>
        <p style="font-size:210px;font-weight:700;letter-spacing:-.06em;line-height:.95;margin-top:10px">Fulger</p>
        <p style="margin-top:34px;display:inline-flex;align-items:baseline;gap:14px;padding:22px 34px;border-radius:999px;background:${LIME};color:${INK};font-size:58px;font-weight:700;letter-spacing:-.03em">25 lei <span style="font-size:36px;font-weight:600;opacity:.7">/ lună</span></p>
      </div>`],
  // Fulger Pro, imaginea produsului în Stripe (pătrată): același stil, cu eticheta PRO și 75 lei.
  "stripe-produs-pro": [1200, 1200, `<div class="abs" style="inset:0;background:${glow("72%", "30%", "60%", 0.34)},${INK}"></div>${grain}
      <div class="abs" style="right:-150px;top:-110px;opacity:.95;transform:rotate(8deg);filter:drop-shadow(0 0 60px rgba(198,255,74,.55))">${bolt(820, LIME)}</div>
      <div class="abs" style="left:96px;bottom:96px;color:#F4F4F1">
        <p style="font-size:44px;font-weight:600;color:#A3A39C;letter-spacing:-.01em">Abonament lunar · cel mai puternic</p>
        <p style="display:flex;align-items:center;gap:30px;font-size:210px;font-weight:700;letter-spacing:-.06em;line-height:.95;margin-top:10px">Fulger
          <span style="font-size:76px;letter-spacing:.02em;padding:14px 30px 18px;border-radius:26px;border:5px solid ${LIME};color:${LIME}">PRO</span></p>
        <p style="margin-top:34px;display:inline-flex;align-items:baseline;gap:14px;padding:22px 34px;border-radius:999px;background:${LIME};color:${INK};font-size:58px;font-weight:700;letter-spacing:-.03em">75 lei <span style="font-size:36px;font-weight:600;opacity:.7">/ lună</span></p>
      </div>`],
  // Story pentru Fulger Pro: 1080×1920.
  "story-pro": [1080, 1920, `<div class="abs" style="inset:0;background:${glow("50%", "38%", "52%", 0.32)},${INK}"></div>${grain}
      <div class="abs" style="left:50%;top:600px;transform:translate(-50%,-50%) rotate(6deg);filter:drop-shadow(0 0 70px rgba(198,255,74,.5))">${bolt(760, LIME)}</div>
      <div class="abs" style="left:90px;right:90px;bottom:250px;color:#F4F4F1">
        <p style="display:inline-block;font-size:56px;font-weight:700;letter-spacing:.02em;padding:10px 26px 14px;border-radius:22px;border:5px solid ${LIME};color:${LIME}">PRO</p>
        <p style="margin-top:40px;font-size:132px;font-weight:700;letter-spacing:-.055em;line-height:.96">Același Fulger.<br><span style="color:${LIME}">Mai deștept.</span></p>
        <p style="margin-top:46px;font-size:44px;line-height:1.35;color:#A3A39C;font-weight:500">Cel mai puternic model al nostru, pentru tot ce-i scrii.</p>
      </div>
      <div class="abs" style="left:90px;right:90px;bottom:110px;display:flex;align-items:center;justify-content:space-between">
        <span style="display:flex;align-items:center;gap:18px"><span style="width:74px;height:74px;border-radius:20px;background:${LIME};display:grid;place-items:center">${bolt(44, INK)}</span><span style="font-size:50px;font-weight:700;letter-spacing:-.04em;color:#F4F4F1">Fulger Pro</span></span>
        <span style="font-size:38px;font-weight:600;color:${LIME}">75 lei / lună</span>
      </div>`],
  // Banner pentru linkuri (WhatsApp, Facebook, Google): 1200×630.
  "banner-distribuire": [1200, 630, `<div class="abs" style="inset:0;background:${glow("80%", "50%", "45%", 0.22)},${INK}"></div>${grain}
      <div class="abs" style="right:-30px;top:50%;transform:translateY(-50%) rotate(8deg)">${bolt(430, LIME)}</div>
      <div class="abs" style="left:80px;top:72px;display:flex;align-items:center;gap:18px">
        <div style="width:76px;height:76px;border-radius:20px;background:${LIME};display:grid;place-items:center">${bolt(46, INK)}</div>
        <span style="font-size:52px;font-weight:700;letter-spacing:-.04em;color:#F4F4F1">Fulger</span></div>
      <div class="abs" style="left:80px;bottom:80px">
        <p style="font-size:92px;font-weight:700;letter-spacing:-.05em;line-height:.98;color:#F4F4F1">Vorbește ca tine.<br><span style="color:${LIME}">Scrie primul.</span></p>
        <p style="margin-top:26px;font-size:30px;color:#A3A39C;font-weight:500">fulger.electrofield.ro</p>
      </div>`],
  // Story Instagram / WhatsApp: 1080×1920.
  "story": [1080, 1920, `<div class="abs" style="inset:0;background:${glow("50%", "38%", "48%", 0.26)},${INK}"></div>${grain}
      <div class="abs" style="left:50%;top:600px;transform:translate(-50%,-50%) rotate(6deg)">${bolt(760, LIME)}</div>
      <div class="abs" style="left:90px;right:90px;bottom:250px;color:#F4F4F1">
        <p style="font-size:132px;font-weight:700;letter-spacing:-.055em;line-height:.96">Vorbește<br>ca tine.<br><span style="color:${LIME}">Scrie primul.</span></p>
        <p style="margin-top:46px;font-size:44px;line-height:1.35;color:#A3A39C;font-weight:500">Îi scrii, îl suni sau îl lași să revină el.</p>
      </div>
      <div class="abs" style="left:90px;right:90px;bottom:110px;display:flex;align-items:center;justify-content:space-between">
        <span style="display:flex;align-items:center;gap:18px"><span style="width:74px;height:74px;border-radius:20px;background:${LIME};display:grid;place-items:center">${bolt(44, INK)}</span><span style="font-size:50px;font-weight:700;letter-spacing:-.04em;color:#F4F4F1">Fulger</span></span>
        <span style="font-size:38px;font-weight:600;color:${LIME}">25 lei / lună</span>
      </div>`],
};

// Aceleași imagini cu prețurile de după 1 februarie (35 lei și 125 lei), pentru prețurile noi din Stripe.
for (const [nume, vechi, nou] of [["stripe-produs", "25 lei", "35 lei"], ["story", "25 lei", "35 lei"], ["stripe-produs-pro", "75 lei", "125 lei"], ["story-pro", "75 lei", "125 lei"]]) {
  const [w, h, body] = ASSETS[nume];
  ASSETS[`${nume}-${parseInt(nou)}`] = [w, h, body.split(vechi).join(nou)];
}

(async () => {
  const out = process.argv[2];
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const [name, [w, h, body]] of Object.entries(ASSETS)) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const file = path.join(out, `${name}.html`);
    fs.writeFileSync(file, page(w, h, body));
    await p.goto(`file://${file}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(out, `${name}.png`), omitBackground: true });
    fs.unlinkSync(file);
    await p.close();
  }
  await b.close();
  console.log(fs.readdirSync(out).join("\n"));
})();
