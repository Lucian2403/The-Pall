/** Universal Combat Foundation — pure formulas. No state, no randomness. */
import {
  ABILITIES,ARMOUR_WEAR_PER_ABSORBED_POINT,ATTRIBUTE_MAX,ATTRIBUTE_MIN,ATTRIBUTE_RULES,
  BALANCING_CANDIDATES,BASE_MOVEMENT_STAMINA,BLEED_CAP_PER_ROUND,DURABILITY_ZERO_FRACTION,
  FIREARM_CONDITION_ANCHORS,FIREARM_MALFUNCTION_CAP_PP,GUARD_BASE_BY_RANK,
  GUARD_PROFILE_MULTIPLIER,INJURY_BANDS,MASTERY_RANK_CAP,MASTERY_TABLE,
  MELEE_CONDITION_ANCHORS,REACH_PENALTY_PP,reachProfileFor,
} from './definitions.js';
import type {
  AbilityDefinition,AnatomyProfile,AttackProfile,Distance,DamageType,InjuryBand,
  ReachGrade,WeaponProfile,
} from './definitions.js';

export const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));

/** Rank 0 is untrained. Ranks above V use the V row (the approved table stops there). */
export const masteryRankIndex=(rank:number)=>clamp(Math.trunc(rank||0),0,MASTERY_RANK_CAP);
export const masteryAccuracyPp=(rank:number)=>MASTERY_TABLE.accuracyPp[masteryRankIndex(rank)];
export const masterySpeedBonus=(rank:number)=>MASTERY_TABLE.actionSpeed[masteryRankIndex(rank)];
export const masteryStaminaReduction=(rank:number)=>MASTERY_TABLE.staminaReduction[masteryRankIndex(rank)];
const attributePoints=(value:number)=>clamp(value,ATTRIBUTE_MIN,ATTRIBUTE_MAX)-ATTRIBUTE_MIN;

export const weaponStaminaDiscount=(attribute:number)=>Math.min(
  ATTRIBUTE_RULES.weaponStaminaDiscountMax,
  attributePoints(attribute)*ATTRIBUTE_RULES.weaponStaminaDiscountPerPoint);
export const strengthDamageBonus=(strength:number)=>Math.min(
  ATTRIBUTE_RULES.strengthDamageMax,
  attributePoints(strength)*ATTRIBUTE_RULES.strengthDamagePerPoint);
export const movementStaminaDiscount=(dexterity:number)=>Math.min(
  ATTRIBUTE_RULES.movementStaminaDiscountMax,
  attributePoints(dexterity)*ATTRIBUTE_RULES.movementStaminaDiscountPerPoint);

/** attack STA = base × (1 − mastery) × (1 − attribute); applied multiplicatively, never rounded. */
export function weaponAttackStamina(base:number,rank:number,handlingAttribute:number){
  const mastery=masteryStaminaReduction(rank),attribute=weaponStaminaDiscount(handlingAttribute);
  return {base,masteryReduction:mastery,attributeDiscount:attribute,
    value:base*(1-mastery)*(1-attribute)};
}
/** movement STA = base × clothing multiplier × (1 − boot discount) × (1 − DEX discount). */
export function movementStamina(clothingMultiplier:number,bootDiscount:number,dexterity:number,
  base:number=BASE_MOVEMENT_STAMINA){
  const dex=movementStaminaDiscount(dexterity);
  return {base,clothingMultiplier,bootDiscount,dexterityDiscount:dex,
    value:base*clothingMultiplier*(1-bootDiscount)*(1-dex)};
}

/** Linear interpolation between anchors listed from highest to lowest condition percent. */
function interpolate(anchors:readonly (readonly [number,number])[],percent:number):number{
  const first=anchors[0],last=anchors[anchors.length-1];
  if(percent>=first[0])return first[1];
  if(percent<=last[0])return last[1];
  for(let i=0;i<anchors.length-1;i++){
    const [hi,hiValue]=anchors[i],[lo,loValue]=anchors[i+1];
    if(percent<=hi&&percent>=lo)return loValue+(hiValue-loValue)*(percent-lo)/(hi-lo);
  }
  return last[1];
}
/** Durability as a fraction; null durability means unworn. */
export function conditionFraction(current:number|null|undefined,max:number|null|undefined){
  if(current==null||max==null||max<=0)return 1;
  const fraction=clamp(current/max,0,1);
  return fraction<DURABILITY_ZERO_FRACTION?0:fraction;
}
export const isUnusable=(fraction:number)=>fraction<=0;
/** Melee damage penalty (0–.40). No new penalty is invented below the last agreed anchor. */
export const meleeConditionPenalty=(fraction:number)=>interpolate(MELEE_CONDITION_ANCHORS,fraction*100);
/** Additional malfunction chance in pp, capped at 15. */
export const firearmConditionMalfunctionPp=(fraction:number)=>Math.min(
  FIREARM_MALFUNCTION_CAP_PP,interpolate(FIREARM_CONDITION_ANCHORS,fraction*100));

export const distancePenaltyPp=(grade:ReachGrade)=>REACH_PENALTY_PP[grade];
export const reachGradeAt=(profile:WeaponProfile,distance:Distance):ReachGrade=>
  reachProfileFor(profile)[distance];

/** Armour: protection × condition, reduced by flat penetration to a minimum of zero. */
export function armourAbsorption(rawDamage:number,fullProtection:number,fraction:number,penetration:number){
  const effective=fullProtection*fraction;
  const afterPenetration=Math.max(0,effective-Math.max(0,penetration));
  const absorbed=Math.min(Math.max(0,rawDamage),afterPenetration);
  return {effective,afterPenetration,absorbed,damage:Math.max(0,rawDamage)-absorbed,
    durabilityLossPoints:absorbed*ARMOUR_WEAR_PER_ABSORBED_POINT};
}
/** Wear one item; a condition below 1 % of maximum is set to zero. */
export function wearDurability(current:number,max:number,loss:number){
  const next=Math.max(0,current-loss);
  return next/max<DURABILITY_ZERO_FRACTION?0:next;
}

export const guardBase=(defenseRank:number)=>GUARD_BASE_BY_RANK[masteryRankIndex(defenseRank)];
/** Guard percentage × attack-profile multiplier. */
export function guardReduction(defenseRank:number,profile:AttackProfile){
  const base=guardBase(defenseRank),multiplier=GUARD_PROFILE_MULTIPLIER[profile];
  return {base,multiplier,value:base*multiplier};
}

/** The injury band for actual damage as a share of MAXIMUM Health, or null below 10 %. */
export function injuryBandFor(damage:number,maxHealth:number):InjuryBand|null{
  if(!(maxHealth>0)||damage<=0)return null;
  const percent=100*damage/maxHealth;
  return INJURY_BANDS.find(b=>percent>=b.minPercent&&percent<b.maxPercent)??null;
}
export const bleedingPossible=(type:DamageType)=>type==='sharp'||type==='ballistic';

export function abilityAccuracyBonus(ability:AbilityDefinition|null,zone:string){
  const bonus=ability?.accuracyBonus;
  return bonus&&bonus.zones.includes(zone)?bonus.pp:0;
}

export function hitChance(input:{
  weaponAccuracyPp:number;masteryPp:number;distanceGrade:ReachGrade;zonePenaltyPp:number;
  fatiguePp:number;injuryPp:number;coverPp:number;shooterCoverPp?:number;focusPp:number;abilityPp:number;
}){
  const distancePp=distancePenaltyPp(input.distanceGrade);
  if(distancePp===null)return {legal:false as const,reason:'out_of_reach',chance:null,raw:null,breakdown:[]};
  const breakdown=[
    {label:'Weapon accuracy',pp:input.weaponAccuracyPp},
    {label:'Weapon mastery',pp:input.masteryPp},
    {label:'Distance',pp:-distancePp},
    {label:'Aim zone',pp:-input.zonePenaltyPp},
    {label:'Fatigue',pp:-input.fatiguePp},
    {label:'Injury',pp:-input.injuryPp},
    {label:'Target in cover',pp:-input.coverPp},
    {label:'Shooting from cover',pp:-(input.shooterCoverPp??0)},
    {label:'Focused Stance',pp:input.focusPp},
    {label:'Ability',pp:input.abilityPp},
  ].filter(x=>x.pp!==0||x.label==='Weapon accuracy');
  const raw=breakdown.reduce((n,x)=>n+x.pp,0);
  return {legal:true as const,reason:null,raw,chance:clamp(raw,5,95),breakdown};
}

export function abilityCompatible(ability:AbilityDefinition,weapon:WeaponProfile|null){
  if(!weapon)return false;
  if(ability.compatibleFamilies.includes(weapon.family))return true;
  return !!ability.compatibleHeavy&&!!weapon.heavy;
}
export const speedFor=(base:number,rank:number,abilitySpeed:number,headInjury:number)=>
  base+masterySpeedBonus(rank)+abilitySpeed-headInjury;
export const abilityList=()=>Object.values(ABILITIES);
export type {AnatomyProfile};
export const wearPer100=(max:number,rate:number)=>rate*(max/100);
export const WEAR_RATES=BALANCING_CANDIDATES.weaponWear;
/** Bleeding taken in one round: cumulative, capped. Individual wounds stay persistent. */
export const bleedDamageThisRound=(perWound:readonly number[])=>Math.min(BLEED_CAP_PER_ROUND,perWound.reduce((n,x)=>n+x,0));
