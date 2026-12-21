type Nav = { getState(): { routes: unknown[] } | undefined; reset(state: never): void };

/**
 * Golește stiva și lasă doar ecranul `ecran` (ca „înapoi” să nu ducă în ce era dedesubt).
 * Navigarea din expo-router ignoră în tăcere un reset parțial (fără `stale: false` și restul stării),
 * așa că pornim de la starea întreagă a navigatorului.
 */
export function doarEcranul(nav: unknown, ecran: string) {
  const n = nav as Nav;
  const s = n.getState();
  if (!s) return;
  n.reset({ ...s, index: 0, routes: [{ name: ecran }], stale: false } as never);
}
