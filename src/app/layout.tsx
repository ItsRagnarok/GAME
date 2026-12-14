import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { Nav } from "@/components/nav";
import { FIRM_NAME } from "@/lib/config";
import { hasSupabase, readSnapshot } from "@/lib/store";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Calfa · asistentul firmei de instalații",
  description: "Prototip: asistent AI în română pentru firme de instalații.",
};

// Asistentul (chat și rutine) poate lucra până la un minut sau două.
export const maxDuration = 120;

async function PendingBadge() {
  const s = await readSnapshot();
  const n = s.drafts.filter((d) => d.status === "in_asteptare").length;
  if (!n) return null;
  return (
    <span className="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-stone-900">{n}</span>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-stone-50 font-sans text-stone-800">
        <div className="mx-auto flex min-h-screen max-w-7xl flex-col md:flex-row">
          <aside className="border-b border-stone-200 p-4 md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0">
            <div className="mb-4 flex items-center gap-2 md:mb-6">
              <span className="grid size-8 place-items-center rounded-lg bg-amber-400 text-lg font-bold text-stone-900">
                C
              </span>
              <div className="leading-tight">
                <p className="font-semibold text-stone-900">Calfa</p>
                <p className="text-xs text-stone-500">{FIRM_NAME}</p>
              </div>
            </div>
            <Nav
              badges={{
                "/aprobari": (
                  <Suspense fallback={null}>
                    <PendingBadge />
                  </Suspense>
                ),
              }}
            />
            {!hasSupabase() && (
              <p className="mt-6 hidden rounded-lg bg-amber-50 p-3 text-xs text-amber-800 md:block">
                Mod demo: date fictive, păstrate doar în memorie. Se resetează la repornirea serverului.
              </p>
            )}
          </aside>
          <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
