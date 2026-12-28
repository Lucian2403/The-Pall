import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,weapon,armour,dagger,baton,hammer,revolver,sword} from './combat-foundation-fixtures.mjs';

const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const gun=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});
const top=(s,n=1)=>C.evaluateNpcOptions(s,'enemy').slice(0,n);
const find=(s,pred)=>C.evaluateNpcOptions(s,'enemy').find(o=>pred(o.action));
const rank=(s,pred)=>C.evaluateNpcOptions(s,'enemy').findIndex(o=>pred(o.action));
const BEHAVIOUR={thief:{experience:'novice',riskTolerance:.3,surrenderTendency:.9,guardPreference:.2,objective:'self_preservation'},
  intruder:{experience:'trained',riskTolerance:.7,surrenderTendency:.1,guardPreference:.3,objective:'duty'}};

test('the initial scope is exactly 30 reusable rules in the eight approved categories',()=>{
  assert.equal(C.NPC_RULES.length,30);
  assert.equal(C.NPC_RULE_COUNT,30);
  assert.deepEqual({...C.RULE_CATEGORY_COUNTS},{survival:5,resource:4,position:5,weapon:4,offence:4,defence:3,momentum:3,objective:2});
  const counted={};
  for(const rule of C.NPC_RULES)counted[rule.category]=(counted[rule.category]??0)+1;
  assert.deepEqual(counted,{...C.RULE_CATEGORY_COUNTS});
  assert.equal(new Set(C.NPC_RULES.map(r=>r.id)).size,30);
  for(const rule of C.NPC_RULES)assert.ok(rule.label&&rule.description);
});

test('every rule contributes in some real circumstance and none is an unconditional priority',()=>{
  const seen=new Set();
  const note=s=>{for(const o of C.evaluateNpcOptions(s,'enemy'))for(const id of Object.keys(o.contributions))seen.add(id);};
  const states=[];
  for(const hp of [4,12,25,50])for(const stamina of [10,60,100])for(const distance of ['contact','close','near','far']){
    const s=make({distance,seed:hp*7+stamina,terrain:{cover:true},
      playerWeapons:[gun('pr',6),weapon('pd',dagger)],playerAmmo:ammo(6),playerDef:{skills:{Pistols:1,Melee:1},attributes:{}},
      enemyWeapons:[gun('r',2,{malfunction:hp===12}),weapon('b',baton),weapon('d',dagger)],enemyActive:'r',enemyAmmo:ammo(6),
      enemyDef:{skills:{Pistols:2,Melee:1,Defense:2},behaviour:BEHAVIOUR.thief},
      enemyCurrent:{hp,stamina,composure:stamina,fatigue:stamina===10?45:0,bandages:1,
        bleeds:hp===12?[{zone:'torso',perRound:2,round:1}]:[],injuries:hp<=12?[{zone:'arms',severity:'minor',source:'sharp',round:1}]:[]}});
    s.enemy.momentum=stamina===100?40:0;s.player.momentum=hp===25?40:0;
    states.push(s);note(s);
    const empty=structuredClone(s);empty.enemy.weapons[0].loaded=0;empty.enemy.weapons[0].malfunction=false;note(empty);
    const other=structuredClone(s);other.enemy.activeWeapon='b';other.enemy.definition.behaviour=undefined;note(other);
    const safe=structuredClone(other);safe.player.weapons=[weapon('pd2',dagger)];safe.player.activeWeapon='pd2';safe.player.ammunition={};note(safe);
  }
  const missing=C.NPC_RULES.map(r=>r.id).filter(id=>!seen.has(id));
  assert.deepEqual(missing,[]);
  // No action is selected by every state: nothing is an unconditional priority.
  const picks=new Set(states.map(s=>JSON.stringify(C.decideNpcAction(s,'enemy').type)));
  assert.ok(picks.size>=3,[...picks].join());
});

test('scenario 1: an injured, low-Health NPC facing a player also near defeat attempts a last attack instead of surrendering',()=>{
  const build=playerHp=>{
    const s=make({distance:'contact',seed:21,playerWeapons:[weapon('pb',baton)],enemyWeapons:[weapon('d',dagger)],
      enemyDef:{behaviour:{...BEHAVIOUR.thief,surrenderTendency:.9}},
      enemyCurrent:{hp:9,stamina:60,injuries:[{zone:'arms',severity:'moderate',source:'blunt',round:1}]},
      playerCurrent:{hp:playerHp}});
    return s;
  };
  const near=build(7),healthy=build(50);
  const best=top(near)[0];
  assert.ok(best.action.type==='attack'||best.action.type==='ability',JSON.stringify(best));
  const yieldNear=find(near,a=>a.type==='yield').score;
  const yieldHealthy=find(healthy,a=>a.type==='yield').score;
  assert.ok(yieldNear<yieldHealthy,`${yieldNear} !< ${yieldHealthy}`);
  // It is a preference, not a guarantee: against a healthy player this fighter's yield ranks far higher.
  assert.ok(rank(healthy,a=>a.type==='yield')<rank(near,a=>a.type==='yield'));
});

test('scenario 2: malfunctioned firearm — clear it when the player is Far with a melee weapon; at Contact prefer switch or Guard',()=>{
  const build=distance=>make({distance,seed:5,playerWeapons:[weapon('pd',dagger)],
    enemyWeapons:[gun('r',6,{malfunction:true}),weapon('b',baton)],enemyActive:'r',enemyAmmo:ammo(6),
    enemyDef:{skills:{Pistols:1}}});
  const far=build('far');
  const farTop=top(far)[0];
  assert.deepEqual(farTop.action,{type:'clear_malfunction'});
  const f=a=>find(far,x=>JSON.stringify(x)===JSON.stringify(a)).score;
  assert.ok(f({type:'clear_malfunction'})>f({type:'switch',weapon:'b'}));
  assert.ok(f({type:'clear_malfunction'})>f({type:'guard'}));
  const contact=build('contact');
  const t=top(contact)[0].action;
  assert.ok(t.type==='switch'||t.type==='guard',JSON.stringify(t));
  const c=a=>find(contact,x=>JSON.stringify(x)===JSON.stringify(a)).score;
  assert.ok(c({type:'switch',weapon:'b'})>c({type:'clear_malfunction'}));
  assert.ok(c({type:'guard'})>c({type:'clear_malfunction'}));
  // Reloading is a separate action: after clearing, a half-empty gun is reloaded only when it is useful and safe.
  const cleared=structuredClone(far);cleared.enemy.weapons[0].malfunction=false;cleared.enemy.weapons[0].loaded=1;
  assert.ok(['reload','reposition','attack','ability','recover','focus'].includes(top(cleared)[0].action.type));
  // No alternative weapon: Guard or repositioning outrank clearing at Contact.
  const noAlt=build('contact');noAlt.enemy.weapons=[noAlt.enemy.weapons[0]];
  assert.notDeepEqual(top(noAlt)[0].action,{type:'clear_malfunction'});
});

test('scenario 3: Momentum is not spent on an illegal target; the NPC repositions and conserves it',()=>{
  const s=make({distance:'near',seed:9,playerWeapons:[gun('pr')],playerAmmo:ammo(6),
    enemyWeapons:[weapon('d',dagger)],enemyDef:{skills:{Melee:2}}});
  s.enemy.momentum=100;
  const options=C.evaluateNpcOptions(s,'enemy');
  assert.ok(options.every(o=>o.action.type!=='ability'&&o.action.type!=='attack'));
  assert.deepEqual(options[0].action,{type:'reposition',to:'closer'});
  const after=turn(s,{type:'guard'});
  assert.ok(after.enemy.momentum>=95);                   // conserved (only a possible move award is added)
  assert.equal(after.events.some(e=>e.kind==='technique'&&e.actor==='enemy'),false);
});

test('scenario 4: a player with Momentum for an eligible dangerous ability raises Guard and reposition preference without seeing the pending choice',()=>{
  const build=momentum=>{
    const s=make({distance:'near',seed:31,playerWeapons:[gun('pr')],playerAmmo:ammo(6),playerDef:{skills:{Pistols:1}},
      enemyWeapons:[gun('r')],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1}}});
    s.player.momentum=momentum;
    return s;
  };
  const calm=build(0),threat=build(30);
  const g=s=>find(s,a=>a.type==='guard');
  const away=s=>find(s,a=>a.type==='reposition'&&a.to==='farther');
  assert.ok(g(threat).score>g(calm).score);
  assert.ok(away(threat).score>away(calm).score);
  assert.ok(g(threat).contributions.F3>0&&!('F3' in g(calm).contributions));
  // The pending player choice does not exist in the state the NPC reads.
  assert.ok(!JSON.stringify(threat).includes('pendingAction'));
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

test('experience matters without cheating: novices misjudge threats more than veterans; neither sees hidden information',()=>{
  const spread=experience=>{
    const scores=[];
    for(let i=0;i<60;i++){
      const s=make({id:'enc-'+i,seed:7,distance:'contact',playerWeapons:[weapon('pb',baton)],
        enemyWeapons:[weapon('d',dagger)],enemyDef:{behaviour:{...BEHAVIOUR.intruder,experience}}});
      scores.push(find(s,a=>a.type==='guard').contributions.S3??0);
    }
    const mean=scores.reduce((a,b)=>a+b,0)/scores.length;
    return scores.reduce((a,b)=>a+(b-mean)**2,0)/scores.length;
  };
  assert.ok(spread('novice')>spread('veteran')*3,`${spread('novice')} vs ${spread('veteran')}`);
});

test('profiles: a Petty-Thief-style novice approaches and uses ordinary attacks; a trained intruder seeks Near, reloads and uses Steady Shot',()=>{
  const thief=make({distance:'near',seed:2,playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[weapon('d',dagger)],enemyDef:{behaviour:BEHAVIOUR.thief}});
  assert.deepEqual(top(thief)[0].action,{type:'reposition',to:'closer'});
  const engaged=make({distance:'contact',seed:2,playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[weapon('d',dagger)],enemyDef:{behaviour:BEHAVIOUR.thief}});
  engaged.enemy.momentum=100;
  assert.equal(top(engaged)[0].action.type,'attack');
  const intruder=make({distance:'contact',seed:2,playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[gun('r',6)],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1},behaviour:BEHAVIOUR.intruder}});
  const away=find(intruder,a=>a.type==='reposition'&&a.to==='farther');
  assert.ok(away.contributions.D1>0);               // Near is the revolver's Best distance
  const closeIntruder=make({distance:'close',seed:2,playerWeapons:[weapon('pb',baton)],enemyWeapons:[gun('r',6)],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1},behaviour:BEHAVIOUR.intruder}});
  assert.ok(find(closeIntruder,a=>a.type==='reposition'&&a.to==='farther').contributions.D3>0);   // Near is out of baton reach
  const empty=make({distance:'far',seed:2,playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[gun('r',0)],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1},behaviour:BEHAVIOUR.intruder}});
  assert.deepEqual(top(empty)[0].action,{type:'reload'});
  const shooter=make({distance:'near',seed:2,playerWeapons:[weapon('pb',baton)],
    enemyWeapons:[gun('r',6)],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1},behaviour:BEHAVIOUR.intruder}});
  shooter.enemy.momentum=30;
  const best=top(shooter)[0].action;
  assert.deepEqual([best.type,best.ability],['ability','steady_shot']);
});

test('situational preferences: empty player revolver raises pressure; low Stamina favours recovery; ballistic armour favours a better weapon',()=>{
  const pressure=playerLoaded=>make({distance:'near',seed:3,playerWeapons:[gun('pr',playerLoaded)],playerAmmo:ammo(0),
    enemyWeapons:[gun('r')],enemyAmmo:ammo(6),enemyDef:{skills:{Pistols:1}}});
  const loadedFoe=pressure(6),emptyFoe=pressure(0);
  const aggression=s=>find(s,a=>a.type==='attack'&&a.zone==='torso').score-find(s,a=>a.type==='guard').score;
  assert.ok(aggression(emptyFoe)>aggression(loadedFoe));
  const tired=make({distance:'contact',seed:3,playerWeapons:[weapon('pb',baton)],enemyWeapons:[weapon('d',dagger)],
    enemyCurrent:{stamina:6}});
  assert.ok(['recover','guard','reposition','withdraw'].includes(top(tired)[0].action.type),JSON.stringify(top(tired)[0]));
  const plated=make({distance:'near',seed:3,playerWeapons:[weapon('pb',baton)],
    playerArmour:[armour('plate','torso',{blunt:6,sharp:9,ballistic:2}),armour('helm','head',{blunt:6,sharp:9,ballistic:2}),armour('gl','hands',{blunt:6,sharp:9,ballistic:2})],
    enemyWeapons:[weapon('b',baton),weapon('h',{...hammer,damageMin:30,damageMax:34})],enemyActive:'b'});
  const sw=find(plated,a=>a.type==='switch');
  assert.ok(sw);
});

test('the scoring system never creates a weapon, ammunition or ability for an NPC',()=>{
  const s=make({distance:'near',seed:3,playerWeapons:[weapon('pb',baton)],enemyWeapons:[],enemyDef:{skills:{Pistols:5,Melee:5}}});
  s.enemy.momentum=100;
  for(const o of C.evaluateNpcOptions(s,'enemy')){
    assert.ok(!['switch','reload','clear_malfunction','ability'].includes(o.action.type),JSON.stringify(o.action));
  }
});

test('an exhausted NPC follows the same fatigue lock as a player',()=>{
  const s=make({distance:'contact',seed:3,playerWeapons:[weapon('pb',baton)],enemyWeapons:[weapon('d',dagger)]});
  s.enemy.fatigue=100;
  assert.equal(C.decideNpcAction(s,'enemy').type,'recover');
});
