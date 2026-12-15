/** One deadline request, not one request per countdown tick.
 * Call update after every successful snapshot; call dispose when leaving the page.
 * The server still decides whether the activity has completed. */
import type {ActivityRun} from '@the-pall/game-core';
export function createActivitySync(load:()=>Promise<boolean>){
 let timer:ReturnType<typeof setTimeout>|undefined;
 let deadline:number|null=null;
 let busy=false,disposed=false,lastRequest=-Infinity,confirmationPending=false,employment=false;
 // An open hidden tab with explicit browser-alert permission may confirm a
 // live employment deadline. No background polling for idle/rest/fixtures.
 const canRead=()=>!document.hidden||(employment&&(deadline!==null||confirmationPending)&&typeof Notification!=='undefined'&&Notification.permission==='granted');
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
 function schedule(retry=false){
  clear();
  if(disposed||!canRead()||(deadline===null&&!confirmationPending))return;
  // A compound snapshot may have reached a blocking boundary before its
  // interaction panel was confirmed. Retry that read, not gameplay or idle state.
  const remaining=deadline===null?0:deadline-performance.now();
  const wait=retry||confirmationPending||remaining<=0?5000:Math.max(1000,remaining+150);
  timer=setTimeout(()=>{timer=undefined;void refresh();},Math.min(wait,2147483647));
 }
 async function refresh(){
  if(disposed||busy||!canRead())return;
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
   if(timer===undefined&&(deadline!==null||confirmationPending))schedule();
  }
 }
 function update(serverNow:string|undefined,endsAt:string|null|undefined,receivedAt=performance.now(),activity?:Pick<ActivityRun,'key'|'accountingPolicy'>|null){
  employment=activity?.accountingPolicy==='productive_work'&&activity.key!=='work.fixture';
  const remaining=endsAt?Date.parse(endsAt)-Date.parse(serverNow??new Date().toISOString()):NaN;
  const next=Number.isFinite(remaining)?receivedAt+Math.max(0,remaining):null;
  const pending=confirmationPending;
  confirmationPending=false;
  if(!pending&&deadline===next&&timer!==undefined)return;
  deadline=next;
  schedule();
 }
 function retryConfirmation(){
  // An authoritative deadline can legitimately be null while a required
  // interaction is waiting. Preserve a single bounded confirmation retry.
  confirmationPending=true;
  schedule(true);
 }
 const resume=()=>{if(document.hidden){if(canRead())schedule();else clear();}else void refresh();};
 window.addEventListener('focus',resume);
 window.addEventListener('online',resume);
 document.addEventListener('visibilitychange',resume);
 return {update,refresh,retryConfirmation,dispose(){
  disposed=true;clear();window.removeEventListener('focus',resume);
  window.removeEventListener('online',resume);
  document.removeEventListener('visibilitychange',resume);
 }};
}
