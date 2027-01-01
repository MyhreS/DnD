import {MarkFrame,combine,IconPicker,widthFactor,type Mark} from "./annotations";
import {callouts} from "./callouts";
import {useEffect,useMemo} from "react";
import {snapPoint,Handles,change as dragChange} from "./handles";
import { material } from "./surfaces";
import { catalogue, placeProp, type PropChoice } from "./palette";
import { TexturePicker } from "./TexturePicker";
import { encodePlan } from "./planCodec";
import {
  adjustProp,
  anchor,
  attachProp,
  detachProp,
  privateCopy,
} from "./propLinks";
import { covers, symbols } from "./fixtures";
import { unsavedDesigns } from "./departure";
import { ObjectPanel, ObjectPicker } from "./ObjectPanel";
import type { Kind } from "./fixtures";
import { doorStates as states, doorNames } from "./doors";
import { useZoom } from "./camera";
import { capture, stamp } from "./templates";
import { snapshot, reopen } from "./blueprints";
function last<T>(items: T[], test: (t: T) => boolean) {
  for (let j = items.length - 1; j >= 0; j--) if (test(items[j])) return j;
  return -1;
}
import { useRef, useContext, useState, type PointerEvent } from "react";
import type { Door, Plan } from "./model";
import { Chart, type Camera } from "./Chart";
import { initialView, stone } from "./atlas";
import {
  commitDraft,
  contains,
  customObject,
  door,
  pointOn,
  rebuild,
  rectangle,
  shape,
  strip,
  transformObject,
  type Site,
} from "./blueprints";
import { leafShape, nearestDoor, distanceTo } from "./obstruction";
import type { XY } from "./vector";
import { Sources } from "../board/Find";
import { useShelf } from "../reference/model";
import { BoardButton } from "../board/Board";

type Picked = { type: "object" | "layer" | "door" | "site"; i: number };
type History = {
  initialFixtures: NonNullable<Plan["fixtures"]>;
  initial: Plan["doors"];
  past: Plan[];
  now: Plan;
  future: Plan[];
};
const drafts = new WeakMap<NonNullable<Plan["drawing"]>, History>();
const tools = [
  "Select",
  "Room",
  "Ground",
  "Corridor",
  "Polygon",
  "Cave",
  "Wall",
  "Door",
  "Template",
  "Prop",
  "Icons",
  "References",
  "Object",
];

export function SiteNotes({
  p,
  plans,
  go,
}: {
  p: Plan;
  plans: Record<string, Plan>;
  go: (id: string) => void;
}) {
  const ref = useContext(Sources)!;
  const { data } = useShelf();
  if (!p.sites?.length) return null;
  return (
    <details>
      <summary>Room notes · {p.sites.length}</summary>
      {p.sites.map((s, i) => {
        const page = s.journal && ref.saved.get(s.journal),
          monster = ref.enemies.find((e) => e.id === s.monster),
          item = data.items.find((e) => e.id === s.loot);
        return (
          <article key={i}>
            <b>
              {i + 1} · {s.title}
            </b>{" "}
            · {s.elevation ?? 0} ft.
            <p>{s.notes}</p>
            <div className="delve-row">
              {page && (
                <BoardButton
                  label={page.title}
                  tile={{
                    id: "journal:" + page.id,
                    journal: true,
                    title: page.title,
                    text: page.notes,
                  }}
                />
              )}
              {monster && (
                <BoardButton
                  label={monster.name}
                  tile={{
                    id: "enemy:" + monster.id,
                    title: monster.name,
                    text: ref.tactics.get(monster.id) ?? monster.note ?? "",
                    pictures: data.links[monster.id]?.images,
                  }}
                />
              )}
              {item && (
                <BoardButton
                  label={item.name}
                  tile={{
                    id: "item:" + item.id,
                    title: item.name,
                    text: item.rules.join("\n"),
                    pictures: item.images,
                  }}
                />
              )}
              {s.exit && plans[s.exit] && (
                <button onClick={() => go(s.exit!)}>
                  Travel to {plans[s.exit].name}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </details>
  );
}
export function Studio({
  roomTools,
  base,
  start,
  plans,
  save,
  close,
  prepare,
  persist,
  status,
  retry,
  conflict,
}: {
  roomTools?: import("react").ReactNode;
  base: Plan;
  start: Camera;
  plans: Record<string, Plan>;
  save: (p: Plan) => void;
  close: () => void;
  prepare: boolean;
  persist: (s: Plan["working"]) => void;
  status: string;
  retry?: () => void;
  conflict?: boolean;
}) {
  const [kind, setKind] = useState<Kind>("Chest");
  const [linkDraft, stageLink] = useState<Plan>();
  const [objectAt, inspectObject] = useState<{ x: number; y: number }>();
  const [history, setHistory] = useState<History>(
    () =>
      drafts.get(base.drawing!) ?? {
        initialFixtures: base.working?.initialFixtures ?? base.fixtures ?? [],
        initial: base.working?.initial ?? base.doors,
        past: [],
        now: base.working ? reopen(base, base.working) : base,
        future: [],
      },
  );
  const p = history.now,
    d = p.drawing!;
  function keep() {
    const draft = snapshot(base, p);
    draft.initial = history.initial;
    draft.initialFixtures = history.initialFixtures;
    if (
      new TextEncoder().encode(encodePlan({ ...base, working: draft })).length >
      760000
    ) {
      warn("Private draft too large. Use smaller artwork.");
      return;
    }
    persist(draft);
    unsavedDesigns.delete(base.drawing!);
  }
  const [cam, move] = useState(start),
    [tool, setTool] = useState(prepare ? "Site" : "Select"),
    [view, setView] = useState(initialView);
  const [terrain, paint] = useState("Stone"),
    [rough, setRough] = useState(false),
    [width, wide] = useState(2),
    [state, latch] = useState<Door[3]>("closed");
  const [points, plot] = useState<XY[]>([]),
    [hover, aim] = useState<XY>(),
    [snap, setSnap] = useState(true),
    [error, warn] = useState("");
  const [choice, pick] = useState<Picked>(),
    [sample, copy] = useState(0);
  const [swatch, chooseSwatch] = useState<PropChoice>();
  const [query, filterProps] = useState("");
  const palette =
    tool === "Prop"
      ? catalogue([p, ...Object.values(plans).filter((v) => v !== base)])
      : [];
  const [panel, mode] = useState(prepare);
  const src = useContext(Sources)!,
    { data } = useShelf();
  const i = choice?.i ?? -1;
  const obj = choice?.type === "object" ? d.objects[i] : undefined;
  const centre = obj && anchor(obj);
  const here =
    centre && p.fixtures?.find((f) => f.x === centre.x && f.y === centre.y);
  const linked = obj?.fixtureId
    ? p.fixtures?.find((f) => f.id === obj.fixtureId)
    : undefined;
  const layer = choice?.type === "layer" ? d.layers[i] : undefined;
  const site = choice?.type === "site" ? p.sites?.[i] : undefined;
  function remember(change: Omit<History, "initial" | "initialFixtures">) {
    const h = {
      ...change,
      initialFixtures: history.initialFixtures,
      initial: history.initial,
    };
    drafts.set(base.drawing!, h);
    unsavedDesigns.add(base.drawing!);
    setHistory(h);
    warn("");
    plot([]);
  }
  function update(next: Plan) {
    remember({ past: [...history.past.slice(-39), p], now: next, future: [] });
  }
  function patchArt(patch:Partial<typeof d.objects[number]>,position=i){
    if(!obj)return;
    const objects=d.objects.slice();
    objects.splice(i,1);
    objects.splice(position,0,{...obj,...patch});
    update({...p,drawing:{...d,objects}});
    pick({type:"object",i:position});
  }
  function switchTool(t: string) {
    setTool(t);
    focusMark("");editingMark(false);
    if(t==="Icons"||t==="References")setView({...view,[t==="Icons"?"icons":"labels"]:true});
    pick(undefined);
    plot([]);
    warn("");
    aim(undefined);
  }
  function select(at: XY) {
    const prop = view.props ? last(d.objects, (o) => !/^compass\b/i.test(o.name) && pointOn(o, at)) : -1,
      leaf = nearestDoor(p, at);
    const index = last(
      d.layers,
      (l) =>
        !!l.editable &&
        (l.rings.some((poly) => contains(poly[0], at)) ||
          l.lines.some((line) => distanceTo(at, line[0], line[1]) < 0.22)),
    );
    pick(
      leaf >= 0
        ? { type: "door", i: leaf }
        : prop >= 0
          ? { type: "object", i: prop }
          : index >= 0
            ? { type: "layer", i: index }
            : undefined,
    );
  }
  function finish(path: XY[]) {
    try {
      update(
        shape(p, tool, path, terrain, width, state, tool === "Ground" && rough),
      );
    } catch (e) {
      warn(String(e));
      plot([]);
    }
  }
  function locate(e: PointerEvent<SVGSVGElement>, doSnap = true): XY {
    const r = e.currentTarget.getBoundingClientRect();
    const pt: XY = [
      cam.x + cam.width * ((e.clientX - r.left) / r.width - 0.5),
      cam.y + cam.width * 0.6 * ((e.clientY - r.top) / r.height - 0.5),
    ];
    return doSnap && snap && !e.metaKey && !e.ctrlKey && !e.shiftKey && tool !== "Select" && tool !== "Cave"
      ? [Math.round(pt[0]), Math.round(pt[1])]
      : pt;
  }
  const [templateName, nameTemplate] = useState(""),
    [selectedTemplate, chooseTemplate] = useState("");
  const library = Object.values(plans).flatMap((source) => {
    const map = source === base ? p : source;
    return (map.drawing?.templates ?? []).map((t) => ({ map, t }));
  });
  const selected = library.find((entry) => entry.t.id === selectedTemplate);
  function place(at: XY) {
    if (tool === "Template") {
      try {
        warn("");
        if (selected)
          update(stamp(p, selected.t, selected.map.drawing!.images, at));
        else if (!points.length) plot([at]);
        else {
          const next = capture(p, templateName, points[0], at);
          update(next);
          plot([]);
          chooseTemplate(next.drawing!.templates!.at(-1)!.id);
          nameTemplate("");
        }
      } catch (e) {
        warn((e as Error).message);
        plot([]);
      }
      return;
    }
    if (tool === "Select") {
      select(at);
      return;
    }
    if (tool === "Site") {
      const sites = p.sites ?? [],
        k = sites.findIndex((s) => Math.hypot(at[0] - s.x, at[1] - s.y) < 0.65);
      if (k < 0)
        update({
          ...p,
          sites: [
            ...sites,
            {
              x: at[0],
              y: at[1],
              title: "Area " + (sites.length + 1),
              id: crypto.randomUUID(),
              notes: "",
            },
          ],
        });
      pick({ type: "site", i: k < 0 ? sites.length : k });
      return;
    }
    if (tool === "Prop") {
      if (swatch) {
        const next = placeProp(p, swatch, at);
        if (new TextEncoder().encode(encodePlan(next)).length > 750000) {
          warn("Map is full. Choose smaller artwork.");
          return;
        }
        warn("");
        update(next);
        return;
      }
      const o = d.objects[sample];
      if (!o) {
        warn("Import artwork first.");
        return;
      }
      const [a, b, c, h, x, y] = o.matrix;
      const next = transformObject(
        o,
        at[0] - x - (o.width * a + o.height * c) / 2,
        at[1] - y - (o.width * b + o.height * h) / 2,
        1,
        0,
      );
      update({
        ...p,
        drawing: { ...d, objects: [...d.objects, privateCopy(next)] },
      });
      return;
    }
    if (!points.length || tool === "Polygon" || tool === "Cave") {
      plot([...points, at]);
      return;
    }
    finish([...points, at]);
  }
  function replaceSite(patch: Partial<Site>) {
    update({
      ...p,
      sites: p.sites?.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    });
  }
  function adjust(
    dx: number,
    dy: number,
    factor = 1,
    angle = 0,
    duplicate = false,
  ) {
    if(obj?.pinned)return;
    if (obj) {
      try {
        update(adjustProp(p, i, dx, dy, factor, angle, duplicate));
        if (duplicate) pick({ type: "object", i: d.objects.length });
      } catch (e) {
        warn(String(e));
      }
    } else if (layer || choice?.type === "door") {
      const poly = layer
        ? (layer.rings[0]?.[0] ?? layer.lines[0])
        : d.leaves[i];
      const cx = poly.reduce((s, t) => s + t[0], 0) / poly.length,
        cy = poly.reduce((s, t) => s + t[1], 0) / poly.length;
      const moved = poly.map(([x, y]): XY => [
        cx +
          dx +
          factor * ((x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle)),
        cy +
          dy +
          factor * ((x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle)),
      ]);
      if (!layer) {
        update(door(p, moved, p.doors[i][3], duplicate ? -1 : i));
        if (duplicate) pick({ type: "door", i: p.doors.length });
        return;
      }
      const layers = d.layers.slice();
      layers[duplicate ? layers.length : i] = {
        ...layer,
        zone:
          duplicate && layer.zone ? "draft-" + crypto.randomUUID() : layer.zone,
        ...(layer.rings.length ? { rings: [[moved]] } : { lines: [moved] }),
      };
      try {
        update(rebuild(p, layers));
        if (duplicate) pick({ type: "layer", i: layers.length - 1 });
      } catch (e) {
        warn(String(e));
      }
    }
  }
  function remove() {
    if(obj?.pinned)return;
    if (
      linked &&
      !window.confirm(
        "Remove only the artwork? The interactive object will keep its icon, contents and settings.",
      )
    )
      return;
    if (obj)
      update({
        ...p,
        drawing: { ...d, objects: d.objects.filter((_, j) => j !== i) },
      });
    if (layer)
      try {
        update(
          rebuild(
            p,
            d.layers.filter((_, j) => j !== i),
          ),
        );
      } catch (e) {
        warn(String(e));
        return;
      }
    if (site) update({ ...p, sites: p.sites?.filter((_, j) => j !== i) });
    if (choice?.type === "door")
      update({
        ...p,
        doors: p.doors.filter((_, j) => j !== i),
        drawing: { ...d, leaves: d.leaves.filter((_, j) => j !== i) },
      });
    pick(undefined);
  }
  const first = points[0],
    cursor = hover ?? first;
  let preview: XY[] = [];
  if (first) {
    preview =
      tool === "Room" || tool === "Ground" || tool === "Template"
        ? rectangle(first, cursor)
        : [...points, cursor];
    if (
      ["Door", "Corridor"].includes(tool) &&
      Math.hypot(first[0] - cursor[0], first[1] - cursor[1]) > 0.1
    )
      preview = strip(first, cursor, tool === "Door" ? 0.22 : width);
  }
  const undoButton=useRef<HTMLButtonElement>(null),redoButton=useRef<HTMLButtonElement>(null);
  const [activeMark,focusMark]=useState(""),[isEditing,editingMark]=useState(false);
  const [symbol,chooseSymbol]=useState<Kind>("Lever");
  const [draftMark,previewMark]=useState<Mark>();
  const autoMarks=useMemo(()=>callouts(p),[p.floor,p.labels,p.sites,p.roomBook]);
  const visibleMarks=combine(autoMarks,d.marks??[]).filter(m=>m.icon?view.icons!==false:view.labels);
  const selectedMark=draftMark??visibleMarks.find(m=>m.id===activeMark);
  function withMark(m:Mark){
    const {id,x,y,text,icon,radius,edgeX,edgeY,roomId}=m;
    return {...d,marks:[...(d.marks??[]).filter(v=>v.id!==id),{id,x,y,text,icon,radius,edgeX,edgeY,roomId}]};
  }
  function commitMark(m:Mark){update({...p,drawing:withMark(m)})}
  function markAt([x,y]:XY){
    return [...visibleMarks].reverse().find(m=>Math.abs(x-m.x)<=m.radius*widthFactor(m.text)&&Math.abs(y-m.y)<=m.radius);
  }
  function deleteSelection(){
    if(!selectedMark){remove();return}
    // Removing a room badge must never remove the room or its journal links.
    const marks=(d.marks??[]).filter(v=>v.id!==selectedMark.id);
    if(selectedMark.roomId){
      const {id,x,y,edgeX,edgeY,text,radius,roomId}=selectedMark;
      marks.push({id,x,y,edgeX,edgeY,text,radius,roomId,suppressed:true});
    }
    update({...p,drawing:{...d,marks}});
    focusMark("");editingMark(false);
  }
  function tap(at:XY,free:boolean){
    const hit=markAt(at);
    if(hit){
      pick(undefined);focusMark(hit.id);editingMark(false);return;
    }
    if(tool==="Icons"||tool==="References"){
      const icon=tool==="Icons"?symbol:undefined;
      const [x,y]=icon&&!free?snapPoint(...at):at;
      const id=crypto.randomUUID();
      commitMark({id,x,y,text:icon?"":"1",icon,radius:icon ? .5 : .88,edgeX:x+2,edgeY:y+1});
      focusMark(id);editingMark(!icon);pick(undefined);return;
    }
    focusMark("");editingMark(false);select(at);
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(e.defaultPrevented||!(e.metaKey||e.ctrlKey)||e.altKey||e.key.toLowerCase()!=="z")return;
      if(e.target instanceof Element&&e.target.closest("input,textarea,select,[contenteditable=true]"))return;
      e.preventDefault();
      (e.shiftKey?redoButton:undoButton).current?.click();
    }
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[]);
  const stage = useZoom(cam, move);
  const gesture=useRef<{id:number;index:number;grip:string;start:XY;px:number;py:number;camera:Camera;scale:number;dragged:boolean}|null>(null);
  const [ghost,setGhost]=useState<{index:number;object:typeof d.objects[number]}>();
  const displayed=draftMark?{...p,drawing:withMark(draftMark)}:ghost?{...p,drawing:{...d,objects:d.objects.map((o,j)=>j===ghost.index?ghost.object:o)}}:p;
  function motion(e:PointerEvent<SVGSVGElement>,finish=false){
    const g=gesture.current;
    if(!g||g.id!==e.pointerId)return;
    const mx=e.clientX-g.px,my=e.clientY-g.py;
    if(finish){gesture.current=null;setGhost(undefined)}
    if(!g.dragged&&Math.hypot(mx,my)<4){
      if(finish&&g.grip==="pan"&&e.button===0)tap(g.start,!snap||e.metaKey||e.ctrlKey);
      return;
    }
    g.dragged=true;
    const dx=mx*g.scale,dy=my*g.scale;
    if(g.grip==="pan"){
      move({...g.camera,x:g.camera.x-dx,y:g.camera.y-dy});
      return;
    }
    const o=d.objects[g.index];
    if(!o)return;
    const delta=dragChange(o,g.grip,g.start,[g.start[0]+dx,g.start[1]+dy],snap&&!e.metaKey&&!e.ctrlKey);
    const args=[delta.dx,delta.dy,delta.factor,delta.angle] as const;
    if(!finish)setGhost({index:g.index,object:transformObject(o,...args)});
    else try{update(adjustProp(p,g.index,...args,false))}catch(err){warn(String(err))}
  }
  const unit = cam.width / 850;
  const activePoly =
    choice?.type === "door"
      ? d.leaves[i] && leafShape(d,i,p.doors[i][3]==="open")
      : (layer?.rings[0]?.[0] ?? layer?.lines[0]);
  return (
    <section className="delve-ui delve-run studio" onKeyDown={e=>{
      if(e.defaultPrevented||e.key!=="Backspace"||e.nativeEvent.isComposing||
        e.metaKey||e.ctrlKey||e.altKey||gesture.current||draftMark||isEditing||objectAt||
        (!choice&&!selectedMark))return;
      if(e.target instanceof Element&&e.target.closest("input,textarea,select,[contenteditable],dialog,[role=textbox]"))return;
      e.preventDefault();
      e.stopPropagation();
      if(!e.repeat)deleteSelection();
    }}>
      <div className="delve-row studio-top">
        <strong>{p.name}</strong>
        {["Build", "Prepare"].map((name, k) => (
          <button
            key={name}
            aria-pressed={panel === !!k}
            onClick={() => {
              mode(!!k);
              switchTool(k ? "Site" : "Select");
            }}
          >
            {name}
          </button>
        ))}
        <button onClick={close}>
          {base.record === "map" ? "‹ Library" : "Play"}
        </button>
        <button
          ref={undoButton}
          disabled={!history.past.length}
          onClick={() => {
            focusMark("");editingMark(false);previewMark(undefined);gesture.current=null;setGhost(undefined);
            pick(undefined);
            remember({
              past: history.past.slice(0, -1),
              now: history.past.at(-1)!,
              future: [p, ...history.future],
            });
          }}
        >
          Undo
        </button>
        <button
          ref={redoButton}
          disabled={!history.future.length}
          onClick={() => {
            focusMark("");editingMark(false);previewMark(undefined);gesture.current=null;setGhost(undefined);
            pick(undefined);
            remember({
              past: [...history.past, p],
              now: history.future[0],
              future: history.future.slice(1),
            });
          }}
        >
          Redo
        </button>
        <button
          className="apply-design"
          onClick={() => {
            try {
              save(
                commitDraft(base, p, history.initial, history.initialFixtures),
              );
              drafts.delete(base.drawing!);
              unsavedDesigns.delete(base.drawing!);
              close();
            } catch (e) {
              warn(String(e));
            }
          }}
        >
          Apply to map
        </button>
        <button onClick={keep}>Save draft</button>
        {base.previous && (
          <button
            onClick={() => {
              pick(undefined);
              update(reopen(base, base.previous!));
            }}
          >
            Load previous design
          </button>
        )}
        <small role="status">{status}</small>
        {panel && roomTools}
        {retry && (
          <button onClick={retry}>
            {conflict ? "Recover as separate map" : "Retry map saves"}
          </button>
        )}
      </div>
      <div className="delve-row">
        {(panel ? ["Select", "Icons", "References", "Site", "Object"] : tools).map((t) => (
          <button
            key={t}
            onClick={() => switchTool(t)}
            aria-pressed={tool === t}
          >
            {t === "Prop" ? "Props & art" : t === "Ground" ? "Paint floor" : t}
          </button>
        ))}
        <label>
          <input
            type="checkbox"
            checked={snap}
            onChange={() => setSnap(!snap)}
          />{" "}
          Snap
        </label>
        <button
          aria-label="Zoom in"
          onClick={() => move({ ...cam, width: Math.max(4, cam.width * 0.7) })}
        >
          ＋
        </button>
        <button
          aria-label="Zoom out"
          onClick={() =>
            move({ ...cam, width: Math.min(300, cam.width / 0.7) })
          }
        >
          −
        </button>
        <button onClick={() => move(start)}>Reset view</button>
      </div>
      <div className="delve-row">
        {["Room", "Ground", "Corridor", "Polygon", "Cave"].includes(tool) && (
          <div className="dv-floors">
            {Object.entries(stone).map(([name, color]) => (
              <button
                key={name}
                aria-pressed={terrain === name}
                onClick={() => paint(name)}
              >
                <canvas
                  width={90}
                  height={36}
                  ref={(el) => {
                    const c = el?.getContext("2d");
                    if (c) {
                      c.setTransform(10, 0, 0, 10, 0, 0);
                      c.fillStyle = material(c, name, color);
                      c.fillRect(0, 0, 9, 4);
                    }
                  }}
                />
                {name}
              </button>
            ))}
          </div>
        )}
        {tool === "Template" && (
          <>
            <select
              aria-label="Room template"
              value={selected?.t.id ?? ""}
              onChange={(e) => {
                chooseTemplate(e.target.value);
                plot([]);
                warn("");
              }}
            >
              <option value="">Save a new template</option>
              {library.map(({ map, t }) => (
                <option key={t.id} value={t.id}>
                  {map.name} · {t.name}
                </option>
              ))}
            </select>
            {selected ? (
              <>
                <small>
                  {selected.t.end[0] - selected.t.origin[0]} ×{" "}
                  {selected.t.end[1] - selected.t.origin[1]} ·{" "}
                  {selected.t.doors.length} doors · {selected.t.fixtures.length}{" "}
                  objects
                </small>
                {selected.map === p && (
                  <button
                    onClick={() => {
                      update({
                        ...p,
                        drawing: {
                          ...d,
                          templates: d.templates?.filter(
                            (t) => t.id !== selectedTemplate,
                          ),
                        },
                      });
                      chooseTemplate("");
                    }}
                  >
                    Remove template
                  </button>
                )}
              </>
            ) : (
              <input
                aria-label="Template name"
                placeholder="Template name"
                maxLength={70}
                value={templateName}
                onChange={(e) => nameTemplate(e.target.value)}
              />
            )}
          </>
        )}
        {tool === "Ground" && (
          <label>
            <input
              type="checkbox"
              checked={rough}
              onChange={(e) => setRough(e.target.checked)}
            />{" "}
            Difficult terrain · 2× movement
          </label>
        )}
        {tool === "Corridor" && (
          <label>
            Width{" "}
            <input
              type="number"
              min={1}
              max={12}
              value={width}
              onChange={(e) => wide(Math.max(1, Math.min(12, +e.target.value)))}
            />
          </label>
        )}
        {tool === "Door" && (
          <select
            aria-label="Door state"
            value={state}
            onChange={(e) => latch(e.target.value as Door[3])}
          >
            {states.map((s) => (
              <option key={s} value={s}>
                {doorNames[s]}
              </option>
            ))}
          </select>
        )}
        {tool === "Select" && d.objects.length > 0 && (
          <select
            aria-label="Placed artwork"
            style={{ maxWidth: "min(100%,24rem)" }}
            value={obj ? i : ""}
            onChange={(e) => {
              if (!e.target.value) {
                pick(undefined);
                return;
              }
              const index = Number(e.target.value),
                at = anchor(d.objects[index]);
              pick({ type: "object", i: index });
              move({
                x: at.x + 0.5,
                y: at.y + 0.5,
                width: Math.min(cam.width, 18),
              });
            }}
          >
            <option value="">Placed artwork · {d.objects.length}</option>
            {d.objects.map((o, index) => {
              const at = anchor(o);
              return (
                <option key={index} value={index}>
                  {index + 1}. {o.name || o.group} · {at.x},{at.y}
                  {o.fixtureId ? " · linked" : ""}{o.emission?" · light":""}{o.pinned?" · locked":""}
                </option>
              );
            })}
          </select>
        )}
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
            draft
            at={objectAt}
            kind={kind}
            p={linkDraft ?? p}
            save={(fixtures) => update({ ...(linkDraft ?? p), fixtures })}
            close={() => {
              stageLink(undefined);
              inspectObject(undefined);
            }}
          />
        )}
        {tool==="Icons"&&<IconPicker value={symbol} choose={v=>{chooseSymbol(v);focusMark("")}}/>}
        {tool==="References"&&<small>Click to add a reference. Double-click a selected label to type. Drag the gold line’s endpoint to its target.</small>}
        {tool==="References"&&d.marks?.some(m=>m.suppressed)&&
          <button onClick={()=>update({...p,drawing:{...d,marks:d.marks?.filter(m=>!m.suppressed)}})}>Restore hidden room numbers</button>}
        {selectedMark&&<>
          {!selectedMark.icon&&<button onClick={()=>editingMark(true)}>Edit text</button>}
          {selectedMark.roomId&&<button onClick={deleteSelection}>Hide number</button>}
          <button onClick={()=>{
            update({...p,drawing:{...d,marks:d.marks?.filter(v=>v.id!==selectedMark.id)}});
            focusMark("");editingMark(false);
          }}>{selectedMark.roomId?"Reset reference":"Remove marker"}</button>
        </>}
        {tool === "Prop" && (
          <>
            <details open className="delve-palette">
              <summary>Artwork library · {palette.length}</summary>
              <input
                type="search"
                aria-label="Search props"
                placeholder="Search name, collection or map"
                value={query}
                onChange={(e) => filterProps(e.target.value)}
              />
              <div>
                {palette
                  .filter((o) =>
                    (o.group + " " + o.name)
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                  )
                  .map((o) => (
                    <button
                      key={o.src}
                      type="button"
                      aria-pressed={swatch?.src === o.src}
                      title={o.group + " · " + o.name}
                      onClick={(e) => {
                        chooseSwatch(o);
                        warn("");
                        e.currentTarget.closest("details")!.open = false;
                      }}
                    >
                      <img alt="" loading="lazy" src={o.src} />
                      {o.name}
                    </button>
                  ))}
              </div>
            </details>
            <select
              aria-label="Prop"
              value={swatch ? "" : sample}
              onChange={(e) => {
                chooseSwatch(undefined);
                copy(+e.target.value);
              }}
            >
              {swatch && (
                <option disabled value="">
                  {swatch.name}
                </option>
              )}
              {d.objects.map(
                (o, j) =>
                  d.objects.findIndex((a) => a.image === o.image) === j && (
                    <option key={j} value={j}>
                      {o.name}
                    </option>
                  ),
              )}
            </select>
            <label className="delve-import">
              Import art
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  try {
                    if (
                      file.size > 180000 ||
                      !["image/png", "image/webp", "image/jpeg"].includes(
                        file.type,
                      )
                    )
                      throw Error("Choose a PNG, JPEG or WebP up to 180 KB.");
                    const src = await new Promise<string>((done, fail) => {
                      const reader = new FileReader();
                      reader.onload = () => done(String(reader.result));
                      reader.onerror = fail;
                      reader.readAsDataURL(file);
                    });
                    const img = new Image();
                    img.src = src;
                    await img.decode();
                    const next = customObject(
                      d.images.length,
                      file.name,
                      [cam.x, cam.y],
                      img.height / img.width,
                    );
                    update({
                      ...p,
                      drawing: {
                        ...d,
                        images: [...d.images, src],
                        objects: [...d.objects, next],
                      },
                    });
                    chooseSwatch(undefined);
                    copy(d.objects.length);
                  } catch (err) {
                    warn(String(err));
                  }
                }}
              />
            </label>
          </>
        )}
        {[
          "Room",
          "Ground",
          "Corridor",
          "Polygon",
          "Cave",
          "Wall",
          "Door",
        ].includes(tool) && (
          <button disabled={!points.length} onClick={() => plot([])}>
            Cancel
          </button>
        )}
        {["Polygon", "Cave"].includes(tool) && (
          <button disabled={points.length < 3} onClick={() => finish(points)}>
            Close floor
          </button>
        )}
        <small>
          {tool === "Template"
            ? selected
              ? "Click unused space to place the top left corner. Apply the source map to reuse elsewhere."
              : "Name it and mark two opposite corners around complete built rooms."
            : tool==="References"||tool==="Icons" ? "Drag empty space to pan" : tool === "Ground"
              ? "Choose two corners on a floor."
              : tool === "Object"
                ? "Changes stay in the draft until applied"
                  : tool === "Site"
                    ? "Click a marker or place a new one"
                    : tool === "Select"
                      ? "Drag to pan · ⌘-click an icon to select · Backspace to remove · hold ⌘ to move freely"
                      : tool === "Prop"
                        ? "Click to place a copy"
                        : tool === "Cave"
                          ? "Drag a freehand boundary"
                          : tool === "Polygon"
                            ? "Mark corners, then close the floor"
                            : "Choose a start and end point"}
        </small>
      </div>
      {error && <p role="alert">{error}</p>}
      <div ref={stage} className="studio-field">
        <Chart p={displayed} cam={cam} move={move} pick={() => {}} view={view} />
        <svg
          aria-label="Dungeon drawing"
          tabIndex={0}
          onPointerDownCapture={e=>{
            if(e.button!==0||gesture.current||(e.target as Element).closest("input,textarea,[contenteditable]"))return;
            e.currentTarget.focus({preventScroll:true});
            if(!(e.metaKey||e.ctrlKey)||view.icons===false)return;
            const at=locate(e,false);
            const hit=[...visibleMarks].reverse().find(m=>m.icon&&
              Math.abs(at[0]-m.x)<=m.radius&&Math.abs(at[1]-m.y)<=m.radius);
            // Leave the selected icon's handles available for free dragging.
            if(hit?.id===activeMark)return;
            if(!hit&&selectedMark?.icon&&(e.target as Element).closest("[data-action]"))return;
            const cell={x:Math.floor(at[0]),y:Math.floor(at[1])};
            const fixture=p.fixtures?.find(o=>o.kind!=="Chest"&&covers(o,cell));
            if(!hit&&!fixture)return;
            e.preventDefault();
            e.stopPropagation();
            switchTool("Select");
            if(hit)focusMark(hit.id);
            else inspectObject(cell);
          }}
          viewBox={[
            cam.x - cam.width / 2,
            cam.y - 0.3 * cam.width,
            cam.width,
            0.6 * cam.width,
          ].join(" ")}
          style={{ cursor: tool==="Select"?"grab":"crosshair" }}
          onPointerDown={(e) => {
            if(gesture.current || (e.button!==0&&e.button!==1))return;
            e.currentTarget.setPointerCapture(e.pointerId);
            if(tool==="Select"||tool==="Icons"||tool==="References"||e.button===1){
              const start=locate(e,false);
              const grip=(e.target as Element).getAttribute("data-grip");
              const index=e.button===0&&tool==="Select"&&obj&&!obj.pinned&&view.props&&(grip||(!markAt(start)&&pointOn(obj,start)))?i:-1;
              gesture.current={id:e.pointerId,index,grip:index<0?"pan":grip||"move",start,px:e.clientX,py:e.clientY,camera:cam,scale:cam.width/e.currentTarget.getBoundingClientRect().width,dragged:false};
              return;
            }
            if (tool === "Object") {
              const [x, y] = locate(e, false);
              inspectObject({ x: Math.floor(x), y: Math.floor(y) });
              return;
            }
            place(locate(e));
          }}
          onPointerCancel={()=>{gesture.current=null;setGhost(undefined)}}
          onPointerUp={e=>motion(e,true)}
          onPointerMove={(e) => {
            if(gesture.current){motion(e);return}
            if(tool==="Select")return;
            const at = locate(e);
            aim(at);
            const last = points.at(-1);
            if (
              tool === "Cave" &&
              last &&
              e.buttons === 1 &&
              points.length < 480 &&
              Math.hypot(last[0] - at[0], last[1] - at[1]) > 0.22
            )
              plot([...points, at]);
          }}
        >
          {view.grid && (
            <path
              stroke="#d4c09539"
              strokeWidth={unit}
              d={Array.from(
                { length: Math.ceil(cam.width) + 2 },
                (_, n) =>
                  "M" +
                  (Math.floor(cam.x - cam.width / 2) + n) +
                  " " +
                  (cam.y - cam.width) +
                  "v" +
                  2 * cam.width +
                  "M" +
                  (cam.x - cam.width) +
                  " " +
                  (Math.floor(cam.y - cam.width / 2) + n) +
                  "h" +
                  2 * cam.width,
              ).join("")}
            />
          )}
          {tool === "Template" && selected && hover && (
            <g
              pointerEvents="none"
              transform={`translate(${Math.round(hover[0]) - selected.t.origin[0]} ${Math.round(hover[1]) - selected.t.origin[1]})`}
              stroke="#ffda91"
              strokeWidth={unit * 2}
              fill="#eabc6238"
            >
              {selected.t.layers.map((layer, j) => (
                <g key={j}>
                  {layer.rings.map((poly, k) => (
                    <polygon key={k} points={poly[0].join(" ")} />
                  ))}
                  {layer.lines.map((line, k) => (
                    <polyline
                      key={"wall" + k}
                      points={line.join(" ")}
                      fill="none"
                    />
                  ))}
                </g>
              ))}
              {selected.t.leaves.map((leaf, j) => (
                <polygon
                  key={"leaf" + j}
                  points={leaf.join(" ")}
                  fill="#ffda91"
                />
              ))}
              {selected.t.fixtures.map((f) => (
                <circle key={f.id} cx={f.x + 0.5} cy={f.y + 0.5} r={0.25} />
              ))}
            </g>
          )}
          {preview.length > 0 && (
            <polyline
              points={preview.join(" ")}
              fill="#eabc6238"
              stroke="#ffda91"
              strokeWidth={unit * 2}
            />
          )}
          {activePoly && (
            <polygon
              points={activePoly.join(" ")}
              fill="#ffc4652a"
              stroke="#ffe9ad"
              strokeWidth={unit * 2}
            />
          )}
          {obj && !obj.pinned && view.props && tool==="Select" && <Handles obj={ghost?.object??obj} unit={unit}/>}
          {p.sites?.map((s, j) => (
            <g key={j} transform={"translate(" + s.x + " " + s.y + ")"}>
              <circle
                r={Math.max(0.4, unit * 10)}
                fill={s === site ? "#8c3726" : "#172f38"}
                stroke="#f2cf8c"
                strokeWidth={unit}
              />
              <text
                y=".32em"
                fontSize={Math.max(0.5, unit * 12)}
                fill="white"
                textAnchor="middle"
              >
                {j + 1}
              </text>
            </g>
          ))}
          {selectedMark&&<MarkFrame key={selectedMark.id} mark={selectedMark} unit={unit} snap={snap}
            editing={isEditing} edit={editingMark} preview={previewMark} commit={commitMark}/>}
        </svg>
      </div>
      {choice && (
        <div className="delve-row selected-drawing">
          {site ? (
            <>
              <input
                aria-label="Area name"
                value={site.title}
                onChange={(e) => replaceSite({ title: e.target.value })}
              />
              <label>
                Elevation{" "}
                <input
                  type="number"
                  value={site.elevation ?? 0}
                  onChange={(e) => replaceSite({ elevation: +e.target.value })}
                />{" "}
                ft.
              </label>
              <label>
                Light · ft.{" "}
                <input
                  type="number"
                  min={0}
                  max={300}
                  step={5}
                  value={site.light ?? 0}
                  onChange={(e) =>
                    replaceSite({
                      light: Math.min(300, Math.max(0, +e.target.value)),
                    })
                  }
                />
              </label>
              <select
                value={site.monster ?? ""}
                aria-label="Encounter"
                onChange={(e) => replaceSite({ monster: e.target.value })}
              >
                <option value="">Encounter</option>
                {src.enemies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={site.loot ?? ""}
                aria-label="Loot"
                onChange={(e) => replaceSite({ loot: e.target.value })}
              >
                <option value="">Loot</option>
                {data.items.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={site.journal ?? ""}
                aria-label="Journal"
                onChange={(e) => replaceSite({ journal: e.target.value })}
              >
                <option value="">Journal</option>
                {[...src.saved.values()].map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <select
                value={site.exit ?? ""}
                aria-label="Exit"
                onChange={(e) => replaceSite({ exit: e.target.value })}
              >
                <option value="">Connect level</option>
                {Object.entries(plans)
                  .filter(([, v]) => v !== base)
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
              </select>
              <textarea
                aria-label="Secrets and traps"
                placeholder="Secrets and traps · GM only"
                value={site.notes}
                onChange={(e) => replaceSite({ notes: e.target.value })}
              />
            </>
          ) : (
            <>
              <b>{obj?.name ?? layer?.name ?? "Door"}</b>
              {obj && <>
                <label><input type="checkbox" checked={!!obj.pinned} onChange={()=>patchArt({pinned:!obj.pinned})}/> Lock position</label>
                <button onClick={()=>patchArt({},0)}>Send to back</button>
                <button onClick={()=>patchArt({},d.objects.length-1)}>Bring to front</button>
                <label>Opacity <input type="range" min={0} max={1} step={.05} value={obj.opacity??1} onChange={e=>patchArt({opacity:+e.target.value})}/></label>
                <ArtLight obj={obj} patch={patchArt}/>
              </>}
              {layer && !!layer.rings.length && (
                <TexturePicker
                  key={"floor" + i}
                  plan={p}
                  index={i}
                  slot="floorTile"
                  update={update}
                />
              )}
              {layer && !!layer.width && (
                <TexturePicker
                  key={"wall" + i}
                  plan={p}
                  index={i}
                  slot="wallTile"
                  update={update}
                />
              )}
              {!!layer?.rings.length && (
                <label>
                  <input
                    type="checkbox"
                    checked={!!layer.difficult}
                    onChange={(e) =>
                      update({
                        ...p,
                        drawing: {
                          ...d,
                          layers: d.layers.map((v, j) =>
                            j === i ? { ...v, difficult: e.target.checked } : v,
                          ),
                        },
                      })
                    }
                  />{" "}
                  Difficult terrain · 2× movement
                </label>
              )}
              {!!layer?.rings.length && (
                <div className="delve-row">
                  {(["elevation", "depth"] as const).map((field) => (
                    <label key={field}>
                      {field === "depth" ? "Water depth" : "Elevation"} (ft.){" "}
                      <input
                        type="number"
                        step={1}
                        min={field === "depth" ? 0 : undefined}
                        placeholder="Inherit"
                        value={layer[field] ?? ""}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (
                            !Number.isSafeInteger(+raw) ||
                            (field === "depth" && +raw < 0)
                          )
                            return;
                          const changed = { ...layer };
                          if (raw === "") delete changed[field];
                          else changed[field] = +raw;
                          update({
                            ...p,
                            drawing: {
                              ...d,
                              layers: d.layers.map((v, j) =>
                                j === i ? changed : v,
                              ),
                            },
                          });
                        }}
                      />
                    </label>
                  ))}
                  <small>
                    Relative to map zero. Leave blank to inherit the floor
                    below. Use 0 for dry ground.
                  </small>
                </div>
              )}
              {choice.type === "door" && (
                <select
                  value={p.doors[i][3]}
                  aria-label="Change door"
                  onChange={(e) =>
                    update(door(p, d.leaves[i], e.target.value as Door[3], i))
                  }
                >
                  {states.map((v) => (
                    <option key={v} value={v}>
                      {doorNames[v]}
                    </option>
                  ))}
                </select>
              )}
              {obj &&
                (obj.fixtureId ? (
                  <>
                    <b>{linked?.title ?? "Missing object"}</b>
                    {linked && (
                      <button onClick={() => inspectObject(linked)}>
                        Edit object
                      </button>
                    )}
                    <button
                      onClick={() => {
                        try {
                          update(detachProp(p, i));
                        } catch (e) {
                          warn(String(e));
                        }
                      }}
                    >
                      Unlink artwork
                    </button>
                    <small>
                      Object visibility controls the artwork. Unlinking keeps
                      the artwork private.
                    </small>
                  </>
                ) : (
                  <>
                    {!here && (
                      <select
                        aria-label="Interactive prop type"
                        value={kind}
                        onChange={(e) => setKind(e.target.value as Kind)}
                      >
                        {Object.keys(symbols).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    )}
                    <button
                      onClick={() => {
                        try {
                          const next = attachProp(p, i, kind);
                          stageLink(next);
                          inspectObject(anchor(obj));
                        } catch (e) {
                          warn(String(e));
                        }
                      }}
                    >
                      {here ? "Link to " + here.title : "Make interactive"}
                    </button>
                    <small>
                      {here
                        ? "Uses this object's visibility."
                        : "Creates a hidden object at the centre of the artwork."}
                    </small>
                  </>
                ))}
              {obj && !obj.fixtureId && (
                <label>
                  <input
                    type="checkbox"
                    checked={!!obj.public}
                    onChange={() =>
                      update({
                        ...p,
                        drawing: {
                          ...d,
                          objects: d.objects.map((a) =>
                            a === obj ? { ...a, public: !a.public } : a,
                          ),
                        },
                      })
                    }
                  />{" "}
                  Show when visible
                </label>
              )}
              {["←", "↑", "↓", "→"].map((name, j) => (
                <button
                  key={name}
                  onClick={() =>
                    adjust(
                      [-1, 0, 0, 1][j] * (snap ? 1 : 0.1),
                      [0, -1, 1, 0][j] * (snap ? 1 : 0.1),
                    )
                  }
                >
                  {name}
                </button>
              ))}
              <button onClick={() => adjust(0, 0, 1, Math.PI / 12)}>
                Rotate 15°
              </button>
              <button onClick={() => adjust(0, 0, 0.8)}>Shrink</button>
              <button onClick={() => adjust(0, 0, 1.25)}>Grow</button>
              <button onClick={() => adjust(1, 1, 1, 0, true)}>
                Duplicate
              </button>
            </>
          )}
          <button onClick={remove}>Remove</button>
        </div>
      )}
      <div className="delve-row">
        {(["grid", "props", "icons", "labels", "overlay"] as const).map((k) => (
          <button
            key={k}
            aria-pressed={view[k]}
            onClick={() => setView({ ...view, [k]: !view[k] })}
          >
            {k}
          </button>
        ))}
        <small>
          Private draft · Save before refreshing. Leaving keeps the draft in this
          window.
        </small>
        <button
          onClick={() => {
            if (confirm("Discard this private draft?")) {
              drafts.delete(base.drawing!);
              unsavedDesigns.delete(base.drawing!);
              persist(undefined);
              close();
            }
          }}
        >
          Discard draft
        </button>
      </div>
    </section>
  );
}

function ArtLight({obj,patch}:{obj:import("./vector").Decoration;patch:(change:Partial<import("./vector").Decoration>)=>void}){
 const l=obj.emission;
 const presets=[["Lantern","#ffb85c"],["Torch","#ff943c"],["Globe","#68bfff"],["Fungi","#ac5aff"],["Ritual","#e448c8"],["Green fire","#39dc87"],["Blood","#b51e35"]];
 if(!l)return <button onClick={()=>patch({emission:{tint:"#ffb85c",radius:20,bright:5,spread:360,angle:0,intensity:.85,falloff:.45,effect:"Steady"}})}>+ Attach light</button>;
 function set(delta:Partial<import("./vector").Emission>){
  if(!l)return;
  const next={...l,...delta};
  next.bright=Math.min(next.bright,next.radius);
  patch({emission:next});
 }
 return <fieldset>
  <legend>Attached light</legend>
  {!obj.public&&!obj.fixtureId&&<small>Enable Show when visible to emit light.</small>}
  <label><input type="checkbox" checked={!l.off} onChange={()=>set({off:!l.off})}/> On</label>
  <select aria-label="Light preset" value="" onChange={e=>{if(e.target.value)set({tint:e.target.value})}}>
   <option value="">Colour presets</option>{presets.map(([name,tint])=><option key={name} value={tint}>{name}</option>)}
  </select>
  <input aria-label="Colour" type="color" value={l.tint} onChange={e=>set({tint:e.target.value})}/>
  <input aria-label="Hex colour" key={l.tint} defaultValue={l.tint} onBlur={e=>{if(/^#[a-f0-9]{6}$/i.test(e.target.value))set({tint:e.target.value});else e.target.value=l.tint}}/>
  {([["radius","Outer ft",1,240,1],["bright","Bright ft",0,l.radius,1],["intensity","Intensity",0,1,.05],["falloff","Falloff",.05,.95,.05],["angle","Direction",0,360,1],["spread","Cone °",1,360,1]] as const).map(([key,label,min,max,step])=>
   <label key={key}>{label} <input type="number" min={min} max={max} step={step} value={l[key]} onChange={e=>set({[key]:Math.min(max,Math.max(min,+e.target.value))})}/></label>)}
  <select aria-label="Effect at Full quality" value={l.effect} onChange={e=>set({effect:e.target.value as typeof l.effect})}>
   <option>Steady</option><option>Pulse</option><option>Flicker</option>
  </select>
  <button onClick={()=>patch({emission:undefined})}>Detach light</button>
 </fieldset>;
}
