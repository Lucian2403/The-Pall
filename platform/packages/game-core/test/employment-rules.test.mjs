import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotContract} from '../dist/jobs/contract-validation.js';
import {REFERENCE_JOBS} from '../dist/jobs/reference-catalogue.js';
import {CONDITION_UNITS_PER_POINT as U} from '../dist/character/condition.js';
import {quoteEmploymentPlan,employmentIncidentDistribution,selectEmploymentIncident,employmentActionChance,resolveEmploymentOrdinary,recordIncidentFeedback,employmentWorkloadXp,employmentActionXp,evaluateCoalSettlement} from '../dist/jobs/employment-rules.js';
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
 const c=contract(), evalAt=(p,elapsed,loss=0,abandoned=false)=>evaluateCoalSettlement(c,p,180000,elapsed,loss,abandoned);
 assert.deepEqual(evalAt(180000,225000),{performance:'excellent',coins:33,usableWork:{numerator:'1',denominator:'1'}});
 assert.equal(evalAt(180000,240001).performance,'satisfactory');
 assert.equal(evalAt(180000,240001,10).coins,24);
 assert.equal(evalAt(180000,240001,30).coins,11);
 assert.equal(evalAt(90000,100000).coins,8);
 assert.equal(evalAt(90000,100000,0,true).coins,0);
 const urgent=contract('medium','urgent',{shiftDeadlineRepresented:true});
 assert.equal(evaluateCoalSettlement(urgent,180000,180000,192000,0,false).performance,'excellent');
 assert.equal(evaluateCoalSettlement(urgent,180000,180000,300000,0,false).performance,'satisfactory');
 assert.equal(evaluateCoalSettlement(urgent,180000,180000,300001,0,false).performance,'poor');
 assert.equal(evaluateCoalSettlement(urgent,180000,180000,375000,0,false).performance,'poor');
 assert.equal(evaluateCoalSettlement(urgent,180000,180000,375001,0,false).performance,'failed');
 const careful=contract('large','careful',{knownTornSacks:true});
 assert.equal(evaluateCoalSettlement(careful,360000,360000,900000,30,false).coins,14);
 assert.equal(evaluateCoalSettlement(careful,360000,360000,900000,0,false).performance,'excellent');
});

 test('Coal exact reference efficiency and medium safe-resolution settlement fixture',()=>{
 const c=contract(),p=quoteEmploymentPlan(c,'handcart','careful',20,condition(25),true);
 assert.equal(p.durationMs,232650);assert.equal(p.costs.stamina,9024*U/1000);
 const base=quoteEmploymentPlan(c,'handcart','standard',0,condition(),true);
 assert.equal(base.durationMs+45000,225000);assert.equal(base.costs.stamina+2*U,14*U);
 assert.equal(evaluateCoalSettlement(c,base.durationMs,base.durationMs,225000,0,false).coins,33);
 assert.equal(number(employmentWorkloadXp(c,base.durationMs,base.durationMs,0)),600);
 assert.equal(number(employmentActionXp(c.incidentCatalogue[0].actions[0],0,true)),25);
 });


test('incident feedback describes successful actions across all authored professions and preserves failure consequences',()=>{
 for(const definition of Object.values(REFERENCE_JOBS))for(const incident of definition.incidents)for(const action of incident.actions){
  const success=resolveEmploymentOrdinary(incident,action,true);
  assert.match(success.description,/^You successfully .+\.$/);
  assert.equal(success.lossPercentagePoints,0);
  assert.equal(success.correctionRequired,false);
  if(action.profile!=='safe'){
   const failed=resolveEmploymentOrdinary(incident,action,false);
   assert.equal(failed.description,action.profile==='skilled'?incident.skilledFailure.description:incident.riskyFailure.description);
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
