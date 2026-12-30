/** Approved character recovery rules (Home Rest Health, Clinic treatment, minimum Health).
 * Pure and shared: the API enforces them, the interfaces only display the server's answer. */

import {MAX_CONDITION_UNITS} from './condition.js';

/** Condition targets are shared by the treatment transaction and its assessment. */
export const CLINIC_CONDITION_TARGETS=Object.freeze({
  stamina:MAX_CONDITION_UNITS,composure:MAX_CONDITION_UNITS,fatigue:0,
});

/** Health regenerates only inside Home Rest, at this rate, and never while a wound bleeds. */
export const HEALTH_REGEN_MS_PER_POINT=60_000;
/** Employment, crafting and combat require this share of maximum Health (rounded up). */
export const MIN_HEALTH_PERCENT=15;
/** Clinic price: one coin per started 5 missing Health plus 2 coins per injury. */
export const CLINIC_HEALTH_PER_COIN=5;
export const CLINIC_COINS_PER_INJURY=2;

/** Activities that need the minimum Health. Travel, trading, dialogue, inventory and Rest do not. */
export const HEALTH_RESTRICTED_ACTIVITIES=Object.freeze(['employment','crafting','combat'] as const);
export type HealthRestrictedActivity=typeof HEALTH_RESTRICTED_ACTIVITIES[number];

export type HealthEligibility=Readonly<{
  ok:boolean;current:number;maximum:number;required:number;reason:string|null;
}>;

const whole=(value:number,name:string)=>{
  if(!Number.isSafeInteger(value)||value<0)throw Error('invalid_'+name);
  return value;
};

/** 15 % of maximum Health, rounded up: 50 maximum requires 8. */
export function minimumHealthToAct(maximum:number):number{
  return Math.ceil(whole(maximum,'maximum_health')*MIN_HEALTH_PERCENT/100);
}

export function healthEligibility(current:number,maximum:number):HealthEligibility{
  whole(current,'current_health');
  const required=minimumHealthToAct(maximum);
  const ok=current>=required;
  return {ok,current,maximum,required,reason:ok?null:
    `You need at least ${required} Health (15% of ${maximum}) to work, craft or fight. You have ${current}. Rest at Home or seek treatment first.`};
}

/** ceil(missingHealth / 5) + 2 × injuryCount. Everything the treatment restores is in this price. */
export function clinicTreatmentCost(missingHealth:number,injuryCount:number):number{
  return Math.ceil(whole(missingHealth,'missing_health')/CLINIC_HEALTH_PER_COIN)+
    CLINIC_COINS_PER_INJURY*whole(injuryCount,'injury_count');
}

/** Both Clinic entry points price the same current Health and injury count. */
export function clinicTreatmentQuote(health:{current:number;maximum:number},injuryCount:number){
  const missingHealth=Math.max(0,health.maximum-health.current);
  return {cost:clinicTreatmentCost(missingHealth,injuryCount),missingHealth,injuryCount};
}

/** Whole minutes of a rest run elapsed at `atMs`. Health is the difference of two such counts,
 * so it is exact however often the run is reconciled and needs no stored remainder. */
export const restMinutes=(startMs:number,atMs:number)=>
  Math.max(0,Math.floor((atMs-startMs)/HEALTH_REGEN_MS_PER_POINT));

/** The next instant at which a running Home Rest adds a point of Health. */
export const nextHealthTickMs=(startMs:number,atMs:number)=>
  startMs+(restMinutes(startMs,atMs)+1)*HEALTH_REGEN_MS_PER_POINT;

/** Health gained between two reconciliations of one rest run. */
export function restHealthGain(input:Readonly<{
  startMs:number;fromMs:number;untilMs:number;current:number;maximum:number;bleeding:boolean;
}>):number{
  if(input.bleeding||input.current>=input.maximum||input.untilMs<=input.fromMs)return 0;
  const minutes=restMinutes(input.startMs,input.untilMs)-restMinutes(input.startMs,Math.max(input.fromMs,input.startMs));
  return Math.max(0,Math.min(minutes,input.maximum-input.current));
}

/** Time Rest needs to bring Health back to maximum; none while a wound bleeds. */
export function healthRestMs(current:number,maximum:number,bleeding:boolean):number{
  return bleeding?0:Math.max(0,maximum-current)*HEALTH_REGEN_MS_PER_POINT;
}
