const { chromium } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const FPS = 30;
const TEME = { verde: "#C6FF4A", albastru: "#00D2FF", mov: "#A35CF0", alb: "#F4F4F1", portocaliu: "#FF6B00", roz: "#FF2E93" };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const run = (args) => new Promise((r, j) => { const p = spawn("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] }); p.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())); });
(async () => {
  const b = await chromium.launch();
  const only = process.argv.slice(2);
  for (const arg of only.length ? only : ["mail", "apel", "memorie", "poza", "chogni", "nivel", "atinge", "stil"]) {
    // „scenariu:temă”: tot clipul în culoarea temei din aplicație
    const [s, tema] = arg.split(":");
    const C = TEME[tema || "verde"];
    let html = fs.readFileSync(`${__dirname}/v.html`, "utf8");
    if (tema && tema !== "verde") {
      const [r, g, bl] = hex(C), mix = (c2, k) => "#" + hex(c2).map((v, i) => Math.round(v + ([r, g, bl][i] - v) * k).toString(16).padStart(2, "0")).join("");
      html = html.split("#C6FF4A").join(C).split("198,255,74").join(`${r},${g},${bl}`)
        .split("#3a4a14").join(mix("#0E0E0D", 0.3)).split("#1b210f").join(mix("#0E0E0D", 0.13)).split("#141a0b").join(mix("#0E0E0D", 0.08)).split("#E4FF9E").join(mix("#FFFFFF", 0.5));
    }
    const pagina = `${__dirname}/.v-${tema || "verde"}.html`;
    fs.writeFileSync(pagina, html);
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    p.on("pageerror", (e) => console.log(s, "EROARE", e.message));
    await p.goto(`file://${pagina}?s=${s}`);
    await p.evaluate(() => document.fonts.ready);
    const dur = await p.evaluate(() => window.DUR);
    const nume = tema ? `teme/${tema}-${s}` : `fulger-${s}`;
    const mut = `/tmp/fulger-${s}-mut.mp4`, wav = `/tmp/fulger-${s}.wav`;
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", mut]);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.seek(t), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    fs.writeFileSync(wav, Buffer.from(await p.evaluate(() => window.pista()), "base64"));
    const voce = (await p.evaluate(() => window.VOCE)) || [];
    // pista aplicației + vocile, la volum de rețea socială
    const inp = ["-i", mut, "-i", wav], fil = [];
    voce.forEach(([f, t], i) => { inp.push("-i", `${__dirname}/${f}`); fil.push(`[${i + 2}:a]adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)},volume=1.6[v${i}]`); });
    const mix = voce.length ? `${fil.join(";")};[1:a]${voce.map((_, i) => `[v${i}]`).join("")}amix=inputs=${voce.length + 1}:normalize=0[m];[m]` : "[1:a]";
    await run(["-y", "-v", "error", ...inp, "-filter_complex", `${mix}loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${dur.toFixed(2)}[a]`, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", `${__dirname}/${nume}.mp4`]);
    fs.unlinkSync(pagina);
    console.log(arg, dur.toFixed(1) + "s", n, "cadre", voce.length ? "cu voce" : "");
    await p.close();
  }
  await b.close();
})();
