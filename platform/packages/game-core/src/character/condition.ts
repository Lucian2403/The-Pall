/** Free Play condition arithmetic. Storage units match migration 0029.
 * No clocks, IO, activity decisions or rounding of accrued recovery here. */
export const CONDITION_UNITS_PER_POINT = 1_260_000;
export const MAX_CONDITION_UNITS = 100 * CONDITION_UNITS_PER_POINT;
export const LOW_RESERVE = 20 * CONDITION_UNITS_PER_POINT;
const QUARTERS_PER_UNIT = 4;
const MAX_HARM_QUARTERS = MAX_CONDITION_UNITS * QUARTERS_PER_UNIT;
const MINUTE_MS = 60_000;

export type Reserve = 'stamina' | 'composure';
export type RecoveryContext = 'passive' | 'bedRest' | 'physical' | 'mental' | 'combined';

/** The four values are integer storage units. Harmful conditions also retain
 * a quarter-unit remainder (0–3), needed for fractional immediate costs. */
export type Condition = Readonly<{
  stamina: number;
  composure: number;
  fatigue: number;
  stress: number;
  fatigueRemainder: number;
  stressRemainder: number;
}>;

type Harm = 'fatigue' | 'stress';
const harmFor = { stamina: 'fatigue', composure: 'stress' } as const;
const remainderFor = { fatigue: 'fatigueRemainder', stress: 'stressRemainder' } as const;

const PASSIVE_RESERVE_RATE = MAX_CONDITION_UNITS / (30 * MINUTE_MS);
const PASSIVE_HARM_RATE = MAX_CONDITION_UNITS / (50 * MINUTE_MS);
const BED_RESERVE_RATE = MAX_CONDITION_UNITS / (7 * MINUTE_MS);
const BED_HARM_RATE = MAX_CONDITION_UNITS / (15 * MINUTE_MS);
const LOW_HARM_RATE = 2 * CONDITION_UNITS_PER_POINT / MINUTE_MS;
const DEPLETED_HARM_RATE = 5 * CONDITION_UNITS_PER_POINT / MINUTE_MS;

function integer(value: number): number {
  if (!Number.isSafeInteger(value)) throw Error('invalid_condition_integer');
  return value;
}

function nonnegative(value: number): number {
  if (integer(value) < 0) throw Error('invalid_condition_negative');
  return value;
}

function clampUnits(value: number): number {
  return Math.max(0, Math.min(MAX_CONDITION_UNITS, integer(value)));
}

function remainder(value: number): number {
  if (nonnegative(value) >= QUARTERS_PER_UNIT) throw Error('invalid_condition_remainder');
  return value;
}

function harmQuarters(condition: Condition, harm: Harm): number {
  return condition[harm] * QUARTERS_PER_UNIT + condition[remainderFor[harm]];
}

function withHarm(condition: Condition, harm: Harm, quarters: number): Condition {
  const bounded = Math.max(0, Math.min(MAX_HARM_QUARTERS, quarters));
  return {
    ...condition,
    [harm]: Math.floor(bounded / QUARTERS_PER_UNIT),
    [remainderFor[harm]]: bounded % QUARTERS_PER_UNIT
  };
}

export function clampCondition(condition: Condition): Condition {
  const fatigueRemainder = remainder(condition.fatigueRemainder);
  const stressRemainder = remainder(condition.stressRemainder);
  const fatigue = clampUnits(condition.fatigue);
  const stress = clampUnits(condition.stress);
  return {
    stamina: clampUnits(condition.stamina),
    composure: clampUnits(condition.composure),
    fatigue,
    stress,
    fatigueRemainder: condition.fatigue < 0 || fatigue === MAX_CONDITION_UNITS ? 0 : fatigueRemainder,
    stressRemainder: condition.stress < 0 || stress === MAX_CONDITION_UNITS ? 0 : stressRemainder
  };
}

/** Preserve the caller's monotonic cursor on a backwards clock sample. */
export function elapsedConditionMs(cursorMs: number, nowMs: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, integer(nowMs) - integer(cursorMs)));
}

/** Bound the interval before multiplying, even for extremely long offline gaps. */
function accrued(elapsedMs: number, rate: number, limit: number): number {
  return Math.min(limit, Math.min(elapsedMs, Math.ceil(limit / rate)) * rate);
}

function recoverPair(
  condition: Condition, reserve: Reserve, elapsedMs: number,
  reserveRate: number, harmRate: number
): Condition {
  const harm = harmFor[reserve];
  const quarters = harmQuarters(condition, harm);
  return withHarm({
    ...condition,
    [reserve]: condition[reserve] + accrued(elapsedMs, reserveRate, MAX_CONDITION_UNITS - condition[reserve])
  }, harm, quarters - accrued(elapsedMs, harmRate * QUARTERS_PER_UNIT, quarters));
}

/** Idle, ordinary city travel and eligible waiting/breaks use passive.
 * Exertion suspends the relevant pair. Bed Rest replaces passive, never adds to it.
 * The caller must split intervals at real context transitions. */
export function recoverCondition(condition: Condition, elapsedMs: number, context: RecoveryContext): Condition {
  nonnegative(elapsedMs);
  const state = clampCondition(condition);
  switch (context) {
    case 'passive':
    case 'bedRest': {
      const reserveRate = context === 'bedRest' ? BED_RESERVE_RATE : PASSIVE_RESERVE_RATE;
      const harmRate = context === 'bedRest' ? BED_HARM_RATE : PASSIVE_HARM_RATE;
      return recoverPair(recoverPair(state, 'stamina', elapsedMs, reserveRate, harmRate),
        'composure', elapsedMs, reserveRate, harmRate);
    }
    case 'physical':
      return recoverPair(state, 'composure', elapsedMs, PASSIVE_RESERVE_RATE, PASSIVE_HARM_RATE);
    case 'mental':
      return recoverPair(state, 'stamina', elapsedMs, PASSIVE_RESERVE_RATE, PASSIVE_HARM_RATE);
    case 'combined':
      return state;
    default:
      throw Error('invalid_recovery_context');
  }
}

/** Expected time until the slowest condition reaches its target. */
export function remainingBedRestMs(condition: Condition): number {
  const state = clampCondition(condition);
  return Math.max(
    Math.ceil((MAX_CONDITION_UNITS - state.stamina) / BED_RESERVE_RATE),
    Math.ceil((MAX_CONDITION_UNITS - state.composure) / BED_RESERVE_RATE),
    Math.ceil(harmQuarters(state, 'fatigue') / (BED_HARM_RATE * QUARTERS_PER_UNIT)),
    Math.ceil(harmQuarters(state, 'stress') / (BED_HARM_RATE * QUARTERS_PER_UNIT))
  );
}

/** A segment describes actual time spent within one reserve band.
 * reserveUnits is a representative value IN that band, not an endpoint from
 * which to guess a rate. J2 supplies segments and any fractional time remainder. */
export type ReserveBandSegment = Readonly<{ reserveUnits: number; elapsedMs: number }>;

function relevantHarm(reserve: Reserve): Harm {
  if (reserve !== 'stamina' && reserve !== 'composure') throw Error('invalid_condition_reserve');
  return harmFor[reserve];
}

/** Continuous exertion accounts only for elapsed band time, not reserve debit.
 * The activity supplies its own reserve schedule. Do not also use immediate
 * expenditure accounting for the same exertion. */
export function continuousOverexertion(
  condition: Condition, reserve: Reserve, segments: readonly ReserveBandSegment[]
): Condition {
  const harm = relevantHarm(reserve);
  const state = clampCondition(condition);
  let quarters = harmQuarters(state, harm);
  for (const segment of segments) {
    const value = nonnegative(segment.reserveUnits);
    if (value > MAX_CONDITION_UNITS) throw Error('invalid_reserve_band');
    const elapsedMs = nonnegative(segment.elapsedMs);
    const rate = value === 0 ? DEPLETED_HARM_RATE : value <= LOW_RESERVE ? LOW_HARM_RATE : 0;
    if (rate > 0) quarters += accrued(elapsedMs, rate * QUARTERS_PER_UNIT, MAX_HARM_QUARTERS - quarters);
  }
  return withHarm(state, harm, quarters);
}

/** Immediate committed cost in whole storage units (not whole points).
 * Spend above 20 first, then low reserve, then unmet expenditure.
 * Each low unit adds one harm quarter-unit; each excess unit adds two. */
export function applyImmediateCost(condition: Condition, reserve: Reserve, costUnits: number): Condition {
  const harm = relevantHarm(reserve);
  nonnegative(costUnits);
  const state = clampCondition(condition);
  const before = state[reserve];
  const after = Math.max(0, before - costUnits);
  const lowSpent = Math.min(before, LOW_RESERVE) - Math.min(after, LOW_RESERVE);
  const excess = Math.max(0, costUnits - before);
  const quarters = harmQuarters(state, harm);
  // Clamp excess before multiplying: the result cannot exceed the harm ceiling.
  const added = lowSpent + Math.min(excess, MAX_HARM_QUARTERS) * 2;
  return withHarm({ ...state, [reserve]: after }, harm, quarters + added);
}

/** Exact rational multiplier for ONE relevant condition: 1 + 0.004 per point.
 * Only the caller's relevant duration/avoidable risk may use it; never cost.
 * No combined workload composition or job calculation in J1. */
export function conditionMultiplier(condition: Condition, reserve: Reserve): Readonly<{ numerator: number; denominator: number }> {
  const harm = relevantHarm(reserve);
  const denominator = 250 * CONDITION_UNITS_PER_POINT * QUARTERS_PER_UNIT;
  return { numerator: denominator + harmQuarters(clampCondition(condition), harm), denominator };
}
