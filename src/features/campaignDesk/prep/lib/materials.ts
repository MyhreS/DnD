export type Material =
  | { kind: "media" | "entry" | "encounter"; id: string }
  | { kind: "artifact" | "note"; id: string; title: string; notes: string; handout: string };

export const prepLimits = { items: 100, title: 120, notes: 8000, handout: 2000 };

// The whole ordered list is one atomic document. Count UTF-8 bytes and
// reserve room for up to 100 maps, field names and document metadata.
export function fitsPrepDocument(items: Material[]) {
  return new Blob(items.flatMap(item => Object.values(item))).size <= 1024 * 1024 - 16 * 1024;
}

function plain(text: unknown, limit: number): text is string {
  return typeof text === "string" && text.length <= limit &&
    !/[\uD800-\uDFFF]|(?![\t\n\r])\p{Cc}/u.test(text);
}

/** Preserve order, never copy a whole library record, and never silently drop
 * an invalid row when reading or replacing the DM's saved list. */
export function readMaterials(value: unknown): Material[] | null {
  if (!Array.isArray(value) || value.length > prepLimits.items) return null;
  const seen = new Set<string>();
  const items: Material[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const { kind, id } = row;
    if (typeof id !== "string" || !/^[\w-]{1,128}$/.test(id) || typeof kind !== "string") return null;
    const key = kind + "/" + id;
    if (seen.has(key)) return null;
    seen.add(key);
    if (kind === "entry" || kind === "media" || kind === "encounter") {
      items.push({ kind, id });
    } else if (kind === "artifact" || kind === "note") {
      const { title, notes, handout } = row;
      if (!plain(title, prepLimits.title) || !title.trim() || /[\t\r\n]/.test(title) ||
          !plain(notes, prepLimits.notes) || !plain(handout, prepLimits.handout)) return null;
      items.push({ kind, id, title: title.trim(), notes, handout });
    } else return null;
  }
  return items;
}
