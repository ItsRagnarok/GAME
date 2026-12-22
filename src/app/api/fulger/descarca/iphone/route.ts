import { connection } from "next/server";
import { appStore } from "@/lib/app-store";

// Aplicația de iPhone (fulger.app/descarca/iphone): în App Store, dacă e publicată; până atunci, înapoi pe site,
// la secțiunea de descărcare, unde scrie „În curând”.
export async function GET() {
  await connection();
  const unde = (await appStore().catch(() => null)) ?? "/?iphone=curand";
  return new Response(null, { status: 302, headers: { location: unde, "cache-control": "no-store" } });
}
