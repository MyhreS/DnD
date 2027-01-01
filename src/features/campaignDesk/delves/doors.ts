import type { Door } from "./model";
export const doorNames = {
  open: "Unlocked · open",
  closed: "Unlocked · closed",
  locked: "Special lock",
  ordinary: "Key or lockpick",
  secret: "Secret",
  barricaded: "Barricaded",
  destroyed: "Destroyed",
};
export const doorStates = Object.keys(doorNames) as Door[3][];
export const doorInk = {
  open: "#61d478",
  closed: "#61d478",
  locked: "#299bff",
  ordinary: "#ef5147",
  secret: "#ff991d",
  barricaded: "#a57950",
  destroyed: "#69625a",
};
export function passable(state: Door[3]) {
  return state === "open" || state === "destroyed";
}
export function changeDoor(d: Door, state: Door[3]): Door {
  const next: Door = [d[0], d[1], d[2], state];
  const info = { ...d[4] };
  if (d[3] === "secret" || state === "secret") info.secret = true;
  if (
    state === "secret" &&
    d[3] !== "secret" &&
    d[3] !== "open" &&
    d[3] !== "destroyed"
  )
    info.underlying = d[3];
  if (Object.keys(info).length) next[4] = info;
  return next;
}

export function leverDoor(doors: Door[], link?: [number, number, boolean]) {
  if (!link) return;
  const matches = doors.filter(
    (d) => d[0] === link[0] && d[1] === link[1] && d[2] === link[2],
  );
  return matches.length === 1 ? matches[0] : undefined;
}
export function pullLever(doors: Door[], link?: [number, number, boolean]) {
  const d = leverDoor(doors, link);
  if (
    !d ||
    !["open", "closed", "secret"].includes(d[3]) ||
    (d[3] === "secret" && d[4]?.underlying && d[4].underlying !== "closed")
  )
    throw Error(
      "Check the linked door and its lock before operating this lever.",
    );
  return doors.map((entry) =>
    entry === d
      ? changeDoor(entry, d[3] === "open" ? "closed" : "open")
      : entry,
  );
}

export function swing(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.translate(x, y);
  ctx.rotate(-Math.PI * 0.39);
  ctx.translate(-x, -y);
}
