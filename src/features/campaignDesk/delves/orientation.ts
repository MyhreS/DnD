import { createContext } from "react";
import type { Plan } from "./model";
export const Bearing = createContext(0);
export function north(p: Plan) {
  const compass = p.drawing?.objects.find((o) => /^compass\b/i.test(o.name));
  return compass
    ? (Math.round(
        (Math.atan2(compass.matrix[1], compass.matrix[0]) * 2) / Math.PI,
      ) +
        4) %
        4
    : 0;
}
export function unturn(x: number, y: number, q: number): [number, number] {
  switch (q) {
    case 1:
      return [y, -x];
    case 2:
      return [-x, -y];
    case 3:
      return [-y, x];
    default:
      return [x, y];
  }
}
export function localPoint(x: number, y: number, r: DOMRect, q: number) {
  const [dx, dy] = unturn(
    x - r.left - r.width / 2,
    y - r.top - r.height / 2,
    q,
  );
  const width = q % 2 ? r.height : r.width;
  return [dx / width, dy / width];
}
