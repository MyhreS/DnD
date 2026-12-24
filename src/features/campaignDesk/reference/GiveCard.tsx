import {useContext,useState} from "react";
import {httpsCallable} from "firebase/functions";
import {functions} from "@/lib/firebase";
import {loadCampaignMedia} from "@/api/campaignMedia";
import {inventoryLines} from "@/features/hunter/components/appsheet/inventoryLines";
import {Sources} from "../board/Find";
import {useShelf,type Item} from "./model";

async function picture(blob:Blob){
  const image=await createImageBitmap(blob);
  try{
    const c=document.createElement("canvas");
    const scale=Math.min(1,920/Math.max(image.width,image.height));
    c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));
    const ctx=c.getContext("2d");
    if(!ctx) throw Error();
    ctx.drawImage(image,0,0,c.width,c.height);
    const url=c.toDataURL("image/webp",.84);
    return url.startsWith("data:image/webp;")?url:c.toDataURL("image/jpeg",.78);
  }finally{image.close();}
}

export function GiveCard({item}:{item:Item}){
  const {scope,files}=useShelf();
  const sources=useContext(Sources);
  const [selected,select]=useState("");
  const [art,choose]=useState(item.images[0]??"");
  const [busy,setBusy]=useState(false);
  const [status,report]=useState("");
  const choices=(sources?.party??[]).flatMap(({member,hunter})=>inventoryLines(hunter).lines.map(line=>({
    member,line,key:JSON.stringify([member.uid,line.item.id,line.purity??""])
  })));
  const text=[item.name,item.category,item.carry,item.weight,...item.facts.map(f=>f.join(" · ")),...item.rules].filter(Boolean).join("\n");
  const target=choices.find(c=>c.key===selected);
  async function send(remove:boolean){
    if(!target||scope.preview)return;
    const {member,line}=target;
    const write=httpsCallable(functions,"gearCard");
    const to={member:member.tableId+"."+member.uid,characterId:member.characterId,
      slot:encodeURIComponent(JSON.stringify([member.characterId,line.item.id,line.purity??""]))};
    setBusy(true);
    try{
      if(remove)await write({...to,action:"remove"});
      else{
        const f=files.get(art);
        if(art&&f?.kind!=="image")throw Error();
        const image=f?await picture(await loadCampaignMedia(scope,f)):"";
        await write({...to,action:"share",text,image});
      }
      report(remove?"Card removed.":"Shared with "+member.hunterName+".");
    }catch{report("Could not update this card. Check membership and artwork.");}
    finally{setBusy(false);}
  }
  return <details><summary>Share with a hunter</summary>
    <p>Choose the matching inventory slot. Only this text and the selected picture go to that hunter.</p>
    <select style={{maxWidth:"100%"}} aria-label="Hunter and inventory slot" value={selected} disabled={busy} onChange={e=>{select(e.target.value);report("");}}>
      <option value="">Choose hunter and gear…</option>
      {choices.map(({key,member,line},i)=><option value={key} key={i}>{member.hunterName} · {line.item.name} {line.purity}</option>)}
    </select>
    <select style={{maxWidth:"100%"}} aria-label="Card artwork" value={art} disabled={busy} onChange={e=>choose(e.target.value)}>
      <option value="">Text only</option>
      {item.images.map((id,i)=><option value={id} key={id}>Artwork {i+1} · {files.get(id)?.title}</option>)}
    </select>
    <p style={{whiteSpace:"pre-wrap"}}>{text}</p>
    <button type="button" className="btn" disabled={!target||busy||scope.preview} onClick={()=>void send(false)}>Share card</button>
    <button type="button" className="btn" disabled={!target||busy||scope.preview} onClick={()=>void send(true)}>Remove shared card</button>
    <span role="status">{status}</span>
  </details>;
}
