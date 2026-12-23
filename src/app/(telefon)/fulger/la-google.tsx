"use client";

import type { ReactNode } from "react";

export type FelLaGoogle = "gmail" | "trimite" | "calendar";
const adresa = (fel: FelLaGoogle, email?: string, chat?: boolean) => `/api/fulger/google/conecteaza?fel=${fel}${email ? `&email=${encodeURIComponent(email)}` : ""}${chat ? "&chat=1" : ""}`;

/** La fel ca linkul de mai jos, pentru un comutator. */
export async function mergiLaGoogle(fel: FelLaGoogle, email?: string) {
  const href = adresa(fel, email);
  if (!/FulgerApp\//.test(navigator.userAgent)) return void (location.href = href);
  const r = await fetch(`${href}&json=1`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
  if (r?.url) location.href = r.url;
}

/** Trimite la Google. În aplicația veche, Google se deschide în browserul telefonului (în aplicație Google nu dă voie). */
export function LaGoogle({ fel, email, chat, className, children }: { fel: FelLaGoogle; email?: string; /** După ce dă voie, se întoarce în chat. */ chat?: boolean; className: string; children: ReactNode }) {
  const href = adresa(fel, email, chat);
  return (
    <a
      href={href}
      onClick={async (e) => {
        if (!/FulgerApp\//.test(navigator.userAgent)) return;
        e.preventDefault();
        const r = await fetch(`${href}&json=1`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
        if (r?.url) location.href = r.url;
      }}
      className={className}
    >
      {children}
    </a>
  );
}
