import { useEffect, useState } from "react";
import type { CampaignScope } from "../../types";
import type { useJournal } from "../hooks/useJournal";
import { useJournalDialog } from "../hooks/useJournalDialog";
import { sameEntry, type JournalEntry } from "../lib/entries";
import { downloadFile } from "../lib/files";
import { readCopy, vault, type Copy } from "../lib/recovery";

const tabs = { backups:"Backups", version:"Version history", bin:"Recycle bin", point:"Last 7 days" };
const date=(ms:number)=>new Date(ms).toLocaleString();
function label(row:Copy){
  const kind=row.key.split(":")[0];
  return (kind==="day"?"Daily":kind==="week"?"Weekly":kind==="manual"?"Manual":kind==="point"?"Saved":row.pages[0].title)+" · "+date(row.when);
}

export function Recovery({scope,book,close}:{scope:CampaignScope;book:ReturnType<typeof useJournal>;close:()=>void}){
  const dialog=useJournalDialog();
  const [rows,setRows]=useState<Copy[]>([]);
  const [tab,select]=useState<keyof typeof tabs>("backups");
  const [query,search]=useState("");
  const [chosen,choose]=useState<Copy>();
  const [id,view]=useState("");
  const [message,tell]=useState("");
  const [working,work]=useState(false);
  const store=book.journal.store;
  const {saved,drafts,busy,incomplete}=store.getState();
  const locked=working||!!busy||incomplete||!!drafts.size;
  const {uid,worldId,preview}=scope;
  useEffect(()=>{
    vault({uid,worldId,preview}).list().then(setRows,()=>tell("Could not access this browser’s backups."));
  },[uid,worldId,preview]);
  const list=rows.filter(row=>tab==="backups"?/^(day|week|manual):/.test(row.key):row.key.startsWith(tab+":"))
    .filter(row=>!query||row.pages.some(p=>p.title.toLowerCase().includes(query.toLowerCase())));
  const page=chosen?.pages.find(p=>p.id===id);
  const current=page && saved.get(page.id);
  const missing=chosen?.pages.filter(p=>!saved.has(p.id))??[];
  function download(row:Copy){
    downloadFile(JSON.stringify({format:"cs-recovery-1",owner:uid,world:worldId,when:row.when,pages:row.pages}),
      "cs-journal-"+new Date(row.when).toISOString().replace(/:/g,"-")+".json");
  }
  async function create(){
    work(true);
    try{
      const local=vault(scope);
      await local.capture([...saved.values()],true);
      const copies=await local.list();
      setRows(copies);
      tell("Private backup saved in this browser.");
      select("backups");search("");
    }catch{tell("Could not save locally. Use Download current to keep a copy.");}
    finally{work(false);}
  }
  async function restore(items:JournalEntry[],replace=false){
    if(locked || !confirm(replace?"Replace this entry with the selected version? A backup will be saved first.":
      items.length===1?"Restore this missing entry?":"Restore "+items.length+" missing entries? Existing pages will stay unchanged."))return;
    work(true);
    try{
      await book.journal.recover(items,replace);
      if(store.getState().error)tell("Restore incomplete. Check your connection, let the journal sync and retry missing entries.");
      else {choose(undefined);tell("Restored. Check Journal or Notes for the recovered entries.");}
    }finally{work(false);}
  }
  return <dialog ref={dialog} className="cj-dialog cj-recovery" aria-label="Backup & Recovery" onCancel={close}>
    <header><h2>Backup &amp; Recovery</h2><button className="cj-link" aria-label="Close backups" onClick={close}>×</button></header>
    <p>Journal and Notes · {saved.size} saved entries. Local history stays in this browser. Download a private copy before clearing site data.</p>
    {locked && !working && <p role="alert">Finish saving all edits and resolve any incomplete entries before restoring.</p>}
    {message && <p role="status">{message}</p>}
    {!chosen ? <>
      <div className="recovery-actions">
        <button className="btn btn-primary" disabled={locked||!saved.size} onClick={create}>Create backup</button>
        <button className="btn" disabled={!saved.size||incomplete} onClick={()=>download({key:"now",when:Date.now(),pages:[...saved.values()]})}>Download current</button>
        <label>Open backup file<input type="file" accept=".json" onChange={async e=>{
          const file=e.target.files?.[0];if(!file)return;
          try{choose(readCopy(await file.text(),scope));view("");tell("");search("");}
          catch{tell("Choose a valid recovery file for this account and campaign.");}
        }}/></label>
      </div>
      <nav className="recovery-actions">{(Object.keys(tabs) as (keyof typeof tabs)[]).map(k=>
        <button key={k} className="cj-link" aria-pressed={tab===k} onClick={()=>{select(k);search("");tell("");}}>{tabs[k]}</button>)}</nav>
      <small>{tab==="backups"?"Automatic while open. Daily and manual copies last 30 days, weekly copies six months.":tab==="point"?"Saved states this browser observed over the last seven days.":"Kept for 30 days on this device."}</small>
      <input className="input" placeholder="Find by entry title" value={query} onChange={e=>search(e.target.value)}/>
      <div className="recovery-list">{list.length?list.map(row=><button className="cj-row" key={row.key} onClick={()=>{choose(row);view(row.pages.length===1?row.pages[0].id:"");tell("");search("");}}>{label(row)}</button>):<p>No matching copies yet.</p>}</div>
    </> : <>
      <div className="recovery-actions">
        <button className="cj-link" onClick={()=>{choose(undefined);tell("");search("");}}>‹ Back</button>
        <span>{date(chosen.when)} · {chosen.pages.length} {chosen.pages.length===1?"entry":"entries"}</span>
        <button className="btn" onClick={()=>download(chosen)}>Download</button>
        {missing.length>1 && <button className="btn" disabled={locked} onClick={()=>restore(missing)}>Restore {missing.length} missing entries</button>}
      </div>
      <select className="input" aria-label="Preview entry" value={id} onChange={e=>view(e.target.value)}>
        <option value="">Choose an entry to preview</option>
        {chosen.pages.map(p=><option key={p.id} value={p.id}>{saved.has(p.id)?"":"Missing · "}{p.title}</option>)}
      </select>
      {page && <><div className="recovery-list"><strong>{page.title}</strong><p>{page.notes}</p>{page.handout&&<p>Handout<br/>{page.handout}</p>}</div>
        {current && sameEntry(current,page)?<p>Matches the saved entry.</p>:<button className="btn btn-primary" disabled={locked} onClick={()=>restore([page],!!current)}>{current?"Restore this version":"Restore entry"}</button>}</>}
    </>}
  </dialog>;
}
