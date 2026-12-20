// Clipul „ca la Valkof”: povestea întreagă pe o singură voce continuă (Riko),
// scene care se schimbă pe cuvinte exacte, titlu sus și subtitrare cuvânt cu cuvânt.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const FPS = 30, DIR = __dirname, OFF = 0.4;
const NOTA = "Google AI Pro: 109,99 lei/lună, preț oficial la 19.12.2026.";
const r = (x) => `<r>${x}</r>`, l = (x) => `<l>${x}</l>`;

const CLIPURI = {
  drum: {
    voce: "poveste/d.mp3", tema: "verde", cuvinte: "poveste/d-cuvinte.json",
    sc: [
      { at: 0, s: "cumpar", h: [["Ce face un asistent AI", 0], [`<br>atât de ${r("scump?")}`, 5]], nota: NOTA },
      { at: 8, s: "reteta", h: [["Model", 12], [" + servere", 13], [` ${r("+ timp")}`, 15]] },
      { at: 18, s: "scena", h: [["Birouri.", 26], [" Reclame.", 28], [` ${r("Promovare.")}`, 33]] },
      { at: 34, s: "raft", h: [["Buni.", 40], [` ${r("Dar prea scumpi.")}`, 41]], nota: NOTA },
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
    const TL = { off: OFF, w, sc: c.sc, final, fara: c.sc[c.sc.length - 1].at + 1, c: TEME[tema] };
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
