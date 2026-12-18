import {CONDITION_UNITS_PER_POINT as U,type ImmutableContract,type WorkPlan,type ExactXp} from '@the-pall/game-core';
import {formatDuration} from './format-duration';
import {displayNumber,titleCase,type ActivityFact,type ActivityPreview,type PreparationField} from './activity-presentation';
export type IncidentRules=Readonly<{possible:boolean;avoidable:boolean}>;
export type Offer=Omit<ImmutableContract,'incidentCatalogue'|'darkDescription'|'darkIncident'|'condition'|'knownFacts'>&Partial<Pick<ImmutableContract,'condition'|'knownFacts'>>&{incidentRules:IncidentRules};
const objectives:Record<ImmutableContract['objectives']['primary'],string>={
 'deliver-cargo':'Deliver the cargo',
 'restore-functionality':'Restore functionality',
 'verify-records':'Verify the records',
 'deliver-without-significant-loss':'Deliver without significant loss',
 'zero-additional-loss':'No additional coal loss',
 'restore-without-additional-damage':'Restore without additional damage',
 'resolve-all-existing-defects':'Resolve all existing defects',
 'verify-without-major-errors':'Verify without major errors',
 'resolve-all-existing-discrepancies':'Resolve all existing discrepancies',
 'strip-and-sort':'Remove marked plates and fittings; sort usable metal',
 'strip-without-significant-damage':'Strip without significant damage to reusable metal',
 'zero-additional-salvage-damage':'No additional salvage damage',
 'complete-dressing-round':'Complete the assigned dressing round',
 'complete-without-care-errors':'Complete the round without significant care errors',
 'no-additional-corrections':'No additional corrections required'
};
const objectiveText=(id:ImmutableContract['objectives']['primary'])=>objectives[id]??titleCase(id);
export function contractFacts(offer:Offer,accepted=false):ActivityFact[]{
 const o=offer.objectives,r=offer.requirements;
 return [
  {label:'Difficulty',value:[offer.difficulty,offer.workload,offer.demand].filter(Boolean).map(titleCase).join(' · ')},
  ...(!accepted?[{label:'Requirements',value:r.minimumMajor===0&&r.minimumRank===0?'No prior experience':[r.minimumMajor?offer.major+' '+r.minimumMajor:'',r.minimumRank?offer.specialization+' rank '+r.minimumRank:''].filter(Boolean).join(' · ')},...(offer.incidentRules?.possible?[{label:'Risk',value:'Incidents possible'}]:[])]:[]),
  ...(offer.equipmentOptions.length?[{label:offer.employer==='claudia-cyka'?'Dressing method':'Equipment',value:offer.equipmentOptions.map(e=>e.label).join(', ')}]:[]),
  {label:'Primary objective',value:objectiveText(o.primary)+(o.deadlineSeconds!==null?' within '+formatDuration(o.deadlineSeconds):''),emphasis:true},
  ...(o.bonusWithinSeconds!==null?[{label:'Bonus objective',value:'Finish within '+formatDuration(o.bonusWithinSeconds),emphasis:true}]:o.qualityBonus?[{label:'Bonus objective',value:objectiveText(o.qualityBonus),emphasis:true}]:[])
 ];
}
export function preparationFields(offer:Offer,equipment:string,approach:string):PreparationField[]{
 return [
  ...(offer.equipmentOptions.length>1?[{id:'equipment',label:offer.employer==='claudia-cyka'?'Dressing method':offer.equipmentOptions.some(item=>item.materialUse)?'Working approach':'Equipment',value:equipment,options:offer.equipmentOptions.map(item=>({value:item.id,label:item.label+(item.materialUse?' · '+item.materialUse+' material use':'')}))}]:[]),
  ...(Object.keys(offer.approaches).length?[{id:'approach',label:'Approach',value:approach,options:Object.keys(offer.approaches).map(id=>({value:id,label:titleCase(id)}))}]:[])
 ];
}
/** Employment supplies warnings from its own rules; never infer incident
 * availability from a resource or the preview's intentionally secret checkpoint. */
export function employmentWarnings(plan:WorkPlan,rules:IncidentRules,riskPercent?:number):string[]{
 const warnings:string[]=[];
 if(rules.possible)warnings.push('Incidents may cost extra time and resources.');
 if(plan.costs.stamina>0)warnings.push('Low Stamina can cause Fatigue.');
 if(plan.costs.composure>0)warnings.push('Low Composure can cause Stress.');
 if(rules.possible&&rules.avoidable&&riskPercent!==undefined&&riskPercent!==100)
  warnings.push(riskPercent<100?'This approach reduces avoidable risk.':'This approach increases avoidable risk.');
 return warnings;
}
/** The caller supplies applicable warnings. Physical, mental and combined
 * plans share the same display; zero-cost resources are omitted. */
export function workPreview(plan:WorkPlan,warnings:readonly string[]=[]):ActivityPreview{
 const costs=Object.entries(plan.costs).filter(([,units])=>units>0);
 return {metrics:[{label:'Work time',value:formatDuration(Math.ceil(plan.durationMs/1000)),emphasis:true,icon:'time'},
  ...costs.map(([resource,units])=>({label:titleCase(resource)+' cost',value:displayNumber(units/U)+' points',emphasis:true,...(resource==='stamina'?{icon:'stamina' as const}:{})}))],
  ...(warnings.length?{warnings}: {})};
}
export function rewardFacts(result:{coins:number;xp:ExactXp;major:string}):ActivityFact[]{
 return [{label:'Wages',value:result.coins+' coins',emphasis:true,icon:'pay'},{label:result.major+' practice',value:Math.floor(Number(result.xp.numerator)/Number(result.xp.denominator))+' XP'}];
}

