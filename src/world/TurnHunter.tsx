import { useRef } from "react";
import { useStore } from "zustand";
import { sceneRotation } from "./useHunterScene";
import { wardrobe as hunterLooks } from "./hunterArt";
import { actionIcons } from "./actionIcons";
import { useFigureAction } from "./hooks/useFigureAction";

function DragHint() {
  return <span className="turn-hint"><i aria-hidden="true">↔</i> Drag to turn</span>;
}

function Actions({ rotation, actions }: {
  rotation: typeof sceneRotation;
  actions: { name: string; move: string; icon?: string }[];
}) {
  const { playing, preview, setPreview, play } = useFigureAction(rotation);
  return <>
    <div className="hunter-actions" role="group" aria-label="Figure animations">
      {actions.map(({ name, move, icon }, i) => (
        <button type="button" key={name} aria-label={name} data-playing={i === playing || undefined}
          onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(i); }}
          onPointerLeave={() => setPreview(undefined)}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPreview(i); }}
          onBlur={() => setPreview(undefined)}
          onClick={() => play(i)}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d={actionIcons[icon ?? move]} /></svg>
        </button>
      ))}
    </div>
    {actions[preview ?? playing ?? -1] ? <span>{actions[preview ?? playing ?? -1].name}</span> : <DragHint />}
  </>;
}

export function TurnHunter({ rotation = sceneRotation }: { rotation?: typeof sceneRotation }) {
  const angle = useStore(rotation, (s) => Math.round((s.turn * 180) / Math.PI));
  const look = useStore(rotation, s => hunterLooks.find(item => item.id === s.turnFor));
  const drag = useRef(0);
  function turn(value: number) {
    const degrees = ((Math.round(value) % 360) + 360) % 360;
    rotation.setState({ turn: (degrees * Math.PI) / 180 });
  }
  return (
    <div className="turn-hunter">
      <div
        className="turn-surface"
        role="slider"
        aria-label="Rotate hunter"
        aria-valuenow={angle}
        aria-valuemax={359}
        aria-valuemin={0}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Home" || event.key === "Enter") turn(0);
          else if (event.key === "ArrowLeft" || event.key === "ArrowRight")
            turn(angle + (event.key === "ArrowLeft" ? -15 : 15));
          else return;
          event.preventDefault();
        }}
        onDoubleClick={() => turn(0)}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = angle - event.clientX;
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) turn(drag.current + event.clientX);
        }}
      />
      {look?.magic && look.actions
        ? <Actions key={look.id} rotation={rotation} actions={look.actions} />
        : <DragHint />}
    </div>
  );
}
