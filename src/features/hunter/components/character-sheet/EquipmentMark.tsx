import { ItemEngraving } from "../appsheet/ItemEngraving";
import type { Item } from "@/types";

/** Main armor comes in three cuts. Draw the collar, fastening and reinforced
 * overlays separately so the six pieces can be identified at a glance. */
function Leatherwork({ name }: { name: string }) {
  const coat = /coat/i.test(name);
  const vest = /vest/i.test(name);
  const reinforced = /reinforced/i.test(name);
  const hem = coat ? 82 : vest ? 63 : 68;
  return <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <g transform={vest ? "translate(-5 -2) scale(1.1)" : undefined}>
      <path fill="#211d19" d="M38 13 40 7Q50 4 60 7L62 13 51 38Z" />
      {[false, true].map(right => <g key={String(right)} transform={right ? "translate(100 0) scale(-1 1)" : undefined}>
        {!vest && <g fill="#33251e">
          <path d="M38 17 22 20 17 43 13 68 21 71 30 49 38 31Z" />
          <path fill="#241918" d="M14 58 25 61 22 72 11 69Z" />
          <path d="M14 62 23 65M18 42l7 5-6 1m6-25 2 10" strokeWidth="1.25" />
        </g>}
        {coat && <path fill="#34251e" d="M33 56 20 91 37 87 50 70 49 54ZM38 62 30 84M35 85l8-17" />}
        <path fill="#493024" d={`M50 30 38 12 22 20Q25 37 32 39L34 51 28 ${hem} 40 ${hem + 3} 50 ${hem - 3}Z`} />
        <path d={`M30 24 38 46 38 55 35 ${hem - 3}M34 33 42 42M34 46l7 3`} opacity=".7" strokeWidth="1.15" />
        <path fill="#241b18" d="M40 7 31 16 40 21 35 25 50 41 50 30Z" />
        <path d="M39 12 44 25M39 26l6 6" strokeWidth="1.1" />
        {reinforced && <g>
          <path fill="#433b33" d="M32 14Q20 12 15 26L29 31 35 18ZM18 22l13 4M15 26l-1 6 14 4 1-5" />
          <path d="M32 33L43 42 43 50 35 48Z" fill="#2b2824" />
          <path d="M21 20h.5m5 2h.5m-8 8h.5m5 1h.5" strokeWidth="2.4" />
        </g>}
      </g>)}
      <path d={`M50 28V${hem - 4}M54 38h1m-1 6h1m-1 5h1`} strokeWidth="2" />
      <path fill="#1e1615" d="M32 51Q50 54 68 51L69 57Q50 61 31 57ZM45 52h10v7H45zM62 54h1M38 54h1" />
      <path d="M49 55h6" />
    </g>
  </svg>;
}

export function EquipmentMark({ item, fallback }: { item?: Item; fallback?: string }) {
  const name = item?.name ?? fallback ?? "";
  return <span className="loadout-mark" aria-hidden="true">
    {/Hunter Leather (Coat|Vest|Jacket)/i.test(name)
      ? <Leatherwork name={name} />
      : <ItemEngraving name={name} category={item?.category ?? "Armor"} />}
  </span>;
}
