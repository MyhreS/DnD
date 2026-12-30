import { useLayoutEffect, useRef, useState } from "react";
import type { Drawing, Texture } from "./vector";
import { encodePlan } from "./planCodec";
import type { Plan } from "./model";

async function tile(file: File) {
  if (
    !["image/webp", "image/jpeg", "image/png"].includes(file.type) ||
    file.size > 12000000
  )
    throw Error("Choose a PNG, JPEG or WebP up to 12 MB.");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    for (const limit of [512, 384, 256, 128]) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/webp", 0.82);
      if (src.length < 90000) return src;
    }
    throw Error("Choose a smaller tile.");
  } finally {
    image.close();
  }
}
export function TexturePicker({
  plan,
  index,
  slot,
  update,
}: {
  plan: Plan;
  index: number;
  slot: "floorTile" | "wallTile";
  update: (p: Plan) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const current = useRef<Plan | null>(plan);
  useLayoutEffect(() => {
    current.current = plan;
    return () => {
      current.current = null;
    };
  }, [plan, index]);
  const d = plan.drawing!,
    layer = d.layers[index],
    value = layer[slot];
  const name = slot === "floorTile" ? "Floor" : "Wall";
  const choices = new Map<number, Texture>();
  for (const l of d.layers)
    for (const t of [l.floorTile, l.wallTile]) if (t) choices.set(t.image, t);
  function change(t?: Texture, images: Drawing["images"] = d.images) {
    const next = {
      ...plan,
      drawing: {
        ...d,
        images,
        layers: d.layers.map((l, i) => (i === index ? { ...l, [slot]: t } : l)),
      },
    };
    if (new TextEncoder().encode(encodePlan(next)).length > 750000) {
      warn("Map is full. Choose a smaller texture.");
      return;
    }
    warn("");
    update(next);
  }
  return (
    <div className="delve-row">
      <label>
        {name} texture{" "}
        <select
          value={value?.image ?? ""}
          onChange={(e) =>
            change(
              e.target.value === ""
                ? undefined
                : choices.get(Number(e.target.value)),
            )
          }
        >
          <option value="">Default</option>
          {[...choices.values()].map((t) => (
            <option key={t.image} value={t.image}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="delve-import">
        {busy ? "Loading…" : "Import " + name.toLowerCase() + " tile"}
        <input
          type="file"
          aria-label={"Import " + name.toLowerCase() + " tile"}
          hidden
          disabled={busy}
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            setBusy(true);
            try {
              const src = await tile(file);
              if (current.current !== plan)
                throw Error("Drawing changed. Select the tile again.");
              const images = d.images.slice();
              let image = images.indexOf(src);
              if (image < 0) image = images.push(src) - 1;
              change(
                {
                  name: file.name.slice(0, 60),
                  image,
                  span: value?.span ?? (slot === "floorTile" ? 2 : 1),
                },
                images,
              );
            } catch (err) {
              warn(String(err));
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {value && (
        <>
          <img src={d.images[value.image]} alt="" width={32} height={32} />
          <label>
            Repeat width{" "}
            <select
              aria-label={name + " repeat width"}
              value={value.span}
              onChange={(e) =>
                change({ ...value, span: Number(e.target.value) })
              }
            >
              {[0.25, 0.5, 1, 2, 4, 8, 16].map((n) => (
                <option key={n} value={n}>
                  {n} sq
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
