import "server-only";
import { REDUCERE_DUPA_MIN, welcomeEmail } from "./email";
import { payLink, pretLei } from "./plata-link";
import { publishLater } from "./push";
import { pretPanaCand } from "./stripe";

/**
 * Emailul de bun venit și, la 30 de minute, codul de reducere (dacă n-a plătit).
 * Cont făcut în aplicația de iPhone: doar bun venit, fără preț și fără link de plată (acolo plata e prin App Store).
 */
export async function trimiteBunVenit(origin: string, email: string, iphone: boolean) {
  if (iphone) return void (await welcomeEmail(email, "", "").catch((err) => console.error("Email bun venit:", err)));
  await welcomeEmail(email, await payLink(origin, email, false), pretLei(1), pretPanaCand()).catch((err) => console.error("Email bun venit:", err));
  await publishLater(`${origin}/api/cont/reducere`, { email }, REDUCERE_DUPA_MIN * 60).catch((err) => console.error("Programare reducere:", err));
}
