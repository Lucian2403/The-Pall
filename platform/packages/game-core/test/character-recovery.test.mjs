import test from 'node:test';
import assert from 'node:assert/strict';
import {
  minimumHealthToAct,healthEligibility,clinicTreatmentCost,restHealthGain,healthRestMs,restMinutes,nextHealthTickMs,statusDeadline,
  HEALTH_REGEN_MS_PER_POINT,HEALTH_RESTRICTED_ACTIVITIES,
} from '../dist/index.js';

const MIN=60_000;

test('minimum Health to begin employment, crafting or combat is 15% of maximum, rounded up',()=>{
  assert.equal(minimumHealthToAct(50),8);          // the approved example: 7.5 rounds up
  assert.equal(minimumHealthToAct(100),15);
  assert.equal(minimumHealthToAct(60),9);
  assert.equal(minimumHealthToAct(1),1);
  assert.equal(minimumHealthToAct(0),0);
  assert.deepEqual([...HEALTH_RESTRICTED_ACTIVITIES],['employment','crafting','combat']);
});

test('eligibility is false immediately below the threshold and true at it, with a reason only when blocked',()=>{
  const below=healthEligibility(7,50),at=healthEligibility(8,50),above=healthEligibility(50,50);
  assert.deepEqual([below.ok,at.ok,above.ok],[false,true,true]);
  assert.equal(below.required,8);
  assert.match(below.reason,/at least 8 Health \(15% of 50\)/);
  assert.match(below.reason,/You have 7/);
  assert.equal(at.reason,null);
  assert.equal(healthEligibility(0,50).ok,false);
  assert.throws(()=>healthEligibility(-1,50),/invalid_current_health/);
  assert.throws(()=>healthEligibility(1.5,50),/invalid_current_health/);
});

test('clinic price is ceil(missing Health / 5) + 2 per injury, all benefits included',()=>{
  const cases=[
    [0,0,0],[1,0,1],[5,0,1],[6,0,2],[10,0,2],[11,0,3],[50,0,10],[49,0,10],
    [50,1,12],[50,3,16],[0,2,4],[23,2,9],[100,0,20],
  ];
  for(const [missing,injuries,cost] of cases)assert.equal(clinicTreatmentCost(missing,injuries),cost,`${missing}/${injuries}`);
  assert.throws(()=>clinicTreatmentCost(-1,0),/invalid_missing_health/);
  assert.throws(()=>clinicTreatmentCost(5,-1),/invalid_injury_count/);
});

test('Rest regenerates 1 Health per whole minute, never above maximum, never while bleeding',()=>{
  assert.equal(HEALTH_REGEN_MS_PER_POINT,MIN);
  const base={startMs:1_000_000,current:20,maximum:50,bleeding:false};
  const gain=(fromMin,untilMin,extra={})=>restHealthGain({...base,fromMs:base.startMs+fromMin*MIN,untilMs:base.startMs+untilMin*MIN,...extra});
  assert.equal(gain(0,0.99),0);                    // a partial minute grants nothing yet
  assert.equal(gain(0,1),1);
  assert.equal(gain(0,10),10);
  assert.equal(gain(0,10.5)+gain(10.5,11),gain(0,11));   // exact however often the run is reconciled
  const steps=[0,0.4,1.7,2.2,9.9,10,17.3,25];
  let total=0;for(let i=1;i<steps.length;i++)total+=gain(steps[i-1],steps[i]);
  assert.equal(total,25);
  assert.equal(gain(0,45),30);                     // capped at maximum (30 missing)
  assert.equal(gain(0,10,{bleeding:true}),0);      // active bleeding prevents regeneration
  assert.equal(gain(0,10,{current:50}),0);
  assert.equal(gain(5,5),0);
  assert.equal(restMinutes(10,5),0);
  // Time before the run started does not count.
  assert.equal(restHealthGain({...base,fromMs:base.startMs-5*MIN,untilMs:base.startMs+2*MIN}),2);
});

test('Rest needs enough time to bring Health to maximum, and none while a wound bleeds',()=>{
  assert.equal(healthRestMs(20,50,false),30*MIN);
  assert.equal(healthRestMs(50,50,false),0);
  assert.equal(healthRestMs(20,50,true),0);
  assert.equal(healthRestMs(60,50,false),0);
});

test('the next Health tick is the next whole minute of the run, and the status deadline is whichever comes first',()=>{
  const start=Date.UTC(2026,0,1,12,0,0);
  assert.equal(nextHealthTickMs(start,start),start+MIN);
  assert.equal(nextHealthTickMs(start,start+MIN-1),start+MIN);
  assert.equal(nextHealthTickMs(start,start+MIN),start+2*MIN);
  const iso=ms=>new Date(ms).toISOString();
  const run={accountingPolicy:'gradual_rest',key:'home.rest',startedAt:iso(start),endsAt:iso(start+30*MIN),completedAt:null};
  assert.equal(statusDeadline({activity:run,health:{current:20,maximum:50,nextAt:iso(start+MIN)}}),iso(start+MIN));
  assert.equal(statusDeadline({activity:run,health:{current:50,maximum:50,nextAt:null}}),iso(start+30*MIN));
  assert.equal(statusDeadline({activity:null,health:{current:20,maximum:50,nextAt:null}}),null);
  assert.equal(statusDeadline(null),null);
});
