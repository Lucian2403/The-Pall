import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotContract} from '../dist/jobs/contract-validation.js';
import {REFERENCE_JOBS} from '../dist/jobs/reference-catalogue.js';
import {CONDITION_UNITS_PER_POINT as U} from '../dist/character/condition.js';
import {quoteEmploymentPlan,employmentIncidentDistribution,selectEmploymentIncident,employmentActionChance,resolveEmploymentOrdinary,employmentCorrection,recordIncidentFeedback,employmentWorkloadXp,employmentActionXp,employmentLearningPercent,employmentActionCost,evaluateEmploymentSettlement} from '../dist/jobs/employment-rules.js';
const condition=(fatigue=0,stress=0,stamina=100,composure=100)=>({stamina:stamina*U,composure:composure*U,fatigue:fatigue*U,stress:stress*U,fatigueRemainder:0,stressRemainder:0});
const contract=(workload='medium',demand='standard',knownFacts={})=>snapshotContract({characterId:'character',contractId:'offer',source:{channel:'board',slot:1}},{family:'coal-unloading',workload,demand,condition:demand==='careful'?'damaged':'intact',availableEquipment:['manual-carrying','wheelbarrow','handcart'],knownFacts,notice:demand==='urgent'?'coal-urgent':demand==='careful'?'coal-damaged':'coal-standard'});
const history={completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null};
const number=x=>Number(x.numerator)/Number(x.denominator);
test('ACT / REF approved Coal workload fixture and frozen condition/efficiency factors',()=>{
 const c=contract();
 const p=quoteEmploymentPlan(c,'handcart','standard',0,condition(),true);
 assert.equal(p.durationMs,180000);assert.equal(p.costs.stamina,12*U);assert.equal(p.checkpointMs,10000);
 assert.equal(quoteEmploymentPlan(c,'handcart','standard',0,condition(),false).checkpointMs,null);
 const q=quoteEmploymentPlan(c,'handcart','careful',0,condition(25),true);
 assert.equal(q.durationMs,247500);assert.equal(q.costs.stamina,9.6*U);
 assert.throws(()=>quoteEmploymentPlan(c,'basic-tools','standard',0,condition(),true),/equipment_unavailable/);
});
test('INC exact weights, suppressed mass and half-open boundaries',()=>{
 const c=contract();const d=employmentIncidentDistribution(c,'handcart','standard',0,condition(),history);
 assert.equal(d.entries.reduce((s,x)=>s+x.weight,0n),d.total);
 assert.deepEqual(d.entries.map(x=>Number(x.weight)*100/Number(d.total)),[55,40/3,40/3,40/3,5]);
 assert.equal(selectEmploymentIncident(d,0n).kind,'none');
 assert.deepEqual(selectEmploymentIncident(d,d.entries[0].weight),{kind:'ordinary',id:'torn-sack'});
 assert.deepEqual(selectEmploymentIncident(d,d.total-1n),{kind:'dark',id:'strange-markings'});
 assert.throws(()=>selectEmploymentIncident(d,d.total),/invalid_incident_draw/);
 const manual=employmentIncidentDistribution(c,'manual-carrying','standard',0,condition(),history);
 assert.equal(manual.entries[2].weight,0n);
 const cooled=employmentIncidentDistribution(c,'handcart','standard',0,condition(),{completedJobs:1,lastOrdinary:{'torn-sack':0},lastDark:0,lastStrangeMarkings:0});
 assert.equal(cooled.entries[1].weight,0n);assert.equal(cooled.entries[4].weight,0n);
 const eligible=employmentIncidentDistribution(c,'handcart','standard',0,condition(),{completedJobs:30,lastOrdinary:{'torn-sack':28},lastDark:25,lastStrangeMarkings:0});
 assert.deepEqual(eligible.entries,d.entries);
});
test('INC external weights unaffected; avoidable factors and cap',()=>{
 const c=contract();const d=employmentIncidentDistribution(c,'handcart','careful',2,condition(25),history);
 const mass=i=>Number(d.entries[i].weight)*100/Number(d.total);
 assert.equal(mass(1),40/3);assert.equal(mass(2),40/3);
 assert.ok(Math.abs(mass(3)-(40/3)*.9*.75*1.1)<1e-10);
 assert.equal(mass(4),5);
});
test('INC action metadata, Focus, attributes, failure and guaranteed correction flags',()=>{
 const [torn,cart,unstable]=REFERENCE_JOBS['coal-unloading'].incidents;
 const [safe,skilled,risky]=torn.actions, stats={STR:5,DEX:5,INT:5};
 assert.equal(number(employmentActionChance(safe,0,stats,condition(100,100,0,0))),1);
 assert.equal(number(employmentActionChance(skilled,0,stats,condition())),.75);
 assert.equal(number(employmentActionChance(skilled,0,stats,condition(100,100,0,0))),.25);
 assert.equal(number(employmentActionChance(risky,0,stats,condition(100,100,0,0))),.5);
 assert.equal(number(employmentActionChance(cart.actions[2],6,stats,condition())),.8);
 assert.equal(number(employmentActionChance(unstable.actions[2],6,{...stats,STR:20},condition())),.95);
 assert.equal(resolveEmploymentOrdinary(torn,skilled,false).correctionRequired,true);
 assert.equal(resolveEmploymentOrdinary(torn,risky,false).lossPercentagePoints,10);
 assert.equal(resolveEmploymentOrdinary(cart,cart.actions[2],false).correctionRequired,true);
 assert.equal(resolveEmploymentOrdinary(unstable,unstable.actions[2],false).lossPercentagePoints,30);
 assert.equal(resolveEmploymentOrdinary(unstable,unstable.actions[2],true).lossPercentagePoints,0);
});
test('XP approved novice exact sampling and practice floors',()=>{
 const c=contract(),[safe,skilled,risky]=c.incidentCatalogue[0].actions;
 assert.deepEqual([0,5,10,15,25,50,100].map(raw=>number(employmentWorkloadXp(c,180000,180000,raw))),[600,400,300,200,100,100,100]);
 assert.equal(number(employmentWorkloadXp(c,90000,180000,5)),200);
 assert.equal(number(employmentActionXp(safe,0,true)),25);
 assert.equal(number(employmentActionXp(skilled,5,false)),37.5);
 assert.equal(number(employmentActionXp(risky,0,true)),0);
});
test('SET all outcomes, usable fraction and exact deadline boundaries',()=>{
 const c=contract(), evalAt=(p,elapsed,loss=0,abandoned=false)=>evaluateEmploymentSettlement(c,p,180000,elapsed,loss,abandoned);
 assert.deepEqual(evalAt(180000,225000),{performance:'excellent',coins:33,usableWork:{numerator:'1',denominator:'1'}});
 assert.equal(evalAt(180000,240001).performance,'satisfactory');
 assert.equal(evalAt(180000,240001,10).coins,24);
 assert.equal(evalAt(180000,240001,30).coins,11);
 assert.equal(evalAt(90000,100000).coins,8);
 assert.equal(evalAt(90000,100000,0,true).coins,0);
 const urgent=contract('medium','urgent',{shiftDeadlineRepresented:true});
 assert.equal(evaluateEmploymentSettlement(urgent,180000,180000,192000,0,false).performance,'excellent');
 assert.equal(evaluateEmploymentSettlement(urgent,180000,180000,300000,0,false).performance,'satisfactory');
 assert.equal(evaluateEmploymentSettlement(urgent,180000,180000,300001,0,false).performance,'poor');
 assert.equal(evaluateEmploymentSettlement(urgent,180000,180000,375000,0,false).performance,'poor');
 assert.equal(evaluateEmploymentSettlement(urgent,180000,180000,375001,0,false).performance,'failed');
 const careful=contract('large','careful',{knownTornSacks:true});
 assert.equal(evaluateEmploymentSettlement(careful,360000,360000,900000,30,false).coins,14);
 assert.equal(evaluateEmploymentSettlement(careful,360000,360000,900000,0,false).performance,'excellent');
});

 test('Coal exact reference efficiency and medium safe-resolution settlement fixture',()=>{
 const c=contract(),p=quoteEmploymentPlan(c,'handcart','careful',20,condition(25),true);
 assert.equal(p.durationMs,232650);assert.equal(p.costs.stamina,9024*U/1000);
 const base=quoteEmploymentPlan(c,'handcart','standard',0,condition(),true);
 assert.equal(base.durationMs+45000,225000);assert.equal(base.costs.stamina+2*U,14*U);
 assert.equal(evaluateEmploymentSettlement(c,base.durationMs,base.durationMs,225000,0,false).coins,33);
 assert.equal(number(employmentWorkloadXp(c,base.durationMs,base.durationMs,0)),600);
 assert.equal(number(employmentActionXp(c.incidentCatalogue[0].actions[0],0,true)),25);
 });


test('incident feedback describes successful actions across all authored professions and preserves failure consequences',()=>{
 for(const definition of Object.values(REFERENCE_JOBS))for(const incident of definition.incidents)for(const action of incident.actions){
  const success=resolveEmploymentOrdinary(incident,action,true);
  if(incident.narration)assert.equal(success.description,action.profile==='safe'?incident.narration.safe:incident.narration[action.profile].success);
  else assert.match(success.description,/^You successfully .+\.$/);
  assert.equal(success.lossPercentagePoints,0);
  assert.equal(success.correctionRequired,false);
  if(action.profile!=='safe'){
   const failed=resolveEmploymentOrdinary(incident,action,false);
   assert.equal(failed.description,incident.narration?incident.narration[action.profile].failure:action.profile==='skilled'?incident.skilledFailure.description:incident.riskyFailure.description);
   assert.equal(failed.correctionRequired,(action.profile==='skilled'?incident.skilledFailure:incident.riskyFailure).correctionRequired);
  }
 }
});
test('incident feedback records actual reserve consumption, cumulative correction and legacy gaps',()=>{
 const outcome={description:'Repacking required',lossPercentagePoints:10,correctionRequired:true,corrected:false};
 const first=recordIncidentFeedback(outcome,{durationMs:25000,costs:{stamina:5*U,composure:0}},condition(0,0,3,100));
 assert.deepEqual(first.spent,{stamina:3*U,composure:0});
 assert.deepEqual(first.unmet,{stamina:2*U,composure:0});
 const correction={...outcome,description:'Correction complete.',correctionRequired:false,corrected:true};
 const action={durationMs:45000,costs:{stamina:0,composure:2*U}};
 const final=recordIncidentFeedback(correction,action,condition(),first);
 assert.equal(final.durationMs,70000);
 assert.deepEqual(final.spent,{stamina:3*U,composure:2*U});
 assert.deepEqual(final.unmet,first.unmet);
 assert.equal(final.lossPercentagePoints,10);
 assert.equal(final.completeTotal,true);
 assert.equal(recordIncidentFeedback(correction,action,condition()).completeTotal,false);
 const ignored=recordIncidentFeedback({...outcome,description:'You ignore the markings.',lossPercentagePoints:0,correctionRequired:false},{durationMs:0,costs:{stamina:0,composure:0}},condition());
 assert.equal(ignored.durationMs,0);assert.deepEqual(ignored.spent,{stamina:0,composure:0});
});

test('ACT/INC short checkpoint and efficiency boundary fixtures (synthetic terms only)',()=>{
 const c=contract(),base=quoteEmploymentPlan(c,'manual-carrying','standard',0,condition(),false);
 for(const [raw,factor] of [[0,1],[20,.94],[100,.70]]){
  const p=quoteEmploymentPlan(c,'manual-carrying','standard',raw,condition(),true);
  assert.equal(p.durationMs,Math.ceil(base.durationMs*factor-1e-7));
  assert.equal(p.costs.stamina,Math.round(base.costs.stamina*factor));
 }
 const gated={...c,requirements:{...c.requirements,minimumMajor:15}};
 assert.equal(quoteEmploymentPlan(gated,'manual-carrying','standard',0,condition(),true).durationMs,base.durationMs);
 // Keep production catalogue unchanged: synthetic 8/10/11-second unit fixtures.
 for(const [seconds,threshold] of [[8,4000],[10,5000],[11,10000]]){
  const p=quoteEmploymentPlan({...c,baseDurationSeconds:seconds},'manual-carrying','standard',0,condition(),true);
  assert.equal(p.durationMs,seconds*1000);assert.equal(p.checkpointMs,threshold);assert.ok(threshold<p.durationMs);
 }
});
test('INC approved worked example and actual cap overflow, dark unchanged',()=>{
 const c=contract();
 const fixture=(external,avoidable)=>({...c,incidentCatalogue:[
  {...c.incidentCatalogue[0],baseWeight:{numerator:external,denominator:1}},
  {...c.incidentCatalogue[2],baseWeight:{numerator:avoidable,denominator:1}}
 ]});
 const mass=d=>d.entries.map(x=>Number(x.weight)*100/Number(d.total));
 const example=mass(employmentIncidentDistribution(fixture(20,20),'manual-carrying','careful',2,condition(25),history));
 for(const [i,value] of [60.15,20,14.85,5].entries())assert.ok(Math.abs(example[i]-value)<1e-10);
 const capped=employmentIncidentDistribution(fixture(35,55),'manual-carrying','rushed',0,condition(100),history);
 assert.deepEqual(mass(capped),[15,35,45,5]);assert.equal(capped.entries.reduce((s,x)=>s+x.weight,0n),capped.total);
 assert.ok(capped.entries.every(x=>x.weight>=0n));
});
test('INC dark cooldowns independently enforce global five and same-family thirty completed jobs',()=>{
 const c=contract();
 const dark=(jobs,lastDark,lastStrangeMarkings)=>employmentIncidentDistribution(c,'handcart','rushed',0,condition(),{completedJobs:jobs,lastOrdinary:{},lastDark,lastStrangeMarkings}).entries.at(-1).weight;
 assert.equal(dark(30,26,0),0n);assert.ok(dark(30,25,0)>0n);
 assert.equal(dark(29,24,0),0n);assert.ok(dark(30,25,0)>0n);
 assert.ok(dark(5,0,null)>0n);assert.equal(dark(4,0,null),0n);
});
test('INC Coal Focus anchors, attribute isolation, ceilings and profile costs',()=>{
 const stats={STR:5,DEX:5,INT:5};
 for(const incident of contract().incidentCatalogue)for(const action of incident.actions){
  const chance=(rank,attributes,c)=>100*number(employmentActionChance(action,rank,attributes,c));
  // Exact independent Focus samples: 100, 80, 72, 50, 20, 10 (valid-condition minimum).
  const exact=[condition(),condition(100,0),condition(25,20,80,50),condition(100,100),condition(100,100,100,0),condition(100,100,0,0)];
  const focus=[100,80,72,50,20,10];
  for(let i=0;i<exact.length;i++){
   const penalty=focus[i]>=20?(100-focus[i])/2:60-focus[i];
   const want=action.profile==='safe'?100:Math.max(0,Math.min(action.ceilingPercent,action.baseSuccessPercent-(action.focus?penalty:0)));
   assert.ok(Math.abs(chance(0,stats,exact[i])-want)<1e-8);
  }
  const below={STR:3,DEX:3,INT:3};
  assert.equal(chance(0,below,condition()),chance(0,stats,condition()));
  const high={...stats};if(action.attribute)high[action.attribute]=50;
  assert.equal(chance(6,high,condition()),Math.min(action.ceilingPercent,action.profile==='safe'?100:action.baseSuccessPercent+30+(action.attribute?135:0)));
  const cost=employmentActionCost(action);
  assert.equal(cost.durationMs,action.durationSeconds*1000);assert.equal(cost.costs.stamina+cost.costs.composure,action.costPoints*U);
 }
});
test('XP independent relative learning anchors and interpolation',()=>{
 for(const [d,expected] of [[-5,1.5],[-4,1.4],[-3,1.3],[-2,1.2],[-1,1.1],[0,1],[2,.9],[5,.75],[7,.65],[10,.5],[15,.375],[20,.25],[30,.25],[100,.25]]){
  const recommended=d<0?5:0;
  assert.ok(Math.abs(number(employmentLearningPercent(recommended+d,recommended))-expected)<1e-10);
 }
});
test('SET usable fraction exact boundaries and overdue cannot improve worse outcome',()=>{
 const c=contract(),p=180000;
 // Incomplete progress or a deadline-only failure uses the same failed wage formula.
 for(const [progress,loss,wage] of [[p,0,15],[p/2,0,8],[0,0,0],[p*3/4,0,11],[p/2,100,0]]){
  const urgent={...c,objectives:{...c.objectives,deadlineSeconds:1,poorOverrunThroughSeconds:2}};
  const result=evaluateEmploymentSettlement(urgent,progress,p,3000,loss,false);
  assert.equal(result.performance,'failed');assert.equal(result.coins,wage);
 }
 const urgent=contract('medium','urgent',{shiftDeadlineRepresented:true});
 assert.equal(evaluateEmploymentSettlement(urgent,p,p,375001,10,false).performance,'failed');
 assert.equal(evaluateEmploymentSettlement(urgent,p,p,375001,30,true).performance,'abandoned');
});

test('INC all approved action metadata and outcome chance ceilings, with no extra condition cost',()=>{
 for(const def of Object.values(REFERENCE_JOBS))for(const incident of def.incidents)for(const action of incident.actions){
  const stats={STR:5,DEX:5,INT:5},low={STR:3,DEX:3,INT:3};
  assert.equal(number(employmentActionChance(action,0,low,condition())),number(employmentActionChance(action,0,stats,condition())));
  for(const attribute of Object.keys(stats)){
   const raised={...stats,[attribute]:8};
   const base=action.baseSuccessPercent;
   const want=action.profile==='safe'?100:Math.min(action.ceilingPercent,base+(action.attribute===attribute?9:0));
   assert.ok(Math.abs(100*number(employmentActionChance(action,0,raised,condition()))-want)<1e-8);
  }
  const high={STR:100,DEX:100,INT:100};
  const max=action.profile==='safe'?100:Math.min(action.ceilingPercent,action.baseSuccessPercent+30+(action.attribute?285:0));
  assert.ok(Math.abs(100*number(employmentActionChance(action,6,high,condition()))-max)<1e-8);
  const costs=employmentActionCost(action);
  assert.equal(costs.durationMs,action.durationSeconds*1000);
  assert.equal(costs.costs.stamina+costs.costs.composure,action.costPoints*U);
  if(action.profile==='skilled')assert.equal(resolveEmploymentOrdinary(incident,action,false).correctionRequired,true);
  assert.equal(number(employmentActionXp(action,action.recommendedMajor,true)),action.basePracticeXp);
  assert.equal(number(employmentActionXp(action,action.recommendedMajor,false)),action.basePracticeXp*.75);
 }
});

test('Pump objective predicates, approved equipment and distinct guaranteed correction',()=>{
 const c=snapshotContract({characterId:'owner',contractId:'pump',source:{channel:'board',slot:2}},{family:'steam-pump-maintenance',workload:'medium',demand:'urgent',condition:'pressure-leak',availableEquipment:['basic-tools','maintenance-toolkit'],knownFacts:{reportedPressureLeak:true},notice:'pump-leak'});
 const basic=quoteEmploymentPlan(c,'basic-tools','standard',0,condition(),true);
 const kit=quoteEmploymentPlan(c,'maintenance-toolkit','standard',0,condition(),true);
 assert.equal(basic.durationMs,360000);assert.equal(basic.costs.stamina,15*U);
 assert.equal(kit.durationMs,288000);assert.equal(kit.costs.stamina,11.25*U);
 const at=(ms,loss=0,abandoned=false)=>evaluateEmploymentSettlement(c,288000,288000,ms,loss,abandoned);
 assert.equal(at(288000).performance,'excellent');
 assert.equal(at(450000).performance,'satisfactory');
 assert.equal(at(450001).performance,'poor');
 assert.equal(at(562501).performance,'failed');
 assert.deepEqual(at(288000,100),{performance:'failed',coins:0,usableWork:{numerator:'0',denominator:'1'}});
 assert.equal(at(288000,0,true).coins,0);
 const valve=c.incidentCatalogue[0];
 assert.equal(employmentCorrection(valve,'skilled').label,'Request assistance');
 assert.deepEqual(employmentCorrection(valve,'risky'),{label:'Repair valve',description:'The damaged valve has been repaired and is working properly again.'});
 assert.equal(employmentCorrection(c.incidentCatalogue[1],'risky').label,'Request replacement');
});

test('Records Composure resource, approved duration/cost fixture, corrections, objectives and outcomes',()=>{
 const c=snapshotContract({characterId:'owner',contractId:'records',source:{channel:'board',slot:3}},
  {family:'checking-delivery-records',workload:'medium',demand:'careful',condition:'complete',
   availableEquipment:['basic-records','complete-reference-ledger'],knownFacts:{ledgerComparison:true},notice:'records-standard'});
 assert.equal(c.employerName,'Ruth Porter');assert.equal(c.resource,'composure');
 const standard=quoteEmploymentPlan(c,'basic-records','standard',0,condition(),true);
 assert.equal(standard.durationMs,300000);assert.equal(standard.costs.stamina,0);assert.equal(standard.costs.composure,25*U);
 const ledger=quoteEmploymentPlan(c,'complete-reference-ledger','careful',30,condition(0,40),true);
 assert.equal(ledger.durationMs,316680);assert.equal(ledger.costs.composure,14.56*U);
 assert.equal(ledger.costs.stamina,0);assert.equal(ledger.context,'mental');
 assert.equal(ledger.checkpointMs,10000);
 const d=employmentIncidentDistribution(c,'complete-reference-ledger','standard',0,condition(),history);
 assert.deepEqual(d.entries.map(e=>Number(e.weight)*100/Number(d.total)),[55,10,10,10,10,5]);
 const descriptions=[
  ['The clerk confirms the delivery, and you complete the entry.',10,'poor'],
  ["With the clerk's help, you sort out the invoices and correct the records.",30,'failed'],
  ['You receive the results of the recount and enter the correct quantity.',30,'failed'],
  ['You go through the entire entry again, find the mistake and correct it.',10,'poor']
 ];
 for(const [i,incident] of c.incidentCatalogue.entries()){
  const [copy,loss,status]=descriptions[i];
  assert.equal(employmentCorrection(incident,'skilled').description,copy);
  const safe=incident.actions[0];assert.equal(resolveEmploymentOrdinary(incident,safe,true).description,incident.narration.safe);
  assert.equal(employmentActionCost(safe).costs.composure,2*U);
  assert.equal(employmentActionCost(safe).costs.stamina,0);
  for(const profile of ['skilled','risky'])for(const success of [true,false]){
   const action=incident.actions.find(a=>a.profile===profile);
   const result=resolveEmploymentOrdinary(incident,action,success);
   assert.equal(result.description,incident.narration[profile][success?'success':'failure']);
   assert.equal(result.correctionRequired,!success&&profile==='skilled');
   if(!success&&profile==='risky'){
    assert.equal(result.lossPercentagePoints,loss);
    assert.equal(evaluateEmploymentSettlement(c,ledger.durationMs,ledger.durationMs,0,loss,false).performance,status);
   }
  }
 }
 const satisfactory=evaluateEmploymentSettlement(c,ledger.durationMs,ledger.durationMs,1_000_000,0,false);
 assert.equal(satisfactory.performance,'excellent'); // Careful quality bonus is non-temporal.
 assert.equal(evaluateEmploymentSettlement(c,ledger.durationMs,ledger.durationMs,1_000_000,10,false).performance,'poor');
 const failed=evaluateEmploymentSettlement(c,ledger.durationMs,ledger.durationMs,1_000_000,30,false);
 assert.equal(failed.performance,'failed');assert.equal(failed.coins,12); // 33 * .5 * .7 rounds to 12.
});
