import type { CodexEntry, CodexTable } from "@/data/codex";

export type ReadingPage = {
  // A text offset (then one step per table row) survives a font or window
  // change, unlike a page number, which depends on how much fits right now.
  start: number;
  paragraphs: string[];
  table?: CodexTable;
  widths?: number[];
};

// Read the position of a word's last character in the laid-out paragraph.
// Probing ranges avoids re-typesetting thousands of characters per guess.
function pageBreak(node: Text, lines: number, lineHeight: number) {
  const words = [...node.data.matchAll(/\S+\s*/g)];
  if (!words.length) return node.length;
  const range = document.createRange();
  function top(index: number) {
    const word = words[index];
    const end = word.index + word[0].trimEnd().length;
    range.setStart(node, end - 1);
    range.setEnd(node, end);
    return range.getBoundingClientRect().top;
  }
  const cutoff = top(0) + (lines - 0.5) * lineHeight;
  let low = 0;
  let high = words.length;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (top(mid) < cutoff) low = mid;
    else high = mid;
  }
  const end = words[low].index + words[low][0].length;
  const newline = node.data.lastIndexOf("\n", end - 1) + 1;
  return newline > end * 0.78 ? newline : end;
}

function textPages(probe: HTMLElement, paragraphs: string[], height: number, gap: number) {
  const pages: ReadingPage[] = [];
  const line = document.createElement("p");
  probe.append(line);
  const lineHeight = parseFloat(getComputedStyle(line).lineHeight);
  let room = 0;
  let offset = 0;
  const content = line.appendChild(document.createTextNode(""));
  for (let text of paragraphs) {
    while (text) {
      content.data = text;
      const fullHeight = line.getBoundingClientRect().height;
      if (room < lineHeight * 2 || (fullHeight > room && fullHeight <= height * 0.45)) {
        pages.push({ start: offset, paragraphs: [] });
        room = height;
      }
      // Find the last whole word that fits, using the actual typeset lines.
      // Prefer a line break near the foot of a page for lists of rules.
      const end = fullHeight > room ? pageBreak(content, Math.floor(room / lineHeight), lineHeight) : text.length;
      const part = text.slice(0, end);
      pages[pages.length - 1].paragraphs.push(part);
      offset += part.length;
      text = text.slice(end);
      room = text ? 0 : room - fullHeight - gap;
    }
    offset++;
  }
  line.remove();
  return { pages, offset, room };
}

// Keep wide level charts legible. Each half repeats the die roll so it
// can be read independently without scrolling sideways to find the key.
function tableSections(table: CodexTable) {
  if (table.columns.length <= 8) return [table];
  const middle = 1 + Math.ceil((table.columns.length - 1) / 2);
  const section = (start: number, end: number) => {
    const columns = (row: string[]) => [row[0], ...row.slice(start, end)];
    return { ...table, columns: columns(table.columns), rows: table.rows.map(columns) };
  };
  return [section(1, middle), section(middle, table.columns.length)];
}

function tablePages(probe: HTMLElement, item: CodexTable, height: number, offset: number, remaining: number) {
  // Measure the complete table once so short and long sections share column
  // widths. Each page repeats the caption and headings above complete rows.
  const table = document.createElement("table");
  table.className = "codex-table";
  if (item.title) table.createCaption().textContent = item.title;
  const header = table.createTHead().insertRow();
  for (const column of item.columns) {
    const cell = document.createElement("th");
    cell.textContent = column;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of item.rows) {
    const tr = body.insertRow();
    for (const cell of row) tr.insertCell().textContent = cell;
  }
  probe.append(table);
  const widths = Array.from(header.cells, (cell) => cell.getBoundingClientRect().width);
  const heading = table.getBoundingClientRect().height - body.getBoundingClientRect().height;
  const rows = Array.from(body.rows, (row) => row.getBoundingClientRect().height);
  // Keep an introduction and its table together if the headings and at
  // least two rows fit. Never leave just a table heading at the page foot.
  const share = heading + (rows[0] ?? 0) + (rows[1] ?? 0) <= remaining;
  let room = (share ? remaining : height) - heading;
  const pages: ReadingPage[] = [];
  let start = 0;
  let used = 0;
  for (const [index, rowHeight] of rows.entries()) {
    if (index > start && used + rowHeight > room) {
      pages.push({ start: offset + start, paragraphs: [], table: { ...item, rows: item.rows.slice(start, index) }, widths });
      start = index;
      used = 0;
      room = height - heading;
    }
    used += rowHeight;
  }
  pages.push({ start: offset + start, paragraphs: [], table: { ...item, rows: item.rows.slice(start) }, widths });
  table.remove();
  return { pages, share };
}

export function paginate(leaf: HTMLElement, entry: CodexEntry) {
  const probe = document.createElement("div");
  probe.className = "codex-measure";
  leaf.append(probe);
  try {
    const height = leaf.clientHeight - 2;
    const gap = parseFloat(getComputedStyle(leaf).rowGap);
    const { pages, offset, room } = textPages(probe, entry.paragraphs, height, gap);
    let position = offset;
    for (const table of entry.tables.flatMap(tableSections)) {
      const section = tablePages(probe, table, height, position, position === offset ? room : 0);
      if (section.share) Object.assign(section.pages[0], pages.pop());
      pages.push(...section.pages);
      position += table.rows.length + 1;
    }
    return pages;
  } finally {
    probe.remove();
  }
}
