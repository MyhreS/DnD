import { useId } from "react";

/** The bestiary's engraved stag skull. Reuse the same mark at the head of a record. */
export function BeastMark() {
  const side = useId();
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" className="bestiary-mark"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="100" cy="79" r="64" opacity=".36" />
      <path d="M42 80a58 58 0 0 1 116 0M58 119a58 58 0 0 0 84 0" opacity=".56" />
      <path d="M100 5v28M93 17l7-12 7 12-7 11ZM53 83H9l9 5 10-5-10-5-9 5m138 0h44l-9 5-10-5 10-5 9 5" />
      <g id={side}>
        <path d="M83 71C70 53 46 57 45 22q-6 11-3 22C32 38 25 27 21 13c-2 17 7 32 24 41L30 52l-19-9q8 13 32 16 19 3 28 19Z" fill="var(--bg)" />
        <path d="M68 60q-9-11-8-32l7 15q-2-20 7-32l-2 24 7-8-4 16q-1 9 12 20M32 39l15 13q13 4 21 11M49 45l4 8m17-12 3 12" />
        <path d="M100 47 90 55l-15 2 4 9-15-1 6 16 3 18 12 6 4 20 11 8" fill="var(--bg)" />
        <path d="M69 70q11 11 25 15l-3 16-8-4-7-9 14 5-10-9m1-18 9 5-4-11 8 6m-19 6 12 6m5 28 1 13 4 5m-9-21 2 7M74 99l8 13 5 3M65 85l-12 7 12 3-6 13 13-7" />
        <path d="M78 84q9 0 13 10-11 0-13-10Z" fill="currentColor" />
        <path d="M59 65 47 71l10 2-7 6 12-3M37 92l7 2 7 14m-4-16 3 6M99 141q-14-2-23-11l-10-17 11 12 7-1" />
      </g>
      <use href={`#${side}`} transform="translate(200) scale(-1 1)" />
      <path d="M100 33l4 10 12 3-12 3-4 10-4-10-12-3 12-3ZM100 61l6 14-6 15-6-15Z" />
      <path d="M100 66l3 9-3 9-3-9Z" fill="var(--blood)" />
      <path d="M100 93v21m-3-3 3-9 3 9m-7 10 4 6 4-6m-4 16 5 8-5 11-5-11Z" />
    </svg>
  );
}
