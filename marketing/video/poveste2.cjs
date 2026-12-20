// Clipul „ca la Valkof”: povestea întreagă pe o singură voce continuă (Riko),
// scene care se schimbă pe cuvinte exacte, titlu sus și subtitrare cuvânt cu cuvânt.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const FPS = 30, DIR = __dirname, OFF = 0.4;

const r = (x) => `<r>${x}</r>`, l = (x) => `<l>${x}</l>`;

const CLIPURI = {
  drum: {
    voce: "poveste/d.mp3", tema: "verde", cuvinte: "poveste/d-cuvinte.json",
    sc: [
      { at: 0, s: "cumpar", h: [["Ce face un asistent AI", 0], [`<br>atât de ${r("scump?")}`, 5]] },
      { at: 8, s: "reteta", h: [["Model", 12], [" + servere", 13], [` ${r("+ timp")}`, 15]] },
      { at: 18, s: "scena", h: [["Birouri.", 26], [" Reclame.", 28], [` ${r("Promovare.")}`, 33]] },
      { at: 34, s: "raft", h: [["Buni.", 40], [` ${r("Dar prea scumpi.")}`, 41]] },
      { at: 55, s: "oras" },
      { at: 60, s: "gand" },
      { at: 74, s: "gol", h: [["Fără birouri.", 75], [" Fără reclame.", 78]] },
      { at: 80, s: "esenta", h: [[l("Doar ce te ajută."), 80]] },
      { at: 84, s: "romana", h: [["Românește.", 86]] },
      { at: 95, s: "versiuni", h: [["Românește.", 95], [`<br>${l("Versiune după versiune.")}`, 95]] },
      { at: 98, s: "masa" },
      { at: 118, s: "legat", h: [["Mail.", 125], [" Calendar.", 126], [` ${l("Telefon.")}`, 128]] },
      { at: 129, s: "banda" },
      { at: 145, s: "leu", h: [[`${l("Sub 1 leu")} pe zi`, 148]] },
      { at: 154, s: "cantar", h: [["Bun.", 166], [` ${l("Preț corect.")}`, 174]] },
      { at: 175, s: "creste", h: [["Fulger 1.3", 183], [`<br>${l("Și tot crește.")}`, 184]] },
      { at: 187, s: "urmator" },
      { at: 197, s: "oameni" },
      { at: 207, s: "final" },
    ],
  },
  // Clipul 2: „Hârtia” (Albastru Electric). Fulger intră la „De aici a pornit Fulger” (cuvântul 83).
  hartia: {
    voce: "poveste/h.mp3", tema: "albastru", cuvinte: "poveste/h-cuvinte.json",
    sc: [
      { at: 0, s: "h_scrisoare", h: [["O scrisoare.", 4], [`<br>${r("O zi stricată.")}`, 10]] },
      { at: 13, s: "h_plic", h: [["Termene.", 18], [" Articole.", 19], [`<br>${r("Limbă de lemn.")}`, 23]] },
      { at: 30, s: "h_intrebari", h: [["Am greșit?", 35], [` ${r("Plătesc?")}`, 38], ["<br>Până când?", 40]] },
      { at: 41, s: "h_ajutor", h: [["Văr.", 46], [" Contabil.", 48], [" Internet.", 51]] },
      { at: 52, s: "h_seara", h: [["Buni.", 55], [`<br>${r("Dar nu la 10 seara.")}`, 69]] },
      { at: 71, s: "h_maine", h: [["Pe mâine.", 77], [`<br>${r("Prea târziu.")}`, 82]] },
      { at: 83, s: "pornit", a: { i: 87 }, h: [["De aici a pornit", 83], [` ${l("Fulger.")}`, 87]] },
      { at: 91, s: "h_dorit", h: [["O poză.", 96], [` ${l("Pe românește.")}`, 105]] },
      { at: 110, s: "romana", a: { h: [["ANAF", 116, 40, 250], ["PRIMĂRIA", 117, 410, 252], ["FACTURĂ", 118, 52, 400], ["CONTRACT", 119, 404, 404]] }, h: [[l("Limba hârtiilor:"), 114], ["<br>ANAF.", 116], [" Primărie.", 117], [" Facturi.", 118]] },
      { at: 120, s: "versiuni", a: { v: [["v0.3", 120], ["v0.8", 121], ["v1.3", 122]] }, h: [[l("Versiune după versiune."), 120]] },
      { at: 123, s: "masa", a: { l: [["Explică simplu", 128], ["Ce ai de făcut", 134], ["Amintește termenul", 139]] }, h: [["Simplu.", 128], [" Ce faci.", 134], [` ${l("Termenul.")}`, 139]] },
      { at: 143, s: "h_contabil", h: [["Nu înlocuiește contabilul.", 145], [`<br>${l("Îți spune când.")}`, 149]] },
      { at: 155, s: "alege", a: { st: "DOAR FIRME", iSt: 160, iAles: 162, dr: "ORICINE", iDr: 166, stH: "TURN", drH: "OAMENI" }, h: [["Am ales:", 162], ["<br>pentru ", 165], [l("oricine."), 166]] },
      { at: 172, s: "hub", a: { it: [["HARTIE", "Hârtii", 176], ["mail", "Mail", 178], ["cal", "Calendar", 181]], cr: 183 }, h: [["Hârtii.", 176], [" Mail.", 178], [" Calendar.", 181], [`<br>${l("Și tot crește.")}`, 183]] },
      { at: 185, s: "parte", a: { tu: 191, pov: 194 }, h: [["Parte din", 192], [` ${l("poveste.")}`, 194]] },
      { at: 195, s: "final", a: { ap: 200, bar: 201, url: 204 } },
    ],
  },
  // Clipul 3: „Uitatul” (Mov Cyber). Fulger intră la cuvântul 86.
  uitatul: {
    voce: "poveste/u.mp3", tema: "mov", cuvinte: "poveste/u-cuvinte.json",
    sc: [
      { at: 0, s: "u_uitat", h: [["Câte lucruri ai ", 0], [r("uitat"), 3], ["<br>săptămâna asta?", 4]] },
      { at: 19, s: "u_cap", h: [["Nu că nu-ți pasă.", 23], [`<br>${r("Prea multe deodată.")}`, 29]] },
      { at: 33, s: "u_liste", h: [["Liste.", 37], [" Notițe.", 38], [" Alarme.", 39], [`<br>${r("Zeci de alarme.")}`, 42]] },
      { at: 43, s: "u_bune", h: [["Bune.", 45], [`<br>${r("Dar le deschizi tu.")}`, 53]] },
      { at: 57, s: "u_obosit", h: [["Obosit.", 60], [` ${r("Uiți.")}`, 63]] },
      { at: 64, s: "u_tarziu", h: [["Afli ", 66], [r("prea târziu."), 67]] },
      { at: 86, s: "pornit", a: { i: 90 }, h: [["De aici a pornit", 86], [` ${l("Fulger.")}`, 90]] },
      { at: 93, s: "u_intrebat", h: [["Dacă și-ar aminti ", 97], [l("el?"), 99]] },
      { at: 103, s: "u_pasi", h: [["Răspunde.", 106], [" Ține minte.", 113], [`<br>${l("Scrie primul.")}`, 121]] },
      { at: 127, s: "u_suna", h: [["Când contează,", 130], [` ${l("te sună.")}`, 132]] },
      { at: 133, s: "u_ales", h: [[r("Toată ziua?"), 139], [`<br>${l("Doar când")}`, 144], [` ${l("merită.")}`, 146]] },
      { at: 149, s: "u_lasa", h: [["Tu ai destule.", 151], [`<br>${l("Lasă-l pe el.")}`, 154]] },
      { at: 158, s: "hub", a: { it: [["chip", "Ține minte", 160], ["mail", "Scrie primul", 163], ["telefon", "Te sună", 166]], cr: 168 }, h: [["Ține minte.", 160], [" Scrie primul.", 163], ["<br>Te sună.", 166], [` ${l("Și tot crește.")}`, 168]] },
      { at: 170, s: "parte", a: { tu: 176, pov: 179 }, h: [["Parte din", 177], [` ${l("poveste.")}`, 179]] },
      { at: 180, s: "final", a: { ap: 185, bar: 186, url: 189 } },
    ],
  },
  // Clipul 4: „Seara” (Portocaliu Foc). Fulger intră la cuvântul 83. Roșul „rău” e mai rece, ca să nu se confunde cu portocaliul.
  seara: {
    voce: "poveste/s.mp3", tema: "portocaliu", rosu: "#FF3D6A", cuvinte: "poveste/s-cuvinte.json",
    sc: [
      { at: 0, s: "s_ora", h: [["La ce oră se termină", 0], [`<br>${r("ziua de lucru?")}`, 7]] },
      { at: 14, s: "s_mesaje", h: [["Mailuri.", 16], [" Oferte.", 17], [" Facturi.", 18], [`<br>${r("Mesaje.")}`, 19]] },
      { at: 28, s: "s_firma", h: [["Șef.", 35], [" Secretară.", 37], [" Contabil.", 39]] },
      { at: 40, s: "s_seara", h: [["Seara.", 45], [" Obosit.", 46], [`<br>${r("Pe telefon.")}`, 48]] },
      { at: 49, s: "s_angaja", h: [["Un om bun", 57], [" te scapă.", 60], [`<br>${r("Dar costă un salariu.")}`, 68]] },
      { at: 74, s: "s_ora2", h: [["Încă o oră.", 79], [`<br>${r("Și încă una.")}`, 82]] },
      { at: 83, s: "pornit", a: { i: 87 }, h: [["De aici a pornit", 83], [` ${l("Fulger.")}`, 87]] },
      { at: 94, s: "s_dorit", h: [["Un ajutor.", 101], [`<br>${l("Fără un salariu.")}`, 106]] },
      { at: 107, s: "s_scrie", h: [["Scrie", 111], [` ${l("ca tine.")}`, 113]] },
      { at: 117, s: "s_citeste", h: [["Citește mailul.", 120], [`<br>${l("Pe scurt.")}`, 126]] },
      { at: 130, s: "s_agenda", h: [["Întâlniri.", 133], [` ${l("Scadențe.")}`, 138]] },
      { at: 139, s: "alege", a: { st: "FIRME MARI", iSt: 143, iAles: 146, dr: "FAC TOTUL SINGURI", iDr: 152, stH: "TURNURI", drH: "MAGAZIN" }, h: [["Am ales:", 146], ["<br>pentru ", 149], [l("cei care fac totul"), 150], [` ${l("singuri.")}`, 154]] },
      { at: 155, s: "hub", a: { it: [["creion", "Scrie", 156], ["mail", "Citește", 157], ["cal", "Amintește", 159], ["telefon", "Te sună", 162]], cr: 167 }, h: [["Scrie.", 156], [" Citește.", 157], [" Amintește.", 159], ["<br>Te sună.", 162], [` ${l("Și tot crește.")}`, 167]] },
      { at: 169, s: "parte", a: { tu: 175, pov: 178 }, h: [["Parte din", 176], [` ${l("poveste.")}`, 178]] },
      { at: 179, s: "final", a: { ap: 184, bar: 185, url: 188, linie: ["Și ia-ți serile înapoi.", 192] } },
    ],
  },
};

const run = (args) => new Promise((res, rej) => { const p = spawn("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] }); p.on("close", (c) => (c ? rej(new Error("ffmpeg " + c)) : res())); });
(async () => {
  const b = await chromium.launch();
  const ids = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const proba = process.argv.includes("--proba");
  for (const id of ids.length ? ids : Object.keys(CLIPURI)) {
    const c = CLIPURI[id];
    const w = JSON.parse(fs.readFileSync(`${DIR}/${c.cuvinte}`, "utf8"));
    const final = +(OFF + w[w.length - 1].e + 3).toFixed(2);
    const TEME = { verde: "#C6FF4A", albastru: "#00D2FF", mov: "#A35CF0", alb: "#F4F4F1", portocaliu: "#FF6B00", roz: "#FF2E93" };
    const tema = c.tema || "verde";
    const TL = { off: OFF, w, sc: c.sc, final, fara: c.sc[c.sc.length - 1].at + 1, c: TEME[tema], r: c.rosu };
    const html = fs.readFileSync(`${DIR}/poveste2.html`, "utf8").replace("/*TEMA*/", `localStorage.setItem("fulger-tema",${JSON.stringify(tema)})`).replace("/*TL*/", `window.TL=${JSON.stringify(TL)};`);
    const pagina = `${DIR}/.p2-${id}.html`;
    fs.writeFileSync(pagina, html);
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: proba ? 1 : 2 });
    p.on("pageerror", (e) => console.log(id, "EROARE", e.message));
    await p.goto(`file://${pagina}`);
    await p.evaluate(() => document.fonts.ready);
    const dur = await p.evaluate(() => window.DUR);
    if (proba) {
      const ts = process.env.T ? process.env.T.split(",").map(Number) : c.sc.map((s, k) => { const nx = c.sc[k + 1] ? OFF + w[c.sc[k + 1].at].s : final; return (OFF + w[s.at].s + nx) / 2 + 0.4; });
      for (const [k, tt] of ts.entries()) { await p.evaluate((x) => window.seek(x), tt); await p.screenshot({ path: `/tmp/claude-0/s/066295068872/scratchpad/q-${id}-${String(k).padStart(2, "0")}.png` }); }
      console.log(id, "probă", ts.length, "cadre", dur.toFixed(1) + "s");
      await p.close(); fs.unlinkSync(pagina); continue;
    }
    const mut = `/tmp/poveste2-${id}-mut.mp4`, wav = `/tmp/poveste2-${id}.wav`;
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", mut]);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((x) => window.seek(x), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r2) => ff.stdin.once("drain", r2));
    }
    ff.stdin.end();
    await new Promise((r2) => ff.on("close", r2));
    fs.writeFileSync(wav, Buffer.from(await p.evaluate(() => window.pista()), "base64"));
    const ms = Math.round(OFF * 1000);
    const mix = `[2:a]adelay=${ms}|${ms},volume=1.5[v];[1:a]volume=0.5[f];[f][v]amix=inputs=2:normalize=0[m];[m]loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${dur.toFixed(2)}[a]`;
    await run(["-y", "-v", "error", "-i", mut, "-i", wav, "-i", `${DIR}/${c.voce}`, "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", `${DIR}/fulger-poveste-${id}.mp4`]);
    fs.unlinkSync(pagina);
    console.log(id, dur.toFixed(1) + "s", n, "cadre");
    await p.close();
  }
  await b.close();
})();
