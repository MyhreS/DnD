import {attackTag} from "../lib/layout";
import {move} from "../lib/profile";
import {combatText} from "../lib/combat";

const colors:Record<string,string>={acid:"#c3f36c",lightning:"#8edeff",cold:"#edf7ff",fire:"#ff9a56",burning:"#ff9a56",poison:"#95e0a6",mind:"#e0acff",madness:"#f19bbf","eldritch power":"#c1afff",slashing:"#ffaeac",piercing:"#ffda9e",bludgeoning:"#dfc7aa",thunder:"#b6c7ff"};
const tokens=/(\b(?:first |second |third )?failure:|\bfail:|\bsuccess:|\bhit:|[+−-]\d+ Roll|\d+(?:\/\d+)? ft\.(?: Reach| Range)?|(?:STR|DEX|CON|INT|WIS|CHA) SAVE DC \d+|\bDC \d+|\b\d+d\d+(?:[+−-]\d+)?|\b(?:acid|lightning|cold|fire|burning|poison|mind|madness|eldritch power|slashing|piercing|bludgeoning|thunder)\b)/gi;
function highlight(s:string){
  return s.split(tokens).map((part,i)=>{
    if(!(i%2))return part;
    const color=colors[part.toLowerCase()]??(/fail/i.test(part)?"#ff8989":/success/i.test(part)?"#82e3ac":/Roll|ft\./i.test(part)?"#9fd5ee":/DC|Hit:/i.test(part)?"#e7c684":"#ffab91");
    return <strong key={i} style={{color}}>{part}</strong>;
  });
}
export function CombatLine({kind,line}:{kind:string;line:string}){
  const {title,body}=move(line);
  const mode=attackTag(kind,line);
  const recharge=(title+" "+body.slice(0,18)).match(/\brecharge\s+([1-6](?:[–-][1-6])?)(?!\d)/i)?.[1];
  const text=kind.endsWith("ACTIONS")?combatText(body):body;
  return <>
    {mode&&<small className="hit-tag" style={{color:mode==="Ranged"?"#9fd9ff":"#ffa795"}}>{mode==="Ranged"?"◎":"⚔"} {mode}</small>}
    {recharge&&<strong style={{color:"#f4ca78"}}>↻ {recharge} </strong>}
    {title.startsWith("Unique · ")&&<small style={{color:"#efbeff",background:"#4a2758",padding:"2px 5px",borderRadius:4}}>◆ Unique </small>}
    {title&&<b>{title.replace(/^Unique · /,"").replace(/\s*\(recharge\s+[1-6](?:[–-][1-6])?\)/i,"")} </b>}
    {text.replace(/ +(?=(?:(?:First|Second|Third) )?(?:Failure|Fail|Success):)/g,"\n").split("\n").map((s,i)=>
      <span key={i} style={{display:i?"block":"inline"}}>{highlight(s)}</span>)}
  </>;
}
