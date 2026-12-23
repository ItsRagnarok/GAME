// node randeaza.cjs <clip> [clip…]            → clipul întreg, cu sunet, în pop/<nr>-<nume>.mp4
// node randeaza.cjs --poze <dir> <clip>…      → doar 10 cadre pe clip, pentru verificat
// node randeaza.cjs --sunet <clip>…           → doar sunetul, pus din nou peste imaginea randată înainte (rămasă în TMPDIR)
const { chromium } = require("playwright"), { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const FPS = 30, D = __dirname, A = process.argv.slice(2), poze = A[0] === "--poze" ? (A.shift(), A.shift()) : null, sunet = A[0] === "--sunet" && A.shift(), TMP = process.env.TMPDIR || "/tmp";
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  for (const s of A) {
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: poze ? 1 : 2 });
    p.on("pageerror", (e) => console.log(s, "EROARE", e.message, (e.stack || "").split("\n")[1]));
    await p.goto(`file://${D}/motor.html?s=${s}`); await p.waitForFunction("window.GATA", null, { timeout: 20000 });
    const I = await p.evaluate(() => window.INFO);
    if (poze) {
      const N = +(process.env.N || 10), im = []; const at = process.env.LA ? process.env.LA.split(",").map(Number) : Array.from({ length: N }, (_, i) => (i + .5) * I.dur / N);
      for (const t of at) { await p.evaluate((t) => window.seek(t), t); const f = `${poze}/${s}-${String(im.length).padStart(2, "0")}.jpg`; await p.screenshot({ path: f, type: "jpeg", quality: 88 }); im.push(f); }
      execFileSync("ffmpeg", ["-v", "error", "-y", ...im.flatMap((f) => ["-i", f]), "-filter_complex", `${im.map((_, i) => `[${i}:v]scale=270:-1[a${i}]`).join(";")};${im.map((_, i) => `[a${i}]`).join("")}xstack=inputs=${im.length}:layout=${im.map((_, i) => `${(i % 5) * 274}_${Math.floor(i / 5) * 484}`).join("|")}:fill=white`, "-frames:v", "1", `${poze}/${s}.jpg`]);
      im.forEach((f) => fs.unlinkSync(f)); console.log(s, "poze", "jos:", I.jos); await p.close(); continue;
    }
    const mut = `${TMP}/pop-${s}.mp4`, wav = `${TMP}/pop-${s}.wav`, js = `${TMP}/pop-${s}.json`; fs.writeFileSync(js, JSON.stringify(I));
    const nume = await p.evaluate((s) => CLIPURI[s].fis, s);
    if (!sunet) {
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-crf", "18", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-vf", "scale=out_color_matrix=bt709:out_range=tv", mut]);
    const n = Math.round(I.dur * FPS);
    for (let i = 0; i < n; i++) { await p.evaluate((t) => window.seek(t), i / FPS); const buf = await p.screenshot({ type: "jpeg", quality: 93 }); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
    }
    execFileSync(process.env.PY || "python3", [`${D}/muzica.py`, js, wav], { stdio: "inherit" });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", mut, "-i", wav, "-af", `loudnorm=I=-14:TP=-1.5:LRA=9,atrim=0:${I.dur}`, "-ar", "48000", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", `${D}/${nume}.mp4`]);
    console.log(s, I.dur + "s →", nume + ".mp4", (fs.statSync(`${D}/${nume}.mp4`).size / 1e6).toFixed(1) + " MB"); await p.close();
  }
  await b.close();
})();
