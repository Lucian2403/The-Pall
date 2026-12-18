/** Shared novice employment calculations. All inputs are server samples or
 * immutable authored contract terms; no time, entropy, persistence or media IO.
 * A committed plan must enter the existing Activity Engine without a second
 * condition multiplier. No public employment activation in this module. */
import {clampCondition,conditionMultiplier,CONDITION_UNITS_PER_POINT as U,type Condition} from '../character/condition.js';
import {validateWorkPlan,type WorkPlan,type WorkCosts} from '../character/productive-work.js';
import {exactXp,type ExactXp} from '../character/progression.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';
import {activeEmploymentFamily,APPROACHES,INCIDENT_BASE,INCIDENT_COOLDOWNS,NOVICE_INCIDENT_TIMING,STRANGE_MARKINGS,PERFORMANCE_WAGE_PERCENT,type ImmutableContract,type EquipmentId,type ActionMetadata,type Incident,type JobAttribute,type DarkIncident} from './definitions.js';

export type EmploymentApproach=keyof typeof APPROACHES;
export type Performance='excellent'|'satisfactory'|'poor'|'failed'|'abandoned';
export type IncidentSelection=Readonly<{kind:'none'}|{kind:'ordinary';id:string}|{kind:'dark';id:string}>;
export type IncidentHistory=Readonly<{completedJobs:number;lastOrdinary:Readonly<Record<string,number>>;lastDark:number|null;lastStrangeMarkings:number|null}>;
export type WeightedIncident=Readonly<{selection:IncidentSelection;weight:bigint}>;
export type IncidentDistribution=Readonly<{total:bigint;entries:readonly WeightedIncident[]}>;
type Fraction=readonly [bigint,bigint];
const nonnegative=(n:number,max=Number.MAX_SAFE_INTEGER)=>{
  if(!Number.isSafeInteger(n)||n<0||n>max)throw Error('invalid_employment_integer');
  return BigInt(n);
};
const safe=(n:bigint)=>{if(n<0n||n>BigInt(Number.MAX_SAFE_INTEGER))throw Error('employment_integer_overflow');return Number(n);};
const ceil=(n:bigint,d:bigint)=>(n+d-1n)/d;
const roundHalfUp=(n:bigint,d:bigint)=>(2n*n+d)/(2n*d);
function gcd(a:bigint,b:bigint):bigint{while(b!==0n){const r=a%b;a=b;b=r;}return a;}
function frac(n:bigint,d:bigint):Fraction{if(n<0n||d<=0n)throw Error('invalid_employment_fraction');const g=gcd(n,d);return [n/g,d/g];}
function add(a:Fraction,b:Fraction):Fraction{return frac(a[0]*b[1]+b[0]*a[1],a[1]*b[1]);}
function mul(a:Fraction,b:Fraction):Fraction{return frac(a[0]*b[0],a[1]*b[1]);}
function sub(a:Fraction,b:Fraction):Fraction{return frac(a[0]*b[1]-b[0]*a[1],a[1]*b[1]);}
function gt(a:Fraction,b:Fraction){return a[0]*b[1]>b[0]*a[1];}
const zero:Fraction=[0n,1n];

function equipmentFor(contract:ImmutableContract,id:EquipmentId){
  const item=contract.equipmentOptions.find(e=>e.id===id);
  if(!item)throw Error('employment_equipment_unavailable');
  return item;
}
function approachFor(approach:EmploymentApproach){
  if(!Object.hasOwn(APPROACHES,approach))throw Error('invalid_employment_approach');
  return APPROACHES[approach];
}
/** Equipment/approach/major efficiency compose before the one condition factor.
 * Final duration ceils to a millisecond; costs round once to nearest J1 unit
 * (half up, absolute error <= 0.5 unit). No elapsed time or reserve is spent. */
export function quoteEmploymentPlan(contract:ImmutableContract,equipment:EquipmentId,approach:EmploymentApproach,rawMajor:number,condition:Condition,incidentSelected:boolean):WorkPlan{
  const e=equipmentFor(contract,equipment),a=approachFor(approach);
  nonnegative(rawMajor,100);
  const efficiency=1000n-BigInt(Math.min(300,3*Math.max(0,rawMajor-contract.requirements.minimumMajor)));
  const m=conditionMultiplier(condition,contract.resource);
  const durationMs=safe(ceil(nonnegative(contract.baseDurationSeconds)*1000n*BigInt(e.durationPercent)*BigInt(a.durationPercent)*efficiency*BigInt(m.numerator),10_000_000n*BigInt(m.denominator)));
  const cost=safe(roundHalfUp(nonnegative(contract.baseResourcePoints)*BigInt(U)*BigInt(e.costPercent)*BigInt(a.costPercent)*efficiency,10_000_000n));
  const trigger=NOVICE_INCIDENT_TIMING.productiveSeconds*1000;
  const plan:WorkPlan={durationMs,context:contract.resource==='stamina'?'physical':'mental',
    costs:{stamina:contract.resource==='stamina'?cost:0,composure:contract.resource==='composure'?cost:0},
    checkpointMs:incidentSelected?(durationMs>trigger?trigger:Math.floor(durationMs/2)):null};
  validateWorkPlan(plan);
  return Object.freeze({...plan,costs:Object.freeze(plan.costs)});
}
export function employmentDarkIncident(contract:ImmutableContract):DarkIncident{
 return contract.darkIncident??{
  id:STRANGE_MARKINGS.id,
  examine:{label:'Examine markings',outcome:'You examine the markings.',durationSeconds:STRANGE_MARKINGS.examine.durationSeconds,resource:STRANGE_MARKINGS.examine.resource,costPoints:STRANGE_MARKINGS.examine.costPoints},
  ignore:{label:'Ignore',outcome:'You ignore the markings.'},
 };
}
function cooldownEligible(current:number,last:number|null|undefined,required:number){
  nonnegative(current);
  if(last===undefined||last===null)return true;
  nonnegative(last,current);
  return current-last>=required;
}
/** History ordinals count only subsequent qualifying settlements (not the
 * triggering job). The caller records a trigger with its excluded job already
 * accounted for. No suppressed mass is redistributed. */
export function employmentIncidentDistribution(contract:ImmutableContract,equipment:EquipmentId,approach:EmploymentApproach,rank:number,condition:Condition,history:IncidentHistory):IncidentDistribution{
  equipmentFor(contract,equipment);
  const a=approachFor(approach),r=nonnegative(rank,6),m=conditionMultiplier(condition,contract.resource);
  nonnegative(history.completedJobs);
  const weighted=contract.incidentCatalogue.map(incident=>{
    const eligible=(!incident.requiresEquipment||incident.requiresEquipment===equipment)&&
      cooldownEligible(history.completedJobs,history.lastOrdinary[incident.id],INCIDENT_COOLDOWNS.sameOrdinaryCompletedJobs);
    let weight=eligible?frac(BigInt(incident.baseWeight.numerator),BigInt(incident.baseWeight.denominator)):zero;
    if(incident.classification==='avoidable')weight=mul(weight,frac((100n-5n*r)*BigInt(a.avoidableRiskPercent)*BigInt(m.numerator),10_000n*BigInt(m.denominator)));
    return {selection:{kind:'ordinary',id:incident.id} as IncidentSelection,classification:incident.classification,weight};
  });
  const external=weighted.filter(x=>x.classification==='external').reduce((sum,x)=>add(sum,x.weight),zero);
  const avoidable=weighted.filter(x=>x.classification==='avoidable').reduce((sum,x)=>add(sum,x.weight),zero);
  const cap:Fraction=[80n,1n];
  if(gt(external,cap))throw Error('invalid_external_incident_mass');
  const allowed=sub(cap,external);
  if(gt(avoidable,allowed)){
    const scale=mul(allowed,[avoidable[1],avoidable[0]]);
    for(const x of weighted)if(x.classification==='avoidable')x.weight=mul(x.weight,scale);
  }
  const darkEligible=cooldownEligible(history.completedJobs,history.lastDark,INCIDENT_COOLDOWNS.anyDarkCompletedJobs)&&
    cooldownEligible(history.completedJobs,history.lastStrangeMarkings,INCIDENT_COOLDOWNS.sameRepeatableDarkCompletedJobs);
  const dark:Fraction=darkEligible?[BigInt(INCIDENT_BASE.darkPercent),1n]:zero;
  const ordinary=weighted.reduce((sum,x)=>add(sum,x.weight),zero);
  const darkId=employmentDarkIncident(contract).id;
  const entries=[{selection:{kind:'none'} as IncidentSelection,weight:sub([100n,1n],add(ordinary,dark))},
    ...weighted.map(({selection,weight})=>({selection,weight})),{selection:{kind:'dark',id:darkId} as IncidentSelection,weight:dark}];
  const denominator=entries.reduce((d,x)=>d*x.weight[1]/gcd(d,x.weight[1]),1n);
  return Object.freeze({total:100n*denominator,entries:Object.freeze(entries.map(x=>Object.freeze({selection:Object.freeze(x.selection),weight:x.weight[0]*(denominator/x.weight[1])})))});
}
export function selectEmploymentIncident(distribution:IncidentDistribution,draw:bigint):IncidentSelection{
  if(draw<0n||draw>=distribution.total)throw Error('invalid_incident_draw');
  let cursor=draw;
  for(const x of distribution.entries){if(cursor<x.weight)return x.selection;cursor-=x.weight;}
  throw Error('invalid_incident_distribution');
}
/** Shared Focus formula represented in hundredths of a quarter storage unit.
 * Return an exact success probability fraction of one, for unbiased server draws. */
export function employmentActionChance(action:ActionMetadata,rank:number,attributes:Readonly<Record<JobAttribute,number>>,condition:Condition):ExactXp{
  const r=nonnegative(rank,6);
  if(action.baseSuccessPercent===100)return exactXp(1n);
  const c=clampCondition(condition),q=4n*BigInt(U),max=100n*q;
  const composure=4n*BigInt(c.composure),stamina=4n*BigInt(c.stamina);
  const fatigue=4n*BigInt(c.fatigue)+BigInt(c.fatigueRemainder),stress=4n*BigInt(c.stress)+BigInt(c.stressRemainder);
  // Focus in points with denominator 100*q.
  const focusDen=100n*q;
  const f0=100n*focusDen-30n*(max-composure)-20n*fatigue-30n*stress-10n*(max-stamina);
  const f=f0<0n?0n:f0>100n*focusDen?100n*focusDen:f0;
  const d=2n*focusDen;
  const penalty=action.focus?(f>=20n*focusDen?100n*focusDen-f:2n*(60n*focusDen-f)):0n;
  const attribute=action.attribute===null?0n:3n*BigInt(Math.max(0,Number(nonnegative(attributes[action.attribute]))-5));
  const chance=(BigInt(action.baseSuccessPercent)+5n*r+attribute)*d-penalty;
  const cap=BigInt(action.ceilingPercent)*d;
  return exactXp(chance<0n?0n:chance>cap?cap:chance,100n*d);
}
function authoredNarration(incident:Incident){
 // Older immutable contracts omit narration; only update presentation.
 return incident.narration??Object.values(REFERENCE_JOBS).flatMap(d=>d.incidents as readonly Incident[]).find(i=>i.id===incident.id)?.narration;
}
function legacySuccess(action:ActionMetadata){return `You successfully ${action.label.charAt(0).toLowerCase()+action.label.slice(1)}.`;}
export function incidentOutcomeNarration(incident:Incident,description:string):string{
 const narration=authoredNarration(incident);
 if(!narration)return description;
 if(description==='The required correction is complete.')return narration.safe;
 for(const action of incident.actions){
  if(description===legacySuccess(action))return action.profile==='safe'?narration.safe:narration[action.profile].success;
 }
 if(description===incident.skilledFailure.description)return narration.skilled.failure;
 if(description===incident.riskyFailure.description)return narration.risky.failure;
 return description;
}
/** Mandatory correction reuses the safe action, unless the definition authors a distinct repair. */
export function employmentCorrection(incident:Incident,profile?:'skilled'|'risky'){
 if(profile==='risky'&&incident.riskyCorrection)return incident.riskyCorrection;
 const safe=incident.actions.find(a=>a.profile==='safe');
 if(!safe)throw Error('employment_correction_missing');
 return {label:safe.label,description:incident.correctionNarration??resolveEmploymentOrdinary(incident,safe,true).description};
}
export function resolveEmploymentOrdinary(incident:Incident,action:ActionMetadata,success:boolean){
  if(!incident.actions.includes(action))throw Error('invalid_employment_action');
  if(action.profile==='safe'&&!success)throw Error('guaranteed_action_failed');
  const failure=action.profile==='skilled'?incident.skilledFailure:incident.riskyFailure;
  const narration=authoredNarration(incident);
  const description=narration?(action.profile==='safe'?narration.safe:narration[action.profile][success?'success':'failure']):success?legacySuccess(action):failure.description;
  return Object.freeze({correctionRequired:!success&&failure.correctionRequired,
    lossPercentagePoints:!success&&action.profile==='risky'?incident.riskyFailure.irreversibleLossPercentagePoints:0,
    description});
}
/** Presentation receipt for a committed incident action. Units are exact storage
 * units; duration excludes decision waiting, breaks and productive work.
 * Unmet cost is overexertion, not reserve that was actually deducted. */
export type IncidentFeedback=Readonly<{
 description:string;durationMs:number;spent:WorkCosts;unmet:WorkCosts;
 lossPercentagePoints:number;correctionRequired:boolean;corrected:boolean;completeTotal:boolean;
}>;
export function recordIncidentFeedback(
 result:Pick<IncidentFeedback,'description'|'lossPercentagePoints'|'correctionRequired'|'corrected'>,
 action:Readonly<{durationMs:number;costs:WorkCosts}>,condition:Pick<Condition,'stamina'|'composure'>,
 previous?:IncidentFeedback,
):IncidentFeedback{
 const stamina=Math.min(condition.stamina,action.costs.stamina);
 const composure=Math.min(condition.composure,action.costs.composure);
 return {...result,durationMs:(previous?.durationMs??0)+action.durationMs,
   spent:{stamina:(previous?.spent.stamina??0)+stamina,composure:(previous?.spent.composure??0)+composure},
   unmet:{stamina:(previous?.unmet.stamina??0)+action.costs.stamina-stamina,
     composure:(previous?.unmet.composure??0)+action.costs.composure-composure},
   completeTotal:!result.corrected||previous?.completeTotal===true};
}
export function employmentActionCost(action:ActionMetadata):Readonly<{durationMs:number;context:'physical'|'mental';costs:{stamina:number;composure:number}}> {
  const stamina=action.resource==='stamina';
  return {durationMs:action.durationSeconds*1000,context:stamina?'physical':'mental',costs:{stamina:stamina?action.costPoints*U:0,composure:stamina?0:action.costPoints*U}};
}
export function employmentCorrectionCost(incident:Incident){
 const safe=incident.actions.find(action=>action.profile==='safe');
 if(!safe)throw Error('employment_correction_missing');
 return employmentActionCost(safe);
}
/** Relative learning for genuine eligible practice, exact at integer raw levels. */
export function employmentLearningPercent(raw:number,recommended:number):ExactXp{
  const d=Number(nonnegative(raw,100))-Number(nonnegative(recommended,100));
  const points=[[-5,150],[-3,130],[-1,110],[0,100],[5,75],[10,50],[20,25]] as const;
  if(d<=-5)return exactXp(3n,2n);
  if(d>=20)return exactXp(1n,4n);
  for(let i=1;i<points.length;i++){const [x,y]=points[i-1],[x2,y2]=points[i];if(d<=x2)return exactXp(BigInt(y*(x2-x)+(y2-y)*(d-x)),BigInt(100*(x2-x)));}
  throw Error('invalid_learning_difference');
}
export function employmentWorkloadXp(contract:ImmutableContract,progressMs:number,durationMs:number,rawAtStart:number):ExactXp{
  const p=nonnegative(progressMs),d=nonnegative(durationMs);
  if(d===0n||p>d)throw Error('invalid_employment_progress');
  const learning=employmentLearningPercent(rawAtStart,contract.requirements.recommendedMajor);
  return exactXp(BigInt(contract.baseDurationSeconds)*100n*p*BigInt(learning.numerator),60n*d*BigInt(learning.denominator));
}
export function employmentActionXp(action:ActionMetadata,rawAtCommit:number,success:boolean):ExactXp{
  const learning=employmentLearningPercent(rawAtCommit,action.recommendedMajor);
  return exactXp(BigInt(action.basePracticeXp)*BigInt(learning.numerator)*(success?4n:3n),4n*BigInt(learning.denominator));
}
/** Shared performance and pay, with objective predicates for enabled contracts. */
export function evaluateEmploymentSettlement(contract:ImmutableContract,progressMs:number,durationMs:number,elapsedMs:number,lossPercentagePoints:number,abandoned:boolean,corrections=0){
  if(!activeEmploymentFamily(contract.family))throw Error('employment_family_gated');
  const p=nonnegative(progressMs),d=nonnegative(durationMs),elapsed=nonnegative(elapsedMs),loss=nonnegative(lossPercentagePoints,100);
  const correctionCount=nonnegative(corrections);
  if(d===0n||p>d)throw Error('invalid_employment_progress');
  const usableNumerator=p*100n-loss*d;
  const usable=frac(usableNumerator<0n?0n:usableNumerator,100n*d);
  const o=contract.objectives;
  // Pump functionality follows the authored terminal 100-point loss; Coal
  // retains its original significant-cargo-loss threshold. No simulation.
  const majorLoss=o.primary==='restore-functionality'||o.primary==='restore-without-additional-damage'?loss===100n:loss>=30n;
  let performance:Performance;
  if(abandoned)performance='abandoned';
  else if(p<d||majorLoss||(o.poorOverrunThroughSeconds!==null&&elapsed>BigInt(Math.round(o.poorOverrunThroughSeconds*1000))))performance='failed';
  else if(loss>0n||(o.deadlineSeconds!==null&&elapsed>BigInt(Math.round(o.deadlineSeconds*1000))))performance='poor';
  else if(o.qualityBonus!==null?loss===0n&&(o.qualityBonus!=='no-additional-corrections'||correctionCount===0n):o.bonusWithinSeconds!==null&&elapsed<=BigInt(Math.round(o.bonusWithinSeconds*1000)))performance='excellent';
  else performance='satisfactory';
  const wage=nonnegative(contract.wageCoins);
  const coins=performance==='failed'?roundHalfUp(wage*BigInt(PERFORMANCE_WAGE_PERCENT.failedMaximum)*usable[0],100n*usable[1]):roundHalfUp(wage*BigInt(PERFORMANCE_WAGE_PERCENT[performance]),100n);
  return Object.freeze({performance,coins:safe(coins),usableWork:exactXp(usable[0],usable[1])});
}
