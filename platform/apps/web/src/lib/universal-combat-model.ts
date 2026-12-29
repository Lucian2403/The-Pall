/** Read-only projection of the Universal Combat Foundation. The web app never calculates combat numbers. */
export type CombatTooltipData={
  title:string;effect:string;expense:string[];requirements:string[];
  availability:{available:boolean;reason:string|null};
};
export type CombatInspectorData={
  lines:{label:string;value:string}[];hitChance:number|null;
  hitBreakdown:{label:string;pp:number}[];
  damage:{min:number;max:number}|null;stamina:number|null;speed:number|null;notes:string[];
};
export type FoundationAction=
  |{type:'attack';zone:string}|{type:'ability';ability:string;zone:string}|{type:'guard'}
  |{type:'reposition';to:'closer'|'farther'|'cover'|'leave_cover'}|{type:'recover';mode:'breath'|'nerves'}
  |{type:'focus'}|{type:'use';item:'bandage'}|{type:'switch';weapon:string}
  |{type:'reload';ammoType?:string}|{type:'clear_malfunction'}|{type:'withdraw'}|{type:'yield'};
export type CombatActionEntry={
  id:string;group:'attack'|'defence'|'move'|'recover'|'focus'|'use'|'weapon'|'withdraw';label:string;
  action:FoundationAction;enabled:boolean;reason:string|null;code:string|null;
  tooltip:CombatTooltipData;inspector:CombatInspectorData;
};
export type CombatAbilityEntry={
  id:string;label:string;effect:string;momentumCost:number;enabled:boolean;reason:string|null;code:string|null;
  tooltip:CombatTooltipData;
  zones:{zone:string;label:string;enabled:boolean;action:FoundationAction;inspector:CombatInspectorData}[];
};
export type CombatActorSummary={
  name:string;hp:number;hpMax:number;ceiling:number;stamina:number;staminaMax:number;
  composure:number;composureMax:number;fatigue:number;momentum:number;focusedTurnsRemaining:number;
  injuries:{zone:string;label:string;severity:string}[];bleeding:number;bandages:number;cover:boolean;
  weapon:{name:string;loaded:number|null;capacity:number|null;reserve:number|null;malfunction:boolean;condition:number};
};
export type CombatEventData={round:number;text:string;kind:string;[key:string]:unknown;
  roundStory?:{version:3;round:number;encounterId:string;line:string;detail?:string;eventRefs:number[];tactical:string[];
    actions:{actorId:string;targetId?:string;kind:string;eventRef:number;actionId?:string}[]}};
export type FoundationCombatView={
  active?:boolean;id:string;round:number;revision:number;status:'active'|'finished';
  outcome:'victory'|'defeat'|'escaped'|null;endReason:string|null;
  distance:{key:string;label:string;index:number;levels:string[]};
  terrain:{cover:boolean};
  enemyIntent:{tell:string;signal:string}|null;
  player:CombatActorSummary;enemy:CombatActorSummary;
  actions:CombatActionEntry[];abilities:CombatAbilityEntry[];
  momentum:{value:number;cap:number};
  events:CombatEventData[];turnEvents:CombatEventData[];
  settled?:boolean;practice?:boolean;
  recovery?:{state:'none'|'pending'|'recovered';choice:'home'|'clinic'|null;
    options:('home'|'clinic')[];clinic:{cost:number;missingHealth:number;injuryCount:number}|null};
  health?:{ok:boolean;current:number;maximum:number;required:number;reason:string|null};
  settlement:null|{
    outcome:string|null;endReason:string|null;
    state:{hp:number;stamina:number;composure:number;fatigue:number;
      injuries:{zone:string;severity:string}[];bleeds:{perRound:number}[]};
    experience:{meaningful:boolean;meaningfulActions:number;armsXp:number;baseXp:number;
      learningPercent:number;recommendedArms:number;armsLevel:number;practice:boolean;
      reason:'victory'|'defeat'|'withdrawal'|'insufficient'|'practice';
      specialisationCredits:Record<string,number>};
  };
  prototypeValues:{note:string;candidates:string[]};
};
export type LoadoutWeapon={
  instanceId:string;active:boolean;name:string;family:string;damageType:string;attackProfile:string;
  specialization:string|null;rank:number;accuracyPp:number;
  accuracyBreakdown:{label:string;pp:number}[];
  damage:{min:number;max:number;baseMin:number;baseMax:number;strengthBonus:number;conditionPenalty:number};
  stamina:{value:number;base:number;masteryReduction:number;attributeDiscount:number;handling:string};
  speed:{value:number;base:number;mastery:number};
  reach:{distance:string;label:string;grade:string;penaltyPp:number|null}[];
  condition:{percent:number;usable:boolean};
  ranged:null|{loaded:number;capacity:number;ammoType:string;malfunction:boolean;malfunctionPp:number};
};
export type LoadoutData={
  weapons:LoadoutWeapon[];
  protection:{
    zones:{zone:string;item:string|null;condition?:number;
      protection:{blunt:number;sharp:number;ballistic:number}|null;
      full?:{blunt:number;sharp:number;ballistic:number}}[];
    guard:{base:number;melee:number;arrow:number;ballistic:number};
    movement:{stamina:number;base:number;clothingMultiplier:number;bootDiscount:number;dexterityDiscount:number};
    injuryImpairments:{accuracyPp:number;staminaMultiplier:number;speedPenalty:number};
  };
  injuries:{zone:string;severity:string}[];bleeding:{perRound:number}[];
};
export const SEVERITY_LABEL:Record<string,string>={minor:'Minor',moderate:'Moderate',severe:'Severe'};
export const percentWidth=(value:number,max:number)=>
  `${Math.max(0,Math.min(100,Math.round(100*value/Math.max(1,max))))}%`;
export const titleCase=(value:string)=>value.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
