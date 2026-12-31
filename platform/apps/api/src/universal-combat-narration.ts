/** Battle Chronicle for the Universal Combat Foundation.
 * Presentation only: the established round narrator (combat-round-narration) reads the
 * already-resolved foundation events, so wording, variation and the truthfulness rules are
 * the ones that shipped with the v0.5.1 fights. Nothing here changes a combat result, and the
 * story of a round depends only on the saved, ordered history (no randomness).
 */
import {ABILITIES,isAbilityId} from '@the-pall/game-core/combat-foundation';
import type {CombatEvent as FoundationEvent,CombatRoundStory,StoredCombatEvent} from '@the-pall/game-core/combat-foundation';
import {narrateCommittedRounds} from './combat-round-narration.js';
import type {NarrationState} from './combat-round-narration.js';
import type {StoryCombatEvent} from './combat-narration.js';

type Context={encounterId:string;enemyName:string;outcome:'victory'|'defeat'|'escaped'|null;endReason:string|null};
type MoveTarget=Extract<FoundationEvent,{kind:'move'}>['to'];

// Catalogue fixtures carry a "Fixture" prefix that is not part of how a weapon is named in prose.
const plain=(name:string|undefined)=>name?.replace(/^Fixture\s+/i,'').trim()||undefined;
// Saved events are trusted data, but an ability retired from the catalogue must not break the Chronicle.
const abilityLabel=(id:unknown)=>isAbilityId(id)?ABILITIES[id].label:null;
const MOVE_DETAIL:Record<MoveTarget,string>={closer:'close',farther:'back',cover:'cover',leave_cover:'leave_cover'};
const OUTCOME_CONDITION:Record<string,string>={surrendered:'surrender',withdrew:'withdraw'};

/** One Foundation event in the v0.5.1 narrator's vocabulary. Every fact is passed through; a few are
 * renamed or derived. The aim zone is left out: the two engines name zones differently and the
 * narrator writes from the struck body part, never from the aim zone. */
function toNarrated(e:FoundationEvent):StoryCombatEvent{
  const out:StoryCombatEvent={...e,zone:undefined};
  const weapon='weaponName' in e?plain(e.weaponName):undefined;
  if(weapon)out.weaponName=weapon;
  const instrument=weapon?{action:{instrument:{kind:'weapon' as const,name:weapon}}}:undefined;
  switch(e.kind){
    case 'damage':
      out.ability=abilityLabel(e.ability);
      if(instrument)out.narration=instrument;
      // The narrator reports a block only when Guard really reduced the blow.
      out.guarded=e.guardReduced>0;
      out.raw=e.damage+e.guardReduced;
      break;
    case 'miss':
      out.ability=abilityLabel(e.ability);
      if(instrument)out.narration=instrument;
      if(e.reason==='out_of_reach'&&e.automatic===true)out.reason='old_position';
      break;
    case 'technique':out.ability=abilityLabel(e.ability);break;
    case 'move':out.actionDetail=MOVE_DETAIL[e.to];break;
    // Bleeding damage is taken by the bleeder; the narrator would otherwise credit the other side.
    case 'bleed':out.target=e.actor;break;
    case 'wound':if('severity' in e)out.condition='injury';break;
    case 'outcome':out.condition=OUTCOME_CONDITION[e.reason]??e.reason;break;
  }
  return out;
}

/** Attach one round story to the last event of every round. Already-attached stories are kept. */
export function narrateFoundationHistory(history:readonly FoundationEvent[],context:Context):StoredCombatEvent[]{
  // Weapons come from each event's own `weaponName`; saves without it read without a weapon phrase
  // rather than guessing from whatever is held now.
  const unarmed={label:'',unarmed:true};
  const state:NarrationState={
    id:context.encounterId,foundation:true,
    player:{hp:context.outcome==='defeat'?0:1,weapon:unarmed},
    enemy:{name:context.enemyName,hp:context.outcome==='victory'&&context.endReason==='incapacitated'?0:1,weapon:unarmed},
    outcome:context.outcome==='victory'?'player_victory':context.outcome==='defeat'?'player_defeat'
      :context.outcome==='escaped'?'player_escaped':null,
  };
  const narrated=narrateCommittedRounds(history.map(toNarrated),state);
  return history.map((event,i)=>{
    const story:CombatRoundStory|undefined=narrated[i].roundStory;
    return story?{...event,roundStory:story}:{...event};
  });
}
