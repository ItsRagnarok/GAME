import "server-only";
import nodemailer from "nodemailer";
import { noteazaMail } from "./activitate";
import type { Retragere } from "./retragere";
import { baniText, dataText, declaratia, numeAbonament, oraText, termenBani, zileText } from "./retragere-text";

// Emailuri automate, trimise prin serverul de mail din cPanel (noreply@fulger.app, prin mail.fulger.app).
// În Vercel: SMTP_PASS (parola adresei). Opțional: SMTP_HOST (implicit mail.fulger.app),
// SMTP_PORT (465), SMTP_USER (noreply@fulger.app).

export const REDUCERE_COD = "FULGER-NOW";
export const REDUCERE_DUPA_MIN = 30;

const user = () => process.env.SMTP_USER?.trim() || "noreply@fulger.app";
export const emailOn = () => !!process.env.SMTP_PASS?.trim();

let transport: nodemailer.Transporter | null = null;
function mailer() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || "mail.fulger.app",
      port,
      secure: port === 465,
      auth: { user: user(), pass: process.env.SMTP_PASS!.trim() },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transport;
}

async function send(to: string, subject: string, html: string, text: string) {
  if (!emailOn()) return false;
  try {
    await mailer().sendMail({ from: { name: "Fulger", address: user() }, to, subject, html, text });
  } catch (err) {
    await noteazaMail(to, subject, false);
    throw err;
  }
  await noteazaMail(to, subject, true); // adminul vede la fiecare client ce emailuri a primit
  return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const BOLT = (size: number) =>
  `<img src="https://www.fulger.app/fulger-192.png" width="${size}" height="${size}" alt="" style="display:block;border-radius:8px">`;

/** Cadrul comun: card închis, verde lime, ca aplicația. `email` gol: fără rândul „Ai primit emailul pentru că…”. */
function frame(inner: string, email: string) {
  return `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:#f1f1ee">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f1ee"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0E0E0D;border-radius:18px">
<tr><td style="padding:28px 24px;font-family:Geist,Arial,Helvetica,sans-serif;color:#F2F2EE;font-size:15px;line-height:1.5">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:22px"><tr><td>${BOLT(28)}</td><td style="padding-left:10px;font-weight:700;font-size:18px;color:#F2F2EE">Fulger</td></tr></table>
${inner}${email ? `
<p style="margin:18px 0 0;font-size:12px;line-height:1.45;color:#77776f">Ai primit emailul pentru că ți-ai făcut cont pe fulger.app cu ${esc(email)}.</p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px"><tr><td align="center" style="background:#C6FF4A;border-radius:14px">
<a href="${esc(href)}" style="display:block;padding:14px;color:#0E0E0D;font-weight:700;font-size:16px;text-decoration:none">${label}</a></td></tr></table>`;

const li = (t: string) =>
  `<tr><td style="padding:9px 0;border-top:1px solid #232321;color:#e6e6df"><span style="color:#C6FF4A;font-weight:700">→</span>&nbsp; ${t}</td></tr>`;

/** „link” gol: cont făcut în aplicația de iPhone, unde plata e prin App Store (fără preț și fără link de plată aici). */
export function welcomeEmail(email: string, link: string, pret: string) {
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Salut! Contul tău e gata.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Fulger îți răspunde pe loc și îți scrie și singur când tu taci. Vorbește ca un om, nu ca un robot.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">
${li("Răspunsuri imediate, pe telefon și pe calculator")}${li("Îți scrie el primul când e cazul")}${li("Poți să-l și suni, vorbește cu tine pe voce")}
</table>
${link ? button(link, `Activează contul · ${pret}/lună`) : `<p style="margin:0 0 14px">Deschide aplicația Fulger de pe telefon și continuă de acolo.</p>`}
<p style="margin:0;font-size:14px;color:#c9c9c1">Contul tău: ${esc(email)}.</p>`,
    email,
  );
  const text = `Salut! Contul tău Fulger e gata.\n\nFulger îți răspunde pe loc și îți scrie și singur când tu taci.\n\n${link ? `Activează contul (${pret}/lună): ${link}` : "Deschide aplicația Fulger de pe telefon și continuă de acolo."}\n\nContul tău: ${email}.`;
  return send(email, "Bun venit în Fulger", html, text);
}

export function discountEmail(email: string, link: string, vechi: string, nou: string) {
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Ai rămas la un pas.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Contul tău te așteaptă. Ca să-l încerci fără grijă, prima lună e cu 20% mai puțin.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;border:1.5px dashed #C6FF4A;border-radius:16px"><tr><td align="center" style="padding:16px">
<div style="font-size:13px;color:#9a9a92">Codul tău</div>
<div style="font-size:28px;letter-spacing:1px;font-weight:700;color:#C6FF4A;margin:2px 0">${REDUCERE_COD}</div>
<div style="font-size:15px"><s style="color:#77776f">${vechi}</s>&nbsp;&nbsp;<b style="font-size:22px;color:#F2F2EE">${nou}</b>&nbsp; <span style="color:#9a9a92;font-size:14px">prima lună</span></div>
</td></tr></table>
${button(link, "Activează cu 20% reducere")}
<p style="margin:0;font-size:14px;color:#c9c9c1">Codul se pune singur. Dacă nu apare, scrie ${REDUCERE_COD} la „Adaugă cod promoțional” pe pagina de plată.</p>`,
    email,
  );
  const text = `Ai rămas la un pas.\n\nPrima lună de Fulger e cu 20% mai puțin: ${nou} în loc de ${vechi}.\nCodul tău: ${REDUCERE_COD}\n\nActivează aici: ${link}\n\nCodul se pune singur. Dacă nu apare, scrie ${REDUCERE_COD} la „Adaugă cod promoțional” pe pagina de plată.`;
  return send(email, "Ți-am ținut locul. Ai 20% reducere", html, text);
}

export function giftEmail(email: string, link: string, until: number, minute: number, cuParola = true) {
  // contul făcut cu Google sau Apple n-are parolă: nu-i cerem una
  const intri = cuParola ? "și parola ta" : "la fel ca prima dată, cu Google sau Apple";
  const ora = new Date(until).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" });
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Ți-am deschis Fulger.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Ai acces complet, gratis, ${minute} de minute. Scrie-i, sună-l, lasă-l să-ți scrie singur.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;border:1.5px dashed #C6FF4A;border-radius:16px"><tr><td align="center" style="padding:14px">
<div style="font-size:40px;line-height:1;font-weight:700;color:#C6FF4A">${minute}:00</div>
<div style="font-size:13px;color:#9a9a92;margin-top:4px">pornește de acum, până la ${ora}</div>
</td></tr></table>
${button(link, "Intră acum")}
<p style="margin:0;font-size:13px;color:#77776f">Te loghezi cu ${esc(email)} ${intri}.</p>`,
    email,
  );
  const text = `Ți-am deschis Fulger.\n\nAi acces complet, gratis, ${minute} de minute, până la ${ora}.\n\nIntră acum: ${link}\n\nTe loghezi cu ${email} ${intri}.`;
  return send(email, `Ai ${minute} de minute de Fulger, din partea noastră`, html, text);
}

// ---------- Retragerea din contract ----------

const CONTACT = "contact@fulger.app";
const rand = (k: string, v: string, verde = false) =>
  `<tr><td style="padding:10px 0;border-top:1px solid #262624;color:#a3a39c;font-size:14.5px">${esc(k)}</td><td align="right" style="padding:10px 0 10px 16px;border-top:1px solid #262624;font-size:14.5px;font-weight:${verde ? 700 : 500};color:${verde ? "#C6FF4A" : "#F2F2EE"}">${esc(v)}</td></tr>`;

/** Confirmarea cerută de lege: ce a declarat, data și ora la care am primit. Rândurile și încheierea se schimbă după caz. */
async function confirmare(r: Retragere, randuri: [string, string, boolean?][], incheiere: string) {
  const t = r.en
    ? {
        subiect: "We've received your withdrawal from the contract",
        salut: `Hi ${r.nume.split(" ")[0]}. We received your statement on `,
        cand: `${dataText(r.cand, true)}, at ${oraText(r.cand, true)}`,
        nu: "You didn't ask for this? Write to us at ",
      }
    : {
        subiect: "Am primit retragerea ta din contract",
        salut: `Salut, ${r.nume.split(" ")[0]}. Am primit declarația ta pe `,
        cand: `${dataText(r.cand)}, la ora ${oraText(r.cand)}`,
        nu: "Nu ai cerut tu asta? Scrie-ne la ",
      };
  const spus = declaratia(r.abonament, r.pornit, r.en);
  const html = frame(
    `<p style="margin:0 0 16px">${esc(t.salut)}<b>${esc(t.cand)}</b>:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr><td style="padding:14px 16px;background:#1B1B1A;border-radius:14px">${esc(spus)}</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px">${randuri.map(([k, v, g]) => rand(k, v, g)).join("")}</table>
<p style="margin:0 0 16px;font-size:14.5px;color:#cfcfc8">${esc(incheiere)}</p>
<p style="margin:0;font-size:13px;color:#a3a39c">${esc(t.nu)}<a href="mailto:${CONTACT}" style="color:#C6FF4A">${CONTACT}</a>.</p>`,
    "",
  );
  const text = `${t.salut}${t.cand}:\n\n${spus}\n\n${randuri.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${incheiere}\n\n${t.nu}${CONTACT}.`;
  const ok = await send(r.email, t.subiect, html, text);
  // confirmarea a cerut-o pe altă adresă: o primește și adresa contului, ca omul să afle dacă n-a fost el
  if (ok && r.stare !== "verificare" && r.cont !== r.email) await send(r.cont, t.subiect, html, text).catch((err) => console.error("Email retragere, adresa contului:", err));
  return ok;
}

/** Retragerea făcută din cont: declarația, banii și până când ajung. */
export function retragereEmail(r: Retragere) {
  const bani = (n: number) => baniText(n, r.moneda, r.en);
  const pana = dataText(termenBani(r.cand), r.en);
  return confirmare(
    r,
    r.en
      ? [["Name", r.nume], ["Account", r.cont], ["You paid", bani(r.platit)], [zileText(r.zile, r.din, true), `− ${bani(r.folosit)}`], ["You get back", bani(r.inapoi), true]]
      : [["Nume", r.nume], ["Contul", r.cont], ["Ai plătit", bani(r.platit)], [zileText(r.zile, r.din), `− ${bani(r.folosit)}`], ["Primești înapoi", bani(r.inapoi), true]],
    r.inapoi > 0
      ? r.en
        ? `The money reaches the same card by ${pana} at the latest. There's nothing else you need to do.`
        : `Banii ajung pe același card cel târziu pe ${pana}. Nu mai ai nimic de făcut.`
      : r.en
        ? "There's nothing else you need to do."
        : "Nu mai ai nimic de făcut.",
  );
}

/** Cererea de pe pagina fără cont: confirmăm primirea, fără să spunem dacă există contul. */
export function cerereEmail(r: Retragere) {
  const pana = dataText(termenBani(r.cand), r.en);
  return confirmare(
    r,
    r.en
      ? [["Name", r.nume], ["Account email", r.cont], ["Subscription", numeAbonament(r.abonament)]]
      : [["Nume", r.nume], ["Emailul contului", r.cont], ["Abonamentul", numeAbonament(r.abonament)]],
    r.en
      ? `We're checking the details and we'll write back. If you're within 14 days of your first payment, the money reaches the same card by ${pana} at the latest, minus the days used.`
      : `Verificăm datele și îți scriem. Dacă ești în cele 14 zile de la prima plată, banii ajung pe același card cel târziu pe ${pana}, mai puțin zilele folosite.`,
  );
}

/** Pentru proprietar: o retragere făcută, o cerere de verificat sau una la care ceva nu merge. */
export function anuntRetragere(r: Retragere, renunt: boolean, invitatDe: string) {
  const pana = dataText(termenBani(r.cand));
  const facut = !r.inapoi
    ? "Abonamentul s-a oprit. Nu era nimic de dat înapoi."
    : r.plati.some((p) => p.refund === "manual")
      ? "Abonamentul s-a oprit. Banii dați de tine din Stripe au fost socotiți, nu s-au trimis încă o dată."
      : "Abonamentul s-a oprit și banii au plecat automat.";
  const [subiect, ce] = r.eroare
    ? ["Retragere: ceva nu merge", renunt ? "Am încercat de mai multe ori și nu mai încerc singur. Intră în admin și apasă „Încearcă din nou” sau rezolvă de mână din Stripe, apoi apasă „Am rezolvat altfel”." : "Mai încerc singur. Dacă nu reușesc, îți scriu din nou."]
    : r.stare === "verificare"
      ? ["Cerere de retragere de verificat", `A venit de pe pagina fără cont, unde oricine poate scrie emailul altcuiva. Scrie-i la ${r.cont} și, după ce îți răspunde că el a cerut, confirm-o din admin: banii se calculează și pleacă singuri.`]
      : ["Retragere din contract", `${facut} ${invitatDe ? `Un singur lucru de văzut: ${invitatDe} a primit o lună pe noi pentru că l-a invitat. Dacă vrei să o iei înapoi, o scoți din Stripe, la soldul clientului, sau din admin, la accesul cadou.` : "Nu ai nimic de făcut."}`];
  const randuri: [string, string][] = [
    ["Contul", r.cont],
    ["Nume", r.nume],
    ["Trimisă pe", `${dataText(r.cand)}, ${oraText(r.cand)}`],
    ["Abonament", numeAbonament(r.abonament)],
    ...(r.stare === "verificare" ? [] : ([["A plătit", baniText(r.platit, r.moneda)], ["Primește înapoi", baniText(r.inapoi, r.moneda)]] as [string, string][])),
    ["Banii trebuie să ajungă până pe", pana],
    ...(r.eroare ? ([["Ce nu merge", r.eroare]] as [string, string][]) : []),
    ...(invitatDe ? ([["Invitat de", `${invitatDe} (a primit o lună pe noi pentru el)`]] as [string, string][]) : []),
  ];
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:22px;line-height:1.2;color:#F2F2EE">${subiect}</h1>
<p style="margin:0 0 14px;color:#c9c9c1">${ce}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${randuri.map(([k, v]) => rand(k, v)).join("")}</table>
${button("https://www.fulger.app/admin", "Deschide admin")}`,
    "",
  );
  return send(CONTACT, `${subiect}: ${r.cont}`, html, `${subiect}\n\n${ce}\n\n${randuri.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nhttps://www.fulger.app/admin`);
}
