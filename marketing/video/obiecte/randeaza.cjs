// Seria „Dacă lucrurile ar vorbi”. Trebuie three (npm i three) într-un folder dat prin THREE=…/node_modules/three
// node randeaza.cjs <clip>…            → clipul întreg, cu sunet, în obiecte/<nr>-<nume>.mp4
// node randeaza.cjs --poze <dir> <clip>…  → cadre pentru verificat (N=16 sau LA=1.2,3)
// node randeaza.cjs --sunet <clip>…    → doar sunetul, peste imaginea randată înainte
const { chromium } = require("playwright"), { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), http = require("http");
const D = __dirname, V = path.dirname(D), A = process.argv.slice(2), poze = A[0] === "--poze" ? (A.shift(), A.shift()) : null, sunet = A[0] === "--sunet" && A.shift(), TMP = process.env.TMPDIR || "/tmp", TH = process.env.THREE;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u.startsWith("/three/") ? path.join(TH, u.slice(7)) : u.startsWith("/video/") ? path.join(V, u.slice(7)) : path.join(D, u); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", MIME[path.extname(f)] || "application/octet-stream"); r.end(b); }); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), port = srv.address().port;
  for (const s of A) {
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: poze ? 1 : 2 }); p.on("pageerror", (e) => console.log(s, "EROARE", e.message, (e.stack || "").split("\n")[1])); p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && console.log(s, m.text().slice(0, 200)));
    await p.goto(`http://localhost:${port}/scena.html?s=${s}`); await p.waitForFunction("window.GATA", null, { timeout: 40000 }); const I = await p.evaluate(() => window.INFO);
    if (poze) { const N = +(process.env.N || 16), at = process.env.LA ? process.env.LA.split(",").map(Number) : Array.from({ length: N }, (_, i) => (i + .5) * I.dur / N), im = []; for (const t of at) { await p.evaluate((t) => window.seek(t), t); const f = `${poze}/${s}-${String(im.length).padStart(2, "0")}.jpg`; await p.screenshot({ path: f, type: "jpeg", quality: 88 }); im.push(f); } const co = +(process.env.COL || 8); if (im.length > 1) { execFileSync("ffmpeg", ["-v", "error", "-y", ...im.flatMap((f) => ["-i", f]), "-filter_complex", `${im.map((_, i) => `[${i}:v]scale=${process.env.LAT || 240}:-1[a${i}]`).join(";")};${im.map((_, i) => `[a${i}]`).join("")}xstack=inputs=${im.length}:layout=${im.map((_, i) => `${(i % co) * (+(process.env.LAT || 240) + 4)}_${Math.floor(i / co) * (Math.round((process.env.LAT || 240) * 16 / 9) + 4)}`).join("|")}:fill=white`, "-frames:v", "1", `${poze}/${s}.jpg`]); im.forEach((f) => fs.unlinkSync(f)); } console.log(s, "poze", "jos:", I.jos); await p.close(); continue; }
    const mut = `${TMP}/ob-${s}.mp4`, wav = `${TMP}/ob-${s}.wav`, js = `${TMP}/ob-${s}.json`; fs.writeFileSync(js, JSON.stringify(I));
    if (!sunet) { const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(I.fps), "-c:v", "mjpeg", "-i", "-", "-vf", "fps=30,scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-crf", "18", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", mut]); const n = Math.round(I.dur * I.fps);
      for (let i = 0; i < n; i++) { await p.evaluate((t) => window.seek(t), i / I.fps + 1e-4); const buf = await p.screenshot({ type: "jpeg", quality: 93 }); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r)); } ff.stdin.end(); await new Promise((r) => ff.on("close", r)); }
    execFileSync(process.env.PY || "python3", [`${D}/sunet.py`, js, wav], { stdio: "inherit" });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", mut, "-i", wav, "-af", `loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${I.dur}`, "-ar", "48000", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(I.dur), `${D}/${I.fis}.mp4`]);
    console.log(s, I.dur + "s →", I.fis + ".mp4", (fs.statSync(`${D}/${I.fis}.mp4`).size / 1e6).toFixed(1) + " MB"); await p.close();
  }
  await b.close(); srv.close();
})();
