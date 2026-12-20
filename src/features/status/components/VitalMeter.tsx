import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";

/** One engraved vital line for the big screen: insignia, label, value / max and
 * a gauge. A native <meter> carries the fill, so no inline width is needed. */
export function VitalMeter({ name, label, value, max, note }: {
  name: "health" | "madness";
  label: string;
  value: number;
  max: number;
  note?: string;
}) {
  return (
    <div className="status-vital" data-vital={name}>
      <HunterInsignia name={name} />
      <span className="status-vital-label">
        {label}
        {note && <em>{note}</em>}
      </span>
      <strong>{value}<small> / {max}</small></strong>
      <meter min={0} max={Math.max(1, max)} value={Math.max(0, Math.min(value, max))} aria-label={`${label} ${value} of ${max}`} />
    </div>
  );
}
