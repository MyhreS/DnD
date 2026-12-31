import type { CampaignScope } from "../../types";
import { sameEntry, validEntry, type JournalEntry } from "./entries";

export type Copy = { key: string; when: number; pages: JournalEntry[] };
const day = 86400000;
export function expiry(key: string) {
  if (key.startsWith("week")) return 183 * day;
  if (key.startsWith("point")) return 7 * day;
  return 30 * day;
}

export function readCopy(text: string, scope: CampaignScope): Copy {
  const data = JSON.parse(text);
  const ids = new Set<string>();
  if (data?.format !== "cs-recovery-1" || data.world !== scope.worldId || data.owner !== scope.uid ||
    !Number.isFinite(data.when) || Math.abs(data.when)>8.64e15 || !Array.isArray(data.pages) || !data.pages.length || !data.pages.every((p: JournalEntry) => {
      if (!validEntry(p) || typeof p.id !== "string" || !/^[\w-]{1,200}$/.test(p.id) || ids.has(p.id)) return false;
      ids.add(p.id);
      return Number.isFinite(p.updatedAt) && Number.isFinite(p.createdAt);
    })) throw Error("Invalid backup");
  return {key:"file", when: Number(data.when), pages:data.pages};
}

export function vault(scope: CampaignScope) {
  const name = JSON.stringify(["cs-journal-1",scope.preview,scope.uid,scope.worldId]);
  async function access<T>(work:(store:IDBObjectStore, finish:(result:T)=>void)=>void) {
    const db = await new Promise<IDBDatabase>((resolve,reject)=>{
      const open = indexedDB.open(name,1);
      open.onupgradeneeded = ()=>open.result.createObjectStore("copies",{keyPath:"key"});
      open.onerror = ()=>reject(open.error);
      open.onsuccess = ()=>resolve(open.result);
    });
    try {
      return await new Promise<T>((resolve,reject)=>{
        const tx=db.transaction("copies","readwrite");
        let result:T;
        tx.oncomplete=()=>resolve(result);
        tx.onabort=()=>reject(tx.error);
        work(tx.objectStore("copies"),value=>{result=value});
      });
    } finally { db.close(); }
  }
  function list() {
    return access<Copy[]>((store,done)=>{
      const req=store.getAll();
      req.onsuccess=()=>{
        const rows=(req.result as (Copy & {ids?:string[]})[]).filter(c=>Date.now()-c.when<expiry(c.key))
          .sort((a,b)=>b.when-a.when || Number(!!b.ids)-Number(!!a.ids));
        const current=new Map(rows.find(r=>r.key==="latest")?.pages.map(p=>[p.id,p]));
        for(const row of rows){
          if(row.ids)row.pages=row.ids.flatMap(id=>current.get(id)??[]);
          if(/^(version|bin):/.test(row.key))for(const p of row.pages)current.set(p.id,p);
        }
        done(rows.filter(r=>r.key!=="latest" && r.pages.length && (!r.ids || r.ids.length===r.pages.length)));
      };
    });
  }
  function capture(pages:JournalEntry[], manual=false) {
    return access<void>(store=>{
      const req=store.get("latest");
      req.onsuccess=()=>{
        const when=Math.max(Date.now(),(req.result?.when??0)+1), today=Math.floor(when/day);
        const before:Copy|undefined=req.result;
        const now = new Map(pages.map(p=>[p.id,p]));
        const put=(key:string,items=pages)=>store.put({key,when,pages:items});
        let changed=!before || before.pages.length!==pages.length;
        for(const old of before?.pages??[]){
          const current=now.get(old.id);
          if(current && sameEntry(current,old)) continue;
          changed=true;
          put((current?"version":"bin")+":"+when+":"+old.id,[old]);
        }
        if(changed || manual || Math.floor((before?.when??0)/day)!==today){
          put("latest");
          if(pages.length){
            put("day:"+today);
            put("week:"+Math.floor((today+3)/7));
            if(manual)put("manual:"+when);
            if(changed)store.put({key:"point:"+when,when,pages:[],ids:pages.map(p=>p.id)});
          }
          const keys=store.getAllKeys();
          keys.onsuccess=()=>{for(const id of keys.result){
            const key=String(id), [kind,stamp]=key.split(":");
            const time=kind==="day"?(Number(stamp)+1)*day:kind==="week"?(Number(stamp)*7+4)*day:Number(stamp);
            if(when-time>=expiry(key))store.delete(id);
          }};
        }
      };
    });
  }
  return {list,capture};
}
