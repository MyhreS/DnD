// Keep the silhouettes distinct even when engraved at the smallest phone size.
const engravings = {
  health: <>
    <path fill="currentColor" fillOpacity=".23" d="M24 42C18 35 5 27 5 16 5 6 17 4 24 15 31 4 43 6 43 16c0 11-13 19-19 26Z" />
    <path d="M8 16c0-6 8-9 13-1m20 1c-1 6-4 9-7 12m-10 9V15m-7 8h14m-10-3 3-3 3 3m-6 6 3 3 3-3" />
  </>,
  madness: <>
    <path d="M2 24Q24 0 46 24 24 48 2 24Zm6 0q16-16 32 0M12 12 9 8m9 1-2-6m8 5V1m6 8 2-6m4 9 3-4M10 33l-3 3m9 0-3 5m9-4 2 10 2-10m6-1 3 5m3-8 3 3" />
    <circle cx="24" cy="24" r="9" fill="currentColor" fillOpacity=".2" />
    <path fill="currentColor" d="m24 18 2.7 6-2.7 6-2.7-6Z" />
  </>,
  ac: <>
    <path d="M24 3Q16 9 6 8l2 16q2 11 16 21 14-10 16-21l2-16Q32 9 24 3Z" fill="currentColor" fillOpacity=".09" />
    <path d="M24 8q-6 4-14 4l2 12q2 8 12 16 10-8 12-16l2-12q-8 0-14-4Zm0 0v32M11 20l13-4 13 4m-24 8 11-6 11 6M18 34l6-6 6 6" />
  </>,
  speed: <>
    <path d="M3 35 16 19c6-7 17-4 29-13q-3 9-10 13l6-1q-5 8-13 10l5 1q-5 5-15 5L6 44l4-10z" fill="currentColor" fillOpacity=".09" />
    <path d="M10 34 22 22l16-10M16 30l12-2m-7-4 14-5M4 12h12M2 18h9m-7 6h2" />
  </>,
  passive: <>
    <path d="M2 24Q24-3 46 24 24 51 2 24Zm0 0h6m32 0h6M8 15l-3-3m35 3 3-3M12 9l4-3m20 3-4-3m-8 2V2m-5 35 5 9 5-9" />
    <circle cx="24" cy="24" r="10" />
    <path d="m24 18 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="currentColor" />
  </>,
  initiative: <>
    <path d="m29 2-19 25 11-1-4 20 22-28-13 2Z" fill="currentColor" fillOpacity=".14" />
    <path d="m23 18-4 5 5-1-2 10 8-10M6 31a19 19 0 0 1 12-25m24 11a19 19 0 0 1-13 25M5 14l5 2m29 16 5 2M12 6l3 4m18 28 3 4" />
  </>,
  load: <>
    <path d="M9 19q0-5 5-5h20q5 0 5 5v19q0 6-6 6H15q-6 0-6-6Z" fill="currentColor" fillOpacity=".12" />
    <path d="M17 14v-4q0-6 7-6t7 6v4M9 24h30M20 24v6h8v-6m-4 6v3M14 32v7m20-7v7" />
  </>,
};

export type Insignia = keyof typeof engravings;

export function HunterInsignia({ name }: { name: Insignia }) {
  return <svg className="hunter-insignia" viewBox="0 0 48 48" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {engravings[name]}
  </svg>;
}

/** A full ring signals an earned upgrade or the level cap. */
export function LevelSeal({ level, fraction }: { level: number; fraction: number }) {
  return <span className="hunter-seal">
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeLinejoin="round" aria-hidden="true">
      <circle cx="60" cy="60" r="47" fill="#0b0a0a" fillOpacity=".47" />
      <circle cx="60" cy="60" r="42.5" stroke="#715435" strokeWidth="4" />
      <circle cx="60" cy="60" r="42.5" pathLength="100" stroke="#ffd991" strokeWidth="4"
        strokeDasharray={fraction * 100 + ' 100'} transform="rotate(-90 60 60)" />
      <circle cx="60" cy="60" r="38" strokeOpacity=".6" />
      {[0, 90, 180, 270].map((rotation) => (
        <g key={rotation} transform={'rotate(' + rotation + ' 60 60)'}>
          <path d="M28 22q14-13 24-11l8-10 8 10q10-2 24 11M35 13q11-5 20-5m10 0q9 0 20 5M60 1l-6 11 6 9 6-9Z" />
          <path d="m60 7 3 5-3 5-3-5z" fill="#f8d395" />
          <path d="m20 20 8 3-5 5Z" fill="#a78150" />
        </g>
      ))}
    </svg>
    <span>Level</span>
    <b>{level}</b>
  </span>;
}
