/** Pure retained-offer and pre-start lifecycle. Database adapter must perform
 * all transitions under the authenticated character lock, using authoritative
 * location/progression and a server-only entropy/identity provider. */
import {APPROACHES,ACTIVE_EMPLOYMENT_FAMILIES,activeEmploymentFamily,type EquipmentId,type ImmutableContract} from './definitions.js';
import {emptyBoard,generateBoard,generateDirectOffer,replaceBoardOffer,replaceDirectOffer,type BoardState,type GenerationSource} from './generator.js';
import {enumerateReferenceCandidates,referenceOfferIssuer,type ReferenceCircumstance,type ReferenceGenerationContext} from './reference-generator.js';
import type {DrawIndex,GenerationProgression,EmployerSite} from './generator-selection.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';
import type {EmploymentApproach} from './employment-rules.js';

export const EMPLOYMENT_SITES:readonly EmployerSite[]=Object.freeze(ACTIVE_EMPLOYMENT_FAMILIES.map(f=>Object.freeze({employer:REFERENCE_JOBS[f].employer,workplace:REFERENCE_JOBS[f].workplace})));
export type EmploymentLocation=Readonly<{id:string;travelling:boolean}>;
type Preparation=Readonly<{equipment:EquipmentId;approach:EmploymentApproach}>;
export type AcceptedEmployment=Readonly<{
 contract:ImmutableContract;phase:'accepted'|'reported'|'inspected'|'prepared'|'started';
 preparation:Preparation|null;runId:string|null;
}>;
export type EmploymentOffers=Readonly<{
 board:BoardState<ImmutableContract>;directOffers:Readonly<Record<string,ImmutableContract>>;accepted:AcceptedEmployment|null;
}>;
export function initialEmploymentOffers(characterId:string):EmploymentOffers{
 return Object.freeze({board:emptyBoard<ImmutableContract>(characterId,'initial'),directOffers:Object.freeze({}),accepted:null});
}
/** Only approved compatible tuples are admitted. Site/available equipment and
 * any real represented shift must be provided by an authoritative caller.
 * No fake shift deadline or implied stock subsystem is generated here. */
export function employmentGenerationContext(circumstances:readonly ReferenceCircumstance[],progression:GenerationProgression,availableSites:readonly EmployerSite[],proceduralEquipment?:true):ReferenceGenerationContext{
 if(circumstances.some(c=>!activeEmploymentFamily(c.family)))throw Error('employment_family_gated');
 return {candidates:enumerateReferenceCandidates(circumstances),progression,proceduralEquipment,availableSites:availableSites.filter(s=>EMPLOYMENT_SITES.some(a=>a.employer===s.employer&&a.workplace===s.workplace))};
}
function activeOnly(context:ReferenceGenerationContext){
 if(context.candidates.some(c=>!activeEmploymentFamily(c.family)||!activeEmploymentFamily(c.terms.family)))throw Error('employment_family_gated');
}
function at(location:EmploymentLocation,id:string){
 if(location.travelling||location.id!==id)throw Error('employment_wrong_location');
}
export function issueEmploymentBoard(state:EmploymentOffers,location:EmploymentLocation,context:ReferenceGenerationContext,draw:DrawIndex,allocate:(source:GenerationSource)=>string):EmploymentOffers{
 activeOnly(context);at(location,'job-board');
 const board=generateBoard(state.board,context,draw,referenceOfferIssuer(state.board.characterId,allocate,context.proceduralEquipment?draw:undefined));
 return board===state.board?state:Object.freeze({...state,board});
}
export function issueEmploymentDirect(state:EmploymentOffers,location:EmploymentLocation,context:ReferenceGenerationContext,draw:DrawIndex,allocate:(source:GenerationSource)=>string,employerId?:string):EmploymentOffers{
 activeOnly(context);
 const site=context.availableSites.find(s=>s.workplace===location.id&&!location.travelling&&(employerId===undefined||s.employer===employerId));
 if(!site)throw Error('employment_wrong_location');
 const retained=state.directOffers[site.employer]??null;
 const direct=generateDirectOffer(state.board.characterId,site,retained,context,draw,referenceOfferIssuer(state.board.characterId,allocate,context.proceduralEquipment?draw:undefined));
 return direct===retained?state:Object.freeze({...state,directOffers:Object.freeze({...state.directOffers,...(direct?{[site.employer]:direct}:{})})});
}
export function acceptEmploymentOffer(state:EmploymentOffers,location:EmploymentLocation,contractId:string):EmploymentOffers{
 if(state.accepted)throw Error('employment_already_accepted');
 const slot=state.board.slots.find(s=>s.status==='offered'&&'offer' in s&&s.offer.identity.contractId===contractId);
 const boardContract=slot&&'offer' in slot?slot.offer:null;
 const direct=Object.values(state.directOffers).find(offer=>offer.identity.contractId===contractId)??null;
 const contract=boardContract??direct;
 if(!contract||!activeEmploymentFamily(contract.family)||contract.identity.characterId!==state.board.characterId)throw Error('employment_offer_not_found');
 at(location,contract.identity.source.channel==='board'?'job-board':contract.workplace);
 const board=slot?Object.freeze({...state.board,slots:Object.freeze(state.board.slots.map(s=>s===slot&&'offer' in s?Object.freeze({...s,status:'reserved' as const}):s))}):state.board;
 return Object.freeze({...state,board,accepted:Object.freeze({contract,phase:'accepted' as const,preparation:null,runId:null})});
}
function requireAccepted(state:EmploymentOffers,id:string,phase:AcceptedEmployment['phase']){
 const accepted=state.accepted;
 if(!accepted||accepted.contract.identity.contractId!==id||accepted.phase!==phase)throw Error('employment_stale_contract');
 return accepted;
}
export function reportEmploymentOffer(state:EmploymentOffers,location:EmploymentLocation,id:string):EmploymentOffers{
 const accepted=requireAccepted(state,id,'accepted');at(location,accepted.contract.workplace);
 return Object.freeze({...state,accepted:Object.freeze({...accepted,phase:'reported' as const})});
}
export function inspectEmploymentOffer(state:EmploymentOffers,location:EmploymentLocation,id:string):EmploymentOffers{
 const accepted=requireAccepted(state,id,'reported');at(location,accepted.contract.workplace);
 return Object.freeze({...state,accepted:Object.freeze({...accepted,phase:'inspected' as const})});
}
export function prepareEmploymentOffer(state:EmploymentOffers,location:EmploymentLocation,id:string,equipment:EquipmentId,approach:EmploymentApproach):EmploymentOffers{
 const accepted=state.accepted;
 if(!accepted||accepted.contract.identity.contractId!==id||!['inspected','prepared'].includes(accepted.phase))throw Error('employment_stale_contract');
 at(location,accepted.contract.workplace);
 if(!accepted.contract.equipmentOptions.some(e=>e.id===equipment)||!Object.hasOwn(APPROACHES,approach))throw Error('employment_invalid_preparation');
 return Object.freeze({...state,accepted:Object.freeze({...accepted,phase:'prepared' as const,preparation:Object.freeze({equipment,approach})})});
}
/** Mark only alongside successful existing Activity Engine commitment, never
 * on arrival or an unconfirmed preparation. */
export function markEmploymentStarted(state:EmploymentOffers,location:EmploymentLocation,id:string,runId:string):EmploymentOffers{
 const accepted=requireAccepted(state,id,'prepared');at(location,accepted.contract.workplace);
 if(!accepted.preparation||!runId||runId.trim()!==runId)throw Error('employment_invalid_start');
 return Object.freeze({...state,accepted:Object.freeze({...accepted,phase:'started' as const,runId})});
}
export function cancelEmploymentOffer(state:EmploymentOffers,id:string):EmploymentOffers{
 const accepted=state.accepted;
 if(!accepted||accepted.contract.identity.contractId!==id||accepted.phase==='started')throw Error('employment_cannot_cancel');
 const source=accepted.contract.identity.source;
 const board=source.channel==='board'?Object.freeze({...state.board,slots:Object.freeze(state.board.slots.map(s=>s.position===source.slot&&s.status==='reserved'&&'offer' in s&&s.offer.identity.contractId===id?Object.freeze({...s,status:'offered' as const}):s))}):state.board;
 return Object.freeze({...state,board,accepted:null});
}
/** Call exactly once in the transaction that verifies terminal engine state
 * and pays wages/XP. Replacement only targets the consumed source. */
export function replaceSettledEmploymentOffer(state:EmploymentOffers,id:string,runId:string,context:ReferenceGenerationContext,draw:DrawIndex,allocate:(source:GenerationSource)=>string):EmploymentOffers{
 activeOnly(context);const accepted=requireAccepted(state,id,'started');
 if(accepted.runId!==runId)throw Error('employment_stale_run');
 const source=accepted.contract.identity.source,issue=referenceOfferIssuer(state.board.characterId,allocate,context.proceduralEquipment?draw:undefined);
 if(source.channel==='board'){
  const slot=state.board.slots[source.slot-1];
  if(!slot||slot.status!=='reserved'||!('offer' in slot)||slot.offer.identity.contractId!==id)throw Error('employment_reservation_missing');
  const board=replaceBoardOffer(state.board,source.slot,id,context,draw,issue);
  return Object.freeze({...state,board,accepted:null});
 }
 const retained=state.directOffers[source.employer];
 if(!retained||retained.identity.contractId!==id)throw Error('employment_reservation_missing');
 const site={employer:accepted.contract.employer,workplace:accepted.contract.workplace};
 const direct=replaceDirectOffer(state.board.characterId,site,retained,id,context,draw,issue);
 const directOffers={...state.directOffers};
 if(direct)directOffers[source.employer]=direct;else delete directOffers[source.employer];
 return Object.freeze({...state,directOffers:Object.freeze(directOffers),accepted:null});
}
