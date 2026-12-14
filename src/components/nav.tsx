"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

const items = [
  { href: "/", label: "Agenți", match: (p: string) => p === "/" || p.startsWith("/agenti") },
  { href: "/inbox", label: "Inbox", match: (p: string) => p.startsWith("/inbox") },
  { href: "/fulger", label: "⚡ Fulger", match: (p: string) => p.startsWith("/fulger") },
] as const;

type Badges = Partial<Record<string, ReactNode>>;

/** Pe rutele dinamice, calea e cunoscută doar la cerere: până atunci, meniul apare fără element activ. */
export function Nav({ badges }: { badges?: Badges }) {
  return (
    <Suspense fallback={<Links path="" badges={badges} />}>
      <CurrentLinks badges={badges} />
    </Suspense>
  );
}

function CurrentLinks({ badges }: { badges?: Badges }) {
  return <Links path={usePathname()} badges={badges} />;
}

function Links({ path, badges }: { path: string; badges?: Badges }) {
  return (
    <nav className="flex gap-1 md:flex-col">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
            it.match(path) ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
          }`}
        >
          {it.label}
          {badges?.[it.href]}
        </Link>
      ))}
    </nav>
  );
}
