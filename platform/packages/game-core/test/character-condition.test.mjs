import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONDITION_UNITS_PER_POINT as U, MAX_CONDITION_UNITS as MAX,
  clampCondition, elapsedConditionMs, recoverCondition, remainingBedRestMs,
  continuousOverexertion, applyImmediateCost, conditionMultiplier
} from '../dist/index.js';

const state = (stamina=0, composure=0, fatigue=0, stress=0) => ({
  stamina: stamina * U, composure: composure * U, fatigue: fatigue * U, stress: stress * U,
  fatigueRemainder: 0, stressRemainder: 0
});
const full = state(100, 100);
const empty = state(0, 0, 100, 100);
const segment = (reserveUnits, elapsedMs) => ({ reserveUnits, elapsedMs });

test('CON-01.03 condition_bounds_and_fractions', () => {
  assert.equal(U, 1_260_000);
  assert.equal(MAX, 126_000_000);
  const fractional = {...state(12.25, 71.5, 0.25, 39.125), fatigueRemainder: 3, stressRemainder: 1};
  assert.deepEqual(clampCondition(fractional), fractional);
  assert.deepEqual(clampCondition({...state(-1, 101, 101, -1), fatigueRemainder: 3, stressRemainder: 3}), state(0, 100, 100, 0));
  assert.deepEqual(clampCondition({...full, fatigue: MAX, fatigueRemainder: 1}), state(100, 100, 100));
});

test('CON-02.01 passive_full_recovery', () => {
  const before = recoverCondition(empty, 1_799_999, 'passive');
  assert.equal(before.stamina, MAX - 70);
  assert.equal(before.composure, MAX - 70);
  assert.deepEqual(recoverCondition(empty, 1_800_000, 'passive'), state(100, 100, 40, 40));
  assert.equal(recoverCondition(empty, 2_999_999, 'passive').stress, 42);
  assert.deepEqual(recoverCondition(empty, 3_000_000, 'passive'), full);
});

test('CON-02.02 bed_rest_full_recovery', () => {
  assert.equal(recoverCondition(empty, 419_999, 'bedRest').stamina, MAX - 300);
  const at420 = recoverCondition(empty, 420_000, 'bedRest');
  assert.equal(at420.stamina, MAX);
  assert.equal(at420.composure, MAX);
  assert.equal(at420.fatigue, MAX - 420_000 * 140);
  assert.equal(at420.stress, at420.fatigue);
  assert.equal(recoverCondition(empty, 899_999, 'bedRest').fatigue, 140);
  assert.deepEqual(recoverCondition(empty, 900_000, 'bedRest'), full);
});

test('CON-02.03 independent_recovery', () => {
  assert.deepEqual(recoverCondition(state(100, 10, 40, 0), 180_000, 'passive'),
    state(100, 20, 34, 0));
  assert.deepEqual(recoverCondition(state(0, 100, 0, 40), 180_000, 'passive'),
    state(10, 100, 0, 34));
});

test('CON-02.04 split_interval_equivalence and offline_interval_equals_online_intervals', () => {
  for (const context of ['passive','bedRest','physical','mental','combined']) {
    const initial = {...state(39.125, 66.75, 24, 17), fatigueRemainder: 3, stressRemainder: 1};
    let split = initial;
    for (let i = 0; i < 12_345; i++) split = recoverCondition(split, 17, context);
    assert.deepEqual(split, recoverCondition(initial, 12_345 * 17, context), context);
  }
});

test('CON-02.04 no_stacked_recovery and discard_capped_recovery', () => {
  assert.deepEqual(recoverCondition(empty, 1, 'bedRest'),
    {...empty, stamina: 300, composure: 300, fatigue: MAX - 140, stress: MAX - 140});
  const capped = recoverCondition({...state(99, 100, 1, 0), stressRemainder: 1}, Number.MAX_SAFE_INTEGER, 'passive');
  assert.deepEqual(capped, full);
  assert.deepEqual(applyImmediateCost(capped, 'stamina', U), state(99, 100));
  assert.deepEqual(recoverCondition(empty, Number.MAX_SAFE_INTEGER, 'bedRest'), full);
});

test('CON-03.01–02 idle_and_travel_recovery (shared passive context only)', () => {
  assert.deepEqual(recoverCondition(state(20, 50, 30, 25), 180_000, 'passive'), state(30, 60, 24, 19));
});

test('CON-03.03 physical_mental_combined_contexts', () => {
  const initial = state(20, 50, 30, 25);
  assert.deepEqual(recoverCondition(initial, 180_000, 'physical'), state(20, 60, 30, 19));
  assert.deepEqual(recoverCondition(initial, 180_000, 'mental'), state(30, 50, 24, 25));
  assert.deepEqual(recoverCondition(initial, 180_000, 'combined'), initial);
  assert.deepEqual(recoverCondition(recoverCondition(initial, 180_000, 'physical'), 180_000, 'mental'),
    state(30, 60, 24, 19));
});

test('CON-04.01 partial_rest_retains_gains (pure calculation only)', () => {
  const stopped = recoverCondition(empty, 210_000, 'bedRest');
  assert.equal(stopped.stamina, 50 * U);
  assert.equal(stopped.fatigue, MAX - 210_000 * 140);
  const later = recoverCondition(stopped, 180_000, 'passive');
  assert.equal(later.stamina, 60 * U);
  assert.equal(later.fatigue, stopped.fatigue - 180_000 * 42);
});

test('CON-04.02 full_condition_no_rest, slowest_condition_sets_deadline, deadline_rounds_up', () => {
  assert.equal(remainingBedRestMs(full), 0);
  for (const [initial, expected] of [
    [empty, 900_000], [state(0,100), 420_000], [state(100,50), 210_000],
    [state(100,100,1), 9_000], [state(100,100,0,50), 450_000],
    [{...full, stamina:MAX-1}, 1], [{...full, fatigueRemainder:1}, 1]
  ]) {
    assert.equal(remainingBedRestMs(initial), expected);
    assert.notDeepEqual(recoverCondition(initial, expected - 1, 'bedRest'), full);
    assert.deepEqual(recoverCondition(initial, expected, 'bedRest'), full);
  }
});

test('T07/T09 zero_elapsed_backward_clock_and_safe_offline_interval', () => {
  const initial = state(20, 30, 40, 50);
  assert.equal(elapsedConditionMs(100, 90), 0);
  assert.equal(elapsedConditionMs(100, 100), 0);
  assert.equal(elapsedConditionMs(100, 101), 1);
  assert.equal(elapsedConditionMs(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
  assert.deepEqual(recoverCondition(initial, 0, 'passive'), initial);
});

test('CON-05.01 normal_low_depleted_rates', () => {
  for (const reserve of ['stamina','composure']) {
    const harm = reserve === 'stamina' ? 'fatigue' : 'stress';
    for (const [value, expected] of [[MAX,0],[20*U+1,0],[20*U,2],[U,2],[1,2],[0,5]]) {
      const initial = state(20, 20);
      const result = continuousOverexertion(initial, reserve, [segment(value,60_000)]);
      assert.deepEqual(result, {...initial,[harm]:expected*U});
    }
  }
});

test('CON-05.02 fractional_band_boundaries and crossing_twenty_and_zero', () => {
  const bands = [segment(20*U+1,30_000),segment(20*U,15_000),segment(1,15_000),segment(0,30_000)];
  const initial = state(30, 30);
  const result = continuousOverexertion(initial, 'stamina', bands);
  assert.deepEqual(result,state(30,30,3.5));
  assert.deepEqual(result,bands.reduce((s,b)=>continuousOverexertion(s,'stamina',[b]),initial));
  assert.equal(continuousOverexertion(initial,'composure',[segment(0,1)]).stress,105);
  assert.equal(continuousOverexertion(initial,'composure',[segment(1,1)]).stress,42);
});

test('CON-05.03–04 normal_low_excess_expenditure', () => {
  for (const [reserve, harm] of [['stamina','fatigue'],['composure','stress']]) {
    for (const [before,cost,after,added] of [
      [100,10,90,0],[30,10,20,0],[30,15,15,1.25],[20,20,0,5],
      [10,20,0,7.5],[0,10,0,5],[20.25,0.5,19.75,0.0625]
    ]) {
      const initial = {...state(100,100),[reserve]:before*U};
      assert.deepEqual(applyImmediateCost(initial,reserve,cost*U),
        {...initial,[reserve]:after*U,[harm]:added*U});
    }
  }
});

test('CON-05.05 split_cost_equivalence and fractional_remainder_retention', () => {
  for (const reserve of ['stamina','composure']) {
    const harm = reserve === 'stamina' ? 'fatigue' : 'stress';
    const rem = reserve === 'stamina' ? 'fatigueRemainder' : 'stressRemainder';
    const initial = {...state(20,20),[reserve]:3};
    const first = applyImmediateCost(initial,reserve,1);
    assert.equal(first[harm],0);
    assert.equal(first[rem],1);
    const split = [1,1,1,1,1].reduce((s,c)=>applyImmediateCost(s,reserve,c),initial);
    assert.deepEqual(split,applyImmediateCost(initial,reserve,5));
    assert.equal(split[reserve],0);
    assert.equal(split[harm],1);
    assert.equal(split[rem],3);
    assert.equal(recoverCondition(first,1,'passive')[rem],0);
    const partial = {...initial,[harm]:U,[rem]:3};
    assert.equal(recoverCondition(partial,1,'passive')[rem],3);
    assert.equal(continuousOverexertion(partial,reserve,[segment(0,1)])[rem],3);
  }
  const initial = {...state(21,21,99.75,99.75),fatigueRemainder:3,stressRemainder:3};
  const split = [2*U,25*U,25*U].reduce((s,c)=>applyImmediateCost(s,'stamina',c),initial);
  assert.deepEqual(split,applyImmediateCost(initial,'stamina',52*U));
  assert.equal(split.fatigue,MAX);
  assert.equal(split.fatigueRemainder,0);
});

test('CON-05.05 idle_no_overexertion and distinct_exertion_accounting', () => {
  const initial = state(0,10,20,20);
  assert.deepEqual(recoverCondition(initial,60_000,'passive'), {
    ...initial, stamina:4_200_000, composure:10*U+4_200_000,
    fatigue:18*U, stress:18*U
  });
  const immediate = applyImmediateCost(initial,'stamina',2*U);
  // A committed immediate-cost action suspends physical recovery without
  // invoking continuous exertion for the same action.
  assert.equal(recoverCondition(immediate,60_000,'physical').fatigue,21*U);
  assert.equal(continuousOverexertion(initial,'stamina',[]).fatigue,20*U);
});

test('CON-05.06 depleted_reserve_accounting and exact_saturation', () => {
  assert.deepEqual(applyImmediateCost(state(0,0),'stamina',U),state(0,0,0.5,0));
  assert.deepEqual(applyImmediateCost(state(0,0),'composure',Number.MAX_SAFE_INTEGER),state(0,0,0,100));
  assert.deepEqual(continuousOverexertion(state(0,0),'stamina',[segment(0,Number.MAX_SAFE_INTEGER)]),state(0,0,100,0));
});

test('CON-06.01 continuous_condition_multiplier', () => {
  for (const [points,percent] of [[0,100],[20,108],[25,110],[50,120],[100,140]]) {
    const result=conditionMultiplier(state(0,0,points,0),'stamina');
    assert.equal(result.numerator*100,result.denominator*percent);
    assert.deepEqual(result,conditionMultiplier(state(100,0,0,points),'composure'));
  }
  const base = conditionMultiplier(full,'stamina');
  assert.equal(conditionMultiplier({...full,fatigueRemainder:1},'stamina').numerator,base.numerator+1);
});

test('CON-06.02–03 single_relevant_modifier (no job formula)', () => {
  const initial = state(0,100,25,100);
  assert.deepEqual(conditionMultiplier(initial,'stamina'),conditionMultiplier(state(100,0,25,0),'stamina'));
  assert.deepEqual(conditionMultiplier(initial,'composure'),conditionMultiplier(state(100,0,0,100),'composure'));
});

test('T08 invalid_inputs_are_rejected and input_state_is_immutable', () => {
  for (const bad of [NaN,Infinity,0.5,Number.MAX_SAFE_INTEGER+1]) {
    assert.throws(()=>clampCondition({...full,stamina:bad}));
    assert.throws(()=>recoverCondition(full,bad,'passive'));
    assert.throws(()=>applyImmediateCost(full,'stamina',bad));
  }
  assert.throws(()=>recoverCondition(full,-1,'passive'));
  assert.throws(()=>applyImmediateCost(full,'stamina',-1));
  assert.throws(()=>clampCondition({...full,stressRemainder:4}));
  assert.throws(()=>recoverCondition(full,0,'unknown'));
  assert.throws(()=>applyImmediateCost(full,'unknown',U));
  assert.throws(()=>continuousOverexertion(full,'stamina',[segment(MAX+1,1)]));
  assert.throws(()=>continuousOverexertion(full,'stamina',[segment(0,-1)]));
  const initial=Object.freeze(state(1,2,3,4));
  recoverCondition(initial,1,'passive');
  applyImmediateCost(initial,'stamina',1);
  continuousOverexertion(initial,'composure',[segment(0,1)]);
  assert.deepEqual(initial,state(1,2,3,4));
});
