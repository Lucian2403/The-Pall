/** J2.1 pure productive accounting. No clocks, IO, job balance or receipts.
 * Time is integer milliseconds; costs are J1 storage units. See P04–P07. */
import {CONDITION_UNITS_PER_POINT as U,clampCondition,conditionMultiplier,
  continuousOverexertion,recoverCondition,type Condition,type Reserve,
  type ReserveBandSegment} from './condition.js';

export type WorkContext='physical'|'mental'|'combined';
export type WorkCosts=Readonly<{stamina:number;composure:number}>;
export type WorkPlan=Readonly<{
  durationMs:number; costs:WorkCosts; context:WorkContext;
  checkpointMs:number|null;
}>;
const LOW=20*U;
function integer(n:number):number{
  if(!Number.isSafeInteger(n)||n<0)throw Error('invalid_work_integer');
  return n;
}
function safe(n:bigint):number{
  if(n<0n||n>BigInt(Number.MAX_SAFE_INTEGER))throw Error('work_integer_overflow');
  return Number(n);
}
export function validateWorkCosts(context:WorkContext|'passive',costs:WorkCosts){
  integer(costs.stamina);integer(costs.composure);
  if(!['physical','mental','combined','passive'].includes(context)||
    ((context==='mental'||context==='passive')&&costs.stamina!==0)||
    ((context==='physical'||context==='passive')&&costs.composure!==0))
    throw Error('invalid_work_context_cost');
}
export function validateWorkPlan(plan:WorkPlan){
  if(integer(plan.durationMs)===0)throw Error('invalid_work_duration');
  if(plan.context!=='physical'&&plan.context!=='mental'&&plan.context!=='combined')
    throw Error('invalid_work_context_cost');
  validateWorkCosts(plan.context,plan.costs);
  if(plan.checkpointMs!==null&&(integer(plan.checkpointMs)===0||
    plan.checkpointMs>120_000||plan.checkpointMs>=plan.durationMs))
    throw Error('invalid_work_checkpoint');
}
/** Freeze the single relevant duration multiplier at commitment. Combined
 * synthetic plans already supply their duration; no stacking rule is inferred. */
export function commitWorkPlan(base:WorkPlan,condition:Condition):WorkPlan{
  validateWorkPlan(base);
  let durationMs=base.durationMs;
  if(base.context!=='combined'){
    const m=conditionMultiplier(condition,base.context==='physical'?'stamina':'composure');
    const d=BigInt(m.denominator);
    durationMs=safe((BigInt(base.durationMs)*BigInt(m.numerator)+d-1n)/d);
  }
  const plan={...base,durationMs,costs:Object.freeze({...base.costs})};
  validateWorkPlan(plan);
  return Object.freeze(plan);
}
/** F(p)=floor(C*p/D), exact even when C*p exceeds JS safe integer range. */
export function cumulativeWorkDebit(costUnits:number,progressMs:number,durationMs:number):number{
  integer(costUnits);integer(progressMs);
  if(integer(durationMs)===0||progressMs>durationMs)throw Error('invalid_work_progress');
  return safe(BigInt(costUnits)*BigInt(progressMs)/BigInt(durationMs));
}
function range(plan:WorkPlan,from:number,to:number){
  validateWorkPlan(plan);integer(from);integer(to);
  if(from>to||to>plan.durationMs)throw Error('invalid_work_progress');
}
/** Find first progress boundary at which the reserve enters a lower band.
 * Classification is at START of each millisecond, then debit at its end.
 * No loop over elapsed milliseconds; at most three segments, O(log D). */
function segments(plan:WorkPlan,reserve:Reserve,initial:number,from:number,to:number){
  const cost=plan.costs[reserve],duration=plan.durationMs;
  const base=BigInt(cumulativeWorkDebit(cost,from,duration));
  const spent=(p:number)=>BigInt(cost)*BigInt(p)/BigInt(duration)-base;
  const remaining=(p:number)=>Math.max(0,initial-safe(spent(p)));
  const first=(threshold:number)=>{
    let lo=from,hi=to;
    while(lo<hi){
      const mid=lo+Math.floor((hi-lo)/2);
      if(remaining(mid)<=threshold)hi=mid;else lo=mid+1;
    }
    return lo;
  };
  const low=first(LOW),zero=first(0);
  const bands:ReserveBandSegment[]=[];
  if(low>from)bands.push({reserveUnits:initial,elapsedMs:low-from});
  if(zero>low)bands.push({reserveUnits:remaining(low),elapsedMs:zero-low});
  if(to>zero)bands.push({reserveUnits:0,elapsedMs:to-zero});
  return {bands,remaining:remaining(to)};
}
/** Productive interval only. No immediate-cost harm, no debt for unmet debit,
 * no recovery of the exerted pair. Opposite pair recovers exactly once. */
export function applyProductiveWork(condition:Condition,plan:WorkPlan,from:number,to:number):Condition{
  range(plan,from,to);
  let state=recoverCondition(clampCondition(condition),to-from,plan.context);
  for(const reserve of ['stamina','composure'] as const){
    if((reserve==='stamina'&&plan.context==='mental')||
      (reserve==='composure'&&plan.context==='physical'))continue;
    const {bands,remaining}=segments(plan,reserve,state[reserve],from,to);
    state={...continuousOverexertion(state,reserve,bands),[reserve]:remaining};
  }
  return state;
}
