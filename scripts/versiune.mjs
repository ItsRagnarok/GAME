// La fiecare build: pune versiunile din package.json în pagina de prezentare.
// „version” = aplicația (web, Android, iPhone), „fulgerModel” = modelul Fulger.
import { readFileSync, writeFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const file = new URL("../public/prezentare.html", import.meta.url);
const html = readFileSync(file, "utf8");
const out = html
  .replace(/(<span class="fv">)v[\d.]+(<\/span>)/g, `$1v${pkg.fulgerModel}$2`)
  .replace(/(<span class="av">)v[\d.]+(<\/span>)/g, `$1v${pkg.version}$2`)
  .replace(/(<span id="apk-ver">)[^<]*(<\/span>)/, `$1 · v${pkg.version}$2`);
if (out !== html) writeFileSync(file, out);
console.log(`Aplicația v${pkg.version} · Model Fulger v${pkg.fulgerModel}, puse în prezentare.`);
