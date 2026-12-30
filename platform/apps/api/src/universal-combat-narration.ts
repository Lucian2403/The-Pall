/** Battle Chronicle for the Universal Combat Foundation.
 * Presentation only: the established round narrator (combat-round-narration) reads the
 * already-resolved foundation events, so wording, variation and the truthfulness rules are
 * the ones that shipped with the v0.5.1 fights. Nothing here changes a combat result, and the
 * story of a round depends only on the saved, ordered history (no randomness).
 */
import {ABILITIES} from '@the-pall/game-core/combat-foundation';
import type {AbilityId} from '@the-pall/game-core/combat-foundation';
import type {CombatEvent} from '@the-pall/game-core/combat-v0.5.1';
import {narrateCommittedRounds} from './combat-round-narration.js';
import type {CombatRoundStory,NarrationState} from './combat-round-narration.js';

export type FoundationEvent={round:number;text:string;kind:string;[key:string]:unknown};
export type StoredFoundationEvent=FoundationEvent&{roundStory?:CombatRoundStory};
type Context={encounterId:string;enemyName:string;outcome:'victory'|'defeat'|'escaped'|null;endReason:string|null};

// Catalogue fixtures carry a "Fixture" prefix that is not part of how a weapon is named in prose.
const plain=(name:unknown)=>typeof name==='string'?name.replace(/^Fixture\s+/i,'').trim():undefined;
const abilityLabel=(id:unknown)=>typeof id==='string'&&id in ABILITIES?ABILITIES[id as AbilityId].label:null;
const MOVE_DETAIL:Record<string,string>={closer:'close',farther:'back',cover:'cover',leave_cover:'leave_cover'};

function toNarrated(e:FoundationEvent):CombatEvent{
  const out:Record<string,unknown>={...e};
  const weapon=plain(e.weaponName);
  if(weapon)out.weaponName=weapon;
  if(e.kind==='damage'||e.kind==='miss'||e.kind==='technique')out.ability=abilityLabel(e.ability);
  if(e.kind==='damage'||e.kind==='miss'){
    if(weapon)out.narration={action:{instrument:{kind:'weapon',name:weapon}}};
  }
  if(e.kind==='damage'){
    const reduced=Number(e.guardReduced)||0;
    // The narrator reports a block only when Guard really reduced the blow.
    out.guarded=reduced>0;
    out.raw=Number(e.damage)+reduced;
  }
  if(e.kind==='miss'&&e.automatic===true&&e.reason==='out_of_reach')out.reason='old_position';
  if(e.kind==='move')out.actionDetail=MOVE_DETAIL[String(e.to)]??'';
  // Bleeding damage is taken by the bleeder; the narrator would otherwise credit the other side.
  if(e.kind==='bleed')out.target=e.actor;
  if(e.kind==='wound'&&typeof e.severity==='string')out.condition='injury';
  if(e.kind==='outcome')out.condition=({surrendered:'surrender',withdrew:'withdraw'} as Record<string,string>)[String(e.reason)]??String(e.reason);
  return out as unknown as CombatEvent;
}

/** Attach one round story to the last event of every round. Already-attached stories are kept. */
export function narrateFoundationHistory(history:readonly FoundationEvent[],context:Context):StoredFoundationEvent[]{
  // Weapons come from each event's own `weaponName`; saves without it read without a weapon phrase
  // rather than guessing from whatever is held now.
  const unarmed={label:'',unarmed:true};
  const state:NarrationState={
    id:context.encounterId,
    player:{hp:context.outcome==='defeat'?0:1,weapon:unarmed},
    enemy:{name:context.enemyName,hp:context.outcome==='victory'&&context.endReason==='incapacitated'?0:1,weapon:unarmed},
    outcome:context.outcome==='victory'?'player_victory':context.outcome==='defeat'?'player_defeat'
      :context.outcome==='escaped'?'player_escaped':null,
  };
  const narrated=narrateCommittedRounds(history.map(toNarrated),state);
  return history.map((event,i)=>{
    const story=(narrated[i] as {roundStory?:CombatRoundStory}).roundStory;
    return story?{...event,roundStory:story}:{...event};
  });
}
