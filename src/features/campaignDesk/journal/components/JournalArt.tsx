import { useId } from "react";
import type { EntryKind } from "../lib/entries";

const marks = {
  plan: "M5 3h15v18H5zM9 3v18M12 8h5m-5 4h5m-5 4h3M3 7h3m-3 5h3m-3 5h3",
  scene: "M3 20v-16h18v16M3 5q9 0 9 7 0-7 9-7M3 14q7-1 9-8 2 7 9 8M3 14q4 1 5 6H3m18-6q-4 1-5 6h5M8 20h8",
  npc: "M3 20l1-6 3-2Q5 5 12 2q7 3 5 10l3 2 1 6M8 10q4-5 8 0-1 6-4 6t-4-6ZM6 15l6 6 6-6",
  location: "M2 21h20M4 20V9L7 3l3 6v3h4V9l3-6 3 6v11M4 9h6m4 0h6M9 20v-3l3-2 3 2v3M7 3V1m10 2V1",
  lore: "M2 12Q12 1 22 12 12 23 2 12ZM12 8a4 4 0 1 0 .01 0M12 2v2m0 16v2m7-17-2 2M5 5l2 2m-2 12 2-2m10 0 2 2",
  note: "M3 21 17 7M6 16C5 8 12 4 21 3l-1 6-5 2 3 1q-3 6-12 4Zm5 4h10",
  pin: "M14 3l7 7-3 1-4 4-1 5-9-9 5-1 4-4zM8.5 15.5 3 21",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  handout: "M5 19V5a2 2 0 0 0-4 0v3h4M3 3h14q2 0 2 2v11M7 21h14q2 0 2-2v-2H9v2a2 2 0 0 1-4 0M9 8h6m-6 4h4",
  import: "M3 15v5h18v-5M12 3v12m-5-5 5 5 5-5",
  export: "M3 15v5h18v-5M12 15V3M7 8l5-5 5 5",
  screen: "M2 4h20v13H2zM12 17v3m-5 0h10",
  back: "M14 4l-8 8 8 8",
  next: "M10 4l8 8-8 8",
  plus: "M5 12h14M12 5v14",
} satisfies Record<EntryKind | string, string>;

export function Mark({ name }: { name: keyof typeof marks }) {
  return (
    <svg className="cj-mark" width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={marks[name]} />
    </svg>
  );
}

/** Engraved frontispiece for an empty journal. */
export function Inkwell() {
  const brass = useId();
  const ink = useId();
  return (
    <svg className="cj-inkwell" viewBox="0 0 270 171" fill="none" stroke="currentColor" strokeLinejoin="round" aria-hidden="true">
      <defs>
        <linearGradient id={brass} x2="1" y2=".25">
          <stop stopColor="#85502b" /><stop offset=".34" stopColor="#ffdea4" />
          <stop offset=".7" stopColor="#bc854d" /><stop offset="1" stopColor="#ffebbb" />
        </linearGradient>
        <linearGradient id={ink} x2=".8" y2="1">
          <stop stopColor="#a54836" /><stop offset=".32" stopColor="#52171a" />
          <stop offset=".68" stopColor="#1d0e13" /><stop offset="1" stopColor="#711f21" />
        </linearGradient>
      </defs>
      <g opacity=".6">
        <path d="M39 141A96 96 0 0 1 231 141M54 141A81 81 0 0 1 216 141M59 141A76 76 0 0 1 211 141M22 144h226" />
        <path d="M95 62 83 38l24 16m-18 6-5-20 15 14M60 102 29 91l34 2m-4 5-26-6 27 2M68 78 45 54l31 14M65 71 48 56l21 12" />
        <path d="M26 138h51m120 0h47M85 151h116m-148-2h22m139 0h12M68 114l14 1-14 2m128-2 22 1-25 2M122 33l5 28" />
        <circle cx="54" cy="47" r="2" /><circle cx="208" cy="78" r="3" />
      </g>
      <g fill={'url(#' + brass + ')'}>
        <path d="M84 67l2.4 11L96 81l-9.6 2.5L84 94l-2.4-10.5L72 81l9.6-3zM129 9l2 16 7 2-7 2-2 13-2-13-7-2 7-2zM226 67l2 9 8 2-8 2-2 9-2-9-7-2 7-2z" />
      </g>
      <g stroke={'url(#' + brass + ')'} strokeWidth="1.35">
        <path fill="#211617" d="M113 103V88h36v15l18 12-3 25-8 5h-50l-8-5-3-25z" />
        <path fill={'url(#' + ink + ')'} d="M117 102v-8h28v8l18 15-3 21-6 4h-46l-6-4-3-21z" />
        <path d="M96 115q36 6 70 0m-65 22q30 6 61 0m-54-24 8-8m37 9-7-9m-42 17 2 11m3-9 1 5" />
        <ellipse fill="#150e0f" cx="131" cy="88" rx="21" ry="4" />
        <path d="M110 88v6q21 7 42 0v-6m-38 12q17 5 34 0" />
        <path fill="#0c0c11" d="m131 105 17 19-17 20-17-20z" />
        <path fill="#a33025" d="M131 112q-13 17 0 21 13-4 0-21Z" />
        <path d="M131 117v12m-4-6h8M121 124h-4m28 0h-4" />
        <path fill="#151316" d="M131 89q9-12 15-35l2 8q9-29 26-38l-3 7q13-14 41-26l-12 28-9 6 7-1q-7 13-22 17l8 1q-11 12-23 14l3 1q-14 2-33 18Z" />
        <path strokeWidth="2.6" d="M130 89q27-42 78-80" />
        <path d="m142 74 8-22m-3 16 7-23m-1 17 9-25m-5 20 10-27m-5 22 10-19m-4 13 12-22m-7 18 12-21m-6 16 11-19m-4 13 11-17m-49 56 16-5m-10 0 22-7m-18 1 14-5m-9 0 25-11m-20 6 21-10m-13 2 23-13m-15 6 17-10m-10 4 13-9" opacity=".82" />
      </g>
      <path d="M82 156h38l11 8 11-8h38m-60 0 11 2 11-2" />
    </svg>
  );
}
