import { connection } from "next/server";
import { appStore, versiuneAppStore } from "@/lib/app-store";
import { DOWNLOAD, lansari } from "@/lib/lansari";

/**
 * Ce e nou acum: versiunea site-ului (commit-ul de pe server și numărul, ex. 0.2.6), ultimele
 * aplicații de telefon publicate și cea mai veche aplicație care încă merge. Site-ul se
 * reîncarcă singur când e mai nou; aplicațiile arată „E o versiune nouă” când a apărut alta.
 */
const MIN_APP = 8; // mărește doar când o schimbare are nevoie de aplicația nativă nouă

export async function GET() {
  await connection();
  const [toate, iphone, publica] = await Promise.all([lansari().catch(() => null), appStore().catch(() => null), versiuneAppStore().catch(() => null)]);
  // Pe iPhone anunțăm o versiune nouă abia când e și în App Store: până atunci e doar în TestFlight (sau la Apple, la verificat)
  // și cine are aplicația publică n-ar avea de unde s-o ia.
  const aplicatii = toate && { ...toate, nativIos: toate.nativIos && toate.nativIos.ver === publica ? toate.nativIos : null };
  return Response.json(
    {
      site: process.env.NEXT_PUBLIC_FULGER_VERSIUNE ?? "local",
      ver: process.env.NEXT_PUBLIC_FULGER_VER ?? "",
      model: process.env.NEXT_PUBLIC_FULGER_MODEL ?? "",
      minApp: MIN_APP,
      aplicatii,
      descarca: DOWNLOAD,
      /** Adresa din App Store; null cât aplicația de iPhone nu e publicată („În curând” pe site). */
      appStore: iphone,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
