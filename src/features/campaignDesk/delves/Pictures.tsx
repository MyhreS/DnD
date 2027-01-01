import { useContext, useMemo, useRef, useState } from "react";
import { useMediaPreview } from "../media/hooks/useMediaPreview";
import { useShelf, isMap } from "../reference/model";
import type { CampaignMedia } from "../types";
import { Sources } from "../board/Find";
import { Chart } from "./Chart";
import { Bearing } from "./orientation";
import { frameCells } from "./framing";
import { shelves } from "./records";
import { copyName } from "./tokens";
import type { Plan, Piece } from "./model";
import { Track, March, type Edit } from "./Track";

type Library = {plans: Record<string,Plan>};
type Picture = {id:string; name:string} & ({plan:Plan}|{file:CampaignMedia});

function Uploaded({file}:{file:CampaignMedia}){
 const {scope}=useShelf();
 const {url,error,retry,unsupported}=useMediaPreview(scope,file);
 if(error) return <button onClick={retry}>Retry map image</button>;
 return url?<img style={{display:"block",width:"100%",maxWidth:"none"}} src={url} alt={file.title} draggable={false} onError={unsupported}/>:<p>Opening map…</p>;
}

function Poster({plan}:{plan:Plan}){
 const still=useMemo<Plan>(()=>({...plan,pieces:[],atmosphere:"Off",dark:false}),[plan]);
 const cam=useMemo(()=>frameCells(Object.keys(plan.floor),5),[plan]);
 return <Bearing.Provider value={0}><Chart poster p={still} cam={cam}/></Bearing.Provider>;
}

function Reader({picture}:{picture:Picture}){
 const [zoom,set]=useState(1);
 const viewport=useRef<HTMLDivElement>(null);
 const drag=useRef<{x:number;y:number}|null>(null);
 function resize(next:number){
  const el=viewport.current;
  if(!el)return;
  const x=(el.scrollLeft+el.clientWidth/2)/el.scrollWidth;
  const y=(el.scrollTop+el.clientHeight/2)/el.scrollHeight;
  set(next);
  requestAnimationFrame(()=>{
   el.scrollLeft=next===1?0:x*el.scrollWidth-el.clientWidth/2;
   el.scrollTop=next===1?0:y*el.scrollHeight-el.clientHeight/2;
  });
 }
 return <>
  <div className="delve-row">
   <strong>{picture.name}</strong>
   <button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>resize(Math.max(1,zoom/1.5))}>−</button>
   {Math.round(zoom*100)}%
   <button aria-label="Zoom in" disabled={zoom>=12} onClick={()=>resize(Math.min(12,zoom*1.5))}>+</button>
   <button onClick={()=>resize(1)}>Reset zoom</button>
   <small>Drag to pan</small>
  </div>
  <div className="dv-picture" ref={viewport} tabIndex={0} aria-label={picture.name}
   onPointerDown={e=>{
    if(e.button!==0 || e.pointerType==="touch" || (e.target as Element).closest("button"))return;
    const el=e.currentTarget;
    drag.current={x:e.clientX+el.scrollLeft,y:e.clientY+el.scrollTop};
    el.setPointerCapture(e.pointerId);
   }}
   onLostPointerCapture={()=>{drag.current=null}}
   onPointerMove={e=>{
    if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;
    e.currentTarget.scrollLeft=drag.current.x-e.clientX;
    e.currentTarget.scrollTop=drag.current.y-e.clientY;
   }}>
   <div style={{width:zoom*100+"%",pointerEvents:"plan" in picture?"none":"auto"}}>
    {"plan" in picture?<Poster plan={picture.plan}/>:<Uploaded file={picture.file}/>}
   </div>
  </div>
 </>;
}

export function Pictures({plans,p,edit}:Library & {p?:Plan;edit?:Edit}){
 const {media}=useShelf();
 const [active,select]=useState("");
 const maps=useMemo<Picture[]>(()=>shelves(plans).maps.map(({id,plan})=>({id:"vtt:"+id,name:plan.name,plan})),[plans]);
 const options:Picture[]=p?[...maps,...(media.files??[]).filter(f=>isMap(f)&&f.kind==="image").map(file=>({id:"file:"+file.id,name:file.title,file}))]:maps;
 const ids=p?.pictures??[];
 const list=p?options.filter(m=>ids.includes(m.id)):maps;
 const current=list.find(m=>m.id===active)??list[0];
 return <section className="delve-ui dv-pictures">
  <div className="delve-row">
   {edit && <select aria-label="Attach map" value="" onChange={e=>{
    const id=e.target.value;
    if(id){edit({pictures:[...ids,id]});select(id)}
   }}><option value="">+ Attach map…</option>
    {options.filter(m=>!ids.includes(m.id)).map(m=><option key={m.id} value={m.id}>{m.name} · {"plan" in m?"VTT":"Image"}</option>)}
   </select>}
   {list.map(m=><button key={m.id} aria-pressed={m===current} onClick={()=>select(m.id)}>{m.name}</button>)}
   {current && edit && <button onClick={()=>edit({pictures:ids.filter(id=>id!==current.id)})}>Detach map</button>}
   {!list.length && <small>{p?"Choose a map from Maps to read here.":"Create or import maps in Delves → VTT map library."}</small>}
  </div>
  {current && <Reader key={current.id} picture={current}/>}
 </section>;
}

export function Simple({p,edit,plans,home,status,retry}:Library & {p:Plan;edit:Edit;home:()=>void;status:string;retry?:()=>void}){
 const source=useContext(Sources)!;
 function add(name:string,hunterId?:string,kind:Piece["kind"]="hunter"){
  if(!name.trim())return;
  const piece:Piece={id:crypto.randomUUID(),kind,name:copyName(name.trim(),p.pieces),hunterId,x:0,y:0,angle:0,range:0,condition:"",fatigue:0,light:"Unlit",fuel:0};
  edit({pieces:[...p.pieces,piece]});
 }
 return <section className="delve-ui delve-run dv-simple">
  <div className="dv-modes">
   <button onClick={home}>‹ Delves</button><strong>{p.name}</strong>
   <label><input type="checkbox" checked={!p.localClock} onChange={()=>edit({localClock:!p.localClock})}/> Advance campaign clock</label>
   <label><input type="checkbox" checked={p.order} onChange={()=>edit({order:!p.order})}/> Marching order</label>
   <small role="status">{status}</small>{retry&&<button onClick={retry}>Retry save</button>}
  </div>
  <div className="delve-row">
   <select aria-label="Add hunter" value="" onChange={e=>{
    const h=source.party?.find(({hunter})=>hunter.id===e.target.value)?.hunter;
    if(h)add(h.name,h.id);
   }}><option value="">+ Party hunter…</option>
   {source.party?.filter(({hunter})=>!p.pieces.some(t=>t.hunterId===hunter.id)).map(({hunter})=><option key={hunter.id} value={hunter.id}>{hunter.name}</option>)}</select>
   <button onClick={()=>add(prompt("Hunter name")??"")}>+ Named hunter</button>
   <button onClick={()=>add(prompt("Light name")??"",undefined,"light")}>+ Light</button>
   {p.pieces.map(t=><button key={t.id} title="Remove from this delve" onClick={()=>{
    if(confirm("Remove "+t.name+" from this delve?"))edit({pieces:p.pieces.filter(x=>x!==t),lightOrders:p.lightOrders?.filter(x=>x.id!==t.id),stretchUndo:undefined});
   }}>{t.name} ×</button>)}
  </div>
  <Track p={p} edit={edit} testing={p.localClock}/>
  {p.order && <March/>}
  <Pictures plans={plans} p={p} edit={edit}/>
 </section>;
}
