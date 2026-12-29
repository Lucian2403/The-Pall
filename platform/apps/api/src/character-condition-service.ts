/** J1.3 transaction-local accounting foundation. No route calls this until the
 * coordinated cutover/Activity Engine adapter is ready. The caller must own the
 * player_characters row lock and transaction before opening a session. */
import type pg from 'pg';
import {applyImmediateCost, clampCondition, continuousOverexertion, elapsedConditionMs,
  CONDITION_UNITS_PER_POINT, MAX_CONDITION_UNITS, recoverCondition, remainingBedRestMs, advanceWork, transitionWork,
  type WorkPlan,type WorkState,type WorkAction,
  type Condition, type RecoveryContext, type Reserve, type ReserveBandSegment} from '@the-pall/game-core';
import {CharacterConditionMissing} from './character-condition-store.js';

type Row = {
  stamina_units:number; composure_units:number; fatigue_units:number; stress_units:number;
  fatigue_remainder:number; stress_remainder:number; reconciled_at:Date; revision:string;
};
export type ConditionRecord = Readonly<{condition:Condition; cursorMs:number; revision:string}>;
export type ConditionInterval = Readonly<{untilMs:number; context:RecoveryContext|'legacyRest'}>;
const equal = (a:Condition,b:Condition) =>
  a.stamina===b.stamina && a.composure===b.composure && a.fatigue===b.fatigue &&
  a.stress===b.stress && a.fatigueRemainder===b.fatigueRemainder && a.stressRemainder===b.stressRemainder;

function time(value:number):number {
  if(!Number.isSafeInteger(value)||!Number.isFinite(new Date(value).getTime()))throw Error('invalid_condition_time');
  return value;
}

/** Read the exact storage values, not the rounded Home projection. No fallback. */
export async function loadConditionRecord(db:pg.PoolClient,id:string):Promise<ConditionRecord>{
  const row=(await db.query<Row>(`SELECT stamina_units,composure_units,fatigue_units,stress_units,
    fatigue_remainder,stress_remainder,reconciled_at,revision::text AS revision
    FROM player_character_condition WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
  if(!row)throw new CharacterConditionMissing();
  const condition:Condition={stamina:row.stamina_units,composure:row.composure_units,
    fatigue:row.fatigue_units,stress:row.stress_units,
    fatigueRemainder:row.fatigue_remainder,stressRemainder:row.stress_remainder};
  if(!equal(condition,clampCondition(condition)))throw Error('invalid_persisted_condition');
  return {condition,cursorMs:time(row.reconciled_at.getTime()),revision:row.revision};
}

/** One session per locked reconciliation transaction. It stages all changes
 * in memory and permits exactly one final flush, with a revision guard.
 * Activity/receipt writes must use the SAME database transaction.
 * The adapter owns chronology, command receipts, and workload scheduling. */
export class ConditionSession {
  private state:Condition;
  private cursor:number;
  private forceCursor=false;
  private forceRevision=false;
  private flushed=false;
  readonly nowMs:number;
  private constructor(private db:pg.PoolClient,private id:string,private original:ConditionRecord,nowMs:number){
    this.state=original.condition;
    this.cursor=original.cursorMs;
    this.nowMs=Math.max(time(nowMs),this.cursor);
  }

  static async open(db:pg.PoolClient,id:string,at?:Date){
    // In live adapters 'at' is the single DB clock sample shared with activity/travel.
    const sample=at??(await db.query<{now:Date}>('SELECT clock_timestamp() AS now')).rows[0].now;
    return new ConditionSession(db,id,await loadConditionRecord(db,id),sample.getTime());
  }
  private mutable(){if(this.flushed)throw Error('condition_session_flushed');}
  get condition():Condition{return {...this.state};}
  get cursorMs(){return this.cursor;}
  get restDurationMs(){return remainingBedRestMs(this.state);}

  /** Ordered explicit context intervals; never infer activity from a page name.
   * Legacy rest freezes condition until its original promised restoration. */
  reconcile(intervals:readonly ConditionInterval[]){
    this.mutable();
    for(const interval of intervals){
      const end=time(interval.untilMs);
      if(end<this.cursor||end>this.nowMs)throw Error('invalid_condition_boundary');
      if(interval.context!=='legacyRest')
        this.state=recoverCondition(this.state,elapsedConditionMs(this.cursor,end),interval.context);
      this.cursor=end;
    }
  }
  reconcileToNow(context:ConditionInterval['context']){
    this.reconcile([{untilMs:this.nowMs,context}]);
  }
  /** Transitions must discard even saturated elapsed recovery. */
  markBoundary(){
    this.mutable();
    this.forceCursor=true;
  }
  /** Work commands can replace a run at the same integer millisecond with
   * unchanged resources. Publish a new sample revision to order snapshots. */
  markWorkTransition(){
    this.markBoundary();this.forceRevision=true;
  }
  /** Explicit legacy completion only, after reconciling to its effective end. */
  restoreLegacyAtBoundary(){
    this.mutable();
    this.state={stamina:MAX_CONDITION_UNITS,composure:MAX_CONDITION_UNITS,
      fatigue:0,stress:0,fatigueRemainder:0,stressRemainder:0};
    this.markBoundary();
  }
  /** Settle a finished encounter: Stamina, Composure and Fatigue keep their remaining
   * values. The caller owns the character lock and must have reconciled to now. */
  applyCombatSettlement(points:Readonly<{stamina:number;composure:number;fatigue:number}>){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    const units=(value:number)=>Math.min(MAX_CONDITION_UNITS,
      Math.max(0,Math.round(value*CONDITION_UNITS_PER_POINT)));
    this.state={...this.state,stamina:units(points.stamina),composure:units(points.composure),
      fatigue:units(points.fatigue),fatigueRemainder:0};
    this.markBoundary();
  }
  /** Clinic treatment restores Stamina and Composure to maximum and clears Fatigue. Stress is not part of
   * the treatment and is left as it is. The caller has reconciled to now and owns the payment. */
  applyClinicTreatment(){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.state={...this.state,stamina:MAX_CONDITION_UNITS,composure:MAX_CONDITION_UNITS,fatigue:0,fatigueRemainder:0};
    this.markBoundary();
  }
  /** Developer-only instant rest. The authorized adapter owns this decision;
   * grant exactly the intended recovery without manufacturing elapsed time. */
  finishDebugRest(){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.state=recoverCondition(this.state,remainingBedRestMs(this.state),'bedRest');
    this.markBoundary();
  }
  /** Adapter MUST validate the command/receipt and reconcile to now before debit.
   * No public resource-spending endpoint or job schedule is created here. */
  spendImmediate(reserve:Reserve,costUnits:number){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.state=applyImmediateCost(this.state,reserve,costUnits);
    this.markBoundary();
  }
  /** Local developer fixture only: change one reserve without exertion or harm. */
  debugDrainReserve(reserve:Reserve){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.state={...this.state,[reserve]:Math.min(this.state[reserve],MAX_CONDITION_UNITS*0.4)};
    this.markBoundary();
  }
  /** Synthetic continuous workload accounting only; adapter supplies actual bands
   * and must not also call spendImmediate for the same exertion. */
  accrueContinuous(reserve:Reserve,segments:readonly ReserveBandSegment[]){
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.state=continuousOverexertion(this.state,reserve,segments);
    this.markBoundary();
  }

  /** J2.3: the pure timeline is the only authority for progressive debit and
   * interval recovery. Stage its result in this same condition owner. */
  advanceProductiveWork(plan:WorkPlan,work:WorkState):WorkState{
    this.mutable();
    if(work.cursorMs!==this.cursor)throw Error('work_condition_cursor_mismatch');
    const result=advanceWork(plan,work,this.state,this.nowMs);
    this.state=result.condition;
    this.cursor=result.state.cursorMs;
    this.markBoundary(); // even zero-cost/saturated work advances its cursor
    return result.state;
  }
  /** A separately validated command/effect receipt owns the immediate cost.
   * Never call spendImmediate or accrueContinuous again for this effect. */
  transitionProductiveWork(plan:WorkPlan,work:WorkState,action:WorkAction):WorkState{
    this.mutable();
    if(work.cursorMs!==this.cursor||this.cursor!==this.nowMs)throw Error('work_condition_cursor_mismatch');
    const result=transitionWork(plan,work,this.state,this.nowMs,action);
    this.state=result.condition;
    this.cursor=result.state.cursorMs;
    this.markWorkTransition();
    return result.state;
  }

  async flush():Promise<ConditionRecord>{
    this.mutable();
    if(this.cursor!==this.nowMs)throw Error('condition_not_reconciled');
    this.flushed=true;
    const changed=!equal(this.original.condition,this.state);
    if(!changed&&!this.forceRevision&&(!this.forceCursor||this.cursor===this.original.cursorMs))return this.original;
    const s=this.state;
    const result=await this.db.query<{revision:string}>(`UPDATE player_character_condition SET
      stamina_units=$2,composure_units=$3,fatigue_units=$4,stress_units=$5,
      fatigue_remainder=$6,stress_remainder=$7,reconciled_at=$8,revision=revision+1
      WHERE character_id=$1 AND revision=$9 RETURNING revision::text AS revision`,
      [this.id,s.stamina,s.composure,s.fatigue,s.stress,s.fatigueRemainder,s.stressRemainder,
       new Date(this.cursor),this.original.revision]);
    if(result.rowCount!==1)throw Error('condition_revision_conflict');
    return {condition:{...s},cursorMs:this.cursor,revision:result.rows[0].revision};
  }
}
