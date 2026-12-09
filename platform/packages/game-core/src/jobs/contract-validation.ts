/** Pure validation of explicitly authored candidates. No enumeration, RNG or persistence. */
import {JOB_FAMILIES,WORKLOADS,DEMANDS,APPROACHES,contractWage,objectiveTerms,deepFreeze,record,exactKeys,
 type CandidateInput,type ContractIdentity,type ContractSource,type Definition,type EquipmentId,
 type ImmutableContract,type JobFamily,type KnownFacts,type Notice,type NoticeId,type ConditionId} from './definitions.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';

const fail=(code:string):never=>{throw Error(code);};
const owns=(value:object,key:unknown):key is string=>typeof key==='string'&&Object.hasOwn(value,key);
const member=<T extends string>(values:readonly T[],value:unknown):value is T=>
 typeof value==='string'&&(values as readonly string[]).includes(value);
function equalData(a:unknown,b:unknown):boolean {
 if(a===b)return true;
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>equalData(x,b[i]));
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
});
function validateFacts(family:JobFamily,condition:ConditionId,demand:CandidateInput['demand'],value:unknown):KnownFacts {
 if(!record(value)||!exactKeys(value,[],FACT_KEYS[family])||
   !Object.values(value).every(x=>typeof x==='boolean'))return fail('invalid_job_known_facts');
 const facts=value as KnownFacts;
 if((facts.knownTornSacks&&condition!=='damaged')||
    (facts.shiftDeadlineRepresented&&demand!=='urgent')||
    (facts.reportedPressureLeak&&condition!=='pressure-leak'&&condition!=='loose-connection')||
    (facts.knownBlockage&&condition!=='blocked-valve')||
    (facts.sealServiceInScope&&demand!=='careful')||
    (facts.knownMissingEntries&&condition!=='incomplete')||
    (facts.collectionDeadlineRepresented&&demand!=='urgent'))return fail('incompatible_job_known_facts');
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
 if(!Array.isArray(options)||options.length===0||options.some(x=>!member(def.equipment.map(e=>e.id),x))||
    new Set(options).size!==options.length)return fail('invalid_job_equipment');
 const availableEquipment=def.equipment.filter(e=>options.includes(e.id)).map(e=>e.id);
 return {family:value.family,workload:value.workload,demand:value.demand,condition:value.condition,
  availableEquipment,knownFacts:validateFacts(value.family,value.condition,value.demand,value.knownFacts)};
}
function guard(notice:Notice,c:Circumstances):boolean {
 const f=c.knownFacts;
 switch(notice.guard){
  case 'handcart-available':return c.availableEquipment.includes('handcart');
  case 'urgent-shift':return c.demand==='urgent'&&f.shiftDeadlineRepresented===true;
  case 'known-torn-sacks':return c.condition==='damaged'&&f.knownTornSacks===true;
  case 'reported-pressure-leak':return f.reportedPressureLeak===true&&
   (c.availableEquipment.includes('basic-tools')||c.availableEquipment.includes('maintenance-toolkit'));
  case 'known-blockage':return c.condition==='blocked-valve'&&f.knownBlockage===true;
  case 'careful-seals':return c.demand==='careful'&&f.sealServiceInScope===true;
  case 'ledger-comparison':return f.ledgerComparison===true;
  case 'known-missing-entries':return c.condition==='incomplete'&&f.knownMissingEntries===true;
  case 'urgent-collection':return c.demand==='urgent'&&f.collectionDeadlineRepresented===true;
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
function nonblank(value:unknown):value is string {
 return typeof value==='string'&&value.trim().length>0&&value===value.trim();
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
export function snapshotContract(identityInput:unknown,candidateInput:unknown):ImmutableContract {
 const candidate=validateCandidate(candidateInput);
 const d:Definition=REFERENCE_JOBS[candidate.family];
 const identity=readIdentity(identityInput,d);
 const notice=d.notices.find(n=>n.id===candidate.notice);
 if(!notice)return fail('incompatible_job_notice');
 const workload=d.workloads[candidate.workload];
 return deepFreeze({
  identity,definitionVersion:d.version,family:d.id,name:d.name,difficulty:d.difficulty,
  employer:d.employer,employerName:d.employerName,workplace:d.workplace,workplaceName:d.workplaceName,
  major:d.major,specialization:d.specialization,relevantAttribute:d.relevantAttribute,
  requirements:{...d.requirements},workload:candidate.workload,demand:candidate.demand,
  condition:candidate.condition,knownFacts:{...candidate.knownFacts},notice:{...notice},
  equipmentOptions:d.equipment.filter(e=>candidate.availableEquipment.includes(e.id)).map(e=>({...e})),
  approaches:APPROACHES,baseDurationSeconds:workload.durationSeconds,baseResourcePoints:workload.resourcePoints,
  resource:d.resource,wageCoins:contractWage(candidate.workload,candidate.demand),
  objectives:objectiveTerms(d,candidate.workload,candidate.demand),
  incidentCatalogue:d.incidents,darkDescription:d.darkDescription,
 });
}
