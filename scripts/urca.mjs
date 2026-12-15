// Urcă versiunile cu o treaptă (0.0.1) la fiecare actualizare: după .9 trece la următoarea (0.3.9 → 0.4.0).
// node scripts/urca.mjs        → urcă aplicația și modelul
// node scripts/urca.mjs app    → doar aplicația
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const urca = (v) => {
  let [a, b, c] = v.split(".").map(Number);
  c += 1;
  if (c > 9) [b, c] = [b + 1, 0];
  if (b > 9) [a, b] = [a + 1, 0];
  return `${a}.${b}.${c}`;
};
const ce = process.argv[2] ?? "amandoua";
const url = new URL("../package.json", import.meta.url);
const pkg = JSON.parse(readFileSync(url, "utf8"));
pkg.version = urca(pkg.version);
if (ce !== "app") pkg.fulgerModel = urca(pkg.fulgerModel);
writeFileSync(url, JSON.stringify(pkg, null, 2) + "\n");
const lock = new URL("../package-lock.json", import.meta.url);
const l = JSON.parse(readFileSync(lock, "utf8"));
l.version = pkg.version;
l.packages[""].version = pkg.version;
writeFileSync(lock, JSON.stringify(l, null, 2) + "\n");
execSync("node scripts/versiune.mjs", { stdio: "inherit", cwd: new URL("..", import.meta.url) });
