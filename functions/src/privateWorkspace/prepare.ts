import { book, policy, requireOwner, type Owner } from "./campaign";

/** Only the protected host loads this, after its Google and password checks.
 * The original tools can finish opening while the independent copy is made.
 * No status, content or session proof is forwarded to the public app. */
export async function onOriginalOpen(identity: Owner) {
  try {
    requireOwner(identity);
    const [setup, binding] = await Promise.all([policy().get(), book().get()]);
    if (setup.get("enabled") !== true || binding.get("ready") === true ||
        (binding.exists && binding.get("uid") !== identity.token.uid)) return "";
    return prepareLibrary;
  } catch {
    // A disabled destination or an unavailable database must not interrupt
    // the owner's existing workspace or change another user's runtime.
    return "";
  }
}

// Each request starts at a server-held checkpoint. A page leaving, locking,
// or going offline stops the loop. A new authenticated page can resume it.
export const prepareLibrary = `(()=>{
  const path=location.pathname;
  const collection=path==='/continue';
  if(!collection&&(!path.startsWith('/app/')||path.startsWith('/app/view/')))return;
  const progress=collection?document.querySelector('progress'):null;
  if(collection&&!progress)return;
  const status=collection?document.querySelector('[role=status]'):null;
  let busy=false,done=false;
  const stopped=()=>done||!navigator.onLine||localStorage.getItem('workspace-lock-pending');
  async function prepare(){
    if(busy||stopped())return;
    busy=true;
    let retries=0;
    try{
      while(!stopped()){
        try{
          const response=await fetch('/api/book/prepare',{method:'POST',cache:'no-store',body:'{}',
            headers:{'X-Workspace-Action':'prepare','Content-Type':'application/json'}});
          if(!response.ok)throw Error();
          const result=await response.json();
          if(stopped())return;
          if(typeof result.ready!=='boolean'||!Number.isInteger(result.percent)||result.percent<0||result.percent>100)throw Error();
          if(progress)progress.value=result.percent;
          if(result.ready){
            done=true;
            if(collection)location.replace('/continue');
            return;
          }
          retries=0;
        }catch{
          if(stopped())return;
          if(++retries>3){
            if(status)status.textContent='Your original workspace is safe. We’ll try again next time you open the collection.';
            return;
          }
          if(status)status.textContent='Reconnecting to your collection…';
          await new Promise(resolve=>setTimeout(resolve,500*2**(retries-1)));
          if(status)status.textContent='';
        }
      }
    }finally{busy=false;}
  }
  addEventListener('pagehide',()=>{done=true;});
  addEventListener('pageshow',event=>{if(event.persisted){done=false;void prepare();}});
  void prepare();
})();`;
