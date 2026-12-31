/**
 * Universal Combat Foundation — shared rules: state helpers, legality and
 * calculations. Players and NPCs use exactly these functions; nothing here
 * branches on a character name, encounter identity or origin.
 */
import {canActAtFatigue,fatigueAccuracyPenalty,TEST_CONFIG} from '../../vendor/combat-v0.5.1/combat.mjs';
import {
  ANATOMY_PROFILES,ABILITIES,BALANCING_CANDIDATES,COVER_ACCURACY_PP,DISTANCES,RESOURCE_CAP,SLOT_COVERAGE,UNARMED_PROFILE,
  WEAPON_SPECIALIZATIONS,
} from './definitions.js';
import type {AbilityDefinition,AbilityId,Distance,DamageType} from './definitions.js';
import {
  abilityAccuracyBonus,abilityCompatible,armourAbsorption,clamp,conditionFraction,
  firearmConditionMalfunctionPp,guardReduction,hitChance,masteryAccuracyPp,
  masterySpeedBonus,meleeConditionPenalty,movementStamina,reachGradeAt,
  speedFor,strengthDamageBonus,weaponAttackStamina,
} from './formulas.js';
import {other} from './types.js';
import type {
  Action,ActorState,ArmourState,EncounterState,Legality,Side,WeaponState,
} from './types.js';

/** Deterministic LCG, identical to the existing engine. Server-owned in production. */
export function nextRandom(s:{rng:number}){
  s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;
  return s.rng/2**32;
}

export const UNARMED_WEAPON:WeaponState=Object.freeze({
  instanceId:'unarmed',itemCode:'unarmed',name:'Fists',profile:UNARMED_PROFILE,
  durability:null,loaded:0,loadedAmmoType:null,malfunction:false}) as WeaponState;

export function weaponOf(actor:ActorState):WeaponState{
  return actor.weapons.find(w=>w.instanceId===actor.activeWeapon)??UNARMED_WEAPON;
}
export const weaponFraction=(w:WeaponState)=>conditionFraction(w.durability?.current,w.durability?.max);
export const weaponUsable=(w:WeaponState)=>weaponFraction(w)>0;
export const skillRank=(actor:ActorState,weapon:WeaponState)=>{
  const spec=weapon.profile.specialization;
  return spec?actor.definition.skills[spec]:0;
};
export const defenseRank=(actor:ActorState)=>actor.definition.skills.Defense;
export const focusTurns=(s:EncounterState,who:Side)=>
  s.status!=='active'?0:clamp(s[who].focusedUntilRound-s.round+1,0,TEST_CONFIG.focusedStanceDuration);

/** Strongest effect per impairment kind; same-zone injuries never stack. */
export function injuryEffects(actor:ActorState){
  const strongest=new Map<string,number>();
  const rank={minor:1,moderate:2,severe:3} as const;
  for(const injury of actor.injuries){
    const known=strongest.get(injury.zone)??0;
    if(rank[injury.severity]>known)strongest.set(injury.zone,rank[injury.severity]);
  }
  let accuracyPp=0,staminaMultiplier=0,speedPenalty=0;
  const sev=['minor','minor','moderate','severe'] as const;
  for(const [zone,level] of strongest){
    const impairment=actor.definition.anatomy.zones[zone]?.impairment;
    if(!impairment)continue;
    const severity=sev[level];
    const table=BALANCING_CANDIDATES.injuryImpairment;
    if(impairment==='accuracy')accuracyPp=Math.max(accuracyPp,table.accuracy[severity]);
    if(impairment==='stamina')staminaMultiplier=Math.max(staminaMultiplier,table.stamina[severity]);
    if(impairment==='speed')speedPenalty=Math.max(speedPenalty,table.speed[severity]);
  }
  return {accuracyPp,staminaMultiplier,speedPenalty};
}

export const armourFor=(actor:ArmourState[],slot:ArmourState['profile']['slot'])=>
  actor.find(a=>a.profile.slot===slot);
/** Armour item covering a zone, using the existing slot-to-zone coverage table. */
export function armourCovering(actor:ActorState,zone:string):ArmourState|null{
  const slotFor=(Object.keys(SLOT_COVERAGE) as (keyof typeof SLOT_COVERAGE)[])
    .find(slot=>SLOT_COVERAGE[slot]===zone&&actor.definition.anatomy.id==='human');
  if(!slotFor)return null;
  return actor.armour.find(a=>a.profile.slot===slotFor)??null;
}
export function movementCostFor(actor:ActorState){
  const body=armourFor(actor.armour,'torso'),boots=armourFor(actor.armour,'feet');
  const m=movementStamina(body?.profile.movementMultiplier??1,
    boots?.profile.movementDiscount??0,actor.definition.attributes.DEX);
  const impaired=injuryEffects(actor).staminaMultiplier;
  return {...m,injuryMultiplier:1+impaired,value:m.value*(1+impaired)};
}
export function attackStaminaFor(actor:ActorState,weapon:WeaponState){
  const base=weaponAttackStamina(weapon.profile.baseStamina,skillRank(actor,weapon),
    actor.definition.attributes[weapon.profile.handling]);
  const impaired=injuryEffects(actor).staminaMultiplier;
  return {...base,injuryMultiplier:1+impaired,value:base.value*(1+impaired)};
}

/** Spend Stamina under the existing fatigue model (low reserve and exhausted exertion). */
export function spendStamina(actor:ActorState,amount:number,kind:'attack'|'other'){
  const before=Math.max(0,actor.stamina);
  actor.stamina=Math.max(0,before-amount);
  if(amount<=0)return 0;
  let gain=0;
  if(before===0)gain=kind==='attack'?TEST_CONFIG.fatigueExhaustedAttackGain:TEST_CONFIG.fatigueExhaustedDefenseGain;
  else if(actor.stamina<=TEST_CONFIG.lowReserve)gain=TEST_CONFIG.fatigueLowGain;
  const old=clamp(actor.fatigue,0,TEST_CONFIG.fatigueCap);
  actor.fatigue=clamp(old+gain,0,TEST_CONFIG.fatigueCap);
  return actor.fatigue-old;
}

const FATIGUE_CLASS:Record<string,string>={
  attack:'attack',ability:'attack',reposition:'move',recover:'recover'};
export const fatigueClass=(type:string)=>FATIGUE_CLASS[type]??'use';

/** Effective speed for ordering. Guard is not ordered; it is established first. */
export function actionSpeedFor(s:EncounterState,who:Side,action:Action){
  const actor=s[who],weapon=weaponOf(actor),head=injuryEffects(actor).speedPenalty;
  const ability=action.type==='ability'?ABILITIES[action.ability]:null;
  switch(action.type){
    case 'attack':case 'ability':
      return speedFor(weapon.profile.baseSpeed,skillRank(actor,weapon),ability?.speedBonus??0,head);
    case 'reposition':return BALANCING_CANDIDATES.repositionSpeed-head;
    default:return (BALANCING_CANDIDATES.actionSpeed[action.type]??3)-head;
  }
}

export function learnedAbility(actor:ActorState,ability:AbilityDefinition,weapon:WeaponState){
  if(ability.skill==='Melee')return actor.definition.skills.Melee>=ability.unlockRank;
  const spec=weapon.profile.specialization;
  return (spec==='Pistols'||spec==='Rifles')&&actor.definition.skills[spec]>=ability.unlockRank;
}
export function abilityStatus(s:EncounterState,who:Side,id:AbilityId):
  {visible:boolean;legal:boolean;code?:string;reason?:string}{
  const actor=s[who],ability=ABILITIES[id],weapon=weaponOf(actor);
  const visible=learnedAbility(actor,ability,weapon)&&abilityCompatible(ability,weapon.profile);
  if(!visible)return {visible:false,legal:false};
  if(actor.momentum<ability.momentumCost)
    return {visible,legal:false,code:'momentum',reason:`Needs ${ability.momentumCost} Momentum (you have ${actor.momentum}).`};
  const attack=attackLegality(s,who);
  return attack.ok?{visible,legal:true}:{visible,legal:false,code:attack.code,reason:attack.reason};
}

/** Whether the actor's active weapon may be used to attack the other side right now. */
export function attackLegality(s:EncounterState,who:Side):Legality{
  const actor=s[who],weapon=weaponOf(actor);
  if(!weaponUsable(weapon))return {ok:false,code:'weapon_broken',reason:`${weapon.name} is broken.`};
  if(weapon.profile.ranged){
    if(weapon.malfunction)return {ok:false,code:'malfunction',reason:`${weapon.name} has a malfunction. Clear it first.`};
    if(weapon.loaded<=0)return {ok:false,code:'empty',reason:`${weapon.name} is empty. Reload first.`};
  }
  if(reachGradeAt(weapon.profile,s.distance)==='none')
    return {ok:false,code:'out_of_reach',reason:`${weapon.name} cannot reach the target at ${s.distance} distance.`};
  return {ok:true};
}

export function legality(s:EncounterState,who:Side,action:Action):Legality{
  if(s.status!=='active')return {ok:false,code:'over',reason:'The encounter is over.'};
  const actor=s[who],foe=s[other(who)];
  const fatigueType=fatigueClass(action.type);
  if(action.type!=='yield'&&!canActAtFatigue(actor,fatigueType))
    return {ok:false,code:'fatigue',reason:actor.fatigue>=TEST_CONFIG.fatigueCap
      ?'At 100 Fatigue only Recover is available.'
      :'At 70 Fatigue or more only Reposition and Recover are available.'};
  switch(action.type){
    case 'attack':case 'ability':{
      if(!foe.definition.anatomy.zones[action.zone])
        return {ok:false,code:'invalid_zone',reason:'That is not a valid target zone.'};
      if(action.type==='ability'){
        if(!ABILITIES[action.ability])return {ok:false,code:'unknown_ability',reason:'Unknown ability.'};
        const status=abilityStatus(s,who,action.ability);
        if(!status.visible){
          const ability=ABILITIES[action.ability];
          const weapon=weaponOf(actor);
          return {ok:false,
            code:learnedAbility(actor,ability,weapon)?'incompatible':'not_learned',
            reason:learnedAbility(actor,ability,weapon)
              ?`${ability.label} cannot be used with ${weapon.name}.`:`${ability.label} has not been learned.`};
        }
        if(!status.legal)return {ok:false,code:status.code!,reason:status.reason!};
        return {ok:true};
      }
      return attackLegality(s,who);
    }
    case 'guard':return {ok:true};
    case 'reposition':{
      const index=DISTANCES.indexOf(s.distance);
      if(action.to==='closer'&&index===0)return {ok:false,code:'distance_limit',reason:'Already at Contact.'};
      if(action.to==='farther'&&index===DISTANCES.length-1)return {ok:false,code:'distance_limit',reason:'Already at Far distance.'};
      if(action.to==='cover'){
        if(!s.terrain.cover)return {ok:false,code:'no_cover',reason:'There is no cover here.'};
        if(actor.cover)return {ok:false,code:'in_cover',reason:'Already in cover.'};
      }
      if(action.to==='leave_cover'&&!actor.cover)return {ok:false,code:'not_in_cover',reason:'Not in cover.'};
      if(!['closer','farther','cover','leave_cover'].includes(action.to))return {ok:false,code:'invalid_action',reason:'Unknown destination.'};
      return {ok:true};
    }
    case 'recover':
      return action.mode==='breath'||action.mode==='nerves'?{ok:true}
        :{ok:false,code:'invalid_action',reason:'Select a recovery mode.'};
    case 'focus':
      if(actor.composure<TEST_CONFIG.focusedStanceComposureCost)
        return {ok:false,code:'composure',reason:`Needs ${TEST_CONFIG.focusedStanceComposureCost} Composure.`};
      if(focusTurns(s,who)>0)return {ok:false,code:'focus_active',reason:'Focused Stance is already active.'};
      return {ok:true};
    case 'use':
      if(action.item!=='bandage')return {ok:false,code:'invalid_action',reason:'Unknown item.'};
      if(actor.bandages<1)return {ok:false,code:'no_bandage',reason:'No bandage available.'};
      if(!actor.bleeds.length)return {ok:false,code:'no_bleeding',reason:'There is no bleeding wound to bind.'};
      return {ok:true};
    case 'switch':{
      const target=actor.weapons.find(w=>w.instanceId===action.weapon);
      if(!target)return {ok:false,code:'no_such_weapon',reason:'That weapon is not available.'};
      if(target.instanceId===actor.activeWeapon)return {ok:false,code:'same_weapon',reason:`${target.name} is already equipped.`};
      if(!weaponUsable(target))return {ok:false,code:'weapon_broken',reason:`${target.name} is broken.`};
      return {ok:true};
    }
    case 'reload':{
      const weapon=weaponOf(actor);
      if(!weapon.profile.ranged)return {ok:false,code:'not_ranged',reason:`${weapon.name} does not use ammunition.`};
      if(weapon.malfunction)return {ok:false,code:'malfunction',reason:`${weapon.name} has a malfunction. Clear it before reloading or changing ammunition.`};
      const ranged=weapon.profile.ranged;
      const type=action.ammoType??weapon.loadedAmmoType??ranged.ammoType;
      if(![ranged.ammoType,...(ranged.alternateAmmoTypes??[])].includes(type))
        return {ok:false,code:'wrong_ammo',reason:`${weapon.name} cannot use that ammunition.`};
      if(weapon.loaded>=ranged.capacity&&(weapon.loadedAmmoType===type||!weapon.loadedAmmoType))
        return {ok:false,code:'full',reason:`${weapon.name} is fully loaded.`};
      if((actor.ammunition[type]?.count??0)<1)
        return {ok:false,code:'no_ammo',reason:'No compatible ammunition in reserve.'};
      return {ok:true};
    }
    case 'clear_malfunction':{
      const weapon=weaponOf(actor);
      if(!weapon.malfunction)return {ok:false,code:'no_malfunction',reason:`${weapon.name} has no malfunction.`};
      return {ok:true};
    }
    case 'withdraw':
      if(s.distance==='contact'||s.distance==='close')
        return {ok:false,code:'withdraw_blocked',reason:'You cannot break away at Contact or Close distance. Reach Near or Far first.'};
      return {ok:true};
    case 'yield':return {ok:true};
    default:return {ok:false,code:'invalid_action',reason:'Unknown action.'};
  }
}

/** Full numeric breakdown for an attack, shared by resolution, the inspector and NPC evaluation. */
export function previewAttack(s:EncounterState,who:Side,zone:string,abilityId:AbilityId|null=null){
  const actor=s[who],foe=s[other(who)],weapon=weaponOf(actor);
  const ability=abilityId?ABILITIES[abilityId]:null;
  const profile=weapon.profile;
  const rank=skillRank(actor,weapon);
  const zoneData=foe.definition.anatomy.zones[zone];
  const grade=reachGradeAt(profile,s.distance);
  const injury=injuryEffects(actor);
  const focus=focusTurns(s,who)>0?Math.round(100*TEST_CONFIG.focusedStanceAccuracyBonus):0;
  // Cover only affects ranged attacks: the target's cover (incoming) and the shooter's own (outgoing).
  const ranged=!!profile.ranged;
  const cover=ranged&&foe.cover?COVER_ACCURACY_PP.incomingRanged:0;
  const shooterCover=ranged&&actor.cover?COVER_ACCURACY_PP.outgoingRanged:0;
  const accuracy=zoneData?hitChance({
    weaponAccuracyPp:profile.accuracyPp,masteryPp:masteryAccuracyPp(rank),distanceGrade:grade,
    zonePenaltyPp:zoneData.aimPenaltyPp,fatiguePp:Math.round(100*fatigueAccuracyPenalty(actor)),
    injuryPp:injury.accuracyPp,coverPp:cover,shooterCoverPp:shooterCover,focusPp:focus,
    abilityPp:abilityAccuracyBonus(ability,zone)}):null;
  const strength=profile.strengthDamage?strengthDamageBonus(actor.definition.attributes.STR):0;
  const fraction=weaponFraction(weapon);
  const conditionPenalty=profile.wear==='melee'?meleeConditionPenalty(fraction):0;
  const abilityMultiplier=ability?.damageMultiplier??1;
  const zoneMultiplier=zoneData?.damageMultiplier??ANATOMY_PROFILES[foe.definition.anatomy.id]?.zones[zone]?.damageMultiplier??1;
  const multiplier=(1+strength)*abilityMultiplier*(1-conditionPenalty)*zoneMultiplier;
  const stamina=attackStaminaFor(actor,weapon);
  const ammoPenetration=profile.ranged&&weapon.loadedAmmoType
    ?actor.ammunition[weapon.loadedAmmoType]?.penetration??0:0;
  const penetration=(profile.penetration??0)+ammoPenetration;
  const malfunctionPp=profile.ranged
    ?profile.ranged.baseMalfunctionPp+firearmConditionMalfunctionPp(fraction):0;
  return {
    weapon,ability,zone,zoneData,grade,rank,accuracy,
    damage:{min:profile.damageMin*multiplier,max:profile.damageMax*multiplier,
      strengthBonus:strength,abilityMultiplier,conditionPenalty,zoneMultiplier,multiplier,
      baseMin:profile.damageMin,baseMax:profile.damageMax},
    stamina,penetration,malfunctionPp,
    speed:speedFor(profile.baseSpeed,rank,ability?.speedBonus??0,injury.speedPenalty),
    speedParts:{base:profile.baseSpeed,mastery:masterySpeedBonus(rank),
      ability:ability?.speedBonus??0,injury:injury.speedPenalty},
    bypassesGuard:!!ability?.bypassGuard,
  };
}

/** What a landed hit would do after the target's current armour and (optionally) Guard. */
export function previewMitigation(s:EncounterState,target:Side,zone:string,
  damage:number,type:DamageType,penetration:number,attackProfile:'melee'|'arrow'|'ballistic',
  bypassGuard:boolean,guardActive:boolean){
  const foe=s[target];
  const armour=armourCovering(foe,zone);
  const protection=armour?.profile.protection[type]??0;
  const absorption=armourAbsorption(damage,protection,
    armour?conditionFraction(armour.durability?.current,armour.durability?.max):1,penetration);
  const guard=guardActive&&!bypassGuard?guardReduction(defenseRank(foe),attackProfile):null;
  const afterGuard=guard?absorption.damage*(1-guard.value):absorption.damage;
  return {armour,absorption,guard,afterGuard,final:Math.round(afterGuard)};
}

export const staminaCap=(a:ActorState)=>Math.min(RESOURCE_CAP,a.definition.maxStamina);
export const WEAPON_SPECIALIZATION_NAMES=WEAPON_SPECIALIZATIONS;
export type {Distance};
