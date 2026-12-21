// Face copia Termenilor și a Confidențialității care vine în aplicație (src/lib/legal-inclus.ts), din public/*.html.
// Rulează: node --experimental-strip-types scripts/legal-inclus.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const aici = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(aici, "../src/lib/legal.ts"), "utf8");
// doar funcțiile de citit HTML (fără importuri de React Native)
const cod = src.slice(src.indexOf("const ENT"), src.indexOf("const cheie"));
const { parseaza } = await import("data:text/javascript;base64," + Buffer.from(
  (await import("node:module")).stripTypeScriptTypes(cod) ,
).toString("base64"));
const pag = {};
for (const p of ["termeni", "confidentialitate"]) pag[p] = parseaza(readFileSync(join(aici, `../../public/${p}.html`), "utf8"));
writeFileSync(
  join(aici, "../src/lib/legal-inclus.ts"),
  `// Generat de scripts/legal-inclus.mjs din public/*.html. Nu-l scrie de mână.\nimport type { Bloc, Pagina } from "./legal";\n\nexport const LEGAL_INCLUS: Record<Pagina, Bloc[]> = ${JSON.stringify(pag, null, 1)};\n`,
);
console.log(Object.entries(pag).map(([k, v]) => `${k}: ${v.length} blocuri`).join(", "));
