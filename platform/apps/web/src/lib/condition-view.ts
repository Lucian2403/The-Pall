import {CONDITION_UNITS_PER_POINT as U,recoverCondition,projectWork,type ActivityRun,type Condition,type ActivitySnapshot,type ActivityStatusSnapshot} from '@the-pall/game-core';
import {activityNow,type ActivityClockSample} from './activity-clock';
export type ConditionSample=NonNullable<ActivitySnapshot['conditionSample']>;
export type ConditionValues=ConditionSample['values'];
export type ConditionKey=keyof ConditionValues;

/** An authenticated page owns its character identity; never compare across ids.
 * Both revision and sample time are monotonic within that character. */
export function acceptsActivitySnapshot(previous:ActivityStatusSnapshot|null|undefined,next:ActivityStatusSnapshot):boolean{
  if(!Number.isFinite(Date.parse(next.serverNow)))return false;
  if(!previous)return true;
  if(Date.parse(next.serverNow)<Date.parse(previous.serverNow))return false;
  if(previous.activityRevision!==undefined&&(next.activityRevision===undefined||next.activityRevision<previous.activityRevision))return false;
  const oldRun=previous.activity,newRun=next.activity;
  if(oldRun?.accountingPolicy==='productive_work'&&newRun?.accountingPolicy==='productive_work'&&oldRun.id===newRun.id){
    try{
      if(BigInt(newRun.work.revision)<BigInt(oldRun.work.revision)||
        newRun.work.state.cursorMs<oldRun.work.state.cursorMs)return false;
    }catch{return false;}
  }
  const a=previous.conditionSample,b=next.conditionSample;
  if(!a)return true;
  if(!b)return false;
  try{
    if(BigInt(b.revision)<BigInt(a.revision))return false;
    return Date.parse(b.sampledAt)>=Date.parse(a.sampledAt);
  }catch{return false;}
}

/** Display only. The sample values include the exact quarter-unit fractions.
 * The current activity clock is the sole elapsed-time source. Never mutate a
 * stored sample and never project a legacy rest or beyond a known deadline. */
export function projectCondition(sample:ConditionSample|undefined,clock:ActivityClockSample|undefined|null,monotonicNow:number,activity?:ActivityRun|null):ConditionValues|undefined{
  if(!sample)return undefined;
  if(!clock||sample.context==='legacyRest')return sample.values;
  const sampled=Date.parse(sample.sampledAt);
  const deadline=sample.deadline===null?Infinity:Date.parse(sample.deadline);
  const end=Math.min(activityNow(clock,monotonicNow),deadline);
  if(!Number.isFinite(sampled)||!Number.isFinite(end))return sample.values;
  const elapsed=Math.max(0,Math.floor(end-sampled));
  if(!elapsed)return sample.values;
  const q=(value:number)=>Math.round(value*U*4);
  const f=q(sample.values.fatigue),s=q(sample.values.stress);
  const condition:Condition={stamina:Math.round(sample.values.stamina*U),composure:Math.round(sample.values.composure*U),
    fatigue:Math.floor(f/4),stress:Math.floor(s/4),fatigueRemainder:f%4,stressRemainder:s%4};
  let projected:Condition;
  if(sample.context==='productiveWork'){
    // Missing or mismatched work state must freeze, never infer recovery.
    if(activity?.accountingPolicy!=='productive_work'||activity.work.state.phase!=='working'||
      activity.work.state.cursorMs!==sampled||activity.work.nextBoundaryAt!==sample.deadline)return sample.values;
    try{projected=projectWork(activity.work.plan,activity.work.state,condition,Math.floor(end)).condition;}
    catch{return sample.values;}
  }else projected=recoverCondition(condition,elapsed,sample.context);
  return {stamina:projected.stamina/U,composure:projected.composure/U,
    fatigue:(projected.fatigue+projected.fatigueRemainder/4)/U,stress:(projected.stress+projected.stressRemainder/4)/U};
}
export function conditionMeasurement(values:ConditionValues|undefined,key:ConditionKey){
  if(!values)return undefined;
  const v=values[key];
  // Do not round a nonterminal condition to its recovered endpoint.
  const rounded=key==='stamina'||key==='composure'?Math.floor(v*10+1e-9)/10:Math.ceil(v*10-1e-9)/10;
  return {current:Math.max(0,Math.min(100,rounded)),maximum:100};
}
export function conditionSeverity(value:number){
  return value===0?'None':value<=25?'Mild':value<=50?'Moderate':value<=75?'Severe':'Critical';
}
