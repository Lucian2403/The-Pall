/** Isolated statistical and HTTP audit. No deterministic incident entropy. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {drawBelow,drawIndex,generationContext} from '../apps/api/src/employment-store.ts';
import {initialEmploymentOffers,issueEmploymentBoard,issueEmploymentDirect,validateCandidate,employmentIncidentDistribution,selectEmploymentIncident,snapshotContract,CONDITION_UNITS_PER_POINT as U,type ImmutableContract,type IncidentHistory,type Condition,type EmploymentApproach,type EquipmentId} from '@the-pall/game-core';

const coalEquipment=['manual-carrying','wheelbarrow','handcart'] as const;
const pumpEquipment=['basic-tools','maintenance-toolkit'] as const;
const recordsEquipment=['basic-records','complete-reference-ledger'] as const;
const salvageEquipment=['basic-yard-tools','salvage-toolkit'] as const;
const dressingsEquipment=['manual-dressings','prepared-dressings'] as const;
const approaches=['careful','standard','rushed'] as const;
const coalCategories=['none','torn-sack','damaged-handcart','unstable-cargo','strange-markings'] as const;
const pumpCategories=['none','stubborn-valve','damaged-tool','pressure-buildup','strange-markings'] as const;
const recordsCategories=['none','missing-signature','duplicate-invoice','incorrect-cargo-quantity','incorrect-ledger-entry','strange-markings'] as const;
const salvageCategories=['none','slipping-plate','rusted-bolt','hidden-crack','unclear-removal-mark','strange-markings'] as const;
const dressingsCategories=['none','contaminated-linen','loose-dressing','unclear-ward-note','unexpected-finding','unusual-ward-entry'] as const;
const dressingsTitles=['Morning Dressings','Evening Dressings','Ward Dressings','Change Wound Dressings','Clean and Dress Wounds','Charity Ward Round'] as const;
const salvageTitles=['Condemned Pump','Decommissioned Pump','Out-of-Service Pump','Scrapped Pump','Defective Pump','Unsafe Pump','Failed Pump'] as const;
const fresh:IncidentHistory={completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null};
const condition=(harm:number,mental=false):Condition=>({stamina:100*U,composure:100*U,fatigue:mental?0:harm*U,stress:mental?harm*U:0,fatigueRemainder:0,stressRemainder:0});
const coalContract=snapshotContract({characterId:'audit',contractId:'audit',source:{channel:'board',slot:1}},{family:'coal-unloading',workload:'medium',demand:'standard',condition:'intact',availableEquipment:coalEquipment,knownFacts:{},notice:'coal-standard'});
const pumpContract=snapshotContract({characterId:'audit',contractId:'audit-pump',source:{channel:'board',slot:2}},{family:'steam-pump-maintenance',workload:'medium',demand:'standard',condition:'pressure-leak',availableEquipment:pumpEquipment,knownFacts:{reportedPressureLeak:true},notice:'pump-leak'});
const recordsContract=snapshotContract({characterId:'audit',contractId:'audit-records',source:{channel:'board',slot:3}},{family:'checking-delivery-records',workload:'medium',demand:'standard',condition:'complete',availableEquipment:recordsEquipment,knownFacts:{ledgerComparison:true},notice:'records-standard'});
const salvageContract=snapshotContract({characterId:'audit',contractId:'audit-salvage',source:{channel:'board',slot:4}},{family:'strip-condemned-pump',workload:'medium',demand:'standard',condition:'loose-mountings',availableEquipment:salvageEquipment,knownFacts:{},notice:'salvage-standard'});
const dressingsContract=snapshotContract({characterId:'audit',contractId:'audit-dressings',source:{channel:'board',slot:5}},{family:'morning-dressings',workload:'medium',demand:'standard',condition:'routine-round',availableEquipment:dressingsEquipment,knownFacts:{},notice:'dressings-standard'});
const families=[
 {contract:coalContract,equipment:coalEquipment,categories:coalCategories,slot:0,workplace:'depot',employer:'depot-foreman',expected:[.25,.35,.40],avoidable:'unstable-cargo'},
 {contract:pumpContract,equipment:pumpEquipment,categories:pumpCategories,slot:1,workplace:'mechanical-yard',employer:'maintenance-foreman',expected:[.60,.40],avoidable:'pressure-buildup'},
 {contract:recordsContract,equipment:recordsEquipment,categories:recordsCategories,slot:2,workplace:'depot',employer:'delivery-clerk',expected:[.60,.40],avoidable:'incorrect-ledger-entry'},
 {contract:salvageContract,equipment:salvageEquipment,categories:salvageCategories,slot:3,workplace:'mechanical-yard',employer:'salvage-foreman',expected:[.60,.40],avoidable:'slipping-plate'},
 {contract:dressingsContract,equipment:dressingsEquipment,categories:dressingsCategories,slot:4,workplace:'clinic',employer:'claudia-cyka',expected:[.60,.40],avoidable:'contaminated-linen'},
] as const;
type Fixture=typeof families[number];
const fixtureFor=(c:ImmutableContract)=>families.find(f=>f.contract.family===c.family)!;
const ready=(history:IncidentHistory,last:number|null|undefined,days:number)=>last==null||history.completedJobs-last>=days;
// Independent oracle, based on the approved numerical design, not runtime weights.
function expected(c:ImmutableContract,e:EquipmentId,a:EmploymentApproach,rank:number,fatigue:number,h:IncidentHistory){
 const fixture=fixtureFor(c),ids=fixture.categories,ordinary=ids.slice(1,-1);
 const base=.40/ordinary.length;
 const weights=ordinary.map((id,index)=>{
  const compatible=id!=='damaged-handcart'||e==='handcart';
  if(!compatible||!ready(h,h.lastOrdinary[id],2))return 0;
  return id===fixture.avoidable?base*(1-.05*rank)*({careful:.75,standard:1,rushed:1.25}[a])*(1+.004*fatigue):base;
 });
 const dark=ready(h,h.lastDark,5)&&ready(h,h.lastStrangeMarkings,30)?.05:0;
 return [1-weights.reduce((s,x)=>s+x,0)-dark,...weights,dark];
}
const category=(selection:{kind:string;id?:string},fixture:Fixture)=>selection.kind==='none'?0:(fixture.categories as readonly string[]).indexOf(selection.id??'');
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`expected ${b}, got ${a}`);
function verifyDistribution(c:ImmutableContract,e:EquipmentId,a:EmploymentApproach,rank:number,cond:Condition,h:IncidentHistory){
 const d=employmentIncidentDistribution(c,e,a,rank,cond,h);
 const p=expected(c,e,a,rank,(c.resource==='composure'?cond.stress+cond.stressRemainder/4:cond.fatigue+cond.fatigueRemainder/4)/U,h);
 assert.equal(d.entries.reduce((n,x)=>n+x.weight,0n),d.total);
 assert.deepEqual(d.entries.map(x=>category(x.selection,fixtureFor(c))),fixtureFor(c).categories.map((_,i)=>i));
 d.entries.forEach((x,i)=>near(Number(x.weight)/Number(d.total),p[i]));
 let boundary=0n;
 for(const entry of d.entries){if(entry.weight>0n){
  assert.deepEqual(selectEmploymentIncident(d,boundary),entry.selection);
  assert.deepEqual(selectEmploymentIncident(d,boundary+entry.weight-1n),entry.selection);
 }boundary+=entry.weight;}
 return {d,p};
}
function statistical(fixture:Fixture){
 const {contract,equipment,categories}=fixture;
 const sample=(n:number)=>condition(n,contract.resource==='composure');
 const last=(values:number[])=>Object.fromEntries(categories.slice(1,-1).map((id,i)=>[id,values[Math.min(i,values.length-1)]]));
 const scenarios=[
  {name:'fresh-r0-h0',rank:0,condition:sample(0),history:fresh},
  {name:'cooldowns-r1-h25',rank:1,condition:sample(25),history:{completedJobs:12,lastOrdinary:last([11,10,12]),lastDark:10,lastStrangeMarkings:10}},
  {name:'dark29-r3-h50',rank:3,condition:sample(50),history:{completedJobs:29,lastOrdinary:last([27,28,27]),lastDark:24,lastStrangeMarkings:0}},
  {name:'expired-r6-h100',rank:6,condition:sample(100),history:{completedJobs:30,lastOrdinary:last([28,28,28]),lastDark:25,lastStrangeMarkings:0}},
 ];
 const n=10000,rows=[];
 for(const s of scenarios)for(const e of equipment)for(const a of approaches){
  const {d,p}=verifyDistribution(contract,e,a,s.rank,s.condition,s.history);
  const counts=categories.map(()=>0);
  for(let i=0;i<n;i++)counts[category(selectEmploymentIncident(d,drawBelow(d.total)),fixture)]++;
  counts.forEach((count,i)=>{
   const mean=n*p[i],sigma=Math.sqrt(mean*(1-p[i]));
   if(!sigma)assert.equal(count,Math.round(mean));
   else assert.ok(Math.abs(count-mean)<=6*sigma+1,`statistical outlier ${s.name}/${e}/${a}/${categories[i]}: ${count} vs ${mean}`);
  });
  rows.push({scenario:s.name,equipment:e,approach:a,n,expected:p.map(x=>+(100*x).toFixed(6)),observed:counts.map(x=>100*x/n),counts});
 }
 console.log('INCIDENT_STATISTICS '+JSON.stringify({family:contract.family,categories,total:n*rows.length,rows}));
 for(const jobs of [0,1,2,4,5,29,30,31]){
  const h={completedJobs:jobs,lastOrdinary:last([0]),lastDark:0,lastStrangeMarkings:0};
  verifyDistribution(contract,equipment.at(-1)!,'rushed',0,sample(0),h);
 }
 console.log('PASS '+contract.family+' '+n*rows.length+' production incident draws, independent oracle and exact cooldown boundaries');
}
/** Actual server context, issuer and cryptographic integer RNG; independent oracle. */
function equipmentStatistics(progression:any,fixture:Fixture){
 const {equipment,expected,slot,employer,workplace}=fixture;
 const context=generationContext(progression),n=100000;
 for(const channel of ['board','direct'] as const){
  const strata=new Map<string,number[]>(),counts=expected.map(()=>0);
  let serial=0;
  for(let i=0;i<n;i++){
   const state=initialEmploymentOffers('equipment-audit');
   const allocate=()=>String(++serial);
   const next=channel==='board'?issueEmploymentBoard(state,{id:'job-board',travelling:false},context,drawIndex,allocate):issueEmploymentDirect(state,{id:workplace,travelling:false},context,drawIndex,allocate,employer);
   const offer=channel==='board'?('offer' in next.board.slots[slot]?next.board.slots[slot].offer:null):next.directOffers[employer];
   assert.ok(offer);
   if(fixture.contract.family==='strip-condemned-pump')assert.ok((salvageTitles as readonly string[]).includes(offer.name));
   if(fixture.contract.family==='morning-dressings')assert.ok((dressingsTitles as readonly string[]).includes(offer.name));
   const ids=offer.equipmentOptions.map(e=>e.id),index=ids.length-1;
   assert.deepEqual(ids,equipment.slice(0,index+1));assert.ok(index>=0&&index<expected.length);counts[index]++;
   validateCandidate({family:offer.family,workload:offer.workload,demand:offer.demand,condition:offer.condition,knownFacts:offer.knownFacts,availableEquipment:ids,notice:offer.notice.id});
   for(const key of ['workload:'+offer.workload,'demand:'+offer.demand,'condition:'+offer.condition]){
    const c=strata.get(key)??expected.map(()=>0);c[index]++;strata.set(key,c);
   }
  }
  for(let j=0;j<expected.length;j++)assert.ok(Math.abs(counts[j]/n-expected[j])<=.005,channel+' equipment '+j+': '+counts[j]);
  for(const [key,c] of strata){
   const size=c.reduce((a,b)=>a+b,0);
   for(let j=0;j<expected.length;j++)assert.ok(Math.abs(c[j]-size*expected[j])<=6*Math.sqrt(size*expected[j]*(1-expected[j])),channel+' '+key+' conditional equipment distribution');
  }
  console.log('EQUIPMENT_STATISTICS '+JSON.stringify({family:fixture.contract.family,channel,n,counts,strata:Object.fromEntries(strata)}));
 }
 console.log('PASS '+fixture.contract.family+' 200000 genuine board/direct draws and independent condition/workload/demand distributions');
}
/** Separate real board fixtures use normal generation (no injected terms/entropy). */
async function boardEquipmentLifecycles(f:any,fixture:Fixture){
 const {equipment,slot,workplace,contract}=fixture;
 const {pool,seed,req,travel,act,control,advance}=f;
 const covered=new Set<number>();
 for(let i=0;i<40&&covered.size<equipment.length;i++){
  const id=await seed();await travel(id,'job-board');
  let s=await req(id,'/employment');
  const offer=s.board[slot].offer,options=offer.equipmentOptions;
  if(covered.has(options.length))continue;
  const contractId=offer.identity.contractId;
  assert.deepEqual((await req(id,'/employment')).board[slot].offer,offer);
  s=(await act(id,s,'accept',{},contractId)).s;
  assert.deepEqual(s.accepted.contract.equipmentOptions,options);
  s=(await act(id,s,'cancel')).s;
  assert.deepEqual(s.board[slot].offer,offer);
  s=(await act(id,s,'accept',{},contractId)).s;
  await travel(id,workplace);s=await req(id,'/employment');
  assert.equal(s.accepted.phase,'reported');s=(await act(id,s,'inspect')).s;
  assert.deepEqual(s.accepted.contract.equipmentOptions,options);
  const unavailable=equipment.find(x=>!options.some((o:any)=>o.id===x));
  if(unavailable)await req(id,'/employment',{kind:'prepare',requestId:randomUUID(),revision:s.revision,contractId,equipment:unavailable,approach:'standard'},undefined,409);
  s=(await act(id,s,'prepare',{equipment:options.at(-1).id,approach:'standard'})).s;
  const quote=s.quote,coins=s.coins;
  s=(await act(id,s,'start',{durationMs:quote.durationMs,...(contract.resource==='composure'?{composureUnits:quote.costs.composure}:{staminaUnits:quote.costs.stamina}),confirmed:true})).s;
  advance(10000);s=await req(id,'/employment');
  if(s.incident){
   const choice=s.incident.choices.find((c:any)=>c.id==='safe'||c.id==='ignore');
   assert.ok(choice);
   s=(await act(id,s,'choose',{...control(s),choice:choice.id})).s;
   advance(choice.durationSeconds*1000);s=await req(id,'/employment');
  }
  advance(quote.durationMs-10000);s=await req(id,'/employment');
  assert.equal(s.accepted,null);assert.ok(['excellent','satisfactory'].includes(s.lastResult.performance));
  assert.equal(s.coins,coins+s.lastResult.coins);assert.equal(s.progression.rank[contract.specialization],1);
  const saved=(await pool.query('SELECT contract FROM player_character_employment_history WHERE character_id=$1',[id])).rows[0].contract;
  assert.deepEqual(saved.equipmentOptions,options);assert.equal(saved.identity.contractId,contractId);assert.equal(saved.name,offer.name);
  const replacement=s.board[slot].offer;
  assert.notEqual(replacement.identity.contractId,contractId);
  await travel(id,'job-board');assert.deepEqual((await req(id,'/employment')).board[slot].offer,replacement);
  covered.add(options.length);
 }
 assert.equal(covered.size,equipment.length,'Real board lifecycle for every configuration');
 console.log('PASS '+contract.family+' generated board configurations: cancellation, refresh, validation, work, settlement, replacement');
}
export async function runRandomIncidentAudit(f:any){
 for(const fixture of families)await runtimeAudit(f,fixture);
}
async function runtimeAudit(f:any,fixture:Fixture){
 const {equipment,categories,workplace,contract}=fixture;
 statistical(fixture);
 const {pool,seed,req,travel,act,request,control,advance,now}=f;
 const id=await seed();
 await travel(id,workplace);
 const state=async()=>(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state;
 const work=async()=>(await pool.query('SELECT * FROM player_character_work_detail WHERE character_id=$1',[id])).rows[0];
 const reserve=async():Promise<Condition>=>{
  const r=(await pool.query('SELECT stamina_units,composure_units,fatigue_units,stress_units,fatigue_remainder,stress_remainder FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  return {stamina:Number(r.stamina_units),composure:Number(r.composure_units),fatigue:Number(r.fatigue_units),stress:Number(r.stress_units),fatigueRemainder:Number(r.fatigue_remainder),stressRemainder:Number(r.stress_remainder)};
 };
 const notices=async(runId:string)=>(await pool.query('SELECT created_at,resolved_at FROM player_character_notifications WHERE character_id=$1 AND event_id=$2',[id,'employment.incident:'+runId])).rows;
 const groups=new Map<string,{equipment:string;approach:string;n:number;expected:number[];observed:number[]}>();
 const selectedCounts=categories.map(()=>0);const performances:Record<string,number>={};
 const runIds=new Set(),contractIds=new Set(),observedTitles=new Set<string>();let blocked=0,breaks=0,abandonedProbe=false,offlineProbe=false;
 let s=await req(id,'/employment');
 equipmentStatistics(s.progression,fixture);
 const availability=new Set<number>();
 for(let i=0;i<120;i++){
  s=(await request(id,s,'request-work',fixture.employer)).s;
  const available=s.direct.equipmentOptions.map((o:any)=>o.id);
  availability.add(available.length);
  const issued=s.direct;
  if(contract.family==='strip-condemned-pump'){assert.ok((salvageTitles as readonly string[]).includes(issued.name));observedTitles.add(issued.name);}
  if(contract.family==='morning-dressings'){assert.ok((dressingsTitles as readonly string[]).includes(issued.name));observedTitles.add(issued.name);}
  assert.deepEqual((await req(id,'/employment')).direct,issued);
  if(i<3){
   s=(await act(id,s,'accept',{},issued.identity.contractId)).s;
   assert.deepEqual(s.accepted.contract.equipmentOptions,issued.equipmentOptions);
   s=(await act(id,s,'cancel')).s;s=(await request(id,s,'request-work',fixture.employer)).s;
   assert.deepEqual(s.direct,issued);
  }
  const e=available.includes(equipment[i%equipment.length])?equipment[i%equipment.length]:available.at(-1),a=approaches[Math.floor(i/equipment.length)%3],key=e+'/'+a;
  let group=groups.get(key);if(!group){group={equipment:e,approach:a,n:0,expected:categories.map(()=>0),observed:categories.map(()=>0)};groups.set(key,group);}
  const contractId=s.direct.identity.contractId;
  assert.ok(!contractIds.has(contractId));contractIds.add(contractId);
  s=(await act(id,s,'accept',{},contractId)).s;
  assert.equal(s.accepted.phase,'reported');
  s=(await act(id,s,'inspect')).s;
  const unavailable=equipment.find(x=>!available.includes(x));
  if(unavailable)await req(id,'/employment',{kind:'prepare',requestId:randomUUID(),revision:s.revision,contractId,equipment:unavailable,approach:a},undefined,409);
  s=(await act(id,s,'prepare',{equipment:e,approach:a})).s;
  assert.deepEqual(s.accepted.preparation,{equipment:e,approach:a});
  s=await req(id,'/employment');assert.deepEqual(s.accepted.preparation,{equipment:e,approach:a});
  const before=await state(),rank=s.progression.rank[contract.specialization];
  assert.deepEqual(before.offers.accepted.preparation,{equipment:e,approach:a});
  const q=s.quote,startedAt=now();
  const start=await act(id,s,'start',{durationMs:q.durationMs,...(contract.resource==='composure'?{composureUnits:q.costs.composure}:{staminaUnits:q.costs.stamina}),confirmed:true});
  s=start.s;const runId=s.activity.id;
  assert.ok(!runIds.has(runId));runIds.add(runId);
  assert.deepEqual(await req(id,'/employment',start.command),s);
  const persisted=await state(),detail=await work(),selection=persisted.active.selection;
  const c=category(selection,fixture);assert.ok(c>=0);
  const {p:probs}=verifyDistribution(persisted.offers.accepted.contract,e,a,rank,await reserve(),before.history);
  assert.ok(probs[c]>0,`impossible selection ${JSON.stringify(selection)}`);
  group.n++;probs.forEach((x,j)=>group!.expected[j]+=x);group.observed[c]++;selectedCounts[c]++;
  assert.equal(persisted.active.triggered,false);
  assert.equal(persisted.active.runId,runId);
  assert.equal(Number(detail.duration_ms),q.durationMs);
  assert.equal(detail.checkpoint_ms===null?null:Number(detail.checkpoint_ms),c===0?null:10000);
  assert.equal(s.incident,null);assert.equal(s.activity.work.checkpointId,null);
  assert.equal(Date.parse(s.activity.work.nextBoundaryAt)-Date.parse(s.serverNow),10000);
  let wait=0;
  if(i%12===0){
   advance(4000);s=await req(id,'/employment');
   s=(await act(id,s,'break',control(s))).s;advance(20000);wait=20000;
   s=await req(id,'/employment');assert.equal(s.activity.work.state.progressMs,4000);
   assert.equal(s.incident,null);assert.deepEqual((await state()).active.selection,selection);
   s=(await act(id,s,'resume',control(s))).s;advance(5999);breaks++;
  }else advance(9999);
  s=await req(id,'/employment');
  assert.equal(s.activity.work.state.progressMs,9999);assert.equal(s.incident,null);
  assert.deepEqual((await state()).active.selection,selection);assert.equal((await notices(runId)).length,0);
  advance(1);await req(id,'/activity');s=await req(id,'/employment');
  let abandon=false;
  if(c!==0){
   blocked++;
   assert.equal(s.activity.work.state.phase,'awaiting_decision');
   assert.equal(s.activity.work.state.progressMs,10000);assert.ok(s.incident?.choices.length);
   assert.equal((await state()).active.triggered,true);
   assert.deepEqual((await state()).active.selection,selection);
   const n=await notices(runId);assert.equal(n.length,1);assert.equal(n[0].created_at.getTime(),startedAt+10000+wait);
   assert.equal(n[0].resolved_at,null);
   const snapshot=s.incident;
   if(!offlineProbe){advance(q.durationMs*2);offlineProbe=true;}else advance(1000);
   await req(id,'/activity');s=await req(id,'/employment');
   assert.equal(s.activity.work.state.phase,'awaiting_decision');assert.equal(s.activity.work.state.progressMs,10000);
   // Passive recovery while blocked legitimately changes action-success previews,
   // never incident identity or available actions. Compare stable metadata only.
   const stable=(incident:any)=>({description:incident.description,choices:incident.choices.map(({successPercent,...choice}:any)=>choice)});
   assert.deepEqual(stable(s.incident),stable(snapshot));assert.equal((await notices(runId)).length,1);
   assert.equal((await pool.query('SELECT 1 FROM player_character_employment_history WHERE character_id=$1 AND run_id=$2',[id,runId])).rowCount,0);
   if(!abandonedProbe&&i>=20){
    s=(await act(id,s,'abandon',{...control(s),confirmed:true})).s;abandonedProbe=true;abandon=true;
   }else{
    const choice=c===categories.length-1?(i%2?'examine':'ignore'):'safe';
    const meta=s.incident.choices.find((x:any)=>x.id===choice);assert.ok(meta);
    const chosen=await act(id,s,'choose',{...control(s),choice});
    s=chosen.s;assert.deepEqual(await req(id,'/employment',chosen.command),s);
    if(meta.durationSeconds>0){
     assert.equal(s.activity.work.state.phase,'resolving_incident');assert.equal(s.incidentFeedback,null);
     advance(meta.durationSeconds*1000);s=await req(id,'/employment');
    }
    assert.equal(s.activity.work.state.phase,'working');assert.equal(s.activity.work.state.progressMs,10000);
    assert.equal(s.incidentFeedback.durationMs,meta.durationSeconds*1000);
    assert.equal(s.incidentFeedback.correctionRequired,false);
   }
  }else{
   assert.equal(s.activity.work.state.phase,'working');assert.equal(s.incident,null);
   assert.equal((await notices(runId)).length,0);
  }
  if(!abandon){advance(q.durationMs-10000);await req(id,'/activity');s=await req(id,'/employment');}
  assert.equal(s.accepted,null);assert.equal(s.lastResult.runId,runId);
  assert.equal(s.activity.work.state.phase,abandon?'abandoned':'completed');
  const performance=s.lastResult.performance;performances[performance]=(performances[performance]??0)+1;
  const after=await state(),ordinal=before.history.completedJobs+(['excellent','satisfactory','poor'].includes(performance)?1:0);
  const expectedHistory={...before.history,completedJobs:ordinal,lastOrdinary:{...before.history.lastOrdinary}};
  if(c===categories.length-1){expectedHistory.lastDark=ordinal;expectedHistory.lastStrangeMarkings=ordinal;}
  else if(c!==0)expectedHistory.lastOrdinary[selection.id]=ordinal;
  assert.deepEqual(after.history,expectedHistory);
  assert.equal(after.active,null);
  assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_employment_history WHERE character_id=$1 AND run_id=$2',[id,runId])).rows[0].n,1);
  assert.equal((await notices(runId)).length,c===0?0:1);
  if(c!==0)assert.ok((await notices(runId))[0].resolved_at);
  assert.deepEqual((await req(id,'/employment')).lastResult,s.lastResult);
 }
 assert.equal(availability.size,equipment.length,'All generated direct configurations');
 if(contract.family==='strip-condemned-pump')assert.equal(observedTitles.size,7,'Every authored title generated by production RNG');
 if(contract.family==='morning-dressings')assert.equal(observedTitles.size,6,'Every authored dressing title generated by production RNG');
 assert.equal(runIds.size,120);assert.equal(contractIds.size,120);
 assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_employment_history WHERE character_id=$1',[id])).rows[0].n,120);
 assert.ok(blocked>0&&abandonedProbe&&offlineProbe);
 const final=await state();
 console.log('INCIDENT_LIFECYCLES '+JSON.stringify({family:contract.family,n:120,categories,selectedCounts,blocked,breaks,performances,completedJobs:final.history.completedJobs,finalHistory:final.history,groups:[...groups.values()]}));
 console.log('PASS 120 consecutive API/persistence lifecycles, actual random selection, replay, checkpoints at 9999/10000ms, breaks, offline blocking, resolution, settlement and cooldown ordinals');
 await boardEquipmentLifecycles(f,fixture);
}
