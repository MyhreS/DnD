import { Bearing, north } from "./orientation";
import { encodePlan } from "./planCodec";
import { groundLabel, crossingLabel, legCosts } from "./terrain";
import {
  charge,
  budget,
  modes,
  modeSpeed,
  overrideFeet,
  setFeet,
} from "./movement";
import { findPath, traceRoute, routePreview } from "./route";
import {
  record,
  step,
  fogEdit,
  replayFog,
  replayMove,
  type History,
  type FogEdit,
  type MoveEdit,
} from "./playHistory";
import { prepareMap } from "./preparation";
import { Online } from "./Online";
import { forgetGroup } from "./encounterTables";
import { useMemo } from "react";
import { DungeonViews } from "./dungeonContext";
import { ViewMenu } from "./BoardViews";
import { distance as rulerDistance } from "./senses";
import { defaultLayers, type Ruler, type PlayerLayers } from "./audience";
import { DungeonSound } from "./DungeonSound";
import { ObjectPanel, ObjectPicker } from "./ObjectPanel";
import type { Kind } from "./fixtures";
import {
  rooms,
  roomTitle,
  newRoom,
  fogRoom,
  roomCells,
  saveRoom,
  type Room,
} from "./rooms";
import { RoomPanel } from "./RoomPanel";
import { BoardButton } from "../board/Board";
import { PlayerMap } from "./PlayerMap";
import { useLayoutEffect, useRef } from "react";
import { RestContext } from "../battles/lib/restOrder";
import { encounterCombatants } from "@/features/game/lib/combatPresentation";
import {
  useCombatStore,
  useSessionCombatants,
} from "@/features/play/store/combatStore";
import { LinkedHealth } from "./linked";
import {
  actor,
  roomDeployment,
  lineupCurrent,
  linkedFoe,
  battleResults,
  moveFormation,
  placement,
  saveFormation,
  lineup,
} from "./formations";
import type { EncounterPlan } from "../battles/lib/encounters";
import { TokenLibrary } from "./TokenLibrary";
import { closingOn, spawnHP, copyName } from "./tokens";
import { occupied, location, sizes, tokenSize } from "./tokens";
import { profile } from "../bestiary/lib/profile";
import { senses } from "./senses";
import { brushes, footprint, type Brush } from "./fog";
import { frameCells, frameToken, editedPlan } from "./framing";
import { DoorBar } from "./DoorBar";
import { restoreGeometry } from "./blueprints";
import { Studio, SiteNotes } from "./Studio";
import { studioMap } from "./blueprints";
import { nearestDoor } from "./obstruction";
import { initialView } from "./atlas";
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import { Sources } from "../board/Find";
import { TokenReference } from "./TokenReference";
import type { SessionScreenController } from "../display/lib/session";
import { useShelf } from "../reference/model";
import { Chart, type Camera } from "./Chart";
import { March, MarchContext, Track, Light, type Edit } from "./Track";
import { Connections } from "./Connections";
import { usePlans } from "./store";
import {
  blank,
  key,
  lastLight,
  point,
  type Plan,
  type Piece,
  type Point,
} from "./model";
import { importMap } from "./importMap";
import "./delve.css";

function fit(p: Plan) {
  return floorCamera(p.floor);
}
function floorCamera(floor?: Plan["floor"]) {
  return frameCells(Object.keys(floor ?? {}), 1.5, 12);
}
type Controls = {
  playerCam: Camera;
  held: boolean;
  hold: (camera?: Camera) => void;
  rotateMap: () => void;
  phase: "Setup" | "Test" | "Play";
  switchPhase: (next: "Setup" | "Test" | "Play") => void;
  commitPair: ReturnType<typeof usePlans>["commitPair"];
  line?: Ruler;
  measure: (v?: Ruler) => void;
  resume?: () => void;
  layers: PlayerLayers;
  setLayer: (key: keyof PlayerLayers, value: boolean) => void;
  initiative: boolean;
  showInitiative: (enabled: boolean) => void;
  unchanged: (map: string, foes: Piece[]) => boolean;
  bind: (
    map: string,
    tokens: string[],
    game: string,
    encounter: number,
    rows: string[],
  ) => void;
  cam: Camera;
  move: (v: Camera) => void;
  session: SessionScreenController;
  id: string;
  select: (id: string) => void;
  plans: Record<string, Plan>;
  add: (plan?: Plan) => void;
  status: string;
  retry?: () => void;
  conflict?: boolean;
};
const Context = createContext<Controls | null>(null);
export function DelveProvider({
  game,
  session,
  children,
}: {
  session: SessionScreenController;
  children: ReactNode;
  game: import("@/types").Game | null;
}) {
  const { scope } = useShelf();
  const liveStore = usePlans(scope);
  const [phase, setPhase] = useState<"Setup" | "Test" | "Play">("Play");
  const [trial, setTrial] = useState<Record<string, Plan>>({});
  const testing = phase === "Test";
  const { plans, save, commitPair, status, retry, conflict, recover } = testing
    ? {
        ...liveStore,
        plans: trial,
        status: "Test only · changes discarded on exit",
        retry: undefined,
        conflict: false,
        save: (key: string, value: Plan) =>
          setTrial((prev) => ({ ...prev, [key]: value })),
        commitPair: async (
          a: string,
          source: Plan,
          b: string,
          target: Plan,
        ) => {
          setTrial((prev) => ({ ...prev, [a]: source, [b]: target }));
          return true;
        },
      }
    : liveStore;
  function switchPhase(next: typeof phase) {
    if (next === phase) return;
    if (
      testing &&
      !window.confirm(
        "Leave Test and discard all practice moves and stretches?",
      )
    )
      return;
    if (screen.scene === "delve") session.ready();
    setTrial(next === "Test" ? structuredClone(liveStore.plans) : {});
    setPhase(next);
    setRequest({ map: "", formation: "" });
    setRuler(undefined);
    hold();
    rememberCamera(null);
  }
  const current = useRef<{ plans: typeof plans; save: typeof save } | null>(
    null,
  );
  useLayoutEffect(() => {
    current.current = { plans, save };
    return () => {
      current.current = null;
    };
  }, [plans, save]);
  const bind: Controls["bind"] = (map, tokens, game, encounter, rows) => {
    const state = current.current,
      plan = state?.plans[map];
    if (!state || !plan || rows.length < tokens.length) return;
    const pieces = plan.pieces.map((v) => {
      const index = tokens.indexOf(v.id);
      return index < 0
        ? v
        : { ...v, battleLink: { game, encounter, row: rows[index] } };
    });
    try {
      state.save(map, { ...plan, pieces });
    } catch {
      window.alert(
        "Battle started. The map could not save its token links. Manage HP in Battles.",
      );
    }
  };
  const [chosen, choose] = useState(""),
    [view, move] = useState<Camera>();
  const id = plans[chosen] ? chosen : Object.keys(plans)[0],
    p = plans[id],
    floor = p?.floor,
    overview = useMemo(() => floorCamera(floor), [floor]),
    cam = view || overview;
  const [angles, turn] = useState<Record<string, number>>({});
  const [prefs, setPrefs] = useState({ key: "", layers: defaultLayers });
  const layerKey = JSON.stringify([scope.uid, scope.worldId, game?.id, id]);
  const [framing, setFraming] = useState<{ scope: string; camera: Camera }>();
  const held = framing?.scope === layerKey;
  const playerCam = held ? framing.camera : cam;
  function hold(camera?: Camera) {
    setFraming(camera ? { scope: layerKey, camera } : undefined);
  }
  const layers = prefs.key === layerKey ? prefs.layers : defaultLayers;
  const [ruler, setRuler] = useState<{ key: string; value?: Ruler }>();
  const line = ruler?.key === layerKey ? ruler.value : undefined;
  const [sharing, setSharing] = useState("");
  const scopeKey = game?.combat?.active
    ? JSON.stringify([
        scope.uid,
        scope.worldId,
        id,
        game.id,
        game.combat.encounterId,
      ])
    : "";
  const initiative = !!scopeKey && sharing === scopeKey;
  const screen = useSyncExternalStore(session.subscribe, session.snapshot);
  const [last, rememberCamera] = useState<{
    scope: string;
    cam: Camera;
    host: HTMLElement;
  } | null>(null);
  if (!screen.host || !p || screen.scene === "ready") {
    if (last) rememberCamera(null);
  } else if (
    screen.scene === "delve" &&
    (last?.host !== screen.host ||
      last.scope !== layerKey ||
      last.cam.x !== playerCam.x ||
      last.cam.y !== playerCam.y ||
      last.cam.width !== playerCam.width)
  ) {
    rememberCamera({ scope: layerKey, cam: playerCam, host: screen.host });
  }
  const [boardRoom, setBoardRoom] = useState({ map: "", room: "" });
  const [request, setRequest] = useState({ map: "", formation: "" });
  function select(next: string) {
    setRequest({ map: "", formation: "" });
    setBoardRoom({ map: "", room: "" });
    hold();
    rememberCamera(null);
    if (screen.scene === "delve") session.ready();
    setRuler(undefined);
    setPrefs({ key: "", layers: defaultLayers });
    choose(next);
    move(undefined);
  }
  function add(plan?: Plan) {
    const name = plan?.name || window.prompt("New grid name")?.trim();
    if (!name) return;
    const next = crypto.randomUUID();
    save(next, plan ?? blank(name));
    select(next);
  }
  const edit: Edit = (delta) => {
    save(
      id,
      phase === "Setup" || ("stretchUndo" in delta && !delta.stretchUndo)
        ? { ...p, ...delta }
        : editedPlan(p, delta),
    );
  };
  return (
    <Bearing.Provider value={angles[id] ?? 0}>
      <Context.Provider
        value={{
          phase,
          switchPhase,
          rotateMap: () =>
            turn((a) => ({ ...a, [id]: ((a[id] ?? 0) + 3) % 4 })),
          commitPair,
          playerCam,
          held,
          hold,
          session,
          initiative,
          layers,
          line,
          measure: (value) => setRuler({ key: layerKey, value }),
          resume:
            last &&
            last.host === screen.host &&
            last.scope === layerKey &&
            screen.scene !== "delve" &&
            screen.scene !== "ready"
              ? () => {
                  if (held) hold(last.cam);
                  else move(last.cam);
                  session.show("delve");
                }
              : undefined,
          setLayer: (key, value) =>
            setPrefs((prev) => ({
              key: layerKey,
              layers: {
                ...(prev.key === layerKey ? prev.layers : defaultLayers),
                [key]: value,
              },
            })),
          showInitiative: (on) => setSharing(on ? scopeKey : ""),
          cam,
          move,
          select,
          plans,
          id,
          add,
          status,
          conflict,
          retry: conflict
            ? () => {
                const next = recover();
                if (next) select(next);
              }
            : retry,
          bind,
          unchanged: (map, foes) =>
            lineupCurrent(foes, current.current?.plans[map]?.pieces),
        }}
      >
        <MarchContext.Provider
          value={
            p
              ? { p, edit, setup: phase === "Setup", testing: phase !== "Play" }
              : null
          }
        >
          <DungeonViews.Provider
            value={
              p
                ? {
                    id,
                    cam,
                    overview,
                    game,
                    roomId: boardRoom.map === id ? boardRoom.room : "",
                    selectRoom: (room) => setBoardRoom({ map: id, room }),
                    queued: request.map === id ? request.formation : "",
                    queue: (formation) => setRequest({ map: id, formation }),
                    preview: (
                      <PlayerMap
                        p={p}
                        cam={playerCam}
                        game={game}
                        id={id}
                        enabled={initiative}
                        layers={layers}
                        line={line}
                      />
                    ),
                  }
                : null
            }
          >
            {children}
          </DungeonViews.Provider>
          {p &&
            screen.host &&
            screen.scene === "delve" &&
            createPortal(
              <div
                style={{
                  position: "absolute",
                  inset: "var(--delve-clock-space,0px) 0 0",
                  display: "grid",
                  placeItems: "center",
                  background: "black",
                }}
              >
                <div
                  style={{
                    width:
                      "min(100vw, calc((100vh - var(--delve-clock-space,0px)) * 1.6666))",
                  }}
                >
                  <PlayerMap
                    p={p}
                    cam={playerCam}
                    game={game}
                    id={id}
                    enabled={initiative}
                    layers={layers}
                    line={line}
                  />
                </div>
              </div>,
              screen.host,
            )}
        </MarchContext.Provider>
      </Context.Provider>
    </Bearing.Provider>
  );
}
type Bridge = {
  party: import("@/types").GameParticipant[];
  game: import("@/types").Game | null;
  available: boolean;
  running: boolean;
  review: (plan: EncounterPlan) => void;
};
export function Delves({ bridge }: { bridge: Bridge }) {
  const c = useContext(Context)!,
    ctx = useContext(MarchContext);
  if (!ctx)
    return (
      <div className="delve-ui">
        <p role="status">{c.status}</p>
        {c.retry && <button onClick={c.retry}>Reload dungeon maps</button>}
      </div>
    );
  return <Run bridge={bridge} key={c.phase + c.id} {...ctx} {...c} />;
}
function Run({
  rotateMap,
  phase,
  switchPhase,
  commitPair,
  initiative,
  showInitiative,
  layers,
  setLayer,
  line,
  measure,
  unchanged,
  bind,
  bridge,
  playerCam,
  held,
  hold,
  cam,
  move,
  p,
  edit,
  plans,
  id,
  select,
  add,
  session,
  status,
  retry,
  conflict,
}: Controls & { p: Plan; edit: Edit; bridge: Bridge }) {
  const direction = (north(p) + useContext(Bearing)) % 4;
  const [workspace, openStudio] = useState(
    p.drawing && !Object.keys(p.floor).length ? "Build" : "Play",
  );
  const [newName, nameDungeon] = useState<string | null>(null);
  const [prep, attachPrep] = useState<File>();
  const [restore, review] = useState<Plan>();
  const [override, allow] = useState(phase === "Setup");
  const [fogHistory, setFogHistory] = useState<History<FogEdit>>({
    past: [],
    future: [],
  });
  const [confirmFog, confirmChange] = useState("");
  function changeFog(seen: string[], concealed: string[], dynamic = p.dynamic) {
    const next = { seen, concealed, dynamic };
    const entry = fogEdit(p, next);
    if (entry) {
      setFogHistory(record(fogHistory, entry, 20));
      edit(next);
    }
    confirmChange("");
  }
  function travelFog(redo: boolean) {
    const entry = (redo ? fogHistory.future : fogHistory.past).at(-1);
    if (!entry) return;
    edit(replayFog(p, entry, redo));
    setFogHistory(step(fogHistory, redo));
    confirmChange("");
    setReview(undefined);
    plot([]);
  }
  const [doorIndex, selectDoor] = useState(-1);
  const [notice, report] = useState("");
  const [view, setView] = useState(initialView);
  const [roomReview, setReview] = useState<{
    plan: Plan;
    tool: string;
    cells: string[];
  }>();
  const [panel, showPanel] = useState(phase === "Setup" ? "Party" : "Map");
  function removePiece(piece: Piece) {
    if (
      !window.confirm(
        "Remove " +
          piece.name +
          " at (" +
          piece.x +
          ", " +
          piece.y +
          ") from this map only? This keeps the character and campaign records.",
      )
    )
      return;
    setHistory({ past: [], future: [] });
    setMarked(marked.filter((id) => id !== piece.id));
    edit({
      pieces: p.pieces.filter((v) => v.id !== piece.id),
      ...(p.viewer === piece.id ? { viewer: "" } : {}),
    });
    if (selected === piece.id) focus("");
    setPath(undefined);
  }
  function locateHunter(piece: Piece) {
    focus(piece.id);
    setMarked([]);
    stage("");
    mode("Move");
    showPanel("Map");
    move({ x: piece.x + 0.5, y: piece.y + 0.5, width: 16 });
    requestAnimationFrame(() =>
      chartBox.current?.scrollIntoView({ block: "center" }),
    );
  }
  const [tool, mode] = useState("Move"),
    [selected, focus] = useState(""),
    [radius, brush] = useState(1);
  const reviewing =
    roomReview?.plan === p && roomReview.tool === tool && workspace === "Play"
      ? roomReview.cells
      : undefined;
  const [marked, setMarked] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Kind>("Chest");
  const [objectAt, inspectObject] = useState<{ x: number; y: number }>();
  const views = useContext(DungeonViews);
  const [room, setRoom] = useState<Room>();
  function inspect(next?: Room) {
    setRoom(next);
    if (next) views?.selectRoom(next.id);
  }
  const [boundary, outline] = useState<{ room: Room; first?: Point }>();
  const chartBox = useRef<HTMLDivElement>(null);
  const catalogue = rooms(p);
  type Wave = {
    plan: Plan;
    group: { id: string; name: string };
    result: NonNullable<ReturnType<typeof roomDeployment>>;
    cells: string[];
  };
  const [bookmarkName, nameBookmark] = useState("");
  const bookmarks = p.cameraBookmarks ?? [];
  const [armed, arm] = useState("");
  const [wave, setWave] = useState<Wave>();
  const previewWave =
    wave?.plan === p &&
    wave.group.id === armed &&
    workspace === "Play" &&
    tool === "Move"
      ? wave
      : undefined;
  function stage(id: string) {
    setWave(undefined);
    setReview(undefined);
    arm(id);
  }
  function commitWave(group: Wave["group"], result: Wave["result"]) {
    const remaining = result.reserves[group.id]?.length ?? 0;
    const update = { pieces: result.pieces, reserves: result.reserves };
    if (
      new TextEncoder().encode(encodePlan({ ...p, ...update })).length > 800000
    ) {
      report("Not enough map space for this deployment.");
      return;
    }
    edit(update);
    setMarked(result.ids);
    focus(result.ids[0]);
    stage("");
    mode("Move");
    report(
      group.name +
        " · " +
        result.ids.length +
        " concealed · " +
        remaining +
        " in reserve",
    );
  }
  const [history, setHistory] = useState<History<MoveEdit>>({
    past: [],
    future: [],
  });
  const members = p.pieces.filter((v) => actor(v) && marked.includes(v.id));
  const foes = members.filter((v) => v.kind === "enemy");
  const groups = p.formations ?? [];
  function toggle(id: string) {
    setMarked((old) =>
      old.includes(id) ? old.filter((k) => k !== id) : [...old, id],
    );
  }
  function moveBy(id: string, dx: number, dy: number, seat = false) {
    const ids = !seat && marked.includes(id) ? members.map((v) => v.id) : [id];
    const next = moveFormation(p, ids, dx, dy, !seat && override);
    if (!next) {
      report("Move blocked. Check the path and space for every token.");
      return false;
    }
    if (!dx && !dy) return false;
    const feet = 5 * Math.hypot(dx, dy);
    const costs = legCosts(p, ids, next);
    setHistory((previous) =>
      record(
        previous,
        {
          round,
          feet,
          costs,
          before: placement(p.pieces, ids),
          after: placement(next, ids),
          dx,
          dy,
        },
        30,
      ),
    );
    edit({ pieces: charge(next, ids, round, costs) });
    report(
      ids.length + " moved · " + (5 * Math.hypot(dx, dy)).toFixed(1) + " ft.",
    );
    return true;
  }
  function travelMove(redo: boolean) {
    const entry = (redo ? history.future : history.past).at(-1);
    if (!entry) return;
    const next = replayMove(p, entry, redo, override);
    if (!next) {
      report(
        "Cannot restore this move. Check token positions, obstacles and available space.",
      );
      return;
    }
    edit({
      pieces:
        entry.round === round
          ? charge(
              next,
              entry.before.map((v) => v.id),
              round,
              entry.costs ?? entry.feet ?? 0,
              redo ? 1 : -1,
            )
          : next,
    });
    setHistory(step(history, redo));
    report(
      redo ? "Move reapplied." : "Positions restored. Exploration retained.",
    );
  }
  function saveGroup() {
    try {
      const group = saveFormation(title, foes, crypto.randomUUID());
      if (groups.some((g) => g.name.toLowerCase() === group.name.toLowerCase()))
        throw Error("Choose another encounter name.");
      const formations = [...groups, group];
      if (
        new TextEncoder().encode(encodePlan({ ...p, formations })).length >
        760000
      )
        throw Error("Not enough map space to save this group.");
      edit({ formations });
      report("Saved " + group.name + " with " + foes.length + " enemies.");
      setTitle("");
    } catch (e) {
      report((e as Error).message);
    }
  }
  const rest = useContext(RestContext);
  const busy = useCombatStore((state) => state.busy);
  async function prepare() {
    if (phase !== "Play") return;
    try {
      if (
        foes.some(
          (v) => !source.enemies.some((e) => e.id === v.enemyId && !e.archived),
        )
      )
        throw Error("A selected enemy is unavailable in the Bestiary.");
      const table = lineup(foes, title || p.name);
      const ids = foes.map((v) => v.id);
      table.isCurrent = () => unchanged(id, foes);
      table.onLinked = (game, encounter, rows) =>
        bind(id, ids, game, encounter, rows);
      table.mapRows?.forEach((row, i) => {
        row.token = JSON.stringify([id, ids[i]]);
      });
      if (!bridge.running) return bridge.review(table);
      const game = bridge.game,
        encounter = game?.combat;
      if (
        !game ||
        game.status !== "active" ||
        !encounter?.active ||
        !rows ||
        busy
      )
        return;
      if (foes.some((v) => linkedFoe(v, game, rows, id)))
        throw Error("Select only enemies outside the current fight.");
      if (
        !window.confirm(
          "Add this group to round " +
            encounter.round +
            "? Players will see these names in Battles even if the tokens are concealed. Stats stay hidden. Groups placed before the current turn act next round.\n\n" +
            foes.map((v) => v.name).join(", "),
        )
      )
        return;
      const store = useCombatStore.getState();
      if (
        store._gameId !== game.id ||
        store._publicView ||
        store.busy ||
        !store.loaded
      )
        return;
      const ok = await store.startSessionEncounter(game.id, {
        mode: "reinforce",
        encounter,
        rest: rest ?? {},
        enemies: [],
        combatantIds: encounterCombatants(rows, encounter).map((row) => row.id),
        pcs: bridge.party.flatMap((pc) =>
          pc.characterId
            ? [{ characterId: pc.characterId, name: pc.name, dexMod: 0 }]
            : [],
        ),
        opponents: foes.map((v, i) => ({
          template: source.enemies.find((e) => e.id === v.enemyId)!,
          targetId: null,
          hidden: true,
          mapRow: table.mapRows![i],
          onLinked: table.onLinked,
        })),
      });
      if (!ok)
        throw Error(
          useCombatStore.getState().error ??
            "Check the current battle and try again.",
        );
      setMarked([]);
      report("Reinforcements joined as one group. The current turn continues.");
    } catch (e) {
      report((e as Error).message);
    }
  }
  const [style, setStyle] = useState<Brush>("Square");
  const [vertices, plot] = useState<Point[]>([]);
  const marking = ["Reveal", "Hide"].includes(tool);
  const pending = marking ? footprint(p, style, vertices, radius) : [];
  function mark(keys: string[], hide = tool.startsWith("Hide")) {
    const seen = new Set(p.seen),
      concealed = new Set(p.concealed);
    for (const k of keys) {
      if (hide) {
        seen.delete(k);
        concealed.add(k);
      } else {
        seen.add(k);
        concealed.delete(k);
      }
    }
    if (keys.length) changeFog([...seen], [...concealed]);
    plot([]);
  }
  const { data } = useShelf(),
    source = useContext(Sources)!;
  const t = p.pieces.find((v) => v.id === selected);
  const [follow, setFollow] = useState(false);
  const [autoRoute, setAutoRoute] = useState(false);
  const [routeError, routeMessage] = useState("");
  const [path, setPath] = useState<{
    plan: Plan;
    leader: string;
    stops: Point[];
    checkpoints: number[];
  }>();
  const hunters = p.pieces.filter((v) => v.kind === "hunter");
  const subset = hunters.filter((v) => marked.includes(v.id));
  const file = subset.length >= 2 ? subset : hunters;
  const marching = tool === "Route" && follow && file.length > 1;
  const leader = marching
    ? file[0]
    : tool === "Route" && t && actor(t)
      ? t
      : undefined;
  const routeIds = marching
    ? file.map((t) => t.id)
    : leader
      ? marked.includes(leader.id)
        ? members.map((m) => m.id)
        : [leader.id]
      : [];
  const stops =
    leader && path?.plan === p && path.leader === leader.id ? path.stops : [];
  const checkpoints = stops.length && path ? path.checkpoints : [];
  const preview =
    leader && stops.length
      ? routePreview(
          p,
          routeIds,
          [{ x: leader.x, y: leader.y }, ...stops],
          override,
          marching,
        )
      : undefined;
  function finishRoute() {
    if (!leader || !preview?.plan) return;
    const result = traceRoute(
      p,
      routeIds,
      preview.legs,
      override,
      true,
      marching,
    );
    if (!result.plan) return;
    const end = stops[stops.length - 1];
    const next = result.plan;
    setHistory(
      record(
        history,
        {
          round,
          feet: result.feet,
          costs: result.costs,
          before: placement(p.pieces, routeIds),
          after: placement(next.pieces, routeIds),
          dx: end.x - leader.x,
          dy: end.y - leader.y,
          legs: preview.legs,
          march: marching,
        },
        30,
      ),
    );
    edit({
      pieces: charge(next.pieces, routeIds, round, result.costs),
      seen: next.seen,
    });
    report(routeIds.length + " moved · " + result.feet.toFixed(1) + " ft.");
    setPath(undefined);
    mode("Move");
  }

  const rows = useSessionCombatants(bridge.game?.id ?? null);
  const turn = phase === "Play" ? bridge.game?.combat : undefined;
  const round = turn?.active
    ? JSON.stringify([bridge.game?.id, turn.encounterId, turn.round])
    : "";
  function sourceSpeed(v: Piece) {
    if (!v.enemyId || v.speed) return v.speed;
    const enemy = source.enemies.find((e) => e.id === v.enemyId);
    return enemy
      ? profile(source.tactics.get(enemy.id), enemy.note).speed
      : undefined;
  }
  function movementLabel(v: Piece, feet = 0) {
    const { remaining, text } = budget(v, round, feet, sourceSpeed(v));
    return (
      <strong
        style={{
          color:
            remaining !== undefined && remaining < 0 ? "#ffa58d" : "#8ddfcf",
        }}
      >
        {v.travelMode && v.travelMode !== "Walk" ? v.travelMode + " · " : ""}
        {text}
      </strong>
    );
  }
  const currentActor =
    turn?.active &&
    rows?.find(
      (row) =>
        row.id === turn.turnId && (row.encounterId ?? 0) === turn.encounterId,
    );
  const acting =
    currentActor &&
    p.pieces.find((piece) =>
      currentActor.kind === "pc"
        ? piece.kind === "hunter" &&
          !!piece.hunterId &&
          piece.hunterId === currentActor.characterId
        : linkedFoe(piece, bridge.game, rows, id) === currentActor,
    );
  const defeated = new Set(
    p.pieces
      .filter((piece) => {
        const foe = linkedFoe(piece, bridge.game, rows, id);
        return foe
          ? foe.defeated || foe.currentHp === 0
          : piece.kind === "enemy" && piece.hp === 0;
      })
      .map((piece) => piece.id),
  );
  const results = battleResults(p.pieces, bridge.game, rows, id);
  const changed = results.filter(
    (v, i) => v.hp !== p.pieces[i].hp || v.maxHp !== p.pieces[i].maxHp,
  ).length;
  const repairs = results.filter(
    (v, i) => v.battleLink !== p.pieces[i].battleLink,
  ).length;
  const linked = t && linkedFoe(t, bridge.game, rows, id);
  const stat = t?.enemyId
    ? source.enemies.find((e) => e.id === t.enemyId)
    : undefined;
  const pictures = stat ? data.links[stat.id]?.images : undefined;
  const live =
    useSyncExternalStore(session.subscribe, session.snapshot).scene === "delve";
  function patch(delta: Partial<Piece>) {
    edit({ pieces: p.pieces.map((v) => (v === t ? { ...v, ...delta } : v)) });
  }
  function put(
    kind: Piece["kind"],
    name: string,
    look?: string,
    image?: string,
    link?: string,
    at?: Point,
  ) {
    if (!Object.keys(p.floor).length) {
      report("Draw a room in Build first.");
      return;
    }
    if (kind === "hunter") {
      const existing = hunters.find((h) =>
        link
          ? h.hunterId === link
          : !h.hunterId &&
            h.name.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      if (existing) {
        locateHunter(existing);
        report(name + " is already on this map.");
        return;
      }
    }
    const enemy =
      kind === "enemy" ? source.enemies.find((e) => e.id === link) : undefined;
    const sheet = enemy
      ? profile(source.tactics.get(enemy.id), enemy.note)
      : undefined;
    const size = tokenSize(
      sheet?.metrics.find(([k]) => k === "Size")?.[1] ?? "",
    );
    const hp = spawnHP(
      sheet?.group ?? "",
      sheet?.hp ?? "",
      enemy?.maxHp ?? undefined,
    );
    const piece: Piece = {
      x: 0,
      y: 0,
      size,
      enemyId: enemy?.id,
      hunterId: kind === "hunter" ? link : undefined,
      hp,
      maxHp: hp,
      ac: enemy?.ac ?? undefined,
      speed: sheet?.speed,
      initiative: enemy?.initiative ?? undefined,
      id: crypto.randomUUID(),
      name: copyName(name, p.pieces),
      kind,
      look,
      image,
      angle: 0,
      light: kind === "light" ? "Fixed" : "Unlit",
      fuel: 0,
      condition: "",
      range: 20,
      fatigue: 0,
      hidden: kind === "enemy",
    };
    const distance = (a: Point) =>
      Math.hypot(a.x + sizes[size] / 2 - cam.x, a.y + sizes[size] / 2 - cam.y);
    const free = at
      ? [at]
      : Object.keys(p.floor)
          .map(point)
          .sort((a, b) => distance(a) - distance(b));
    let placed: Piece | undefined;
    for (const a of free) {
      placed = location(p, piece, a);
      if (placed) break;
    }
    if (!placed) {
      report("No free floor space for this creature.");
      return;
    }
    report("");
    edit({
      pieces: [...p.pieces, placed],
      recent: enemy
        ? [enemy.id, ...(p.recent ?? []).filter((k) => k !== enemy.id)].slice(
            0,
            30,
          )
        : p.recent,
    });
    setMarked([]);
    stage("");
    focus(piece.id);
    mode("Move");
  }
  function spawn(id: string, at?: Point) {
    const e = source.enemies.find((v) => v.id === id && !v.archived);
    if (e) put("enemy", e.name, undefined, data.links[id]?.images?.[0], id, at);
  }
  function pick(a: Point, b: Point, token?: string, exact?: [number, number]) {
    report("");
    if (tool === "Route") {
      if (
        !leader ||
        (!marching && !stops.length && token && token !== leader.id)
      ) {
        if (token && p.pieces.some((v) => v.id === token && actor(v))) {
          focus(token);
          setPath(undefined);
        }
        return;
      }
      routeMessage("");
      if (key(stops.at(-1) ?? leader) === key(b)) return;
      const board = preview?.plan ?? p;
      const segment =
        autoRoute || marching
          ? findPath(board, marching ? [leader.id] : routeIds, leader.id, b)
          : [b];
      if (!segment || preview?.blocked) {
        routeMessage(
          "No clear route. Try another square or remove the last stop.",
        );
        return;
      }
      setPath({
        plan: p,
        leader: leader.id,
        stops: [...stops, ...segment],
        checkpoints: [...checkpoints, stops.length],
      });
      return;
    }
    if (tool === "Measure") {
      measure(line && line[0] === line[1] ? [line[0], b] : [b, b]);
      return;
    }
    const s = key(b),
      zone = p.floor[s];
    if (tool === "Object" && !armed) {
      inspectObject(b);
      return;
    }
    if (tool === "Boundary" && boundary) {
      if (!boundary.first) {
        outline({ ...boundary, first: b });
        report("Choose the opposite corner.");
        return;
      }
      const { x, y } = boundary.first;
      const next: Room = {
        ...boundary.room,
        bounds: [
          Math.min(x, b.x),
          Math.min(y, b.y),
          Math.max(x, b.x),
          Math.max(y, b.y),
        ],
      };
      if (!roomCells(p, next).length) {
        report("No floor here. Choose another corner.");
        return;
      }
      try {
        edit({ roomBook: saveRoom(p, next) });
      } catch (e) {
        report((e as Error).message);
        return;
      }
      outline(undefined);
      mode("Move");
      inspect(next);
      return;
    }
    if (tool === "New room") {
      if (zone === undefined) {
        report("Choose a floor square.");
        return;
      }
      inspect({
        ...newRoom(
          "custom:" + crypto.randomUUID(),
          b.x + 0.5,
          b.y + 0.5,
          String(catalogue.length + 1),
        ),
        zone,
      });
      mode("Move");
      return;
    }
    if (armed) {
      const group = groups.find((g) => g.id === armed);
      if (!group) return;
      setWave(undefined);
      const result = roomDeployment(p, group, b, () => crypto.randomUUID());
      if (!result) {
        report("No safe placement here. Choose another room or free a square.");
        return;
      }
      if (result.adjusted) {
        report("");
        setWave({
          plan: p,
          group,
          result,
          cells: [
            ...new Set(
              result.pieces
                .slice(p.pieces.length)
                .flatMap((t) => occupied(t).map(key)),
            ),
          ],
        });
      } else commitWave(group, result);
      return;
    }
    if (tool === "Select") {
      if (token && p.pieces.some((v) => v.id === token && actor(v))) {
        toggle(token);
        focus(token);
      }
      return;
    }
    if (tool === "Door") {
      const i = nearestDoor(p, exact ?? [a.x + 0.5, a.y + 0.5]);
      selectDoor(i);
      return;
    }
    if (tool === "Move") {
      const actor = token ? p.pieces.find((r) => r.id === token) : t;
      if (!actor) return;
      if (token) focus(token);
      const target = token
        ? { x: actor.x + b.x - a.x, y: actor.y + b.y - a.y }
        : b;
      if (key(actor) === key(target)) return;
      moveBy(actor.id, target.x - actor.x, target.y - actor.y);
      return;
    }
    if (tool.endsWith("room")) {
      setReview(undefined);
      const cells = fogRoom(p, b.x, b.y);
      if (cells === null)
        report(
          "Overlapping boundaries. Open the room directory to choose a room.",
        );
      else if (cells.length > 100) setReview({ plan: p, tool, cells });
      else if (cells.length) mark(cells);
    } else if (marking) {
      if (style === "Polygon" || style === "Corridor") plot([...vertices, b]);
      else mark(footprint(p, style, [b], radius));
    }
  }
  function zoom(mult: number) {
    move({ ...cam, width: Math.min(300, Math.max(6, cam.width * mult)) });
  }
  if (restore) {
    const next = restoreGeometry(p, restore);
    return (
      <section className="delve-ui delve-run" data-phase={phase}>
        <div className="delve-row">
          <strong>Drawing preview</strong>
          <button onClick={() => review(undefined)}>Cancel</button>
          <button
            onClick={() => {
              if (live) session.ready();
              edit(next);
              review(undefined);
            }}
          >
            Use original drawing
          </button>
        </div>
        <p>
          All {p.doors.length} doors and {Object.keys(p.floor).length} squares
          match. Keeps exploration, room groups, occupants, lighting and door
          states.
        </p>
        <Chart
          p={next}
          cam={fit(next)}
          view={{ ...initialView, overlay: true }}
        />
      </section>
    );
  }
  const roomTools = (
    <div className="delve-row">
      <select
        aria-label="Room directory"
        value=""
        onChange={(e) =>
          inspect(catalogue.find((r) => r.id === e.target.value))
        }
      >
        <option value="">Rooms · {catalogue.length}</option>
        {catalogue.map((r) => (
          <option key={r.id} value={r.id}>
            {roomTitle(r)}
          </option>
        ))}
      </select>
      {room && (
        <RoomPanel
          key={room.id}
          room={room}
          frame={
            workspace === "Play"
              ? (cells) => {
                  hold(playerCam);
                  move(frameCells(cells));
                  inspect(undefined);
                  stage("");
                  mode("Move");
                  requestAnimationFrame(() =>
                    chartBox.current?.scrollIntoView({ block: "center" }),
                  );
                }
              : undefined
          }
          p={p}
          map={id}
          edit={edit}
          fog={
            workspace === "Play"
              ? (cells, hide) => {
                  mark(cells, hide);
                  inspect(undefined);
                  report(
                    (hide ? "Hid " : "Revealed ") +
                      cells.length +
                      " floor squares.",
                  );
                }
              : undefined
          }
          close={() => inspect(undefined)}
          visit={inspect}
          draw={(r) => {
            inspect(undefined);
            openStudio("Play");
            stage("");
            outline({ room: r });
            mode("Boundary");
            report("Choose the first corner on the GM map.");
          }}
          stage={(k) => {
            inspect(undefined);
            openStudio("Play");
            mode("Move");
            stage(k);
          }}
        />
      )}
    </div>
  );
  if (workspace !== "Play" && p.drawing)
    return (
      <Bearing.Provider value={0}>
        <Studio
          roomTools={roomTools}
          base={p}
          status={status}
          retry={retry}
          conflict={conflict}
          persist={(working) => edit({ working })}
          start={cam}
          plans={plans}
          save={(next) => {
            edit(next);
            move(fit(next));
            if (live) session.ready();
          }}
          close={() => openStudio("Play")}
          prepare={workspace === "Prepare"}
        />
      </Bearing.Provider>
    );
  return (
    <section className="delve-ui delve-run" data-phase={phase}>
      <div className="dv-modes">
        {(["Setup", "Test", "Play"] as const).map((item, i) => (
          <button
            key={item}
            aria-pressed={phase === item}
            onClick={() => switchPhase(item)}
          >
            {["◇ ", "◌ ", "▶ "][i]}
            {item}
          </button>
        ))}
        <small>
          {phase === "Setup"
            ? "Place tokens freely · saves positions without exploring"
            : phase === "Test"
              ? "Practice copy · no campaign saves or clock changes"
              : "Live · changes save automatically"}
        </small>
      </div>
      <nav className="dv-jump" aria-label="Dungeon shortcuts">
        <button
          title="Rotate view 90° left"
          aria-label="Rotate dungeon view"
          onClick={rotateMap}
        >
          <span
            style={{ display: "inline-block", rotate: direction * 90 + "deg" }}
          >
            ▲
          </span>{" "}
          N
        </button>
        {["Map", "Party", "Tools", "Fog", "Time"].map((name) => (
          <button
            key={name}
            aria-pressed={panel === name}
            onClick={(e) => {
              showPanel(name);
              if (name === "Map") {
                mode("Move");
                stage("");
                setReview(undefined);
                setPath(undefined);
              }
              e.currentTarget
                .closest("nav")
                ?.scrollIntoView({ block: "start" });
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="delve-row">
        <select
          aria-label="Dungeon"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          {Object.entries(plans).map(([k, v]) => (
            <option key={k} value={k}>
              {v.name}
            </option>
          ))}
        </select>
        {phase !== "Test" && (
          <details className="dv-library">
            <summary>New map</summary>
            <div className="delve-row">
              {newName === null ? (
                <button onClick={() => nameDungeon("")}>+ Dungeon</button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newName.trim()) {
                      add(studioMap(newName.trim()));
                      nameDungeon(null);
                    }
                  }}
                >
                  <input
                    aria-label="Dungeon name"
                    placeholder="Dungeon name"
                    maxLength={90}
                    value={newName}
                    onChange={(e) => nameDungeon(e.target.value)}
                  />
                  <button type="submit" disabled={!newName.trim()}>
                    Create
                  </button>
                  <button type="button" onClick={() => nameDungeon(null)}>
                    Cancel
                  </button>
                </form>
              )}
              <button onClick={() => add()}>+ Grid</button>
            </div>
          </details>
        )}
        {phase !== "Test" && p.drawing && (
          <>
            <button
              onClick={() => {
                stage("");
                openStudio("Build");
              }}
            >
              Build
            </button>
            <button
              onClick={() => {
                stage("");
                openStudio("Prepare");
              }}
            >
              Prepare
            </button>
          </>
        )}
        {phase !== "Test" && (
          <details>
            <summary>Import &amp; copies</summary>
            <div className="delve-row">
              {!p.drawing && !!p.doors.length && (
                <label className="delve-import">
                  Restore original drawing
                  <input
                    type="file"
                    hidden
                    accept=".ds"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      e.target.value = "";
                      try {
                        const native = await importMap(f, 0);
                        restoreGeometry(p, native);
                        review(native);
                      } catch (err) {
                        report(String(err));
                      }
                    }}
                  />
                </label>
              )}
              <button
                onClick={() =>
                  add({ ...p, name: p.name.slice(0, 77) + " · copy" })
                }
              >
                Duplicate
              </button>
              <label className="delve-import">
                Attach GM preparation
                <input
                  type="file"
                  hidden
                  accept=".json"
                  onChange={(e) => {
                    attachPrep(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {prep && (
                <button onClick={() => attachPrep(undefined)}>
                  Remove {prep.name}
                </button>
              )}
              <label className="delve-import">
                {prep ? "Import matching .ds" : "Import .ds"}
                <input
                  type="file"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = "";
                    const unit = 0;
                    try {
                      add(
                        prep
                          ? await prepareMap(file, prep)
                          : await importMap(file, unit),
                      );
                      attachPrep(undefined);
                    } catch (err) {
                      if (prep) {
                        alert(
                          err instanceof Error &&
                            !(
                              err instanceof SyntaxError ||
                              err instanceof TypeError
                            ) &&
                            err.message
                            ? err.message
                            : "Check the preparation and map files.",
                        );
                        return;
                      }
                      alert(
                        "Use a native single-map Dungeon Scrawl file with a visible floor layer.",
                      );
                    }
                  }}
                />
              </label>
            </div>
          </details>
        )}
        {phase !== "Setup" && workspace === "Play" && (
          <Connections
            {...{ p, id, plans, edit, commitPair, fit }}
            selected={members.map((t) => t.id)}
            clear={() => {
              if (live) session.ready();
            }}
            go={(next, pt) => {
              select(next);
              move({ x: pt.x + 0.5, y: pt.y + 0.5, width: 16 });
            }}
          />
        )}
        <small role="status">{status}</small>
        {retry && (
          <button onClick={retry}>
            {conflict ? "Recover as separate map" : "Retry map saves"}
          </button>
        )}
        <button
          disabled={phase !== "Play"}
          onClick={() => (live ? session.ready() : session.show("delve"))}
        >
          {live ? "Clear player map" : "Show player map"}
        </button>
        <details className="dv-screen">
          <summary>Screen &amp; camera</summary>
          <div className="delve-row">
            <button
              aria-pressed={held}
              onClick={() => hold(held ? undefined : cam)}
            >
              {held ? "Follow GM again" : "Hold player camera"}
            </button>
            {held && <button onClick={() => hold(cam)}>Send GM view</button>}
            <details>
              <summary>Camera views</summary>
              <small>
                {held
                  ? "Player framing is independent. Tokens and fog still update."
                  : "Players follow GM movements. Hold the player camera to look around privately."}
              </small>
              <div className="delve-row">
                {held && (
                  <button onClick={() => move(playerCam)}>
                    Go to player view
                  </button>
                )}
                {t && (
                  <button onClick={() => move(frameToken(t))}>
                    Focus selected token
                  </button>
                )}
                <input
                  placeholder="View name"
                  aria-label="Camera bookmark name"
                  value={bookmarkName}
                  maxLength={60}
                  onChange={(e) => nameBookmark(e.target.value)}
                />
                <button
                  disabled={
                    !bookmarkName.trim() ||
                    bookmarks.some(
                      (b) =>
                        b.name.toLowerCase() ===
                        bookmarkName.trim().toLowerCase(),
                    )
                  }
                  onClick={() => {
                    const cameraBookmarks = [
                      ...bookmarks,
                      { name: bookmarkName.trim(), camera: cam },
                    ];
                    if (
                      new TextEncoder().encode(
                        encodePlan({ ...p, cameraBookmarks }),
                      ).length > 800000
                    ) {
                      report("Not enough map space for a bookmark.");
                      return;
                    }
                    edit({ cameraBookmarks });
                    nameBookmark("");
                  }}
                >
                  Save GM view
                </button>
              </div>
              {bookmarks.map((b) => (
                <div className="delve-row" key={b.name}>
                  <button onClick={() => move(b.camera)}>{b.name}</button>
                  <button
                    aria-label={"Remove view " + b.name}
                    onClick={() => {
                      if (window.confirm("Remove saved view “" + b.name + "”?"))
                        edit({
                          cameraBookmarks: bookmarks.filter((v) => v !== b),
                        });
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </details>
            <details>
              <summary>Player map layers</summary>
              <div className="delve-row">
                {(
                  [
                    "hunters",
                    "enemies",
                    "effects",
                    "health",
                    "conditions",
                    "march",
                    "measurements",
                  ] as const
                ).map((key) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={(e) => setLayer(key, e.target.checked)}
                    />
                    {
                      {
                        hunters: "Hunter names",
                        enemies: "Enemy token names (reveals identities)",
                        effects: "Area effects",
                        health: "Health bands",
                        conditions: "Visible conditions",
                        march: "Marching order",
                        measurements: "Measurements",
                      }[key]
                    }
                  </label>
                ))}
              </div>
            </details>
            {bridge.running && (
              <label title="Visible tokens only. Enemies appear as numbered foes.">
                <input
                  type="checkbox"
                  checked={initiative}
                  onChange={(e) => showInitiative(e.target.checked)}
                />{" "}
                Player initiative
              </label>
            )}
          </div>
        </details>
        <ViewMenu />
        <BoardButton
          tile={{ id: "march", title: "Marching order" }}
          label="Marching order · GM screen"
        />
      </div>
      {phase === "Play" && (
        <details>
          <summary>Online play &amp; sound</summary>
          <div className="delve-row">
            <Online
              round={round}
              move={(id, dx, dy) => moveBy(id, dx, dy, true)}
            />
            <DungeonSound p={p} edit={edit} session={session} />
          </div>
        </details>
      )}
      <div className="dv-guide">
        <strong>{panel}</strong>{" "}
        {panel === "Party"
          ? "Add or find a token. Remove only takes it off this map."
          : panel === "Fog"
            ? "Control player visibility or reset exploration."
            : panel === "Tools"
              ? "Choose a tool, then use it on the map. Map returns to Move."
              : panel === "Time"
                ? "Track stretches, light and marching order."
                : "Drag tokens to move. Party adds hunters. Fog resets exploration."}
      </div>
      <div hidden={panel !== "Fog"}>
        {" "}
        <div className="delve-row">
          <label>
            <input
              type="checkbox"
              checked={p.dark}
              onChange={() => edit({ dark: !p.dark })}
            />{" "}
            Blackout
          </label>
          <select
            aria-label="Unoccupied rooms"
            value={p.away}
            onChange={(e) => edit({ away: e.target.value })}
          >
            <option value="show">Keep explored</option>
            <option value="black">Blacken unoccupied</option>
            <option value="hide">Hide unoccupied</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={!!p.dynamic}
              onChange={() => changeFog(p.seen, p.concealed ?? [], !p.dynamic)}
            />{" "}
            Dynamic vision
          </label>
          {p.dynamic && (
            <>
              <select
                aria-label="View through"
                value={p.viewer ?? ""}
                onChange={(e) => edit({ viewer: e.target.value })}
              >
                <option value="">Party vision</option>
                {p.pieces
                  .filter((t) => t.kind === "hunter" && !t.hidden)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                {p.viewer &&
                  !p.pieces.some((t) => t.id === p.viewer && !t.hidden) && (
                    <option value={p.viewer}>Hunter unavailable</option>
                  )}
              </select>
              <select
                aria-label="Vision distance"
                value={p.sightFeet ?? 60}
                onChange={(e) => edit({ sightFeet: +e.target.value })}
              >
                {[15, 30, 60, 90, 120, 180, 240].map((n) => (
                  <option key={n} value={n}>
                    {n} ft.
                  </option>
                ))}
              </select>
            </>
          )}
          <button
            disabled={!fogHistory.past.length}
            onClick={() => travelFog(false)}
          >
            Undo fog
          </button>
          <button
            disabled={!fogHistory.future.length}
            onClick={() => travelFog(true)}
          >
            Redo fog
          </button>
          <div className="delve-row">
            <label>
              Room effects{" "}
              <select
                value={p.atmosphere ?? "Low"}
                onChange={(e) =>
                  edit({ atmosphere: e.target.value as Plan["atmosphere"] })
                }
              >
                <option value="Off">Off</option>
                <option value="Still">Still · reduced motion</option>
                <option value="Low">Low · 10 fps</option>
                <option value="Full">Full · 20 fps</option>
              </select>
            </label>
            <small>
              {" "}
              Both screens respect the device’s reduced motion setting.
            </small>
            <p>
              Dynamic vision remembers visible ground. Blackout requires light.
              Manually hidden squares stay hidden until revealed.
            </p>
            {confirmFog ? (
              <>
                <button
                  onClick={() =>
                    changeFog(
                      confirmFog === "Reset" ? [] : Object.keys(p.floor),
                      [],
                      false,
                    )
                  }
                >
                  {confirmFog === "Reset"
                    ? "Clear explored and hidden squares? Tokens, doors, time and artwork stay."
                    : "Reveal every square?"}{" "}
                  Confirm {confirmFog} and switch to manual
                </button>
                <button onClick={() => confirmChange("")}>Cancel</button>
              </>
            ) : (
              <>
                <button onClick={() => confirmChange("Reset")}>
                  Reset exploration
                </button>
                <button onClick={() => confirmChange("Reveal all")}>
                  Reveal all
                </button>
              </>
            )}
          </div>
          <span>Drag to pan · 5 ft / square · {p.seen.length} explored</span>
        </div>
      </div>
      <div hidden={panel !== "Time"}>
        {" "}
        <div className="dv-section" data-jump="Time">
          Exploration
        </div>
        <div className="delve-row">
          <label>
            <input
              type="checkbox"
              checked={p.tracking}
              onChange={() => edit({ tracking: !p.tracking })}
            />{" "}
            Stretches
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.order}
              onChange={() => edit({ order: !p.order })}
            />{" "}
            Marching order
          </label>
        </div>
        {p.tracking && (
          <Track
            p={p}
            edit={edit}
            setup={phase === "Setup"}
            testing={phase !== "Play"}
          />
        )}
        {p.order && <March />}
      </div>
      <div hidden={panel !== "Tools"}>
        <div data-jump="Tools" className="dv-section">
          Map tools
        </div>
        <div className="delve-row dv-tools">
          {[
            "Move",
            "Route",
            "Measure",
            "Select",
            "New room",
            "Object",
            "Reveal room",
            "Hide room",
            "Reveal",
            "Hide",
            "Door",
          ].map((k) => (
            <button
              key={k}
              data-kind={
                /Reveal|Hide/.test(k)
                  ? "fog"
                  : /Door|Object|room/.test(k)
                    ? "room"
                    : "move"
              }
              aria-pressed={tool === k}
              onClick={() => {
                stage("");
                setReview(undefined);
                setPath(undefined);
                routeMessage("");
                if (k === "Route") {
                  requestAnimationFrame(() =>
                    chartBox.current?.scrollIntoView({ block: "center" }),
                  );
                }
                setFollow(false);
                mode(k);
                plot([]);
              }}
            >
              {k}
            </button>
          ))}
          {tool === "Measure" && (
            <span>
              {!line
                ? "Choose the first square"
                : line[0] === line[1]
                  ? "Choose the second square"
                  : Math.round(rulerDistance(...line) * 10) / 10 +
                    " ft · straight line"}
            </span>
          )}
          {line && <button onClick={() => measure()}>Clear ruler</button>}
          {tool === "Object" && (
            <ObjectPicker
              p={p}
              kind={kind}
              set={setKind}
              choose={inspectObject}
            />
          )}
          {objectAt && (
            <ObjectPanel
              at={objectAt}
              p={p}
              kind={kind}
              save={(fixtures, doors) =>
                edit(doors ? { fixtures, doors } : { fixtures })
              }
              close={() => inspectObject(undefined)}
            />
          )}
          {roomTools}
          {tool === "Boundary" && (
            <button
              onClick={() => {
                outline(undefined);
                mode("Move");
                report("");
              }}
            >
              Cancel boundary
            </button>
          )}
          {tool === "New room" && (
            <small>Tap a floor square to place a GM room marker.</small>
          )}
          {marking && (
            <>
              <select
                aria-label="Fog shape"
                value={style}
                onChange={(e) => {
                  setStyle(e.target.value as Brush);
                  plot([]);
                }}
              >
                {brushes.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              {style !== "Polygon" && (
                <select
                  aria-label="Brush width"
                  value={radius}
                  onChange={(e) => brush(+e.target.value)}
                >
                  {[1, 2, 3, 5].map((n) => (
                    <option key={n} value={n}>
                      {2 * n - 1} squares
                    </option>
                  ))}
                </select>
              )}
              {(style === "Polygon" || style === "Corridor") && (
                <>
                  <span>{vertices.length} points</span>
                  <button
                    onClick={() => plot(vertices.slice(0, -1))}
                    disabled={!vertices.length}
                  >
                    Back
                  </button>
                  <button
                    disabled={!pending.length || vertices.length < 2}
                    onClick={() => mark(pending)}
                  >
                    Apply · {pending.length}
                  </button>
                  <button onClick={() => plot([])}>Cancel</button>
                </>
              )}
              {style === "Paint" && (
                <span>Drag to paint · release to apply</span>
              )}
            </>
          )}
          <button onClick={() => zoom(0.65)}>＋</button>
          <button onClick={() => zoom(1.5)}>−</button>
          <button onClick={() => move(fit(p))}>Fit</button>
          <button
            onClick={(e) => {
              const node = e.currentTarget.closest("section");
              if (document.fullscreenElement) void document.exitFullscreen();
              else if (node?.requestFullscreen) void node.requestFullscreen();
            }}
          >
            Fullscreen
          </button>
        </div>
        {tool === "Door" &&
          (p.doors[doorIndex] ? (
            <DoorBar
              index={doorIndex}
              entry={p.doors[doorIndex]}
              update={(entry) => {
                const doors = p.doors.map((d, i) =>
                  i === doorIndex ? entry : d,
                );
                const blocked = closingOn(p, { ...p, doors });
                if (blocked && !override) {
                  report(blocked.name + " is in the doorway.");
                  return;
                }
                report("");
                edit({ doors });
              }}
            />
          ) : (
            <small>Select a door to inspect it.</small>
          ))}
        {p.drawing && (
          <div className="delve-row">
            {(Object.keys(view) as (keyof typeof view)[]).map((k) => (
              <button
                key={k}
                aria-pressed={view[k]}
                onClick={() => setView({ ...view, [k]: !view[k] })}
              >
                {k === "overlay" ? "Inspect geometry" : k}
              </button>
            ))}
            <small>
              {p.drawing.layers.length} layers · {p.doors.length} doors ·{" "}
              {p.drawing.objects.length} props
            </small>
          </div>
        )}
        {p.drawing && (
          <label>
            <input
              type="checkbox"
              checked={override}
              onChange={(e) => allow(e.target.checked)}
            />{" "}
            GM override
          </label>
        )}
        <div className="delve-row">
          <button
            disabled={!history.past.length}
            onClick={() => travelMove(false)}
          >
            Undo move
          </button>
          <button
            disabled={!history.future.length}
            onClick={() => travelMove(true)}
          >
            Redo move
          </button>
          {tool === "Select" && (
            <>
              <small>
                Tap tokens to group them. Choose Move to move together.
              </small>
              <button
                onClick={() =>
                  setMarked(
                    p.pieces
                      .filter((v) => v.kind === "hunter")
                      .map((v) => v.id),
                  )
                }
              >
                Party
              </button>
            </>
          )}
          {!!members.length && (
            <>
              <span title={members.map((v) => v.name).join(", ")}>
                {members.length} selected
              </span>
              <button
                onClick={() => {
                  setMarked([]);
                  stage("");
                  focus("");
                }}
              >
                Clear selection
              </button>
              {!!foes.length && (
                <>
                  <button
                    onClick={() =>
                      edit({
                        pieces: p.pieces.map((v) =>
                          marked.includes(v.id) && v.kind === "enemy"
                            ? { ...v, hidden: true }
                            : v,
                        ),
                      })
                    }
                  >
                    Conceal foes
                  </button>
                  <button
                    onClick={() =>
                      edit({
                        pieces: p.pieces.map((v) =>
                          marked.includes(v.id) && v.kind === "enemy"
                            ? { ...v, hidden: false }
                            : v,
                        ),
                      })
                    }
                  >
                    Reveal foes
                  </button>
                  <input
                    aria-label="Encounter name"
                    placeholder="Encounter name"
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <button disabled={!title.trim()} onClick={saveGroup}>
                    Save formation
                  </button>
                  <button
                    disabled={
                      phase !== "Play" ||
                      busy ||
                      (bridge.running ? !rows : !bridge.available)
                    }
                    onClick={prepare}
                  >
                    {bridge.running
                      ? "Add reinforcements"
                      : "Review in Battles"}{" "}
                    · {foes.length}
                  </button>
                  <small>
                    {bridge.running
                      ? "Highest roll sets the group’s place. Players see names in Battles."
                      : bridge.available
                        ? "Uses the session party. Starting combat lists selected enemies even if concealed here."
                        : "Start a session to review a battle."}
                  </small>
                </>
              )}
            </>
          )}
        </div>
        {views?.queued && groups.some((g) => g.id === views.queued) && (
          <div className="delve-row">
            <button
              onClick={() => {
                stage(views.queued);
                views.queue("");
                mode("Move");
                report("Choose a square for the concealed group.");
              }}
            >
              Prepare concealed ·{" "}
              {groups.find((g) => g.id === views.queued)?.name}
            </button>
            <button onClick={() => views.queue("")}>Dismiss</button>
          </div>
        )}
        {!!groups.length && (
          <div className="delve-row">
            <select
              aria-label="Prepared reinforcements"
              value={armed}
              onChange={(e) => {
                stage(e.target.value);
                mode("Move");
                report("");
              }}
            >
              <option value="">Place reinforcements…</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ·{" "}
                  {p.reserves?.[g.id]
                    ? p.reserves[g.id].length + " in reserve"
                    : g.members.length}
                </option>
              ))}
            </select>
            {armed && (
              <>
                <small>
                  Tap the top left square. Enemies stay concealed. Select the
                  same group again to place reserves.
                </small>
                <button onClick={() => stage("")}>Cancel placement</button>
                <button
                  onClick={() => {
                    if (
                      !window.confirm(
                        "Forget this formation? Placed enemies will stay on the map.",
                      )
                    )
                      return;
                    edit(forgetGroup(p, armed));
                    if (views?.queued === armed) views.queue("");
                    stage("");
                  }}
                >
                  Forget formation
                </button>
              </>
            )}
          </div>
        )}
        {(changed > 0 || repairs > 0) && (
          <div className="delve-row">
            <button
              onClick={() => {
                edit({ pieces: results });
                report(
                  repairs
                    ? "Battle links and remaining HP copied to the map."
                    : "Battle HP copied to the map.",
                );
              }}
            >
              {repairs
                ? "Restore battle links · " + repairs
                : "Keep battle HP · " + changed}
            </button>
            <small>
              {repairs
                ? "Recovered matching tokens from Battles. Save these links and remaining HP."
                : "Save remaining HP before replacing this battle."}{" "}
              Temporary HP stays in Battles.
            </small>
          </div>
        )}
        {notice && <small role="status">{notice}</small>}
      </div>
      <div hidden={panel !== "Party"}>
        {hunters.map((h) => (
          <div className="dv-hunter" key={h.id}>
            <span>
              {h.name}
              <small>
                Square {h.x}, {h.y}
              </small>
            </span>
            <button onClick={() => locateHunter(h)}>Find</button>
            <button onClick={() => removePiece(h)}>Remove</button>
          </div>
        ))}
        <div data-jump="Party" className="dv-section">
          Tokens &amp; light
        </div>{" "}
        <div className="delve-row">
          <select
            aria-label="Add Hunter"
            value=""
            onChange={(e) => {
              const h = source.party?.find(
                (a) => a.hunter.id === e.target.value,
              )?.hunter;
              if (h)
                put(
                  "hunter",
                  h.name,
                  portraitLook(h)?.id.replace(/-watch$/, ""),
                  undefined,
                  h.id,
                );
            }}
          >
            <option value="">+ Hunter</option>
            {source.party?.map(({ hunter: h }) => (
              <option
                key={h.id}
                value={h.id}
                disabled={hunters.some((v) => v.hunterId === h.id)}
              >
                {h.name}
                {hunters.some((v) => v.hunterId === h.id) ? " · on map" : ""}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              const n = prompt("Hunter name");
              if (n) put("hunter", n);
            }}
          >
            + Guest
          </button>
          {(["light", "sphere", "cone", "line"] as const).map((k) => (
            <button key={k} onClick={() => put(k, k)}>
              + {k}
            </button>
          ))}
        </div>{" "}
        <TokenLibrary p={p} put={spawn} star={(stars) => edit({ stars })} />
      </div>
      {currentActor && (
        <div className="delve-row">
          <strong style={{ color: "#71e3d2" }}>
            Round {turn?.round} · {currentActor.name}
          </strong>
          {acting ? (
            <>
              {movementLabel(acting)}
              <button onClick={() => focus(acting.id)}>
                Inspect active token
              </button>
            </>
          ) : (
            <small>No linked token on this map</small>
          )}
        </div>
      )}
      {t && actor(t) && (
        <div className="delve-row">
          <strong>{t.name}</strong>
          <label>
            <select
              aria-label="Movement mode"
              disabled={!!preview}
              value={t.travelMode ?? "Walk"}
              onChange={(e) => {
                const mode = modes.find((v) => v === e.target.value);
                if (mode)
                  edit({
                    pieces: p.pieces.map((v) =>
                      v === t ? { ...v, travelMode: mode } : v,
                    ),
                  });
              }}
            >
              {modes.map((mode) => {
                const speed =
                  overrideFeet({ ...t, travelMode: mode }) ??
                  modeSpeed(mode, sourceSpeed(t));
                return (
                  <option key={mode} value={mode}>
                    {mode}
                    {speed === undefined ? "" : " · " + speed + " ft."}
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            {t.travelMode ?? "Walk"} (ft.){" "}
            <input
              type="number"
              min={0}
              step={1}
              disabled={!!preview}
              placeholder={String(
                modeSpeed(t.travelMode ?? "Walk", sourceSpeed(t)) ?? "—",
              )}
              value={overrideFeet(t) ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "" || (Number.isFinite(+v) && +v >= 0))
                  edit({
                    pieces: p.pieces.map((piece) =>
                      piece === t
                        ? setFeet(piece, v === "" ? undefined : +v)
                        : piece,
                    ),
                  });
              }}
            />
          </label>
          {movementLabel(t)}
          <small>{groundLabel(p, t)}</small>
          <small>{round ? "This round" : "Per route"} · advisory</small>
        </div>
      )}
      <div data-jump="Map" ref={chartBox} className="delve-map-review">
        {tool === "Route" && (
          <div className="delve-row delve-confirm delve-route" role="status">
            <strong>
              {leader
                ? leader.name +
                  (routeIds.length > 1
                    ? " · " + routeIds.length + " tokens"
                    : "")
                : "Select a hunter or enemy"}
            </strong>
            {file.length > 1 && (
              <label>
                <input
                  type="checkbox"
                  disabled={!!preview}
                  checked={marching}
                  onChange={(e) => {
                    setFollow(e.target.checked);
                    routeMessage("");
                  }}
                />{" "}
                Follow in single file
              </label>
            )}
            {!marching && (
              <label title="Find a clear path using 5-foot steps without diagonals">
                <input
                  type="checkbox"
                  checked={autoRoute}
                  disabled={!!preview}
                  onChange={(e) => {
                    setAutoRoute(e.target.checked);
                    routeMessage("");
                  }}
                />{" "}
                Auto route
              </label>
            )}
            {routeError && <small>{routeError}</small>}
            {leader &&
              (!preview ? (
                <small>
                  {marching
                    ? "Tap a destination. Line up on adjacent squares in marching order."
                    : autoRoute
                      ? "Tap a destination · 5 ft per square, no diagonals."
                      : "Tap squares to plan a route."}
                </small>
              ) : (
                <>
                  <span>
                    {preview.blocked
                      ? (marching
                          ? "Check marching order, spacing and doors at step "
                          : "Blocked at leg ") + preview.blocked
                      : preview.feet.toFixed(1) + " ft."}
                    {override && !marching ? " · GM override" : ""}
                  </span>
                  {preview.plan && (
                    <small>
                      {routeIds.map((id) => {
                        const v = p.pieces.find((piece) => piece.id === id)!;
                        return (
                          <span key={id}>
                            {" "}
                            {routeIds.length > 1 ? v.name + " " : ""}
                            {(preview.costs.get(id) ?? 0) >
                              preview.feet + 0.001 && (
                              <span>
                                {Number(preview.costs.get(id)!.toFixed(1))} ft.
                                cost ·{" "}
                              </span>
                            )}
                            {movementLabel(v, preview.costs.get(id))}{" "}
                            {crossingLabel(preview.profiles.get(id))}{" "}
                          </span>
                        );
                      })}
                    </small>
                  )}
                  <button
                    disabled={!preview.plan || !!routeError}
                    onClick={finishRoute}
                  >
                    Move along route
                  </button>
                  <button
                    onClick={() => {
                      routeMessage("");
                      setPath({
                        plan: p,
                        leader: leader.id,
                        stops: stops.slice(0, checkpoints.at(-1)),
                        checkpoints: checkpoints.slice(0, -1),
                      });
                    }}
                  >
                    Back one
                  </button>
                </>
              ))}
            <button
              onClick={() => {
                setPath(undefined);
                mode("Move");
              }}
            >
              Cancel route
            </button>
          </div>
        )}
        {previewWave && (
          <div className="delve-row delve-confirm" role="status">
            <strong>
              {previewWave.result.ids.length} ready ·{" "}
              {previewWave.result.reserves[armed]?.length ?? 0} in reserve
            </strong>
            <button
              onClick={() => commitWave(previewWave.group, previewWave.result)}
            >
              Place concealed
            </button>
            <button onClick={() => setWave(undefined)}>Clear preview</button>
            <small>Tap another square to reposition.</small>
          </div>
        )}
        {reviewing && (
          <div className="delve-row delve-confirm" role="status">
            <strong>Review {reviewing.length} highlighted squares</strong>
            <button
              onClick={() => {
                mark(reviewing);
                setReview(undefined);
              }}
            >
              {tool.startsWith("Hide") ? "Hide" : "Reveal"} highlighted floor
            </button>
            <button onClick={() => setReview(undefined)}>Cancel</button>
          </div>
        )}
        <Chart
          line={line}
          openRoom={tool === "Move" && !armed ? inspect : undefined}
          acting={acting ? acting.id : undefined}
          defeated={defeated}
          group={marked}
          nudge={
            tool === "Move" && !armed && t
              ? (dx, dy) => moveBy(t.id, dx, dy)
              : undefined
          }
          dropToken={spawn}
          {...{ p, cam, move, pick, selected, view }}
          markings={
            preview
              ? preview.marks
              : previewWave
                ? { pending: previewWave.cells, vertices: [], hide: false }
                : reviewing
                  ? {
                      pending: reviewing,
                      vertices: [],
                      hide: tool.startsWith("Hide"),
                    }
                  : tool === "Boundary" && boundary?.first
                    ? {
                        pending: [key(boundary.first)],
                        vertices: [boundary.first],
                        hide: false,
                      }
                    : marking
                      ? {
                          pending,
                          vertices,
                          hide: tool === "Hide",
                          paint:
                            style === "Paint"
                              ? (points) =>
                                  mark(footprint(p, style, points, radius))
                              : undefined,
                        }
                      : undefined
          }
        />
      </div>
      <SiteNotes p={p} plans={plans} go={select} />
      <details>
        <summary>Map controls & door key</summary>
        {p.drawing && (
          <label>
            <input
              type="checkbox"
              checked={!!p.simpleLight}
              onChange={() => edit({ simpleLight: !p.simpleLight })}
            />{" "}
            Simplified lighting
          </label>
        )}
        <p>
          Pan by dragging the floor. Scroll to zoom around the pointer. Add a
          token, then tap its destination or drag it. Enemies start concealed.
          Room boundaries are estimated from the drawing. Use Reveal or Hide for
          individual squares.
        </p>
        <p>
          Green open · red closed · blue specially locked · grey locked · orange
          secret. Select a door to change its state. Closing a discovered door
          leaves it visible. Aim starts east and turns clockwise.
        </p>
      </details>
      {p.pieces.some(lastLight) && (
        <small role="status">
          Last stretch of light ·{" "}
          {p.pieces
            .filter(lastLight)
            .map((t) => t.name)
            .join(", ")}
        </small>
      )}
      <details>
        <summary>Player preview</summary>
        <PlayerMap
          p={p}
          cam={playerCam}
          game={bridge.game}
          id={id}
          enabled={initiative}
          layers={layers}
          line={line}
        />
      </details>
      <div className="delve-row">
        <select
          value={selected}
          aria-label="Selected token"
          onChange={(e) => focus(e.target.value)}
        >
          <option value="">Select token</option>
          {p.pieces.map((v, i) => (
            <option key={v.id} value={v.id}>
              {i + 1} · {v.name}
            </option>
          ))}
        </select>
        {t && (
          <>
            <button
              onClick={() => move({ x: t.x + 0.5, y: t.y + 0.5, width: 20 })}
            >
              Locate
            </button>
            {t.kind !== "hunter" && t.kind !== "light" && (
              <button onClick={() => patch({ hidden: !t.hidden })}>
                {t.hidden ? "Allow players to see" : "Conceal"}
              </button>
            )}
            {phase === "Play" && linked && bridge.game && (
              <LinkedHealth key={linked.id} game={bridge.game} row={linked} />
            )}
            {stat && (
              <button onClick={() => spawn(stat.id)}>Add another</button>
            )}
            {stat && (
              <TokenReference
                key={t.id}
                id={"delve:" + JSON.stringify([id, t.id])}
                name={t.name || stat.name}
                pictures={pictures}
                sheet={(() => {
                  const sheet = profile(source.tactics.get(stat.id), stat.note);
                  return {
                    ...sheet,
                    hp: String(
                      linked?.currentHp ?? t.hp ?? stat.maxHp ?? sheet.hp,
                    ),
                    ac: String(linked?.ac ?? t.ac ?? stat.ac ?? sheet.ac),
                    initiative: String(linked?.initiative ?? stat.initiative),
                  };
                })()}
              />
            )}
            {(t.kind === "enemy" || t.kind === "hunter") && (
              <details>
                <summary>{t.size ?? "Medium"} · Token</summary>
                <div className="delve-row">
                  <select
                    aria-label="Creature size"
                    value={t.size ?? "Medium"}
                    onChange={(e) => {
                      const size = e.target.value as keyof typeof sizes;
                      const dest = location(
                        p,
                        { ...t, size, squares: undefined },
                        t,
                        override,
                      );
                      if (dest) {
                        patch({ size, squares: undefined, slot: dest.slot });
                        report("");
                      } else report("Move this token to a larger space first.");
                    }}
                  >
                    {Object.entries(sizes).map(([size, n]) => (
                      <option key={size} value={size}>
                        {size} · {n} × {n}
                      </option>
                    ))}
                  </select>
                  {stat && !linked && (
                    <>
                      <label>
                        HP{" "}
                        <input
                          style={{ width: 70 }}
                          type="number"
                          min={0}
                          value={t.hp ?? 0}
                          onChange={(e) =>
                            patch({ hp: Math.max(0, +e.target.value) })
                          }
                        />
                      </label>
                      <span>
                        / {t.maxHp ?? "—"} · AC {t.ac ?? "—"} · Initiative{" "}
                        {t.initiative ?? "—"} · {t.speed}
                      </span>
                    </>
                  )}
                  {pictures && pictures.length > 1 && (
                    <select
                      aria-label="Artwork"
                      value={t.image}
                      onChange={(e) => patch({ image: e.target.value })}
                    >
                      {pictures.map((id, i) => (
                        <option key={id} value={id}>
                          Portrait {i + 1}
                        </option>
                      ))}
                    </select>
                  )}
                  {t.image &&
                    (["cropX", "cropY", "cropZoom"] as const).map((k, i) => (
                      <label key={k}>
                        {["Horizontal", "Vertical", "Zoom"][i]}
                        <input
                          type="range"
                          min={i === 2 ? 100 : 0}
                          max={i === 2 ? 300 : 100}
                          value={t[k] ?? (i === 2 ? 100 : 50)}
                          onChange={(e) => patch({ [k]: +e.target.value })}
                        />
                      </label>
                    ))}
                </div>
              </details>
            )}
            <Light t={t} patch={patch} />
            {t.kind === "hunter" && (
              <details>
                <summary>Senses</summary>
                <small>
                  Ranges in feet · 0 disables a sense. Use Dynamic vision for
                  Hunter sight.
                </small>
                <div className="delve-row">
                  {(Object.keys(senses) as (keyof typeof senses)[]).map((s) => (
                    <label key={s}>
                      {senses[s]}{" "}
                      <input
                        type="number"
                        min={0}
                        max={240}
                        step={5}
                        style={{ width: 68 }}
                        value={t[s] ?? 0}
                        onChange={(e) =>
                          patch({
                            [s]: Math.max(0, Math.min(240, +e.target.value)),
                          })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={!!t.blinded}
                      onChange={() => patch({ blinded: !t.blinded })}
                    />{" "}
                    Blinded
                  </label>
                </div>
              </details>
            )}
            {t.kind === "enemy" && (
              <label>
                <input
                  type="checkbox"
                  checked={!!t.invisible}
                  onChange={() => patch({ invisible: !t.invisible })}
                />{" "}
                Invisible
              </label>
            )}
            <button onClick={() => removePiece(t)}>Remove token</button>
          </>
        )}
      </div>
    </section>
  );
}

export function ReturnToMap() {
  const resume = useContext(Context)?.resume;
  return resume ? (
    <button type="button" onClick={resume}>
      Return to map
    </button>
  ) : null;
}
