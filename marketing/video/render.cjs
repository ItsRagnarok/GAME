const { chromium } = require("playwright");
const { spawn } = require("child_process");
const FPS = 30;
(async () => {
  const b = await chromium.launch();
  const only = process.argv[2];
  for (const s of only ? [only] : ["mail", "apel", "memorie", "poza"]) {
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await p.goto(`file://${__dirname}/v.html?s=${s}`);
    await p.evaluate(() => document.fonts.ready);
    const dur = await p.evaluate(() => window.DUR);
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", `fulger-${s}.mp4`]);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.seek(t), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    console.log(s, dur.toFixed(1) + "s", n, "cadre");
    await p.close();
  }
  await b.close();
})();
