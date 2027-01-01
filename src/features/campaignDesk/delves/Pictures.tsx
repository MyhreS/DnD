import { useEffect, useContext, useMemo, useRef, useState } from "react";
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

function Poster({plan,thumbnail}:{plan:Plan;thumbnail?:boolean}){
 const still=useMemo<Plan>(()=>({...plan,pieces:[],atmosphere:"Off",dark:false}),[plan]);
 const cam=useMemo(()=>frameCells(Object.keys(plan.floor),5),[plan]);
 return <Bearing.Provider value={0}><Chart poster={!thumbnail} p={still} cam={cam}/></Bearing.Provider>;
}

function Thumbnail({picture}:{picture:Picture}){
 const ref=useRef<HTMLDivElement>(null);
 const [visible,show]=useState(false);
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{rootMargin:"120px"});
  observer.observe(ref.current!);
  return ()=>observer.disconnect();
 },[]);
 return <div className="dv-thumb" ref={ref}>
  {visible&&("plan" in picture?<Poster thumbnail plan={picture.plan}/>:<Uploaded file={picture.file}/>)}
 </div>;
}

function Picker({options,add,close}:{options:Picture[];add:(id:string)=>void;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [choice,choose]=useState("");
 const [query,search]=useState("");
 useEffect(()=>{
  const dialog=ref.current!;
  dialog.showModal();
  return ()=>dialog.close();
 },[]);
 const results=options.filter(m=>m.name.toLowerCase().includes(query.trim().toLowerCase()));
 const selected=results.find(m=>m.id===choice);
 return <dialog ref={ref} className="dv-picker" aria-label="Add map" onCancel={close}>
  <header><strong>Add map</strong><input type="search" placeholder="Search maps" aria-label="Search maps" value={query} onChange={e=>search(e.target.value)}/></header>
  <div className="dv-map-grid">
   {results.map(m=><article key={m.id}>
    <Thumbnail picture={m}/>
    <button type="button" aria-pressed={m===selected} onClick={()=>choose(m.id)}>
     <span>{m===selected?"✓ ":""}{m.name}</span><small>{"plan" in m?"VTT":"Image"}</small>
    </button>
   </article>)}
   {!results.length&&<p>{options.length?"No matching maps.":"No more maps available. Add images or VTT maps to your library first."}</p>}
  </div>
  <footer><button onClick={close}>Cancel</button><button disabled={!selected} onClick={()=>{if(selected)add(selected.id)}}>Add</button></footer>
 </dialog>;
}

type XY={x:number;y:number};
function bindMapZoom(el:HTMLDivElement, report:(scale:number)=>void){
 const surface=el.firstElementChild as HTMLElement;
 const points=new Map<number,XY>();
 let scale=1;
 function local(e:MouseEvent){
  const r=el.getBoundingClientRect();
  return {x:e.clientX-r.left,y:e.clientY-r.top};
 }
 function apply(value:number,from:XY,to=from){
  const next=Math.max(1,Math.min(12,value));
  const ratio=next/scale;
  const left=(el.scrollLeft+from.x)*ratio-to.x;
  const top=(el.scrollTop+from.y)*ratio-to.y;
  if(next!==scale){
   scale=next;
   surface.style.width=scale*100+"%";
   report(scale);
  }
  el.scrollLeft=left;
  el.scrollTop=top;
 }
 function resize(next:number){
  apply(next,{x:el.clientWidth/2,y:el.clientHeight/2});
  if(next===1){el.scrollTop=0;el.scrollLeft=0}
 }
 function measure(){
  const [a,b=a]=points.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 }
 function down(e:PointerEvent){
  if(e.button!==0||points.size>=2||(e.target as Element).closest("button"))return;
  el.setPointerCapture(e.pointerId);
  points.set(e.pointerId,local(e));
 }
 function move(e:PointerEvent){
  if(!points.has(e.pointerId))return;
  const before=measure();
  points.set(e.pointerId,local(e));
  const after=measure();
  apply(scale*after.d/before.d,before,after);
 }
 function end(e:PointerEvent){points.delete(e.pointerId)}
 function wheel(e:WheelEvent){
  if(!e.ctrlKey)return;
  e.preventDefault();
  apply(scale*Math.exp(-e.deltaY*.01),local(e));
 }
 // Safari trackpads send gesture events instead of Ctrl-wheel.
 let initial=1;
 function gesture(e:Event){
  e.preventDefault();
  if(points.size>=2)return;
  if(e.type==="gesturestart")initial=scale;
  else if(e.type==="gesturechange"){
   const g=e as MouseEvent & {scale:number};
   apply(initial*g.scale,local(g));
  }
 }
 const controller=new AbortController();
 const opts={signal:controller.signal,passive:false};
 el.addEventListener("pointerdown",down,opts);
 el.addEventListener("pointermove",move,opts);
 for(const name of ["pointerup","pointercancel","lostpointercapture"] as const)el.addEventListener(name,end,opts);
 el.addEventListener("wheel",wheel,opts);
 for(const name of ["gesturestart","gesturechange","gestureend"])el.addEventListener(name,gesture,opts);
 return {resize,dispose:()=>controller.abort()};
}

function Reader({picture}:{picture:Picture}){
 const [zoom,set]=useState(1);
 const viewport=useRef<HTMLDivElement>(null);
 const binding=useRef<ReturnType<typeof bindMapZoom>|null>(null);
 useEffect(()=>{
  const zoomer=bindMapZoom(viewport.current!,set);
  binding.current=zoomer;
  return ()=>zoomer.dispose();
 },[]);
 function resize(next:number){binding.current?.resize(next)}
 return <>
  <div className="delve-row">
   <strong>{picture.name}</strong>
   <button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>resize(Math.max(1,zoom/1.5))}>−</button>
   {Math.round(zoom*100)}%
   <button aria-label="Zoom in" disabled={zoom>=12} onClick={()=>resize(Math.min(12,zoom*1.5))}>+</button>
   <button onClick={()=>resize(1)}>Reset zoom</button>
   <small>Pinch to zoom · Drag to pan</small>
  </div>
  <div className="dv-picture" ref={viewport} tabIndex={0} aria-label={picture.name}>
   <div style={{pointerEvents:"plan" in picture?"none":"auto"}}>
    {"plan" in picture?<Poster plan={picture.plan}/>:<Uploaded file={picture.file}/>}
   </div>
  </div>
 </>;
}

export function Pictures({plans,p,edit}:Library & {p?:Plan;edit?:Edit}){
 const {media}=useShelf();
 const [picking,pick]=useState(false);
 const [active,select]=useState("");
 const maps=useMemo<Picture[]>(()=>shelves(plans).maps.map(({id,plan})=>({id:"vtt:"+id,name:plan.name,plan})),[plans]);
 const options:Picture[]=p?[...maps,...(media.files??[]).filter(f=>isMap(f)&&f.kind==="image").map(file=>({id:"file:"+file.id,name:file.title,file}))]:maps;
 const ids=p?.pictures??[];
 const list=p?ids.flatMap(id=>options.filter(m=>m.id===id)):maps;
 const current=list.find(m=>m.id===active)??list[0];
 return <section className="delve-ui dv-pictures">
  <div className="delve-row">
   {edit && <button className="dv-add-map" onClick={()=>pick(true)}>+ Add map</button>}
   {edit && picking && <Picker options={options.filter(m=>!ids.includes(m.id))} close={()=>pick(false)} add={id=>{
    edit({pictures:[...ids,id]});select(id);pick(false);
   }}/>}
   {list.map(m=><button key={m.id} aria-pressed={m===current} onClick={()=>select(m.id)}>{m.name}</button>)}
   {current && edit && <button title="Remove only from this delve" onClick={()=>{edit({pictures:ids.filter(id=>id!==current.id)});select((list[list.indexOf(current)+1]??list[list.indexOf(current)-1])?.id??"")}}>Remove map</button>}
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
