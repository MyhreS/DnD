const save=/\bDC\s*([\dlIO]+)\)?\s*(STR|DEX|CON|INT|WIS|CHA)(?:ength|terity|stitution|elligence|dom|risma)?\b(?: saving throw| save)?(?: against this effect)?|\b(STR|DEX|CON|INT|WIS|CHA)(?: saving throw| save)?\s*\(?DC\s*([\dlIO]+)\)?(?: save)?/i;
const number=(s:string)=>s.replace(/[lI]/g,"1").replace(/O/g,"0");
const clean=(s:string)=>s.trim().replace(/^[,;:. ]+|[,; ]+$/g,"").replace(/^./,c=>c.toUpperCase());
export function combatText(text:string){
  if(/\bSAVE DC \d+/.test(text)&&text.includes("Failure:"))return text;
  const body=text.replace(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw \(DC (\d+)\)/gi,"DC $2 $1 saving throw").replace(/ofthe/g,"of the").replace(/\b\d+\s*\(([lI\d]+d[\dO]+(?:\s*[+−-]\s*\d+)?)\)/gi,(_,dice)=>number(dice))
    .replace(/(\d+d\d+)\s*([+−-])\s*(\d+)/gi,"$1$2$3")
    .replace(/\bplus (?=\d+d)/gi,"and ")
    .replace(/(^|[.] )(?:Melee or Ranged|Melee|Ranged) (?:Weapon |Rite )?Attack[.:]?\s*/gi,"$1")
    .replace(/^Recharge [1-6](?:[-–][1-6])?\.\s*/i,"")
    .replace(/([+−-])\s*(\d+) to hit\b/gi,"$1$2 Roll")
    .replace(/^([+−-]\d+), (?=reach|range)/i,"$1 Roll, ")
    .replace(/range to hit /gi,"range ")
    .replace(/Roll, (\d+\/\d+) ft\./g,"Roll, range $1 ft.")
    .replace(/\b(reach|range)\s*(\d+(?:\/\d+)?)\s*(?:ft\.?|feet)/gi,(_,k,n)=>n+" ft. "+clean(k))
    .replace(/\b(Hit|Fail|Failure|Success):\s*/g,"$1: ");
  if(/[+−-]\d+ Roll\b/.test(body)){
    return body.replace(/,? one (?:target|creature)\.(?=\s*(?:(?:On )?Hit\b|\d+d))/i,".")
      .replace(/\. (?:On hit:|Hit )\s*/gi,". Hit: ")
      .replace(/(Reach|Range) Hit (?=\d)/g,"$1. Hit: ")
      .replace(/Roll[,.:]?\s*(?=\d+.*?ft\.)/,"Roll · ")
      .replace(/(?:Range|Reach)\.?[,;]?\s+(?:Hit:\s*)?(?=\d+d)/g,m=>m.split(/[.,; ]/)[0]+". Hit: ")
      .replace(/(Roll[^.]*?ft\. (?:Range|Reach))[,;.]?\s*(?=Hit:)/,"$1. ")
      .replace(/\.\s*Hit: /g,". Hit: ");
  }
  const m=body.match(save);
  if(!m||m.index===undefined)return body;
  const dc=(m[2]||m[3]).toUpperCase()+" SAVE DC "+number(m[1]||m[4]);
  const tail=body.slice(m.index+m[0].length);
  if(/^\s*(?:ability check|check|\([A-Za-z ]+\) check)/i.test(tail))return body;
  const area=body.slice(0,m.index).trim().replace(/(?:must succeed on|must pass|must make|makes?|rolls?)\s*(?:a)?\s*$/i,"").trim();
  const lead=dc+(area?" · "+clean(area):"");
  const paired=tail.match(/^\. (.+?) on failure or (.+?) on success\.$/i);
  if(paired)return lead+"\nFailure: "+clean(paired[1])+"\nSuccess: "+clean(paired[2]);
  const failed=tail.replace(/^ saving throw/i,"").match(/^[.,;: ]*(?:on a failed save|on (?:a )?failure|fail(?:ure)?(?: for)?|or|taking)\b[,: ]*([\s\S]+)/i);
  if(!failed)return /saving throw| save\b/i.test(m[0])?lead+tail:body;
  const parts=failed[1].match(/^(.*?)(?: on a failed save,? or (half as much damage) on a successful (?:one|save)\.?|[.,; ]+(?:success(?: for)?[: ]+|on a successful save,? |on success[: ,]+))([\s\S]*)$/i);
  let failure=parts?.[1]??failed[1],success=parts?.[2]?"Half damage. "+parts[3]:parts?.[3];
  const half=failure.match(/[, .]+(half[^.]{0,48}) on success\.?$/i);
  if(half){failure=failure.slice(0,half.index);success=half[1]}
  if(success===""&&/half as much/i.test(tail))success="Half damage.";
  if(!success&&/on a successful save|half damage|passes the save/i.test(failure))return body;
  return [dc+(area?" · "+clean(area):""),"Failure: "+clean(failure),"Success: "+clean(success||"No effect.")].join("\n");
}
