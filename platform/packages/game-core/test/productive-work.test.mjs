import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONDITION_UNITS_PER_POINT as U, MAX_CONDITION_UNITS as MAX,
  recoverCondition,continuousOverexertion,applyImmediateCost,
  commitWorkPlan,cumulativeWorkDebit,applyProductiveWork,validateWorkPlan,
  startWorkState,validateWorkState,advanceWork,transitionWork,nextWorkBoundary,projectWork
} from '../dist/index.js';

const condition=(stamina=100,composure=100,fatigue=0,stress=0)=>({
  stamina:stamina*U,composure:composure*U,fatigue:fatigue*U,stress:stress*U,
  fatigueRemainder:0,stressRemainder:0
});
const plan=(durationMs=180000,stamina=15*U,composure=0,context='physical',checkpointMs=null)=>
  ({durationMs,costs:{stamina,composure},context,checkpointMs});

/** Deliberately slow, independent start-of-ms oracle. Only tests use this. */
function reference(initial,p,from,to){
 let c={...initial};
 for(let i=from;i<to;i++){
  c=recoverCondition(c,1,p.context);
  for(const reserve of ['stamina','composure']){
   if((reserve==='stamina'&&p.context==='mental')||(reserve==='composure'&&p.context==='physical'))continue;
   const debit=Number(BigInt(p.costs[reserve])*BigInt(i+1)/BigInt(p.durationMs)-
     BigInt(p.costs[reserve])*BigInt(i)/BigInt(p.durationMs));
   c={...continuousOverexertion(c,reserve,[{reserveUnits:c[reserve],elapsedMs:1}]),
     [reserve]:Math.max(0,c[reserve]-debit)};
  }
 }
 return c;
}

test('J2.1 P04: approved Coal base workloads debit exact totals and recover only the opposite pair',()=>{
 for(const [duration,cost] of [[180000,15],[240000,20],[360000,30]]){
  const p=plan(duration,cost*U);
  const c=applyProductiveWork(condition(100,20,5,20),p,0,duration);
  assert.equal(c.stamina,(100-cost)*U);
  assert.equal(c.fatigue,5*U);
  assert.equal(c.composure,20*U+duration*70);
  assert.equal(c.stress,20*U-duration*42);
  assert.equal(cumulativeWorkDebit(cost*U,duration,duration),cost*U);
 }
});
test('J2.1 P05: exact boundaries at 20 and zero use start-of-ms classification',()=>{
 const p=plan(4,4);
 const c=applyProductiveWork({...condition(),stamina:20*U+1},p,0,4);
 assert.equal(c.stamina,20*U-3);
 assert.equal(c.fatigue,3*42);
 const depleted=applyProductiveWork({...condition(),stamina:1,fatigueRemainder:3},p,0,4);
 assert.equal(depleted.stamina,0);
 assert.equal(depleted.fatigue,42+3*105);
 assert.equal(depleted.fatigueRemainder,3);
 const zeroCost=applyProductiveWork(condition(0,100),plan(60000,0),0,60000);
 assert.equal(zeroCost.fatigue,5*U);
});
test('J2.1 P05/P06: analytical segments match independent per-ms oracle and split requests',()=>{
 let seed=123456789;
 const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 const reserves=[0,1,U,20*U-1,20*U,20*U+1,21*U,MAX];
 for(let k=0;k<400;k++){
  const duration=1+random(211);
  const context=['physical','mental','combined'][random(3)];
  const p=plan(duration,context==='mental'?0:random(60*U),context==='physical'?0:random(60*U),context);
  const c={...condition(),stamina:reserves[random(reserves.length)],composure:reserves[random(reserves.length)],
    fatigue:random(MAX+1),stress:random(MAX+1),fatigueRemainder:random(4),stressRemainder:random(4)};
  if(c.fatigue===MAX)c.fatigueRemainder=0;
  if(c.stress===MAX)c.stressRemainder=0;
  const from=random(duration),to=from+random(duration-from+1),mid=from+random(to-from+1);
  const actual=applyProductiveWork(c,p,from,to);
  assert.deepEqual(actual,reference(c,p,from,to),JSON.stringify({p,c,from,to}));
  assert.deepEqual(applyProductiveWork(applyProductiveWork(c,p,from,mid),p,mid,to),actual);
 }
});
test('J2.1 P04: nondivisible debit, break recovery and discarded unmet cost',()=>{
 const p=plan(7,10);
 assert.deepEqual(Array.from({length:8},(_,i)=>cumulativeWorkDebit(10,i,7)),[0,1,2,4,5,7,8,10]);
 let c=applyProductiveWork({...condition(),stamina:0},p,0,3);
 assert.equal(c.stamina,0);
 c=recoverCondition(c,1,'passive');
 assert.equal(c.stamina,70);
 c=applyProductiveWork(c,p,3,7);
 assert.equal(c.stamina,64,'Past unmet debit is not carried forward');
});
test('J2.1 P05: huge elapsed and debit products are bounded and exact',()=>{
 const duration=Number.MAX_SAFE_INTEGER,cost=duration-1;
 assert.equal(cumulativeWorkDebit(cost,duration,duration),cost);
 assert.equal(cumulativeWorkDebit(cost,duration-1,duration),cost-1);
 const c=applyProductiveWork(condition(),plan(duration,cost),0,duration);
 assert.equal(c.stamina,0);assert.equal(c.fatigue,MAX);assert.equal(c.fatigueRemainder,0);
 assert.equal(c.composure,MAX);
});
test('J2.1 P07: freeze single-condition duration, exact ceil, no cost modifier or combined stacking',()=>{
 const base=plan(),committed=commitWorkPlan(base,condition(100,100,25,100));
 assert.equal(committed.durationMs,198000);assert.deepEqual(committed.costs,base.costs);
 assert.equal(base.durationMs,180000);
 assert.ok(Object.isFrozen(committed)&&Object.isFrozen(committed.costs));
 assert.equal(commitWorkPlan(plan(180000,0,15*U,'mental'),condition(100,100,100,25)).durationMs,198000);
 assert.equal(commitWorkPlan(plan(180000,1,1,'combined'),condition(100,100,100,100)).durationMs,180000);
 assert.equal(commitWorkPlan(plan(1,1),{...condition(),fatigueRemainder:1}).durationMs,2);
 assert.equal(commitWorkPlan(base,condition(100,100,100)).durationMs,252000);
});
test('J2.1 P02: 60s work + 300s break + 120s work completes at 480s',()=>{
 const p=plan(),c=condition(60,100,0,0);
 let r=transitionWork(p,startWorkState(p,0),c,60000,{kind:'break'});
 assert.equal(r.state.progressMs,60000);assert.equal(r.condition.stamina,55*U);
 assert.equal(nextWorkBoundary(p,r.state),null);
 r=advanceWork(p,r.state,r.condition,360000);
 assert.equal(r.state.phase,'break');assert.equal(r.state.progressMs,60000);
 assert.equal(r.condition.stamina,55*U+300000*70);
 r=transitionWork(p,r.state,r.condition,360000,{kind:'resume'});
 assert.equal(nextWorkBoundary(p,r.state),480000);
 r=advanceWork(p,r.state,r.condition,480000);
 assert.equal(r.state.phase,'completed');assert.equal(r.state.terminalAtMs,480000);
 assert.equal(r.state.progressMs,180000);
 assert.equal(r.condition.stamina,45*U+300000*70);
});
test('J2.1 P02: offline stops at mandatory checkpoint; waiting never consumes or resumes work',()=>{
 const p=plan(180000,15*U,0,'physical',60000),c=condition(60,30,0,10),s=startWorkState(p,1000);
 const once=advanceWork(p,s,c,301000);
 const atPrompt=advanceWork(p,s,c,61000);
 const split=advanceWork(p,atPrompt.state,atPrompt.condition,301000);
 assert.deepEqual(once,split);assert.equal(once.state.phase,'awaiting_decision');
 assert.equal(once.state.progressMs,60000);assert.equal(nextWorkBoundary(p,once.state),null);
 assert.equal(once.condition.stamina,55*U+240000*70);
 for(const kind of ['break','resume'])assert.throws(()=>transitionWork(p,once.state,once.condition,301000,{kind}),/invalid_work_transition/);
});
test('J2.1 P06: timed immediate incident costs exactly once, never continuous harm for same effect',()=>{
 const p=plan(180000,0,0,'physical',1000);
 let r=advanceWork(p,startWorkState(p,0),condition(0,0),1000);
 const before=r.condition;
 const action={kind:'resolve',durationMs:60000,context:'physical',costs:{stamina:2*U,composure:0}};
 r=transitionWork(p,r.state,r.condition,1000,action);
 assert.equal(r.state.phase,'resolving_incident');
 assert.deepEqual(r.condition,applyImmediateCost(before,'stamina',2*U));
 assert.throws(()=>transitionWork(p,r.state,r.condition,1000,action),/invalid_work_transition/);
 const after=advanceWork(p,r.state,r.condition,61000);
 assert.equal(after.state.phase,'working');assert.equal(after.state.progressMs,1000);
 assert.equal(after.condition.fatigue,r.condition.fatigue,'No second harm charge during timed resolution');
 assert.equal(after.condition.composure,r.condition.composure+60000*70);
 const offline=advanceWork(p,r.state,r.condition,300000);
 const split=advanceWork(p,after.state,after.condition,300000);
 assert.deepEqual(offline,split);assert.equal(offline.state.terminalAtMs,240000);
});
test('J2.1 P02: instant resolution, abandonment, completion precedence and no refunds',()=>{
 const p=plan(100,100,0,'physical',25);
 let r=advanceWork(p,startWorkState(p,0),condition(),25);
 r=transitionWork(p,r.state,r.condition,25,{kind:'resolve',durationMs:0,context:'passive',costs:{stamina:0,composure:0}});
 assert.equal(r.state.phase,'working');assert.equal(r.state.progressMs,25);
 const stopped=transitionWork(p,r.state,r.condition,50,{kind:'abandon',confirmed:true});
 assert.equal(stopped.state.phase,'abandoned');assert.equal(stopped.state.progressMs,50);
 assert.equal(stopped.condition.stamina,MAX-50);
 assert.equal(stopped.state.terminalAtMs,50);
 assert.throws(()=>transitionWork(p,r.state,r.condition,50,{kind:'abandon',confirmed:false}),/invalid_work_transition/);
 const won=transitionWork(p,r.state,r.condition,100,{kind:'abandon',confirmed:true});
 assert.equal(won.state.phase,'completed');
 assert.equal(won.condition.stamina,MAX-100);
});
test('J2.1 P11: projection caps at checkpoint or completion without changing authoritative state',()=>{
 const p=plan(1000,100,0,'physical',100),s=startWorkState(p,1000),c=condition();
 const before=structuredClone({s,c});
 const display=projectWork(p,s,c,999999);
 assert.equal(display.progressMs,100);assert.equal(display.remainingMs,900);
 assert.equal(display.nextBoundaryAtMs,1100);assert.equal(display.condition.stamina,MAX-10);
 assert.deepEqual({s,c},before);assert.equal(s.phase,'working');
 assert.deepEqual(advanceWork(p,s,c,999),{state:s,condition:c});
 const complete=advanceWork(plan(10,10),startWorkState(plan(10,10),0),c,11);
 assert.equal(complete.state.terminalAtMs,10);assert.equal(complete.condition.stamina,MAX);
});
test('J2.1 validation: reject invalid plans, intervals, states and incompatible resolution costs',()=>{
 for(const p of [plan(0),plan(1.5),plan(10,-1),plan(10,1,1,'physical'),plan(10,1,0,'invalid'),
   plan(100,1,0,'physical',0),plan(100,1,0,'physical',100),plan(200000,1,0,'physical',120001)])
   assert.throws(()=>validateWorkPlan(p));
 const p=plan(100,100,0,'physical',25),s=startWorkState(p,0);
 assert.throws(()=>applyProductiveWork(condition(),p,5,4));
 assert.throws(()=>applyProductiveWork(condition(),p,0,101));
 assert.throws(()=>validateWorkState(p,{...s,progressMs:26}));
 assert.throws(()=>validateWorkState(p,{...s,phase:'completed'}));
 assert.throws(()=>commitWorkPlan(plan(Number.MAX_SAFE_INTEGER,1),condition(100,100,100)),/work_integer_overflow/);
 const r=advanceWork(p,s,condition(),25);
 assert.throws(()=>transitionWork(p,r.state,r.condition,25,{kind:'resolve',durationMs:0,context:'passive',costs:{stamina:1,composure:0}}));
});
