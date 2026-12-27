import { icons } from "../lib/chapters";

const seals = [
  ["Skull","M7 16C0 13 3 2 12 2s12 11 5 14v5H7z M7 10l3 1-2 2z M17 10l-3 1 2 2z M10 21v-3m4 3v-3"],
  ["Blood","M12 2Q10 7 6 12a7 7 0 1 0 12 0Q14 7 12 2zM8 14q-1 3 3 4"],
  ["Grave","M5 20V9a7 7 0 0 1 14 0v11M2 21h20M12 6v9M9 9h6"],
  ["Deep One","M8 14C-4-2 28-2 16 14M8 9l2 1m6-1-2 1M2 15q3-6 6-1t-4 6m18-5q-3-6-6-1t4 6M11 13q3 4-1 9"],
  ["Starspawn","M12 2l6 9-6 5-6-5zM6 11l-4 8 7-5-2 7 5-5 5 5-2-7 7 5-4-8M12 7v5"],
  ["Eye","M1 12Q12-2 23 12Q12 26 1 12zM12 7q-5 5 0 10 5-5 0-10M12 1v2m0 18v2"],
  ["Spider","M9 10l3-5 3 5v7l-3 3-3-3zM9 10L5 7V3m10 7 4-3V3M9 13H2m13 0h7M9 16l-5 2-1 4m12-6 5 2 1 4"],
  ["Bat","M2 5l7 4 1-4 2 4 2-4 1 4 7-4-2 11q-5-4-8 4-3-8-8-4z"],
  ["Mind","M12 5Q6 0 5 8q-6 4 0 8 1 7 7 3 6 4 7-3 6-4 0-8-1-8-7-3v14M5 8l3 2m11-2-3 2M5 16l3-2m11 2-3-2"],
  ["Candle","M12 2q-6 7 0 7t0-7M8 20V11h8v9m-4-9v5m-8 5h16"],
  ["Blades","M3 3l5 1 12 16M3 3l1 5 16 12m-6-1 5-5M21 3l-5 1-12 16M21 3l-1 5L4 20m6-1-5-5"],
  ["Key","M13 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M14 11 3 22m2-2-3-3m6 0-2-2"],
  ["Moon","M17 3A10 10 0 1 0 21 17Q7 17 17 3Z"],
  ["Scroll","M4 3h14q5 0 3 5h-4M4 3q3 1 2 5v10q0 6-4 2v-3h13q0 6 3 4V6M5 21h13M9 8h5m-5 4h4"],
  ["Compass","M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M16 5l-2 9-6 5 2-9z"],
  ["Anchor","M10 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 7v15M6 10h12M2 14q10 15 20 0"],
  ["Tome","M5 3h14v18H5zM8 3v18m5-14 3 4-3 4-3-4z"],
  ["Open book","M12 6Q6 2 2 4v15q4-2 10 2 6-4 10-2V4q-4-2-10 2v15M5 8l4 1m6 0 4-1"],
  ["Chapel","M12 1v6M9 3h6M2 16l10-9 10 9M5 14v8h14v-8M10 22v-5l2-2 2 2v5"],
  ["Cathedral","M2 21V9l3-7 3 7v2l4-5 4 5V9l3-7 3 7v12zM8 11v10m8-10v10m-4-9v4"],
  ["Tower","M5 22l2-12-3-2V2h4v3h3V2h3v3h3V2h3v6l-3 2 2 12zM12 12v4"],
  ["Crypt","M2 21V10L12 3l10 7v11zM8 21v-7a4 4 0 0 1 8 0v7M12 7v2"],
  ["Lantern","M8 6q4-9 8 0M4 8l8-3 8 3-2 12H6zM12 10l2 5-2 2-2-2z"],
  ["Crown","M4 17 2 6l6 5 4-8 4 8 6-5-2 11zM5 21h14"],
  ["Gate","M3 22V11a9 9 0 0 1 18 0v11M7 6v14m5-17v17m5-14v14M3 12h18"],
  ["Quill","M3 22 18 6M6 18Q5 3 22 2l-2 8-6 2h4q-3 6-12 6z"],
  ["Chalice","M4 3h16q0 11-8 11T4 3M12 14v7M7 21h10M6 7h12"],
  ["Coffin","M8 2h8l4 6-4 14H8L4 8zM12 6v10M9 9h6"],
  ["Map","M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"],
  ["Scales","M12 2v18M7 21h10M2 6h20M6 6l-4 9q4 4 8 0zM18 6l-4 9q4 4 8 0z"],
];
function key(i:number){return icons[i]??seals[i][0].replaceAll(" ","-")}
export function Sigil({value}:{value:string}){
  const [name,d]=seals.find((_,i)=>key(i)===value)??seals[0];
  return <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round" fill="none"><title>{name}</title><path d={d}/></svg>;
}
export function IconPicker({value,kind,disabled,choose}:{value:string;kind:string;disabled:boolean;choose:(v:string)=>void}){
  return <details className="sigils" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}
    onKeyDown={e=>{if(e.key==="Escape")e.currentTarget.open=false}}>
    <summary className="folio-icon" data-type={kind} aria-label="Tab icon" title="Tab icon"><Sigil value={value}/></summary>
    <div>{seals.map(([name],i)=><button key={name} type="button" title={name} aria-label={name} disabled={disabled} aria-pressed={key(i)===value}
      onMouseDown={e=>e.preventDefault()} onClick={e=>{choose(key(i));e.currentTarget.closest("details")!.open=false}}><Sigil value={key(i)}/></button>)}</div>
  </details>;
}
