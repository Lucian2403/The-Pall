/** Approved initial content adapter. The universal selector operates on
 * canonical professions, not this three-family catalogue. All circumstances
 * are explicit reviewed possibilities supplied by a trusted caller; no invented
 * shift, tool, fault or employer availability. Not a player-facing route.
 */
import type {ProfessionIdentity} from '../character/progression-identities.js';
import {type CandidateInput, type ImmutableContract} from './definitions.js';
import {compatibleNotices, validateCandidate, snapshotContract} from './contract-validation.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';
import type {SelectionCandidate} from './generator-selection.js';
import type {IssueOffer, GenerationSource} from './generator.js';

export type ReferenceCircumstance = Omit<CandidateInput, 'notice'>;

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
      const definition = REFERENCE_JOBS[terms.family];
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
  characterId: string, allocateContractId: (source: GenerationSource) => string,
): IssueOffer<CandidateInput, ImmutableContract> {
  return (candidate, source) => {
    // Re-derive candidate authority from the approved data before snapshotting.
    const terms = validateCandidate(candidate.terms);
    const definition = REFERENCE_JOBS[terms.family];
    if (candidate.candidateId !== candidateId(terms) || candidate.family !== definition.id ||
        candidate.major !== definition.major || candidate.specialization !== definition.specialization ||
        candidate.employer !== definition.employer || candidate.workplace !== definition.workplace ||
        candidate.minimumMajor !== definition.requirements.minimumMajor ||
        candidate.recommendedMajor !== definition.requirements.recommendedMajor ||
        candidate.minimumRank !== definition.requirements.minimumRank ||
        candidate.minimumGapException !== undefined || candidate.otherRequirementsMet !== true)
      throw Error('invalid_reference_generation_candidate');
    return snapshotContract({contractId: allocateContractId(source), characterId, source}, terms);
  };
}
