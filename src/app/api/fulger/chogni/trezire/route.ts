import { paidUntilFor } from "@/lib/abonament";
import { emailAllowed } from "@/lib/auth";
import { loadChogni, runChogni, saveChogni, scheduleChogni } from "@/lib/chogni";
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
  // contul nu mai e plătit: Chogni se oprește singur
  if (account !== "eu" && !emailAllowed(account) && (await paidUntilFor(account).catch(() => 1)) <= Date.now()) {
    await scheduleChogni(account, { ...s, on: false }, "").catch(() => {});
    await saveChogni(account, { ...s, on: false });
    return new Response("neplătit");
  }
  const d = await runChogni(account, originOf(request), { push: true });
  return new Response(d.motiv);
}
