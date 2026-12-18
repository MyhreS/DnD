import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { getClass } from "@/data/classes";
import { hunterArt, hunterLook, hunterLooks, portraitFrame } from "@/world/hunterArt";
import { TurnHunter } from "@/world/TurnHunter";
import { createRotation } from "@/world/useHunterScene";
import { HunterCanvas } from "@/world/WorldLayers";
import { useAppearanceDialog } from "../../hooks/useAppearanceDialog";
import { portraitClass, portraitLook } from "../../lib/papersheet";
import type { AppSheetModel } from "./appSheetShared";

export function HunterAppearance({ model, iconOnly = false }: { model: AppSheetModel; iconOnly?: boolean }) {
  // Browsing never stages a change. An empty string follows the class.
  const [selection, select] = useState<string | null>(null);
  const dialog = useAppearanceDialog(selection !== null);
  if (model.readOnly) return null;
  const current = portraitLook(model.card);
  const klass = portraitClass(model.card);
  const preview = hunterLook(klass?.id ?? "warden", selection) ?? hunterLooks[0];
  const preferred = klass ? hunterLooks.filter(look => look.classId === klass.id) : [];
  const looks = [...preferred, ...hunterLooks.filter(look => look.classId !== klass?.id)];

  function open() {
    select(current && model.card.appearanceId === current.id ? current.id : "");
  }

  function reset() {
    select("");
    // The class default leads the grid, even when the previous selection
    // was on the last row of a phone gallery.
    dialog.current?.querySelector(".look-choices")?.scrollTo({ top: 0 });
  }

  function apply() {
    if (selection === null || model.readOnly) return;
    if (selection !== (model.card.appearanceId ?? "")) model.setFields({}, { appearanceId: selection || null });
    dialog.current?.close();
  }

  return <>
    <button type="button" className="look-trigger" aria-haspopup="dialog"
      aria-label="Change appearance" title="Change appearance" onClick={open}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 19c0-3 2-5 5-5s5 2 5 5M12 13a3.7 4.3 0 1 1 0-8.6 3.7 4.3 0 0 1 0 8.6Z" />
        <path d="M6 3H3v4m15-4h3v4M6 21H3v-4m15 4h3v-4" />
      </svg>
      {!iconOnly && "Change appearance"}
    </button>
    {selection !== null && createPortal(
      <dialog ref={dialog} className="look-dialog" aria-label="Hunter appearance" onClose={() => select(null)}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
        <div className="look-book">
          <AppearanceStand preview={preview} />
          <section>
            <header>
              <h2>Appearance</h2>
              <p>Browse {looks.length} looks. Your class and abilities stay the same.</p>
            </header>
            <div className="look-choices" role="group" aria-label="Hunter looks">
              {looks.map(look => (
                <button key={look.id} type="button" aria-pressed={preview.id === look.id}
                  aria-label={look.name + " " + getClass(look.classId)?.name}
                  onClick={() => select(look.id)}>
                  <span className="look-detail" data-look={look.id}><img alt="" draggable={false} src={hunterArt(look.id)} /></span>
                  <span>{look.name}</span>
                  <small>{getClass(look.classId)?.name}</small>
                </button>
              ))}
            </div>
            <footer>
              <button type="button" aria-pressed={selection === ""} onClick={reset}>Class default</button>
              <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
              <button type="button" onClick={apply}>Use appearance</button>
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
