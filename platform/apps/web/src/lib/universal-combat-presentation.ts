import type {CombatFloatingFeedback} from './millhand-combat-feedback';
import type {CombatSfxCue} from './pall-audio';
import type {CombatEventData,FoundationCombatView} from './universal-combat-model';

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

type Turn=Pick<FoundationCombatView,'revision'|'round'>;
type After=Pick<FoundationCombatView,'revision'|'turnEvents'|'status'>&{
  player:Pick<FoundationCombatView['player'],'stamina'>;enemy:Pick<FoundationCombatView['enemy'],'stamina'>};
type Before=Turn&Pick<FoundationCombatView,'status'>&{
  player:Pick<FoundationCombatView['player'],'stamina'>;enemy:Pick<FoundationCombatView['enemy'],'stamina'>};

export function newSavedEvents(previous:Turn,next:Pick<FoundationCombatView,'revision'|'turnEvents'>):CombatEventData[]{
  if(next.revision!==previous.revision+1)return [];
  return next.turnEvents.filter(e=>e.round===previous.round&&e.kind!=='intent');
}

export function cuesForSavedTurn(previous:Before,next:After,playerSex?:string):TimedCue[]{
  const events=newSavedEvents(previous,next);
  if(!events.length)return [];
  const beats:CombatSfxCue[][]=[];
  let heavyHits=0;
  for(const event of events){
    const actor=event.actor as string|undefined;
    switch(event.kind){
      case 'damage':{
        const beat:CombatSfxCue[]=[];
        if(event.discharged===true)beat.push('gunshot');
        if(Number(event.damage)>0&&heavyHits<2){
          heavyHits++;
          beat.push('hit');
          if(event.target==='enemy'||(event.target==='player'&&playerSex==='Male'))beat.push('maleGrunt');
        }
        if(beat.length)beats.push(beat);
        break;
      }
      case 'miss':
        // A discharged round is heard whether or not it hits. A malfunction is a different event.
        if(event.discharged===true)beats.push(['gunshot']);
        break;
      case 'weapon':
        if(event.condition==='reload')beats.push(['reload']);
        else if(event.condition==='malfunction_cleared')beats.push(['clearMalfunction']);
        break;
      case 'wound':
        if(event.condition==='bandaged')beats.push(['bandage']);
        break;
      case 'guard':
        if(actor==='player')beats.push(['guard']);
        break;
      case 'move':
        if(actor==='player')beats.push(['reposition']);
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

/** Actual damage from the saved event, floated over the target; a miss floats over the target too. */
export function floatingForSavedTurn(previous:Turn,next:Pick<FoundationCombatView,'revision'|'turnEvents'>):CombatFloatingFeedback[]{
  const latest=new Map<'player'|'enemy',CombatFloatingFeedback>();
  newSavedEvents(previous,next).forEach((event,index)=>{
    let target:'player'|'enemy'|undefined;let kind:'hit'|'miss';let label:string;
    if(event.kind==='damage'&&(event.target==='player'||event.target==='enemy')&&Number(event.damage)>0){
      target=event.target;kind='hit';label='−'+String(event.damage);
    }else if(event.kind==='miss'&&(event.actor==='player'||event.actor==='enemy')){
      target=event.actor==='player'?'enemy':'player';kind='miss';label='Miss';
    }else return;
    latest.set(target,{id:`${next.revision}:${index}:${target}`,target,kind,label});
  });
  return [...latest.values()];
}
