import { DOWNLOAD } from "@/lib/lansari";

// Aplicația de Android, servită de pe adresa lui Fulger (fulger.app/descarca și /descarca/android).
// Dă aplicația nativă (AN); se instalează lângă cea veche (alt nume în telefon), nu peste ea.
// Fișierul vine mereu din ultima versiune construită; omul nu vede de unde.
export async function GET() {
  const res = await fetch(DOWNLOAD.nativAndroid, { redirect: "follow", cache: "no-store" }).catch(() => null);
  if (!res?.ok || !res.body) return new Response("Aplicația nu e disponibilă acum. Mai încearcă puțin.", { status: 503 });
  const headers = new Headers({
    "content-type": "application/vnd.android.package-archive",
    "content-disposition": 'attachment; filename="Fulger.apk"',
    "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
  });
  const len = res.headers.get("content-length");
  if (len) headers.set("content-length", len);
  return new Response(res.body, { headers });
}
