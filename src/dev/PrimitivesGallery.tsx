import { useState } from "react";
import { usePwaUpdate } from "@/app/pwaUpdates";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RealmCheckbox } from "@/components/RealmCheckbox";
import { RealmSelect } from "@/components/RealmSelect";
import { StatePanel } from "@/components/StatePanel";

/** DEV-only reference sheet (`/dev/primitives?preview=user.player`) showing the
 * shared realm primitives in every state, for adopters and visual checks. */
export function PrimitivesGallery() {
  const [kind, setKind] = useState("all");
  const [shown, setShown] = useState(true);
  const [tally, setTally] = useState(false);
  const [confirming, setConfirming] = useState(false);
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
        <button type="button" className="btn btn-ghost" style={{ width: "auto" }} onClick={() => setConfirming(true)}>Confirm dialog</button>
        <button type="button" className="btn btn-ghost" style={{ width: "auto" }} onClick={() => usePwaUpdate.setState({ needRefresh: true })}>Update bar</button>
      </div>
      <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <StatePanel eyebrow="Default sigil" title="Items" actions={<button type="button" className="btn btn-primary">Create item</button>}>
          <p>No items in this campaign yet.</p>
        </StatePanel>
        <StatePanel eyebrow="Custom emblem" title="Bestiary" emblem={<svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="var(--gold)" strokeWidth="1.5"><path d="M32 6l22 26-22 26-22-26z" /><circle cx="32" cy="32" r="8" /></svg>}>
          <p>Prepare your first enemy.</p>
        </StatePanel>
        <StatePanel busy title="Unrolling your sheets" />
      </div>
      {confirming && (
        <ConfirmDialog
          title="Leave without saving?"
          description="Your unsaved notes on this hunter will be lost."
          confirmLabel="Leave"
          onConfirm={() => setConfirming(false)}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
