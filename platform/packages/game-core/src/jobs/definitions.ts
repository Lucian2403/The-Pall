/** J3.1 pure authored employment data contract. No selection, clock, persistence or execution. */
import type {MajorSkill, Specialization} from '../character/progression-identities.js';
export type {MajorSkill, Specialization} from '../character/progression-identities.js';

/** Authoritative employment identity and append-only initial Job Board ordering.
 * Gameplay remains in independent reference modules. Never reorder existing IDs. */
export const EMPLOYMENT_PROFESSIONS=Object.freeze([
 {id:'coal-unloading',employer:'depot-foreman',workplace:'depot',enabled:true},
 {id:'steam-pump-maintenance',employer:'maintenance-foreman',workplace:'mechanical-yard',enabled:true},
 {id:'checking-delivery-records',employer:'delivery-clerk',workplace:'depot',enabled:true},
 {id:'strip-condemned-pump',employer:'salvage-foreman',workplace:'mechanical-yard',enabled:true},
 {id:'morning-dressings',employer:'claudia-cyka',workplace:'clinic',enabled:true},
] as const);
export type JobFamily=typeof EMPLOYMENT_PROFESSIONS[number]['id'];
export type Employer=typeof EMPLOYMENT_PROFESSIONS[number]['employer'];
export type Workplace=typeof EMPLOYMENT_PROFESSIONS[number]['workplace'];
export const JOB_FAMILIES:readonly JobFamily[]=Object.freeze(EMPLOYMENT_PROFESSIONS.map(p=>p.id));
export const ACTIVE_EMPLOYMENT_FAMILIES:readonly JobFamily[]=Object.freeze(EMPLOYMENT_PROFESSIONS.filter(p=>p.enabled).map(p=>p.id));
export type ActiveEmploymentFamily=JobFamily;
export function activeEmploymentFamily(value:unknown):value is ActiveEmploymentFamily{return ACTIVE_EMPLOYMENT_FAMILIES.some(f=>f===value);}
export const WORKLOADS=Object.freeze(['small','medium','large'] as const);
export type Workload=typeof WORKLOADS[number];
export const DEMANDS=Object.freeze(['standard','urgent','careful'] as const);
export type Demand=typeof DEMANDS[number];
export type JobResource='stamina'|'composure';
export type JobAttribute='STR'|'DEX'|'INT';
export type EquipmentId='manual-carrying'|'wheelbarrow'|'handcart'|'basic-tools'|'maintenance-toolkit'|'basic-records'|'complete-reference-ledger'|'basic-yard-tools'|'salvage-toolkit'|'manual-dressings'|'prepared-dressings';
export type ConditionId='intact'|'damaged'|'poorly-secured'|'pressure-leak'|'blocked-valve'|'loose-connection'|'worn-seal'|'complete'|'incomplete'|'inconsistent'|'rusted-fittings'|'loose-mountings'|'mixed-salvage'|'faded-removal-marks'|'routine-round'|'limited-linen'|'complex-notes'|'behind-schedule';
export type NoticeId='coal-manual'|'coal-wheelbarrow'|'coal-standard'|'coal-urgent'|'coal-damaged'|'pump-leak'|'pump-valve'|'pump-careful'|'records-standard'|'records-incomplete'|'records-urgent'|'salvage-standard'|'salvage-rusted'|'salvage-careful'|'salvage-urgent'|'dressings-standard'|'dressings-limited'|'dressings-careful'|'dressings-urgent';
export type NoticeGuard='manual-only'|'wheelbarrow-only'|'handcart-available'|'urgent-shift'|'known-torn-sacks'|'reported-pressure-leak'|'known-blockage'|'careful-seals'|'ledger-comparison'|'known-missing-entries'|'urgent-collection'|'salvage-general'|'salvage-rusted'|'salvage-careful'|'salvage-urgent'|'dressings-general'|'dressings-limited'|'dressings-careful'|'dressings-urgent';
export type Objective='deliver-cargo'|'restore-functionality'|'verify-records'|'deliver-without-significant-loss'|'zero-additional-loss'|'restore-without-additional-damage'|'resolve-all-existing-defects'|'verify-without-major-errors'|'resolve-all-existing-discrepancies'|'strip-and-sort'|'strip-without-significant-damage'|'zero-additional-salvage-damage'|'complete-dressing-round'|'complete-without-care-errors'|'no-additional-corrections';
export type Requirements=Readonly<{minimumMajor:0;recommendedMajor:5;minimumRank:0}>;
export type EquipmentConfiguration=Readonly<{equipment:readonly EquipmentId[];weight:number}>;
export type Equipment=Readonly<{id:EquipmentId;label:string;durationPercent:number;costPercent:number;materialUse?:'lower'|'higher'}>;
export type WorkloadTerms=Readonly<{durationSeconds:number;resourcePoints:number;baseCoins:number}>;
export type Notice=Readonly<{id:NoticeId;text:string;guard:NoticeGuard}>;
export type ActionProfile='safe'|'skilled'|'risky';
export type ActionMetadata=Readonly<{
 label:string; profile:ActionProfile; durationSeconds:number; resource:JobResource; costPoints:number;
 baseSuccessPercent:number; ceilingPercent:number; attribute:JobAttribute|null; focus:boolean;
 minimumMajor:0; recommendedMajor:0|5; minimumRank:0; basePracticeXp:0|25|50;
}>;
export type Incident=Readonly<{
 id:string; name:string; description:string; classification:'external'|'avoidable';
 /** Exact rational percentage; no rounded 13.33 weights. */
 baseWeight:Readonly<{numerator:number;denominator:number}>;
 requiresEquipment?:EquipmentId; apparentDiscrepancyOnly?:true;
 actions:readonly ActionMetadata[];
 /** Authored post-decision copy, independent of mechanical consequences. */
 narration?:Readonly<{safe:string;skilled:Readonly<{success:string;failure:string}>;risky:Readonly<{success:string;failure:string}>}>;
 /** A distinct mandatory corrective action where the failed risky act damaged the equipment. */
 riskyCorrection?:Readonly<{label:string;description:string}>;
 /** Approved distinct narrative for a guaranteed Safe fallback after Skilled failure. */
 correctionNarration?:string;
 skilledFailure:Readonly<{description:string;correctionRequired:true}>;
 riskyFailure:Readonly<{description:string;correctionRequired:boolean;irreversibleLossPercentagePoints:0|10|30|100; lossCondition?:'pump-non-operational'}>;
}>;
export type DarkIncident=Readonly<{
 id:string; examine:Readonly<{label:string;outcome:string;durationSeconds:number;resource:JobResource;costPoints:number}>;
 ignore:Readonly<{label:string;outcome:string}>;
}>;
export type Definition=Readonly<{
 id:JobFamily; version:1; name:string; titleVariants?:readonly string[]; employer:Employer; employerName:string; workplace:Workplace; workplaceName:string;
 difficulty:'novice'; major:MajorSkill; specialization:Specialization; relevantAttribute:JobAttribute;
 resource:JobResource; requirements:Requirements;
 workloads:Readonly<Record<Workload,WorkloadTerms>>; conditions:readonly ConditionId[];
 /** Authored compatible employer knowledge for genuine procedural issuance. */
 generationCircumstances?:readonly Readonly<{condition:ConditionId;knownFacts:KnownFacts;demands?:readonly Demand[]}>[];
 equipment:readonly Equipment[]; equipmentConfigurations?:readonly EquipmentConfiguration[]; notices:readonly Notice[];
 objectives:Readonly<{standardPrimary:Objective; carefulPrimary:Objective; carefulBonus:Objective}>;
 incidents:readonly Incident[];
 darkDescription:string; darkIncident?:DarkIncident;
}>;
export type ApproachTerms=Readonly<{durationPercent:number;costPercent:number;avoidableRiskPercent:number}>;
export const APPROACHES=Object.freeze({
 careful:Object.freeze({durationPercent:125,costPercent:80,avoidableRiskPercent:75}),
 standard:Object.freeze({durationPercent:100,costPercent:100,avoidableRiskPercent:100}),
 rushed:Object.freeze({durationPercent:80,costPercent:125,avoidableRiskPercent:125}),
} satisfies Record<string,ApproachTerms>);
export const NOVICE_REQUIREMENTS=Object.freeze({minimumMajor:0,recommendedMajor:5,minimumRank:0} as const);
export const DEMAND_WAGE_PERCENT=Object.freeze({standard:100,urgent:115,careful:110} as const);
export const BASE_WAGES=Object.freeze({small:25,medium:30,large:35} as const);
export const ACTION_PROFILES=Object.freeze({
 safe:Object.freeze({durationSeconds:45,costPoints:2,baseSuccessPercent:100,recommendedMajor:0}),
 skilled:Object.freeze({durationSeconds:25,costPoints:5,baseSuccessPercent:75,recommendedMajor:NOVICE_REQUIREMENTS.recommendedMajor}),
 risky:Object.freeze({durationSeconds:5,costPoints:10,baseSuccessPercent:50,recommendedMajor:NOVICE_REQUIREMENTS.recommendedMajor}),
} as const);
/** Authored action-specific metadata; profile parameters have one authority.
 * Focus defaults to the Skilled profile. Only hazardous actions lower the
 * normal ceiling, and only explicitly authored actions override Focus.
 */
type AuthoredAction = Readonly<{
  label: string;
  resource: JobResource;
  attribute?: JobAttribute | null;
  focus?: boolean;
  ceilingPercent?: number;
  durationSeconds?: number;
  costPoints?: number;
  basePracticeXp: ActionMetadata['basePracticeXp'];
}>;

export function createIncidentAction(profile: ActionProfile, action: AuthoredAction): ActionMetadata {
  return {
    label: action.label,
    profile,
    ...ACTION_PROFILES[profile],
    resource: action.resource,
    durationSeconds: action.durationSeconds ?? ACTION_PROFILES[profile].durationSeconds,
    costPoints: action.costPoints ?? ACTION_PROFILES[profile].costPoints,
    ceilingPercent: action.ceilingPercent ?? 100,
    attribute: action.attribute ?? null,
    focus: action.focus ?? (profile === 'skilled'),
    minimumMajor: NOVICE_REQUIREMENTS.minimumMajor,
    minimumRank: NOVICE_REQUIREMENTS.minimumRank,
    basePracticeXp: action.basePracticeXp,
  };
}

/** Metadata only; actual probability, cooldown, cost and XP accounting is J5/J6. */
export const INCIDENT_BASE=Object.freeze({nonePercent:55,ordinaryPercent:40,darkPercent:5});
export const STRANGE_MARKINGS=Object.freeze({
 id:'strange-markings',repeatable:true,
 examine:Object.freeze({durationSeconds:15,resource:'composure',costPoints:2,guaranteed:true,basePracticeXp:0}),
 ignore:Object.freeze({durationSeconds:0,costPoints:0,guaranteed:true,basePracticeXp:0}),
} as const);
// Guaranteed corrective actions use Safe timing/expenditure, but never award extra practice XP.
export const CORRECTION_PROFILE = Object.freeze({
  durationSeconds: ACTION_PROFILES.safe.durationSeconds,
  costPoints: ACTION_PROFILES.safe.costPoints,
  guaranteed: true,
  additionalPracticeXp: 0,
} as const);
export const PERFORMANCE_WAGE_PERCENT=Object.freeze({excellent:110,satisfactory:100,poor:80,failedMaximum:50,abandoned:0});
export const NOVICE_INCIDENT_TIMING=Object.freeze({productiveSeconds:10,shortDurationFraction:Object.freeze({numerator:1,denominator:2})});
export const INCIDENT_COOLDOWNS=Object.freeze({sameOrdinaryCompletedJobs:2,anyDarkCompletedJobs:5,sameRepeatableDarkCompletedJobs:30});
/** Integer authored values in seconds/points/percent, NOT an execution rounding policy. */
export function contractWage(workload:Workload,demand:Demand):number {
 if(!WORKLOADS.includes(workload)||!DEMANDS.includes(demand))throw Error('invalid_job_wage_terms');
 return Math.floor((BASE_WAGES[workload]*DEMAND_WAGE_PERCENT[demand]+50)/100);
}
export type ObjectiveTerms=Readonly<{primary:Objective;qualityBonus:Objective|null;bonusWithinSeconds:number|null;deadlineSeconds:number|null;poorOverrunThroughSeconds:number|null}>;
export function objectiveTerms(definition:Definition,workload:Workload,demand:Demand):ObjectiveTerms {
 if(!WORKLOADS.includes(workload)||!DEMANDS.includes(demand))throw Error('invalid_job_objective_terms');
 const B=definition.workloads[workload].durationSeconds;
 return deepFreeze({
  primary:demand==='careful'?definition.objectives.carefulPrimary:definition.objectives.standardPrimary,
  qualityBonus:demand==='careful'?definition.objectives.carefulBonus:null,
  bonusWithinSeconds:demand==='careful'?null:B*(demand==='urgent'?80:100)/100,
  deadlineSeconds:demand==='urgent'?B*125/100:null,
  poorOverrunThroughSeconds:demand==='urgent'?B*125*125/10000:null,
 });
}
/** Only these employer-visible facts may justify a locked notice. These are supplied by a
 * future authoritative authored circumstance adapter, not the browser. No shift system. */
export type KnownFacts=Readonly<{
 knownTornSacks?:boolean; shiftDeadlineRepresented?:boolean;
 reportedPressureLeak?:boolean; knownBlockage?:boolean; sealServiceInScope?:boolean;
 ledgerComparison?:boolean; knownMissingEntries?:boolean; collectionDeadlineRepresented?:boolean;
 knownRustedFittings?:boolean; reusableSalvage?:boolean;
 limitedLinen?:boolean; complexWardNotes?:boolean; dressingDeadlineRepresented?:boolean;
}>;
export type CandidateInput=Readonly<{
 family:JobFamily;workload:Workload;demand:Demand;condition:ConditionId;
 availableEquipment:readonly EquipmentId[];knownFacts:KnownFacts;notice:NoticeId;
}>;
export type ContractSource=Readonly<{channel:'board';slot:1|2|3|4|5|6}|{channel:'direct';employer:Employer}>;
export type ContractIdentity=Readonly<{contractId:string;characterId:string;source:ContractSource}>;
export type ImmutableContract=Readonly<{
 identity:ContractIdentity;definitionVersion:1;family:JobFamily;name:string;difficulty:'novice';
 employer:Employer;employerName:string;workplace:Workplace;workplaceName:string;major:MajorSkill;
 specialization:Specialization;relevantAttribute:JobAttribute;requirements:Requirements;
 workload:Workload;demand:Demand;condition:ConditionId;knownFacts:KnownFacts;
 notice:Notice;equipmentOptions:readonly Equipment[];approaches:typeof APPROACHES;
 baseDurationSeconds:number;baseResourcePoints:number;resource:JobResource;wageCoins:number;
 objectives:ObjectiveTerms;incidentCatalogue:readonly Incident[];darkDescription:string;darkIncident?:DarkIncident;
}>;
export function deepFreeze<T>(value:T):T {
 if(value!==null&&typeof value==='object'){
  for(const child of Object.values(value))deepFreeze(child);
  Object.freeze(value);
 }
 return value;
}
export function record(value:unknown):value is Record<string,unknown> {
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
}
export function exactKeys(value:Record<string,unknown>,required:readonly string[],optional:readonly string[]=[]):boolean{
 return required.every(k=>Object.hasOwn(value,k))&&Object.keys(value).every(k=>required.includes(k)||optional.includes(k));
}

export function nonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value === value.trim();
}
