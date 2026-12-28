/**
 * Universal Combat Foundation — contextual NPC decision system.
 *
 * Every legal action is scored by thirty reusable rules in eight categories.
 * No rule is an unconditional priority: each contributes points from the
 * actual state of both combatants. The NPC commits before the player selects
 * and cannot see the player's pending action; it also cannot choose an action
 * the shared legality rules would refuse, and the scoring system never creates
 * weapons, ammunition or abilities.
 *
 * Point values are PROVISIONAL balancing candidates (NPC_RULE_SCALE).
 */
import {ABILITIES,DISTANCES} from './definitions.js';
import type {AbilityId,Distance} from './definitions.js';
import {guardReduction,clamp,reachGradeAt} from './formulas.js';
import {
  abilityStatus,attackLegality,defenseRank,focusTurns,legality,previewAttack,
  previewMitigation,weaponOf,weaponUsable,
} from './rules.js';
import {other} from './types.js';
import type {Action,ActorState,EncounterState,NpcBehaviour,Side} from './types.js';

export const RULE_CATEGORIES=Object.freeze([
  'survival','resource','position','weapon','offence','defence','momentum','objective'] as const);
export type RuleCategory=typeof RULE_CATEGORIES[number];
/** Approved distribution of the 30 initial rules. */
export const RULE_CATEGORY_COUNTS:Readonly<Record<RuleCategory,number>>=Object.freeze({
  survival:5,resource:4,position:5,weapon:4,offence:4,defence:3,momentum:3,objective:2});
/** Provisional scale applied to every rule's raw points. */
export const NPC_RULE_SCALE=1;
export const DEFAULT_BEHAVIOUR:NpcBehaviour=Object.freeze({
  experience:'trained',riskTolerance:.5,surrenderTendency:.3,guardPreference:.3,objective:'duty'});

export type Candidate={action:Action;key:string};
type Ctx={
  s:EncounterState;who:Side;foeSide:Side;me:ActorState;foe:ActorState;behaviour:NpcBehaviour;
  myHp:number;foeHp:number;stamina:number;composure:number;
  foeCanReachMe:boolean;iCanReachFoe:boolean;
  perceivedThreat:number;      // expected incoming damage this round as a share of my Health
  foeHasDangerousAbility:boolean;
  bestAttack:{chance:number;expected:number;kills:boolean}|null;
  alternatives:{id:string;name:string}[];
  bleeding:boolean;
  noise:(salt:string)=>number;
};

const cap=(n:number,lo=-100,hi=100)=>clamp(n,lo,hi);
const coverMove=(a:Action)=>a.type==='reposition'&&(a.to==='cover'||a.to==='leave_cover');
const isAttack=(a:Action)=>a.type==='attack'||a.type==='ability';
const isAbility=(a:Action)=>a.type==='ability';
const standardAttack=(a:Action)=>a.type==='attack';
const GRADE_VALUE={best:3,optimal:2,reduced:1,none:0} as const;
const stepDistance=(d:Distance,dir:string):Distance=>{
  const i=DISTANCES.indexOf(d)+(dir==='closer'?-1:1);
  return DISTANCES[clamp(i,0,DISTANCES.length-1)];
};
function hashUnit(text:string){
  let h=2166136261;
  for(const ch of text)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)/2**32;
}
function withState(s:EncounterState,change:(c:EncounterState)=>void){
  const c=structuredClone(s);change(c);return c;
}
const zones=(foe:ActorState)=>Object.keys(foe.definition.anatomy.zones);

function expectedAttack(s:EncounterState,who:Side,zone:string,ability:AbilityId|null){
  const preview=previewAttack(s,who,zone,ability);
  const chance=preview.accuracy?.chance??0;
  const mean=(preview.damage.min+preview.damage.max)/2;
  const target=other(who);
  const hit=previewMitigation(s,target,zone,mean,preview.weapon.profile.damageType,
    preview.penetration,preview.weapon.profile.attackProfile,preview.bypassesGuard,false);
  const worst=previewMitigation(s,target,zone,preview.damage.max,preview.weapon.profile.damageType,
    preview.penetration,preview.weapon.profile.attackProfile,preview.bypassesGuard,false);
  return {chance,mean,afterArmour:hit.absorption.damage,
    expected:chance/100*hit.absorption.damage,maxAfterArmour:worst.absorption.damage,preview};
}

function buildContext(s:EncounterState,who:Side):Ctx{
  const me=s[who],foeSide=other(who),foe=s[foeSide];
  const behaviour=me.definition.behaviour??DEFAULT_BEHAVIOUR;
  const noiseSpan={novice:.45,trained:.15,veteran:.05}[behaviour.experience];
  const noise=(salt:string)=>1+(hashUnit(`${s.id}|${s.round}|${who}|${salt}|${s.rng}`)*2-1)*noiseSpan;
  const foeCanReachMe=attackLegality(s,foeSide).ok;
  const iCanReachFoe=attackLegality(s,who).ok;
  let threat=0;
  if(foeCanReachMe){
    const e=expectedAttack(s,foeSide,'torso',null);
    const guardless=e.expected;
    threat=guardless/Math.max(1,me.hp)*noise('threat');
  }
  // Novices recognise a prepared technique less reliably than veterans.
  const recognise={novice:.5,trained:.85,veteran:1}[behaviour.experience];
  const dangerousAbility=(Object.keys(ABILITIES) as AbilityId[]).some(id=>{
    const status=abilityStatus(s,foeSide,id);
    return status.legal;
  })&&hashUnit(`${s.id}|${s.round}|${who}|ability`)<recognise;
  let best:Ctx['bestAttack']=null;
  if(iCanReachFoe){
    for(const zone of zones(foe)){
      const e=expectedAttack(s,who,zone,null);
      const kills=e.maxAfterArmour>=foe.hp&&e.chance>=30;
      if(!best||e.expected>best.expected)best={chance:e.chance,expected:e.expected,kills};
    }
  }
  const alternatives=me.weapons.filter(w=>w.instanceId!==me.activeWeapon&&weaponUsable(w))
    .map(w=>({id:w.instanceId,name:w.name}));
  return {s,who,foeSide,me,foe,behaviour,
    myHp:me.hp/Math.max(1,me.ceiling),foeHp:foe.hp/Math.max(1,foe.ceiling),
    stamina:me.stamina/Math.max(1,me.definition.maxStamina),
    composure:me.composure/Math.max(1,me.definition.maxComposure),
    foeCanReachMe,iCanReachFoe,perceivedThreat:threat,foeHasDangerousAbility:dangerousAbility,
    bestAttack:best,alternatives,bleeding:me.bleeds.length>0,noise};
}

/** Alternative-weapon estimate: how well would `id` attack right now? */
function alternativeScore(ctx:Ctx,id:string){
  const alt=withState(ctx.s,c=>{c[ctx.who].activeWeapon=id;});
  if(!attackLegality(alt,ctx.who).ok){
    // A reloadable weapon is still useful when it has ammunition and reach.
    return {legal:false,expected:0,grade:0};
  }
  let best=0;
  for(const zone of zones(ctx.foe))best=Math.max(best,expectedAttack(alt,ctx.who,zone,null).expected);
  const grade=GRADE_VALUE[reachGradeAt(weaponOf(alt[ctx.who]).profile,alt.distance)];
  return {legal:true,expected:best,grade};
}
const currentExpected=(ctx:Ctx)=>ctx.bestAttack?.expected??0;

type Rule={id:string;category:RuleCategory;label:string;description:string;
  points:(ctx:Ctx,c:Candidate)=>number};

/** The thirty rules. Each is contextual; none overrides the others. */
export const NPC_RULES:readonly Rule[]=Object.freeze([
  /* Survival (5) */
  {id:'S1',category:'survival',label:'Relative Health',
    description:'Weighs both fighters\' Health. A healthier fighter presses; a weaker one protects itself.',
    points:(c,k)=>{
      const adv=c.myHp-c.foeHp;
      if(isAttack(k.action))return 24*adv;
      if(k.action.type==='guard')return -14*adv;
      if(k.action.type==='reposition'&&k.action.to==='farther')return -10*adv;
      return 0;}},
  {id:'S2',category:'survival',label:'Injuries and bleeding',
    description:'Binds a bleeding wound when it is safe; injuries dampen the appetite for attacks.',
    points:(c,k)=>{
      if(k.action.type==='use')return c.bleeding?(c.foeCanReachMe?25:55):0;
      if(isAttack(k.action))return -5*c.me.injuries.length-(c.bleeding?6:0);
      return 0;}},
  {id:'S3',category:'survival',label:'Defeat risk',
    description:'Estimates incoming damage against remaining Health and favours protection or distance.',
    points:(c,k)=>{
      const r=clamp(c.perceivedThreat,0,1.5)*(1.1-c.behaviour.riskTolerance);
      if(k.action.type==='guard')return 30*r;
      if(k.action.type==='reposition'&&k.action.to==='farther')return 20*r;
      if(isAttack(k.action))return c.bestAttack?.kills?0:-16*r;
      return 0;}},
  {id:'S4',category:'survival',label:'Surrender',
    description:'A beaten fighter may yield, unless a last attack could still decide the fight.',
    points:(c,k)=>{
      const lastAttack=c.foeHp<=.30&&c.iCanReachFoe&&(c.bestAttack?.chance??0)>=30;
      if(k.action.type==='yield'){
        const beaten=Math.max(0,.4-c.myHp)/.4;
        const base=95*c.behaviour.surrenderTendency*beaten*(0.4+clamp(c.perceivedThreat,0,1));
        return lastAttack?base-90:base-10;
      }
      if(isAttack(k.action)&&lastAttack&&c.myHp<=.4)return 22;
      return 0;}},
  {id:'S5',category:'survival',label:'Withdrawal',
    description:'A cautious, wounded fighter looks for a way out and uses distance to leave.',
    points:(c,k)=>{
      const want=Math.max(0,.45-c.myHp)/.45*(1-c.behaviour.riskTolerance)*(c.behaviour.objective==='duty'?.6:1);
      if(k.action.type==='withdraw')return 70*want;
      if(k.action.type==='reposition'&&k.action.to==='farther')return 22*want;
      return 0;}},
  /* Resource management (4) */
  {id:'R1',category:'resource',label:'Stamina reserve',
    description:'Low Stamina favours recovering, guarding or avoiding costly movement.',
    points:(c,k)=>{
      const low=Math.max(0,.3-c.stamina)/.3;
      if(k.action.type==='recover'&&k.action.mode==='breath')return 55*low;
      if(k.action.type==='guard')return 10*low;
      if(isAttack(k.action)||k.action.type==='reposition')return -10*low;
      return 0;}},
  {id:'R2',category:'resource',label:'Composure',
    description:'Low Composure favours steadying; high Composure allows a Focused Stance.',
    points:(c,k)=>{
      const low=Math.max(0,.35-c.composure)/.35;
      if(k.action.type==='recover'&&k.action.mode==='nerves')return 40*low;
      if(k.action.type==='focus')return c.iCanReachFoe&&!c.foeCanReachMe?14:-6;
      return 0;}},
  {id:'R3',category:'resource',label:'Fatigue',
    description:'Accumulated Fatigue pushes towards rest before the exhaustion lock.',
    points:(c,k)=>{
      const f=Math.max(0,c.me.fatigue-30);
      if(k.action.type==='recover')return .8*f;
      if(isAttack(k.action))return -.25*f;
      return 0;}},
  {id:'R4',category:'resource',label:'Recovery opportunity',
    description:'A moment when the opponent cannot reach is used to recover.',
    points:(c,k)=>{
      if(k.action.type!=='recover'||c.foeCanReachMe)return 0;
      const need=Math.max(1-c.stamina,.6*(1-c.composure));
      return 28*need;}},
  /* Distance and position (5) */
  {id:'D1',category:'position',label:'Weapon range',
    description:'Prefers the distance at which the equipped weapon is most effective.',
    points:(c,k)=>{
      if(k.action.type!=='reposition'||coverMove(k.action))return 0;
      const weapon=weaponOf(c.me).profile,now=GRADE_VALUE[reachGradeAt(weapon,c.s.distance)];
      const next=GRADE_VALUE[reachGradeAt(weapon,stepDistance(c.s.distance,k.action.to))];
      return 14*(next-now);}},
  {id:'D2',category:'position',label:'Approach',
    description:'When the weapon cannot reach, moves towards a distance where it can.',
    points:(c,k)=>{
      if(k.action.type!=='reposition'||coverMove(k.action)||c.iCanReachFoe)return 0;
      const weapon=weaponOf(c.me).profile;
      if(!weaponUsable(weaponOf(c.me)))return 0;
      if(weapon.ranged&&(weaponOf(c.me).loaded<=0||weaponOf(c.me).malfunction))return 0;
      const next=reachGradeAt(weapon,stepDistance(c.s.distance,k.action.to));
      return next!=='none'?42:(DISTANCES.indexOf(c.s.distance)<DISTANCES.indexOf(stepDistance(c.s.distance,k.action.to))
        ?0:8);}},
  {id:'D3',category:'position',label:'Distance keeping',
    description:'A fighter who out-reaches the opponent tries to stay where only it can attack.',
    points:(c,k)=>{
      if(k.action.type!=='reposition'||coverMove(k.action))return 0;
      const next=stepDistance(c.s.distance,k.action.to);
      const mine=reachGradeAt(weaponOf(c.me).profile,next);
      const theirs=reachGradeAt(weaponOf(c.foe).profile,next);
      const theirsNow=reachGradeAt(weaponOf(c.foe).profile,c.s.distance);
      if(mine!=='none'&&theirs==='none'&&theirsNow!=='none')return 28;
      if(mine==='none'&&theirs!=='none')return -14;
      return 0;}},
  {id:'D4',category:'position',label:'Cover',
    description:'Enters real cover against a loaded ranged weapon (it costs a Reposition and −15 pp on own ranged attacks); leaves it when it no longer helps.',
    points:(c,k)=>{
      if(!coverMove(k.action))return 0;
      const fw=weaponOf(c.foe),threat=!!fw.profile.ranged&&fw.loaded>0&&!fw.malfunction;
      const ownRanged=!!weaponOf(c.me).profile.ranged;
      if(k.action.type==='reposition'&&k.action.to==='cover')
        return threat?18+10*(1-c.behaviour.riskTolerance)-(ownRanged?8:0):2;
      return threat?-12:(ownRanged?10:4);}},
  {id:'D5',category:'position',label:'Escape',
    description:'Opening the distance beyond the opponent\'s reach is valued when the fight turns badly.',
    points:(c,k)=>{
      if(k.action.type!=='reposition'||k.action.to!=='farther')return 0;
      const next=stepDistance(c.s.distance,'farther');
      const escapes=reachGradeAt(weaponOf(c.foe).profile,next)==='none';
      return escapes?26*clamp(c.perceivedThreat+Math.max(0,.4-c.myHp),0,1.2):0;}},
  /* Weapon management (4) */
  {id:'W1',category:'weapon',label:'Ammunition',
    description:'An empty weapon is reloaded or replaced; a nearly empty one is topped up when safe.',
    points:(c,k)=>{
      const w=weaponOf(c.me),r=w.profile.ranged;
      if(!r)return 0;
      if(k.action.type==='reload'){
        if(w.loaded<=0)return c.alternatives.length&&c.foeCanReachMe?25:60;
        return w.loaded<=Math.ceil(r.capacity/3)&&!c.foeCanReachMe?16:0;
      }
      return 0;}},
  {id:'W2',category:'weapon',label:'Reload timing',
    description:'Reloading costs an action, so it is preferred when the opponent cannot reach.',
    points:(c,k)=>{
      if(k.action.type!=='reload')return 0;
      return c.foeCanReachMe?-18:14;}},
  {id:'W3',category:'weapon',label:'Malfunction',
    description:'A malfunction is cleared when safe; under pressure a usable alternative or defence is preferred.',
    points:(c,k)=>{
      const w=weaponOf(c.me);
      if(!w.malfunction)return 0;
      const threat=c.foeCanReachMe?1:0;
      if(k.action.type==='clear_malfunction')return 85-60*threat;
      if(k.action.type==='switch')return 20+60*threat;
      return 0;}},
  {id:'W4',category:'weapon',label:'Switching weapons',
    description:'Switches to an alternative that can reach or hurt the opponent more.',
    points:(c,k)=>{
      if(k.action.type!=='switch')return 0;
      const alt=alternativeScore(c,k.action.weapon);
      if(!alt.legal)return -30;
      const now=currentExpected(c);
      if(!c.iCanReachFoe)return 45;
      return alt.expected>now*1.25?10+Math.min(25,(alt.expected-now)*3):-20;}},
  /* Offensive decisions (4) */
  {id:'O1',category:'offence',label:'Hit probability',
    description:'Prefers attacks with a better chance to land.',
    points:(c,k)=>{
      if(!isAttack(k.action))return 0;
      const e=expectedAttack(c.s,c.who,(k.action as {zone:string}).zone,
        isAbility(k.action)?(k.action as {ability:AbilityId}).ability:null);
      return .55*(e.chance-50)+10;}},
  {id:'O2',category:'offence',label:'Damage potential',
    description:'Values the damage an attack is expected to deal after the opponent\'s protection.',
    points:(c,k)=>{
      if(!isAttack(k.action))return 0;
      const e=expectedAttack(c.s,c.who,(k.action as {zone:string}).zone,
        isAbility(k.action)?(k.action as {ability:AbilityId}).ability:null);
      return clamp(e.expected/Math.max(1,c.foe.hp)*70,0,40);}},
  {id:'O3',category:'offence',label:'Target selection',
    description:'Chooses the target zone where the attack does the most; a finishing blow is noticed.',
    points:(c,k)=>{
      if(!isAttack(k.action))return 0;
      const zone=(k.action as {zone:string}).zone;
      const own=expectedAttack(c.s,c.who,zone,null);
      const finishing=own.maxAfterArmour>=c.foe.hp&&own.chance>=30;
      const noticed=finishing&&hashUnit(`${c.s.id}|${c.s.round}|${c.who}|finish`)<(c.behaviour.experience==='novice'?.6:1);
      return (noticed?18:0)+(zone==='torso'?4:0);}},
  {id:'O4',category:'offence',label:'Opponent protection',
    description:'Heavy protection against the equipped weapon lowers the value of attacking with it.',
    points:(c,k)=>{
      const own=currentExpected(c);
      if(isAttack(k.action)&&standardAttack(k.action)){
        const zone=(k.action as {zone:string}).zone;
        const e=expectedAttack(c.s,c.who,zone,null);
        const raw=(e.preview.damage.min+e.preview.damage.max)/2;
        const absorbed=raw>0?1-e.afterArmour/raw:0;
        return -22*absorbed;
      }
      if(k.action.type==='switch'&&c.iCanReachFoe){
        const alt=alternativeScore(c,k.action.weapon);
        return alt.legal&&alt.expected>own*1.5?30:0;
      }
      return 0;}},
  /* Defensive decisions (3) */
  {id:'F1',category:'defence',label:'Incoming threat',
    description:'Guards when the opponent can reach and hurt; not when it cannot.',
    points:(c,k)=>{
      if(k.action.type!=='guard')return 0;
      return c.foeCanReachMe?10+26*clamp(c.perceivedThreat,0,1.2):-22;}},
  {id:'F2',category:'defence',label:'Guard effectiveness',
    description:'Values Guard by what it would actually remove from the opponent\'s attack profile.',
    points:(c,k)=>{
      if(k.action.type!=='guard'||!c.foeCanReachMe)return 0;
      const g=guardReduction(defenseRank(c.me),weaponOf(c.foe).profile.attackProfile).value;
      return 38*g*(.5+c.behaviour.guardPreference);}},
  {id:'F3',category:'defence',label:'Opponent capabilities',
    description:'An opponent with enough Momentum for an eligible ability raises Guard and distance preference. The pending choice is unknown.',
    points:(c,k)=>{
      if(!c.foeHasDangerousAbility)return 0;
      if(k.action.type==='guard')return 34;
      if(k.action.type==='reposition'&&!coverMove(k.action))return 18;
      return 0;}},
  /* Momentum and abilities (3) */
  {id:'M1',category:'momentum',label:'Ability eligibility',
    description:'Only eligible abilities are considered; experience decides how readily one is used.',
    points:(c,k)=>{
      if(!isAbility(k.action))return 0;
      return {novice:-8,trained:4,veteran:10}[c.behaviour.experience];}},
  {id:'M2',category:'momentum',label:'Offensive opportunity',
    description:'Values what the ability adds: accuracy on the chosen zone, damage, or bypassing Guard.',
    points:(c,k)=>{
      if(!isAbility(k.action))return 0;
      const def=ABILITIES[k.action.ability];
      const plain=expectedAttack(c.s,c.who,k.action.zone,null);
      const boosted=expectedAttack(c.s,c.who,k.action.zone,k.action.ability);
      let pts=(boosted.chance-plain.chance)*.6+(boosted.expected-plain.expected)*2;
      if(def.bypassGuard)pts+=6+4*defenseRank(c.foe);
      return pts;}},
  {id:'M3',category:'momentum',label:'Opponent Momentum and conservation',
    description:'An opponent building Momentum makes spending worthwhile; with no legal target Momentum is conserved.',
    points:(c,k)=>{
      if(isAbility(k.action))return c.foe.momentum>=20?6:0;
      if(k.action.type==='reposition'&&!coverMove(k.action)&&!c.iCanReachFoe&&c.me.momentum>=20)return 10;
      return 0;}},
  /* Encounter objectives (2) */
  {id:'B1',category:'objective',label:'Duty',
    description:'An NPC with a duty or aggressive objective holds its ground and keeps fighting.',
    points:(c,k)=>{
      const o=c.behaviour.objective;
      if(o==='self_preservation')return 0;
      const strength=o==='aggression'?1:.7;
      if(isAttack(k.action))return 12*strength;
      if(k.action.type==='withdraw'||k.action.type==='yield')return -25*strength;
      return 0;}},
  {id:'B2',category:'objective',label:'Self-preservation',
    description:'Weighs risk tolerance; a cautious or self-preserving fighter avoids needless exposure when hurt.',
    points:(c,k)=>{
      const caution=(1-c.behaviour.riskTolerance)*(c.behaviour.objective==='self_preservation'?1.5:1);
      const hurt=Math.max(0,.7-c.myHp)/.7;
      if(k.action.type==='guard'||(k.action.type==='reposition'&&k.action.to==='farther'))return 16*caution*hurt;
      if(isAttack(k.action))return -10*caution*hurt;
      return 0;}},
]);

export const NPC_RULE_COUNT=NPC_RULES.length;

const BASE:Record<string,number>={
  attack:20,ability:20,guard:12,reposition:6,recover:4,focus:0,use:0,switch:0,reload:0,
  clear_malfunction:0,withdraw:-40,yield:-30};

/** Every action the shared legality rules permit for this combatant, with concrete parameters. */
export function enumerateCandidates(s:EncounterState,who:Side):Candidate[]{
  const me=s[who],foe=s[other(who)],out:Action[]=[];
  for(const zone of Object.keys(foe.definition.anatomy.zones)){
    out.push({type:'attack',zone});
    for(const id of Object.keys(ABILITIES) as AbilityId[])out.push({type:'ability',ability:id,zone});
  }
  out.push({type:'guard'},{type:'reposition',to:'closer'},{type:'reposition',to:'farther'},
    {type:'reposition',to:'cover'},{type:'reposition',to:'leave_cover'},{type:'recover',mode:'breath'},{type:'recover',mode:'nerves'},
    {type:'focus'},{type:'use',item:'bandage'},{type:'reload'},{type:'clear_malfunction'},{type:'yield'});
  for(const w of me.weapons)out.push({type:'switch',weapon:w.instanceId});
  out.push({type:'withdraw'});
  return out.filter(a=>legality(s,who,a).ok).map(action=>({action,key:JSON.stringify(action)}));
}

export type RankedOption={action:Action;key:string;score:number;contributions:Record<string,number>};
/** Score every legal action. Deterministic for a given state; does not advance state.rng. */
export function evaluateNpcOptions(s:EncounterState,who:Side):RankedOption[]{
  const ctx=buildContext(s,who);
  const ranked=enumerateCandidates(s,who).map(candidate=>{
    const contributions:Record<string,number>={};
    let score=BASE[candidate.action.type]??0;
    for(const rule of NPC_RULES){
      const pts=cap(rule.points(ctx,candidate)*NPC_RULE_SCALE);
      if(pts!==0)contributions[rule.id]=Math.round(pts*100)/100;
      score+=pts;
    }
    return {...candidate,score:Math.round(score*100)/100,contributions};
  });
  const tie=(k:string)=>hashUnit(`${s.id}|${s.round}|${who}|tie|${s.rng}|${k}`);
  return ranked.sort((x,y)=>y.score-x.score||tie(x.key)-tie(y.key));
}
export function decideNpcAction(s:EncounterState,who:Side):Action{
  const ranked=evaluateNpcOptions(s,who);
  if(!ranked.length)return {type:'guard'};
  return ranked[0].action;
}
export {focusTurns};
