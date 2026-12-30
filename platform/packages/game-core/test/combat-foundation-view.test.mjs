import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,weapon,armour,dagger,baton,hammer,revolver,sword} from './combat-foundation-fixtures.mjs';

const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const gun=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});

test('ability section: unlearned and incompatible abilities are hidden; learned but unavailable ones stay visible with a reason',()=>{
  const s=make({playerWeapons:[weapon('d',dagger),weapon('b',baton),gun('r')],playerActive:'d',playerAmmo:ammo(6),
    playerDef:{skills:{Melee:1,Pistols:0}},enemyWeapons:[]});
  let ids=C.abilitySection(s,'player').map(a=>a.id);
  assert.deepEqual(ids,['quick_cut']);                          // Heavy Blow hidden (incompatible), Steady Shot hidden (not learned)
  const qc=C.abilitySection(s,'player')[0];
  assert.equal(qc.enabled,false);
  assert.match(qc.reason,/Momentum/);
  // Update after a weapon switch actually resolves.
  const switched=turn(s,{type:'switch',weapon:'b'});
  assert.deepEqual(C.abilitySection(switched,'player').map(a=>a.id),['heavy_blow']);
  // Disabled for range, not just Momentum.
  s.player.momentum=50;s.distance='near';
  const far=C.abilitySection(s,'player')[0];
  assert.equal(far.enabled,false);assert.match(far.reason,/reach/);
  // No permanent empty slots for hypothetical abilities.
  const none=make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  assert.deepEqual(C.abilitySection(none,'player'),[]);
});

test('ability projection matches authoritative legality for learned, incompatible and untrained actors',()=>{
  const s=make({distance:'close',playerWeapons:[weapon('d',dagger),gun('r')],playerActive:'d',playerAmmo:ammo(6),
    playerDef:{skills:{Melee:1,Pistols:1}},enemyWeapons:[]});
  const check=(id,code)=>{
    const [a]=C.abilitySection(s,'player');
    assert.equal(a.id,id);
    assert.equal(a.code,code);
    assert.equal(a.enabled,code===null);
    assert.equal(a.tooltip.availability.available,a.enabled);
    assert.equal(a.tooltip.availability.reason,a.reason);
    for(const zone of a.zones)assert.equal(zone.enabled,C.legality(s,'player',zone.action).ok);
  };
  check('quick_cut','momentum');
  s.player.momentum=50;check('quick_cut',null);
  s.player.fatigue=70;check('quick_cut','fatigue');
  s.player.fatigue=100;check('quick_cut','fatigue');
  s.player.fatigue=0;s.player.activeWeapon='r';check('steady_shot',null);
  s.player.definition.skills.Pistols=0;
  assert.deepEqual(C.abilitySection(s,'player'),[]);
});

test('inspector numbers equal the numbers the engine resolves with',()=>{
  const build={distance:'near',playerWeapons:[gun('r')],playerAmmo:ammo(6),playerDef:{skills:{Pistols:3},attributes:{DEX:12}},
    enemyWeapons:[],enemyArmour:[armour('helm','head',{ballistic:4})]};
  const s=make({...build,seed:3});
  s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
  const view=C.combatView(s);
  const head=view.actions.find(a=>a.id==='attack:head');
  const preview=C.previewAttack(s,'player','head');
  assert.equal(head.inspector.hitChance,preview.accuracy.chance);
  assert.equal(head.inspector.hitChance,65+5-0-30);
  assert.equal(head.inspector.stamina,Math.round(preview.stamina.value*100)/100);
  const t=turn(s,{type:'attack',zone:'head'});
  const resolved=t.events.find(e=>(e.kind==='miss'||e.kind==='damage')&&e.actor==='player');
  assert.equal(resolved.chance,head.inspector.hitChance);
  // Breakdown labels explain each component.
  const labels=head.inspector.hitBreakdown.map(x=>x.label);
  assert.ok(labels.includes('Weapon mastery')&&labels.includes('Aim zone'));
  assert.ok(head.inspector.lines.some(l=>l.label==='Target armour'&&/helm/.test(l.value)));
});

test('tooltips describe the actual effect, expense, requirements and availability',()=>{
  const s=make({distance:'close',playerWeapons:[weapon('d',dagger)],playerDef:{skills:{Melee:2}},enemyWeapons:[]});
  const view=C.combatView(s);
  for(const a of view.actions){
    assert.ok(a.tooltip.title&&a.tooltip.effect);
    assert.ok(Array.isArray(a.tooltip.expense)&&Array.isArray(a.tooltip.requirements));
    assert.equal(a.tooltip.availability.available,a.enabled);
    assert.equal(a.tooltip.availability.reason,a.reason);
  }
  const reload=view.actions.find(x=>x.id==='reload');
  assert.equal(reload,undefined);                                     // dagger does not reload: no reload entry
  const withdraw=view.actions.find(x=>x.id==='withdraw');
  assert.equal(withdraw.enabled,false);
  assert.match(withdraw.reason,/Contact or Close/);
  assert.match(withdraw.tooltip.requirements.join(' '),/Near or Far/);
  const move=view.actions.find(x=>x.id==='reposition:closer');
  assert.equal(move.enabled,true);
  const contact=make({distance:'contact',playerWeapons:[],enemyWeapons:[]});
  const atContact=C.combatView(contact).actions.find(x=>x.id==='reposition:closer');
  assert.equal(atContact.enabled,false);
  assert.match(atContact.reason,/Contact/);
});

test('the public view exposes the honest committed intent but never the NPC scoring or private state',()=>{
  const s=make({distance:'close',playerWeapons:[weapon('b',baton)],enemyWeapons:[weapon('d',dagger)]});
  const view=C.combatView(s);
  assert.ok(view.enemyIntent.tell);
  const text=JSON.stringify(view);
  assert.doesNotMatch(text,/contributions|"rng"|behaviour|surrenderTendency|riskTolerance|locationSeed/);
  // The tell never contradicts the committed action.
  const verb={attack:/attack/,ability:/technique/,guard:/guard/,reposition:/closing|moving/,recover:/recovering/,withdraw:/leaving/,yield:/yielding/};
  const type=s.intent.action.type;
  if(verb[type])assert.match(view.enemyIntent.tell,verb[type]);
});

test('character and equipment panels show effective damage, Stamina, mastery and protection with breakdowns',()=>{
  const s=make({playerWeapons:[weapon('h',hammer)],playerDef:{attributes:{STR:15},skills:{Melee:5,Defense:3}},
    playerArmour:[armour('helm','head',{blunt:10,sharp:5},{state:{durability:{current:50,max:100}}}),
      armour('steel','torso',{blunt:6,sharp:9,ballistic:12},{profile:{movementMultiplier:2}})],enemyWeapons:[]});
  const loadout=C.loadoutView(s.player);
  const h=loadout.weapons[0];
  assert.equal(h.damage.max,24);assert.equal(h.damage.strengthBonus,.2);
  assert.equal(h.stamina.value,5.4);
  assert.equal(h.accuracyPp,70);
  assert.deepEqual(h.speed,{value:6,base:2,mastery:4});
  assert.deepEqual(h.reach.map(r=>r.grade),['none','optimal','best','none']);
  assert.deepEqual(h.reach.map(r=>r.penaltyPp),[null,10,0,null]);
  const head=loadout.protection.zones.find(z=>z.zone==='head');
  assert.deepEqual(head.protection,{blunt:5,sharp:2.5,ballistic:0});
  assert.equal(head.condition,50);
  assert.equal(loadout.protection.movement.stamina,10*(1-.0));
  assert.equal(loadout.protection.guard.melee,45);
  assert.equal(loadout.protection.guard.ballistic,11.25);
  const legs=C.loadoutView(make({playerWeapons:[],enemyWeapons:[]}).player);
  assert.equal(legs.weapons.length,0);
  assert.ok(!legs.protection.zones.some(z=>/leg/.test(z.zone)));
});

test('Codex is generated from the shared definitions and covers every required topic',()=>{
  const codex=C.buildCodex();
  const ids=codex.map(s=>s.id);
  for(const id of ['core-stats','actions','weapons','mastery','abilities','momentum','protection','injuries','persistence','opponent-decisions'])
    assert.ok(ids.includes(id),id);
  const table=(sec,cap)=>codex.find(s=>s.id===sec).tables.find(t=>t.caption===cap);
  const reachTable=table('weapons','Reach by distance');
  assert.deepEqual(reachTable.rows.find(r=>r[0]==='Revolver').slice(1),['Reduced','Optimal','Best','Reduced']);
  assert.deepEqual(reachTable.rows.find(r=>r[0]==='Dagger').slice(1),['Best','Optimal','None','None']);
  assert.deepEqual(table('mastery','Weapon specialization rank').rows.at(-1),['V','+10 pp','+4','40%']);
  assert.deepEqual(table('protection','Base Guard by Defense rank').rows[0],['Untrained','30%','15%','7.5%']);
  assert.equal(table('injuries','Injury bands').rows.length,4);
  assert.deepEqual(table('abilities','Novice techniques').rows.map(r=>r[3]),[20,20,20,30,30]);
  assert.equal(table('opponent-decisions','Decision rules').rows.reduce((n,r)=>n+r[1],0),30);
  const prose=codex.flatMap(s=>s.paragraphs).join(' ');
  assert.match(prose,/balancing candidates/);
  assert.match(prose,/no drawn or holstered/i);
  assert.match(prose,/cannot see your choice/);
  assert.doesNotMatch(prose,/\bleg(s)?\b/i);
});

test('a ranged inspector shows loaded rounds and the malfunction chance',()=>{
  const s=make({distance:'near',playerWeapons:[gun('r',4,{durability:{current:50,max:100}})],playerAmmo:ammo(6),enemyWeapons:[]});
  const entry=C.combatView(s).actions.find(a=>a.id==='attack:torso');
  assert.ok(entry.inspector.lines.some(l=>l.label==='Loaded'&&l.value==='4/6'));
  assert.ok(entry.inspector.lines.some(l=>l.label==='Malfunction chance'&&/8/.test(l.value)));
});
