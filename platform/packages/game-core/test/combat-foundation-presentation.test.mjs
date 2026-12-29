import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,weapon,dagger,baton,revolver} from './combat-foundation-fixtures.mjs';

const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const gun=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});
const guard=s=>{s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};return s;};
const find=(view,id)=>view.actions.find(a=>a.id===id);

test('firearm handling is a first-class group: Reload and Clear Malfunction appear whenever a firearm is carried',()=>{
  // The baton is in hand and the revolver is carried: Reload stays visible and explains why it is unavailable.
  const s=make({distance:'close',playerWeapons:[weapon('b',baton),gun('r',3)],playerActive:'b',playerAmmo:ammo(6),enemyWeapons:[]});
  const v=C.combatView(s,[]);
  const reload=find(v,'reload'),clear=find(v,'clear_malfunction');
  assert.equal(reload.group,'weapon');assert.equal(clear.group,'weapon');
  assert.equal(reload.enabled,false);assert.equal(reload.code,'not_ranged');
  assert.match(reload.reason,/does not use ammunition/);
  assert.equal(find(v,'switch:r').group,'weapon');
  // In hand: enabled when there is room and ammunition, otherwise explained.
  const hand=C.combatView(make({distance:'close',playerWeapons:[gun('r',3)],playerAmmo:ammo(6),enemyWeapons:[]}),[]);
  assert.equal(find(hand,'reload').enabled,true);
  const full=C.combatView(make({distance:'close',playerWeapons:[gun('r',6)],playerAmmo:ammo(6),enemyWeapons:[]}),[]);
  assert.deepEqual([find(full,'reload').enabled,find(full,'reload').code],[false,'full']);
  const dry=C.combatView(make({distance:'close',playerWeapons:[gun('r',2)],playerAmmo:ammo(0),enemyWeapons:[]}),[]);
  assert.deepEqual([find(dry,'reload').enabled,find(dry,'reload').code],[false,'no_ammo']);
  // A melee-only loadout never shows firearm handling.
  const melee=C.combatView(make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]}),[]);
  assert.equal(find(melee,'reload'),undefined);
  assert.equal(find(melee,'clear_malfunction'),undefined);
});

test('an empty firearm reports the empty code (so the UI can click without submitting) and Reload is available',()=>{
  const s=make({distance:'close',playerWeapons:[gun('r',0)],playerAmmo:ammo(6),enemyWeapons:[]});
  const v=C.combatView(s,[]);
  const attack=find(v,'attack:torso');
  assert.deepEqual([attack.enabled,attack.code],[false,'empty']);
  assert.equal(find(v,'reload').enabled,true);
  // The view is a projection: building it changes nothing, so showing the click spends no turn.
  assert.equal(s.revision,0);assert.equal(s.round,1);
  assert.equal(C.legality(s,'player',{type:'attack',zone:'torso'}).code,'empty');
});

test('a malfunction disables firing and reloading but leaves Clear Malfunction and switching available',()=>{
  const s=make({distance:'close',playerWeapons:[gun('r',3,{malfunction:true}),weapon('b',baton)],playerActive:'r',playerAmmo:ammo(6),enemyWeapons:[]});
  const v=C.combatView(s,[]);
  assert.equal(find(v,'attack:torso').code,'malfunction');
  assert.equal(find(v,'reload').code,'malfunction');
  assert.equal(find(v,'clear_malfunction').enabled,true);
  assert.equal(find(v,'switch:b').enabled,true);
  assert.equal(v.player.weapon.malfunction,true);
  assert.equal(v.player.weapon.reserve,6);
});

test('events carry the facts the presentation needs: weapon name, discharge, no gunshot for a malfunction',()=>{
  const shot=turn(guard(make({distance:'close',seed:3,playerWeapons:[gun('r',6)],playerAmmo:ammo(6),enemyWeapons:[]})),{type:'attack',zone:'torso'});
  const result=shot.events.find(e=>e.kind==='damage'||e.kind==='miss');
  assert.equal(result.weaponName,'Revolver');
  assert.equal(result.discharged,true);
  // A malfunction fires nothing: it is a `weapon` event and carries no discharge.
  const jam=make({distance:'close',playerWeapons:[gun('r',6)],playerAmmo:ammo(6),enemyWeapons:[]});
  jam.player.weapons[0].profile={...revolver,ranged:{...revolver.ranged,baseMalfunctionPp:100}};
  const after=turn(guard(jam),{type:'attack',zone:'torso'});
  const event=after.events.find(e=>e.condition==='malfunction');
  assert.ok(event);assert.equal(event.kind,'weapon');assert.equal(event.weaponName,'Revolver');
  assert.ok(!after.events.some(e=>e.discharged===true));
  assert.equal(after.player.weapons[0].loaded,6);
  // Melee never discharges.
  const swing=turn(guard(make({distance:'contact',seed:2,playerWeapons:[weapon('b',baton)],enemyWeapons:[]})),{type:'attack',zone:'torso'});
  assert.ok(!swing.events.some(e=>e.discharged===true));
});

test('reload, clear and bandage events are tagged for narration and sound',()=>{
  const reload=turn(guard(make({distance:'close',playerWeapons:[gun('r',2)],playerAmmo:ammo(6),enemyWeapons:[]})),{type:'reload'});
  assert.ok(reload.events.some(e=>e.kind==='weapon'&&e.condition==='reload'&&e.weaponName==='Revolver'));
  const clear=turn(guard(make({distance:'close',playerWeapons:[gun('r',3,{malfunction:true})],playerAmmo:ammo(6),enemyWeapons:[]})),{type:'clear_malfunction'});
  assert.ok(clear.events.some(e=>e.kind==='weapon'&&e.condition==='malfunction_cleared'));
  const bleeding=make({distance:'close',playerWeapons:[weapon('d',dagger)],enemyWeapons:[],playerCurrent:{bleeds:[{zone:'torso',perRound:2,round:1}],bandages:1}});
  const bound=turn(guard(bleeding),{type:'use',item:'bandage'});
  assert.ok(bound.events.some(e=>e.kind==='wound'&&e.condition==='bandaged'));
});
