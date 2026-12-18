import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { patchCharacterSheet } from "@/api/players";
import { getClass } from "@/data/classes";
import type { HunterCard } from "@/types";
import { hunterArt, hunterLook, hunterLooks, portraitFrame } from "@/world/hunterArt";
import { TurnHunter } from "@/world/TurnHunter";
import { createRotation } from "@/world/useHunterScene";
import { HunterCanvas } from "@/world/WorldLayers";
import { useAppearanceDialog } from "../../hooks/useAppearanceDialog";
import { portraitClass, portraitLook } from "../../lib/papersheet";
import type { AppSheetModel } from "./appSheetShared";

export function HunterAppearance({ model, iconOnly = false }: { model: AppSheetModel; iconOnly?: boolean }) {
  if (model.readOnly) return null;
  return <AppearancePicker card={model.card} iconOnly={iconOnly}
    onUse={appearanceId => model.setFields({}, { appearanceId })} />;
}

export function RosterAppearance({ card }: { card: HunterCard }) {
  return <AppearancePicker card={card} roster
    onUse={appearanceId => patchCharacterSheet(card.id, card.sheet ?? {}, [], {}, { appearanceId })} />;
}

function AppearancePicker({ card, iconOnly, roster, onUse }: {
  card: HunterCard;
  iconOnly?: boolean;
  roster?: boolean;
  onUse: (id: string | null) => void | Promise<void>;
}) {
  // Browsing never stages a change. An empty string follows the class.
  const [selection, select] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [magic, setMagic] = useState(false);
  const dialog = useAppearanceDialog(selection !== null);
  const current = portraitLook(card);
  const klass = portraitClass(card);
  const preview = hunterLook(klass?.id ?? "warden", selection) ?? hunterLooks[0];
  const label = roster ? "Change figure for " + (card.name || "unnamed hunter") : "Change appearance";

  function open() {
    setFailed(false);
    setMagic(false);
    select(current && card.appearanceId === current.id ? current.id : "");
  }

  function reset() {
    select("");
    setMagic(false);
    // The class default leads the grid, even when the previous selection
    // was on the last row of a phone gallery.
    dialog.current?.querySelector(".look-choices")?.scrollTo({ top: 0 });
  }

  async function apply() {
    if (selection === null || saving) return;
    setFailed(false);
    setSaving(true);
    try {
      if (selection !== (card.appearanceId ?? "")) await onUse(selection || null);
      dialog.current?.close();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const looks = selection === null ? [] : [
    ...hunterLooks.filter(look => look.classId === klass?.id),
    ...hunterLooks.filter(look => look.classId !== klass?.id),
  ];
  const choices = (magic ? looks.filter(look => look.spell) : looks).map(look => ({
    ...look, caption: magic ? look.spell : getClass(look.classId)?.name,
  }));
  return <>
    <button type="button" className={roster ? "roster-figure" : "look-trigger"} aria-haspopup="dialog" disabled={saving}
      aria-label={label} title={label} onClick={open}>
      {!roster && <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 19c0-3 2-5 5-5s5 2 5 5M12 13a3.7 4.3 0 1 1 0-8.6 3.7 4.3 0 0 1 0 8.6Z" />
        <path d="M6 3H3v4m15-4h3v4M6 21H3v-4m15 4h3v-4" />
      </svg>}
      {roster ? (saving ? "Saving…" : failed ? "Retry figure" : "Change figure") : !iconOnly && "Change appearance"}
    </button>
    {selection !== null && createPortal(
      <dialog ref={dialog} className="look-dialog" aria-label="Hunter appearance" onClose={() => select(null)}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
        <div className="look-book">
          <AppearanceStand preview={preview} />
          <section>
            <header>
              <h2>Appearance</h2>
              <div className="look-filter" role="group" aria-label="Filter figures">
                <button type="button" aria-pressed={!magic} onClick={() => setMagic(false)}>All</button>
                <button type="button" aria-pressed={magic} onClick={() => setMagic(true)}>
                  <span aria-hidden="true">✦</span> Magic
                </button>
              </div>
              {failed ? <p role="alert">Couldn’t save this figure. Please try again.</p>
                : magic ? <p>{choices.length} spellcasters for any class.</p>
                : <p>Browse {choices.length} looks. Your class and abilities stay the same.</p>}
            </header>
            <div className="look-choices" data-magic={magic || undefined} role="group" aria-label="Hunter looks">
              {choices.map(look => (
                <button key={look.id} type="button" aria-pressed={preview.id === look.id}
                  disabled={saving}
                  aria-label={look.name + " " + look.caption}
                  onClick={() => select(look.id)}>
                  <span className="look-detail" data-look={look.id}><img alt="" draggable={false} src={hunterArt(look.id)} /></span>
                  <span>{look.name}</span>
                  <small>{look.caption}</small>
                </button>
              ))}
            </div>
            <footer>
              <button type="button" disabled={saving} aria-pressed={selection === ""} onClick={reset}>Class default</button>
              <button type="button" onClick={() => dialog.current?.close()}>{saving ? "Close" : "Cancel"}</button>
              <button type="button" disabled={saving} onClick={apply}>{saving ? "Saving…" : "Use appearance"}</button>
            </footer>
          </section>
        </div>
      </dialog>, document.body)}
  </>;
}

function AppearanceStand({ preview }: { preview: (typeof hunterLooks)[number] }) {
  const [rotation] = useState(createRotation);
  const [detail, setDetail] = useState(false);
  const frame = portraitFrame(preview.id);
  const dimensions = { "--full-width": frame.full * 100 + "%", "--detail-width": frame.detail * 100 + "cqw" };
  return <div className="look-stand" data-detail={detail || undefined} style={dimensions as CSSProperties}>
    <HunterCanvas model={preview.id} rotation={rotation} detail={detail} editing />
    <img key={preview.id} className="look-front" src={hunterArt(preview.id)} alt="" />
    <TurnHunter rotation={rotation} />
    <button type="button" className="look-zoom" aria-label="Close-up view" aria-pressed={detail}
      title={detail ? "Show full figure" : "Show close-up"} onClick={() => setDetail(!detail)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10" cy="10" r="6.5" />
        <path d="m15 15 6 6M7 10h6" />
        {!detail && <path d="M10 7v6" />}
      </svg>
    </button>
    <strong aria-live="polite">{preview.name}</strong>
  </div>;
}
