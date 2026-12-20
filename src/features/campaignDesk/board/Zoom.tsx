import { useRef, useState } from "react";
import type { CampaignMedia } from "../types";
import { useShelf } from "../reference/model";
import { useMediaPreview } from "../media/hooks/useMediaPreview";

const reset = { scale:1, x:0, y:0 };
export function Zoom({ file, focus }: { file: CampaignMedia; focus: () => void }) {
  const { scope } = useShelf();
  const { url, error, retry, unsupported } = useMediaPreview(scope, file);
  const [view, set] = useState(reset);
  const start = useRef<{x:number;y:number;dx:number;dy:number;drag:boolean} | null>(null);
  function zoom(factor:number, x=0, y=0) {
    set(v => {
      const scale = Math.min(32, Math.max(1, v.scale * factor));
      const k = scale / v.scale;
      return scale === 1 ? reset : {scale, x:x+(v.x-x)*k, y:y+(v.y-y)*k};
    });
  }
  return <div className="lens" onClick={e => e.stopPropagation()}>
    <div className="canvas" style={{cursor:view.scale > 1 ? "grab" : "zoom-in"}}
      onWheel={e => {
        const r=e.currentTarget.getBoundingClientRect();
        zoom(Math.exp(-e.deltaY*.002), e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
      }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button!==0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current={x:e.clientX,y:e.clientY,dx:view.x,dy:view.y,drag:false};
      }}
      onPointerMove={e => {
        const s=start.current;
        if (!s || !e.isPrimary) return;
        const x=e.clientX-s.x,y=e.clientY-s.y;
        if (Math.hypot(x,y)>4) s.drag=true;
        if (s.drag && view.scale>1) set({...view,x:s.dx+x,y:s.dy+y});
      }}
      onPointerCancel={()=>{start.current=null;}}
      onPointerUp={e=>{
        if (!e.isPrimary) return;
        if (start.current && !start.current.drag) focus();
        start.current=null;
      }}>
      {url && !error ? <img alt={file.title} draggable={false} onError={unsupported} src={url}
        style={{transform:"translate("+view.x+"px,"+view.y+"px) scale("+view.scale+")"}}/> : !error && "Opening…"}
    </div>
    <div className="tools">
      {error ? <button onClick={retry}>Retry image</button> : <>
        <button aria-label="Zoom out" onClick={()=>zoom(1/1.5)}>−</button>
        <button onClick={()=>set(reset)}>Fit · {Math.round(view.scale*100)}%</button>
        <button aria-label="Zoom in" onClick={()=>zoom(1.5)}>+</button>
      </>}
    </div>
  </div>;
}
