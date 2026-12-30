import { zlibSync, unzlibSync } from "fflate";
import type { Plan } from "./model";

const encoder = new TextEncoder();
const maxDesign = 4000000;
function checksum(bytes: Uint8Array) {
  let a = 1,
    b = 0;
  for (const n of bytes) {
    a = (a + n) % 65521;
    b = (b + a) % 65521;
  }
  return (b * 65536 + a) >>> 0;
}

// Keep live state and already-compressed image files directly readable.
// Compress geometry, preparation and snapshots only near the save limit.
export function encodePlan(plan: Plan) {
  const plain = JSON.stringify(plan);
  if (!plan.drawing || encoder.encode(plain).length < 730000) return plain;
  const { drawing, working, previous, roomBook, formations, ...live } = plan;
  const { images, ...geometry } = drawing;
  const bytes = encoder.encode(
    JSON.stringify({ geometry, working, previous, roomBook, formations }),
  );
  if (bytes.length > maxDesign) return plain;
  const data = zlibSync(bytes, { level: 1 });
  let binary = "";
  for (let i = 0; i < data.length; i += 16384)
    binary += String.fromCharCode(...data.subarray(i, i + 16384));
  const encoded = JSON.stringify({
    ...live,
    designV1: { images, length: bytes.length, data: btoa(binary) },
  });
  return encoded.length < plain.length ? encoded : plain;
}

export function decodePlan(payload: string): Plan {
  const parsed = JSON.parse(payload);
  if (!Object.hasOwn(parsed, "designV1")) return parsed;
  const { designV1, ...live } = parsed;
  const { images, length, data } = designV1;
  const invalid = () =>
    Error("Invalid dungeon design. Original save retained.");
  if (
    live.drawing ||
    !Array.isArray(images) ||
    !Number.isInteger(length) ||
    length < 1 ||
    length > maxDesign ||
    typeof data !== "string" ||
    data.length > 800000
  )
    throw invalid();
  const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  if (raw.length < 6) throw invalid();
  const bytes = unzlibSync(raw, { out: new Uint8Array(length + 1) });
  if (
    bytes.length !== length ||
    checksum(bytes) !== new DataView(raw.buffer).getUint32(raw.length - 4)
  )
    throw invalid();
  const design = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  const { geometry, working, previous, roomBook, formations } = design;
  if (
    !Array.isArray(geometry?.layers) ||
    !Array.isArray(geometry.objects) ||
    !Array.isArray(geometry.leaves)
  )
    throw invalid();
  return {
    ...live,
    drawing: { ...geometry, images },
    ...(roomBook ? { roomBook } : {}),
    ...(formations ? { formations } : {}),
    ...(working ? { working } : {}),
    ...(previous ? { previous } : {}),
  };
}
