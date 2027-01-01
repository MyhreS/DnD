import type { Decoration, XY } from "./vector";
export function point(o:Decoration,u:number,v:number):XY{
  const [a,b,c,d,x,y]=o.matrix;
  return [x+a*u*o.width+c*v*o.height,y+b*u*o.width+d*v*o.height];
}
export function Handles({obj,unit}:{obj:Decoration;unit:number}){
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  const top=point(obj,.5,0),mid=point(obj,.5,.5);
  const length=Math.hypot(top[0]-mid[0],top[1]-mid[1])||1;
  const rx=top[0]+(top[0]-mid[0])*unit*28/length;
  const ry=top[1]+(top[1]-mid[1])*unit*28/length;
  const spots=[...corners,[.5,0],[1,.5],[.5,1],[0,.5]];
  return <g stroke="#42bcff" fill="white" strokeWidth={unit*2}>
    <polygon points={corners.map(([u,v])=>point(obj,u,v).join(",")).join(" ")}
      fill="#209fff12" data-grip="move" style={{cursor:"move"}}/>
    <line x1={top[0]} y1={top[1]} x2={rx} y2={ry}/>
    {spots.map(([u,v],index)=>{
      const [x,y]=point(obj,u,v);
      if(index>3 && Math.hypot(x-mid[0],y-mid[1])<unit*9)return null;
      return <circle key={index} cx={x} cy={y} r={unit*4.5} data-grip={u+","+v}
        style={{cursor:["nwse-resize","nesw-resize","nwse-resize","nesw-resize","ns-resize","ew-resize","ns-resize","ew-resize"][index]}}/>;
    })}
    <circle cx={rx} cy={ry} r={unit*6} data-grip="rotate" style={{cursor:"grab"}}><title>Rotate · Hold ⌘ for free rotation</title></circle>
  </g>
}
export function change(o:Decoration,grip:string,start:XY,end:XY,snap=false){
  const [x,y]=point(o,.5,.5);
  let dx=end[0]-start[0],dy=end[1]-start[1],factor=1,angle=0;
  if(grip==="rotate"){
    angle=Math.atan2(end[1]-y,end[0]-x)-Math.atan2(start[1]-y,start[0]-x);
    if(snap){
      const current=Math.atan2(o.matrix[1],o.matrix[0]);
      angle=Math.round((current+angle)*4/Math.PI)*Math.PI/4-current;
    }
    dx=dy=0;
  }else if(grip!=="move"){
    const [u,v]=grip.split(",").map(Number);
    const [ax,ay]=point(o,1-u,1-v);
    const vx=2*(x-ax),vy=2*(y-ay);
    factor=Math.min(20,Math.max(.05,1+(dx*vx+dy*vy)/(vx*vx+vy*vy||1)));
    dx=(x-ax)*(factor-1);
    dy=(y-ay)*(factor-1);
  }
  if(snap && grip==="move"){
    const [u,v]=snapPoint(x+dx,y+dy);
    dx=u-x;dy=v-y;
  }
  return {dx,dy,factor,angle};
}

export function snapPoint(x:number,y:number):XY {
  const a=Math.round(x),b=Math.round(y);
  const c=Math.floor(x)+.5,d=Math.floor(y)+.5;
  return Math.hypot(x-a,y-b)<Math.hypot(x-c,y-d)?[a,b]:[c,d];
}
