import { connection } from "next/server";

/**
 * Cea mai nouă versiune a site-ului (cea de pe server acum) și cea mai veche aplicație
 * de telefon care încă merge. Aplicația se reîncarcă singură când site-ul e mai nou și
 * cere reinstalare doar dacă numărul ei e sub MIN_APP.
 */
const MIN_APP = 8; // mărește doar când o schimbare are nevoie de aplicația nativă nouă

export async function GET() {
  await connection();
  return Response.json(
    { site: process.env.NEXT_PUBLIC_FULGER_VERSIUNE ?? "local", minApp: MIN_APP },
    { headers: { "cache-control": "no-store" } },
  );
}
