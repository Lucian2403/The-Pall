<script lang="ts">
  import {activityRunning,CONDITION_UNITS_PER_POINT as U,type ActivityRun,type WorkControl} from '@the-pall/game-core';
  type Fixture='physical'|'mental'|'combined';
  type Offer={fixture:Fixture;durationMs:number;costs:{stamina:number;composure:number};checkpointMs:number|null};
  type Command=({kind:'start';fixture:Fixture;offeredDurationMs:number;confirmed:true}|
    {kind:'break'|'resume';runId:string;expectedRevision:string}|
    {kind:'resolve';runId:string;expectedRevision:string;checkpointId:string}|
    {kind:'abandon';runId:string;expectedRevision:string;confirmed:true})&{requestId:string};
  let {characterId,activity,refresh}:{characterId:string;activity:ActivityRun|null;refresh:()=>Promise<boolean>}=$props();
  let offers=$state<Offer[]>([]),selected=$state<Offer|null>(null),confirmAbandon=$state(false);
  let busy=$state(false),message=$state(''),attempt=$state<Command|null>(null);
  const active=$derived(activityRunning(activity));
  const work=$derived(activity?.accountingPolicy==='productive_work'&&activity.key==='work.fixture'?activity:null);
  const endpoint=$derived('/api/characters/'+encodeURIComponent(characterId)+'/dev/work');
  const labels:Record<Fixture,string>={physical:'Physical',mental:'Mental',combined:'Combined'};
  const controls:Record<WorkControl,string>={break:'Take break',resume:'Resume work',resolve:'Resolve incident',abandon:'Abandon work'};
  async function loadOffers(){
    if(busy||active||attempt)return;
    busy=true;message='';selected=null;
    try{
      const res=await fetch(endpoint,{cache:'no-store'}),body=await res.json();
      if(!res.ok){message=body.error==='work_runtime_not_ready'?'Work schema not installed. Apply the verified local work migration first.':'Work offers unavailable: '+(body.error??res.status);return;}
      offers=body.offers;
      if(!offers.length)message='No workload available during the current activity or journey.';
      await refresh();
    }catch{message='Could not load workload offers.';}finally{busy=false;}
  }
  async function send(command:Command){
    if(busy)return;
    busy=true;message='';attempt=command;
    try{
      const res=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(command)});
      if(!res.ok){
        const body=await res.json();
        if(res.status<500)attempt=null;
        message='Work command rejected: '+(body.error??res.status);
      }else{
        // Command results can be historical receipts. Never install them as
        // the current activity snapshot; refresh the owning page instead.
        attempt=null;offers=[];selected=null;confirmAbandon=false;
        message='Work command accepted.';
      }
      if(!await refresh())message+=' Current status could not be refreshed.';
    }catch{message='Connection interrupted. Retry the same command or reload current status.';}
    finally{busy=false;}
  }
  function start(){
    if(!selected||active||attempt)return;
    void send({kind:'start',fixture:selected.fixture,offeredDurationMs:selected.durationMs,confirmed:true,requestId:crypto.randomUUID()});
  }
  function control(kind:WorkControl){
    if(!work||!work.work.permittedActions.includes(kind)||attempt)return;
    if(kind==='abandon'&&!confirmAbandon){confirmAbandon=true;return;}
    const common={runId:work.id,expectedRevision:work.work.revision,requestId:crypto.randomUUID()};
    if(kind==='resolve'){
      if(!work.work.checkpointId)return;
      void send({kind,...common,checkpointId:work.work.checkpointId});
    }else if(kind==='abandon')void send({kind,...common,confirmed:true});
    else void send({kind,...common});
  }
</script>

<details class="debug-work">
  <summary>Debug · Workloads</summary>
  <div class="work-controls" aria-label="Synthetic workload controls">
    <small>Local test fixtures only. Always real time, even with Debug Time OFF.</small>
    {#if attempt}
      <button type="button" disabled={busy} onclick={()=>{if(attempt)void send(attempt);}}>Retry same work command</button>
      <button type="button" disabled={busy} onclick={async()=>{busy=true;try{if(await refresh()){attempt=null;selected=null;confirmAbandon=false;message='Current status reloaded.';}}finally{busy=false;}}}>Reload work status</button>
    {:else if active&&work}
      <strong>{work.work.plan.context} · {work.work.state.phase.replaceAll('_',' ')}</strong>
      {#each work.work.permittedActions as kind}
        <button type="button" disabled={busy} onclick={()=>control(kind)}>{kind==='abandon'&&confirmAbandon?'Confirm abandonment':controls[kind]}</button>
      {/each}
      {#if confirmAbandon}
        <small>Consumed resources are retained; no reward is granted.</small>
        <button type="button" disabled={busy} onclick={()=>confirmAbandon=false}>Cancel abandonment</button>
      {/if}
    {:else if active}
      <small>Finish the current activity first.</small>
    {:else}
      {#if work}<small>Last workload: {work.work.state.phase}.</small>{/if}
      <button type="button" disabled={busy} onclick={loadOffers}>Load synthetic workloads</button>
      {#each offers as offer}
        <button type="button" disabled={busy} aria-pressed={selected?.fixture===offer.fixture} onclick={()=>selected=offer}>{labels[offer.fixture]} workload</button>
      {/each}
      {#if selected}
        <small>{labels[selected.fixture]} · {Math.ceil(selected.durationMs/1000)} productive sec · Stamina {selected.costs.stamina/U}, Composure {selected.costs.composure/U}. Mandatory decision at {Math.ceil((selected.checkpointMs??0)/1000)} productive sec; additional incident cost.</small>
        <button type="button" disabled={busy} onclick={start}>Confirm start work</button>
        <button type="button" disabled={busy} onclick={()=>selected=null}>Cancel start</button>
      {/if}
    {/if}
    {#if message}<small role="status">{message}</small>{/if}
  </div>
</details>
<style>
  .debug-work{min-width:0;max-width:100%}
  .debug-work summary{cursor:pointer}
  .work-controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:100%;min-width:0;padding:6px 0}
  .work-controls small,.work-controls strong{flex-basis:100%;white-space:normal;overflow-wrap:anywhere}
  button{font:inherit;color:inherit;border:1px solid #806747;background:#34271d;padding:5px 8px;min-height:44px;max-width:100%;white-space:normal;cursor:pointer}
  button:disabled{opacity:.55;cursor:default}
  button[aria-pressed="true"]{outline:2px solid #c5a26d;outline-offset:-2px}
</style>
