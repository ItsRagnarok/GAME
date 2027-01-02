import { after } from "next/server";
import { paidUntilFor } from "@/lib/abonament";
import { emailAllowed } from "@/lib/auth";
import { loadChogni, PROGRAMAT_PE, runChogni, saveChogni, scheduleChogni } from "@/lib/chogni";
import { strangeFapte } from "@/lib/fapte";
import { originOf, verifyQstash } from "@/lib/push";

export const maxDuration = 120;

/** Chemat de QStash zilnic, la ora aleasă. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let account = "";
  try {
    account = String(JSON.parse(raw)?.account ?? "");
  } catch {}
  if (!account) return new Response("ok");
  const s = await loadChogni(account);
  if (!s.on) return new Response("oprit");
  // contul nu e plătit: oprim doar trezirile. Alegerea omului rămâne, iar la prima vizită după plată Chogni pornește iar singur.
  if (account !== "eu" && !emailAllowed(account) && (await paidUntilFor(account).catch(() => 1)) <= Date.now()) {
    await scheduleChogni(account, { ...s, on: false }, "").catch(() => {});
    await saveChogni(account, { ...s, programat: false, programatPe: undefined });
    return new Response("neplătit");
  }
  // programată pe domeniul vechi: o mutăm pe adresa nouă (același id, deci o înlocuiește)
  if (!s.programat) {
    await scheduleChogni(account, s, `${originOf(request)}/api/fulger/chogni/trezire`)
      .then(() => saveChogni(account, { ...s, programat: true, programatPe: PROGRAMAT_PE }))
      .catch((err) => console.error("Chogni reprogramare:", err));
  }
  // și ce s-a spus la telefon ajunge la „Ce știe despre tine”
  after(() => strangeFapte(account));
  const d = await runChogni(account, originOf(request), { push: true });
  return new Response(d.motiv);
}
