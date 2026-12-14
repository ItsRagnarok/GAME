import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Card({
  title,
  count,
  children,
  className = "",
}: {
  title?: ReactNode;
  count?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white ${className}`}>
      {title && (
        <h2 className="flex items-center gap-2 border-b border-stone-100 px-4 py-3 text-sm font-semibold text-stone-800">
          {title}
          {count !== undefined && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
              {count}
            </span>
          )}
        </h2>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

const tones = {
  stone: "bg-stone-100 text-stone-700",
  amber: "bg-amber-100 text-amber-800",
  green: "bg-emerald-100 text-emerald-800",
  red: "bg-red-100 text-red-700",
  blue: "bg-sky-100 text-sky-800",
} as const;

export type Tone = keyof typeof tones;

export function Badge({ tone = "stone", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-stone-400">{children}</p>;
}

export function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Se încarcă">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-xl bg-stone-200/60" />
      ))}
    </div>
  );
}

export const button = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50",
  ghost:
    "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50",
};

const AVATAR: Record<string, string> = {
  amber: "bg-amber-400 text-stone-900",
  sky: "bg-sky-500 text-white",
  emerald: "bg-emerald-500 text-white",
  rose: "bg-rose-500 text-white",
  violet: "bg-violet-500 text-white",
  stone: "bg-stone-700 text-white",
};

export function Avatar({ name, color, size = "md" }: { name: string; color: string; size?: "sm" | "md" | "lg" }) {
  const sz = { sm: "size-7 text-xs", md: "size-10 text-base", lg: "size-12 text-lg" }[size];
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl font-semibold ${sz} ${AVATAR[color] ?? AVATAR.stone}`}>
      {(name.trim()[0] ?? "A").toUpperCase()}
    </span>
  );
}
