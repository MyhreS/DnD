import { useEffect, useRef } from "react";
import { useFocus } from "./useHunterScene";
import { quality } from "./quality";
import type { createWorld } from "./scene";

export function HunterCanvas({
  model,
  editing,
  active = true,
}: {
  model: string;
  editing: boolean;
  active?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createWorld> | null>(null);
  useEffect(() => {
    let cancelled = false;
    const node = canvas.current!;
    void import("./scene")
      .then(({ createWorld }) => {
        if (
          cancelled ||
          !node.getContext("webgl2", {
            alpha: true,
            antialias: quality.antialias,
            powerPreference: quality.powerPreference,
          })
        )
          return;
        world.current = createWorld(node);
        world.current.activate(node.dataset.active === "true");
        world.current.visit(node.dataset.hunter!, node.dataset.editing === "true");
        world.current.rotate(useFocus.getState().turn);
      })
      .catch(() => {
        /* The portrait remains available without WebGL. */
      });
    return () => {
      cancelled = true;
      world.current?.dispose();
      world.current = null;
    };
  }, []);
  useEffect(() => {
    // During a page fold the same hunter can be painted on two leaves.
    // Only a different costume should return to its frontal pose.
    if (useFocus.getState().turnFor !== model) useFocus.setState({ turnFor: model, turn: 0 });
    world.current?.visit(model, editing);
    world.current?.rotate(useFocus.getState().turn);
  }, [model, editing]);
  useEffect(() => {
    const actor = world.current;
    actor?.activate(active);
    if (!active) return;
    actor?.rotate(useFocus.getState().turn);
    return useFocus.subscribe((s) => world.current?.rotate(s.turn));
  }, [active]);
  return (
    <canvas
      ref={canvas}
      className="hunter-render"
      data-active={active}
      data-hunter={model}
      data-editing={editing}
    />
  );
}
