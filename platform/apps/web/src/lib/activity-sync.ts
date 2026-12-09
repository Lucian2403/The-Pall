/** One deadline request, not one request per countdown tick.
 * Call update after every successful snapshot; call dispose when leaving the page.
 * The server still decides whether the activity has completed. */
export function createActivitySync(load:()=>Promise<boolean>){
 let timer:ReturnType<typeof setTimeout>|undefined;
 let deadline:number|null=null;
 let busy=false,disposed=false,lastRequest=-Infinity;
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
 function schedule(retry=false){
  clear();
  if(disposed||deadline===null||document.hidden)return;
  // Stale/failed confirmations retry slowly; an idle page never polls.
  const remaining=deadline-performance.now();
  const wait=retry||remaining<=0?5000:Math.max(1000,remaining+150);
  timer=setTimeout(()=>{timer=undefined;void refresh();},Math.min(wait,2147483647));
 }
 async function refresh(){
  if(disposed||busy||document.hidden)return;
  if(performance.now()-lastRequest<750){schedule();return;}
  clear();busy=true;lastRequest=performance.now();
  try{
   const ok=await load();
   if(!ok)schedule(true);
  }catch{
   schedule(true);
  }finally{
   busy=false;
   // A successful request can still carry a rejected stale snapshot, or a
   // timer may have fired during an in-flight request. Preserve the outstanding
   // deadline without installing a stale sample or starting an idle poller.
   if(timer===undefined&&deadline!==null)schedule();
  }
 }
 function update(serverNow:string|undefined,endsAt:string|null|undefined,receivedAt=performance.now()){
  const remaining=endsAt?Date.parse(endsAt)-Date.parse(serverNow??new Date().toISOString()):NaN;
  const next=Number.isFinite(remaining)?receivedAt+Math.max(0,remaining):null;
  if(deadline===next&&timer!==undefined)return;
  deadline=next;
  schedule();
 }
 const resume=()=>{if(document.hidden)clear();else void refresh();};
 window.addEventListener('focus',resume);
 window.addEventListener('online',resume);
 document.addEventListener('visibilitychange',resume);
 return {update,refresh,dispose(){
  disposed=true;clear();window.removeEventListener('focus',resume);
  window.removeEventListener('online',resume);
  document.removeEventListener('visibilitychange',resume);
 }};
}
