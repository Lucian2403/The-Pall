/** P3 authoritative progression values. Exact rational XP avoids rounding
 * future workload fractions; decimal strings are JSON-safe, no float ledger.
 */
import {ORIGIN_CATALOGUE, type Origin} from '../character-creation.js';
import {PROGRESSION_IDENTITIES, type MajorSkill, type Specialization} from './progression-identities.js';
import {MAJOR_XP_THRESHOLDS, MAX_MAJOR_XP} from './progression-thresholds.js';

export const MAJOR_SKILLS = Object.freeze(Object.keys(PROGRESSION_IDENTITIES) as MajorSkill[]);
export const SPECIALIZATIONS = Object.freeze(MAJOR_SKILLS.flatMap<Specialization>(major => [...PROGRESSION_IDENTITIES[major]]));
export const RANK_MAJOR_THRESHOLDS = Object.freeze([0,0,15,30,50,65,80] as const);
export const ORIGIN_SPECIALIZATION = Object.freeze({
  Millhand:'Smithing', Bellrunner:'Hauling', Squatter:'Foraging',
  Stitcher:'First Aid', Scrapper:'Industrial Machinery', Inkbound:'Investigation',
} as const satisfies Record<Origin,Specialization>);
export type ExactXp = Readonly<{numerator:string;denominator:string}>;
export type ProgressionLevels = Readonly<{
  rawMajor:Readonly<Record<MajorSkill,number>>;
  rank:Readonly<Record<Specialization,number>>;
}>;
export type ProgressionState = Readonly<{
  xp:Readonly<Record<MajorSkill,ExactXp>>;
  rank:Readonly<Record<Specialization,number>>;
  // Exact credit of a post-cutover second-task grant, reversible on developer
  // rewind. Migrated grants use their original legacy threshold difference.
  routeGrant:Readonly<{major:MajorSkill;xp:ExactXp}>|null;
}>;
export type ProgressionView = ProgressionLevels & Readonly<{
  revision:string;
  wholeXp:Readonly<Record<MajorSkill,number>>;
}>;
const isObject=(value:unknown):value is Record<string,unknown>=>
  value!==null&&typeof value==='object'&&!Array.isArray(value);
const exactKeys=(value:Record<string,unknown>,keys:readonly string[])=>
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const integer=(value:unknown,max:number):value is number=>
  typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
function mapKeys<K extends string,V>(keys:readonly K[],value:(key:K)=>V):Record<K,V>{
  return Object.fromEntries(keys.map(key=>[key,value(key)])) as Record<K,V>;
}
function gcd(a:bigint,b:bigint):bigint {
  while(b!==0n){const remainder=a%b;a=b;b=remainder;}
  return a;
}
export function exactXp(numerator:bigint,denominator=1n):ExactXp {
  if(numerator<0n||denominator<=0n)throw Error('invalid_xp_fraction');
  const divisor=gcd(numerator,denominator);
  return Object.freeze({numerator:String(numerator/divisor),denominator:String(denominator/divisor)});
}
function parseXp(value:unknown):readonly [bigint,bigint] {
  if(!isObject(value)||!exactKeys(value,['numerator','denominator'])||
     typeof value.numerator!=='string'||typeof value.denominator!=='string'||
     !/^(0|[1-9][0-9]*)$/.test(value.numerator)||! /^[1-9][0-9]*$/.test(value.denominator))
    throw Error('invalid_xp_fraction');
  const n=BigInt(value.numerator),d=BigInt(value.denominator);
  if(gcd(n,d)!==1n)throw Error('noncanonical_xp_fraction');
  return [n,d];
}
export function rawMajorLevel(xp:ExactXp):number {
  const [n,d]=parseXp(xp);
  if(n>BigInt(MAX_MAJOR_XP)*d)throw Error('xp_above_cap');
  let low=0,high=100;
  while(low<high){
    const mid=Math.ceil((low+high)/2);
    if(n>=BigInt(MAJOR_XP_THRESHOLDS[mid])*d)low=mid;else high=mid-1;
  }
  return low;
}
function combineXp(a:ExactXp,b:ExactXp,subtract=false):ExactXp {
  const [an,ad]=parseXp(a),[bn,bd]=parseXp(b);
  const numerator=an*bd+(subtract?-bn:bn)*ad,denominator=ad*bd;
  return exactXp(numerator,denominator);
}
export function accumulateXp(current:ExactXp,earned:ExactXp):ExactXp {
  rawMajorLevel(current);
  const sum=combineXp(current,earned);
  const [n,d]=parseXp(sum);
  return n>=BigInt(MAX_MAJOR_XP)*d?exactXp(BigInt(MAX_MAJOR_XP)):sum;
}
export function validateLegacyGrants(value:unknown):Record<string,number>{
  if(!isObject(value))throw Error('invalid_legacy_skill_grants');
  const result:Record<string,number>={};
  for(const [key,level] of Object.entries(value)){
    if(!Object.hasOwn(PROGRESSION_IDENTITIES,key)||!integer(level,100))throw Error('invalid_legacy_skill_grants');
    result[key]=level;
  }
  return result;
}
function originDefinition(origin:string){
  const definition=ORIGIN_CATALOGUE.find(x=>x.origin===origin);
  if(!definition)throw Error('invalid_progression_origin');
  return definition;
}
export function progressionFromLegacy(origin:string,legacy:unknown):ProgressionState {
  const definition=originDefinition(origin),grants=validateLegacyGrants(legacy);
  return {
    xp:mapKeys(MAJOR_SKILLS,major=>exactXp(BigInt(MAJOR_XP_THRESHOLDS[grants[major]??0]))),
    rank:mapKeys(SPECIALIZATIONS,spec=>spec===ORIGIN_SPECIALIZATION[definition.origin]?1:0),
    routeGrant:null,
  };
}
export function validateProgression(value:unknown):ProgressionState {
  if(!isObject(value)||!exactKeys(value,['xp','rank','routeGrant'])||
     !isObject(value.xp)||!exactKeys(value.xp,MAJOR_SKILLS)||
     !isObject(value.rank)||!exactKeys(value.rank,SPECIALIZATIONS))throw Error('invalid_progression_state');
  const state=value as unknown as ProgressionState;
  for(const major of MAJOR_SKILLS)rawMajorLevel(state.xp[major]);
  for(const spec of SPECIALIZATIONS)if(!integer(state.rank[spec],6))throw Error('invalid_progression_rank');
  if(state.routeGrant!==null){
    if(!isObject(state.routeGrant)||!exactKeys(state.routeGrant,['major','xp'])||
       !Object.hasOwn(PROGRESSION_IDENTITIES,state.routeGrant.major))throw Error('invalid_route_grant');
    const [n,d]=parseXp(state.routeGrant.xp);
    const [total,td]=parseXp(state.xp[state.routeGrant.major]);
    if(n*td>total*d)throw Error('invalid_route_grant');
  }
  return state;
}
export function progressionView(state:ProgressionState,revision:string):ProgressionView {
  validateProgression(state);
  if(!/^(0|[1-9][0-9]*)$/.test(revision))throw Error('invalid_progression_revision');
  return {
    revision,
    rawMajor:mapKeys(MAJOR_SKILLS,major=>rawMajorLevel(state.xp[major])),
    rank:{...state.rank},
    wholeXp:mapKeys(MAJOR_SKILLS,major=>{
      const [n,d]=parseXp(state.xp[major]);return Number(n/d);
    }),
  };
}
/** One explicit tutorial level grant or reversal. Legacy grant JSON remains
 * provenance, not the active level source. Record exact credited XP so a
 * later rewind cannot delete unrelated ordinary practice.
 */
export function applyTutorialGrantChange(
  state:ProgressionState,origin:string,before:unknown,after:unknown,
):ProgressionState {
  validateProgression(state);
  const prior=validateLegacyGrants(before),next=validateLegacyGrants(after);
  const changed=MAJOR_SKILLS.filter(m=>(prior[m]??0)!==(next[m]??0));
  if(!changed.length)return state;
  if(changed.length!==1)throw Error('invalid_tutorial_grant_change');
  const major=changed[0],oldLevel=prior[major]??0,newLevel=next[major]??0;
  const delta=newLevel-oldLevel;
  if(major===originDefinition(origin).majorSkill||Math.abs(delta)!==1)throw Error('invalid_tutorial_grant_change');
  const current=state.xp[major];
  if(delta===1){
    if(state.routeGrant!==null)throw Error('tutorial_grant_already_recorded');
    const raw=rawMajorLevel(current);
    const increment=raw===100?0:MAJOR_XP_THRESHOLDS[raw+1]-MAJOR_XP_THRESHOLDS[raw];
    const xp=accumulateXp(current,exactXp(BigInt(increment)));
    return {...state,xp:{...state.xp,[major]:xp},routeGrant:{major,xp:combineXp(xp,current,true)}};
  }
  if(state.routeGrant!==null&&state.routeGrant.major!==major)throw Error('invalid_route_grant');
  const credit=state.routeGrant?.xp??exactXp(BigInt(MAJOR_XP_THRESHOLDS[oldLevel]-MAJOR_XP_THRESHOLDS[newLevel]));
  return {...state,xp:{...state.xp,[major]:combineXp(current,credit,true)},routeGrant:null};
}
