// La fiecare build: pune versiunea din package.json în pagina de prezentare (aceeași peste tot).
import { readFileSync, writeFileSync } from "node:fs";

const ver = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const file = new URL("../public/prezentare.html", import.meta.url);
const html = readFileSync(file, "utf8");
const out = html.replace(/(<span class="fv">)v[\d.]+(<\/span>)/g, `$1v${ver}$2`).replace(/(<span id="apk-ver">)[^<]*(<\/span>)/, `$1 · v${ver}$2`);
if (out !== html) writeFileSync(file, out);
console.log(`Versiunea ${ver} pusă în prezentare.`);
