/** J3.2 source-specific pure generation proposals. State passed in/out is not
 * a new store: J3.3/4 will load it and commit issuance under the owner lock.
 * No acceptance, settlement, receipt, route or migration implementation.
 */
import {JOB_FAMILIES, nonblank, type JobFamily} from './definitions.js';
import {REFERENCE_JOBS} from './reference-catalogue.js';
import {
  emptyBoardHistory, recordBoardIssuance, validateBoardHistory, validProfession,
  selectBoardCandidate, selectDirectCandidate,
  type BoardHistory, type DrawIndex, type EmployerSite, type GenerationContext,
  type Profession, type SelectionCandidate,
} from './generator-selection.js';

export const BOARD_POSITIONS = Object.freeze([1, 2, 3, 4, 5, 6] as const);
export type BoardPosition = typeof BOARD_POSITIONS[number];
export type BoardMode = 'initial' | 'general';
export type GenerationSource = Readonly<{channel: 'board'; slot: BoardPosition} |
  {channel: 'direct'; employer: string}>;
export type GeneratedOffer = Profession & Readonly<{
  family: string;
  employer: string;
  workplace: string;
  identity: Readonly<{contractId: string; characterId: string; source: GenerationSource}>;
}>;
export type BoardSlot<O extends GeneratedOffer> =
  Readonly<{position: BoardPosition; status: 'disabled' | 'unavailable'}> |
  Readonly<{position: BoardPosition; status: 'offered' | 'reserved'; offer: O}>;
export type BoardState<O extends GeneratedOffer> = Readonly<{
  characterId: string;
  mode: BoardMode;
  slots: readonly BoardSlot<O>[];
  history: BoardHistory;
}>;
/** Pure construction callback. Must not write state. The reference adapter
 * uses the existing snapshotContract; test fixtures use isolated terms. */
export type IssueOffer<T, O extends GeneratedOffer> =
  (candidate: SelectionCandidate<T>, source: GenerationSource) => O;
function initialFamily(position: BoardPosition): JobFamily | undefined {
  return JOB_FAMILIES[position - 1];
}
function isDisabled(mode: BoardMode, position: BoardPosition): boolean {
  return mode === 'initial' && initialFamily(position) === undefined;
}
/** A persisted initial board may predate a newly authored slot. Its disabled
 * marker remains loadable until the ordinary fill pass upgrades that source. */
function isLegacyDisabledSlot(boardMode:BoardMode,position:BoardPosition,status:BoardSlot<GeneratedOffer>['status']){
 return boardMode==='initial'&&status==='disabled'&&initialFamily(position)!==undefined;
}
function validateInitialOffer(offer: GeneratedOffer, position: BoardPosition): void {
  const family = initialFamily(position);
  const definition = family === undefined ? undefined : REFERENCE_JOBS[family];
  if (!definition || offer.family !== definition.id || offer.major !== definition.major ||
      offer.specialization !== definition.specialization || offer.employer !== definition.employer ||
      offer.workplace !== definition.workplace) throw Error('invalid_initial_family');
}
function hasOffer<O extends GeneratedOffer>(slot: BoardSlot<O>): slot is Extract<BoardSlot<O>, {offer: O}> {
  return slot.status === 'offered' || slot.status === 'reserved';
}
export function emptyBoard<O extends GeneratedOffer>(characterId: string, mode: BoardMode): BoardState<O> {
  if (!nonblank(characterId) || (mode !== 'initial' && mode !== 'general')) throw Error('invalid_board_state');
  const slots = BOARD_POSITIONS.map(position => Object.freeze({
    position, status: isDisabled(mode, position) ? 'disabled' as const : 'unavailable' as const,
  }));
  return Object.freeze({characterId, mode, slots: Object.freeze(slots), history: emptyBoardHistory()});
}
function sameSource(a: GenerationSource, b: GenerationSource): boolean {
  return a?.channel === 'board' && b.channel === 'board' ? a.slot === b.slot :
    a?.channel === 'direct' && b.channel === 'direct' && a.employer === b.employer;
}
function validateOffer(offer: GeneratedOffer, owner: string, source: GenerationSource): void {
  if (!offer || !validProfession(offer) || !nonblank(offer.family) ||
      !nonblank(offer.employer) || !nonblank(offer.workplace) ||
      !offer.identity || !nonblank(offer.identity.contractId) ||
      offer.identity.characterId !== owner || !sameSource(offer.identity.source, source))
    throw Error('invalid_generated_offer');
}
function validateBoard<O extends GeneratedOffer>(board: BoardState<O>): void {
  if (!board || !nonblank(board.characterId) || (board.mode !== 'initial' && board.mode !== 'general') ||
      !Array.isArray(board.slots) || board.slots.length !== BOARD_POSITIONS.length)
    throw Error('invalid_board_state');
  validateBoardHistory(board.history);
  const ids = new Set<string>();
  const majors = new Map<string, number>();
  for (const position of BOARD_POSITIONS) {
    const slot = board.slots[position - 1];
    if (!slot || slot.position !== position || !['disabled', 'unavailable', 'offered', 'reserved'].includes(slot.status))
      throw Error('invalid_board_slot');
    if (isDisabled(board.mode, position) !== (slot.status === 'disabled')&&
        !isLegacyDisabledSlot(board.mode,position,slot.status))
      throw Error('invalid_board_slot');
    if (hasOffer(slot)) {
      validateOffer(slot.offer, board.characterId, {channel: 'board', slot: position});
      if (board.mode === 'initial') validateInitialOffer(slot.offer, position);
      const id = slot.offer.identity.contractId;
      const count = (majors.get(slot.offer.major) ?? 0) + 1;
      if (ids.has(id) || count > 2 ||
          !board.history.entries.some(e => e.major === slot.offer.major && e.specialization === slot.offer.specialization))
        throw Error('invalid_board_state');
      ids.add(id);
      majors.set(slot.offer.major, count);
    } else if (Object.hasOwn(slot, 'offer')) throw Error('invalid_board_slot');
  }
}
function buildOffer<T, O extends GeneratedOffer>(
  owner: string, source: GenerationSource, candidate: SelectionCandidate<T>,
  issue: IssueOffer<T, O>, forbiddenIds: ReadonlySet<string>,
): O {
  const offer = issue(candidate, source);
  validateOffer(offer, owner, source);
  if (offer.family !== candidate.family || offer.major !== candidate.major ||
      offer.specialization !== candidate.specialization || offer.employer !== candidate.employer ||
      offer.workplace !== candidate.workplace || forbiddenIds.has(offer.identity.contractId))
    throw Error('invalid_generated_offer');
  return offer;
}

function fillSlots<T, O extends GeneratedOffer>(
  board: BoardState<O>, positions: readonly BoardPosition[], context: GenerationContext<T>,
  draw: DrawIndex, issue: IssueOffer<T, O>, consumedId?: string,
): BoardState<O> {
  const slots = [...board.slots];
  let history = board.history;
  const ids = new Set(slots.filter(hasOffer).map(s => s.offer.identity.contractId));
  if (consumedId !== undefined) ids.add(consumedId);
  let changed = false;
  for (const [index, position] of positions.entries()) {
    const retained = slots.filter(hasOffer).map(s => s.offer);
    const candidate = selectBoardCandidate(context, retained, history, draw,
      positions.length - index - 1, board.mode === 'initial' ? initialFamily(position) : undefined);
    if (!candidate) continue;
    const offer = buildOffer(board.characterId, {channel: 'board', slot: position}, candidate, issue, ids);
    if (board.mode === 'initial') validateInitialOffer(offer, position);
    history = recordBoardIssuance(history, candidate);
    slots[position - 1] = Object.freeze({position, status: 'offered', offer});
    ids.add(offer.identity.contractId);
    changed = true;
  }
  return changed ? Object.freeze({...board, slots: Object.freeze(slots), history}) : board;
}

/** Generate only vacant enabled sources. Existing/reserved contracts are
 * returned unchanged, even when raw levels, availability or content change.
 * Disabled placeholders contain no contract or wage.
 */
export function generateBoard<T, O extends GeneratedOffer>(
  board: BoardState<O>, context: GenerationContext<T>, draw: DrawIndex, issue: IssueOffer<T, O>,
): BoardState<O> {
  validateBoard(board);
  const positions = board.slots.filter(s => s.status === 'unavailable'||isLegacyDisabledSlot(board.mode,s.position,s.status)).map(s => s.position);
  return fillSlots(board, positions, context, draw, issue);
}

/** A future terminal settlement may request exactly one source replacement.
 * Requires its consumed identity; no automatic replacement on acceptance,
 * cancellation or refresh. No other vacancy is filled by this operation.
 */
export function replaceBoardOffer<T, O extends GeneratedOffer>(
  board: BoardState<O>, position: BoardPosition, consumedId: string,
  context: GenerationContext<T>, draw: DrawIndex, issue: IssueOffer<T, O>,
): BoardState<O> {
  validateBoard(board);
  const current = board.slots[position - 1];
  if (!current || current.position !== position || !hasOffer(current) || current.offer.identity.contractId !== consumedId)
    throw Error('invalid_consumed_board_offer');
  const slots = [...board.slots];
  slots[position - 1] = Object.freeze({position, status: 'unavailable'});
  const vacancy = Object.freeze({...board, slots: Object.freeze(slots)});
  return fillSlots(vacancy, [position], context, draw, issue, consumedId);
}

function validateDirectSource(owner: string, site: EmployerSite): void {
  if (!nonblank(owner) || !site || !nonblank(site.employer) || !nonblank(site.workplace))
    throw Error('invalid_direct_source');
}
function validateDirectOffer(offer: GeneratedOffer, owner: string, site: EmployerSite): void {
  validateDirectSource(owner, site);
  validateOffer(offer, owner, {channel: 'direct', employer: site.employer});
  if (offer.employer !== site.employer || offer.workplace !== site.workplace) throw Error('invalid_direct_offer');
}
/** One offer for the supplied employer/character source, independent of board.
 * Existing offer is returned verbatim on decline/revisit; no entropy or history.
 */
export function generateDirectOffer<T, O extends GeneratedOffer>(
  owner: string, site: EmployerSite, existing: O | null,
  context: GenerationContext<T>, draw: DrawIndex, issue: IssueOffer<T, O>,
): O | null {
  validateDirectSource(owner, site);
  if (existing !== null) {
    validateDirectOffer(existing, owner, site);
    return existing;
  }
  const selected = selectDirectCandidate(context, site, draw);
  return selected ? buildOffer(owner, {channel: 'direct', employer: site.employer}, selected, issue, new Set()) : null;
}
export function replaceDirectOffer<T, O extends GeneratedOffer>(
  owner: string, site: EmployerSite, existing: O, consumedId: string,
  context: GenerationContext<T>, draw: DrawIndex, issue: IssueOffer<T, O>,
): O | null {
  validateDirectOffer(existing, owner, site);
  if (existing.identity.contractId !== consumedId) throw Error('invalid_consumed_direct_offer');
  const selected = selectDirectCandidate(context, site, draw);
  return selected ? buildOffer(owner, {channel: 'direct', employer: site.employer}, selected, issue, new Set([consumedId])) : null;
}
