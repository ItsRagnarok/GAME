// Clipurile „poveste”: vocea lui Fulger (Riko) pe fraze, scene desenate și subtitrare cuvânt cu cuvânt.
// Fiecare frază are [început, sfârșit] în fișierul vocii (timpii vin de la generarea vocii),
// textul afișat (poate scrie „25” unde vocea spune „douăzeci și cinci”) și, opțional, o scenă nouă.
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const FPS = 30, DIR = __dirname;
const NOTA_PRET = "Google AI Pro și Microsoft 365 Premium: 109,99 lei/lună; ChatGPT Plus: 20 $/lună. Prețuri oficiale la 19.12.2026.";

const CLIPURI = {
  minte: {
    voce: "poveste/a.mp3", titlu: "Cât costă un<br><b>asistent AI bun?</b>", tag: ["Asistentul tău.", "În română."],
    f: [
      [0, 4.04, "De ce să plătești peste 100 de lei pe lună pe un asistent AI?", "scump", { suma: "100+ lei", eticheta: "Un asistent AI de top" }],
      [4.24, 7.96, "Atât costă abonamentele de top ale celor mai cunoscute AI-uri.", "abonamente", { l: [["AI cunoscut 1", "109,99 lei"], ["AI cunoscut 2", "109,99 lei"], ["AI cunoscut 3", "20 $"]] }, NOTA_PRET],
      [8.08, 10.4, "Sunt făcute în America, pentru toată lumea.", "glob", { txt: "făcute în America, pentru toată lumea" }, NOTA_PRET],
      [10.8, 12.48, "Așa a apărut Fulger.", "trasnet", { sub: "făcut în România, pentru tine" }],
      [12.52, 14.64, "Făcut în România, pentru tine."],
      [14.693, 18.32, "Vorbește românește, ca un prieten, și ține minte ce-i spui.", "chat", { b: [["eu", "Marți am sală. Nu mă lăsa să uit."], ["el", "Ținut minte. Marți la 19:00 te întreb dacă ai plecat."]], y: 40, h: [86] }],
      [18.36, 20.4, "Îi trimiți un mesaj vocal din mers.", "vocal", { txt: "Îi vorbești din mers." }],
      [20.453, 24.64, "Îți citește mailul și calendarul, și îți scrie el primul, când e util.", "bife", { l: ["Îți citește mailul", "Știe ce ai în calendar", "Îți scrie el primul"], y: 60, dy: 84 }],
      [24.693, 26.48, "Iar dacă vrei, te și sună.", "apel", {}],
      [26.507, 28.96, "Și costă 25 de lei pe lună.", "pret", { vechi: "100+ lei", nou: "25 lei" }],
      [29.04, 30.88, "Intră pe fulger.app."],
    ],
  },
  firma: {
    voce: "poveste/b.mp3", titlu: "Ai o firmă mică?<br><b>Asta e pentru tine.</b>", tag: ["Firma ta, în ordine.", "Serile, înapoi."],
    f: [
      [0, 3.32, "Câți clienți ți-au scris azi și încă așteaptă răspuns?", "magazin", { n: 12 }],
      [3.52, 7.92, "Când ai o firmă mică, ești și șef, și secretară, și contabil.", "graba", { l: ["Șef", "Secretară", "Contabil"] }],
      [7.96, 10.72, "Iar seara n-ai putere să mai scrii frumos.", "mare", { txt: "22:47", sub: "și încă 9 mesaje fără răspuns", f: 96 }],
      [10.96, 12.56, "Așa a apărut Fulger.", "trasnet", { sub: "asistentul tău, în română" }],
      [12.6, 15.6, "Citește mailul firmei și îți spune ce e important.", "mail", { n: 38, imp: "2 importante" }],
      [15.68, 19.36, "Învață cum scrii tu și te ajută să răspunzi pe tonul tău.", "chat", { b: [["eu", "Zi-i doamnei Ionescu că livrăm joi."], ["el", "„Bună ziua, doamna Ionescu! Comanda dumneavoastră pleacă joi. Vă mulțumim!”"]], y: 40 }],
      [19.4, 22.48, "Faci poză la o factură și îți amintește de scadență.", "hartie", { cap: "FACTURĂ", l: ["Cât ai de plată", "Până când", "Îți amintesc"] }],
      [22.533, 24.64, "Iar când e ceva important, te sună.", "apel", {}],
      [24.8, 27.76, "Totul în română, 25 de lei pe lună.", "pret", { vechi: null, nou: "25 lei", sub: "pe lună, totul în română" }],
      [27.84, 31.04, "Intră pe fulger.app și ia-ți serile înapoi."],
    ],
  },
  hartie: {
    voce: "poveste/c.mp3", titlu: "Ai primit <b>o hârtie</b><br>și nu înțelegi nimic?", tag: ["Hârtia, pe înțeles.", "Termenul, ținut minte."],
    f: [
      [0, 3.8, "Ai primit o scrisoare de la ANAF și n-ai înțeles nimic din ea?", "departe", { hartie: "DECIZIE" }],
      [4.08, 5.12, "Nu ești singurul."],
      [5.28, 7.92, "Hârtiile oficiale par scrise în altă limbă.", "cuvinte", { l: ["somație", "decizie de impunere", "accesorii", "clauză", "titlu executoriu", "majorări", "debit"] }],
      [7.96, 11.76, "Și de obicei afli ce scria abia după ce a trecut termenul.", "mare", { txt: "Termen:<br><span style='color:#FF5A4A'>depășit.</span>", f: 66 }],
      [11.84, 13.44, "Așa a apărut Fulger.", "trasnet", { sub: "asistentul tău, în română" }],
      [13.48, 16.64, "Faci o poză și îți explică pe românește ce scrie.", "hartie", { cap: "DECIZIE", l: ["Ce e", "Cât ai de plată", "Până când"] }, "Nu înlocuiește contabilul sau medicul."],
      [16.72, 20.48, "Scrisori de la ANAF, contracte, facturi, chiar și analize.", "bife", { l: ["Scrisori de la ANAF", "Contracte", "Facturi", "Analize"], y: 30, dy: 76 }, "Nu înlocuiește contabilul sau medicul."],
      [20.52, 23.44, "Apoi te întreabă dacă vrei să-ți amintească de termen.", "chat", { b: [["el", "Ai de plătit 312 lei până pe 25 ianuarie. Vrei să-ți amintesc cu 3 zile înainte?"], ["eu", "Da, te rog."], ["el", "Gata. Pe 22 ianuarie îți scriu."]], h: [104, 62], y: 20 }],
      [23.48, 25.6, "Îl poți întreba și cu un mesaj vocal.", "vocal", { txt: "Întreabă-l cu vocea." }],
      [25.72, 27.76, "Costă 25 de lei pe lună.", "pret", { vechi: null, nou: "25 lei" }],
      [27.84, 31.44, "Intră pe fulger.app și nu mai rata niciun termen."],
    ],
  },
};

/** Bucăți de subtitrare: câteva cuvinte o dată, fără să treacă de ~20 de litere. */
function bucati(cuv) {
  const out = []; let b = [];
  for (const w of cuv) {
    const lung = b.reduce((s, x) => s + x.w.length + 1, 0) + w.w.length;
    if (b.length && (lung > 20 || b.length >= 4)) { out.push(b); b = []; }
    b.push(w);
  }
  if (b.length) out.push(b);
  return out;
}

function timeline(id) {
  const c = CLIPURI[id];
  const sursa = `${DIR}/${c.voce}`;
  let t = 0.35;
  const fraze = c.f.map(([a, z, text, scena, args, nota], i) => {
    const prev = c.f[i - 1], next = c.f[i + 1];
    const taieA = prev ? (prev[1] + a) / 2 : Math.max(0, a - 0.05);
    const taieZ = next ? (z + next[0]) / 2 : z + 0.25;
    // pauze: mai mult înainte și după „Așa a apărut Fulger”, ca să se vadă trăsnetul
    const inainte = scena === "trasnet" ? 0.55 : scena ? 0.22 : 0.1;
    if (i) t += inainte;
    const fis = `poveste/.${id}-${i}.wav`;
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(taieA), "-to", String(taieZ), "-i", sursa, "-af", "afade=t=in:d=0.015,areverse,afade=t=in:d=0.04,areverse", "-ar", "48000", `${DIR}/${fis}`]);
    const start = t + (a - taieA), vorba = z - a;
    // cuvintele: timpul fiecăruia după lungimea lui, în cât durează fraza
    const ws = text.split(" ");
    const tot = ws.reduce((s, w) => s + w.length + 2, 0);
    let acc = 0;
    const cuv = ws.map((w) => { const tw = start + (acc / tot) * vorba; acc += w.length + 2; return { w, t: +tw.toFixed(3) }; });
    const fr = { t: +start.toFixed(3), fisier: fis, voceLa: +t.toFixed(3), scena, a: args, nota, cuv };
    t += taieZ - taieA;
    if (scena === "trasnet") t += 0.35;
    return fr;
  });
  const final = +(t + 0.55).toFixed(3);
  fraze.forEach((f, i) => {
    const urm = fraze[i + 1] ? fraze[i + 1].t : final - 0.1;
    f.bucati = bucati(f.cuv).map((b, k, all) => ({ c: b, t0: b[0].t - 0.06, t1: k + 1 < all.length ? all[k + 1][0].t - 0.06 : Math.min(urm - 0.06, f.cuv[f.cuv.length - 1].t + 1.6) }));
  });
  return { titlu: c.titlu, tag: c.tag, fraze, final };
}

const run = (args) => new Promise((r, j) => { const p = spawn("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] }); p.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())); });
(async () => {
  const b = await chromium.launch();
  const ids = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const proba = process.argv.includes("--proba");
  for (const id of ids.length ? ids : Object.keys(CLIPURI)) {
    const TL = timeline(id);
    const html = fs.readFileSync(`${DIR}/poveste.html`, "utf8").replace("/*TL*/", `window.TL=${JSON.stringify(TL)};`);
    const pagina = `${DIR}/.p-${id}.html`;
    fs.writeFileSync(pagina, html);
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: proba ? 1 : 2 });
    p.on("pageerror", (e) => console.log(id, "EROARE", e.message));
    await p.goto(`file://${pagina}`);
    await p.evaluate(() => document.fonts.ready);
    const dur = await p.evaluate(() => window.DUR);
    if (proba) {
      // doar câteva cadre, ca să mă uit pe ele
      const ts = TL.fraze.filter((f) => f.scena).map((f) => f.t + 1.4).concat([TL.final + 1.5]);
      for (const [k, tt] of ts.entries()) { await p.evaluate((x) => window.seek(x), tt); await p.screenshot({ path: `/tmp/claude-0/s/066295068872/scratchpad/p-${id}-${String(k).padStart(2, "0")}.png` }); }
      console.log(id, "probă", ts.length, "cadre", dur.toFixed(1) + "s");
      await p.close(); fs.unlinkSync(pagina); continue;
    }
    const mut = `/tmp/poveste-${id}-mut.mp4`, wav = `/tmp/poveste-${id}.wav`;
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", mut]);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((x) => window.seek(x), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    fs.writeFileSync(wav, Buffer.from(await p.evaluate(() => window.pista()), "base64"));
    // vocea pe fraze, la locul ei; sunetele aplicației și fundalul dedesubt
    const inp = ["-i", mut, "-i", wav], fil = [];
    TL.fraze.forEach((f, i) => { inp.push("-i", `${DIR}/${f.fisier}`); const ms = Math.round(f.voceLa * 1000); fil.push(`[${i + 2}:a]adelay=${ms}|${ms},volume=1.5[v${i}]`); });
    const mix = `${fil.join(";")};[1:a]volume=0.55[f];[f]${TL.fraze.map((_, i) => `[v${i}]`).join("")}amix=inputs=${TL.fraze.length + 1}:normalize=0[m];[m]loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${dur.toFixed(2)}[a]`;
    await run(["-y", "-v", "error", ...inp, "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", `${DIR}/fulger-poveste-${id}.mp4`]);
    fs.unlinkSync(pagina);
    console.log(id, dur.toFixed(1) + "s", n, "cadre");
    await p.close();
  }
  await b.close();
})();
