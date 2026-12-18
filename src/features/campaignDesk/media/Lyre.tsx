import { useId } from "react";

/** An engraved lyre for the private listening area, in the journal's brass and ink. */
export function Lyre() {
  const bridge = useId();
  const arm = useId();
  return (
    <svg className="media-lyre" aria-hidden="true" viewBox="0 0 220 156" fill="none"
      stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
      <defs>
        <linearGradient id={bridge} x2="1" y2=".3">
          <stop stopColor="#8c5731" /><stop offset=".3" stopColor="#ffdf9e" />
          <stop offset=".65" stopColor="#ad7943" /><stop offset="1" stopColor="#ffdd9b" />
        </linearGradient>
      </defs>
      <g opacity=".54" strokeWidth="1">
        <circle cx="110" cy="77" r="66" /><circle cx="110" cy="77" r="61" />
        <path d="M8 77h38m128 0h38m-183-3 9-3 8 6-8 6-9-3m162-6-9-3-8 6 8 6 9-3M47 57 30 46l19 7m124 4 17-11-19 7M50 103l-19 9 17-14m122 5 19 9-17-14" />
        <path d="M69 27 53 11l12 20m86-4 16-16-12 20M64 124l-8 12 13-8m87-4 8 12-13-8M110 4v22M62 143h96m-68 6h40" />
      </g>
      <g stroke={`url(#${bridge})`}>
        <path d="M76 48h68v6H76zm10 5v50m8-50v54m8-54v58m8-58v61m8-61v58m8-58v54m8-54v50" />
        <g id={arm}>
          <path fill="#191316" d="M110 119C45 110 80 63 63 39q-7-9-4-17 7 12 20 13c13 3 11 19 1 18 8 22-13 48 30 53" />
          <path d="M110 113C54 103 88 62 65 33c21 15 5 44 14 58M67 39q13 4 13 14M86 91l3 7-6-3M66 65l4 8-5-2m0 9 5 6-6-2m7 11 6 4-6 1" />
          <circle cx="80" cy="45" r="3" />
        </g>
        <use href={`#${arm}`} transform="translate(220) scale(-1 1)" />
        <path fill="#211417" d="M85 119q25-16 50 0l-4 7H89zm8 8h34l8 7H85Z" />
        <path d="M90 120h40M94 37h32m-20 4h8M110 18l3 8 7 2-7 2-3 7-3-7-7-2 7-2Z" />
        <path fill="#71241f" d="m110 102 7 12-7 13-7-13Z" />
      </g>
    </svg>
  );
}
