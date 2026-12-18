import type { AbilityKey } from "@/types";

// These six signs repeat in the two chapters, point buy and training.
const marks: Record<AbilityKey, string> = {
  str: "M5 21l4-7 4 5 9-1 1-6-4-2 1-6 12 1 6 12-1 12-9 12-13-2-10-7zM15 29c3-7 9-8 14-4M8 30l7 3 10-1 6-4M20 9l9 2 3-5M8 18l4 7",
  dex: "M8 40 39 9M29 6l13-2-2 13M17 7c1 9 11 21 24 24M17 7q5 26 24 24M17 7 8 40l33-9M6 35l6-6 1 6-6 6zM21 18l9 9",
  con: "M24 4c4 4 11 6 17 7v10q-1 15-17 23Q8 36 7 21V11q11-2 17-7zM13 19h5l3-6 5 16 3-10h6M12 25l4 6 8 6 8-6 4-6",
  int: "M4 9q10-2 20 4 10-6 20-4v28q-10-2-20 4-10-6-20-4zM24 13v28M9 16l10 3m-10 3 10 3m-10 3 10 3M34 15l2 7 5 2-5 2-2 7-2-7-5-2 5-2z",
  wis: "M3 24Q24 1 45 24 24 47 3 24ZM24 6V2m-8 8-4-6m20 6 4-6M12 35l-5 5m29-5 5 5M24 36v10M15 24a9 9 0 1 0 18 0 9 9 0 1 0-18 0M24 18l3 6-3 6-3-6z",
  cha: "M6 7q18 8 36 0l-3 20q-4 10-15 16Q13 37 9 27zM12 18q5-2 9 4-6 2-9-4zm24 0q-5-2-9 4 6 2 9-4zM18 31q6 3 12 0M24 13l-2 14 4 1M16 5l8 3 8-3",
};

export function AbilityMark({ ability }: { ability: AbilityKey }) {
  return <svg className="ability-mark" viewBox="0 0 48 48" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={marks[ability]} />
  </svg>;
}
