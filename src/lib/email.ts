import "server-only";
import nodemailer from "nodemailer";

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
  await mailer().sendMail({ from: { name: "Fulger", address: user() }, to, subject, html, text });
  return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const BOLT = (size: number) =>
  `<img src="https://www.fulger.app/fulger-192.png" width="${size}" height="${size}" alt="" style="display:block;border-radius:8px">`;

/** Cadrul comun: card închis, verde lime, ca aplicația. */
function frame(inner: string, email: string) {
  return `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:#f1f1ee">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f1ee"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0E0E0D;border-radius:18px">
<tr><td style="padding:28px 24px;font-family:Geist,Arial,Helvetica,sans-serif;color:#F2F2EE;font-size:15px;line-height:1.5">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:22px"><tr><td>${BOLT(28)}</td><td style="padding-left:10px;font-weight:700;font-size:18px;color:#F2F2EE">Fulger</td></tr></table>
${inner}
<p style="margin:18px 0 0;font-size:12px;line-height:1.45;color:#77776f">Ai primit emailul pentru că ți-ai făcut cont pe fulger.app cu ${esc(email)}.</p>
</td></tr></table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px"><tr><td align="center" style="background:#C6FF4A;border-radius:14px">
<a href="${esc(href)}" style="display:block;padding:14px;color:#0E0E0D;font-weight:700;font-size:16px;text-decoration:none">${label}</a></td></tr></table>`;

const li = (t: string) =>
  `<tr><td style="padding:9px 0;border-top:1px solid #232321;color:#e6e6df"><span style="color:#C6FF4A;font-weight:700">→</span>&nbsp; ${t}</td></tr>`;

/** „link” gol: cont făcut în aplicația de iPhone, unde plata e prin App Store (fără preț și fără link de plată aici). */
export function welcomeEmail(email: string, link: string, pret: string, pana = "") {
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Salut! Contul tău e gata.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Fulger îți răspunde pe loc și îți scrie și singur când tu taci. Vorbește ca un om, nu ca un robot.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">
${li("Răspunsuri imediate, pe telefon și pe calculator")}${li("Îți scrie el primul când e cazul")}${li("Poți să-l și suni, vorbește cu tine pe voce")}
</table>
${link ? button(link, `Activează contul · ${pret}/lună`) : `<p style="margin:0 0 14px">Deschide aplicația Fulger de pe telefon și continuă de acolo.</p>`}
${link && pana ? `<p style="margin:0 0 14px;font-size:14px;color:#c9c9c1">${pana}</p>` : ""}
<p style="margin:0;font-size:14px;color:#c9c9c1">Contul tău: ${esc(email)}.</p>`,
    email,
  );
  const text = `Salut! Contul tău Fulger e gata.\n\nFulger îți răspunde pe loc și îți scrie și singur când tu taci.\n\n${link ? `Activează contul (${pret}/lună): ${link}${pana ? `\n${pana}` : ""}` : "Deschide aplicația Fulger de pe telefon și continuă de acolo."}\n\nContul tău: ${email}.`;
  return send(email, "Bun venit în Fulger", html, text);
}

export function discountEmail(email: string, link: string, vechi: string, nou: string, pana = "") {
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Ai rămas la un pas.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Contul tău te așteaptă. Ca să-l încerci fără grijă, prima lună e cu 20% mai puțin.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;border:1.5px dashed #C6FF4A;border-radius:16px"><tr><td align="center" style="padding:16px">
<div style="font-size:13px;color:#9a9a92">Codul tău</div>
<div style="font-size:28px;letter-spacing:1px;font-weight:700;color:#C6FF4A;margin:2px 0">${REDUCERE_COD}</div>
<div style="font-size:15px"><s style="color:#77776f">${vechi}</s>&nbsp;&nbsp;<b style="font-size:22px;color:#F2F2EE">${nou}</b>&nbsp; <span style="color:#9a9a92;font-size:14px">prima lună</span></div>
</td></tr></table>
${button(link, "Activează cu 20% reducere")}
${pana ? `<p style="margin:0 0 14px;font-size:14px;color:#c9c9c1">${pana}</p>` : ""}
<p style="margin:0;font-size:14px;color:#c9c9c1">Codul se pune singur. Dacă nu apare, scrie ${REDUCERE_COD} la „Adaugă cod promoțional” pe pagina de plată.</p>`,
    email,
  );
  const text = `Ai rămas la un pas.\n\nPrima lună de Fulger e cu 20% mai puțin: ${nou} în loc de ${vechi}.${pana ? ` ${pana}` : ""}\nCodul tău: ${REDUCERE_COD}\n\nActivează aici: ${link}\n\nCodul se pune singur. Dacă nu apare, scrie ${REDUCERE_COD} la „Adaugă cod promoțional” pe pagina de plată.`;
  return send(email, "Ți-am ținut locul. Ai 20% reducere", html, text);
}

export function giftEmail(email: string, link: string, until: number, minute: number) {
  const ora = new Date(until).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" });
  const html = frame(
    `<h1 style="margin:0 0 10px;font-size:26px;line-height:1.1;color:#F2F2EE">Ți-am deschis Fulger.</h1>
<p style="margin:0 0 14px;color:#c9c9c1">Ai acces complet, gratis, ${minute} de minute. Scrie-i, sună-l, lasă-l să-ți scrie singur.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;border:1.5px dashed #C6FF4A;border-radius:16px"><tr><td align="center" style="padding:14px">
<div style="font-size:40px;line-height:1;font-weight:700;color:#C6FF4A">${minute}:00</div>
<div style="font-size:13px;color:#9a9a92;margin-top:4px">pornește de acum, până la ${ora}</div>
</td></tr></table>
${button(link, "Intră acum")}
<p style="margin:0;font-size:13px;color:#77776f">Te loghezi cu ${esc(email)} și parola ta.</p>`,
    email,
  );
  const text = `Ți-am deschis Fulger.\n\nAi acces complet, gratis, ${minute} de minute, până la ${ora}.\n\nIntră acum: ${link}\n\nTe loghezi cu ${email} și parola ta.`;
  return send(email, `Ai ${minute} de minute de Fulger, din partea noastră`, html, text);
}
