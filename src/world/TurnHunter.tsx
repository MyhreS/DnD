import { useRef } from "react";
import { useStore } from "zustand";
import { sceneRotation } from "./useHunterScene";
import { hunterLooks } from "./hunterArt";

export function TurnHunter({ rotation = sceneRotation }: { rotation?: typeof sceneRotation }) {
  const angle = useStore(rotation, (s) => Math.round((s.turn * 180) / Math.PI));
  const spell = useStore(rotation, s => hunterLooks.find(look => look.id === s.turnFor)?.spell);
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
      {spell && <button type="button" className="hunter-spell"
        onClick={() => rotation.setState(s => ({ cast: s.cast + 1 }))}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 1 14.3 9.7 23 12l-8.7 2.3L12 23l-2.3-8.7L1 12l8.7-2.3Z" />
          <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" />
        </svg>
        {spell}
      </button>}
      <span>↔ Drag to turn</span>
    </div>
  );
}
