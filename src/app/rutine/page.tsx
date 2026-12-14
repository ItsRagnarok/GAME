import { Suspense } from "react";
import { createRoutine, toggleRoutine } from "@/app/actions";
import { Badge, Card, Loading, PageHeader, button } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { readSnapshot } from "@/lib/store";
import { RoutineRunner } from "./routine-runner";

export default function RoutinesPage() {
  return (
    <>
      <PageHeader
        title="Rutine"
        subtitle="Instrucțiuni permanente, în cuvintele tale, pe care asistentul le urmează după un program."
      />
      <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Prototip: rutinele rulează deocamdată doar cu butonul „Rulează acum”. Rularea automată după program vine în
        etapa următoare.
      </p>
      <Suspense fallback={<Loading />}>
        <Routines />
      </Suspense>
      <Card title="Rutină nouă" className="mt-6">
        <form action={createRoutine} className="grid gap-3 md:grid-cols-3">
          <input
            name="title"
            required
            placeholder="Nume, de ex. „Mulțumiri după lucrare”"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            name="schedule"
            placeholder="Când, de ex. „Vineri, 16:00”"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <textarea
            name="instruction"
            required
            rows={3}
            placeholder="Ce să facă, de ex. „Pentru lucrările finalizate săptămâna asta, pregătește un mesaj de mulțumire și roagă clientul de o recenzie.”"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm md:col-span-3"
          />
          <div>
            <button className={button.primary}>Adaugă rutina</button>
          </div>
        </form>
      </Card>
    </>
  );
}

async function Routines() {
  const s = await readSnapshot();
  return (
    <div className="space-y-4">
      {s.routines.map((r) => (
        <article key={r.id} className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-stone-900">{r.title}</p>
            <Badge tone="blue">{r.schedule}</Badge>
            <Badge tone={r.enabled ? "green" : "stone"}>{r.enabled ? "Activă" : "Oprită"}</Badge>
            <form action={toggleRoutine} className="ml-auto">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="enabled" value={String(!r.enabled)} />
              <button className={button.ghost}>{r.enabled ? "Oprește" : "Pornește"}</button>
            </form>
          </div>
          <p className="mt-2 text-sm text-stone-600">„{r.instruction}”</p>
          <p className="mt-2 text-xs text-stone-400">
            {r.last_run_at ? `Ultima rulare: ${fmtDateTime(r.last_run_at)}` : "Nu a rulat încă."}
          </p>
          {r.last_result && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-stone-500">Rezultatul ultimei rulări</summary>
              <p className="mt-2 whitespace-pre-line rounded-lg bg-stone-50 p-3 text-stone-700">{r.last_result}</p>
            </details>
          )}
          <div className="mt-3">
            <RoutineRunner id={r.id} />
          </div>
        </article>
      ))}
    </div>
  );
}
