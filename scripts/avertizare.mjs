// Face avertizările 3D din avertizare/: public/avertizare.html (site) și nativ/src/lib/avertizare-html.ts (aplicația nativă).
// Rulează cu esbuild și three la îndemână: UNELTE=<un folder cu node_modules/{esbuild,three,@fontsource-variable/geist sau geist.woff2}> node scripts/avertizare.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const D = path.resolve(import.meta.dirname, ".."), U = path.resolve(process.env.UNELTE || D), cere = createRequire(path.join(U, "x.js"));
const { build } = cere("esbuild");
const r = await build({ entryPoints: [path.join(D, "avertizare/scena.js")], bundle: true, minify: true, write: false, format: "iife", target: ["safari16", "chrome100"], nodePaths: [path.join(U, "node_modules")], legalComments: "none", charset: "utf8" });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const pag = readFileSync(path.join(D, "avertizare/pagina.html"), "utf8");
const litera = `@font-face{font-family:Geist;src:url(data:font/woff2;base64,${readFileSync(path.join(D, "avertizare/geist.woff2")).toString("base64")}) format("woff2");font-weight:100 900}`;
const fa = (clasa) => pag.replace("<html lang", `<html class="${clasa}" lang`).replace("/*LITERA*/", () => litera).replace("/*SCENA*/", () => js);
writeFileSync(path.join(D, "public/avertizare.html"), fa("site"));
writeFileSync(path.join(D, "nativ/src/lib/avertizare-html.ts"), `// Făcut de scripts/avertizare.mjs din avertizare/. Nu se scrie de mână.\nexport const AVERTIZARE_HTML = ${JSON.stringify(fa("nativ"))};\n`);
console.log("avertizare:", Math.round(js.length / 1024), "KB desen,", Math.round(fa("nativ").length / 1024), "KB în total");
