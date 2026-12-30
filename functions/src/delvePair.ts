import { HttpsError } from "firebase-functions/v2/https";

type MapWrite = { id: string; prior: number; payload: string };
export function checkedPair(value: unknown): MapWrite[] {
  const invalid = () => new HttpsError("invalid-argument", "Invalid map transfer.");
  if (!Array.isArray(value) || value.length !== 2) throw invalid();
  for (const job of value) {
    if (typeof job?.id !== "string" || !/^[a-zA-Z0-9-]{1,90}$/.test(job.id)
      || !Number.isSafeInteger(job.prior) || job.prior < 0 || !Number.isSafeInteger(job.prior + 1)
      || typeof job.payload !== "string" || Buffer.byteLength(job.payload) > 800000) throw invalid();
    let plan;
    try { plan = JSON.parse(job.payload); } catch { throw invalid(); }
    if (!plan?.floor || !Array.isArray(plan.pieces) || !Array.isArray(plan.seen)) throw invalid();
  }
  if (value[0].id === value[1].id) throw invalid();
  return value;
}

// A retried pair can only acknowledge the exact previous transaction.
// Never replay half a transfer against a newer map.
export function pairStatus(jobs: MapWrite[], current: { revision: number; payload?: string }[]) {
  if (jobs.every((job, i) => current[i].revision === job.prior)) return "write";
  if (jobs.every((job, i) => current[i].revision === job.prior + 1 && current[i].payload === job.payload)) return "confirmed";
  throw new HttpsError("aborted", "A dungeon changed. Reload both maps before transferring.");
}
