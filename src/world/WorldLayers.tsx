import { sceneRotation } from "./useHunterScene";
import { useHunterCanvas } from "./hooks/useHunterCanvas";

export function HunterCanvas({
  model,
  editing,
  active = true,
  detail = false,
  rotation = sceneRotation,
}: {
  model: string;
  editing: boolean;
  active?: boolean;
  detail?: boolean;
  rotation?: typeof sceneRotation;
}) {
  const canvas = useHunterCanvas(model, editing, active, detail, rotation);
  return (
    <canvas
      ref={canvas}
      className="hunter-render"
      data-active={active}
      data-hunter={model}
      data-editing={editing}
      data-detail={detail || undefined}
    />
  );
}
