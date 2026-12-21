// Semnătura pentru App Store, făcută la fiecare build din GitHub Actions, prin API-ul App Store Connect.
// Nu are nevoie de Mac sau de Xcode pe calculatorul tău: cheia API stă doar în secretele GitHub.
//
//   node scripts/semnare.mjs pregateste <csr.pem> <folder>
//     – face identificatorul aplicației (dacă lipsește) cu notificări,
//     – face un certificat de distribuție din cererea CSR (cheia privată rămâne doar pe mașina build-ului),
//     – face profilul App Store „Fulger CI <nr>” și le scrie în <folder>: cert.cer, profil.mobileprovision, profil.txt.
//
// Certificatele și profilurile vechi făcute de build-uri (doar cele numite „Fulger CI”) sunt șterse la început,
// păstrând ultimul, ca Apple să nu refuze din cauza limitei de certificate.
//
// Variabile: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (conținutul fișierului .p8), FULGER_BUILD, BUNDLE_ID.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const API = "https://api.appstoreconnect.apple.com/v1";
const BUNDLE_ID = process.env.BUNDLE_ID || "ro.fulger.nativ";
const PREFIX = "Fulger CI ";

function b64url(x) {
  return Buffer.from(x).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function token() {
  const { ASC_KEY_ID: kid, ASC_ISSUER_ID: iss, ASC_KEY_P8: p8 } = process.env;
  if (!kid || !iss || !p8) throw new Error("Lipsesc ASC_KEY_ID, ASC_ISSUER_ID sau ASC_KEY_P8.");
  const acum = Math.floor(Date.now() / 1000);
  const cap = b64url(JSON.stringify({ alg: "ES256", kid, typ: "JWT" }));
  const corp = b64url(JSON.stringify({ iss, iat: acum, exp: acum + 15 * 60, aud: "appstoreconnect-v1" }));
  const cheie = createPrivateKey(p8.includes("BEGIN") ? p8 : `-----BEGIN PRIVATE KEY-----\n${p8}\n-----END PRIVATE KEY-----`);
  const semn = sign("sha256", Buffer.from(`${cap}.${corp}`), { key: cheie, dsaEncoding: "ieee-p1363" });
  return `${cap}.${corp}.${b64url(semn)}`;
}

const JWT = token();

async function api(metoda, cale, corp) {
  const r = await fetch(cale.startsWith("http") ? cale : API + cale, {
    method: metoda,
    headers: { Authorization: `Bearer ${JWT}`, "Content-Type": "application/json" },
    body: corp ? JSON.stringify(corp) : undefined,
  });
  const text = await r.text();
  const date = text ? JSON.parse(text) : {};
  if (!r.ok) {
    const e = new Error(`${metoda} ${cale}: ${r.status} ${(date.errors ?? []).map((x) => x.detail || x.title).join(" / ")}`);
    e.status = r.status;
    throw e;
  }
  return date;
}

async function toate(cale) {
  const rez = [];
  let url = cale;
  while (url) {
    const d = await api("GET", url);
    rez.push(...(d.data ?? []));
    url = d.links?.next ?? null;
  }
  return rez;
}

async function identificator() {
  const gasite = await toate(`/bundleIds?filter[identifier]=${encodeURIComponent(BUNDLE_ID)}&limit=200`);
  let b = gasite.find((x) => x.attributes.identifier === BUNDLE_ID);
  if (!b) {
    console.log(`Fac identificatorul ${BUNDLE_ID}.`);
    b = (await api("POST", "/bundleIds", {
      data: { type: "bundleIds", attributes: { identifier: BUNDLE_ID, name: "Fulger", platform: "IOS" } },
    })).data;
  }
  const cap = await toate(`/bundleIds/${b.id}/bundleIdCapabilities`);
  // Notificările și „Continuă cu Apple” (fereastra de sistem din iPhone) trebuie să fie pe identificator,
  // ca profilul de semnare să le cuprindă.
  const trebuie = [
    { tip: "PUSH_NOTIFICATIONS", cum: "notificările" },
    { tip: "APPLE_ID_AUTH", cum: "intrarea cu Apple", settings: [{ key: "APPLE_ID_AUTH_APP_CONSENT", options: [{ key: "PRIMARY_APP_CONSENT" }] }] },
  ];
  for (const t of trebuie) {
    if (cap.some((c) => c.attributes.capabilityType === t.tip)) continue;
    console.log(`Pornesc ${t.cum} pe identificator.`);
    await api("POST", "/bundleIdCapabilities", {
      data: {
        type: "bundleIdCapabilities",
        attributes: { capabilityType: t.tip, ...(t.settings ? { settings: t.settings } : {}) },
        relationships: { bundleId: { data: { type: "bundleIds", id: b.id } } },
      },
    });
  }
  return b.id;
}

async function curataVechi() {
  const profile = (await toate("/profiles?filter[profileType]=IOS_APP_STORE&limit=200"))
    .filter((p) => p.attributes.name.startsWith(PREFIX))
    .sort((a, b) => Number(b.attributes.name.slice(PREFIX.length)) - Number(a.attributes.name.slice(PREFIX.length)));
  // Ultimul rămâne (build-ul lui poate fi încă în procesare la Apple).
  const pastrat = profile[0];
  const certPastrate = new Set(pastrat ? (await toate(`/profiles/${pastrat.id}/certificates`)).map((c) => c.id) : []);
  for (const p of profile.slice(1)) {
    const certs = await toate(`/profiles/${p.id}/certificates`).catch(() => []);
    await api("DELETE", `/profiles/${p.id}`).catch((e) => console.log(`(profil ${p.attributes.name}: ${e.message})`));
    for (const c of certs) {
      if (certPastrate.has(c.id)) continue;
      await api("DELETE", `/certificates/${c.id}`).catch((e) => console.log(`(certificat ${c.id}: ${e.message})`));
      certPastrate.add(c.id);
    }
    console.log(`Șters vechiul ${p.attributes.name}.`);
  }
}

async function pregateste(csrFisier, folder) {
  mkdirSync(folder, { recursive: true });
  const bundle = await identificator();
  await curataVechi();
  const csr = readFileSync(csrFisier, "utf8");
  const cert = (await api("POST", "/certificates", {
    data: { type: "certificates", attributes: { certificateType: "DISTRIBUTION", csrContent: csr } },
  })).data;
  writeFileSync(join(folder, "cert.cer"), Buffer.from(cert.attributes.certificateContent, "base64"));
  const nume = `${PREFIX}${process.env.FULGER_BUILD || Date.now()}`;
  const profil = (await api("POST", "/profiles", {
    data: {
      type: "profiles",
      attributes: { name: nume, profileType: "IOS_APP_STORE" },
      relationships: {
        bundleId: { data: { type: "bundleIds", id: bundle } },
        certificates: { data: [{ type: "certificates", id: cert.id }] },
      },
    },
  })).data;
  writeFileSync(join(folder, "profil.mobileprovision"), Buffer.from(profil.attributes.profileContent, "base64"));
  writeFileSync(join(folder, "profil.txt"), `${nume}\n${profil.attributes.uuid}\n`);
  console.log(`Gata: certificat ${cert.id}, profil „${nume}”.`);
}

const [cmd, ...arg] = process.argv.slice(2);
if (cmd === "pregateste") await pregateste(arg[0], arg[1]);
else {
  console.error("Folosire: node scripts/semnare.mjs pregateste <csr.pem> <folder>");
  process.exit(2);
}
