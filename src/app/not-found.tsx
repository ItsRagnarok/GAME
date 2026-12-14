import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="text-sm font-medium text-stone-400">404</p>
        <h1 className="mt-1 text-xl font-semibold text-stone-900">Pagina nu există</h1>
        <p className="mt-2 text-sm text-stone-500">Poate agentul a fost șters sau nu mai e publicat.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-stone-700 underline">
          Înapoi la început
        </Link>
      </div>
    </main>
  );
}
