// Starea verificării la Apple, citită din App Store Connect (doar citire, nu schimbă nimic).
//
//   node scripts/stare-apple.mjs
//
// Scrie un singur rând „STARE …” cu: versiunea iOS cea mai nouă, ultima trimitere la verificare
// și fiecare abonament din grupul Fulger. Îl pune și în rezumatul rulării din GitHub Actions.
//
// Variabile: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (conținutul fișierului .p8).
import { createPrivateKey, sign } from "node:crypto";
import { appendFileSync } from "node:fs";

const API = "https://api.appstoreconnect.apple.com/v1";
const APP_ID = process.env.APP_ID || "6850365243";
const GRUP_ID = process.env.GRUP_ID || "22736855";

function b64url(x) {
  return Buffer.from(x).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function token() {
  const { ASC_KEY_ID: kid, ASC_ISSUER_ID: iss, ASC_KEY_P8: p8 } = process.env;
  if (!kid || !iss || !p8) throw new Error("Lipsesc ASC_KEY_ID, ASC_ISSUER_ID sau ASC_KEY_P8.");
  const acum = Math.floor(Date.now() / 1000);
  const cap = b64url(JSON.stringify({ alg: "ES256", kid, typ: "JWT" }));
  const corp = b64url(JSON.stringify({ iss, iat: acum, exp: acum + 10 * 60, aud: "appstoreconnect-v1" }));
  const cheie = createPrivateKey(p8.includes("BEGIN") ? p8 : `-----BEGIN PRIVATE KEY-----\n${p8}\n-----END PRIVATE KEY-----`);
  const semn = sign("sha256", Buffer.from(`${cap}.${corp}`), { key: cheie, dsaEncoding: "ieee-p1363" });
  return `${cap}.${corp}.${b64url(semn)}`;
}

const JWT = token();

async function citeste(cale) {
  const r = await fetch(API + cale, { headers: { Authorization: `Bearer ${JWT}` } });
  const date = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GET ${cale}: ${r.status} ${(date.errors ?? []).map((x) => x.detail || x.title).join(" / ")}`);
  return date.data ?? [];
}

const parti = [];

const versiuni = await citeste(`/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&limit=5`);
const ultima = versiuni
  .map((v) => v.attributes ?? {})
  .sort((a, b) => String(b.createdDate ?? "").localeCompare(String(a.createdDate ?? "")))[0];
if (ultima) parti.push(`versiunea ${ultima.versionString}=${ultima.appVersionState ?? ultima.appStoreState ?? "?"}`);

const trimiteri = await citeste(`/reviewSubmissions?filter[app]=${APP_ID}&limit=20`);
const ultimaTrimitere = trimiteri
  .map((t) => t.attributes ?? {})
  .filter((t) => t.submittedDate)
  .sort((a, b) => String(b.submittedDate).localeCompare(String(a.submittedDate)))[0];
if (ultimaTrimitere) parti.push(`trimiterea=${ultimaTrimitere.state}`);

for (const a of await citeste(`/subscriptionGroups/${GRUP_ID}/subscriptions?limit=20`)) {
  parti.push(`${a.attributes?.productId ?? a.id}=${a.attributes?.state ?? "?"}`);
}

const rand = `STARE ${parti.join("; ")}`;
console.log(rand);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${rand}\n`);
