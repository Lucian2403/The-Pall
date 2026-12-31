/**
 * Universal Combat Foundation — encounter engine.
 * Pure transitions over JSON state. Callers persist with a transaction/CAS and
 * supply an idempotency requestId. One action per actor per round; the NPC
 * commits before the player selects and never sees the pending player action.
 */
import {TEST_CONFIG,hitLocationPhrase} from '../../vendor/combat-v0.5.1/combat.mjs';
import {
  ABILITIES,BALANCING_CANDIDATES,MIN_MEANINGFUL_ACTIONS,MOMENTUM,RESOURCE_CAP,USE_ACTION_STAMINA,} from './definitions.js';
import type {AbilityId,Distance,DamageType} from './definitions.js';
import {
  bleedDamageThisRound,bleedingPossible,clamp,injuryBandFor,wearDurability,
} from './formulas.js';
import {employmentLearningPercent} from '../jobs/employment-rules.js';
import {exactXp} from '../character/progression.js';
import type {ExactXp} from '../character/progression.js';
import {decideNpcAction,decisionDraw} from './npc.js';
import {
  actionSpeedFor,armourCovering,attackStaminaFor,focusTurns,fatigueClass,legality,
  movementCostFor,nextRandom,previewAttack,previewMitigation,skillRank,spendStamina,
  weaponOf,weaponFraction,
} from './rules.js';
import {FoundationCombatError,other} from './types.js';
import type {
  Action,ActorState,AmmunitionStock,ArmourState,CombatantDefinition,CombatEvent,CombatEventDetails,
  CommittedIntent,EncounterState,Injury,Side,WeaponState,
} from './types.js';

const copy=<T>(x:T):T=>structuredClone(x);
export type ActorSetup={
  definition:CombatantDefinition;
  /** Persisted current values. Encounter start never refills or repairs. */
  current?:Partial<Pick<ActorState,'hp'|'ceiling'|'stamina'|'composure'|'fatigue'|'injuries'|'bleeds'|'bandages'>>;
  weapons?:WeaponState[];activeWeapon?:string|null;
  armour?:ArmourState[];
  ammunition?:Record<string,AmmunitionStock>;
};
export type EncounterSetup={
  id:string;seed:number;distance?:Distance;terrain?:{cover:boolean};
  practice?:boolean;recovery?:readonly ('home'|'clinic')[];recommendedArms?:number;
  player:ActorSetup;enemy:ActorSetup;
};

export function createActor(setup:ActorSetup):ActorState{
  const d=setup.definition,c=setup.current??{};
  const weapons=copy(setup.weapons??[]);
  const active=setup.activeWeapon===undefined?(weapons[0]?.instanceId??null):setup.activeWeapon;
  return {
    definition:copy(d),
    hp:c.hp??d.maxHealth,ceiling:c.ceiling??d.maxHealth,
    stamina:c.stamina??d.maxStamina,composure:c.composure??d.maxComposure,
    fatigue:clamp(c.fatigue??0,0,TEST_CONFIG.fatigueCap),momentum:MOMENTUM.start,
    injuries:copy(c.injuries??[]),bleeds:copy(c.bleeds??[]),bandages:c.bandages??0,
    guard:false,focusedUntilRound:0,cover:false,
    weapons,activeWeapon:active,armour:copy(setup.armour??[]),
    ammunition:copy(setup.ammunition??{}),
    stats:{attacks:0,hits:0,guards:0,mitigatedGuards:0,damageDealt:0,damageTaken:0,actions:0,
      meaningful:0,evasions:0,credits:{}},
  };
}

export function newEncounter(setup:EncounterSetup):EncounterState{
  const s:EncounterState={
    schema:'combat-foundation/1',id:setup.id,round:1,revision:0,
    rng:setup.seed>>>0,locationSeed:setup.seed>>>0,
    status:'active',outcome:null,endReason:null,
    distance:setup.distance??'contact',terrain:{cover:setup.terrain?.cover??false},
    player:createActor(setup.player),enemy:createActor(setup.enemy),
    intent:null,events:[],receipts:[],settled:false,
    practice:setup.practice??false,recovery:setup.recovery??[],
    recommendedArms:setup.recommendedArms??BALANCING_CANDIDATES.defaultRecommendedArms,
  };
  s.intent=commitIntent(s);
  return s;
}

/* ---------- logging and narration ---------- */
function log(s:EncounterState,text:string,details:CombatEventDetails){
  s.events.push({round:s.round,text,...details});
}
const nm=(s:EncounterState,side:Side)=>side==='player'?'You':s[side].definition.name;
const verb=(side:Side,you:string,third:string)=>side==='player'?you:third;
const poss=(s:EncounterState,side:Side)=>side==='player'?'Your':`${s[side].definition.name}'s`;
const fmt=(n:number)=>Number.isInteger(n)?String(n):String(Math.round(n*100)/100);
function partFor(s:EncounterState,target:Side,zone:string,identity:string){
  const parts=s[target].definition.anatomy.zones[zone]?.parts??[];
  if(!parts.length)return '';
  let h=2166136261;
  for(const ch of `${s.id}|${s.locationSeed}|${target}|${zone}|${identity}`)
    h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return parts[(h>>>0)%parts.length];
}

function credit(a:ActorState,skill:string){a.stats.credits[skill]=(a.stats.credits[skill]??0)+1;}
function addFatigueLog(s:EncounterState,side:Side,gained:number){
  if(gained<=0)return;
  const a=s[side];
  log(s,`${nm(s,side)} ${verb(side,'gain','gains')} ${gained} Fatigue. Total Fatigue: ${a.fatigue}/100.`,{kind:'fatigue',actor:side,amount:gained,fatigue:a.fatigue});
}
function spend(s:EncounterState,side:Side,amount:number,kind:'attack'|'other'){
  addFatigueLog(s,side,spendStamina(s[side],amount,kind));
}
function grantMomentum(s:EncounterState,side:Side,amount:number,reason:string){
  const a=s[side];
  const before=a.momentum;
  a.momentum=Math.min(MOMENTUM.cap,a.momentum+amount);
  if(a.momentum>before)
    log(s,`${nm(s,side)} ${verb(side,'gain','gains')} ${a.momentum-before} Momentum (${reason}).`,{kind:'momentum',actor:side,amount:a.momentum-before});
}
function wearWeapon(w:WeaponState,rate:number){
  if(!w.durability)return;
  w.durability.current=wearDurability(w.durability.current,w.durability.max,rate*(w.durability.max/100));
}

/* ---------- intent ---------- */
function describeIntent(s:EncounterState,side:Side,action:Action):{signal:string;tell:string}{
  const actor=s[side],name=actor.definition.name,weapon=weaponOf(actor).profile;
  // Several cues deliberately overlap: a tightened grip need not mean an attack.
  const watchful=[`${name} watches your feet before shifting their own.`,
    `${name} changes footing to keep you within reach.`,
    `${name} holds the weapon low, judging the gap.`];
  const fighting=weapon.ranged?[`${name} steadies the weapon and watches your hands.`,
    `${name} adjusts their grip, eyes fixed on the space between you.`]:
    weapon.family==='axe_hammer'?[`${name} sets both hands on the haft and shifts their weight.`,
    `${name} plants a boot, shoulders tense beneath the weapon.`]:
    weapon.family==='dagger'?[`${name} turns the blade in their hand, watching your feet.`,
    `${name} edges forward a fraction, keeping the blade low.`]:
    [`${name} adjusts their grip on the club and leans forward.`,
    `${name} lowers the club a little. Their shoulders stay tight.`];
  let lines=watchful;
  switch(action.type){
    case 'attack':lines=[...watchful,...fighting];break;
    case 'guard':lines=[...watchful,`${name} squares their shoulders, holding the weapon across their body.`];break;
    case 'ability':lines=[...fighting,`${name} braces their stance. Their grip tightens.`];break;
    case 'reposition':lines=action.to==='cover'?
      [`${name} glances towards the shelter nearby.`,`${name} shifts closer to the obstruction.`]:
      action.to==='leave_cover'?
      [`${name} leans out beyond the obstruction, watching the open ground.`,`${name} shifts their footing towards the exposed ground.`]:
      action.to==='farther'?[...watchful,`${name} edges back, keeping the weapon between you.`]:
      [...watchful,`${name} tests the distance, unwilling to let you slip away.`];break;
    case 'recover':lines=[`${name} draws a slow breath. Their shoulders rise and fall.`,
      `${name} breathes hard and struggles to steady their stance.`,watchful[2]];break;
    case 'focus':lines=[...watchful,`${name} fixes their gaze on your movements and stills their breathing.`];break;
    case 'use':lines=[`${name} presses a hand against the wound.`,`${name} glances down at the blood on their clothes.`];break;
    case 'switch':case 'reload':case 'clear_malfunction':lines=[
      `${name} looks down at their weapon, fingers working at it.`,
      `${name} shifts their grip and reaches towards their equipment.`];break;
    case 'withdraw':case 'yield':lines=[`${name} draws a slow breath and glances towards the open passage. Their grip loosens.`,
      `${name} steps away a fraction. Their weapon hangs lower.`];break;
  }
  const recent=s.recentObservations??[];
  const fresh=lines.filter(line=>!recent.includes(line));
  const pool=fresh.length?fresh:lines;
  const tell=pool[Math.floor(decisionDraw(s,side,'observation')*pool.length)];
  s.recentObservations=[...recent,tell].slice(-4);
  return {signal:'watchful',tell};
}
/** The NPC chooses from the actual state only. The player's unsubmitted action does not exist yet. */
function commitIntent(s:EncounterState):CommittedIntent|null{
  if(s.status!=='active')return null;
  const action=decideNpcAction(s,'enemy');
  const {signal,tell}=describeIntent(s,'enemy',action);
  return {action,signal,tell,actionSpeed:actionSpeedFor(s,'enemy',action)};
}

/* ---------- finishing ---------- */
function finish(s:EncounterState,outcome:'victory'|'defeat'|'escaped',reason:string,text:string){
  s.status='finished';s.outcome=outcome;s.endReason=reason;s.intent=null;
  log(s,text,{kind:'outcome',outcome,reason});
}
function checkDefeat(s:EncounterState){
  if(s.status!=='active')return true;
  if(s.player.hp<=0){finish(s,'defeat','incapacitated','You fall, unable to carry on. The encounter is lost.');return true;}
  if(s.enemy.hp<=0){finish(s,'victory','incapacitated',`${s.enemy.definition.name} can no longer continue the fight.`);return true;}
  return false;
}

/* ---------- action execution ---------- */
function addInjury(s:EncounterState,target:Side,zone:string,severity:Injury['severity'],source:DamageType){
  const rank={minor:1,moderate:2,severe:3} as const;
  const a=s[target];
  const existing=a.injuries.find(i=>i.zone===zone);
  if(existing&&rank[existing.severity]>=rank[severity])return false;
  a.injuries=a.injuries.filter(i=>i.zone!==zone);
  a.injuries.push({zone,severity,source,round:s.round});
  return true;
}

function payAttackCosts(s:EncounterState,who:Side,abilityId:AbilityId|null){
  const a=s[who],weapon=weaponOf(a);
  if(abilityId){
    const cost=ABILITIES[abilityId].momentumCost;
    a.momentum-=cost;
    log(s,`${nm(s,who)} ${verb(who,'commit','commits')} ${cost} Momentum to ${ABILITIES[abilityId].label}.`,
      {kind:'technique',actor:who,amount:-cost,ability:abilityId});
  }
  spend(s,who,attackStaminaFor(a,weapon).value,'attack');
}

function performAttack(s:EncounterState,who:Side,action:Extract<Action,{type:'attack'|'ability'}>,
  ctx:RoundContext){
  const target=other(who),a=s[who],foe=s[target];
  const abilityId=action.type==='ability'?action.ability:null;
  const check=legality(s,who,action);
  if(!check.ok){
    if(check.code==='out_of_reach'){
      // Addendum A1: the committed attack still executes and misses automatically. Stamina,
      // Momentum, ammunition and durability are consumed; no hit or injury roll. A ranged weapon
      // still takes the normal malfunction check: on a malfunction no shot is fired.
      const weapon=weaponOf(a);
      payAttackCosts(s,who,abilityId);
      a.stats.attacks++;
      let malfunctioned=false;
      if(weapon.profile.ranged){
        const pp=previewAttack(s,who,action.zone,abilityId).malfunctionPp;
        if(nextRandom(s)*100<pp){
          malfunctioned=true;
          weapon.malfunction=true;
          log(s,`${poss(s,who)} ${weapon.name} malfunctions. No shot is fired.`,{kind:'weapon',actor:who,condition:'malfunction',chancePp:pp,automatic:true,weaponName:weapon.name});
        }else{
          weapon.loaded=Math.max(0,weapon.loaded-1);
          wearWeapon(weapon,weapon.profile.wear==='bow'?BALANCING_CANDIDATES.weaponWear.bowRelease
            :BALANCING_CANDIDATES.weaponWear.firearmDischarge);
        }
      }else wearWeapon(weapon,BALANCING_CANDIDATES.weaponWear.meleeMiss);
      if(!malfunctioned)log(s,`${poss(s,who)} ${weapon.name} attack misses: the target is no longer within reach.`,
        {kind:'miss',actor:who,reason:'out_of_reach',ability:abilityId,automatic:true,weaponName:weapon.name,discharged:weapon.profile.wear==='firearm'});
      if(ctx.legalAtStart[who]&&ctx.moved[target]&&!ctx.moveRewarded[target]){
        ctx.moveRewarded[target]=true;
        foe.stats.evasions++;foe.stats.meaningful++;
        credit(foe,'Defense');
        grantMomentum(s,target,MOMENTUM.move,'moved clear of a committed attack');
      }
    }else log(s,`${nm(s,who)} ${verb(who,'cannot','cannot')} carry out the action: ${check.reason}`,{kind:'warning',actor:who,reason:check.code});
    return;
  }
  const weapon=weaponOf(a),profile=weapon.profile;
  // Previews use the state at resolution, before this action's own costs apply.
  const preview=previewAttack(s,who,action.zone,abilityId);
  payAttackCosts(s,who,abilityId);
  a.stats.attacks++;
  if(profile.ranged){
    if(nextRandom(s)*100<preview.malfunctionPp){
      weapon.malfunction=true;
      log(s,`${poss(s,who)} ${weapon.name} malfunctions. No shot is fired.`,{kind:'weapon',actor:who,condition:'malfunction',chancePp:preview.malfunctionPp,weaponName:weapon.name});
      return;
    }
    weapon.loaded--;
    wearWeapon(weapon,profile.wear==='bow'?BALANCING_CANDIDATES.weaponWear.bowRelease
      :BALANCING_CANDIDATES.weaponWear.firearmDischarge);
  }
  const chance=preview.accuracy!.chance!;
  const zoneLabel=preview.zoneData!.label;
  if(nextRandom(s)*100>=chance){
    if(profile.wear==='melee')wearWeapon(weapon,BALANCING_CANDIDATES.weaponWear.meleeMiss);
    log(s,`${poss(s,who)} ${weapon.name} attack at the ${zoneLabel.toLowerCase()} misses.`,{kind:'miss',actor:who,zone:action.zone,reason:'attack_roll',ability:abilityId,chance,weaponName:weapon.name,discharged:profile.wear==='firearm'});
    return;
  }
  const d=preview.damage;
  const base=d.baseMin+Math.floor(nextRandom(s)*(d.baseMax-d.baseMin+1));
  const raw=base*d.multiplier;
  const mitigation=previewMitigation(s,target,action.zone,raw,profile.damageType,
    preview.penetration,profile.attackProfile,preview.bypassesGuard,foe.guard);
  const armour=mitigation.armour;
  if(armour&&armour.durability&&mitigation.absorption.absorbed>0){
    armour.durability.current=wearDurability(armour.durability.current,armour.durability.max,
      mitigation.absorption.durabilityLossPoints);
  }
  if(profile.wear==='melee')wearWeapon(weapon,BALANCING_CANDIDATES.weaponWear.meleeContact);
  const damage=mitigation.final;
  const guardMitigated=mitigation.guard?mitigation.absorption.damage-mitigation.afterGuard:0;
  foe.hp=Math.max(0,foe.hp-damage);
  a.stats.hits++;a.stats.damageDealt+=damage;foe.stats.damageTaken+=damage;
  if(damage>0){a.stats.meaningful++;credit(a,profile.specialization??'Melee');}
  const part=partFor(s,target,action.zone,`${who}|${s.events.length}`);
  const location=part?hitLocationPhrase(part):'';
  const parts:string[]=[
    `${nm(s,who)} ${verb(who,'hit','hits')} ${nm(s,target)==='You'?'you':nm(s,target)}${location} with ${weapon.name}.`];
  if(mitigation.absorption.absorbed>0)
    parts.push(`${armour!.name} absorbs ${fmt(mitigation.absorption.absorbed)}.`);
  if(mitigation.guard&&guardMitigated>0)
    parts.push(`${target==='player'?'Your guard':'Their guard'} reduces the blow by ${fmt(guardMitigated)}.`);
  parts.push(`${nm(s,target)} ${verb(target,'lose','loses')} ${damage} Health.`);
  log(s,parts.join(' '),{kind:'damage',
    actor:who,target,zone:action.zone,...(part?{hitPart:part}:{}),
    raw:Math.round(raw*100)/100,armourAbsorbed:mitigation.absorption.absorbed,
    guardReduced:guardMitigated,damage,ability:abilityId,guarded:foe.guard,chance,baseRoll:base,weaponName:weapon.name,
    discharged:profile.wear==='firearm'});
  // Momentum: meaningful standard strike (a real defended hit counts); never for techniques.
  if(!abilityId&&(damage>0||guardMitigated>0))grantMomentum(s,who,MOMENTUM.strike,'standard strike');
  if(mitigation.guard&&guardMitigated>0){
    foe.stats.mitigatedGuards++;foe.stats.meaningful++;credit(foe,'Defense');
    grantMomentum(s,target,MOMENTUM.guard,'guard mitigated a hit');
  }
  // Injury: eligibility uses actual damage as a share of MAXIMUM Health.
  const band=injuryBandFor(damage,foe.definition.maxHealth);
  if(band&&nextRandom(s)<band.injuryChance){
    const added=addInjury(s,target,action.zone,band.severity,profile.damageType);
    if(added)log(s,`${nm(s,target)} ${verb(target,'suffer','suffers')} a ${band.severity} injury to the ${zoneLabel.toLowerCase()}.`,
      {kind:'wound',actor:target,zone:action.zone,severity:band.severity,zoneLabel:zoneLabel.toLowerCase()});
    if(bleedingPossible(profile.damageType)&&nextRandom(s)<band.bleedChance){
      foe.bleeds.push({zone:action.zone,perRound:band.bleedPerRound,round:s.round});
      log(s,`${nm(s,target)} ${verb(target,'begin','begins')} to bleed.`,{kind:'wound',actor:target,condition:'bleed_started',perRound:band.bleedPerRound});
    }
  }
}

function performRecover(s:EncounterState,who:Side,mode:'breath'|'nerves'){
  const x=s[who];
  const formerFatigue=clamp(x.fatigue,0,TEST_CONFIG.fatigueCap);
  const high=formerFatigue>=TEST_CONFIG.highFatigueRecoverThreshold;
  x.fatigue=Math.max(0,formerFatigue-(high?TEST_CONFIG.exhaustedFatigueRecovery:TEST_CONFIG.fatigueRecovery));
  const removed=formerFatigue-x.fatigue;
  if(mode==='breath'){
    const gain=Math.min(high?TEST_CONFIG.exhaustedRecoverGain:TEST_CONFIG.recoverGain,
      Math.max(0,Math.min(RESOURCE_CAP,x.definition.maxStamina)-x.stamina));
    x.stamina+=gain;
    log(s,`${nm(s,who)} ${verb(who,'recover','recovers')} breath. +${gain} Stamina. −${removed} Fatigue.`,{kind:'recovery',actor:who,mode,staminaRestored:gain,fatigueRemoved:removed});
  }else{
    const gain=Math.min(TEST_CONFIG.mentalRecoverGain,
      Math.max(0,Math.min(RESOURCE_CAP,x.definition.maxComposure)-x.composure));
    x.composure+=gain;
    log(s,`${nm(s,who)} ${verb(who,'steady','steadies')} ${who==='player'?'yourself':'themself'}. +${gain} Composure. −${removed} Fatigue.`,
      {kind:'recovery',actor:who,mode,composureRestored:gain,fatigueRemoved:removed});
  }
}

type RoundContext={legalAtStart:Record<Side,boolean>;moved:Record<Side,boolean>;moveRewarded:Record<Side,boolean>};

function execute(s:EncounterState,who:Side,action:Action,ctx:RoundContext){
  if(s.status!=='active'||s[who].hp<=0)return;
  const a=s[who];
  a.stats.actions++;
  switch(action.type){
    case 'attack':case 'ability':return performAttack(s,who,action,ctx);
    case 'guard':{
      spend(s,who,TEST_CONFIG.guardCost,'other');
      a.stats.guards++;
      log(s,who==='player'?'You raise a guard.':`${a.definition.name} raises a guard.`,{kind:'guard',actor:who});
      return;
    }
    case 'reposition':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot move: ${check.reason}`,{kind:'warning',actor:who});return;}
      spend(s,who,movementCostFor(a).value,'other');
      if(action.to==='cover'){
        a.cover=true;
        log(s,`${nm(s,who)} ${verb(who,'move','moves')} into cover.`,{kind:'move',actor:who,to:'cover'});
        return;
      }
      if(action.to==='leave_cover'){
        a.cover=false;
        log(s,`${nm(s,who)} ${verb(who,'leave','leaves')} cover.`,{kind:'move',actor:who,to:'leave_cover'});
        return;
      }
      const order:Distance[]=['contact','close','near','far'];
      const index=order.indexOf(s.distance);
      s.distance=order[index+(action.to==='closer'?-1:1)];
      a.cover=false;ctx.moved[who]=true;
      log(s,`${nm(s,who)} ${verb(who,'move','moves')} ${action.to==='closer'?'closer':'away'}. Distance is now ${s.distance}.`,
        {kind:'move',actor:who,to:action.to,distance:s.distance});
      return;
    }
    case 'recover':return performRecover(s,who,action.mode);
    case 'focus':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot enter Focused Stance.`,{kind:'warning',actor:who});return;}
      a.composure-=TEST_CONFIG.focusedStanceComposureCost;
      a.focusedUntilRound=s.round+TEST_CONFIG.focusedStanceDuration;
      log(s,`${nm(s,who)} ${verb(who,'enter','enters')} Focused Stance. +${Math.round(100*TEST_CONFIG.focusedStanceAccuracyBonus)} percentage points accuracy for ${TEST_CONFIG.focusedStanceDuration} turns. −${TEST_CONFIG.focusedStanceComposureCost} Composure.`,
        {kind:'focus',actor:who});
      return;
    }
    case 'use':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot bind a wound: ${check.reason}`,{kind:'warning',actor:who});return;}
      spend(s,who,USE_ACTION_STAMINA,'other');
      // One bandage treats one bleeding wound, the most severe first. No Health, no injury change.
      const worst=a.bleeds.reduce((best,b,i)=>b.perRound>a.bleeds[best].perRound?i:best,0);
      a.bandages--;a.bleeds.splice(worst,1);
      log(s,`${nm(s,who)} ${verb(who,'bind','binds')} the most severe bleeding wound. Injuries remain.`,{kind:'wound',actor:who,condition:'bandaged'});
      return;
    }
    case 'switch':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot switch weapon: ${check.reason}`,{kind:'warning',actor:who});return;}
      const target=a.weapons.find(w=>w.instanceId===action.weapon)!;
      a.activeWeapon=target.instanceId;
      log(s,`${nm(s,who)} ${verb(who,'switch','switches')} to ${target.name}.`,{kind:'weapon',actor:who,condition:'switch',weapon:target.instanceId,weaponName:target.name});
      return;
    }
    case 'reload':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot reload: ${check.reason}`,{kind:'warning',actor:who});return;}
      const weapon=weaponOf(a),ranged=weapon.profile.ranged!;
      const type=action.ammoType??weapon.loadedAmmoType??ranged.ammoType;
      // Changing ammunition type returns the loaded cartridges to the reserve first.
      if(weapon.loaded>0&&weapon.loadedAmmoType&&weapon.loadedAmmoType!==type){
        const stock=a.ammunition[weapon.loadedAmmoType]??(a.ammunition[weapon.loadedAmmoType]={count:0,penetration:0});
        stock.count+=weapon.loaded;weapon.loaded=0;
      }
      const stock=a.ammunition[type];
      const moved=Math.min(ranged.capacity-weapon.loaded,stock.count);
      stock.count-=moved;weapon.loaded+=moved;weapon.loadedAmmoType=type;
      log(s,`${nm(s,who)} ${verb(who,'reload','reloads')} ${weapon.name}. ${moved} loaded (${weapon.loaded}/${ranged.capacity}).`,
        {kind:'weapon',actor:who,condition:'reload',loaded:moved,weaponName:weapon.name});
      return;
    }
    case 'clear_malfunction':{
      const check=legality(s,who,action);
      if(!check.ok){log(s,`${nm(s,who)} cannot clear a malfunction: ${check.reason}`,{kind:'warning',actor:who});return;}
      const weapon=weaponOf(a);
      weapon.malfunction=false;weapon.loaded=Math.max(0,weapon.loaded-1);
      log(s,`${nm(s,who)} ${verb(who,'clear','clears')} the malfunction and remove${who==='player'?'':'s'} the affected cartridge.`,
        {kind:'weapon',actor:who,condition:'malfunction_cleared',weaponName:weapon.name});
      return;
    }
    case 'withdraw':{
      spend(s,who,movementCostFor(a).value,'other');
      // Evaluated against the distance at execution: certain at Far, a roll at Near, never closer.
      const chance=s.distance==='far'?1:s.distance==='near'?BALANCING_CANDIDATES.withdrawNearChance:0;
      const success=chance>=1||(chance>0&&nextRandom(s)<chance);
      if(success){
        finish(s,who==='player'?'escaped':'victory','withdrew',
          who==='player'?'You break away and leave the fight.':`${a.definition.name} leaves the fight.`);
      }else log(s,`${nm(s,who)} ${verb(who,'try','tries')} to break away, but the opponent is too close and bars the way.`,
        {kind:'warning',actor:who,condition:'withdraw_failed',chance});
      return;
    }
    case 'yield':{
      finish(s,who==='player'?'defeat':'victory','surrendered',
        who==='player'?'You yield.':`${a.definition.name} yields.`);
      return;
    }
  }
}

/** Resolve one round. Call once within a server transaction; duplicate request IDs are ignored. */
export function step(input:EncounterState,chosen:Action,options:{requestId:string;expectedRevision:number}):EncounterState{
  if(!options.requestId)throw new FoundationCombatError('Idempotency requestId is required','missing_request_id');
  if(input.receipts.includes(options.requestId))return input;
  if(options.expectedRevision!==input.revision)throw new FoundationCombatError('Stale encounter revision','stale_revision');
  if(input.status!=='active')throw new FoundationCombatError('Encounter is over','encounter_over');
  const verdict=legality(input,'player',chosen);
  if(!verdict.ok)throw new FoundationCombatError(verdict.reason,verdict.code);
  const s=copy(input);s.events=[];
  if(!s.intent)throw new FoundationCombatError('No committed opposing action','no_intent');
  let npc=s.intent.action;
  // A stale committed action is replaced with a fresh evaluation of the same state.
  if(!legality(s,'enemy',npc).ok)npc=decideNpcAction(s,'enemy');
  log(s,s.intent.tell,{kind:'intent',actor:'enemy'});
  const actions:Record<Side,Action>={player:chosen,enemy:npc};
  const ctx:RoundContext={
    legalAtStart:{player:false,enemy:false},moved:{player:false,enemy:false},
    moveRewarded:{player:false,enemy:false}};
  for(const side of ['player','enemy'] as Side[]){
    const a=actions[side];
    ctx.legalAtStart[side]=(a.type==='attack'||a.type==='ability')&&legality(s,side,a).ok;
  }
  // Guard establishes protection before offensive resolution, regardless of speed.
  s.player.guard=chosen.type==='guard';s.enemy.guard=npc.type==='guard';
  const ordered=(['player','enemy'] as Side[]).filter(x=>actions[x].type==='guard');
  for(const side of ordered)execute(s,side,actions[side],ctx);
  const rest=(['player','enemy'] as Side[]).filter(x=>actions[x].type!=='guard')
    .map(side=>({side,speed:actionSpeedFor(s,side,actions[side]),tie:0}));
  if(rest.length===2&&rest[0].speed===rest[1].speed){
    // Equal timing resolves randomly with equal probability.
    if(nextRandom(s)<.5)rest.reverse();
  }else rest.sort((x,y)=>y.speed-x.speed);
  for(const {side} of rest){
    if(s.status!=='active')break;
    execute(s,side,actions[side],ctx);
    if(checkDefeat(s))break;
  }
  if(s.status==='active'){
    for(const side of ['player','enemy'] as Side[]){
      const a=s[side];
      if(!a.bleeds.length)continue;
      const tick=bleedDamageThisRound(a.bleeds.map(b=>b.perRound));
      a.hp=Math.max(0,a.hp-tick);
      log(s,`${nm(s,side)} ${verb(side,'lose','loses')} ${tick} Health to bleeding.`,{kind:'bleed',actor:side,damage:tick});
    }
    checkDefeat(s);
  }
  s.player.guard=false;s.enemy.guard=false;
  s.recentActions={player:[...(s.recentActions?.player??[]),chosen.type].slice(-4),
    enemy:[...(s.recentActions?.enemy??[]),npc.type].slice(-4)};
  s.receipts.push(options.requestId);s.revision++;s.round++;
  if(s.status==='active')s.intent=commitIntent(s);
  return s;
}

/* ---------- settlement ---------- */
export type SettlementResult={
  outcome:EncounterState['outcome'];endReason:string|null;
  state:{
    hp:number;ceiling:number;stamina:number;composure:number;fatigue:number;momentum:0;
    injuries:Injury[];bleeds:ActorState['bleeds'];bandages:number;activeWeapon:string|null;
    weapons:{instanceId:string;loaded:number;loadedAmmoType:string|null;malfunction:boolean;
      durability:{current:number;max:number}|null}[];
    armour:{instanceId:string;durability:{current:number;max:number}|null}[];
    ammunition:Record<string,number>;
  };
  experience:{
    meaningful:boolean;meaningfulActions:number;
    /** Base reward before the learning curve, the curve's multiplier as a percentage, and the result. */
    baseXp:number;learningPercent:number;recommendedArms:number;armsLevel:number;
    armsXp:number;armsXpExact:ExactXp;
    /** Successful relevant actions by skill, from the whole encounter (not the weapon held at the end).
     * Participation credit only: it neither pays XP nor advances a specialisation rank. */
    specialisationCredits:Record<string,number>;practice:boolean;
    reason:"victory"|"defeat"|"withdrawal"|"insufficient"|"practice";
  };
  /** Defeat recovery: where the player may wake up. Empty when the encounter offers none. */
  recovery:{pending:boolean;options:readonly ("home"|"clinic")[]};
};
/** Persistent consequences. Momentum, distance and initiative reset; nothing is refilled or repaired.
 * `armsLevel` is the character's raw Arms level; the existing learning-difficulty curve (permanent
 * 25 % floor) compares it with the encounter's recommended Arms level. */
export function settlementOf(s:EncounterState,side:Side='player',armsLevel?:number):SettlementResult{
  if(s.status!=='finished')throw new FoundationCombatError('Encounter is not finished','not_finished');
  const a=s[side];
  const meaningful=a.stats.meaningful>=MIN_MEANINGFUL_ACTIONS;
  const xpTable=BALANCING_CANDIDATES.combatXp;
  const kind=s.outcome==="victory"?"victory":s.outcome==="escaped"?"withdrawal":"defeat";
  const reason=s.practice?"practice":meaningful?kind:"insufficient";
  const eligible=reason!=="practice"&&reason!=="insufficient";
  const recommended=s.recommendedArms??BALANCING_CANDIDATES.defaultRecommendedArms;
  const level=armsLevel??recommended;
  const learning=employmentLearningPercent(level,recommended);
  const learningPercent=Number(learning.numerator)/Number(learning.denominator);
  const xp=eligible
    ?exactXp(BigInt(xpTable[kind])*BigInt(learning.numerator),BigInt(learning.denominator)):exactXp(0n);
  const defeated=side==="player"&&s.outcome==="defeat";
  return {
    outcome:s.outcome,endReason:s.endReason,
    state:{
      hp:a.hp,ceiling:a.ceiling,stamina:a.stamina,composure:a.composure,fatigue:a.fatigue,momentum:0,
      injuries:copy(a.injuries),bleeds:copy(a.bleeds),bandages:a.bandages,activeWeapon:a.activeWeapon,
      weapons:a.weapons.map(w=>({instanceId:w.instanceId,loaded:w.loaded,loadedAmmoType:w.loadedAmmoType,
        malfunction:w.malfunction,durability:w.durability?{...w.durability}:null})),
      armour:a.armour.map(x=>({instanceId:x.instanceId,durability:x.durability?{...x.durability}:null})),
      ammunition:Object.fromEntries(Object.entries(a.ammunition).map(([k,v])=>[k,v.count])),
    },
    experience:{meaningful,meaningfulActions:a.stats.meaningful,
      baseXp:eligible?xpTable[kind]:0,learningPercent:Math.round(learningPercent*100*100)/100,
      recommendedArms:recommended,armsLevel:level,
      armsXpExact:xp,armsXp:Math.round(Number(xp.numerator)/Number(xp.denominator)*100)/100,
      specialisationCredits:eligible?{...a.stats.credits}:{},practice:s.practice,reason},
    recovery:{pending:defeated&&s.recovery.length>0,options:[...s.recovery]},
  };
}
export {legality,focusTurns,weaponFraction,skillRank,armourCovering,fatigueClass};
export type {AbilityId};
