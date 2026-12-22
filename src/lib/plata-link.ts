import "server-only";
import { signLink } from "@/lib/auth";
import { lei } from "@/lib/preturi";
import { priceBani } from "@/lib/stripe";

/** Linkul din email spre plată: semnat, ca să deschidă plata contului ăluia chiar și pe alt telefon. */
export async function payLink(origin: string, email: string, reducere: boolean) {
  const r = reducere ? "1" : "0";
  const q = new URLSearchParams({ e: email, r, s: await signLink(`${email}|${r}`) });
  return `${origin}/api/plata/link?${q}`;
}

export const pretLei = (f: number) => lei(Math.round(priceBani() * f));
