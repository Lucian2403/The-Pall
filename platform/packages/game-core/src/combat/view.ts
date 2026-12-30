/**
 * Universal Combat Foundation — player-facing projection.
 * Everything displayed (tooltips, inspector, ability section, equipment panel)
 * is computed from the same rules and definitions the engine resolves with.
 * No private NPC state beyond the committed, honest intent is exposed.
 */
import {TEST_CONFIG} from '../../vendor/combat-v0.5.1/combat.mjs';
import {
  ABILITIES,BALANCING_CANDIDATES,COVER_ACCURACY_PP,DISTANCES,DISTANCE_LABELS,MOMENTUM,REACH_PENALTY_PP,
  USE_ACTION_STAMINA,reachProfileFor,
} from './definitions.js';
import type {AbilityId,Distance} from './definitions.js';
import {
  conditionFraction,guardReduction,masteryAccuracyPp,masterySpeedBonus,
  masteryStaminaReduction,meleeConditionPenalty,firearmConditionMalfunctionPp,
  movementStaminaDiscount,strengthDamageBonus,weaponStaminaDiscount,
} from './formulas.js';
import {
  abilityStatus,actionSpeedFor,armourCovering,attackStaminaFor,defenseRank,focusTurns,
  injuryEffects,legality,movementCostFor,previewAttack,previewMitigation,skillRank,weaponFraction,
  weaponOf,
} from './rules.js';
import {other} from './types.js';
import {NPC_TEMPLATES} from './templates.js';
import type {Action,ActorState,CombatEvent,EncounterState,Side,StoredCombatEvent,WeaponState} from './types.js';
import type {InjurySeverity} from './definitions.js';

/** Stored JSON may reorder object keys, so zones display by aim penalty (Torso, Arms, Head). */
const orderedZones=(a:ActorState)=>Object.keys(a.definition.anatomy.zones)
  .sort((x,y)=>a.definition.anatomy.zones[x].aimPenaltyPp-a.definition.anatomy.zones[y].aimPenaltyPp);
const round2=(n:number)=>Math.round(n*100)/100;
const fmt=(n:number)=>String(round2(n));
const ZONE_LABEL=(a:ActorState,zone:string)=>a.definition.anatomy.zones[zone]?.label??zone;

export type Tooltip={title:string;effect:string;expense:string[];requirements:string[];
  availability:{available:boolean;reason:string|null}};
export type InspectorLine={label:string;value:string};
export type Inspector={lines:InspectorLine[];hitChance:number|null;hitBreakdown:{label:string;pp:number}[];
  damage:{min:number;max:number}|null;stamina:number|null;speed:number|null;notes:string[]};
export type ActionGroup='attack'|'defence'|'move'|'recover'|'focus'|'use'|'weapon'|'withdraw';
export type ActionEntry={id:string;group:ActionGroup;label:string;action:Action;enabled:boolean;
  reason:string|null;code:string|null;tooltip:Tooltip;inspector:Inspector};
export type AbilityZoneEntry={zone:string;label:string;enabled:boolean;inspector:Inspector;action:Action};
export type AbilityEntry={id:AbilityId;label:string;effect:string;momentumCost:number;enabled:boolean;
  reason:string|null;code:string|null;tooltip:Tooltip;zones:AbilityZoneEntry[]};
export type CombatActorView={
  name:string;portrait?:Readonly<{up:string;down:string}>;hp:number;hpMax:number;ceiling:number;stamina:number;staminaMax:number;
  composure:number;composureMax:number;fatigue:number;momentum:number;focusedTurnsRemaining:number;
  injuries:{zone:string;label:string;severity:InjurySeverity}[];bleeding:number;bandages:number;cover:boolean;
  weapon:{name:string;loaded:number|null;capacity:number|null;reserve:number|null;malfunction:boolean;condition:number};
};
/** Public encounter projection for the acting player. */
export type CombatView={
  schema:EncounterState['schema'];id:string;round:number;revision:number;
  status:EncounterState['status'];outcome:EncounterState['outcome'];endReason:string|null;
  distance:{key:Distance;label:string;index:number;levels:string[]};
  terrain:{cover:boolean};
  enemyIntent:{tell:string;signal:string}|null;
  player:CombatActorView;enemy:CombatActorView;
  actions:ActionEntry[];abilities:AbilityEntry[];
  momentum:{value:number;cap:number};
  /** The whole saved history (with round stories) and the events of the last resolved round. */
  events:StoredCombatEvent[];turnEvents:CombatEvent[];
  prototypeValues:{note:string;candidates:string[]};
};
type DamageValues={blunt:number;sharp:number;ballistic:number};
export type WeaponStatsView={
  name:string;family:string;damageType:string;attackProfile:string;specialization:string|null;rank:number;
  accuracyPp:number;accuracyBreakdown:{label:string;pp:number}[];
  damage:{min:number;max:number;baseMin:number;baseMax:number;strengthBonus:number;conditionPenalty:number};
  stamina:{value:number;base:number;masteryReduction:number;attributeDiscount:number;handling:string};
  speed:{value:number;base:number;mastery:number};
  reach:{distance:Distance;label:string;grade:string;penaltyPp:number|null}[];
  condition:{percent:number;usable:boolean};
  ranged:null|{loaded:number;capacity:number;ammoType:string;malfunction:boolean;malfunctionPp:number};
};
export type ProtectionView={
  zones:{zone:string;item:string|null;condition?:number;protection:DamageValues|null;full?:DamageValues}[];
  guard:{base:number;melee:number;arrow:number;ballistic:number};
  movement:{stamina:number;base:number;clothingMultiplier:number;bootDiscount:number;dexterityDiscount:number};
  injuryImpairments:{accuracyPp:number;staminaMultiplier:number;speedPenalty:number};
};
export type LoadoutView={weapons:(WeaponStatsView&{instanceId:string;active:boolean})[];protection:ProtectionView};

function availability(s:EncounterState,who:Side,action:Action){
  const check=legality(s,who,action);
  return {available:check.ok,reason:check.ok?null:check.reason,code:check.ok?null:check.code};
}
const emptyInspector=():Inspector=>({lines:[],hitChance:null,hitBreakdown:[],damage:null,stamina:null,speed:null,notes:[]});

function attackInspector(s:EncounterState,who:Side,zone:string,ability:AbilityId|null):Inspector{
  const p=previewAttack(s,who,zone,ability);
  const lines:InspectorLine[]=[];
  const out=emptyInspector();
  lines.push({label:'Weapon',value:`${p.weapon.name} (${p.weapon.profile.damageType}, ${p.weapon.profile.attackProfile})`});
  lines.push({label:'Distance',value:`${DISTANCE_LABELS[s.distance]} — ${p.grade==='none'?'out of reach':p.grade}`});
  if(p.accuracy&&p.accuracy.legal){
    out.hitChance=p.accuracy.chance;out.hitBreakdown=p.accuracy.breakdown;
    lines.push({label:'Hit chance',value:`${p.accuracy.chance}%${p.accuracy.raw!==p.accuracy.chance?` (raw ${p.accuracy.raw}%, limited to 5–95%)`:''}`});
  }else lines.push({label:'Hit chance',value:'Not available — the target is out of reach, so no roll is made.'});
  const d=p.damage;
  out.damage={min:round2(d.min),max:round2(d.max)};
  lines.push({label:'Weapon damage',value:`${d.baseMin}–${d.baseMax}`});
  if(d.strengthBonus>0)lines.push({label:'Strength bonus',value:`+${round2(d.strengthBonus*100)}%`});
  if(d.abilityMultiplier!==1)lines.push({label:'Ability damage',value:`×${d.abilityMultiplier}`});
  if(d.conditionPenalty>0)lines.push({label:'Weapon condition',value:`−${round2(d.conditionPenalty*100)}% damage`});
  lines.push({label:'Damage before protection',value:`${fmt(d.min)}–${fmt(d.max)}`});
  const target=other(who);
  const typical=(d.min+d.max)/2;
  const armour=previewMitigation(s,target,zone,typical,p.weapon.profile.damageType,p.penetration,
    p.weapon.profile.attackProfile,p.bypassesGuard,false);
  if(armour.armour)lines.push({label:'Target armour',
    value:`${armour.armour.name}: absorbs ${fmt(armour.absorption.absorbed)} of ${fmt(typical)} (${armour.armour.profile.protection[p.weapon.profile.damageType]} ${p.weapon.profile.damageType} at full condition)`});
  else lines.push({label:'Target armour',value:'None covering this zone'});
  if(p.penetration>0)lines.push({label:'Penetration',value:String(p.penetration)});
  const guarded=previewMitigation(s,target,zone,typical,p.weapon.profile.damageType,p.penetration,
    p.weapon.profile.attackProfile,p.bypassesGuard,true);
  lines.push({label:'If the target guards',value:p.bypassesGuard?'Guard is bypassed':
    `${fmt(armour.afterGuard)} → ${fmt(guarded.afterGuard)} (${round2(guarded.guard!.value*100)}% Guard)`});
  out.stamina=round2(p.stamina.value);
  const parts=[`base ${p.stamina.base}`];
  if(p.stamina.masteryReduction)parts.push(`mastery −${round2(p.stamina.masteryReduction*100)}%`);
  if(p.stamina.attributeDiscount)parts.push(`${p.weapon.profile.handling} −${round2(p.stamina.attributeDiscount*100)}%`);
  if(p.stamina.injuryMultiplier!==1)parts.push(`injury +${round2((p.stamina.injuryMultiplier-1)*100)}%`);
  lines.push({label:'Stamina cost',value:`${fmt(p.stamina.value)} (${parts.join(', ')})`});
  out.speed=p.speed;
  lines.push({label:'Action speed',value:`${p.speed} (weapon ${p.speedParts.base}${p.speedParts.mastery?`, mastery +${p.speedParts.mastery}`:''}${p.speedParts.ability?`, ability +${p.speedParts.ability}`:''}${p.speedParts.injury?`, injury −${p.speedParts.injury}`:''})`});
  if(p.weapon.profile.ranged){
    lines.push({label:'Loaded',value:`${p.weapon.loaded}/${p.weapon.profile.ranged.capacity}`});
    lines.push({label:'Malfunction chance',value:`${round2(p.malfunctionPp)} percentage points`});
  }
  if(p.ability)lines.push({label:'Momentum cost',value:String(p.ability.momentumCost)});
  out.lines=lines;
  out.notes=['Numbers use the current state. A preceding action this round can change range, accuracy and protection before this action resolves.'];
  return out;
}

function tooltipFor(s:EncounterState,who:Side,action:Action):Tooltip{
  const actor=s[who],weapon=weaponOf(actor),av=availability(s,who,action);
  const base={availability:av};
  switch(action.type){
    case 'attack':{
      const p=previewAttack(s,who,action.zone,null);
      return {title:`Attack — ${ZONE_LABEL(s[other(who)],action.zone)}`,
        effect:`Strike with ${weapon.name}. ${p.accuracy?.legal?`${p.accuracy.chance}% to hit, ${fmt(p.damage.min)}–${fmt(p.damage.max)} damage before protection.`:'The target is out of reach.'}`,
        expense:[`${fmt(p.stamina.value)} Stamina`],
        requirements:['Weapon in reach at the current distance',weapon.profile.ranged?'Loaded and without a malfunction':'Weapon not broken'],...base};
    }
    case 'ability':{
      const def=ABILITIES[action.ability],p=previewAttack(s,who,action.zone,action.ability);
      return {title:def.label,effect:`${def.effect}${p.accuracy?.legal?` ${p.accuracy.chance}% to hit.`:''}`,
        expense:[`${def.momentumCost} Momentum`,`${fmt(p.stamina.value)} Stamina`],
        requirements:[`Learned (${def.skill==='Melee'?'Melee':'Pistols or Rifles'} rank ${def.unlockRank})`,
          'Compatible equipped weapon','Weapon in reach'],...base};
    }
    case 'guard':{
      const g=guardReduction(defenseRank(actor),'melee');
      return {title:'Guard',effect:`Protection is established before attacks resolve. Reduces a landed melee hit by ${round2(g.base*100)}% (arrows ${round2(g.base*50)}%, ballistic ${round2(g.base*25)}%), after armour.`,
        expense:[`${TEST_CONFIG.guardCost} Stamina`],requirements:['None'],...base};
    }
    case 'reposition':
      return {title:action.to==='closer'?'Reposition — closer':action.to==='farther'?'Reposition — farther':action.to==='cover'?'Reposition — enter cover':'Reposition — leave cover',
        effect:action.to==='cover'?`Move into cover (one Reposition action). Incoming ranged attacks lose ${COVER_ACCURACY_PP.incomingRanged} percentage points accuracy; your own ranged attacks lose ${COVER_ACCURACY_PP.outgoingRanged}. Melee is unaffected. Attacking does not remove cover.`
          :action.to==='leave_cover'?'Step out of cover (one Reposition action).'
          :`Change distance by one step (now ${DISTANCE_LABELS[s.distance]}). Resolves at speed ${actionSpeedFor(s,who,action)}.`,
        expense:[`${fmt(movementCostFor(actor).value)} Stamina`],
        requirements:[action.to==='cover'?'Cover present':action.to==='leave_cover'?'In cover':'A step is available in that direction'],...base};
    case 'recover':
      return {title:action.mode==='breath'?'Recover — breath':'Recover — nerves',
        effect:action.mode==='breath'?'Restore Stamina and remove Fatigue.':'Restore Composure and remove Fatigue.',
        expense:['No Stamina'],requirements:['None'],...base};
    case 'focus':
      return {title:'Focused Stance',effect:`+${Math.round(100*TEST_CONFIG.focusedStanceAccuracyBonus)} percentage points attack accuracy for ${TEST_CONFIG.focusedStanceDuration} turns.`,
        expense:[`${TEST_CONFIG.focusedStanceComposureCost} Composure`],requirements:['Not already active'],...base};
    case 'use':
      return {title:'Bind a wound',effect:'Treats one bleeding wound, the most severe first. Restores no Health and removes no injury penalty.',expense:[`${USE_ACTION_STAMINA} Stamina`,'1 bandage'],
        requirements:['A bandage','Active bleeding'],...base};
    case 'switch':{
      const target=actor.weapons.find(w=>w.instanceId===action.weapon);
      return {title:`Switch to ${target?.name??'weapon'}`,
        effect:'Equip another weapon. Loaded ammunition, condition and malfunction stay with each weapon.',
        expense:['One action','No Momentum'],requirements:['A different usable weapon'],...base};
    }
    case 'reload':
      return {title:'Reload',effect:'Load compatible ammunition from reserve up to capacity.',
        expense:['One action','No Momentum'],requirements:['Ranged weapon with free capacity','Ammunition in reserve'],...base};
    case 'clear_malfunction':
      return {title:'Clear Malfunction',effect:'Always succeeds. Clears the malfunction and removes the affected cartridge. Does not fire, reload or repair.',
        expense:['One action','No Momentum'],requirements:['A malfunctioned weapon'],...base};
    case 'withdraw':
      return {title:'Withdraw',effect:`Leave the fight. Unavailable at Contact and Close; a ${Math.round(BALANCING_CANDIDATES.withdrawNearChance*100)}% chance at Near (provisional); certain at Far if you are still at Far when it resolves.`,
        expense:[`${fmt(movementCostFor(actor).value)} Stamina`],requirements:['Near or Far distance'],...base};
    case 'yield':return {title:'Yield',effect:'End the fight by giving up.',expense:['None'],requirements:['None'],...base};
  }
}

function entry(s:EncounterState,who:Side,id:string,group:ActionGroup,label:string,action:Action):ActionEntry{
  const av=availability(s,who,action);
  const inspector=action.type==='attack'?attackInspector(s,who,action.zone,null)
    :action.type==='ability'?attackInspector(s,who,action.zone,action.ability):emptyInspector();
  return {id,group,label,action,enabled:av.available,reason:av.reason,code:av.code,tooltip:tooltipFor(s,who,action),inspector};
}

/** Learned, weapon-compatible abilities only; unavailable ones stay visible with a reason. */
export function abilitySection(s:EncounterState,who:Side):AbilityEntry[]{
  const foe=s[other(who)];
  const zones=orderedZones(foe);
  const out:AbilityEntry[]=[];
  for(const id of Object.keys(ABILITIES) as AbilityId[]){
    const status=abilityStatus(s,who,id);
    if(!status.visible)continue;
    const def=ABILITIES[id];
    const sample:Action={type:'ability',ability:id,zone:zones.includes('torso')?'torso':zones[0]};
    out.push({id,label:def.label,effect:def.effect,momentumCost:def.momentumCost,enabled:status.legal,
      reason:status.legal?null:status.reason??null,code:status.legal?null:status.code??null,
      tooltip:tooltipFor(s,who,sample),
      zones:zones.map(zone=>{
        const action:Action={type:'ability',ability:id,zone};
        return {zone,label:ZONE_LABEL(foe,zone),enabled:legality(s,who,action).ok,action,
          inspector:attackInspector(s,who,zone,id)};
      })});
  }
  return out;
}

function actorView(s:EncounterState,side:Side):CombatActorView{
  const a=s[side],w=weaponOf(a);
  return {
    name:a.definition.name,...(side==='enemy'?{portrait:NPC_TEMPLATES[a.definition.id.replace(/^npc:/,'')]?.portrait??NPC_TEMPLATES['practice-club'].portrait}:{}),hp:a.hp,hpMax:a.definition.maxHealth,ceiling:a.ceiling,
    stamina:round2(a.stamina),staminaMax:a.definition.maxStamina,
    composure:round2(a.composure),composureMax:a.definition.maxComposure,
    fatigue:a.fatigue,momentum:a.momentum,focusedTurnsRemaining:focusTurns(s,side),
    injuries:a.injuries.map(i=>({zone:i.zone,label:ZONE_LABEL(a,i.zone),severity:i.severity})),
    bleeding:a.bleeds.reduce((n,b)=>n+b.perRound,0),
    bandages:a.bandages,cover:a.cover,
    weapon:{name:w.name,loaded:w.profile.ranged?w.loaded:null,capacity:w.profile.ranged?.capacity??null,
      reserve:w.profile.ranged?a.ammunition[w.loadedAmmoType??w.profile.ranged.ammoType]?.count??0:null,
      malfunction:w.malfunction,condition:Math.round(100*weaponFraction(w))},
  };
}

/** Public encounter projection for the acting player. */
export function combatView(s:EncounterState,history:StoredCombatEvent[]=[]):CombatView{
  const who:Side='player',player=s.player,foe=s.enemy;
  const zones=orderedZones(foe);
  const active=s.status==='active';
  const attacks=zones.map(zone=>entry(s,who,`attack:${zone}`,'attack',ZONE_LABEL(foe,zone),{type:'attack',zone}));
  const weaponEntries=player.weapons.filter(w=>w.instanceId!==player.activeWeapon).map(w=>
    entry(s,who,`switch:${w.instanceId}`,'weapon',`Switch to ${w.name}`,{type:'switch',weapon:w.instanceId}));
  // Firearm handling is shown whenever a firearm is carried; it explains why it cannot be used yet.
  const carriesFirearm=player.weapons.some(w=>!!w.profile.ranged);
  const actions:ActionEntry[]=[
    ...attacks,
    entry(s,who,'guard','defence','Guard',{type:'guard'}),
    entry(s,who,'reposition:closer','move','Move closer',{type:'reposition',to:'closer'}),
    entry(s,who,'reposition:farther','move','Move away',{type:'reposition',to:'farther'}),
    ...(s.terrain.cover?[entry(s,who,'reposition:cover','move','Take cover',{type:'reposition',to:'cover'}),
      entry(s,who,'reposition:leave_cover','move','Leave cover',{type:'reposition',to:'leave_cover'})]:[]),
    entry(s,who,'recover:breath','recover','Recover breath',{type:'recover',mode:'breath'}),
    entry(s,who,'recover:nerves','recover','Steady nerves',{type:'recover',mode:'nerves'}),
    entry(s,who,'focus','focus','Focused Stance',{type:'focus'}),
    ...(player.bleeds.length||player.bandages?[entry(s,who,'use:bandage','use','Bind wound',{type:'use',item:'bandage'})]:[]),
    ...(carriesFirearm?[
      entry(s,who,'reload','weapon','Reload',{type:'reload'}),
      entry(s,who,'clear_malfunction','weapon','Clear Malfunction',{type:'clear_malfunction'})]:[]),
    ...weaponEntries,
    entry(s,who,'withdraw','withdraw','Withdraw',{type:'withdraw'}),
  ];
  return {
    schema:s.schema,id:s.id,round:s.round,revision:s.revision,status:s.status,outcome:s.outcome,endReason:s.endReason,
    distance:{key:s.distance,label:DISTANCE_LABELS[s.distance],index:DISTANCES.indexOf(s.distance),levels:DISTANCES.map(d=>DISTANCE_LABELS[d])},
    terrain:s.terrain,
    // Only the honest, coarse committed intent is visible. The NPC's scoring is private.
    enemyIntent:active&&s.intent?{tell:s.intent.tell,signal:s.intent.signal}:null,
    player:actorView(s,'player'),enemy:actorView(s,'enemy'),
    actions:active?actions:[],
    abilities:active?abilitySection(s,'player'):[],
    momentum:{value:player.momentum,cap:MOMENTUM.cap},
    events:history,turnEvents:s.events,
    prototypeValues:{note:'Provisional values are balancing candidates, not approved constants.',
      candidates:Object.keys(BALANCING_CANDIDATES)},
  };
}

/** Effective stats of one weapon for the character/equipment panels, with breakdowns. */
export function weaponStats(actor:ActorState,weapon:WeaponState):WeaponStatsView{
  const p=weapon.profile,rank=skillRank(actor,weapon);
  const attr=actor.definition.attributes;
  const strength=p.strengthDamage?strengthDamageBonus(attr.STR):0;
  const fraction=weaponFraction(weapon);
  const condition=p.wear==='melee'?meleeConditionPenalty(fraction):0;
  const multiplier=(1+strength)*(1-condition);
  const stamina=attackStaminaFor(actor,weapon);
  const reach=reachProfileFor(p);
  return {
    name:weapon.name,family:p.family,damageType:p.damageType,attackProfile:p.attackProfile,
    specialization:p.specialization,rank,
    accuracyPp:p.accuracyPp+masteryAccuracyPp(rank),
    accuracyBreakdown:[{label:'Weapon',pp:p.accuracyPp},{label:'Mastery',pp:masteryAccuracyPp(rank)}],
    damage:{min:round2(p.damageMin*multiplier),max:round2(p.damageMax*multiplier),
      baseMin:p.damageMin,baseMax:p.damageMax,strengthBonus:strength,conditionPenalty:condition},
    stamina:{value:round2(stamina.value),base:stamina.base,masteryReduction:masteryStaminaReduction(rank),
      attributeDiscount:weaponStaminaDiscount(attr[p.handling]),handling:p.handling},
    speed:{value:p.baseSpeed+masterySpeedBonus(rank),base:p.baseSpeed,mastery:masterySpeedBonus(rank)},
    reach:DISTANCES.map(d=>({distance:d,label:DISTANCE_LABELS[d],grade:reach[d],
      penaltyPp:REACH_PENALTY_PP[reach[d]]})),
    condition:{percent:Math.round(100*fraction),usable:fraction>0},
    ranged:p.ranged?{loaded:weapon.loaded,capacity:p.ranged.capacity,ammoType:weapon.loadedAmmoType??p.ranged.ammoType,
      malfunction:weapon.malfunction,
      malfunctionPp:round2(p.ranged.baseMalfunctionPp+firearmConditionMalfunctionPp(fraction))}:null,
  };
}

/** Armour, protection and movement for the character/equipment panels. */
export function protectionStats(actor:ActorState):ProtectionView{
  const cover=(zone:string)=>{
    const item=armourCovering(actor,zone);
    if(!item)return {zone,item:null,protection:null};
    const f=conditionFraction(item.durability?.current,item.durability?.max);
    const prot=item.profile.protection;
    return {zone,item:item.name,condition:Math.round(100*f),
      protection:{blunt:round2(prot.blunt*f),sharp:round2(prot.sharp*f),ballistic:round2(prot.ballistic*f)},
      full:prot};
  };
  const move=movementCostFor(actor);
  const injury=injuryEffects(actor);
  return {
    zones:orderedZones(actor).map(cover),
    guard:{base:round2(guardReduction(defenseRank(actor),'melee').base*100),
      melee:round2(guardReduction(defenseRank(actor),'melee').value*100),
      arrow:round2(guardReduction(defenseRank(actor),'arrow').value*100),
      ballistic:round2(guardReduction(defenseRank(actor),'ballistic').value*100)},
    movement:{stamina:round2(move.value),base:move.base,clothingMultiplier:move.clothingMultiplier,
      bootDiscount:move.bootDiscount,dexterityDiscount:movementStaminaDiscount(actor.definition.attributes.DEX)},
    injuryImpairments:injury,
  };
}

export const loadoutView=(actor:ActorState):LoadoutView=>({
  weapons:actor.weapons.map(w=>({instanceId:w.instanceId,active:w.instanceId===actor.activeWeapon,...weaponStats(actor,w)})),
  protection:protectionStats(actor),
});
