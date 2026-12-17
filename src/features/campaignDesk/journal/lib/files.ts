import { entryText, limits, validEntry, type EntryText } from "./entries";

const format = "cs-journal";
const version = 1;
const maxEntries = 250;
const maxBytes = 4 * 1024 * 1024;
const fields = ["title", "kind", "notes", "handout", "pinned"];
const encoder = new TextEncoder();

export class JournalFileError extends Error {}

function record(value: unknown, allowed: string[]): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).every(key => allowed.includes(key));
}

function readJson(text: string): EntryText[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new JournalFileError("This file isn’t valid JSON. Check the formatting and try again.");
  }
  // Also accept a plain list for DMs preparing their own files.
  if (record(value, ["format", "version", "entries"]) && value.format === format && value.version === version) {
    value = value.entries;
  }
  if (!Array.isArray(value) || !value.length || value.length > maxEntries) {
    throw new JournalFileError("Choose a journal export or a JSON list of 1–250 entries.");
  }
  return value.map((item: unknown, index) => {
    const entry = record(item, fields) ? { kind: "note", handout: "", pinned: false, ...item } : null;
    if (!validEntry(entry)) {
      throw new JournalFileError("Check entry " + (index + 1) + ". Use a title and notes, with optional kind, handout and pinned fields only.");
    }
    return entryText(entry);
  });
}

export async function readJournalFile(file: File): Promise<EntryText[]> {
  if (!file.size || file.size > maxBytes) {
    throw new JournalFileError("Choose a nonempty file up to 4 MB.");
  }
  if (!/\.(json|txt)$/i.test(file.name)) {
    throw new JournalFileError("Choose a .json journal or a .txt note.");
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new JournalFileError("Couldn’t read this file. Save it as UTF-8 text and try again.");
  }
  if (/\.json$/i.test(file.name)) return readJson(text);
  const title = file.name.slice(0, -4).trim() || "Imported note";
  const entry = { title, kind: "note", notes: text.replace(/\r\n?/g, "\n"), handout: "", pinned: false };
  if (title.length > limits.title) throw new JournalFileError("Shorten the file name to 120 characters.");
  if (!validEntry(entry) || !entry.notes.trim()) {
    throw new JournalFileError("Use a plain text note of 1–160,000 characters.");
  }
  return [entry];
}

// Every downloaded volume fits the same limit as a single atomic import.
export function journalVolumes(entries: EntryText[]): string[] {
  const prefix = JSON.stringify({ format, version }).slice(0, -1) + ',"entries":[\n';
  const suffix = "\n]}";
  const capacity = maxBytes - encoder.encode(prefix + suffix).length;
  const volumes: string[] = [];
  let rows: string[] = [];
  let used = 0;
  for (const entry of entries) {
    if (!validEntry(entry)) throw new JournalFileError("Check the journal entries before exporting.");
    const row = JSON.stringify(entryText(entry));
    const size = encoder.encode(row).length;
    if (rows.length >= maxEntries || used + size + 2 > capacity) {
      volumes.push(prefix + rows.join(",\n") + suffix);
      rows = [];
      used = 0;
    }
    rows.push(row);
    used += size + 2;
  }
  if (rows.length) volumes.push(prefix + rows.join(",\n") + suffix);
  return volumes;
}

export function downloadFile(contents: string, name: string) {
  const type = name.endsWith(".json") ? "application/json" : "text/plain";
  const url = URL.createObjectURL(new Blob([contents], { type: type + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.download = name;
  link.href = url;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
