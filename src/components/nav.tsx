"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const items = [
  { href: "/", label: "Azi" },
  { href: "/aprobari", label: "Aprobări" },
  { href: "/asistent", label: "Asistent" },
  { href: "/lucrari", label: "Lucrări" },
  { href: "/clienti", label: "Clienți" },
  { href: "/facturi", label: "Facturi" },
  { href: "/rutine", label: "Rutine" },
] as const;

export function Nav({ badges }: { badges?: Partial<Record<string, ReactNode>> }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {items.map((it) => {
        const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
              active ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
            }`}
          >
            {it.label}
            {badges?.[it.href]}
          </Link>
        );
      })}
    </nav>
  );
}
