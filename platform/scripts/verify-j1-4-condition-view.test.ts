/** Display-only projection and ordering. The real game-core rules remain the authority. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CONDITION_UNITS_PER_POINT as U,recoverCondition,projectWork,startWorkState,type WorkActivityRun,type WorkPlan,type ActivityStatusSnapshot,type Condition} from '@the-pall/game-core';
import {projectCondition,acceptsActivitySnapshot,conditionMeasurement,conditionSeverity,type ConditionSample} from '../apps/web/src/lib/condition-view';
import {sampleActivityClock} from '../apps/web/src/lib/activity-clock';
const base=Date.parse('2026-01-01T00:00:00.000Z');
const iso=(ms:number)=>new Date(base+ms).toISOString();
const values={stamina:40,composure:50,fatigue:20,stress:10};
const sample=(context:ConditionSample['context']='passive',deadline:string|null=null):ConditionSample=>({values,revision:'8',sampledAt:iso(0),reconciledAt:iso(0),context,deadline});
const clock=sampleActivityClock(iso(0),200);
const snapshot=(revision='8',ms=0,activityRevision=3):ActivityStatusSnapshot=>({activity:null,activityRevision,serverNow:iso(ms),conditionSample:{...sample(),revision,sampledAt:iso(ms),reconciledAt:iso(ms)}});
const condition:Condition={stamina:40*U,composure:50*U,fatigue:20*U,stress:10*U,fatigueRemainder:0,stressRemainder:0};
const expected=(ms:number,context:'passive'|'bedRest')=>{
 const s=recoverCondition(condition,ms,context);
 return {stamina:s.stamina/U,composure:s.composure/U,fatigue:(s.fatigue+s.fatigueRemainder/4)/U,stress:(s.stress+s.stressRemainder/4)/U};
};
test('J1.4 passive display reuses canonical arithmetic without mutating the sample',()=>{
 const s=sample();
 assert.deepEqual(projectCondition(s,clock,60200),expected(60000,'passive'));
 assert.deepEqual(s.values,values);
 assert.deepEqual(projectCondition(s,clock,100),values);
});
test('J1.4 enhanced recovery cannot project beyond the confirmed deadline',()=>{
 const s=sample('bedRest',iso(30000));
 assert.deepEqual(projectCondition(s,clock,10200),expected(10000,'bedRest'));
 assert.deepEqual(projectCondition(s,clock,90200),expected(30000,'bedRest'));
});
test('J1.4 legacy rest is displayed without gradual recovery; absent data stays absent',()=>{
 assert.deepEqual(projectCondition(sample('legacyRest',iso(1000)),clock,100200),values);
 assert.equal(projectCondition(undefined,clock,100200),undefined);
});
test('J1.4 fractional condition is preserved and displayed without premature full recovery',()=>{
 const s={...sample(),values:{...values,fatigue:1/(4*U),stress:1/(4*U)}};
 const projected=projectCondition(s,clock,200)!;
 assert.equal(projected.fatigue,1/(4*U));
 assert.equal(conditionMeasurement(projected,'fatigue')?.current,0.1);
 assert.equal(conditionMeasurement({...values,stamina:99.99999},'stamina')?.current,99.9);
 assert.equal(conditionMeasurement({...values,stamina:100},'stamina')?.current,100);
 assert.equal(conditionSeverity(0),'None');
 assert.equal(conditionSeverity(25),'Mild');
 assert.equal(conditionSeverity(25.001),'Moderate');
 assert.equal(conditionSeverity(75.001),'Critical');
});
test('J1.4 stale receipts and stale activity revisions never replace a newer display',()=>{
 const previous=snapshot('9007199254740994',2000,5);
 assert.equal(acceptsActivitySnapshot(previous,snapshot('9007199254740993',3000,5)),false);
 assert.equal(acceptsActivitySnapshot(previous,snapshot('9007199254740995',1000,5)),false);
 assert.equal(acceptsActivitySnapshot(previous,snapshot('9007199254740995',3000,4)),false);
 assert.equal(acceptsActivitySnapshot(previous,{activity:null,serverNow:iso(3000)}),false);
 assert.equal(acceptsActivitySnapshot(previous,snapshot('9007199254740994',2000,5)),true);
 assert.equal(acceptsActivitySnapshot(previous,snapshot('9007199254740995',3000,6)),true);
});
test('J1.4 an old persisted cursor is not extra elapsed recovery',()=>{
 const s={...sample(),reconciledAt:iso(-900000)};
 assert.deepEqual(projectCondition(s,clock,1200),expected(1000,'passive'));
});

test('J2.5 missing work context freezes condition; timed resolution only recovers eligible pairs',()=>{
 assert.deepEqual(projectCondition(sample('productiveWork',iso(60000)),clock,30200),values);
 const resolution=sample('physical',iso(10000));
 const expectedCondition=recoverCondition(condition,10000,'physical');
 assert.deepEqual(projectCondition(resolution,clock,30200),{
  stamina:expectedCondition.stamina/U,composure:expectedCondition.composure/U,
  fatigue:(expectedCondition.fatigue+expectedCondition.fatigueRemainder/4)/U,
  stress:(expectedCondition.stress+expectedCondition.stressRemainder/4)/U
 });
});
test('J2.4 reject same-time stale work snapshots without discarding the next phase',()=>{
 const plan:WorkPlan={durationMs:180000,costs:{stamina:15*U,composure:0},context:'physical',checkpointMs:60000};
 const run:WorkActivityRun={id:'work-test',key:'work.fixture',label:'Synthetic work',
  accountingPolicy:'productive_work',startedAt:iso(0),endsAt:iso(180000),completedAt:null,abandonedAt:null,
  work:{plan,state:startWorkState(plan,base),revision:'0',checkpointId:'checkpoint',
   nextBoundaryAt:iso(60000),permittedActions:['break','abandon']}};
 const working={...snapshot(),activity:run};
 const paused:ActivityStatusSnapshot={...working,activity:{...run,endsAt:null,
  work:{...run.work,state:{...run.work.state,phase:'break'},revision:'1',nextBoundaryAt:null,permittedActions:['resume','abandon']}}};
 assert.equal(acceptsActivitySnapshot(working,paused),true);
 assert.equal(acceptsActivitySnapshot(paused,working),false);
});

test('J2.5 productive condition projects exact progressive debit and stops at the mandatory checkpoint',()=>{
 const plan:WorkPlan={durationMs:180000,costs:{stamina:15*U,composure:0},context:'physical',checkpointMs:60000};
 const state=startWorkState(plan,base);
 const run:WorkActivityRun={id:'work-live',key:'work.fixture',label:'Synthetic work',accountingPolicy:'productive_work',
  startedAt:iso(0),endsAt:iso(180000),completedAt:null,abandonedAt:null,
  work:{plan,state,revision:'0',checkpointId:'checkpoint',nextBoundaryAt:iso(60000),permittedActions:['break','abandon']}};
 const s=sample('productiveWork',iso(60000));
 for(const elapsed of [0,30000,60000,120000]){
  const projected=projectWork(plan,state,condition,base+elapsed).condition;
  assert.deepEqual(projectCondition(s,clock,200+elapsed,run),{
    stamina:projected.stamina/U,composure:projected.composure/U,
    fatigue:(projected.fatigue+projected.fatigueRemainder/4)/U,stress:(projected.stress+projected.stressRemainder/4)/U
  });
 }
 assert.deepEqual(projectCondition({...s,deadline:iso(120000)},clock,30200,run),values);
 assert.deepEqual(projectCondition({...s,sampledAt:iso(1)},clock,30200,run),values);
 assert.deepEqual(s.values,values);
});
