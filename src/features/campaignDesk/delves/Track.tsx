import { reorderHunters } from "./marching";
import { createContext, useContext,useState } from "react";
import { lights, lampAction,lightForecast, step, undoStretch, type Piece, type Plan } from "./model";
export type Edit = (delta: Partial<Plan>) => void;
export const MarchContext = createContext<{
  p: Plan;
  edit: Edit;
  testing?: boolean;
  setup?: boolean;
} | null>(null);
export function Light({
  t,
  patch,
}: {
  t: Piece;
  patch: (part: Partial<Piece>) => void;
}) {
  return (
    <>
      {t.pausedLight?<button onClick={()=>patch({light:t.pausedLight,pausedLight:undefined})}>Resume {t.pausedLight} · {t.fuel} left</button>:null}
      <select
        aria-label="Light source"
        value={t.light}
        onChange={(e) => {
          const light = e.target.value,
            hood = ["Hooded", "Lowered"];
          patch({
            light, pausedLight:undefined,
            fuel:
              hood.includes(t.light) && hood.includes(light)
                ? t.fuel
                : lights[light][2],
          });
        }}
      >
        {Object.keys(lights).map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
      {t.light!=="Torch"&&lights[t.light]?.[2]>0&&<button onClick={()=>patch({pausedLight:t.light,light:"Unlit"})}>Pause</button>}
      {t.light !== "Unlit" && (
        <details>
          <summary>Light appearance</summary>
          <label>
            Colour{" "}
            <input
              type="color"
              value={t.tint ?? (t.light === "Torch" ? "#ff9a43" : "#ffcf83")}
              onChange={(e) => patch({ tint: e.target.value })}
            />
          </label>
          <label>
            Intensity{" "}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={t.intensity ?? 0.8}
              onChange={(e) => patch({ intensity: +e.target.value })}
            />
          </label>
          {t.light === "Bullseye" && (
            <label>
              Cone {Math.round(t.spread ?? 53)}°{" "}
              <input
                type="range"
                min={10}
                max={180}
                value={t.spread ?? 53}
                onChange={(e) => patch({ spread: +e.target.value })}
              />
            </label>
          )}
        </details>
      )}
      {t.light !== "Unlit" && t.light !== "Fixed" && (
        <label>
          Fuel{" "}
          <input
            aria-label="Stretches of fuel"
            type="number"
            min={1}
            value={t.fuel}
            onChange={(e) => patch({ fuel: Math.max(1, +e.target.value) })}
          />
        </label>
      )}
      {(t.light === "Bullseye" || t.kind === "line" || t.kind === "cone") && (
        <label>
          Aim {t.angle}°{" "}
          <input
            type="range"
            min="0"
            max="360"
            step="5"
            value={t.angle}
            onChange={(e) => patch({ angle: +e.target.value })}
          />
        </label>
      )}
      {(t.light === "Fixed" || ["sphere", "cone", "line"].includes(t.kind)) && (
        <label>
          Feet{" "}
          <input
            type="number"
            min="5"
            step="5"
            value={t.range}
            onChange={(e) => patch({ range: Math.max(5, +e.target.value) })}
          />
        </label>
      )}
    </>
  );
}
export function March() {
  const ctx = useContext(MarchContext);
  if (!ctx) return null;
  const { p, edit } = ctx,
    party = p.pieces.filter((t) => t.kind === "hunter");
  return (
    <section
      className="delve-ui march"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <strong>Marching order · front to rear</strong>
      {!party.length && <p>Add Hunters in Delves to start tracking.</p>}
      {party.map((t, i) => {
        function patch(delta: Partial<Piece>) {
          edit({
            pieces: p.pieces.map((v) => (v === t ? { ...v, ...delta } : v)),
          });
        }
        function swap(other: Piece) {
          edit({
            pieces: p.pieces.map((v) =>
              v === t ? other : v === other ? t : v,
            ),
          });
        }
        return (
          <div
            className="march-row"
            key={t.id}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/x-delve-hunter"))
                e.preventDefault();
            }}
            onDrop={(e) => {
              const pieces = reorderHunters(
                p,
                e.dataTransfer.getData("application/x-delve-hunter"),
                t.id,
              );
              if (pieces) {
                e.preventDefault();
                e.stopPropagation();
                edit({ pieces });
              }
            }}
          >
            <b
              draggable
              title="Drag to change marching order"
              style={{ cursor: "grab" }}
              onDragStart={(e) => {
                e.dataTransfer.setData("application/x-delve-hunter", t.id);
                e.stopPropagation();
              }}
            >
              {i + 1}. {t.name}
            </b>
            <button disabled={!i} onClick={() => swap(party[i - 1])}>
              ↑
            </button>
            <button
              disabled={i === party.length - 1}
              onClick={() => swap(party[i + 1])}
            >
              ↓
            </button>
            <Light t={t} patch={patch} />
            <label>
              Exhaustion{" "}
              <input
                type="number"
                min={0}
                value={t.fatigue}
                onChange={(e) =>
                  patch({ fatigue: Math.max(0, +e.target.value) })
                }
              />
            </label>
            <input
              aria-label="Conditions"
              placeholder="Conditions"
              value={t.condition}
              onChange={(e) => patch({ condition: e.target.value })}
            />
          </div>
        );
      })}
    </section>
  );
}
export function Track({
  p,
  edit,
  testing,
  setup,
}: {
  p: Plan;
  edit: Edit;
  testing?: boolean;
  setup?: boolean;
}) {
  const count = p.history.length;
 const [chosen,choose]=useState(0);
 const at=Math.max(chosen,count+1);
 const carriers=p.pieces.filter(t=>t.kind==="hunter"||t.kind==="light");
 const [carrier,select]=useState("");
 const target=carriers.find(v=>v.id===carrier)??carriers[0];
 const [action,setAction]=useState("Torch");
 const forecast=lightForecast(p,count+84);
 const startHour=Math.max(0,Math.floor(count/6)-1);
 const hours=Math.max(4,Math.ceil(Math.max(0,...forecast.keys(),...(p.lightOrders??[]).map(o=>o.at))/6)-startHour);

  function tick(rest: boolean) {
    edit(step(p, rest));
    if (!testing)
      window.dispatchEvent(new CustomEvent("delve-stretch", { detail: 10 }));
  }
  return (
    <section>
      <div className="delve-row">
        <strong>
          {Math.floor(count / 6)}h {(count % 6) * 10}m
        </strong>
        <button disabled={setup} onClick={() => tick(false)}>
          + Stretch
        </button>
        <button disabled={setup} onClick={() => tick(true)}>
          ✓ Rest · 10m
        </button>
        <button
          disabled={setup || !undoStretch(p)}
          onClick={() => {
            const delta = undoStretch(p);
            if (!delta) return;
            edit(delta);
            if (!testing)
              window.dispatchEvent(
                new CustomEvent("delve-stretch", { detail: -10 }),
              );
          }}
        >
          ↶ Undo stretch
        </button>
      </div>
      <div className="delve-row dv-lamps">
 {target?<><label>Stretch <input aria-label="Light stretch" type="number" min={count+1} max={count+42} value={at} onChange={e=>choose(Math.min(count+42,+e.target.value))}/></label>
 <select aria-label="Light carrier" value={target.id} onChange={e=>select(e.target.value)}>{carriers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
 <select aria-label="Light action" value={action} onChange={e=>setAction(e.target.value)}>{["Torch","Lamp","Hooded","Bullseye","Candle","Pause","Resume","Unlit"].map(v=><option key={v} value={v}>{v==="Unlit"?"Extinguish":v==="Hooded"||v==="Bullseye"?v+" lantern":v}</option>)}</select>
 <button onClick={()=>edit({lightOrders:[...(p.lightOrders??[]).filter(o=>o.at!==at||o.id!==target.id),{at,id:target.id,action}]})}>Schedule at start of #{at}</button></>:<small>Add a hunter or light under Tokens to track fuel.</small>}
 {(p.lightOrders??[]).map(o=><button key={o.id+":"+o.at} title="Cancel scheduled change" onClick={()=>edit({lightOrders:p.lightOrders?.filter(x=>x!==o)})}>#{o.at} · {p.pieces.find(t=>t.id===o.id)?.name} · {o.action} ×</button>)}
 </div>
 <div className="delve-row">{carriers.filter(t=>t.pausedLight||lights[t.light]?.[2]).map(t=><span key={t.id}>{t.name} · {t.pausedLight||t.light} · {t.fuel} left <button onClick={()=>edit({pieces:p.pieces.map(v=>v===t?lampAction(t,t.pausedLight?"Resume":"Pause"):v)})} disabled={t.light==="Torch"}>{t.pausedLight?"Resume":"Pause"}</button></span>)}</div>
      <div className="dv-hours">
        <small>
          10 minutes per square · ✓ rest once each hour · E encounter · W
          wandering
        </small>
        {Array.from({ length: Math.min(16,hours) }, (_, r) => {
          const hour = Math.max(0, Math.floor(count / 6) - 1) + r;
          const rested = p.history
            .slice(hour * 6, hour * 6 + 6)
            .some((l) => l.startsWith("✓"));
          return (
            <div className="dv-hour" key={hour}>
              <b>
                Hour {hour + 1}
                <small>
                  {rested
                    ? "✓ Rested"
                    : count >= (hour + 1) * 6
                      ? "Missed"
                      : "Rest due"}
                </small>
              </b>
              {Array.from({ length: 6 }, (_, j) => {
                const i = hour * 6 + j,
                  n = i + 1,
                  log = p.history[i];
                const due = [
                  p.random && n % p.random === 0 ? "E" : "",
                  p.wander && n % p.wander === 0 ? "W" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const out=forecast.get(n)??[];
 const scheduled=(p.lightOrders??[]).filter(o=>o.at===n);
 return (<button disabled={n<=count} onClick={()=>choose(n)} key={i} aria-pressed={at===n} className={(i===count?"next":log?"done":"")+(out.length?" expires":"") }
                    title={
                      log ||
                      [due, ...out.map((x) => x + " · light expires")].join(" ")
                    }
                  >
                    {log?.startsWith("✓") ? "✓ " : null}
                    {n}
                    <small>
                      {log
                        ? log.includes("triggered")
                          ? "!"
                          : log.includes("clear")
                            ? "Clear"
                            : "·"
                        : due || "·"}
                      {scheduled.map(o=><span key={o.id}>{p.pieces.find(t=>t.id===o.id)?.name} · {o.action}</span>)}
 {out.map((label,index)=><span key={index}>{label} out</span>)}
 </small></button>);
 })}</div>);
 })}
      </div>
      <p aria-live="polite">
        {p.history.at(-1) ||
          "Six stretches per hour. Rest once to prevent exhaustion."}
      </p>
      {count % 6 === 5 &&
        !p.history.slice(-5).some((l) => l.startsWith("✓")) && (
          <b>Rest due next stretch</b>
        )}
      <details>
        <summary>Encounter checks & history</summary>
        {(["random", "wander"] as const).map((k) => {
          const target = k === "random" ? "chance" : "odds";
          return (
            <div key={k} className="delve-row">
              {k === "random" ? "Random" : "Wandering"}
              <select
                value={p[k]}
                onChange={(e) => edit({ [k]: +e.target.value })}
              >
                {[0, 1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
                  <option key={n} value={n}>
                    {n ? "Every " + n : "Off"}
                  </option>
                ))}
              </select>
              <select
                value={p[target]}
                onChange={(e) => edit({ [target]: +e.target.value })}
              >
                {[6, 5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    d6 ≥ {n}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
        <ol>
          {p.history.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}
