import { useRef } from "react";
import { useFocus } from "./useHunterScene";

export function TurnHunter() {
  const angle = useFocus((s) => Math.round((s.turn * 180) / Math.PI));
  const drag = useRef(0);
  function turn(value: number) {
    const degrees = ((Math.round(value) % 360) + 360) % 360;

    useFocus.setState({ turn: (degrees * Math.PI) / 180 });
  }
  return (
    <div
      className="turn-hunter"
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
    >
      <span>↔ Drag to turn</span>
    </div>
  );
}
