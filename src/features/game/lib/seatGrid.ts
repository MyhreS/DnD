// Keep the original share indices when cropping. The black margin is local.
export function seatGrid(cells: number[]) {
  const xs = [12],
    ys = [12];
  for (const cell of cells) {
    xs.push(cell % 25);
    ys.push(Math.floor(cell / 25));
  }
  const span = (a: number[]) => Math.max(...a) - Math.min(...a) + 1;
  const side = Math.min(25, Math.max(7, span(xs) + 2, span(ys) + 2));
  const start = (a: number[]) =>
    Math.max(
      0,
      Math.min(25 - side, Math.min(...a) - Math.floor((side - span(a)) / 2)),
    );
  const left = start(xs),
    top = start(ys);
  return {
    side,
    indices: Array.from(
      { length: side * side },
      (_, i) => (top + Math.floor(i / side)) * 25 + left + (i % side),
    ),
  };
}
