import { useState } from "react";
import { RealmCheckbox } from "@/components/RealmCheckbox";
import { RealmSelect } from "@/components/RealmSelect";
import { RealmState } from "@/components/RealmState";

/** DEV-only reference sheet (`/dev/primitives?preview=user.player`) showing the
 * shared realm primitives in every state, for adopters and visual checks. */
export function PrimitivesGallery() {
  const [kind, setKind] = useState("all");
  const [shown, setShown] = useState(true);
  const [tally, setTally] = useState(false);
  return (
    <div className="primitives-gallery" style={{ display: "grid", gap: 28, paddingBlock: 24 }}>
      <h1 className="page-title">Realm primitives</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center" }}>
        <RealmSelect aria-label="Filter items" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">All items</option>
          <option value="weapons">Weapons</option>
          <option value="consumables">Consumables</option>
        </RealmSelect>
        <RealmSelect aria-label="Disabled select" disabled defaultValue="x">
          <option value="x">Disabled</option>
        </RealmSelect>
        <RealmCheckbox checked={shown} onChange={(e) => setShown(e.target.checked)}>Show AC to players</RealmCheckbox>
        <RealmCheckbox checked={tally} onChange={(e) => setTally(e.target.checked)}>Show damage tally</RealmCheckbox>
        <RealmCheckbox disabled>Disabled</RealmCheckbox>
      </div>
      <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <RealmState
          title="Items"
          action={<button type="button" className="btn btn-primary">Create item</button>}
          secondary={<button type="button" className="btn btn-ghost">Copy from personal library</button>}
        >
          No items in this campaign yet.
        </RealmState>
        <RealmState kind="loading" title="Unrolling">Unrolling your character sheets…</RealmState>
        <RealmState kind="error" title="The ink has run" action={<button type="button" className="btn btn-primary">Try again</button>}>
          We couldn’t load your hunters.
        </RealmState>
      </div>
    </div>
  );
}
