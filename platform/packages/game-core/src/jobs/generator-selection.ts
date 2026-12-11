/** Pure J3.2 selection. No random source, persistence, clock or gameplay state
 * owner here. Only validated, explicitly authored candidate pools may enter.
 */
import {PROGRESSION_IDENTITIES, type MajorSkill, type Specialization, type ProfessionIdentity} from '../character/progression-identities.js';
import {exactKeys, record, nonblank} from './definitions.js';

const MAJORS = Object.keys(PROGRESSION_IDENTITIES) as MajorSkill[];
const SPECIALIZATIONS = MAJORS.flatMap<Specialization>(major => [...PROGRESSION_IDENTITIES[major]]);
export const PROFESSION_CATEGORIES = Object.freeze(['established', 'developing', 'exploratory'] as const);
export type ProfessionCategory = typeof PROFESSION_CATEGORIES[number];
export type GenerationProgression = Readonly<{
  rawMajor: Readonly<Record<MajorSkill, number>>;
  rank: Readonly<Record<Specialization, number>>;
}>;
export type EmployerSite = Readonly<{employer: string; workplace: string}>;
export type SelectionCandidate<T> = ProfessionIdentity & Readonly<{
  candidateId: string;
  family: string;
  employer: string;
  workplace: string;
  minimumMajor: number;
  recommendedMajor: number;
  minimumRank: number;
  /** Only explicitly approved authored exceptions may exceed the normal gap. */
  minimumGapException?: true;
  /** Applicable authored attribute/equipment requirements already evaluated by
   * the authoritative caller. Never supplied by a browser. */
  otherRequirementsMet: boolean;
  terms: T;
}>;
export type GenerationContext<T> = Readonly<{
  candidates: readonly SelectionCandidate<T>[];
  progression: GenerationProgression;
  availableSites: readonly EmployerSite[];
}>;
/** Caller provides an unbiased integer in [0, upperExclusive). No call for
 * a unique winner or an empty pool. J3.3/4 must own production entropy. */
export type DrawIndex = (upperExclusive: number) => number;
export type Profession = Readonly<{major: MajorSkill; specialization: Specialization}>;
export type HistoryEntry = Profession & Readonly<{lastIssuedOrdinal: number}>;
export type BoardHistory = Readonly<{ordinal: number; entries: readonly HistoryEntry[]}>;

const inRange = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
const compareText = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

export function validProfession(value: Profession): boolean {
  return value !== null && typeof value === 'object' &&
    Object.hasOwn(PROGRESSION_IDENTITIES, value.major) &&
    (PROGRESSION_IDENTITIES[value.major] as readonly string[]).includes(value.specialization);
}
export function professionKey(profession: Profession): string {
  return JSON.stringify([profession.major, profession.specialization]);
}
export function classifyProfessions(progression: GenerationProgression): Readonly<Record<MajorSkill, ProfessionCategory>> {
  if (!record(progression) || !exactKeys(progression, ['rawMajor', 'rank']) ||
      !record(progression.rawMajor) || !exactKeys(progression.rawMajor, MAJORS) ||
      !record(progression.rank) || !exactKeys(progression.rank, SPECIALIZATIONS) ||
      !MAJORS.every(m => inRange(progression.rawMajor[m], 100)) ||
      !SPECIALIZATIONS.every(s => inRange(progression.rank[s], 6))) {
    throw Error('invalid_generation_progression');
  }
  const highest = Math.max(...MAJORS.map(m => progression.rawMajor[m]));
  const result = {} as Record<MajorSkill, ProfessionCategory>;
  for (const major of MAJORS) {
    const level = progression.rawMajor[major];
    result[major] = level === 0 ? 'exploratory' :
      level >= 15 && highest - level <= 10 ? 'established' : 'developing';
  }
  return Object.freeze(result);
}

function prepareGeneration<T>(context: GenerationContext<T>): {
  classes: Readonly<Record<MajorSkill, ProfessionCategory>>;
  candidates: readonly SelectionCandidate<T>[];
} {
  const classes = classifyProfessions(context.progression);
  const seen = new Set<string>();
  if (!Array.isArray(context.availableSites) || !context.availableSites.every(s =>
    s && nonblank(s.employer) && nonblank(s.workplace))) throw Error('invalid_generation_sites');
  if (!Array.isArray(context.candidates)) throw Error('invalid_generation_candidates');
  for (const candidate of context.candidates) {
    if (!candidate || !validProfession(candidate) || !nonblank(candidate.candidateId) ||
        !nonblank(candidate.family) || !nonblank(candidate.employer) || !nonblank(candidate.workplace) ||
        !inRange(candidate.minimumMajor, 100) || !inRange(candidate.recommendedMajor, 100) ||
        !inRange(candidate.minimumRank, 6) || candidate.minimumMajor > candidate.recommendedMajor ||
        (candidate.minimumGapException !== undefined && candidate.minimumGapException !== true) ||
        (candidate.recommendedMajor - candidate.minimumMajor > 5 && !candidate.minimumGapException) ||
        typeof candidate.otherRequirementsMet !== 'boolean' || seen.has(candidate.candidateId)) {
      throw Error('invalid_generation_candidate');
    }
    seen.add(candidate.candidateId);
  }
  // Array.isArray narrows readonly arrays to any[] in TypeScript; retain the
  // checked candidate element type at the filtering boundary.
  const candidates = context.candidates.filter((c: SelectionCandidate<T>) =>
    c.otherRequirementsMet &&
    context.progression.rawMajor[c.major] >= c.minimumMajor &&
    context.progression.rank[c.specialization] >= c.minimumRank &&
    context.availableSites.some(s => s.employer === c.employer && s.workplace === c.workplace));
  return {classes, candidates};
}
export function eligibleCandidates<T>(context: GenerationContext<T>): readonly SelectionCandidate<T>[] {
  return prepareGeneration(context).candidates;
}

export function emptyBoardHistory(): BoardHistory {
  return Object.freeze({ordinal: 0, entries: Object.freeze([])});
}
export function validateBoardHistory(history: BoardHistory): void {
  if (!history || !inRange(history.ordinal, Number.MAX_SAFE_INTEGER) || !Array.isArray(history.entries))
    throw Error('invalid_board_history');
  const professions = new Set<string>();
  const ordinals = new Set<number>();
  for (const entry of history.entries) {
    if (!validProfession(entry) || !inRange(entry.lastIssuedOrdinal, history.ordinal) ||
        entry.lastIssuedOrdinal === 0 || professions.has(professionKey(entry)) ||
        ordinals.has(entry.lastIssuedOrdinal)) throw Error('invalid_board_history');
    professions.add(professionKey(entry));
    ordinals.add(entry.lastIssuedOrdinal);
  }
  if ((history.ordinal === 0 && history.entries.length !== 0) ||
      (history.ordinal > 0 && !ordinals.has(history.ordinal))) throw Error('invalid_board_history');
}
/** Returns proposed new history; only a future successful issuance transaction
 * may commit it. No mutation of the supplied history. */
export function recordBoardIssuance(history: BoardHistory, profession: Profession): BoardHistory {
  validateBoardHistory(history);
  if (!validProfession(profession) || history.ordinal === Number.MAX_SAFE_INTEGER)
    throw Error('invalid_board_issuance');
  const ordinal = history.ordinal + 1;
  const entries = history.entries.filter(e => professionKey(e) !== professionKey(profession))
    .map(e => Object.freeze({...e}));
  entries.push(Object.freeze({major: profession.major, specialization: profession.specialization, lastIssuedOrdinal: ordinal}));
  entries.sort((a, b) => compareText(professionKey(a), professionKey(b)));
  return Object.freeze({ordinal, entries: Object.freeze(entries)});
}
function lastIssued(history: BoardHistory, profession: Profession): number {
  return history.entries.find(e => professionKey(e) === professionKey(profession))?.lastIssuedOrdinal ?? 0;
}

function chooseTie<T>(candidates: readonly SelectionCandidate<T>[], draw: DrawIndex): SelectionCandidate<T> | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const ordered = [...candidates].sort((a, b) => compareText(a.candidateId, b.candidateId));
  const index = draw(ordered.length);
  if (!inRange(index, ordered.length - 1)) throw Error('invalid_generation_random_index');
  return ordered[index];
}
function bestBy<T>(candidates: readonly T[], score: (candidate: T) => number): T[] {
  let best = -Infinity;
  let result: T[] = [];
  for (const candidate of candidates) {
    const value = score(candidate);
    if (value > best) { best = value; result = [candidate]; }
    else if (value === best) result.push(candidate);
  }
  return result;
}
function majorCount(retained: readonly Profession[], major: MajorSkill): number {
  return retained.filter(p => p.major === major).length;
}
function categoryCounts(retained: readonly Profession[], classes: Readonly<Record<MajorSkill, ProfessionCategory>>) {
  const counts = {established: 0, developing: 0, exploratory: 0};
  for (const profession of retained) counts[classes[profession.major]]++;
  return counts;
}
function diversity(retained: readonly Profession[]): number {
  return new Set(retained.map(professionKey)).size;
}
/** Exact lookahead for a general board. Candidates may repeat after issuance;
 * the hard per-Major cap alone limits capacity. For any number of additional
 * listings in a category, fresh pairs can occupy up to the count of remaining
 * distinct pairs within each Major's capacity. Enumerate only the three
 * category counts (at most six vacancies), not Cartesian candidate tuples.
 */
function bestCompletion<T>(
  pool: readonly SelectionCandidate<T>[], retained: readonly Profession[],
  classes: Readonly<Record<MajorSkill, ProfessionCategory>>, remaining: number,
): {deficit: number; diversity: number} {
  const counts = categoryCounts(retained, classes);
  const represented = new Set(retained.map(professionKey));
  const capacity = {established: 0, developing: 0, exploratory: 0};
  const fresh = {established: 0, developing: 0, exploratory: 0};
  for (const major of MAJORS) {
    const options = pool.filter(c => c.major === major);
    if (options.length === 0) continue;
    const room = 2 - majorCount(retained, major);
    const category = classes[major];
    capacity[category] += room;
    fresh[category] += Math.min(room, new Set(options.map(professionKey).filter(k => !represented.has(k))).size);
  }
  const fill = Math.min(remaining, capacity.established + capacity.developing + capacity.exploratory);
  let best = {deficit: Infinity, diversity: -1};
  for (let e = 0; e <= Math.min(fill, capacity.established); e++) {
    for (let d = 0; d <= Math.min(fill - e, capacity.developing); d++) {
      const x = fill - e - d;
      if (x > capacity.exploratory) continue;
      const deficit = Math.max(0, 2 - counts.established - e) +
        Math.max(0, 2 - counts.developing - d) + Math.max(0, 2 - counts.exploratory - x);
      const distinct = represented.size + Math.min(e, fresh.established) +
        Math.min(d, fresh.developing) + Math.min(x, fresh.exploratory);
      if (deficit < best.deficit || (deficit === best.deficit && distinct > best.diversity))
        best = {deficit, diversity: distinct};
    }
  }
  return best;
}

/** Select from a validated eligible pool, applying board criteria
 * in order. Family-restricted initial slots use no general-board lookahead.
 * remaining counts only later vacancies that this generation may fill.
 */
export function selectBoardCandidate<T>(
  context: GenerationContext<T>, retained: readonly Profession[], history: BoardHistory, draw: DrawIndex,
  remaining = 0, family?: string,
): SelectionCandidate<T> | null {
  const {candidates: pool, classes} = prepareGeneration(context);
  const progression = context.progression;
  validateBoardHistory(history);
  if (!inRange(remaining, 5) || retained.length + remaining >= 6 ||
      retained.some(p => !validProfession(p)) || MAJORS.some(m => majorCount(retained, m) > 2))
    throw Error('invalid_board_selection_state');
  let options = pool.filter(c => (family === undefined || c.family === family) && majorCount(retained, c.major) < 2);
  if (!options.length) return null;
  const counts = categoryCounts(retained, classes);
  options = bestBy(options, c => Math.max(0, 2 - counts[classes[c.major]]));
  if (family === undefined && remaining > 0) {
    // Evaluate each profession once: circumstance variants have identical capacity.
    const scores = new Map<string, {deficit: number; diversity: number}>();
    for (const candidate of options) {
      const key = professionKey(candidate);
      if (!scores.has(key)) scores.set(key, bestCompletion(pool, [...retained, candidate], classes, remaining));
    }
    options = bestBy(options, c => -scores.get(professionKey(c))!.deficit);
    options = bestBy(options, c => scores.get(professionKey(c))!.diversity);
  }
  options = bestBy(options, c => diversity([...retained, c]));
  options = bestBy(options, c => -lastIssued(history, c));
  options = bestBy(options, c => -Math.abs(progression.rawMajor[c.major] - c.recommendedMajor));
  return chooseTie(options, draw);
}

/** Direct employment ignores all board criteria, including representation history. */
export function selectDirectCandidate<T>(
  context: GenerationContext<T>, site: EmployerSite, draw: DrawIndex,
): SelectionCandidate<T> | null {
  if (!site || !nonblank(site.employer) || !nonblank(site.workplace)) throw Error('invalid_direct_site');
  const candidates = eligibleCandidates(context).filter(c => c.employer === site.employer && c.workplace === site.workplace);
  return chooseTie(bestBy(candidates, c => -Math.abs(context.progression.rawMajor[c.major] - c.recommendedMajor)), draw);
}
