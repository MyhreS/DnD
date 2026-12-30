// watchWorlds is newest first. Prefer the original imported library over blank
// test worlds. Use a stable tie-breaker for worlds created at the same time.
export function catalogueWorld(rows: readonly { id: string; imported: boolean }[]) {
  return [...rows].reverse().find(row => row.imported)?.id ?? rows.at(-1)?.id;
}
