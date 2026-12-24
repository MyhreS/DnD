import {useEffect,useState} from "react";
import {collection,onSnapshot,query,where} from "firebase/firestore";
import {httpsCallable} from "firebase/functions";
import {auth,db,functions} from "@/lib/firebase";

type Card={text:string;image:string};
export function HunterGearCard({owner,character,slot}:{owner:string;character:string;slot:string}){
  const [cards,set]=useState<Card[]>([]);
  useEffect(()=>{
    if(!owner||auth.currentUser?.uid!==owner)return;
    let revision=0;
    const read=httpsCallable<unknown,Card|null>(functions,"gearCard");
    const stop=onSnapshot(query(collection(db,"campaignMembers"),where("uid","==",owner)),{includeMetadataChanges:true},snap=>{
      const current=++revision;
      set([]);
      if(snap.metadata.fromCache)return;
      void Promise.all(snap.docs.filter(d=>d.data().characterId===character).map(async row=>{
        try{return (await read({member:row.id,action:"read",slot,characterId:character})).data;}
        catch{return null;}
      })).then(list=>{if(current===revision)set(list.filter((c):c is Card=>!!c));});
    },()=>{revision++;set([]);});
    return ()=>{revision++;stop();};
  },[owner,character,slot]);
  return <>{cards.map((c,i)=><article key={i} className="item-reading">
    {/^data:image\/(jpeg|webp);base64,/.test(c.image)&&<img style={{width:"100%",maxHeight:"47dvh",objectFit:"contain"}} src={c.image} alt="Gear artwork"/>}
    <p style={{whiteSpace:"pre-wrap"}}>{c.text}</p>
  </article>)}</>;
}
