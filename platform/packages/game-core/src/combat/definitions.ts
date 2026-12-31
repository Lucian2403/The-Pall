/**
 * Universal Combat Foundation — shared authoritative definitions.
 * Source of truth: docs/05-gameplay/combat/universal-combat-foundation.md (2026-12-24).
 *
 * Everything here is either APPROVED (tables and formulas fixed by the design)
 * or an explicitly labelled balancing CANDIDATE (BALANCING_CANDIDATES). The
 * engine, the action inspector, tooltips, equipment panels and the Codex all
 * read this module; none of them keeps its own copy of a number.
 *
 * All accuracy values are percentage points (pp). Damage, Stamina and
 * durability keep full decimal precision; only final Health damage is rounded
 * once, at the point it is applied.
 */
import {TEST_CONFIG} from '../../vendor/combat-v0.5.1/combat.mjs';

/* ---------- Distance and reach (section 2) ---------- */
export const DISTANCES = Object.freeze(['contact','close','near','far'] as const);
export type Distance = typeof DISTANCES[number];
export const DISTANCE_LABELS: Readonly<Record<Distance,string>> = Object.freeze({
  contact:'Contact',close:'Close',near:'Near',far:'Far'});
export type ReachGrade = 'best'|'optimal'|'reduced'|'none';
/** Best 0 pp, Optimal −10 pp, Reduced −25 pp, None unavailable (null). */
export const REACH_PENALTY_PP: Readonly<Record<ReachGrade,number|null>> = Object.freeze({
  best:0,optimal:10,reduced:25,none:null});
export type ReachProfile = Readonly<Record<Distance,ReachGrade>>;
export const reachRow=(contact:ReachGrade,close:ReachGrade,near:ReachGrade,far:ReachGrade):ReachProfile=>
  Object.freeze({contact,close,near,far});
/** Only the rows approved in section 2. Baton and scattergun are deliberately absent. */
export const APPROVED_REACH_MATRIX = Object.freeze({
  dagger:reachRow('best','optimal','none','none'),
  sword:reachRow('optimal','best','none','none'),
  revolver:reachRow('reduced','optimal','best','reduced'),
  rifle:reachRow('none','reduced','optimal','best'),
  axe_hammer:reachRow('none','optimal','best','none'),
  bow:reachRow('none','reduced','optimal','best'),
} as const);
export type ApprovedReachFamily = keyof typeof APPROVED_REACH_MATRIX;
export type WeaponFamily = ApprovedReachFamily|'baton'|'club'|'scattergun'|'unarmed';

/* ---------- Damage types, attack profiles, Guard ---------- */
export const DAMAGE_TYPES = Object.freeze(['blunt','sharp','ballistic'] as const);
export type DamageType = typeof DAMAGE_TYPES[number];
export const ATTACK_PROFILES = Object.freeze(['melee','arrow','ballistic'] as const);
export type AttackProfile = typeof ATTACK_PROFILES[number];
/** Guard multiplier by attack profile: melee 100 %, arrow 50 %, ballistic 25 %. */
export const GUARD_PROFILE_MULTIPLIER: Readonly<Record<AttackProfile,number>> = Object.freeze({
  melee:1,arrow:.5,ballistic:.25});
/** Base Guard by Defense rank (index 0 = untrained). Ranks above V use V. */
export const GUARD_BASE_BY_RANK = Object.freeze([.30,.35,.40,.45,.50,.55] as const);

/* ---------- Mastery and attributes (section 3) ---------- */
export const WEAPON_SPECIALIZATIONS = Object.freeze(['Melee','Pistols','Rifles'] as const);
export type WeaponSpecialization = typeof WEAPON_SPECIALIZATIONS[number];
export type CombatSkill = WeaponSpecialization|'Defense';
export const MASTERY_RANK_CAP = 5;
/** Index = rank (0 untrained, I..V). Totals relative to rank I, not cumulative sums. */
export const MASTERY_TABLE = Object.freeze({
  accuracyPp:Object.freeze([0,0,2,5,7,10] as const),
  actionSpeed:Object.freeze([0,0,1,2,3,4] as const),
  staminaReduction:Object.freeze([0,0,0,0,.2,.4] as const),
});
export const ATTRIBUTE_MIN = 5;
export const ATTRIBUTE_MAX = 15;
export const ATTRIBUTE_RULES = Object.freeze({
  weaponStaminaDiscountPerPoint:.01,weaponStaminaDiscountMax:.10,
  strengthDamagePerPoint:.02,strengthDamageMax:.20,
  movementStaminaDiscountPerPoint:.015,movementStaminaDiscountMax:.15,
});

/* ---------- Condition curves (section 5) ---------- */
/** [condition percent, melee damage penalty]. Below 25 % no further penalty is agreed. */
export const MELEE_CONDITION_ANCHORS: readonly (readonly [number,number])[] = Object.freeze([
  [100,0],[75,.10],[50,.25],[25,.40]]);
/** [condition percent, additional malfunction pp]. Capped at 15 pp. */
export const FIREARM_CONDITION_ANCHORS: readonly (readonly [number,number])[] = Object.freeze([
  [100,0],[75,3],[50,8],[25,15],[10,15]]);
export const FIREARM_MALFUNCTION_CAP_PP = 15;
/** Wear that leaves under 1 % of maximum durability sets durability to zero. */
export const DURABILITY_ZERO_FRACTION = .01;

/* ---------- Protection and movement (section 6) ---------- */
export const ARMOUR_WEAR_PER_ABSORBED_POINT = .2;
export type EquipmentSlotKey='head'|'face'|'torso'|'hands'|'feet'|'back'|
  'primary_weapon'|'secondary_weapon'|'respiratory_filter'|'accessory_1'|'accessory_2';
/** Ordinary human combat coverage by existing inventory slot (torso = the Body slot). */
export const SLOT_COVERAGE: Readonly<Partial<Record<EquipmentSlotKey,string|null>>> = Object.freeze({
  head:'head',torso:'torso',hands:'arms',feet:null,face:null,
  respiratory_filter:null,back:null,accessory_1:null,accessory_2:null});
export const BASE_MOVEMENT_STAMINA:number = TEST_CONFIG.moveCost;
/** Existing prototype Use cost (present in the engine, absent from its type declarations). */
export const USE_ACTION_STAMINA = 2;

/* ---------- Addendum A (2026-12-28) ---------- */
/** Cover: ranged only. Incoming −50 pp, outgoing −15 pp. Melee unaffected. */
export const COVER_ACCURACY_PP = Object.freeze({incomingRanged:50,outgoingRanged:15});
/** Cumulative bleeding taken per round is capped; individual wounds persist. */
export const BLEED_CAP_PER_ROUND = 12;
/** Withdrawal is unavailable at Contact and Close, a roll at Near, certain at Far. */
export const WITHDRAW_DISTANCES = Object.freeze({contact:'unavailable',close:'unavailable',near:'chance',far:'certain'} as const);
/** Meaningful actions needed before any combat experience is awarded. */
export const MIN_MEANINGFUL_ACTIONS = 2;

/* ---------- Injuries (section 7) ---------- */
export type InjurySeverity='minor'|'moderate'|'severe';
export type InjuryBand = Readonly<{
  minPercent:number;maxPercent:number;severity:InjurySeverity;
  injuryChance:number;bleedChance:number;bleedPerRound:number;
}>;
/** Actual post-protection, post-Guard damage as a share of MAXIMUM Health. */
export const INJURY_BANDS: readonly InjuryBand[] = Object.freeze([
  {minPercent:10,maxPercent:20,severity:'minor',injuryChance:.08,bleedChance:.05,bleedPerRound:2},
  {minPercent:20,maxPercent:30,severity:'moderate',injuryChance:.15,bleedChance:.10,bleedPerRound:4},
  {minPercent:30,maxPercent:50,severity:'severe',injuryChance:.20,bleedChance:.15,bleedPerRound:6},
  {minPercent:50,maxPercent:Infinity,severity:'severe',injuryChance:.30,bleedChance:.20,bleedPerRound:6},
]);
/** Sharp and ballistic may bleed; ordinary blunt does not by default. */
export const BLEEDING_DAMAGE_TYPES: readonly DamageType[] = Object.freeze(['sharp','ballistic']);

/* ---------- Anatomy (data, not special-case engines) ---------- */
export type ImpairmentKind='accuracy'|'stamina'|'speed';
export type AnatomyZone = Readonly<{
  label:string;aimPenaltyPp:number;damageMultiplier:number;parts:readonly string[];impairment?:ImpairmentKind}>;
export type AnatomyProfile = Readonly<{
  id:string;kind:string;zones:Readonly<Record<string,AnatomyZone>>}>;
/** Exactly three ordinary human aim zones; no leg targeting. */
export const HUMAN_ANATOMY_FOUNDATION: AnatomyProfile = Object.freeze({
  id:'human',kind:'human',zones:Object.freeze({
    torso:{label:'Torso',aimPenaltyPp:0,damageMultiplier:1,impairment:'stamina',
      parts:['chest','ribs','side','shoulder','upper back','lower back','stomach','lower abdomen']},
    arms:{label:'Arms',aimPenaltyPp:15,damageMultiplier:.75,impairment:'accuracy',
      parts:['upper arm','elbow','forearm','hand']},
    head:{label:'Head',aimPenaltyPp:30,damageMultiplier:1.5,impairment:'speed',
      parts:['forehead','temple','cheek','jaw','side of the head']},
  } as Record<string,AnatomyZone>)});
/** Four-legged animal data; aim penalties reuse the existing prototype zone values. */
export const QUADRUPED_ANATOMY: AnatomyProfile = Object.freeze({
  id:'quadruped',kind:'quadruped',zones:Object.freeze({
    torso:{label:'Torso',aimPenaltyPp:0,damageMultiplier:1,parts:['flank','shoulder','back','belly']},
    legs:{label:'Legs',aimPenaltyPp:15,damageMultiplier:1,parts:['front leg','hind leg']},
    head:{label:'Head',aimPenaltyPp:30,damageMultiplier:1,parts:['snout','ear','forehead']},
  } as Record<string,AnatomyZone>)});
export const ANATOMY_PROFILES: Readonly<Record<string,AnatomyProfile>> = Object.freeze({
  human:HUMAN_ANATOMY_FOUNDATION,quadruped:QUADRUPED_ANATOMY});

/* ---------- Balancing candidates (NOT approved constants) ---------- */
export const BALANCING_CANDIDATES = Object.freeze({
  /** Fixed Reposition speed 8 was discussed; it is not a separately explicit approval. */
  repositionSpeed:8,
  /** Thrust is approved only as "faster attack"; the 6 → 10 example gives this increment. */
  thrustSpeedBonus:4,
  /** Other action speeds: v0.5.1 prototype values, or the nearest existing analogue. */
  actionSpeed:Object.freeze({
    guard:10,focus:2,use:3,recover:2,withdraw:5,yield:5,
    switch:3,reload:3,clear_malfunction:3}) as Readonly<Record<string,number>>,
  /** Per 100 maximum durability (section 5, provisional). */
  weaponWear:Object.freeze({meleeMiss:.05,meleeContact:.20,firearmDischarge:.25,bowRelease:.15}),
  /** Functional injury impairments by severity (section 7, not independently confirmed). */
  injuryImpairment:Object.freeze({
    accuracy:Object.freeze({minor:5,moderate:10,severe:20}),
    stamina:Object.freeze({minor:.05,moderate:.10,severe:.20}),
    speed:Object.freeze({minor:1,moderate:2,severe:3})}),
  /** Near-distance withdrawal success chance (Addendum A1, provisional). */
  withdrawNearChance:0.5,
  /** Base Arms experience by outcome before the learning-difficulty curve (Addendum B, provisional). */
  combatXp:Object.freeze({victory:250,defeat:100,withdrawal:50,insufficient:0}),
  /** Recommended Arms level of an encounter when its template does not define one (provisional). */
  defaultRecommendedArms:5,
});

/* ---------- Abilities (section 4) ---------- */
export type AbilityId='quick_cut'|'heavy_blow'|'thrust'|'crushing_blow'|'steady_shot';
export type AbilityDefinition = Readonly<{
  id:AbilityId;label:string;
  /** Pistols or Rifles are matched to the equipped weapon's own specialization. */
  skill:'Melee'|'weapon_matching';unlockRank:number;
  compatibleFamilies:readonly WeaponFamily[];
  /** Weapons flagged `heavy` are also compatible when this is true. */
  compatibleHeavy?:boolean;
  momentumCost:number;
  accuracyBonus?:Readonly<{zones:readonly string[];pp:number}>;
  damageMultiplier?:number;
  speedBonus?:number;
  bypassGuard?:boolean;
  effect:string;
}>;
export const ABILITIES: Readonly<Record<AbilityId,AbilityDefinition>> = Object.freeze({
  quick_cut:{id:'quick_cut',label:'Quick Cut',skill:'Melee',unlockRank:1,
    compatibleFamilies:['dagger'],momentumCost:20,
    accuracyBonus:{zones:['arms'],pp:20},
    effect:'Ordinary damage. +20 percentage points accuracy when aimed at the Arms.'},
  heavy_blow:{id:'heavy_blow',label:'Heavy Blow',skill:'Melee',unlockRank:1,
    compatibleFamilies:['baton','club'],momentumCost:20,damageMultiplier:1.25,
    effect:'+25% damage.'},
  thrust:{id:'thrust',label:'Thrust',skill:'Melee',unlockRank:1,
    compatibleFamilies:['sword'],momentumCost:20,speedBonus:BALANCING_CANDIDATES.thrustSpeedBonus,
    effect:'Faster attack, same damage.'},
  crushing_blow:{id:'crushing_blow',label:'Crushing Blow',skill:'Melee',unlockRank:1,
    compatibleFamilies:['axe_hammer'],compatibleHeavy:true,momentumCost:30,bypassGuard:true,
    effect:'Completely bypasses Guard. Armour still applies.'},
  steady_shot:{id:'steady_shot',label:'Steady Shot',skill:'weapon_matching',unlockRank:1,
    compatibleFamilies:['revolver','rifle'],momentumCost:30,
    accuracyBonus:{zones:['arms','head'],pp:20},
    effect:'Ordinary damage. +20 percentage points accuracy when aimed at the Arms or Head.'},
});
/** Runtime check for untrusted input (request bodies, saved events). */
export const isAbilityId=(value:unknown):value is AbilityId=>
  typeof value==='string'&&Object.prototype.hasOwnProperty.call(ABILITIES,value);

/* ---------- Momentum (existing configuration, retained) ---------- */
export const MOMENTUM = Object.freeze({
  start:0,cap:100,strike:TEST_CONFIG.strikeMomentum,guard:TEST_CONFIG.guardMomentum,
  move:TEST_CONFIG.moveMomentum});

/** Stamina and Composure caps used by the existing recovery rules. */
export const RESOURCE_CAP = 100;

/* ---------- Item profile data (attached to existing item definitions) ---------- */
export type WeaponProfile = Readonly<{
  kind:'weapon';family:WeaponFamily;label:string;
  specialization:WeaponSpecialization|null;
  damageType:DamageType;attackProfile:AttackProfile;
  damageMin:number;damageMax:number;accuracyPp:number;
  baseStamina:number;baseSpeed:number;
  handling:'STR'|'DEX';
  /** True for physically powered weapons that receive the STR damage bonus. */
  strengthDamage:boolean;
  heavy?:boolean;
  /** Explicit reach rows are required for families without an approved row. */
  reach?:ReachProfile;
  penetration?:number;
  ranged?:Readonly<{ammoType:string;alternateAmmoTypes?:readonly string[];
    capacity:number;baseMalfunctionPp:number}>;
  wear:'melee'|'firearm'|'bow';
}>;
export type ArmourProfile = Readonly<{
  kind:'armour';slot:'head'|'torso'|'hands'|'feet';
  protection:Readonly<Record<DamageType,number>>;
  /** Body clothing multiplier on movement Stamina (default 1). */
  movementMultiplier?:number;
  /** Boot discount on movement Stamina (default 0). */
  movementDiscount?:number;
}>;
export type AmmunitionProfile = Readonly<{kind:'ammunition';ammoType:string;penetration?:number}>;
export type ItemCombatProfile = WeaponProfile|ArmourProfile|AmmunitionProfile;

/** Resolve the reach row for a weapon, never extrapolating a family without data. */
export function reachProfileFor(profile:WeaponProfile):ReachProfile{
  if(profile.reach)return profile.reach;
  const approved=(APPROVED_REACH_MATRIX as Record<string,ReachProfile|undefined>)[profile.family];
  if(approved)return approved;
  throw new Error(`reach_profile_missing:${profile.family}`);
}

/** Barehanded fighting expressed as ordinary weapon data (contact only). */
export const UNARMED_PROFILE: WeaponProfile = Object.freeze({
  kind:'weapon',family:'unarmed',label:'Fists',specialization:null,
  damageType:'blunt',attackProfile:'melee',damageMin:4,damageMax:8,accuracyPp:70,
  baseStamina:TEST_CONFIG.strikeCost,baseSpeed:4,handling:'STR',strengthDamage:true,
  reach:reachRow('best','none','none','none'),wear:'melee'});
