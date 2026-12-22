import "server-only";
import { stareaApple } from "./apple-plati";
import { appStore } from "./app-store";
import { dinIPhone, sessionEmail } from "./auth";
import { findUser } from "./conturi";
import { preturiText } from "./preturi";

/** Ce știe Fulger despre prețuri pentru omul ăsta: după aplicația din care scrie și după unde și-a luat abonamentul. */
export async function preturiPentru(headers: Headers): Promise<string> {
  const iphone = dinIPhone(headers);
  const email = (await sessionEmail(headers).catch(() => null))?.toLowerCase();
  const [apple, u, store] = await Promise.all([
    email ? stareaApple(email).catch(() => null) : null,
    email ? findUser(email).catch(() => null) : null,
    iphone ? null : appStore().catch(() => null),
  ]);
  const acum = Date.now();
  const luat = apple && apple.pana > acum ? "app-store" : u?.stripe_sub && u.paid_until > acum ? "site" : null;
  return preturiText({ iphone, luat, publicata: !!store });
}
