import { DungeonTile, ViewMenu } from "../delves/BoardViews";
import {March} from "../delves/Track";
import {Scores} from "../bestiary/components/Scores";
import {CombatLine} from "../bestiary/components/CombatLine";
import {heading,legendRule} from "../bestiary/lib/layout";
import { Find } from "./Find";
import { usePrivateWindow } from "./usePrivateWindow";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useShelf } from "../reference/model";
import type { profile } from "../bestiary/lib/profile";
import { layout } from "./layout";
import { Zoom } from "./Zoom";
import { JournalReader } from "../journal/components/JournalReader";
import { RealmSelect } from "@/components/RealmSelect";
import { BoardContext, type Manager } from "./context";

type Sheet = ReturnType<typeof profile>;
export type Tile = { journal?:boolean; id:string; title:string; text?:string; sheet?:Sheet; pictures?:string[] };

const screenIcon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4.5h18v12H3zM9 20h6M12 16.5V20M7 8.5h5m-5 3h8" /></svg>;

export function BoardButton({tile,label}: {tile:Tile;label?:string}) {
  const board=useContext(BoardContext);
  if (!board) return null;
  return <button type="button" className="dm-add"
    title="Open on your private GM screen" onClick={()=>board.open(tile)}>
    {screenIcon}{label || "Add to GM screen"}
  </button>;
}

// A private view of this desk, shown in its own DM screen tab. No broadcast, stored data or player channel.
// onOpen hears every add (with its tile) so the desk can confirm it or bring the board into view.
export function BoardProvider({ children, onOpen, storeKey }:{ children:ReactNode; onOpen:(tile?:Tile)=>void; storeKey:string }) {
  const { external, popOut, blocked, tiles, keep } = usePrivateWindow(storeKey);
  const [large,select]=useState<string[]>([]);
  const [solo,soloId]=useState("");
  function open(tile?:Tile) {
    if (tile) {
      keep(tiles.some(t=>t.id===tile.id) ? tiles.map(t=>t.id===tile.id?tile:t) : [...tiles,tile]);
      soloId("");
      select(tiles.some(t=>t.id===tile.id)?[tile.id]:[]);
    }
    onOpen(tile);
  }
  function remove(id:string) {
    keep(tiles.filter(t=>t.id!==id));select(large.filter(i=>i!==id));
    if (solo===id) soloId("");
  }
  return <BoardContext.Provider value={{open,count:tiles.length,popOut,blocked,popped:!!external}}>
    {children}
    {external && createPortal(<Board {...{tiles,large,select,solo,soloId,remove,open}}/>,external,"private-window")}
  </BoardContext.Provider>;
}

function Board({tiles,large,select,solo,soloId,remove,open}:{
  tiles:Tile[]; large:string[]; select:(ids:string[])=>void; solo:string;
  soloId:(id:string)=>void; remove:(id:string)=>void; open:Manager["open"];
}) {
  const area=useRef<HTMLDivElement>(null);
  const [dims,resize]=useState([1100,740]);
  useEffect(()=>{
    const el=area.current;
    if (!el) return;
    const owner=el.ownerDocument.defaultView;
    function restore(e:KeyboardEvent) { if(e.key==="Escape"){select([]);soloId("");} }
    owner?.addEventListener("keydown",restore);
    const observer=new ResizeObserver(([entry])=>resize([entry.contentRect.width,entry.contentRect.height]));
    observer.observe(el);
    return ()=>{ observer.disconnect(); owner?.removeEventListener("keydown",restore); };
  },[select,soloId]);
  const [w,h]=dims;
  const ids=tiles.map(t=>t.id);
  const boxes=layout(solo?[solo]:ids,large,w,h);
  function reset(){select([]);soloId("");}
  function compare(id:string) {
    soloId("");
    select(large.includes(id)?large.filter(i=>i!==id):[...large,id]);
  }
  return <main>
    <header><strong>GM screen</strong><Find open={open} /><small>Private · {tiles.length}</small>
      <ViewMenu/>
      <button onClick={()=>open({id:"march",title:"Marching order"})}>Marching order</button>
      <button onClick={reset}>Tile all</button>
      {!!tiles.length && <RealmSelect aria-label="Find tile" value="" onChange={e=>{soloId("");select([e.target.value]);}}>
        <option value="" disabled>Find tile…</option>
        {tiles.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}
      </RealmSelect>}
      <span>Click to enlarge · Shift-click to compare · Scroll to zoom · Drag to pan</span>
    </header>
    <div className="workspace" ref={area}>
      {!tiles.length && <div className="empty"><h1>Private GM screen</h1>
        <p>Choose Add to GM screen in your campaign to place a map, statblock, note or item here.</p>
        <p>Move this window to your own display. Players see only what you send from the campaign.</p></div>}
      {tiles.map(tile=>{
        const {id,title,sheet}=tile;
        const active=large.includes(id);
        const box=boxes.get(id);
        const focus=()=>{if(!solo)select([id]);};
        return <article key={id} style={box} hidden={!box} aria-label={title} data-active={active}
          onClick={e=>{
            if ((e.target as Element).closest("button,select,summary") || e.currentTarget.ownerDocument.getSelection()?.toString()) return;
            if (e.shiftKey) compare(id); else focus();
          }}>
          <div className="tile-card">
            <div className="bar">
              <button className="title" title={title} onClick={e=>e.shiftKey?compare(id):focus()}>{title}</button>
              <button aria-label={"Compare "+title} title="Keep this tile large alongside others" aria-pressed={active}
                onClick={()=>compare(id)}>{active?"✓":"+"}<span> Compare</span></button>
              <button aria-label={solo?"Restore tiles":"Maximize "+title} title="Maximize or restore"
                onClick={()=>soloId(solo?"":id)}>{solo?"↙":"⛶"}</button>
              <button aria-label={"Remove "+title} onClick={()=>remove(id)}>×</button>
            </div>
            <div className={sheet||tile.text||tile.id==="march"?"reading":"visual"}>
              {tile.id.startsWith("delve-") && <DungeonTile id={tile.id}/>}
              {tile.id==="march" && <March/>}<Pictures key={tile.pictures?.join(",")} tile={tile} open={open} focus={focus}/>
              {sheet && <Stats tile={tile} sheet={sheet} open={open}/>}
              {tile.text && (tile.journal ? <JournalReader notes={tile.text}/> : <div className="copy">{tile.text}</div>)}
            </div>
          </div>
        </article>;
      })}
    </div>
  </main>;
}

function Pictures({tile,focus,open}:{tile:Tile;focus:()=>void;open:Manager["open"]}){
  const {files}=useShelf();
  const [n,choose]=useState(0);
  const pics=(tile.pictures||[]).flatMap(id=>files.get(id)??[]);
  const file=pics[n]||pics[0];
  if(!file)return tile.pictures?.length?<p>Picture unavailable</p>:null;
  return <div className="pictures">
    <Zoom key={file.id} file={file} focus={focus}/>
    {(pics.length>1 || tile.sheet) && <div className="caption">
      {pics.length>1 && <RealmSelect aria-label="Choose portrait" value={n} onChange={e=>choose(Number(e.target.value))}>
        {pics.map((p,i)=><option key={p.id} value={i}>{i+1} · {p.title}</option>)}
      </RealmSelect>}
      {tile.sheet && <button onClick={()=>open({id:"image:"+file.id,title:file.title,pictures:[file.id]})}>Separate picture</button>}
    </div>}
  </div>;
}

function Stats({tile,sheet,open}:{tile:Tile;sheet:Sheet;open:Manager["open"]}){
  const tactics=sheet.references.find(([key])=>key==="TACTICS");
  return <div className="copy">
    <small>{sheet.group}</small>
    <div className="vitals"><b>HP {sheet.hp}</b><b>AC {sheet.ac}</b><b>Initiative {sheet.initiative}</b><b>Speed {sheet.speed||"—"}</b></div>
    <p>{sheet.metrics.map(([k,v])=>k+" "+v).join("   ·   ")}</p>
    <Scores sheet={sheet}/>
    {tactics && <button onClick={()=>open({id:"tactics:"+tile.id,title:tile.title+" · Tactics",text:tactics[1].join("\n\n")})}>Separate tactics</button>}
    {sheet.stats.map(([key,line],i)=><p key={i}><b>{key} </b>{line}</p>)}
    {[...(sheet.sections??sheet.rows),...sheet.references].map(([key,lines])=><section key={key}><h2>{heading(key,sheet)}</h2>{key==="LEGENDARY ACTIONS"&&<p>{legendRule}</p>}
      {lines.map((line,i)=><p key={i}>{sheet.sections?.some(([k])=>k===key)?<CombatLine kind={key} line={line}/>:line}</p>)}</section>)}
  </div>;
}
