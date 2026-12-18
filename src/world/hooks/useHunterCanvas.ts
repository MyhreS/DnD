import { useEffect, useRef } from "react";
import type { sceneRotation } from "../useHunterScene";
import { quality } from "../quality";
import type { createWorld } from "../scene";

export function useHunterCanvas(
  model: string,
  editing: boolean,
  active: boolean,
  detail: boolean,
  rotation: typeof sceneRotation,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createWorld> | null>(null);
  useEffect(() => {
    let cancelled = false;
    const node = canvas.current!;
    void import("../scene")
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
        world.current.visit(node.dataset.hunter!, node.dataset.editing === "true", !!node.dataset.detail);
        world.current.rotate(rotation.getState().turn);
      })
      .catch(() => {
        /* The portrait remains available without WebGL. */
      });
    return () => {
      cancelled = true;
      world.current?.dispose();
      world.current = null;
    };
  }, [rotation]);
  useEffect(() => {
    // During a page fold the same hunter can be painted on two leaves.
    // Only a different costume should return to its frontal pose.
    if (rotation.getState().turnFor !== model) rotation.setState({ turnFor: model, turn: 0, action: 0 });
    world.current?.visit(model, editing, detail);
    world.current?.rotate(rotation.getState().turn);
  }, [model, editing, detail, rotation]);
  useEffect(() => {
    const actor = world.current;
    actor?.activate(active);
    if (!active) return;
    actor?.rotate(rotation.getState().turn);
    return rotation.subscribe((s, previous) => {
      world.current?.rotate(s.turn);
      if (s.cast !== previous.cast) world.current?.cast(s.action);
    });
  }, [active, rotation]);
  return canvas;
}
