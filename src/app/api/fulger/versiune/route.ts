import { connection } from "next/server";
import { DOWNLOAD, lansari } from "@/lib/lansari";

/**
 * Ce e nou acum: versiunea site-ului (commit-ul de pe server și numărul, ex. 0.2.6), ultimele
 * aplicații de telefon publicate și cea mai veche aplicație care încă merge. Site-ul se
 * reîncarcă singur când e mai nou; aplicațiile arată „E o versiune nouă” când a apărut alta.
 */
const MIN_APP = 8; // mărește doar când o schimbare are nevoie de aplicația nativă nouă

export async function GET() {
  await connection();
  const aplicatii = await lansari().catch(() => null);
  return Response.json(
    {
      site: process.env.NEXT_PUBLIC_FULGER_VERSIUNE ?? "local",
      ver: process.env.NEXT_PUBLIC_FULGER_VER ?? "",
      model: process.env.NEXT_PUBLIC_FULGER_MODEL ?? "",
      minApp: MIN_APP,
      aplicatii,
      descarca: DOWNLOAD,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
