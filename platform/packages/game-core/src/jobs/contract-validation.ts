/** Pure validation of explicitly authored candidates. No enumeration, RNG or persistence. */
import {JOB_FAMILIES,WORKLOADS,DEMANDS,APPROACHES,contractWage,objectiveTerms,deepFreeze,record,exactKeys,nonblank,
 type CandidateInput,type ContractIdentity,type ContractSource,type Definition,
 type ImmutableContract,type JobFamily,type KnownFacts,type Notice,type ConditionId} from './definitions.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';

const fail=(code:string):never=>{throw Error(code);};
const member=<T extends string>(values:readonly T[],value:unknown):value is T=>
 typeof value==='string'&&(values as readonly string[]).includes(value);
function equalData(a:unknown,b:unknown):boolean {
 if(a===b)return true;
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&b.every((x,i)=>Object.hasOwn(a,i)&&equalData(a[i],x));
 if(record(a)&&record(b))return Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&equalData(a[k],b[k]));
 return false;
}
/** Initial release admits only the three exact approved authored version-1 definitions.
 * A future content version requires explicit authoring review, not a lenient fallback. */
export function validateDefinition(value:unknown):Definition {
 if(!record(value)||!member(JOB_FAMILIES,value.id))return fail('unknown_job_definition');
 const canonical=REFERENCE_JOBS[value.id];
 if(!equalData(value,canonical))return fail('invalid_authored_job_definition');
 return canonical;
}

const FACT_KEYS:Readonly<Record<JobFamily,readonly (keyof KnownFacts)[]>>=Object.freeze({
 'coal-unloading':Object.freeze(['knownTornSacks','shiftDeadlineRepresented'] as const),
 'steam-pump-maintenance':Object.freeze(['reportedPressureLeak','knownBlockage','sealServiceInScope'] as const),
 'checking-delivery-records':Object.freeze(['ledgerComparison','knownMissingEntries','collectionDeadlineRepresented'] as const),
 'strip-condemned-pump':Object.freeze(['knownRustedFittings','reusableSalvage'] as const),
 'morning-dressings':Object.freeze(['limitedLinen','complexWardNotes','dressingDeadlineRepresented'] as const),
});
// These predicates are shared by fact validation and notice compatibility.
function isDamagedCargo(condition: ConditionId): boolean {
  return condition === 'damaged';
}
function isBlockedValve(condition: ConditionId): boolean {
  return condition === 'blocked-valve';
}
function isIncompleteRecords(condition: ConditionId): boolean {
  return condition === 'incomplete';
}
function isUrgentDemand(demand: CandidateInput['demand']): boolean {
  return demand === 'urgent';
}
function isCarefulDemand(demand: CandidateInput['demand']): boolean {
  return demand === 'careful';
}

function validateFacts(family:JobFamily,condition:ConditionId,demand:CandidateInput['demand'],value:unknown):KnownFacts {
 if(!record(value)||!exactKeys(value,[],FACT_KEYS[family])||
   !Object.values(value).every(x=>typeof x==='boolean'))return fail('invalid_job_known_facts');
 const facts=value as KnownFacts;
 if((facts.knownTornSacks&&!isDamagedCargo(condition))||
    (facts.shiftDeadlineRepresented&&!isUrgentDemand(demand))||
    (facts.reportedPressureLeak&&condition!=='pressure-leak'&&condition!=='loose-connection')||
    (facts.knownBlockage&&!isBlockedValve(condition))||
    (facts.sealServiceInScope&&!isCarefulDemand(demand))||
    (facts.knownMissingEntries&&!isIncompleteRecords(condition))||
    (facts.collectionDeadlineRepresented&&!isUrgentDemand(demand))||
    (facts.knownRustedFittings&&condition!=='rusted-fittings')||
    (facts.reusableSalvage&&condition!=='mixed-salvage')||
    (facts.limitedLinen&&condition!=='limited-linen')||
    (facts.complexWardNotes&&condition!=='complex-notes')||
    (facts.dressingDeadlineRepresented&&!isUrgentDemand(demand)))return fail('incompatible_job_known_facts');
 return {...facts};
}
type Circumstances=Omit<CandidateInput,'notice'>;
function readCircumstances(value:unknown):Circumstances {
 if(!record(value)||!exactKeys(value,['family','workload','demand','condition','availableEquipment','knownFacts'])||
  !member(JOB_FAMILIES,value.family)||!member(WORKLOADS,value.workload)||!member(DEMANDS,value.demand))
   return fail('invalid_job_circumstances');
 const def:Definition=REFERENCE_JOBS[value.family];
 if(!member(def.conditions,value.condition))return fail('incompatible_job_condition');
 const options=value.availableEquipment;
 if(!Array.isArray(options)||(options.length===0&&def.equipment.length!==0)||Array.from(options).some(x=>!member(def.equipment.map(e=>e.id),x))||
    new Set(options).size!==options.length)return fail('invalid_job_equipment');
 const availableEquipment=def.equipment.filter(e=>options.includes(e.id)).map(e=>e.id);
 return {family:value.family,workload:value.workload,demand:value.demand,condition:value.condition,
  availableEquipment,knownFacts:validateFacts(value.family,value.condition,value.demand,value.knownFacts)};
}
function guard(notice:Notice,c:Circumstances):boolean {
 const f=c.knownFacts;
 switch(notice.guard){
  case 'manual-only':return c.availableEquipment.length===1&&c.availableEquipment.includes('manual-carrying');
  case 'wheelbarrow-only':return c.availableEquipment.includes('wheelbarrow')&&!c.availableEquipment.includes('handcart');
  case 'handcart-available':return c.availableEquipment.includes('handcart');
  case 'urgent-shift':return isUrgentDemand(c.demand)&&f.shiftDeadlineRepresented===true;
  case 'known-torn-sacks':return isDamagedCargo(c.condition)&&f.knownTornSacks===true;
  case 'reported-pressure-leak':return f.reportedPressureLeak===true&&
   (c.availableEquipment.includes('basic-tools')||c.availableEquipment.includes('maintenance-toolkit'));
  case 'known-blockage':return isBlockedValve(c.condition)&&f.knownBlockage===true;
  case 'careful-seals':return isCarefulDemand(c.demand)&&f.sealServiceInScope===true;
  case 'ledger-comparison':return f.ledgerComparison===true;
  case 'known-missing-entries':return isIncompleteRecords(c.condition)&&f.knownMissingEntries===true;
  case 'urgent-collection':return isUrgentDemand(c.demand)&&f.collectionDeadlineRepresented===true;
  case 'salvage-general':return c.family==='strip-condemned-pump';
  case 'salvage-rusted':return c.family==='strip-condemned-pump'&&c.condition==='rusted-fittings'&&f.knownRustedFittings===true;
  case 'salvage-careful':return c.family==='strip-condemned-pump'&&isCarefulDemand(c.demand)&&c.condition==='mixed-salvage'&&f.reusableSalvage===true;
  case 'salvage-urgent':return c.family==='strip-condemned-pump'&&isUrgentDemand(c.demand);
  case 'dressings-general':return c.family==='morning-dressings';
  case 'dressings-limited':return c.family==='morning-dressings'&&c.condition==='limited-linen'&&f.limitedLinen===true;
  case 'dressings-careful':return c.family==='morning-dressings'&&isCarefulDemand(c.demand)&&c.condition==='complex-notes'&&f.complexWardNotes===true;
  case 'dressings-urgent':return c.family==='morning-dressings'&&isUrgentDemand(c.demand)&&c.condition==='behind-schedule'&&f.dressingDeadlineRepresented===true;
 }
}
/** Returns only compatible reviewed copy, in authored order. Empty means no offer.
 * This is not candidate generation or selection (J3.2). */
export function compatibleNotices(value:unknown):readonly Notice[] {
 const c=readCircumstances(value);
 return deepFreeze(REFERENCE_JOBS[c.family].notices.filter(n=>guard(n,c)));
}
export function validateCandidate(value:unknown):CandidateInput {
 if(!record(value)||!exactKeys(value,['family','workload','demand','condition','availableEquipment','knownFacts','notice']))
  return fail('invalid_job_candidate');
 const {notice,...circumstances}=value;
 const c=readCircumstances(circumstances);
 const selected=REFERENCE_JOBS[c.family].notices.find(n=>n.id===notice);
 if(!selected||!guard(selected,c))return fail('incompatible_job_notice');
 return deepFreeze({...c,notice:selected.id});
}
/** Pure gate for existing authored novice requirements. No display offsets or effective levels. 
 * Authoritative progression provider, full character eligibility and location validation are later gates. */
export function meetsNoviceSkillRequirements(rawMajor:unknown,rawRank:unknown):boolean {
 return typeof rawMajor==='number'&&Number.isInteger(rawMajor)&&rawMajor>=0&&rawMajor<=100&&
  typeof rawRank==='number'&&Number.isInteger(rawRank)&&rawRank>=0&&rawRank<=6;
}
function readIdentity(value:unknown,def:Definition):ContractIdentity {
 if(!record(value)||!exactKeys(value,['contractId','characterId','source'])||
   !nonblank(value.contractId)||!nonblank(value.characterId)||!record(value.source))
  return fail('invalid_contract_identity');
 const s=value.source;
 let source:ContractSource;
 if(s.channel==='board'&&exactKeys(s,['channel','slot'])&&typeof s.slot==='number'&&
   Number.isInteger(s.slot)&&s.slot>=1&&s.slot<=6){
  source={channel:'board',slot:s.slot as 1|2|3|4|5|6};
 }else if(s.channel==='direct'&&exactKeys(s,['channel','employer'])&&s.employer===def.employer){
  source={channel:'direct',employer:def.employer};
 }else return fail('invalid_contract_source');
 return {contractId:value.contractId,characterId:value.characterId,source};
}
/** Caller supplies a server-assigned identity and an already authored candidate.
 * No ID generation, board slot allocation, acceptance or external writes here.
 * Every execution-critical definition term is copied into a frozen snapshot. */
export function snapshotContract(identityInput:unknown,candidateInput:unknown,displayTitle?:string):ImmutableContract {
 const candidate=validateCandidate(candidateInput);
 const d:Definition=REFERENCE_JOBS[candidate.family];
 const identity=readIdentity(identityInput,d);
 const notice=d.notices.find(n=>n.id===candidate.notice);
 if(!notice)return fail('incompatible_job_notice');
 if(displayTitle!==undefined&&(!d.titleVariants||!d.titleVariants.includes(displayTitle)))return fail('invalid_job_title');
 const workload=d.workloads[candidate.workload];
 return deepFreeze({
  identity,definitionVersion:d.version,family:d.id,name:displayTitle??d.titleVariants?.[0]??d.name,difficulty:d.difficulty,
  employer:d.employer,employerName:d.employerName,workplace:d.workplace,workplaceName:d.workplaceName,
  major:d.major,specialization:d.specialization,relevantAttribute:d.relevantAttribute,
  requirements:{...d.requirements},workload:candidate.workload,demand:candidate.demand,
  condition:candidate.condition,knownFacts:{...candidate.knownFacts},notice:{...notice},
  equipmentOptions:d.equipment.filter(e=>candidate.availableEquipment.includes(e.id)).map(e=>({...e})),
  approaches:APPROACHES,baseDurationSeconds:workload.durationSeconds,baseResourcePoints:workload.resourcePoints,
  resource:d.resource,wageCoins:contractWage(candidate.workload,candidate.demand),
  objectives:objectiveTerms(d,candidate.workload,candidate.demand),
  incidentCatalogue:d.incidents,darkDescription:d.darkDescription,
  ...(d.darkIncident?{darkIncident:d.darkIncident}:{}),
 });
}
