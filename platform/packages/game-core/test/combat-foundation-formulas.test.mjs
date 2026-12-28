import test from 'node:test';
import assert from 'node:assert/strict';
import {C} from './combat-foundation-fixtures.mjs';

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,`${a} !== ${b}`);

test('distance reach matrix: every approved row, column and grade value',()=>{
  const expected={
    dagger:['best','optimal','none','none'],sword:['optimal','best','none','none'],
    revolver:['reduced','optimal','best','reduced'],rifle:['none','reduced','optimal','best'],
    axe_hammer:['none','optimal','best','none'],bow:['none','reduced','optimal','best']};
  assert.deepEqual([...C.DISTANCES],['contact','close','near','far']);
  for(const [family,row] of Object.entries(expected))
    C.DISTANCES.forEach((d,i)=>assert.equal(C.APPROVED_REACH_MATRIX[family][d],row[i],`${family} ${d}`));
  assert.deepEqual(C.REACH_PENALTY_PP,{best:0,optimal:10,reduced:25,none:null});
  assert.equal(Object.keys(C.APPROVED_REACH_MATRIX).includes('baton'),false);
  assert.throws(()=>C.reachProfileFor({family:'baton'}),/reach_profile_missing/);
  assert.throws(()=>C.reachProfileFor({family:'scattergun'}),/reach_profile_missing/);
});

test('human anatomy has exactly Torso, Arms and Head with approved penalties and no legs',()=>{
  const zones=C.HUMAN_ANATOMY_FOUNDATION.zones;
  assert.deepEqual(Object.keys(zones).sort(),['arms','head','torso']);
  assert.deepEqual([zones.torso.aimPenaltyPp,zones.arms.aimPenaltyPp,zones.head.aimPenaltyPp],[0,15,30]);
  for(const zone of Object.values(zones))
    for(const part of zone.parts)assert.doesNotMatch(part,/thigh|knee|shin|calf|leg|foot/);
});

test('hit chance: approved revolver example, clamp 5-95 and impossible reach is not rolled',()=>{
  const base={weaponAccuracyPp:65,masteryPp:0,zonePenaltyPp:15,fatiguePp:0,injuryPp:0,coverPp:0,focusPp:0,abilityPp:0};
  assert.equal(C.hitChance({...base,distanceGrade:'best'}).chance,50);
  assert.equal(C.hitChance({...base,masteryPp:5,distanceGrade:'best'}).chance,55);
  assert.equal(C.hitChance({...base,masteryPp:5,distanceGrade:'optimal'}).chance,45);
  assert.equal(C.hitChance({...base,distanceGrade:'reduced',zonePenaltyPp:30}).chance,10);
  assert.equal(C.hitChance({...base,weaponAccuracyPp:10,distanceGrade:'reduced',zonePenaltyPp:30}).chance,5);
  assert.equal(C.hitChance({...base,weaponAccuracyPp:120,zonePenaltyPp:0,distanceGrade:'best'}).chance,95);
  const none=C.hitChance({...base,distanceGrade:'none'});
  assert.equal(none.legal,false);assert.equal(none.chance,null);
});

test('mastery table gives totals relative to rank I and caps at V',()=>{
  assert.deepEqual([0,1,2,3,4,5].map(C.masteryAccuracyPp),[0,0,2,5,7,10]);
  assert.deepEqual([0,1,2,3,4,5].map(C.masterySpeedBonus),[0,0,1,2,3,4]);
  assert.deepEqual([0,1,2,3,4,5].map(C.masteryStaminaReduction),[0,0,0,0,.2,.4]);
  assert.equal(C.masteryAccuracyPp(6),10);
});

test('attribute formulas: weapon STA, STR damage, DEX movement, caps and multiplicative stacking',()=>{
  near(C.weaponAttackStamina(10,5,15).value,5.4);
  near(C.weaponAttackStamina(5,5,15).value,2.7);
  near(C.weaponAttackStamina(10,5,15).value/10,.6*.9);
  near(C.weaponAttackStamina(10,3,10).value,9.5);
  near(C.weaponStaminaDiscount(20),.10);near(C.weaponStaminaDiscount(3),0);
  near(C.strengthDamageBonus(15),.2);near(C.strengthDamageBonus(10),.1);near(C.strengthDamageBonus(5),0);
  near(20*(1+C.strengthDamageBonus(15)),24);
  near(C.movementStaminaDiscount(15),.15);near(C.movementStaminaDiscount(9),.06);
  near(C.movementStamina(2,.15,15).value,7.225);
  near(C.movementStamina(1,0,5).value,5);
  assert.deepEqual([1,1.2,1.6,2].map(m=>C.movementStamina(m,0,5).value),[5,6,8,10]);
});

test('melee condition curve: anchors, interpolation and no invented penalty below 25%',()=>{
  const damage=f=>20*(1-C.meleeConditionPenalty(f));
  assert.deepEqual([1,.75,.5,.25].map(damage).map(x=>Math.round(x*1e6)/1e6),[20,18,15,12]);
  near(C.meleeConditionPenalty(.875),.05);near(C.meleeConditionPenalty(.375),.325);
  near(C.meleeConditionPenalty(.1),.40);
  assert.equal(C.isUnusable(0),true);
  assert.equal(C.conditionFraction(.5,100),0);   // below 1% is set to zero
  assert.equal(C.conditionFraction(null,null),1);
});

test('firearm malfunction curve: anchors, interpolation and 15 pp cap; damage unchanged',()=>{
  assert.deepEqual([1,.75,.5,.25,.1].map(C.firearmConditionMalfunctionPp),[0,3,8,15,15]);
  near(C.firearmConditionMalfunctionPp(.625),5.5);
  near(C.firearmConditionMalfunctionPp(.05),15);
});

test('armour is flat by damage type, penetration floors protection at zero, no minimum damage',()=>{
  const a=C.armourAbsorption(20,10,1,0);
  assert.deepEqual([a.absorbed,a.damage,a.durabilityLossPoints],[10,10,2]);
  const penetrating=C.armourAbsorption(20,10,1,4);
  assert.deepEqual([penetrating.absorbed,penetrating.damage],[6,14]);
  const excess=C.armourAbsorption(20,10,1,30);
  assert.deepEqual([excess.absorbed,excess.damage],[0,20]);          // excess penetration adds no damage
  const zero=C.armourAbsorption(5,10,1,0);
  assert.deepEqual([zero.absorbed,zero.damage],[5,0]);                 // zero final damage is legal
  near(C.armourAbsorption(20,10,.5,0).absorbed,5);                      // protection scales with condition
});

test('armour wear: approved helmet example reproduces 98%, 94.1%, 81.7%, 66.8% and 54.5%',()=>{
  let durability=100;const record={};
  for(let i=1;i<=30;i++){
    const hit=C.armourAbsorption(20,10,C.conditionFraction(durability,100),0);
    durability=C.wearDurability(durability,100,hit.durabilityLossPoints);
    record[i]=durability;
  }
  near(record[1],98);
  for(const [n,expected] of [[3,94.1],[10,81.7],[20,66.8],[30,54.5]])
    assert.ok(Math.abs(record[n]-expected)<.1,`${n}: ${record[n]}`);
  assert.equal(C.wearDurability(100,100,99.5),0);                        // under 1% becomes zero
});

test('Guard: every Defense rank and attack-profile multiplier',()=>{
  assert.deepEqual([0,1,2,3,4,5].map(C.guardBase),[.30,.35,.40,.45,.50,.55]);
  const left=(rank,profile)=>20*(1-C.guardReduction(rank,profile).value);
  for(const [rank,melee,arrow,ballistic] of [[0,14,17,18.5],[5,9,14.5,17.25]]){
    near(left(rank,'melee'),melee);near(left(rank,'arrow'),arrow);near(left(rank,'ballistic'),ballistic);
  }
  assert.deepEqual(C.GUARD_PROFILE_MULTIPLIER,{melee:1,arrow:.5,ballistic:.25});
});

test('injury bands: exact thresholds, probabilities, bleeding and eligibility',()=>{
  assert.equal(C.injuryBandFor(4,50),null);
  assert.equal(C.injuryBandFor(4.99,50),null);
  const rows=[[5,'minor',.08,.05,2],[9.9,'minor',.08,.05,2],[10,'moderate',.15,.10,4],[12,'moderate',.15,.10,4],
    [14.9,'moderate',.15,.10,4],[15,'severe',.20,.15,6],[24.9,'severe',.20,.15,6],[25,'severe',.30,.20,6],[50,'severe',.30,.20,6]];
  for(const [damage,severity,injury,bleed,rate] of rows){
    const band=C.injuryBandFor(damage,50);
    assert.deepEqual([band.severity,band.injuryChance,band.bleedChance,band.bleedPerRound],[severity,injury,bleed,rate],String(damage));
  }
  assert.deepEqual([.08*.05,.15*.10,.20*.15,.30*.20].map(x=>Math.round(x*1e4)/1e4),[.004,.015,.03,.06]);
  assert.equal(C.bleedingPossible('blunt'),false);
  assert.equal(C.bleedingPossible('sharp'),true);
  assert.equal(C.bleedingPossible('ballistic'),true);
});

test('abilities: approved catalogue, costs and compatibility',()=>{
  const A=C.ABILITIES;
  assert.deepEqual(Object.keys(A).sort(),['crushing_blow','heavy_blow','quick_cut','steady_shot','thrust']);
  assert.deepEqual(Object.values(A).map(a=>[a.id,a.momentumCost]).sort(),
    [['crushing_blow',30],['heavy_blow',20],['quick_cut',20],['steady_shot',30],['thrust',20]]);
  assert.equal(A.quick_cut.accuracyBonus.pp,20);assert.deepEqual(A.quick_cut.accuracyBonus.zones,['arms']);
  assert.equal(A.heavy_blow.damageMultiplier,1.25);
  assert.equal(A.crushing_blow.bypassGuard,true);
  assert.deepEqual(A.steady_shot.accuracyBonus.zones.sort(),['arms','head']);
  assert.equal(C.abilityCompatible(A.quick_cut,{family:'sword'}),false);
  assert.equal(C.abilityCompatible(A.crushing_blow,{family:'sword',heavy:true}),true);
  assert.equal(C.abilityCompatible(A.crushing_blow,{family:'dagger'}),false);
});

test('Momentum configuration is the existing one',()=>{
  assert.deepEqual({...C.MOMENTUM},{start:0,cap:100,strike:10,guard:8,move:5});
});

test('provisional values are labelled balancing candidates, not approved constants',()=>{
  assert.ok(C.BALANCING_CANDIDATES.repositionSpeed===8);
  assert.ok('thrustSpeedBonus' in C.BALANCING_CANDIDATES);
  assert.ok('weaponWear' in C.BALANCING_CANDIDATES&&'injuryImpairment' in C.BALANCING_CANDIDATES);
});
