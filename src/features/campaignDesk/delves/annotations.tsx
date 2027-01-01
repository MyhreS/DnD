import { useRef, useState } from "react";
import { symbols, type Kind } from "./fixtures";
import { snapPoint } from "./handles";

import type { Room } from "./rooms";
import type { callouts } from "./callouts";

export type Mark = {
  id:string; x:number; y:number; radius:number;
  text:string; icon?:Kind; edgeX:number; edgeY:number;
  roomId?:string;
  suppressed?:boolean;
};
export type DisplayMark=Mark & {room?:Room};
export function combine(auto:ReturnType<typeof callouts>,marks:Mark[]):DisplayMark[]{
  const byRoom=new Map(marks.filter(m=>m.roomId).map(m=>[m.roomId,m]));
  return [...auto.map(({room,...pos})=>({
    ...(byRoom.get(room.id)??{...pos,id:"room-"+room.id,roomId:room.id,text:room.number}),room
  })),...marks.filter(m=>!m.roomId)].filter(m=>!m.suppressed);
}
export function widthFactor(text:string) {
  const n=Array.from(text).length;
  return n<=2?1:Math.min(2.05,1+(n-2)*.4);
}
function ink(kind:Kind){
  return kind==="Lever"||kind==="Pressure plate"?"#d1a0ff":kind==="Trap"||kind==="Pit"?"#ff7968":"#73ded7";
}
export function drawMark(ctx:CanvasRenderingContext2D,m:Mark,q:number,size:number){
  const {x,y,radius:r,edgeX,edgeY,text,icon}=m;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-q*Math.PI/2);
  if(icon){
    ctx.scale(r/12,r/12);
    ctx.translate(-12,-12);
    ctx.globalAlpha*=.34;
    ctx.strokeStyle=ink(icon);
    ctx.lineWidth=1.3;
    ctx.setLineDash([3,2]);
    ctx.strokeRect(0,0,24,24);
    ctx.setLineDash([]);
    ctx.lineWidth=1.9;
    ctx.lineJoin="round";
    ctx.stroke(new Path2D(symbols[icon]));
  }else{
    const w=r*widthFactor(text);
    const angle=q*Math.PI/2;
    const u=(edgeX-x)*Math.cos(angle)-(edgeY-y)*Math.sin(angle);
    const v=(edgeX-x)*Math.sin(angle)+(edgeY-y)*Math.cos(angle);
    ctx.strokeStyle="#ead09bd9";
    ctx.lineWidth=Math.min(.075,1.6/size);
    ctx.fillStyle="#efd291";
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(u,v);ctx.stroke();
    ctx.beginPath();ctx.arc(u,v,Math.min(.1,2.5/size),0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.roundRect(-w,-r,w*2,r*2,r);
    ctx.fillStyle="#101820";ctx.fill();ctx.stroke();
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillStyle="#fff3be";
    const font=1.15*r*Math.min(1,Math.sqrt(4/Math.max(4,Array.from(text).length)));
    ctx.font="bold "+font+"px Georgia,serif";
    const fit=Math.min(1,(2*w-.32*r)/(ctx.measureText(text).width||1));
    ctx.font="bold "+font*fit+"px Georgia,serif";
    ctx.fillText(text,0,.04*r);
  }
  ctx.restore();
}

export function IconPicker({value,choose}:{value:Kind;choose:(v:Kind)=>void}){
  return <div className="delve-row">
    {(Object.keys(symbols) as Kind[]).filter(k=>k!=="Chest").map(k=>
      <button key={k} aria-pressed={value===k} onClick={()=>choose(k)}>
        <svg width="20" height="20" viewBox="0 0 24 24" style={{verticalAlign:"middle"}}>
          <path d={symbols[k]} stroke={ink(k)} strokeWidth="1.7" fill="none"/>
        </svg> {k}
      </button>)}
    <small>GM only · Click the map to place an icon.</small>
  </div>;
}
type Props={
  mark:Mark;unit:number;snap:boolean;editing:boolean;
  preview:(m?:Mark)=>void;commit:(m:Mark)=>void;edit:(v:boolean)=>void;
};
export function MarkFrame({mark:m,unit,snap,editing,preview,commit,edit}:Props){
  const start=useRef<{m:Mark;px:number;py:number;scale:number;action:string;id:number} | null>(null);
  const [text,type]=useState(m.text);
  const r=m.radius,w=r*widthFactor(editing?text:m.text);
  const knob=unit*5;
  return <g stroke="#42bcff" strokeWidth={unit*1.8} fill="white"
    onPointerDown={e=>{
      e.stopPropagation();
      if(editing||e.button!==0)return;
      const action=(e.target as Element).getAttribute("data-action")||"move";
      const scale=e.currentTarget.getScreenCTM()?.a||1;
      start.current={m,px:e.clientX,py:e.clientY,scale,action,id:e.pointerId};
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const a=start.current;
      if(!a||a.id!==e.pointerId)return;
      e.stopPropagation();
      const dx=(e.clientX-a.px)/a.scale,dy=(e.clientY-a.py)/a.scale,o=a.m;
      if(Math.hypot(dx,dy)*a.scale<3)return;
      if(a.action==="line")preview({...o,edgeX:o.edgeX+dx,edgeY:o.edgeY+dy});
      else if(a.action.startsWith("size")){
        const [u,v]=a.action.slice(4).split(",").map(Number);
        const radius=Math.min(12,Math.max(.15,o.radius+(dx*u+dy*v)/(2*(u*u+v*v))));
        preview({...o,radius,x:o.x+u*(radius-o.radius),y:o.y+v*(radius-o.radius)});
      }
      else{
        const [x,y]=snap&&!e.metaKey&&!e.ctrlKey?snapPoint(o.x+dx,o.y+dy):[o.x+dx,o.y+dy];
        preview({...o,x,y});
      }
    }}
    onPointerCancel={()=>{start.current=null;preview()}}
    onPointerUp={e=>{
      e.stopPropagation();
      const a=start.current;start.current=null;
      if(a&&a.m!==m)commit(m);
      preview();
    }}>
    <rect x={m.x-w} y={m.y-r} width={2*w} height={2*r} rx={m.icon?0:r}
      style={{cursor:"move"}} fill="transparent"
      onDoubleClick={()=>{if(!m.icon){type(m.text);edit(true)}}}/>
    {m.icon?[[1,1],[-1,-1],[1,-1],[-1,1],[0,-1],[0,1],[-1,0],[1,0]].map(([u,v])=>
      <circle key={u+","+v} cx={m.x+r*u} cy={m.y+r*v} r={Math.min(r*.28,knob)}
        data-action={"size"+u+","+v} style={{cursor:!u?"ns-resize":!v?"ew-resize":u===v?"nwse-resize":"nesw-resize"}}/>):
      <circle cx={m.edgeX} cy={m.edgeY} r={knob} data-action="line" style={{cursor:"crosshair"}}><title>Drag the line endpoint</title></circle>}
    {editing&&!m.icon&&<foreignObject transform={"translate("+(m.x-w)+" "+(m.y-r)+") scale("+r/32+")"} width={64*w/r} height={64}>
      <input autoFocus aria-label="Reference text" maxLength={32} value={text}
        onFocus={e=>e.target.select()} onChange={e=>type(e.target.value)}
        style={{width:"100%",height:"100%",minWidth:0,minHeight:0,boxSizing:"border-box",padding:0,border:0,borderRadius:32,background:"#101820",textAlign:"center",color:"#fff3be",fontSize:32*Math.min(1.15,3.9/Math.max(1,text.length))}}
        onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape"){edit(false);type(m.text)}}}
        onBlur={()=>{if(text.trim()&&text.trim()!==m.text)commit({...m,text:text.trim()});edit(false)}}/>
    </foreignObject>}
  </g>
}
