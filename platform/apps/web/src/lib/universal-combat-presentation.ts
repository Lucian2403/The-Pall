import type {CombatFloatingFeedback} from './millhand-combat-feedback';
import type {CombatEventView} from './millhand-combat-model';
import type {CombatSfxCue} from './pall-audio';
import type {CombatEvent,CombatSnapshot,StoredCombatEvent} from '@the-pall/game-core/combat-foundation';

/** Presentation adapter for the Universal Combat Foundation.
 *
 * Sound and floating text are derived only from the events of ONE newly saved turn
 * (`revision === previous.revision + 1`). A page load, refresh, reconnect or an out-of-order
 * response therefore never replays history, and a failed request never produces a cue.
 * Nothing here changes a combat result; it reads what the engine has already resolved.
 */
export type TimedCue={cue:CombatSfxCue;delayMs:number};
/** Gap between consecutive beats so resolution order stays audible without overlap. */
export const BEAT_SPACING_MS=520;
const FOLLOW_UP_MS=110;

type Turn=Pick<CombatSnapshot,'revision'|'round'>;
type After=Pick<CombatSnapshot,'revision'|'turnEvents'|'status'>&{
  player:Pick<CombatSnapshot['player'],'stamina'>;enemy:Pick<CombatSnapshot['enemy'],'stamina'>};
type Before=Turn&Pick<CombatSnapshot,'status'>&{
  player:Pick<CombatSnapshot['player'],'stamina'>;enemy:Pick<CombatSnapshot['enemy'],'stamina'>};

export function newSavedEvents(previous:Turn,next:Pick<CombatSnapshot,'revision'|'turnEvents'>):CombatEvent[]{
  if(next.revision!==previous.revision+1)return [];
  return next.turnEvents.filter(e=>e.round===previous.round&&e.kind!=='intent');
}

export function cuesForSavedTurn(previous:Before,next:After,playerSex?:string):TimedCue[]{
  const events=newSavedEvents(previous,next);
  if(!events.length)return [];
  const beats:CombatSfxCue[][]=[];
  let heavyHits=0;
  for(const event of events){
    switch(event.kind){
      case 'damage':{
        const beat:CombatSfxCue[]=[];
        if(event.discharged)beat.push('gunshot');
        if(event.damage>0&&heavyHits<2){
          heavyHits++;
          beat.push('hit');
          if(event.target==='enemy'||(event.target==='player'&&playerSex==='Male'))beat.push('maleGrunt');
        }
        if(beat.length)beats.push(beat);
        break;
      }
      case 'miss':
        // A discharged round is heard whether or not it hits. A malfunction is a different event.
        if(event.discharged)beats.push(['gunshot']);
        break;
      case 'weapon':
        if(event.condition==='reload')beats.push(['reload']);
        else if(event.condition==='malfunction_cleared')beats.push(['clearMalfunction']);
        break;
      case 'wound':
        if(event.condition==='bandaged')beats.push(['bandage']);
        break;
      case 'guard':
        if(event.actor==='player')beats.push(['guard']);
        break;
      case 'move':
        if(event.actor==='player')beats.push(['reposition']);
        break;
    }
  }
  const low=(oldValue:number,newValue:number)=>oldValue>20&&newValue<=20;
  if(low(previous.enemy.stamina,next.enemy.stamina)||
     (playerSex==='Male'&&low(previous.player.stamina,next.player.stamina)))beats.push(['maleLowStamina']);
  if(previous.status==='active'&&next.status==='finished')beats.push(['fightFinished']);
  const cues:TimedCue[]=[];
  beats.forEach((beat,index)=>beat.forEach((cue,i)=>
    cues.push({cue,delayMs:index*BEAT_SPACING_MS+(i?FOLLOW_UP_MS:0)})));
  return cues;
}

/** Each cue plays exactly once. `play` and `later` are injectable so the timing can be tested. */
export function playCues(cues:readonly TimedCue[],play:(cue:CombatSfxCue)=>void,
  later:(run:()=>void,ms:number)=>unknown=(run,ms)=>setTimeout(run,ms)):void{
  for(const {cue,delayMs} of cues){
    if(delayMs<=0)play(cue);else later(()=>play(cue),delayMs);
  }
}

/** The saved history in the shape the existing Battle Chronicle reads: round, sentence, actor and round
 * story. The committed-intent line is not part of the Chronicle. */
export function chronicleEvents(events:readonly StoredCombatEvent[]):CombatEventView[]{
  return events.filter(e=>e.kind!=='intent').map(e=>({
    round:e.round,text:e.text,kind:e.kind,
    ...('actor' in e?{actor:e.actor}:{}),
    ...(e.roundStory?{roundStory:e.roundStory}:{}),
  }));
}

/** Actual damage from the saved event, floated over the target; a miss floats over the target too. */
export function floatingForSavedTurn(previous:Turn,next:Pick<CombatSnapshot,'revision'|'turnEvents'>):CombatFloatingFeedback[]{
  const latest=new Map<'player'|'enemy',CombatFloatingFeedback>();
  newSavedEvents(previous,next).forEach((event,index)=>{
    let target:'player'|'enemy';let kind:'hit'|'miss';let label:string;
    if(event.kind==='damage'&&event.damage>0){
      target=event.target;kind='hit';label='−'+String(event.damage);
    }else if(event.kind==='miss'){
      target=event.actor==='player'?'enemy':'player';kind='miss';label='Miss';
    }else return;
    latest.set(target,{id:`${next.revision}:${index}:${target}`,target,kind,label});
  });
  return [...latest.values()];
}
