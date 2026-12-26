type Pairs = [string,string][];
type Sections = [string,string[]][];
const signed=(n:number)=>n<0?String(n):"+"+n;

export function arrange(metrics:Pairs,stats:Pairs,attributes:Pairs,rows:Sections) {
  const value=(name:string)=>[...metrics,...stats].find(([k])=>k.toLowerCase()===name.toLowerCase())?.[1]||"";
  const saves=new Map([...value("Saving throws").matchAll(/(STR|DEX|CON|INT|WIS|CHA)\s*\(?([+−-]?[\dO]+)/gi)]
    .map(m=>[m[1].toUpperCase(),signed(Number(m[2].replace(/O/g,"0").replace("−","-")))]));
  const abilities=attributes.map(([key,raw])=>{
    const score=raw.match(/^\d+/)?.[0]||"—";
    const mod=raw.match(/[+−-]\d+/)?.[0]??(score==="—"?"—":signed(Math.floor((Number(score)-10)/2)));
    return {key,score,mod,save:saves.get(key)??mod};
  });
  const perception=value("Skills").match(/\bPerception\s*([+-]\d+)/i)?.[1]??abilities.find(a=>a.key==="WIS")?.mod;
  const passive=value("Passive")||(perception && Number.isFinite(Number(perception))?String(10+Number(perception)):"");
  const vision=value("Senses").replace(/pass\s*ive\s+perception/ig,"Passive Perception");
  const senses=[vision,!/passive/i.test(vision)&&passive?"Passive Perception "+passive:""].filter(Boolean).join(", ");
  const info:Pairs=[["Senses",senses],["Skills",value("Skills")],["Gear",value("Gear")]];
  const defences=stats.filter(([k])=>!/^skills$|^senses$|^gear$/i.test(k)&&!(k==="Saving throws"&&abilities.length===6&&saves.size));
  const legend=rows.find(([k])=>k==="LEGENDARY ACTIONS")?.[1]??[];
  const uses=legend.join(" ").match(/\b(\d+|one|two|three|four|five) legendary actions/i)?.[1]?.toLowerCase();
  const legendary=Number(uses)||["","one","two","three","four","five"].indexOf(uses||"three");
  const sections:Sections=[];
  for(const [key,lines] of rows){
    if(key==="SAVE DC")continue;
    if(key==="TRAITS")sections.push(["UNIQUE TRAITS",lines.filter(l=>l.startsWith("Unique · "))]);
    const prepared=key==="LEGENDARY ACTIONS"?lines.map(l=>l
      .replace(/^.{1,50} can take \d+ legendary actions,.*?at the start of (?:its|his|her|their) turn\.\s*/i,"")
      .replace(/^Legendary Actions\. .*?at the end of another creature.s turn\.\s*/i,"")).filter(Boolean):lines;
    const keep=prepared.filter(l=>{
      if(key==="TRAITS")return !l.startsWith("Unique · ");
      if(key==="BONUS ACTIONS")return !/^(?:Utilize|Draw (?:a )?weapon)\./i.test(l);
      if(key==="REACTIONS")return !/^(?:Opportunity Attack|Attack of Opportunity)\./i.test(l);
      return true;
    });
    sections.push([key,keep]);
  }
  return {speed:value("Speed"),abilities,legendary,sections:sections.filter(([,ls])=>ls.length),
    metrics:metrics.filter(([k])=>!/^Speed$|^Passive$|^Save/i.test(k)),
    info:info.filter(([,v])=>v),defences};
}

export const legendRule="After another creature’s turn, take one option. Spend 1 use unless stated otherwise. Regain all uses at the start of this creature’s turn.";
export function heading(key:string,sheet:{count:number;legendary:number;reactions:number}) {
  const counts:Record<string,number>={ACTIONS:sheet.count,"BONUS ACTIONS":2,REACTIONS:sheet.reactions,"LEGENDARY ACTIONS":sheet.legendary};
  return key==="STORY"?"Lore":key==="DM USE"?"GM notes":key.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())+(counts[key]?" · "+counts[key]:"");
}
export function attackTag(key:string,line:string){
  if(!/ACTIONS$/.test(key))return "";
  const melee=/\bmelee\b|reach \d/i.test(line), ranged=/\branged\b|range (?:to hit )?\d|\d+\/\d+ ft\./i.test(line);
  return melee&&ranged?"Melee / Ranged":melee?"Melee":ranged?"Ranged":"";
}
