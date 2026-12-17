/** Approved initial content adapter. The universal selector operates on
 * canonical professions, not this three-family catalogue. All circumstances
 * are explicit reviewed possibilities supplied by a trusted caller; no invented
 * shift, tool, fault or employer availability. Not a player-facing route.
 */
import type {ProfessionIdentity} from '../character/progression-identities.js';
import {type CandidateInput, type ImmutableContract, type Definition} from './definitions.js';
import {compatibleNotices, validateCandidate, snapshotContract} from './contract-validation.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';
import type {SelectionCandidate, DrawIndex, GenerationContext} from './generator-selection.js';
import type {IssueOffer, GenerationSource} from './generator.js';

export type ReferenceCircumstance = Omit<CandidateInput, 'notice'>;
/** Explicit contexts retain authored terms; procedural contexts draw at issuance. */
export type ReferenceGenerationContext=GenerationContext<CandidateInput>&Readonly<{proceduralEquipment?:true}>;
function drawTerms(terms:CandidateInput,definition:Definition,draw:DrawIndex):CandidateInput{
 const configurations=definition.equipmentConfigurations;
 if(!configurations)return terms;
 const {notice,...circumstances}=terms;
 // Fail closed, never renormalize weights due to incompatible advertisements.
 const options=configurations.map(({equipment,weight})=>{
  if(!Number.isSafeInteger(weight)||weight<=0)throw Error('invalid_equipment_weight');
  const c={...circumstances,availableEquipment:equipment};
  const notices=compatibleNotices(c);
  if(!notices.length)throw Error('equipment_configuration_without_notice');
  return {c,notices,weight};
 });
 const total=options.reduce((sum,o)=>sum+o.weight,0);
 if(!Number.isSafeInteger(total)||total<=0)throw Error('invalid_equipment_weight');
 let index=draw(total);
 if(!Number.isSafeInteger(index)||index<0||index>=total)throw Error('invalid_equipment_draw');
 for(const option of options){
  if(index>=option.weight){index-=option.weight;continue;}
  const compatible=option.notices.find(n=>n.id===notice);
  const selected=compatible??option.notices[option.notices.length===1?0:draw(option.notices.length)];
  if(!selected)throw Error('invalid_notice_draw');
  return validateCandidate({...option.c,notice:selected.id});
 }
 throw Error('invalid_equipment_draw');
}

/** Identity contains all normalized authored terms, not a seed or a guess
 * about the selected incident. Equivalent property/equipment orders dedupe.
 */
function candidateId(candidate: CandidateInput): string {
  const definition = REFERENCE_JOBS[candidate.family];
  const known = Object.entries(candidate.knownFacts).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return JSON.stringify([
    candidate.family, definition.version, candidate.workload, candidate.demand,
    candidate.condition, candidate.availableEquipment, known, candidate.notice,
  ]);
}

export function enumerateReferenceCandidates(
  circumstances: readonly ReferenceCircumstance[],
): readonly SelectionCandidate<CandidateInput>[] {
  const candidates = new Map<string, SelectionCandidate<CandidateInput>>();
  for (const circumstance of circumstances) {
    // Existing validator owns every compatibility rule. No compatible notice
    // means no candidate; contradictory/malformed authored inputs fail closed.
    for (const notice of compatibleNotices(circumstance)) {
      const terms = validateCandidate({...circumstance, notice: notice.id});
      const definition:Definition = REFERENCE_JOBS[terms.family];
      const id = candidateId(terms);
      if (candidates.has(id)) continue;
      // Each approved reference module is checked against ProfessionIdentity.
      const profession = {major: definition.major, specialization: definition.specialization} as ProfessionIdentity;
      candidates.set(id, Object.freeze({
        ...profession, candidateId: id, family: definition.id,
        employer: definition.employer, workplace: definition.workplace,
        minimumMajor: definition.requirements.minimumMajor,
        recommendedMajor: definition.requirements.recommendedMajor,
        minimumRank: definition.requirements.minimumRank,
        // No additional attribute/personal-equipment gate is authored for
        // these three novice workloads; explicit employer options were validated.
        otherRequirementsMet: true,
        terms,
      }));
    }
  }
  return Object.freeze([...candidates.values()].sort((a, b) =>
    a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0));
}

/** Actual approved immutable terms are constructed by the existing J3.1
 * snapshot builder, not a second contract formula. Identity allocation is
 * injected; the future owner-locked service commits the result and history.
 */
export function referenceOfferIssuer(
  characterId: string, allocateContractId: (source: GenerationSource) => string, drawEquipment?:DrawIndex,
): IssueOffer<CandidateInput, ImmutableContract> {
  return (candidate, source) => {
    // Re-derive candidate authority from the approved data before snapshotting.
    const terms = validateCandidate(candidate.terms);
    const definition:Definition = REFERENCE_JOBS[terms.family];
    if (candidate.candidateId !== candidateId(terms) || candidate.family !== definition.id ||
        candidate.major !== definition.major || candidate.specialization !== definition.specialization ||
        candidate.employer !== definition.employer || candidate.workplace !== definition.workplace ||
        candidate.minimumMajor !== definition.requirements.minimumMajor ||
        candidate.recommendedMajor !== definition.requirements.recommendedMajor ||
        candidate.minimumRank !== definition.requirements.minimumRank ||
        candidate.minimumGapException !== undefined || candidate.otherRequirementsMet !== true)
      throw Error('invalid_reference_generation_candidate');
    const prepared=drawEquipment?drawTerms(terms,definition,drawEquipment):terms;
    const titles:Definition['titleVariants']=definition.titleVariants;
    const title=titles?.[drawEquipment?drawEquipment(titles.length):0];
    return snapshotContract({contractId: allocateContractId(source), characterId, source}, prepared,title);
  };
}
