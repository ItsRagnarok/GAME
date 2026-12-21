import { dinNotificare } from "@/lib/apple-plati";

// Notificările serverului App Store (versiunea 2): reînnoiri, opriri, bani dați înapoi.
// Adresa se pune în App Store Connect, la aplicație: App Information → App Store Server Notifications.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { signedPayload?: unknown } | null;
  const p = typeof body?.signedPayload === "string" ? body.signedPayload : "";
  if (!p) return new Response("lipsă", { status: 400 });
  const ok = await dinNotificare(p).catch(() => false);
  // Apple reîncearcă dacă nu primește 200: refuzăm doar ce nu se poate verifica.
  return new Response(ok ? "ok" : "neverificat", { status: ok ? 200 : 400 });
}
