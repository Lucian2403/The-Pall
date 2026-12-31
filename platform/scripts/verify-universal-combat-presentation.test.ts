import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {instantiateNpc,newEncounter,step} from '@the-pall/game-core/combat-foundation';
import {narrateFoundationHistory} from '../apps/api/src/universal-combat-narration.ts';
import {BEAT_SPACING_MS,chronicleEvents,cuesForSavedTurn,floatingForSavedTurn,newSavedEvents,playCues} from '../apps/web/src/lib/universal-combat-presentation.ts';
import {combatRoundResults} from '../apps/web/src/lib/millhand-combat-chronicle.ts';
import {ITEM_ART} from '../apps/web/src/lib/inventory-types.ts';

const root=resolve(import.meta.dirname,'..');
const read=(path:string)=>readFileSync(resolve(root,path),'utf8');

/** A real engine fight: revolver player against the baton opponent, with every foundation action category. */
function fight(script:{type:string;[key:string]:unknown}[],seed=99){
  const player=instantiateNpc('practice-revolver',3);
  player.definition={...player.definition,id:'p',name:'Player',kind:'player'};
  player.weapons[0].loaded=2;
  let state=newEncounter({id:'x',seed,distance:'contact',player,enemy:instantiateNpc('practice-club',5)});
  const history=[...state.events];
  const turns:{previous:typeof state;next:typeof state;action:unknown}[]=[];
  let n=0;
  for(const action of script){
    if(state.status!=='active')break;
    const previous=state;
    try{state=step(state,action as never,{requestId:'r'+(++n),expectedRevision:state.revision});}catch{continue;}
    history.push(...state.events);
    turns.push({previous,next:state,action});
  }
  return {state,history,turns};
}
const names=(s:ReturnType<typeof fight>['state'])=>({encounterId:s.id,enemyName:s.enemy.definition.name,outcome:s.outcome,endReason:s.endReason});
const script=[{type:'attack',zone:'torso'},{type:'attack',zone:'torso'},{type:'reload'},{type:'guard'},
  {type:'attack',zone:'torso'},{type:'reposition',to:'farther'},{type:'attack',zone:'torso'},{type:'attack',zone:'torso'}];

test('the Battle Chronicle reuses the established round narrator: every round has one story, in the authored style',()=>{
  const {state,history}=fight(script);
  const out=narrateFoundationHistory(history,names(state));
  const rounds=[...new Set(history.filter(e=>e.kind!=='intent').map(e=>e.round))];
  const stories=out.filter(e=>e.roundStory);
  assert.equal(stories.length,rounds.length);
  for(const e of stories){
    assert.equal(e.roundStory!.version,3);
    assert.equal(e.roundStory!.encounterId,state.id,'every story names its own encounter');
    assert.ok(e.roundStory!.line.length>10);
    assert.ok(!/Fixture/.test(e.roundStory!.line),'catalogue prefixes are not prose');
    assert.ok(!/\bHealth\b/.test(e.roundStory!.line),'numbers belong to the compact results line, not the story');
  }
  // The original events are preserved untouched alongside the stories.
  assert.deepEqual(out.map(({roundStory:_,...e})=>e),history);
});

test('Chronicle displays damage and blocked damage to at most two decimals, without altering raw events',()=>{
  const history=[{round:1,text:'',kind:'damage',actor:'enemy',target:'player',damage:3.1251,guardReduced:2.250000000000001,ability:null}];
  const ctx={encounterId:'precision',enemyName:'Raider',outcome:null,endReason:null};
  const out=narrateFoundationHistory(history as never,ctx);
  assert.equal(out[0].roundStory?.detail,'3.13 damage to you · 2.25 blocked');
  assert.deepEqual(out.map(({roundStory:_,...e})=>e),history);
  assert.equal(combatRoundResults({main:'You guard.',detail:'3.1251 damage to you · 2.250000000000001 blocked · 5.00 Stamina',tactical:[]}),
    '3.13 damage to you · 2.25 blocked · 5 Stamina');
});

test('narration is truthful: each claim is backed by a resolved event of that round',()=>{
  for(const seed of [3,11,42,77,99,123]){
    const {state,history}=fight([...script,{type:'attack',zone:'head'},{type:'attack',zone:'torso'}],seed);
    const out=narrateFoundationHistory(history,names(state));
    for(const e of out.filter(x=>x.roundStory)){
      const line=e.roundStory!.line;
      const round=history.filter(x=>x.round===e.round);
      const has=(test:(x:typeof history[number])=>boolean)=>round.some(test);
      if(/\breload/i.test(line))assert.ok(has(x=>x.kind==='weapon'&&x.condition==='reload'),`reload claim, round ${e.round}: ${line}`);
      if(/malfunction/i.test(line))assert.ok(has(x=>x.condition==='malfunction'||x.condition==='malfunction_cleared'),line);
      if(/block part of the blow/.test(line))assert.ok(has(x=>x.kind==='damage'&&Number(x.guardReduced)>0),line);
      if(/\bguards?\b/.test(line)&&!/block/.test(line))assert.ok(has(x=>x.kind==='guard'),line);
      if(/bleed/i.test(line))assert.ok(has(x=>x.condition==='bleed_started'),line);
      if(/\bsteps? back|moves? closer|out of cover|behind cover/.test(line))assert.ok(has(x=>x.kind==='move'),line);
      if(/You win|You lose|You get away/.test(line))assert.ok(has(x=>x.kind==='outcome'),line);
    }
  }
});

test('narration is deterministic, never rewrites earlier rounds, and varies repeated actions',()=>{
  const {state,history}=fight(script);
  const a=narrateFoundationHistory(history,names(state)),b=narrateFoundationHistory(history,names(state));
  assert.deepEqual(a,b);
  // A prefix of the history (the fight as it stood earlier) yields the same stories for the same rounds.
  const cut=history.findIndex(e=>e.round===4);
  const early=narrateFoundationHistory(history.slice(0,cut),{encounterId:state.id,enemyName:state.enemy.definition.name,outcome:null,endReason:null});
  const full=a.filter(e=>e.roundStory&&e.round<4).map(e=>e.roundStory!.line);
  assert.deepEqual(early.filter(e=>e.roundStory).map(e=>e.roundStory!.line),full);
  // Variation: the same action repeated reads differently ("again", "another hit", ...).
  const lines=a.filter(e=>e.roundStory).map(e=>e.roundStory!.line);
  assert.ok(new Set(lines).size===lines.length,'no two rounds are worded identically: '+JSON.stringify(lines));
  assert.ok(lines.some(l=>/again|another|still/.test(l)),lines.join('\n'));
});

test('the Battle Chronicle reads each saved event as round, sentence, actor and round story, without the intent line',()=>{
  const {state,history}=fight(script);
  const stored=narrateFoundationHistory(history,names(state));
  const shown=chronicleEvents(stored);
  const kept=stored.filter(e=>e.kind!=='intent');
  assert.equal(shown.length,kept.length);
  shown.forEach((e,i)=>{
    assert.deepEqual([e.round,e.text,e.kind],[kept[i].round,kept[i].text,kept[i].kind]);
    assert.deepEqual(Object.keys(e).filter(k=>!['round','text','kind','actor','roundStory'].includes(k)),[]);
    assert.equal(e.roundStory,kept[i].roundStory);
  });
  assert.ok(shown.some(e=>e.roundStory));
});

test('saves from before weapon names were recorded still narrate, without guessing a weapon',()=>{
  const ctx={encounterId:'enc-raider',enemyName:'Raider',outcome:null,endReason:null};
  const out=narrateFoundationHistory([
    {round:1,text:'',kind:'damage',actor:'player',target:'enemy',damage:5,guardReduced:0,ability:null,hitPart:'chest'},
    {round:1,text:'',kind:'damage',actor:'enemy',target:'player',damage:5,guardReduced:0,ability:null},
  ] as never,ctx);
  const line=out.find(e=>e.roundStory)!.roundStory!.line;
  assert.match(line,/^You hit Raider in the chest/);
  assert.ok(!/ with (a|an|your) /.test(line),line);
});

test('new foundation actions are narrated plainly: reload, malfunction, clearing and binding a wound',()=>{
  const ctx={encounterId:'enc-raider',enemyName:'Raider',outcome:null,endReason:null};
  const one=(events:{kind:string;[k:string]:unknown}[])=>narrateFoundationHistory(
    events.map(e=>({round:1,text:'',...e})) as never,ctx).find(e=>e.roundStory)!.roundStory!.line;
  assert.equal(one([{kind:'weapon',actor:'player',condition:'reload',weaponName:'Fixture Revolver'}]),'You reload your Revolver.');
  assert.equal(one([{kind:'weapon',actor:'player',condition:'malfunction',weaponName:'Revolver'}]),'Your Revolver malfunctions. No shot is fired.');
  assert.equal(one([{kind:'weapon',actor:'player',condition:'malfunction_cleared',weaponName:'Revolver'}]),'You clear the malfunction in your Revolver.');
  assert.equal(one([{kind:'wound',actor:'player',condition:'bandaged'}]),'You bind a bleeding wound.');
  // A committed attack at a target that has moved away is an attack on the place they stood, never a hit.
  const line=one([{kind:'move',actor:'player',to:'farther'},{kind:'miss',actor:'enemy',reason:'out_of_reach',automatic:true,weaponName:'Baton'}]);
  assert.match(line,/attacks the place you were, but misses/);
  assert.equal(one([{kind:'miss',actor:'player',reason:'attack_roll',ability:'steady_shot',weaponName:'Revolver'}]),
    'You use Steady Shot but miss Raider.');
  const bleed=narrateFoundationHistory([{round:1,text:'',kind:'bleed',actor:'player',damage:2}] as never,ctx)
    .find(e=>e.roundStory);
  assert.equal(bleed?.roundStory?.detail,'2 bleeding damage to you');
});

const base={revision:3,round:2,status:'active' as const,player:{stamina:50},enemy:{stamina:50}};
const next=(events:object[],extra:object={})=>({...base,revision:4,turnEvents:events.map(e=>({round:2,text:'',...e})),...extra}) as never;

test('sound: one cue per resolved event, in resolution order, with no gunshot for a malfunction',()=>{
  const cues=(events:object[],extra={})=>cuesForSavedTurn(base as never,next(events,extra),'Female').map(c=>c.cue);
  assert.deepEqual(cues([{kind:'weapon',actor:'player',condition:'reload'}]),['reload']);
  assert.deepEqual(cues([{kind:'weapon',actor:'player',condition:'malfunction_cleared'}]),['clearMalfunction']);
  assert.deepEqual(cues([{kind:'wound',actor:'player',condition:'bandaged'}]),['bandage']);
  assert.deepEqual(cues([{kind:'weapon',actor:'enemy',condition:'reload'}]),['reload']);       // NPC actions too
  assert.deepEqual(cues([{kind:'weapon',actor:'player',condition:'malfunction',chancePp:5}]),[]);  // no gunshot, no click
  assert.deepEqual(cues([{kind:'damage',actor:'player',target:'enemy',damage:9,discharged:true}]),['gunshot','hit','maleGrunt']);
  assert.deepEqual(cues([{kind:'miss',actor:'enemy',reason:'attack_roll',discharged:true}]),['gunshot']);
  assert.deepEqual(cues([{kind:'miss',actor:'player',reason:'attack_roll'}]),[]);              // a melee miss is silent, as before
  assert.deepEqual(cues([{kind:'move',actor:'player'},{kind:'damage',actor:'enemy',target:'player',damage:4}]),['reposition','hit']);
  assert.deepEqual(cues([{kind:'outcome',outcome:'victory'}],{status:'finished'}),['fightFinished']);
  // Order and spacing follow resolution order.
  const timed=cuesForSavedTurn(base as never,next([{kind:'weapon',actor:'enemy',condition:'reload'},{kind:'wound',actor:'player',condition:'bandaged'}]));
  assert.deepEqual(timed,[{cue:'reload',delayMs:0},{cue:'bandage',delayMs:BEAT_SPACING_MS}]);
});

test('sound and floating text never replay history: only the next saved revision of the same round contributes',()=>{
  const events=[{kind:'weapon',actor:'player',condition:'reload'}];
  const stale={...base,revision:3,turnEvents:events.map(e=>({round:2,text:'',...e}))} as never;
  assert.deepEqual(cuesForSavedTurn(base as never,stale),[]);                 // same revision (refresh / reconnect)
  assert.deepEqual(cuesForSavedTurn({...base,revision:1} as never,next(events)),[]);   // skipped revisions
  assert.deepEqual(cuesForSavedTurn({...base,round:1} as never,next(events)),[]);      // events of another round
  assert.deepEqual(newSavedEvents(base as never,stale),[]);
  assert.deepEqual(floatingForSavedTurn(base as never,stale),[]);
  const floats=floatingForSavedTurn(base as never,next([{kind:'damage',target:'enemy',damage:7},{kind:'miss',actor:'enemy'}]));
  assert.deepEqual(floats.map(f=>[f.target,f.label]),[['enemy','−7'],['player','Miss']]);
  // playCues plays each cue exactly once, later ones through the scheduler.
  const played:string[]=[],queued:{ms:number;run:()=>void}[]=[];
  playCues([{cue:'reload',delayMs:0},{cue:'bandage',delayMs:500}],c=>played.push(c),(run,ms)=>queued.push({ms,run}));
  assert.deepEqual(played,['reload']);assert.equal(queued.length,1);
  queued[0].run();assert.deepEqual(played,['reload','bandage']);
});

test('the supplied artwork and sounds are registered in the permanent locations, once',()=>{
  const art={fixture_revolver:'ItemEq_Revolver',fixture_cartridge:'ItemEq_RevolverAmmo',fixture_coat:'ItemEq_BasicCoat',
    fixture_boots:'ItemEq_Boots',fixture_dagger:'ItemEq_Dagger',fixture_baton:'ItemEq_GuardBaton',fixture_bandage:'ItemCons_Bandage'};
  for(const [code,name] of Object.entries(art)){
    assert.equal(ITEM_ART[code],`/items/${name}.webp`);
    const file=resolve(root,'apps/web/static/items',name+'.webp');
    assert.ok(existsSync(file),file);
    const head=readFileSync(file).subarray(0,16);
    assert.equal(head.subarray(0,4).toString(),'RIFF');assert.equal(head.subarray(8,12).toString(),'WEBP');
  }
  const audio=read('apps/web/src/lib/pall-audio.ts');
  for(const file of ['revolver-reload','bandage-apply','empty-revolver','gun-shot','revolver-clear-malfunction']){
    assert.ok(existsSync(resolve(root,'apps/web/static/audio/the-pall/combat',file+'.mp3')),file);
    assert.equal(audio.split(`'combat/${file}.mp3'`).length-1,2,file+' is predecoded and played through the central module');
  }
  // Existing combat sounds stay registered.
  for(const file of ['hit-01','male-grunt-01','guard','reposition','fight-finished','male-low-stamina'])
    assert.ok(audio.includes(`combat/${file}.mp3`),file);
});

test('the combat page claims SFX once, plays only saved turns and never submits an empty-firearm click',()=>{
  const page=read('apps/web/src/routes/characters/[id]/combat/+page.svelte');
  assert.ok(page.includes('claimCombatSfx()'));
  assert.ok(page.includes('cuesForSavedTurn(previous,result'));
  assert.ok(page.lastIndexOf('cuesForSavedTurn')>page.indexOf('if(response.ok)'),'cues run only after a successful save');
  const scene=read('apps/web/src/lib/UniversalCombatScene.svelte');
  assert.match(scene,/if\(selectedCode==='empty'\)playCombatSfx\('emptyFirearm'\);\s*return;/);
  assert.ok(scene.indexOf("playCombatSfx('emptyFirearm')")<scene.indexOf('void perform(selectedAction)'));
});

test('practice restart refreshes Health, preserves pending recovery and discards previous encounter presentation',()=>{
  const page=read('apps/web/src/routes/characters/[id]/combat/+page.svelte');
  assert.doesNotMatch(page,/\bloadHealth\s*\(/);
  const restart=page.slice(page.indexOf('async function restartPractice()'),page.indexOf('async function startPractice()'));
  assert.match(restart,/battle\?\.status!=='finished'\|\|battle\.recovery\.state==='pending'/);
  assert.ok(restart.indexOf('await refreshCharacter()')<restart.indexOf("status='idle'"));
  assert.match(restart,/feedback=\[\];retryId=null;retrySignature=null/);
  assert.match(restart,/battle=null;status='idle'/);
  assert.match(page,/dev&&battle\.status==='finished'&&battle\.recovery\.state!=='pending'/);
  assert.match(page,/onclick=\{restartPractice\}/);
  assert.match(page,/disabled=\{pending\|\|health\?\.ok===false\}/);
  assert.match(page,/if\(battle\?\.id===previous\.id\)playCombatSfx\(cue\)/);
});
