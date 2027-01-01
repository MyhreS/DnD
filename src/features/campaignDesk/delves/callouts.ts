import {rooms,type Room} from "./rooms";
import type {Plan} from "./model";

type Label={room:Room,radius:number,x:number,y:number,edgeX:number,edgeY:number};
export function callouts(p:Plan):Label[]{
  const zones=new Map<string,number[][]>();
  for(const [key,id] of Object.entries(p.floor)){
    if(!zones.has(id)) zones.set(id,[]);
    zones.get(id)!.push(key.split(",").map(Number));
  }
  const labels:Label[]=[];
  const floor=(x:number,y:number)=>!!p.floor[Math.floor(x)+","+Math.floor(y)];
  const clear=(x:number,y:number,radius:number)=>{
    for(let i=Math.floor(x-radius);i<=x+radius;i++)
      for(let j=Math.floor(y-radius);j<=y+radius;j++)
        if(floor(i,j))return false;
    return !labels.some(l=>Math.hypot(x-l.x,y-l.y)<radius+l.radius+.21);
  };
  for(const room of rooms(p)){
    const cells=zones.get(room.zone??"")??[[Math.floor(room.x),Math.floor(room.y)]];
    const edges:number[][]=[];
    for(const [x,y] of cells)for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
      if(room.zone && p.floor[(x+dx)+","+(y+dy)]===room.zone)continue;
      edges.push([x+.5+dx*.5,y+.5+dy*.5,dx,dy]);
    }
    let best:Label|undefined,score=Infinity;
    for(let r=1;r<40 && r<score;r+=.5){
      for(const [edgeX,edgeY,dx,dy] of edges){
        for(const t of [0,-.65,.65,-1,1]){
          const x=Math.round((edgeX+r*(dx-t*dy))*2)/2,y=Math.round((edgeY+r*(dy+t*dx))*2)/2;
          let cost=Math.hypot(x-edgeX,y-edgeY)+Math.hypot(edgeX-room.x,edgeY-room.y)*.13;
          if(cost>=score)continue;
          const radius=clear(x,y,.94) ? .88:.46;
          if(radius<.5){
            cost+=5;
            if(cost>=score||!clear(x,y,.48))continue;
          }
          for(let u=.25;u<r;u+=.5){
            const a=edgeX+(x-edgeX)*u/r,b=edgeY+(y-edgeY)*u/r;
            if(floor(a,b))cost+=.4;
            if(labels.some(l=>Math.hypot(l.x-a,l.y-b)<1))cost+=4;
          }
          if(cost<score){score=cost;best={room,radius,x,y,edgeX,edgeY};}
        }
      }
    }
    if(best)labels.push(best);
  }
  return labels;
}
