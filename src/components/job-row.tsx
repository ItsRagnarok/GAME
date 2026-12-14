import { JOB_CATEGORY_LABEL, JOB_STATUS_LABEL, fmtDateTime, fmtTime } from "@/lib/format";
import type { Client, Job, JobStatus } from "@/lib/types";
import { Badge, type Tone } from "./ui";

export const STATUS_TONE: Record<JobStatus, Tone> = {
  cerere_noua: "amber",
  programata: "blue",
  in_lucru: "blue",
  finalizata: "green",
  anulata: "stone",
};

export function JobRow({
  job,
  client,
  timeOnly = false,
}: {
  job: Job;
  client?: Client;
  timeOnly?: boolean;
}) {
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <div className={`${timeOnly ? "w-14" : "w-24"} shrink-0 text-sm font-semibold text-stone-900 tabular-nums`}>
        {job.scheduled_at ? (timeOnly ? fmtTime(job.scheduled_at) : fmtDateTime(job.scheduled_at)) : "—"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-stone-900">{job.title}</p>
        <p className="text-sm text-stone-500">
          {client?.name} · {job.address}
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <Badge tone={STATUS_TONE[job.status]}>{JOB_STATUS_LABEL[job.status]}</Badge>
          <Badge>{JOB_CATEGORY_LABEL[job.category]}</Badge>
          {job.technician && <Badge>Tehnician: {job.technician}</Badge>}
        </div>
      </div>
    </li>
  );
}
