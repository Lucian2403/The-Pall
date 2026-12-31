/** Universal Combat Foundation — state shapes. Definitions are static; runtime state is separate. */
import type {
  AbilityId,AnatomyProfile,ArmourProfile,DamageType,Distance,InjurySeverity,WeaponProfile,
} from './definitions.js';

export type Side='player'|'enemy';
export const other=(side:Side):Side=>side==='player'?'enemy':'player';

export type Attributes=Readonly<{STR:number;DEX:number;INT:number;RES:number}>;
export type CombatSkills=Readonly<{Melee:number;Pistols:number;Rifles:number;Defense:number}>;

export type NpcExperience='novice'|'trained'|'veteran';
export type NpcObjective='duty'|'self_preservation'|'aggression';
/** Behavioural profile: experience, risk tolerance, objective and surrender tendency (0–1). */
export type NpcBehaviour=Readonly<{
  experience:NpcExperience;riskTolerance:number;surrenderTendency:number;
  guardPreference:number;objective:NpcObjective;
}>;

/** Static definition. Never mutated by an encounter. */
export type CombatantDefinition=Readonly<{
  id:string;name:string;kind:'player'|'npc';
  attributes:Attributes;skills:CombatSkills;
  maxHealth:number;maxStamina:number;maxComposure:number;
  anatomy:AnatomyProfile;
  behaviour?:NpcBehaviour;
}>;

export type WeaponState={
  instanceId:string;itemCode:string;name:string;profile:WeaponProfile;
  durability:{current:number;max:number}|null;
  loaded:number;loadedAmmoType:string|null;malfunction:boolean;
};
export type ArmourState={
  instanceId:string;itemCode:string;name:string;profile:ArmourProfile;
  durability:{current:number;max:number}|null;
};
export type Injury={zone:string;severity:InjurySeverity;source:DamageType;round:number};
export type Bleed={zone:string;perRound:number;round:number};
export type AmmunitionStock={count:number;penetration:number};

/** Runtime state for one combatant. */
export type ActorState={
  definition:CombatantDefinition;
  hp:number;ceiling:number;stamina:number;composure:number;fatigue:number;momentum:number;
  injuries:Injury[];bleeds:Bleed[];bandages:number;
  guard:boolean;focusedUntilRound:number;cover:boolean;
  weapons:WeaponState[];activeWeapon:string|null;
  armour:ArmourState[];
  ammunition:Record<string,AmmunitionStock>;
  /** Counters used for experience and the NPC's honest history. */
  stats:{attacks:number;hits:number;guards:number;mitigatedGuards:number;
    damageDealt:number;damageTaken:number;actions:number;
    /** Actions that dealt Health damage, mitigated with Guard or evaded an attack. */
    meaningful:number;evasions:number;
    /** Successful relevant actions by skill (specialisation credit). */
    credits:Record<string,number>};
};

export type Action=
  |{type:'attack';zone:string}
  |{type:'ability';ability:AbilityId;zone:string}
  |{type:'guard'}
  |{type:'reposition';to:RepositionTarget}
  |{type:'recover';mode:'breath'|'nerves'}
  |{type:'focus'}
  |{type:'use';item:'bandage'}
  |{type:'switch';weapon:string}
  |{type:'reload';ammoType?:string}
  |{type:'clear_malfunction'}
  |{type:'withdraw'}
  |{type:'yield'};
export type ActionType=Action['type'];
export const REPOSITION_TARGETS=['closer','farther','cover','leave_cover'] as const;
export type RepositionTarget=typeof REPOSITION_TARGETS[number];
/** Where a defeated player may wake up. */
export type RecoveryDestination='home'|'clinic';

/* ---------- Resolved events ----------
 * One variant per kind (and per `condition`, `reason`, `mode` or `to` where the facts differ).
 * Saved histories are read back with these types, so a field added after the first encounters
 * were saved is optional: `weaponName`, `discharged`, `automatic`, `zoneLabel`, and the
 * `condition` of a bandage (the earliest saves record a bandage as a bare wound event). */
type EventBase={round:number;text:string};
type By={actor:Side};
type Weapon={weaponName?:string};
type Shot=Weapon&{discharged?:boolean};
export type CombatEvent=EventBase&(
  |{kind:'intent';actor:'enemy'}
  |By&{kind:'fatigue';amount:number;fatigue:number}
  |By&{kind:'momentum';amount:number}
  |By&{kind:'technique';amount:number;ability:AbilityId}
  |{kind:'outcome';outcome:Outcome;reason:string}
  |By&Weapon&{kind:'weapon';condition:'malfunction';chancePp:number;automatic?:true}
  |By&Weapon&{kind:'weapon';condition:'switch';weapon:string}
  |By&Weapon&{kind:'weapon';condition:'reload';loaded:number}
  |By&Weapon&{kind:'weapon';condition:'malfunction_cleared'}
  |By&Shot&{kind:'miss';reason:'out_of_reach';ability:AbilityId|null;automatic?:true}
  |By&Shot&{kind:'miss';reason:'attack_roll';zone:string;ability:AbilityId|null;chance:number}
  |By&Shot&{kind:'damage';target:Side;zone:string;hitPart?:string;raw:number;armourAbsorbed:number;
    guardReduced:number;damage:number;ability:AbilityId|null;guarded:boolean;chance:number;baseRoll:number}
  |By&{kind:'wound';condition?:undefined;zone:string;severity:InjurySeverity;zoneLabel?:string}
  |By&{kind:'wound';condition:'bleed_started';perRound:number}
  |By&{kind:'wound';condition?:'bandaged'}
  |By&{kind:'recovery';mode:'breath';staminaRestored:number;fatigueRemoved:number}
  |By&{kind:'recovery';mode:'nerves';composureRestored:number;fatigueRemoved:number}
  |By&{kind:'guard'}
  |By&{kind:'focus'}
  |By&{kind:'move';to:'cover'|'leave_cover'}
  |By&{kind:'move';to:'closer'|'farther';distance:Distance}
  |By&{kind:'warning';reason?:string;condition?:'withdraw_failed';chance?:number}
  |By&{kind:'bleed';damage:number}
);
export type CombatEventKind=CombatEvent['kind'];
/** An event as the engine logs it, before the round and the sentence are stamped on. */
export type CombatEventDetails=CombatEvent extends infer E?E extends CombatEvent?Omit<E,'round'|'text'>:never:never;
/** One readable sentence per round, written by the server's round narrator beside the resolved events. */
export type CombatRoundStory={
  version:3;round:number;encounterId:string;line:string;detail?:string;
  eventRefs:number[];tactical:string[];
  actions:{actorId:string;targetId?:string;kind:string;eventRef:number;actionId?:string}[];
};
/** A resolved event as the client receives it: the last event of each round carries the round story. */
export type StoredCombatEvent=CombatEvent&{roundStory?:CombatRoundStory};
export type Outcome='victory'|'defeat'|'escaped';
export type CommittedIntent={action:Action;signal:string;tell:string;actionSpeed:number};

export type EncounterState={
  schema:'combat-foundation/1';
  id:string;round:number;revision:number;rng:number;locationSeed:number;
  status:'active'|'finished';outcome:Outcome|null;endReason:string|null;
  distance:Distance;terrain:{cover:boolean};
  player:ActorState;enemy:ActorState;
  intent:CommittedIntent|null;
  /** Bounded resolved action history and public observations; optional for existing saves. */
  recentActions?:Record<Side,ActionType[]>;
  recentObservations?:string[];
  events:CombatEvent[];receipts:string[];
  settled:boolean;
  /** Practice encounters award no persistent experience. */
  practice:boolean;
  /** Recommended Arms level; measures learning difficulty when experience is settled. */
  recommendedArms?:number;
  /** Where a defeated player may wake up; defined by the encounter. */
  recovery:readonly RecoveryDestination[];
};

export class FoundationCombatError extends Error{
  constructor(message:string,public readonly code:string='invalid_action'){super(message);}
}

export type Legality=Readonly<{ok:true}>|Readonly<{ok:false;code:string;reason:string}>;
