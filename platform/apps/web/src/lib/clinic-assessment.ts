/** Presentation-only rows for the Clinic assessment and receipt. All numbers come from the server's saved condition;
 * nothing here decides what treatment does or costs. Rounding follows the HUD (never round a partial value up to full). */
import {CLINIC_CONDITION_TARGETS,CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS} from '@the-pall/game-core';
const maxPoints=MAX_CONDITION_UNITS/CONDITION_UNITS_PER_POINT;
const targets={
  stamina:CLINIC_CONDITION_TARGETS.stamina/CONDITION_UNITS_PER_POINT,
  composure:CLINIC_CONDITION_TARGETS.composure/CONDITION_UNITS_PER_POINT,
  fatigue:CLINIC_CONDITION_TARGETS.fatigue/CONDITION_UNITS_PER_POINT,
};
export type ClinicCondition={
  health:{current:number;maximum:number};stamina:number;composure:number;fatigue:number;stress:number;injuries:number;bleeding:number;
};
export type AssessmentRow={
  id:'health'|'stamina'|'composure'|'fatigue'|'injuries'|'bleeding';label:string;icon:string|null;
  before:string;after:string;improves:boolean;harm:boolean;
};
const down=(v:number)=>Math.floor(v*10+1e-9)/10;
const up=(v:number)=>Math.ceil(v*10-1e-9)/10;
const clamp=(v:number)=>Math.max(0,Math.min(maxPoints,v));
export const points=(v:number)=>String(Number(v.toFixed(1)));
const full=(v:number)=>`${points(v)} / ${maxPoints}`;
const count=(n:number,one:string,many:string)=>`${n} ${n===1?one:many}`;

/** The icons that already exist for these conditions; Composure, injuries and bleeding have none, so their slot stays empty. */
const ICON:Record<string,string|null>={health:'health',stamina:'stamina',composure:null,fatigue:'fatigue',injuries:null,bleeding:null};

export function assessmentRows(c:ClinicCondition):AssessmentRow[]{
  const stamina=clamp(down(c.stamina)),composure=clamp(down(c.composure)),fatigue=clamp(up(c.fatigue));
  const row=(id:AssessmentRow['id'],label:string,before:string,after:string,improves:boolean,harm=false):AssessmentRow=>
    ({id,label,icon:ICON[id],before,after:improves?after:'No change',improves,harm});
  return [
    row('health','Health',`${c.health.current} / ${c.health.maximum}`,`${c.health.maximum} / ${c.health.maximum}`,c.health.current<c.health.maximum),
    row('stamina','Stamina',full(stamina),full(targets.stamina),stamina<targets.stamina),
    row('composure','Composure',full(composure),full(targets.composure),composure<targets.composure),
    row('fatigue','Fatigue',full(fatigue),full(targets.fatigue),fatigue>targets.fatigue),
    row('injuries','Injuries',c.injuries>0?count(c.injuries,'injury','injuries'):'None','Treated',c.injuries>0,c.injuries>0),
    row('bleeding','Bleeding',c.bleeding>0?'Active':'None','Stopped',c.bleeding>0,c.bleeding>0)
  ];
}

/** Only what actually changed, from the saved condition before and after the one transaction. */
export function receiptLines(before:ClinicCondition,after:ClinicCondition):string[]{
  const lines:string[]=[];
  if(after.health.current>before.health.current)lines.push(`Health restored to ${after.health.current} / ${after.health.maximum}`);
  if(down(after.stamina)>down(before.stamina))lines.push('Stamina recovered');
  if(down(after.composure)>down(before.composure))lines.push('Composure recovered');
  if(up(after.fatigue)<up(before.fatigue))lines.push('Fatigue removed');
  if(before.injuries>after.injuries)lines.push(count(before.injuries-after.injuries,'injury','injuries')+' treated');
  if(before.bleeding>after.bleeding)lines.push('Bleeding stopped');
  return lines;
}
