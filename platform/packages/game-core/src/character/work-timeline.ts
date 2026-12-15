/** J2.1 pure chronology and transition reference. The later persistence
 * adapter owns authorization, revisions, receipts, effect identity and IO. */
import {applyImmediateCost,clampCondition,recoverCondition,type Condition} from './condition.js';
import {applyProductiveWork,validateWorkCosts,validateWorkPlan,
  type WorkContext,type WorkCosts,type WorkPlan} from './productive-work.js';

export type ResolutionContext=WorkContext|'passive';
export type ProductiveWorkPhase='working'|'break'|'awaiting_decision'|'resolving_incident'|'completed'|'abandoned';
export type WorkState=Readonly<{
  phase:ProductiveWorkPhase; progressMs:number; cursorMs:number; checkpointResolved:boolean;
  resolution:Readonly<{endsAtMs:number;context:ResolutionContext;after?:'correction'}>|null;
  terminalAtMs:number|null;
  correctionPending?:true;
}>;
export type WorkAction=
  | Readonly<{kind:'break'|'resume'}>
  | Readonly<{kind:'abandon';confirmed:boolean}>
  | Readonly<{kind:'resolve';durationMs:number;context:ResolutionContext;costs:WorkCosts;after?:'correction'}>;
export type WorkResult=Readonly<{state:WorkState;condition:Condition}>;
function integer(n:number){
  if(!Number.isSafeInteger(n)||n<0)throw Error('invalid_work_integer');
  return n;
}
function add(a:number,b:number){return integer(a+b);}
function terminal(phase:ProductiveWorkPhase){return phase==='completed'||phase==='abandoned';}

export function startWorkState(plan:WorkPlan,nowMs:number):WorkState{
  validateWorkPlan(plan);integer(nowMs);
  return {phase:'working',progressMs:0,cursorMs:nowMs,
    checkpointResolved:plan.checkpointMs===null,resolution:null,terminalAtMs:null};
}
export function validateWorkState(plan:WorkPlan,s:WorkState){
  validateWorkPlan(plan);integer(s.cursorMs);integer(s.progressMs);
  if(!['working','break','awaiting_decision','resolving_incident','completed','abandoned'].includes(s.phase)||
    typeof s.checkpointResolved!=='boolean'||s.progressMs>plan.durationMs||
    (plan.checkpointMs===null&&!s.checkpointResolved)||
    (plan.checkpointMs!==null&&!s.checkpointResolved&&s.progressMs>plan.checkpointMs)||
    (plan.checkpointMs!==null&&s.checkpointResolved&&s.progressMs<plan.checkpointMs)||
    (plan.checkpointMs!==null&&!s.checkpointResolved&&s.progressMs===plan.checkpointMs&&
      s.phase!=='awaiting_decision'&&s.phase!=='abandoned')||
    (s.phase==='completed'&&(s.progressMs!==plan.durationMs||!s.checkpointResolved))||
    (s.phase!=='completed'&&s.progressMs===plan.durationMs)||
    ((s.phase==='awaiting_decision'||s.phase==='resolving_incident')&&
      (plan.checkpointMs===null||s.progressMs!==plan.checkpointMs))||
    (s.phase==='awaiting_decision'&&s.checkpointResolved!==Boolean(s.correctionPending))||
    (s.correctionPending!==undefined&&(s.correctionPending!==true||s.phase!=='awaiting_decision'))||
    (s.phase==='resolving_incident'&&!s.checkpointResolved)||
    (s.phase==='resolving_incident')!==(s.resolution!==null)||
    terminal(s.phase)!==(s.terminalAtMs!==null))
    throw Error('invalid_work_state');
  if(s.terminalAtMs!==null&&integer(s.terminalAtMs)>s.cursorMs)throw Error('invalid_work_state');
  if(s.resolution!==null){
    if(integer(s.resolution.endsAtMs)<=s.cursorMs)throw Error('invalid_work_state');
    if(s.resolution.after!==undefined&&s.resolution.after!=='correction')throw Error('invalid_work_resolution');
    validateWorkCosts(s.resolution.context,{stamina:0,composure:0});
  }
}
/** The next authoritative transition; paused/terminal states have no deadline.
 * This is not the contractual deadline or a guaranteed completion timestamp. */
export function nextWorkBoundary(plan:WorkPlan,state:WorkState):number|null{
  validateWorkState(plan,state);
  if(state.phase==='resolving_incident')return state.resolution!.endsAtMs;
  if(state.phase!=='working')return null;
  const end=!state.checkpointResolved&&plan.checkpointMs!==null?plan.checkpointMs:plan.durationMs;
  return add(state.cursorMs,end-state.progressMs);
}
/** Advance at actual state boundaries, never per tick. Passive remainder after
 * completion/checkpoint and time spent resolving an already charged action
 * must not be incorrectly attributed to base productive work. */
export function advanceWork(plan:WorkPlan,initial:WorkState,condition:Condition,nowMs:number):WorkResult{
  validateWorkState(plan,initial);integer(nowMs);
  let s={...initial},c=clampCondition(condition);
  const now=Math.max(s.cursorMs,nowMs);
  while(s.cursorMs<now){
    if(s.phase==='working'){
      const target=!s.checkpointResolved&&plan.checkpointMs!==null?plan.checkpointMs:plan.durationMs;
      const elapsed=Math.min(now-s.cursorMs,target-s.progressMs);
      const progressMs=s.progressMs+elapsed,cursorMs=s.cursorMs+elapsed;
      c=applyProductiveWork(c,plan,s.progressMs,progressMs);
      s={...s,progressMs,cursorMs};
      if(progressMs===target){
        if(progressMs===plan.durationMs)s={...s,phase:'completed',terminalAtMs:cursorMs};
        else s={...s,phase:'awaiting_decision'};
      }
    }else if(s.phase==='resolving_incident'){
      const end=Math.min(now,s.resolution!.endsAtMs);
      c=recoverCondition(c,end-s.cursorMs,s.resolution!.context);
      s={...s,cursorMs:end,...(end===s.resolution!.endsAtMs?{phase:s.resolution!.after==='correction'?'awaiting_decision' as const:'working' as const,resolution:null,...(s.resolution!.after==='correction'?{correctionPending:true as const}:{})}:{})};
    }else{
      c=recoverCondition(c,now-s.cursorMs,'passive');
      s={...s,cursorMs:now};
    }
  }
  validateWorkState(plan,s);
  return {state:s,condition:c};
}
/** Reconcile first, then apply an explicit action. Rejected actions throw;
 * callers must not treat a thrown pure operation as committed expenditure.
 * Natural completion wins against a confirmed abandon at the boundary. */
export function transitionWork(plan:WorkPlan,state:WorkState,condition:Condition,nowMs:number,action:WorkAction):WorkResult{
  const current=advanceWork(plan,state,condition,nowMs);
  const s=current.state;
  if(action.kind==='abandon'&&action.confirmed===true&&state.phase!=='completed'&&state.phase!=='abandoned'&&s.phase==='completed')return current;
  if(terminal(s.phase))throw Error('work_terminal');
  if(action.kind==='break'&&s.phase==='working')return {...current,state:{...s,phase:'break'}};
  if(action.kind==='resume'&&s.phase==='break')return {...current,state:{...s,phase:'working'}};
  if(action.kind==='abandon'&&action.confirmed===true){const {correctionPending:_,...rest}=s;return {...current,state:{...rest,phase:'abandoned',resolution:null,terminalAtMs:s.cursorMs}};}
  if(action.kind==='resolve'&&s.phase==='awaiting_decision'){
    integer(action.durationMs);
    if(action.after!==undefined&&(action.after!=='correction'||s.checkpointResolved||action.durationMs===0))throw Error('invalid_work_resolution');
    validateWorkCosts(action.context,action.costs);
    let c=current.condition;
    for(const reserve of ['stamina','composure'] as const)
      if(action.costs[reserve])c=applyImmediateCost(c,reserve,action.costs[reserve]);
    const {correctionPending:_,...rest}=s;
    const next:WorkState={...rest,checkpointResolved:true,
      phase:action.durationMs===0?'working':'resolving_incident',
      resolution:action.durationMs===0?null:{endsAtMs:add(s.cursorMs,action.durationMs),context:action.context,...(action.after?{after:action.after}:{})}};
    return {state:next,condition:c};
  }
  throw Error('invalid_work_transition');
}
/** Pure display projection. Never cross a known transition or predict
 * settlement; return the boundary sample for display and leave decisions to IO. */
export function projectWork(plan:WorkPlan,state:WorkState,condition:Condition,nowMs:number){
  integer(nowMs);
  const nextBoundaryAtMs=nextWorkBoundary(plan,state);
  const result=advanceWork(plan,state,condition,nextBoundaryAtMs===null?nowMs:Math.min(nowMs,nextBoundaryAtMs));
  return {progressMs:result.state.progressMs,remainingMs:plan.durationMs-result.state.progressMs,
    condition:result.condition,nextBoundaryAtMs};
}
