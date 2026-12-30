import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { SessionScreenController } from "../lib/session";
import { useShelf } from "../../reference/model";

const empty = { minutes: 0, awake: 0, battle: "", counted: 0 };
function read(key: string) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (value && [value.minutes,value.awake,value.counted].every(n => Number.isSafeInteger(n) && n >= 0)) return value as typeof empty;
  } catch { /* In-memory clock */ }
  return empty;
}
export function GameClock({ session, battle, round, visible }: {
  session: SessionScreenController; battle: string; round: number; visible: boolean;
}) {
  const { scope } = useShelf();
  const key = ["cs.clock",scope.uid,scope.worldId].join(".");
  const [clock, set] = useState(() => read(key));
  useEffect(() => {
    const tick=(e:Event)=>{const delta=(e as CustomEvent).detail===-10?-10:10;set(c=>({...c,minutes:Math.max(0,c.minutes+delta),awake:Math.max(0,c.awake+delta)}))};
    window.addEventListener("delve-stretch",tick);
    return ()=>window.removeEventListener("delve-stretch",tick);
  },[]);
  const [shown, show] = useState(false);
  const { host, scene } = useSyncExternalStore(session.subscribe, session.snapshot);
  useEffect(() => {
    if (!battle || round < 1) return;
    // Round ten starts after nine six-second rounds. Carry each minute only once.
    const counted = Math.floor(round / 10);
    set(old => {
      const previous = old.battle === battle ? old.counted : 0;
      const add = Math.max(0, counted - previous);
      return old.battle === battle && !add ? old : { ...old, battle, counted: previous + add,
        minutes: old.minutes + add, awake: old.awake + add };
    });
  }, [battle, round]);
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(clock)); } catch { /* memory only */ }
  }, [clock, key]);
  const time = Math.floor(clock.minutes / 60) + "h " + String(clock.minutes % 60).padStart(2, "0") + "m";
  const sleepless = Math.floor(clock.awake / 60);
  useLayoutEffect(() => {
    if (!host || !shown || scene !== "delve") return;
    host.style.setProperty("--delve-clock-space","7vmin");
    return () => { host.style.removeProperty("--delve-clock-space"); };
  }, [host, shown, scene]);
  const hall = scene === "ready";
  return <>
    {visible && <section className="gm-clock">
      <strong>Time since long rest · {time}</strong>
      <div>{[-60,-10,-1,1,10,60].map(n => <button key={n} type="button" disabled={clock.minutes + n < 0}
        onClick={() => set({ ...clock, minutes: clock.minutes + n, awake: Math.max(0,clock.awake + n) })}>
        {n > 0 ? "+" : "−"}{Math.abs(n) === 60 ? "1h" : Math.abs(n) + "m"}</button>)}</div>
      <span>Sleepless · {sleepless}{sleepless >= 24 && " · 1d4 Madness at 24 and every 6 after"}</span>
      <div>
        <button type="button" onClick={() => set({ ...clock, minutes: clock.minutes + 60, awake: Math.max(0,clock.awake - Math.min(6,sleepless)*60) })}>Short rest +1h</button>
        <button type="button" className={clock.minutes >= 960 ? "rest-ready" : ""} onClick={() => {
          if (window.confirm("Complete a long rest and reset time and Sleepless?")) set({ ...clock, minutes: 0, awake: 0 });
        }}>Long rest</button>
        <button type="button" aria-pressed={shown} onClick={() => show(!shown)}>{shown ? "Hide clock" : "Show clock"}</button>
      </div>
    </section>}
    {host && shown && createPortal(<div style={{position:"fixed", zIndex:2147483646, pointerEvents:"none",
      top:hall?"50%":scene==="delve"?"0.5vmin":"3%",right:hall?"50%":"3%",transform:hall?"translate(50%,-50%)":undefined,
      color:"#ffe1a4",background:"#090b10ed",border:"1px solid #ae864f",borderRadius:8,whiteSpace:"nowrap",
      padding:".2em .55em",font:hall?"bold 10vmin Georgia":scene==="delve"?"bold 3vmin Georgia":"bold 4vmin Georgia"}}>{time}</div>,host)}
  </>;
}
