import { leverDoor } from "./doors";
import { effects } from "./atmosphere";
import { assertFixtures, rectangle } from "./fixtures";
import { door, strip } from "./blueprints";
import { nearestDoor, obstructed } from "./obstruction";
import { connected } from "./partitions";
import { sections, type Room } from "./rooms";
import { type Plan, type Piece, key } from "./model";
import { sizes } from "./tokens";
import { importMap } from "./importMap";

function requirePrep(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid preparation. No map was added.");
}
function text(v: unknown, max = 120) {
  requirePrep(typeof v === "string" && v.length <= max);
  return v;
}
function identifier(v: unknown) {
  const id = text(v, 180);
  requirePrep(/^[a-zA-Z0-9:_-]+$/.test(id));
  return id;
}
function number(v: unknown, min = 0, max = 100000) {
  requirePrep(
    typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max,
  );
  return v;
}
function actor(t: Piece, light = false): Piece {
  requirePrep(t.kind === (light ? "light" : "enemy"));
  const base = {
    id: identifier(t.id),
    name: text(t.name),
    x: number(t.x, -100000),
    y: number(t.y, -100000),
    angle: 0,
    fatigue: 0,
    condition: "",
    fuel: 0,
  };
  if (light)
    return {
      ...base,
      kind: "light",
      light: "Fixed",
      range: number(t.range, 1, 240),
    };
  requirePrep(t.size && Object.hasOwn(sizes, t.size));
  const hp = number(t.maxHp, 1);
  return {
    ...base,
    kind: "enemy",
    enemyId: identifier(t.enemyId),
    hidden: true,
    light: "Unlit",
    range: 0,
    size: t.size,
    ac: number(t.ac, 0, 100),
    initiative: number(t.initiative, -100, 100),
    hp,
    maxHp: hp,
  };
}

export async function prepareMap(file: File, extra: File) {
  requirePrep(extra.size <= 800000 && file.size <= 16000000);
  const raw = JSON.parse(await extra.text());
  requirePrep(raw?.format === "delve-prep-1");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  if (
    raw.source !==
    Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  )
    throw Error("This preparation belongs to a different Dungeon Scrawl file.");
  const p: Plan = await importMap(file, 0);
  requirePrep(
    Array.isArray(raw.formations) &&
      Array.isArray(raw.pieces) &&
      Array.isArray(raw.roomBook) &&
      Array.isArray(raw.references),
  );
  const ids = new Set<string>();
  function unique(v: unknown) {
    const id = identifier(v);
    requirePrep(!ids.has(id));
    ids.add(id);
    return id;
  }
  const formations = raw.formations.map(
    (g: { id: string; name: string; members: Piece[] }) => {
      requirePrep(
        Array.isArray(g.members) &&
          g.members.length > 0 &&
          g.members.length <= 100,
      );
      return {
        id: unique(g.id),
        name: text(g.name),
        members: g.members.map((t) => actor(t)),
      };
    },
  );
  const groups = new Set(ids);
  function room(r: Room, placed: boolean): Room {
    const id = unique(r.id);
    const n = text(r.number, 30);
    const sector =
      placed &&
      typeof r.zone === "string" &&
      /^sector:[a-z0-9_-]+$/i.test(r.zone);
    const zone = sector
      ? identifier(r.zone)
      : placed
        ? String(number(Number(r.zone), 0, p.labels.length - 1))
        : undefined;
    const label = zone === undefined ? undefined : p.labels[Number(zone)];
    requirePrep(
      sector
        ? id === zone && Number.isSafeInteger(r.x) && Number.isSafeInteger(r.y)
        : placed
          ? id === "label:" + zone && label?.[2] === n
          : id.startsWith("unplaced:"),
    );
    requirePrep(
      Array.isArray(r.links) &&
        r.links.every((v) => /^(journal|item|enemy):/.test(identifier(v))),
    );
    const notes: Room["notes"] = {};
    for (const k of sections)
      if (r.notes[k]) notes[k] = text(r.notes[k], 50000);
    if (r.encounter) requirePrep(groups.has(r.encounter));
    if (r.effect !== undefined) requirePrep(effects.includes(r.effect));
    return {
      id,
      number: n,
      name: text(r.name),
      notes,
      links: r.links,
      flags: [],
      connections: [],
      x: sector ? r.x : (label?.[0] ?? 0),
      y: sector ? r.y : (label?.[1] ?? 0),
      ...(zone !== undefined ? { zone } : {}),
      ...(r.effect ? { effect: r.effect } : {}),
      ...(r.encounter ? { encounter: r.encounter } : {}),
    };
  }
  const pieces = raw.pieces.map((t: Piece) => {
    const light = actor(t, true);
    unique(light.id);
    requirePrep(p.floor[key(light)] !== undefined);
    return light;
  });
  const next: Plan = {
    ...p,
    name: text(raw.name, 90),
    formations,
    pieces,
    roomBook: raw.roomBook.map((r: Room) => room(r, true)),
    references: raw.references.map((r: Room) => room(r, false)),
    dark: true,
    dynamic: true,
    away: "hide",
    random: 0,
    wander: 0,
  };
  if (raw.pits !== undefined) {
    requirePrep(Array.isArray(raw.pits) && raw.pits.length <= 32);
    next.fixtures = raw.pits.map((pit: Record<string, unknown>) => {
      const { x, y, width, height } = pit;
      requirePrep(
        typeof x === "number" &&
          typeof y === "number" &&
          Number.isSafeInteger(x) &&
          Number.isSafeInteger(y),
      );
      requirePrep(
        typeof width === "number" &&
          typeof height === "number" &&
          Number.isInteger(width) &&
          Number.isInteger(height) &&
          width >= 1 &&
          height >= 1 &&
          width * height <= 256,
      );
      return {
        id: unique(pit.id),
        kind: "Pit",
        title: text(pit.title),
        notes: text(pit.notes, 5000),
        x,
        y,
        footprint: rectangle(width, height),
        solid: true,
        retractable: true,
        hidden: false,
      };
    });
    assertFixtures(next);
  }
  // Preparation may tighten an existing door, never unlock or expose it.
  if (raw.doorRestrictions !== undefined) {
    requirePrep(
      Array.isArray(raw.doorRestrictions) &&
        raw.doorRestrictions.length <= p.doors.length,
    );
    next.doors = p.doors.slice();
    const used = new Set<number>();
    for (const entry of raw.doorRestrictions) {
      requirePrep(Array.isArray(entry) && entry.length === 3);
      const [x, y, state] = entry;
      const i = p.doors.findIndex((d) => d[0] === x && d[1] === y);
      const d = p.doors[i];
      requirePrep(
        i >= 0 &&
          !used.has(i) &&
          ((state === "secret" && d[3] === "locked") ||
            (state === "locked" && d[3] === "closed")),
      );
      next.doors[i] = [d[0], d[1], d[2], state];
      used.add(i);
    }
  }
  if (raw.doorTraps !== undefined) {
    requirePrep(
      Array.isArray(raw.doorTraps) && raw.doorTraps.length <= next.doors.length,
    );
    next.doors = next.doors.slice();
    for (const row of raw.doorTraps) {
      requirePrep(Array.isArray(row?.link) && row.link.length === 3);
      const matches = next.doors.filter(
        (d) =>
          d[0] === row.link[0] && d[1] === row.link[1] && d[2] === row.link[2],
      );
      const d = matches[0];
      requirePrep(
        matches.length === 1 &&
          !d[4]?.trap &&
          (row.state === "armed" || row.state === "disarmed") &&
          (row.close === undefined || (row.close === true && d[3] === "open")),
      );
      const name = text(row.name, 80),
        notes = text(row.notes, 2000);
      requirePrep(name.trim() && notes.trim());
      next.doors[next.doors.indexOf(d)] = [
        d[0],
        d[1],
        d[2],
        row.close ? "closed" : d[3],
        { ...d[4], trap: { name, notes, state: row.state } },
      ];
    }
  }
  // Optional reviewed room footprints replace only inferred grouping.
  // They cannot create floors, bypass walls or join two sides of a doorway.
  if (raw.regions !== undefined) {
    requirePrep(
      Array.isArray(raw.regions) && raw.regions.length <= p.labels.length + 64,
    );
    const zones = new Set<string>(),
      owners = new Map<string, string>();
    for (const r of raw.regions) {
      const z = identifier(r.zone);
      requirePrep(
        (/^sector:[a-z0-9_-]+$/i.test(z) ||
          next.roomBook?.some((v) => v.zone === z)) &&
          !zones.has(z),
      );
      zones.add(z);
      requirePrep(
        Array.isArray(r.keys) && r.keys.length > 0 && r.keys.length <= 18000,
      );
      for (const k of r.keys) {
        requirePrep(
          typeof k === "string" && Object.hasOwn(p.floor, k) && !owners.has(k),
        );
        owners.set(k, z);
      }
      const [x, y] = r.keys[0].split(",").map(Number);
      requirePrep(
        connected(p, r.keys, x + 0.5, y + 0.5).length === r.keys.length,
      );
    }
    for (const [k, z] of Object.entries(next.floor))
      next.floor[k] = owners.get(k) ?? (zones.has(z) ? "unassigned-" + z : z);
  }
  for (const r of next.roomBook ?? []) {
    if (r.zone?.startsWith("sector:")) {
      requirePrep(
        raw.regions?.some(
          (region: { zone: string }) => region.zone === r.zone,
        ) && next.floor[key(r)] === r.zone,
      );
    }
  }
  // A reviewed breach is a separate, already destroyed door on the grid.
  // Require existing floor on both sides and keep all original doors intact.
  if (raw.breaches !== undefined) {
    requirePrep(Array.isArray(raw.breaches) && raw.breaches.length <= 32);
    for (const span of raw.breaches) {
      requirePrep(Array.isArray(span) && span.length === 4);
      const [x, y, u, v] = span.map((n) => number(n, -100000, 100000));
      const len = u - x + v - y;
      requirePrep((x === u || y === v) && len >= 1 && len <= 12);
      const dx = Number(u > x),
        dy = Number(v > y);
      for (let i = 0; i < len; i++) {
        const b = { x: x + i * dx, y: y + i * dy },
          a = { x: b.x - dy, y: b.y - dx };
        requirePrep(
          next.floor[key(a)] && next.floor[key(b)] && obstructed(next, a, b),
        );
        for (const t of [0, 0.5, 1])
          requirePrep(nearestDoor(next, [b.x + dx * t, b.y + dy * t]) < 0);
      }
      const opened = door(next, strip([x, y], [u, v], 0.22), "destroyed");
      next.doors = opened.doors;
      next.drawing = opened.drawing;
    }
  }
  // Reuse small static transparent sprites. Never load external URLs from a preparation.
  if (raw.scenery !== undefined) {
    const art = next.drawing;
    const { sprites, placements } = raw.scenery;
    requirePrep(
      art &&
        Array.isArray(sprites) &&
        sprites.length <= 32 &&
        Array.isArray(placements) &&
        placements.length <= 300,
    );
    const offset = art.images.length;
    for (const src of sprites) {
      requirePrep(
        typeof src === "string" &&
          /^data:image\/webp;base64,[a-z0-9+/]+=*$/i.test(src) &&
          src.length <= 100000,
      );
      const bytes = atob(src.slice(23));
      const uint = (i: number) =>
        bytes.charCodeAt(i) +
        256 * bytes.charCodeAt(i + 1) +
        65536 * bytes.charCodeAt(i + 2);
      requirePrep(
        bytes.slice(0, 4) === "RIFF" &&
          bytes.slice(8, 16) === "WEBPVP8X" &&
          bytes.charCodeAt(20) === 16 &&
          uint(24) < 512 &&
          uint(27) < 512 &&
          bytes.length === uint(4) + 8,
      );
      art.images.push(src);
    }
    if (raw.scenery.palette !== undefined) {
      const entries = raw.scenery.palette;
      requirePrep(Array.isArray(entries) && entries.length <= 32);
      art.palette = entries.map((item: Record<string, unknown>) => {
        const image = offset + number(item.sprite, 0, sprites.length - 1);
        const bytes = atob(art.images[image].slice(23));
        const dim = (i: number) =>
          1 + bytes.charCodeAt(i) + 256 * bytes.charCodeAt(i + 1);
        return {
          name: text(item.name),
          group: text(item.group),
          image,
          width: number(item.width, 1, 6),
          aspect: dim(27) / dim(24),
        };
      });
    }
    for (const item of placements) {
      const x = number(item.x, -10000, 10000),
        y = number(item.y, -10000, 10000);
      const w = number(item.w, 1, 12),
        h = number(item.h, 1, 12);
      const zone = next.floor[key({ x, y })];
      requirePrep(zone && zone === item.zone);
      for (let i = 0; i < w; i++)
        for (let j = 0; j < h; j++)
          requirePrep(next.floor[key({ x: x + i, y: y + j })] === zone);
      const image = offset + number(item.sprite, 0, sprites.length - 1);
      const matrices: [number, number, number, number, number, number][] = [
        [w, 0, 0, h, x, y],
        [0, h, -w, 0, x + w, y],
        [-w, 0, 0, -h, x + w, y + h],
        [0, -h, w, 0, x, y + h],
      ];
      art.objects.push({
        name: text(item.name),
        image,
        width: 1,
        height: 1,
        group: "",
        public: item.visible === true,
        matrix: matrices[number(item.turn, 0, 3)],
      });
    }
  }
  if (raw.interactions !== undefined) {
    requirePrep(
      Array.isArray(raw.interactions) && raw.interactions.length <= 100,
    );
    for (const row of raw.interactions) {
      const x = number(row.x, -10000),
        y = number(row.y, -10000),
        id = unique(row.id);
      requirePrep(
        next.floor[key({ x, y })] && next.floor[key({ x, y })] === row.zone,
      );
      const base = {
        x,
        y,
        id,
        title: text(row.title),
        notes: text(row.notes, 5000),
        hidden: row.hidden !== false,
      };
      const list = (next.fixtures ??= []);
      if (row.kind === "Lever") {
        const link = row.doorLink;
        requirePrep(
          (row.needle === undefined || row.needle === "armed") &&
            Array.isArray(link) &&
            link.length === 3 &&
            leverDoor(next.doors, link as [number, number, boolean]),
        );
        list.push({
          ...base,
          kind: "Lever",
          ...(row.needle === "armed" ? { needle: "armed" as const } : {}),
          doorLink: [link[0], link[1], link[2]],
        });
      } else {
        requirePrep(row.kind === "Chest" && raw.scenery);
        const index = number(
          row.placement,
          0,
          raw.scenery.placements.length - 1,
        );
        const placement = raw.scenery.placements[index];
        const obj =
          next.drawing!.objects[
            next.drawing!.objects.length - raw.scenery.placements.length + index
          ];
        requirePrep(
          placement.x === x &&
            placement.y === y &&
            placement.w === 1 &&
            placement.h === 1 &&
            !obj.fixtureId,
        );
        obj.fixtureId = id;
        obj.public = false;
        requirePrep(
          (row.locked === undefined || typeof row.locked === "boolean") &&
            (row.needle === undefined || row.needle === "armed"),
        );
        list.push({
          ...base,
          kind: "Chest",
          searchable: true,
          ...(row.locked ? { locked: true } : {}),
          ...(row.needle ? { needle: "armed" as const } : {}),
        });
      }
    }
    assertFixtures(next);
  }
  if (new TextEncoder().encode(JSON.stringify(next)).length > 800000)
    throw Error("Prepared map exceeds the save limit.");
  return next;
}
