import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,weapon,armour,dagger,baton,hammer,revolver} from './combat-foundation-fixtures.mjs';

const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const gun=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});
const BEHAVIOUR={thief:{experience:'novice',riskTolerance:.3,surrenderTendency:.9,guardPreference:.2,objective:'self_preservation'},
  intruder:{experience:'trained',riskTolerance:.7,surrenderTendency:.1,guardPreference:.3,objective:'duty'}};
const pick=s=>C.decideNpcAction(s,'enemy');
const strike=a=>a.type==='attack'||a.type==='ability';
const sample=(build,n=250)=>Array.from({length:n},(_,i)=>pick(build(i+1)));
const count=(actions,type)=>actions.filter(a=>a.type===type).length;

test('recent aggression and fighting styles affect defence, but repeated recovery invites pressure',()=>{
  const build=(seed,style,history,playerMomentum=0)=> {
    const s=make({seed,id:'style-'+seed,distance:'contact',playerWeapons:[weapon('pb',baton)],
      playerDef:{skills:{Melee:1}},enemyWeapons:[weapon('d',dagger)],enemyDef:{behaviour:style}});
    s.round=4;s.recentActions={player:history,enemy:[]};s.player.momentum=playerMomentum;
    return s;
  };
  const cautious={...BEHAVIOUR.thief,guardPreference:.75};
  const offensive={...BEHAVIOUR.intruder,guardPreference:.1};
  const repeated=sample(seed=>build(seed,cautious,['attack','attack']));
  const recovery=sample(seed=>build(seed,cautious,['recover','recover'],100));
  const pressing=sample(seed=>build(seed,offensive,['attack','attack']));
  assert.ok(count(repeated,'guard')>count(pressing,'guard')+50);
  assert.ok(count(repeated,'guard')>count(recovery,'guard')+50);
  assert.ok(recovery.filter(strike).length>200);
  assert.ok(count(repeated,'guard')>0&&repeated.some(strike));
  assert.ok(new Set(recovery.filter(strike).map(a=>a.zone)).size>1);
});

test('injured fighters can surrender, but a credible finishing attack prevents premature surrender',()=>{
  const build=(seed,playerHp)=>make({seed,distance:'contact',playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[weapon('d',dagger)],enemyDef:{behaviour:BEHAVIOUR.thief},
    enemyCurrent:{hp:9,stamina:60,injuries:[{zone:'arms',severity:'moderate',source:'blunt',round:1}]},
    playerCurrent:{hp:playerHp}});
  const near=sample(i=>build(i,7)),healthy=sample(i=>build(i,50));
  assert.equal(count(near,'yield')+count(near,'withdraw'),0);
  assert.ok(near.filter(strike).length>125);
  assert.ok(count(healthy,'yield')+count(healthy,'withdraw')>100);
});

test('equipment problems are resolved with legal actions rather than a permanent Guard',()=>{
  const build=(distance,alternative=true)=>make({distance,seed:5,playerWeapons:[weapon('pd',dagger)],
    enemyWeapons:[gun('r',6,{malfunction:true}),...(alternative?[weapon('b',baton)]:[])],
    enemyActive:'r',enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1}}});
  assert.deepEqual(pick(build('far')),{type:'clear_malfunction'});
  assert.deepEqual(pick(build('contact')),{type:'switch',weapon:'b'});
  assert.deepEqual(pick(build('contact',false)),{type:'clear_malfunction'});
  const empty=make({distance:'far',playerWeapons:[weapon('pd',dagger)],enemyWeapons:[gun('r',0)],enemyAmmo:ammo(6)});
  assert.deepEqual(pick(empty),{type:'reload'});
  // No ammunition, no alternative: move away or withdraw instead of guarding a recovery loop.
  for(const distance of ['contact','close','near','far']){
    const s=make({distance,playerWeapons:[gun('pr')],playerAmmo:ammo(0),
      enemyWeapons:[gun('r',0)],enemyAmmo:ammo(0)});
    s.recentActions={player:['recover','recover'],enemy:['guard','guard']};
    assert.ok(['reposition','withdraw','yield'].includes(pick(s).type));
  }
});

test('weapon switching evaluates legal zones of custom anatomy without assuming a torso',()=>{
  const anatomy={id:'custom',kind:'custom',zones:{shell:{label:'Shell',aimPenaltyPp:0,damageMultiplier:1,parts:['shell']}}};
  const s=make({distance:'near',playerDef:{anatomy},playerWeapons:[gun('pr')],
    enemyWeapons:[weapon('d',dagger),gun('weak',6),weapon('strong',{...revolver,damageMin:40,damageMax:40},
      {loaded:6,loadedAmmoType:'revolver_cartridge'})],enemyActive:'d',enemyAmmo:ammo(6)});
  assert.deepEqual(pick(s),{type:'switch',weapon:'strong'});
});

test('approach across unavailable melee bands, conserve Momentum and do not Guard without a threat',()=>{
  for(const distance of ['near','far']){
    const s=make({distance,seed:9,playerWeapons:[weapon('pb',baton)],
      enemyWeapons:[weapon('d',dagger)],enemyDef:{skills:{Melee:2}}});
    s.enemy.momentum=100;s.recentActions={player:['recover','recover'],enemy:[]};
    assert.ok(C.enumerateCandidates(s,'enemy').every(a=>!strike(a)));
    assert.deepEqual(pick(s),{type:'reposition',to:'closer'});
    s.intent.action=pick(s);
    const after=turn(s,{type:'recover',mode:'breath'});
    assert.equal(after.enemy.momentum,100);
    assert.ok(!after.events.some(e=>e.kind==='technique'&&e.actor==='enemy'));
  }
});

test('safe recovery, firearm distance and learned technique remain viable choices',()=>{
  const tired=sample(seed=>make({seed,distance:'near',playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[weapon('d',dagger)],enemyCurrent:{stamina:6}}));
  assert.ok(count(tired,'recover')>200);
  const ranged=sample(seed=>make({seed,distance:'close',playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[gun()],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1}}}));
  assert.ok(ranged.some(a=>a.type==='reposition'&&a.to==='farther'));
  const techniques=sample(seed=>{
    const s=make({seed,distance:'near',playerWeapons:[weapon('pb',baton)],
      enemyWeapons:[gun()],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1}}});
    s.enemy.momentum=30;return s;
  });
  assert.ok(techniques.filter(a=>a.type==='ability'&&a.ability==='steady_shot').length>150);
});

test('the NPC commits before the player selects and the committed action is independent of that selection',()=>{
  const s=make({distance:'close',seed:4,playerWeapons:[weapon('pb',baton)],enemyWeapons:[weapon('d',dagger)]});
  const committed=s.intent;
  assert.ok(committed&&committed.action);
  const a=turn(s,{type:'attack',zone:'torso'}),b=turn(s,{type:'guard'}),c=turn(s,{type:'recover',mode:'breath'});
  for(const t of [a,b,c])assert.equal(t.events.find(e=>e.kind==='intent').text,committed.tell);
  assert.deepEqual(C.decideNpcAction(s,'enemy'),committed.action);
});

test('decisions are deterministic, never mutate state and never choose an unavailable action',()=>{
  let checked=0;
  for(let i=1;i<=250;i++){
    const distance=['contact','close','near','far'][i%4];
    const s=make({distance,seed:i,playerWeapons:[i%2?gun('pr',i%7):weapon('pd',dagger)],playerAmmo:ammo(3),
      enemyWeapons:[gun('r',i%5,{malfunction:i%11===0}),weapon('b',baton)],enemyActive:i%3?'r':'b',enemyAmmo:ammo(i%4),
      enemyDef:{skills:{Pistols:i%3,Melee:i%2,Defense:i%4},behaviour:i%2?BEHAVIOUR.thief:BEHAVIOUR.intruder},
      enemyCurrent:{hp:1+(i*3)%50,stamina:(i*7)%101,composure:(i*13)%101,fatigue:(i*5)%80}});
    s.enemy.momentum=(i*9)%101;s.player.momentum=(i*17)%101;
    const frozen=JSON.stringify(s);
    const action=C.decideNpcAction(s,'enemy');
    assert.equal(JSON.stringify(s),frozen);
    assert.deepEqual(C.decideNpcAction(s,'enemy'),action);
    assert.equal(C.legality(s,'enemy',action).ok,true,JSON.stringify([i,action,C.legality(s,'enemy',action)]));
    checked++;
  }
  assert.equal(checked,250);
});


test('the NPC never creates equipment, ammunition or unlearned abilities',()=>{
  const s=make({distance:'near',seed:3,playerWeapons:[weapon('pb',baton)],enemyWeapons:[],
    enemyDef:{skills:{Pistols:5,Melee:5}}});
  s.enemy.momentum=100;
  for(const a of C.enumerateCandidates(s,'enemy'))
    assert.ok(!['switch','reload','clear_malfunction','ability'].includes(a.type));
});

test('an exhausted NPC follows the same fatigue lock as a player',()=>{
  const s=make({distance:'contact',seed:3,playerWeapons:[weapon('pb',baton)],enemyWeapons:[weapon('d',dagger)]});
  s.enemy.fatigue=100;
  assert.equal(C.decideNpcAction(s,'enemy').type,'recover');
});

test('observations survive serialization and vary across successive committed attacks',()=>{
  let s=make({distance:'contact',seed:9,playerWeapons:[weapon('pb',baton)],
    playerDef:{maxHealth:10000},enemyWeapons:[weapon('d',{...dagger,damageMin:1,damageMax:1})],
    enemyDef:{behaviour:{...BEHAVIOUR.intruder,guardPreference:0},maxStamina:1000}});
  const seen=new Set();
  for(let i=0;i<8;i++){
    assert.equal(s.intent.action.type,'attack');
    assert.doesNotMatch(s.intent.tell,/committed to/);
    if(i>0)assert.notEqual(s.intent.tell,s.recentObservations.at(-2));
    seen.add(s.intent.tell);
    const restored=JSON.parse(JSON.stringify(s));
    assert.deepEqual(C.combatView(restored).enemyIntent,C.combatView(s).enemyIntent);
    const action={type:'recover',mode:'breath'},opts={requestId:'observation-'+i,expectedRevision:s.revision};
    const next=C.step(s,action,opts);
    assert.deepEqual(JSON.parse(JSON.stringify(C.step(restored,action,opts))),JSON.parse(JSON.stringify(next)));
    assert.equal(next.events.find(e=>e.kind==='intent').text,s.intent.tell);
    s=next;
  }
  assert.ok(seen.size>=4);
  assert.deepEqual(s.recentActions.player,['recover','recover','recover','recover']);
  assert.equal(s.recentObservations.length,4);
});

test('cover entry and exit have different observations and public cues never expose actions',()=>{
  let entry;
  for(let seed=1;seed<=250&&!entry;seed++){
    const s=make({seed,distance:'near',terrain:{cover:true},playerWeapons:[gun('pr')],playerAmmo:ammo(6),
      enemyWeapons:[gun('r')],enemyAmmo:ammo(6),enemyDef:{behaviour:{...BEHAVIOUR.thief,guardPreference:0}}});
    if(s.intent.action.type==='reposition'&&s.intent.action.to==='cover')entry=s;
  }
  assert.ok(entry);
  assert.match(entry.intent.tell,/shelter|obstruction/);
  const saved=JSON.parse(JSON.stringify(entry));
  assert.deepEqual(C.combatView(saved).enemyIntent,C.combatView(entry).enemyIntent);
  entry.player.weapons[0].loaded=0;
  const after=turn(entry,{type:'recover',mode:'breath'});
  assert.equal(after.enemy.cover,true);
  assert.deepEqual(after.intent.action,{type:'reposition',to:'leave_cover'});
  assert.match(after.intent.tell,/leans out|exposed ground/);
  assert.notEqual(after.intent.tell,entry.intent.tell);
  assert.deepEqual(Object.keys(C.combatView(after).enemyIntent).sort(),['signal','tell']);
});
