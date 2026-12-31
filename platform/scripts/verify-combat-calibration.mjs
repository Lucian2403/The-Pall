/** Read-only seeded whole-encounter comparison. The previous build is provided by CI. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '@the-pall/game-core/combat-foundation';
import * as legacy from '@the-pall/game-core/combat-v0.5.1';

const seeds=100,limit=150,seedOf=i=>Math.imul(i,2654435761)>>>0;
const add=(record,key)=>record[key]=(record[key]??0)+1;
const tally=()=>({rounds:0,actions:{},guardPairs:0,approaches:0,zones:{},outcomes:{},injuries:0,bleeds:0,
  afterRecovery:{},afterAttack:{},outOfRange:{}});
const note=(m,action,previous,history,unreachable)=>{
  add(m.actions,action.type);
  if(action.type==='guard'&&previous==='guard')m.guardPairs++;
  if((action.type==='reposition'&&action.to==='closer')||(action.type==='move'&&action.to==='close'))m.approaches++;
  if(action.zone)add(m.zones,action.zone);
  if(history.length>=2&&history.slice(-2).every(x=>x==='recover'))add(m.afterRecovery,action.type);
  if(history.length>=2&&history.slice(-2).every(x=>x==='attack'||x==='ability'||x==='technique'))add(m.afterAttack,action.type);
  if(unreachable)add(m.outOfRange,action.type);
};
function legacyRun(scene,policy){
  const m=tally();
  for(let i=1;i<=seeds;i++){
    let s=legacy.newEncounter(scene,{id:`cal-${scene}-${i}`,seed:seedOf(i)}),previous=null;
    for(let j=0;j<limit&&s.status==='active';j++){
      const a=s.intent;
      note(m,a,previous,s.lastPlayerActions,s.distance!=='contact');
      previous=a.type;
      const chosen=!legacy.canActAtFatigue(s.player,'attack')||s.player.stamina<10||policy==='recover twice'&&j%3!==2
        ?{type:'recover',mode:'breath'}:s.distance==='contact'?{type:'attack',zone:'torso'}:{type:'move',to:'close'};
      s=legacy.step(s,chosen,{requestId:'r'+j,expectedRevision:s.revision});
      m.rounds++;
      m.injuries+=s.events.filter(e=>e.kind==='wound'&&e.condition==='serious_wound').length;
      m.bleeds+=s.events.filter(e=>e.kind==='wound'&&e.condition==='bleed_started').length;
    }
    add(m.outcomes,s.outcome??'timeout');
  }
  return m;
}
function universalRun(C,template,policy,distance){
  const m=tally();
  for(let i=1;i<=seeds;i++){
    const enemy=C.instantiateNpc(template,seedOf(i));
    const player=C.instantiateNpc(template,seedOf(i));
    // Identical weapon family and stats on both sides; no extra progression or armour.
    player.definition={...player.definition,id:'player',kind:'player',name:'Player',maxHealth:50,maxStamina:100,maxComposure:100};
    player.armour=[];enemy.armour=[];
    let s=C.newEncounter({id:`cal-${template}-${distance}-${i}`,seed:seedOf(i),distance,player,enemy,practice:true});
    let previous=null,history=[];
    for(let j=0;j<limit&&s.status==='active';j++){
      const a=s.intent.action;
      assert.equal(C.legality(s,'enemy',a).ok,true);
      const noReach=!C.attackLegality(s,'enemy').ok;
      note(m,a,previous,history,noReach);previous=a.type;
      const legal=a=>C.legality(s,'player',a).ok;
      const w=C.weaponOf(s.player);
      let chosen;
      if(s.player.fatigue>=70||s.player.stamina<10||policy==='recover twice'&&j%3!==2)chosen={type:'recover',mode:'breath'};
      else if(legal({type:'attack',zone:'torso'}))chosen={type:'attack',zone:'torso'};
      else if(legal({type:'clear_malfunction'}))chosen={type:'clear_malfunction'};
      else if(w.profile.ranged&&legal({type:'reload'}))chosen={type:'reload'};
      else{
        const band=C.DISTANCES.indexOf(s.distance);
        const reachable=C.DISTANCES.map((d,k)=>({k,d})).filter(({d})=>C.reachGradeAt(w.profile,d)!=='none')
          .sort((a,b)=>Math.abs(a.k-band)-Math.abs(b.k-band));
        const to=reachable.length&&reachable[0].k>band?'farther':'closer';
        chosen=legal({type:'reposition',to})&&reachable.length&&reachable[0].k!==band
          ?{type:'reposition',to}:{type:'recover',mode:'breath'};
      }
      assert.equal(legal(chosen),true);
      history.push(chosen.type);history=history.slice(-4);
      s=C.step(s,chosen,{requestId:'r'+j,expectedRevision:s.revision});
      m.rounds++;
      m.injuries+=s.events.filter(e=>e.kind==='wound'&&e.severity).length;
      m.bleeds+=s.events.filter(e=>e.kind==='wound'&&e.condition==='bleed_started').length;
    }
    add(m.outcomes,s.outcome??'timeout');
  }
  return m;
}
const baseline=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2])).href):null;
for(const scene of ['flint','dogman','owler','silas'])for(const policy of ['attack','recover twice'])
  console.log('COMBAT_CALIBRATION '+JSON.stringify({engine:'v0.5.1',scene,policy,seeds,...legacyRun(scene,policy)}));
for(const [engine,C] of [['previous',baseline],['revised',current]])if(C)
  for(const template of ['practice-dagger','practice-club','practice-hammer','practice-revolver'])
    for(const distance of ['contact','close','near','far'])for(const policy of ['attack','recover twice'])
      console.log('COMBAT_CALIBRATION '+JSON.stringify({engine,template,distance,policy,seeds,...universalRun(C,template,policy,distance)}));
