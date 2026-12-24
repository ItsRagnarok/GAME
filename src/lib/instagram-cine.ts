import "server-only";
import { accountOf, sessionEmail } from "./auth";
import { isPro } from "./conturi";
import { instaPermis } from "./instagram";

/** Contul celui care cere, dacă are voie la postări. */
export const cinePosteaza = async (r: Request): Promise<string | null> => {
  const [account, me] = await Promise.all([accountOf(r.headers), sessionEmail(r.headers)]);
  return me && instaPermis(account, account !== "eu" && (await isPro(me))) ? account : null;
};
