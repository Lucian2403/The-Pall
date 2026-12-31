/** Contextual, seeded NPC choices. Only resolved history and authoritative legal actions are read. */
import {ABILITIES,DISTANCES} from './definitions.js';
import type {AbilityId} from './definitions.js';
import {clamp,reachGradeAt} from './formulas.js';
import {legality,previewAttack,previewMitigation,weaponOf,weaponUsable} from './rules.js';
import {other} from './types.js';
import type {Action,EncounterState,NpcBehaviour,Side} from './types.js';

const DEFAULT_BEHAVIOUR:NpcBehaviour={experience:'trained',riskTolerance:.5,
  surrenderTendency:.3,guardPreference:.3,objective:'duty'};

/** Independent deterministic decision draw: inspection never changes the combat RNG. */
export function decisionDraw(s:EncounterState,side:Side,salt:string){
  let h=2166136261;
  for(const ch of `${s.id}|${s.round}|${s.rng}|${side}|${salt}`)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)/2**32;
}
const isStrike=(a:Action)=>a.type==='attack'||a.type==='ability';

export function enumerateCandidates(s:EncounterState,who:Side):Action[]{
  const actions:Action[]=[];
  for(const zone of Object.keys(s[other(who)].definition.anatomy.zones)){
    actions.push({type:'attack',zone});
    for(const ability of Object.keys(ABILITIES) as AbilityId[])actions.push({type:'ability',ability,zone});
  }
  actions.push({type:'guard'},{type:'reposition',to:'closer'},{type:'reposition',to:'farther'},
    {type:'reposition',to:'cover'},{type:'reposition',to:'leave_cover'},
    {type:'recover',mode:'breath'},{type:'recover',mode:'nerves'},{type:'focus'},
    {type:'use',item:'bandage'},{type:'reload'},{type:'clear_malfunction'},{type:'yield'},{type:'withdraw'});
  for(const w of s[who].weapons)actions.push({type:'switch',weapon:w.instanceId});
  return actions.filter(a=>legality(s,who,a).ok);
}

function expectedDamage(s:EncounterState,who:Side,a:Extract<Action,{type:'attack'|'ability'}>){
  const p=previewAttack(s,who,a.zone,a.type==='ability'?a.ability:null);
  const mean=(p.damage.min+p.damage.max)/2;
  const hit=previewMitigation(s,other(who),a.zone,mean,p.weapon.profile.damageType,
    p.penetration,p.weapon.profile.attackProfile,p.bypassesGuard,false);
  return (p.accuracy?.chance??0)/100*hit.absorption.damage;
}
const grade={none:0,reduced:1,optimal:2,best:3};

export function decideNpcAction(s:EncounterState,who:Side):Action{
  const legal=enumerateCandidates(s,who),me=s[who],foe=s[other(who)],weapon=weaponOf(me);
  const style=me.definition.behaviour??DEFAULT_BEHAVIOUR;
  const chance=(salt:string,p:number)=>decisionDraw(s,who,salt)<clamp(p,0,1);
  const find=(type:Action['type'])=>legal.find(a=>a.type===type);
  const move=(to:'closer'|'farther'|'cover'|'leave_cover')=>legal.find(a=>a.type==='reposition'&&a.to===to);
  const recover=(mode:'breath'|'nerves')=>legal.find(a=>a.type==='recover'&&a.mode===mode);
  const strikes=legal.filter((a):a is Extract<Action,{type:'attack'|'ability'}>=>a.type==='attack'||a.type==='ability');
  const attacks=strikes.filter(a=>a.type==='attack'),abilities=strikes.filter(a=>a.type==='ability');
  const threat=enumerateCandidates(s,other(who)).some(isStrike);
  const history=s.recentActions?.[other(who)]??[];
  const aggressive=history.length>=2&&history.slice(-2).every(t=>t==='attack'||t==='ability');
  const resting=history.length>=2&&history.slice(-2).every(t=>t==='recover');
  const hp=me.hp/Math.max(1,me.ceiling),foeHp=foe.hp/Math.max(1,foe.ceiling);
  const stamina=me.stamina/Math.max(1,me.definition.maxStamina);
  const nerves=me.composure/Math.max(1,me.definition.maxComposure);
  const rest=recover(nerves<.4&&stamina>.3?'nerves':'breath')??recover('breath');
  if(me.fatigue>=70&&rest)return rest;

  // A battered fighter may concede, but not when a credible finishing attack remains.
  const finishing=foeHp<=.25&&strikes.length>0;
  if(!finishing&&(hp<=.3||(hp<=.4&&stamina<=.2&&me.hp<foe.hp))){
    if(chance('concede',style.surrenderTendency*(hp<=.3?.9:.3))){
      const exit=find('withdraw')??find('yield');
      if(exit)return exit;
    }
    if(hp<=.3&&style.objective==='self_preservation'&&chance('escape',1-style.riskTolerance)){
      const exit=find('withdraw')??move('farther');
      if(exit)return exit;
    }
  }
  if(find('use')&&(!threat||chance('bandage',hp<.5?.65:.2)))return find('use')!;
  if(rest&&(stamina<.25||me.fatigue>=50||nerves<.25)&&
      chance('recover',!threat?.9:stamina<.1?.8:.35))return rest;

  // Repair the ability to attack before considering ordinary defensive preferences.
  const switchTo=legal.filter((a):a is Extract<Action,{type:'switch'}>=>a.type==='switch')
    .map(a=>({a,state:{...s,[who]:{...me,activeWeapon:a.weapon}} as EncounterState}))
    .map(({a,state})=>{
      const targets=Object.keys(foe.definition.anatomy.zones)
        .map(zone=>({type:'attack' as const,zone}))
        .filter(action=>legality(state,who,action).ok);
      return {a,score:targets.length?Math.max(...targets.map(action=>expectedDamage(state,who,action))):-1};
    })
    .filter(option=>option.score>=0)
    .sort((a,b)=>b.score-a.score)[0];
  if(!strikes.length){
    if(switchTo&&(threat||!find('clear_malfunction')))return switchTo.a;
    const service=find('clear_malfunction')??find('reload');
    if(service)return service;
    if(switchTo)return switchTo.a;
  }else if(!threat&&find('reload')&&weapon.profile.ranged&&weapon.loaded<=Math.ceil(weapon.profile.ranged.capacity/3)&&chance('top-up',.65))return find('reload')!;

  const here=DISTANCES.indexOf(s.distance);
  const reach=(i:number)=>grade[reachGradeAt(weapon.profile,DISTANCES[i])];
  const positions=[move('closer'),move('farther')].filter((a):a is Extract<Action,{type:'reposition'}>=>!!a);
  const bestPosition=positions.sort((a,b)=>reach(here+(b.to==='closer'?-1:1))-reach(here+(a.to==='closer'?-1:1)))[0];
  const canRestoreReach=weaponUsable(weapon)&&(!weapon.profile.ranged||(weapon.loaded>0&&!weapon.malfunction));
  if(!strikes.length&&bestPosition&&canRestoreReach){
    if(reach(here+(bestPosition.to==='closer'?-1:1))>reach(here))return bestPosition;
    // Cross an unreachable intermediate distance towards the nearest reachable band.
    const bands=DISTANCES.map((_,i)=>i).filter(i=>reach(i)>0).sort((a,b)=>Math.abs(a-here)-Math.abs(b-here));
    if(bands.length&&bands[0]!==here){
      const approach=move(bands[0]<here?'closer':'farther');
      if(approach)return approach;
    }
  }
  if(strikes.length){
    // As in v0.5.1, techniques are an opportunity rather than a mandatory attack.
    const technique=abilities.length&&chance('technique',me.momentum>=30?.85:.7);
    const pool=technique?abilities:attacks;
    // Guard is a response to a credible threat, not an automatic response to Momentum.
    const defensive=style.guardPreference*(aggressive?1.6:resting?.12:.45)*(1.2-style.riskTolerance);
    if(!technique&&threat&&find('guard')&&chance('guard',Math.min(.85,defensive)))return find('guard')!;
    if(!technique&&bestPosition&&reach(here+(bestPosition.to==='closer'?-1:1))>reach(here)&&
      chance('position',weapon.profile.ranged?.45:.15))return bestPosition;
    if(!technique&&!threat&&weapon.profile.ranged&&move('leave_cover'))return move('leave_cover')!;
    if(!technique&&threat&&weaponOf(foe).profile.ranged&&move('cover')&&chance('cover',.2*(1-style.riskTolerance)))return move('cover')!;
    if(pool.length){
      // Sample zones in proportion to real damage potential, retaining the older preference for torso.
      const weights=pool.map(a=>Math.max(.01,expectedDamage(s,who,a))*(a.zone==='torso'?3:1));
      let roll=decisionDraw(s,who,'strike')*weights.reduce((sum,w)=>sum+w,0);
      for(let i=0;i<pool.length;i++){roll-=weights[i];if(roll<0)return pool[i];}
      return pool[pool.length-1];
    }
  }
  // An unusable weapon is not a reason to stand still behind Guard indefinitely.
  // Seek usable equipment, cover or escape; recover only when resources need it.
  if(!strikes.length&&!canRestoreReach){
    const alternative=legal.find(a=>a.type==='switch'&&me.weapons.some(w=>w.instanceId===a.weapon&&
      (!w.profile.ranged||(w.loaded>0&&!w.malfunction)||(me.ammunition[w.profile.ranged.ammoType]?.count??0)>0)));
    if(alternative)return alternative;
    if(threat&&move('cover'))return move('cover')!;
    const escape=find('withdraw')??move('farther');
    if(escape)return escape;
  }
  if(rest&&(stamina<1||nerves<1||me.fatigue>0)&&(!threat||stamina<.35))return rest;
  if(threat&&!resting&&find('guard')&&chance('defensive-fallback',style.guardPreference))return find('guard')!;
  return find('yield')??rest??legal[0]!;

}
