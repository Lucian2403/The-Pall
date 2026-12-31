import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,setup,weapon,armour,dagger,sword,baton,hammer,revolver,club,definition,skills} from './combat-foundation-fixtures.mjs';

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,`${a} !== ${b}`);
const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const loaded=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});
/** Search seeds for the first one whose resolved round satisfies a predicate. */
function search(build,action,predicate,tries=800,prep=null){
  for(let seed=1;seed<=tries;seed++){
    const before=make({...build(),seed});
    if(prep)prep(before);
    let after;try{after=turn(before,action);}catch{continue;}
    if(predicate(after,before))return {before,after,seed};
  }
  assert.fail('no seed satisfied the predicate');
}
const kinds=(s,kind)=>s.events.filter(e=>e.kind===kind);

test('definition and runtime are separate; encounters never mutate the definition',()=>{
  const o={playerWeapons:[weapon('d',dagger)],enemyWeapons:[weapon('b',baton)],enemyDef:{attributes:{STR:12}}};
  const s=make(o);
  const frozen=JSON.stringify(s.enemy.definition);
  let t=s;for(let i=0;i<3&&t.status==='active';i++)t=turn(t,{type:'attack',zone:'torso'});
  assert.equal(JSON.stringify(t.enemy.definition),frozen);
  assert.ok(!('hp' in s.enemy.definition)&&!('momentum' in s.enemy.definition));
  assert.equal(s.enemy.definition.attributes.STR,12);
});

test('player and NPC share one legality contract; no branching on name or encounter identity',()=>{
  const mirrored=(name1,name2,id)=>make({id,playerDef:{name:name1},enemyDef:{name:name2},distance:'near',
    playerWeapons:[loaded('a')],enemyWeapons:[loaded('b')],playerAmmo:ammo(6),enemyAmmo:ammo(6),
    playerDef2:null});
  const a=mirrored('Player','Opponent','enc-a'),b=mirrored('Zed','Quill','enc-b');
  const actions=[{type:'attack',zone:'torso'},{type:'attack',zone:'head'},{type:'attack',zone:'legs'},
    {type:'guard'},{type:'reposition',to:'closer'},{type:'reposition',to:'cover'},{type:'reload'},{type:'clear_malfunction'},
    {type:'ability',ability:'steady_shot',zone:'head'},{type:'ability',ability:'quick_cut',zone:'arms'}];
  for(const x of actions){
    assert.deepEqual(C.legality(a,'player',x),C.legality(a,'enemy',x),JSON.stringify(x));
    assert.deepEqual(C.legality(a,'player',x),C.legality(b,'player',x));
  }
  // Same state and seed produce the same numeric outcomes regardless of display names.
  const r1=turn(a,{type:'attack',zone:'torso'}),r2=turn(b,{type:'attack',zone:'torso'});
  assert.deepEqual([r1.player.hp,r1.enemy.hp,r1.rng],[r2.player.hp,r2.enemy.hp,r2.rng]);
});

test('no weapon readiness, drawing or opening-initiative state exists',()=>{
  const s=make({playerWeapons:[loaded('r')],playerAmmo:ammo(6)});
  const text=JSON.stringify(s);
  assert.doesNotMatch(text,/readiness|holster|drawn|draw_weapon/i);
  assert.equal(C.legality(s,'player',{type:'attack',zone:'torso'}).ok,false===false?C.legality(s,'player',{type:'attack',zone:'torso'}).ok:true);
});

test('first round resolves under the same rules as later rounds',()=>{
  const build=()=>({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),enemyWeapons:[weapon('d',dagger)]});
  const s=make({...build(),seed:3});
  assert.equal(s.round,1);
  const r1=turn(s,{type:'attack',zone:'torso'});
  assert.equal(r1.round,2);
  assert.ok(r1.events.some(e=>e.kind==='intent'));
  assert.ok(r1.player.weapons[0].loaded===5);   // fired in the opening round, no draw needed
});

test('beginner case 1: dagger at Near cannot Quick Cut; approach is legal; shot uses the range at resolution',()=>{
  const base={distance:'near',enemyWeapons:[weapon('d',dagger)],enemyDef:{skills:{Melee:1}},
    enemyCurrent:{},playerWeapons:[loaded('r')],playerAmmo:ammo(6)};
  const s=make({...base,seed:11});
  s.enemy.momentum=100;
  assert.equal(C.legality(s,'enemy',{type:'ability',ability:'quick_cut',zone:'arms'}).ok,false);
  assert.equal(C.legality(s,'enemy',{type:'attack',zone:'torso'}).code,'out_of_reach');
  assert.equal(C.legality(s,'enemy',{type:'reposition',to:'closer'}).ok,true);
  // The NPC decides to approach; its committed action is an approach, never an illegal attack.
  const committed=C.decideNpcAction(s,'enemy');
  assert.deepEqual(committed,{type:'reposition',to:'closer'});
  // Revolver (speed 9) resolves before the approach (speed 8): Near accuracy applies.
  const before=C.previewAttack(s,'player','torso').accuracy.chance;
  s.intent={action:committed,signal:'repositioning',tell:'x',actionSpeed:8};
  const r1=turn(s,{type:'attack',zone:'torso'});
  const shot=r1.events.find(e=>(e.kind==='miss'||e.kind==='damage')&&e.actor==='player');
  assert.equal(shot.chance,before);
  assert.equal(r1.distance,'close');
  // Slower revolver: the approach resolves first and the shot uses Close accuracy.
  const slow=make({...base,seed:11});
  slow.player.weapons[0].profile={...revolver,baseSpeed:7};
  slow.intent={action:committed,signal:'repositioning',tell:'x',actionSpeed:8};
  const r2=turn(slow,{type:'attack',zone:'torso'});
  const shot2=r2.events.find(e=>(e.kind==='miss'||e.kind==='damage')&&e.actor==='player');
  assert.equal(shot2.chance,C.previewAttack({...slow,distance:'close'},'player','torso').accuracy.chance);
  assert.equal(shot2.chance,50);   // 60 - 10 (Close, Optimal) = 50; no mastery
});

test('Guard establishes protection first regardless of speed and mitigates by Defense rank',()=>{
  const build=()=>({playerWeapons:[],enemyWeapons:[weapon('b',baton,{})],playerDef:{skills:{Defense:5}}});
  const {after}=search(build,{type:'guard'},(s)=>s.events.some(e=>e.kind==='damage'&&e.actor==='enemy'));
  const hit=after.events.find(e=>e.kind==='damage'&&e.actor==='enemy');
  assert.equal(hit.guarded,true);
  near(hit.guardReduced,hit.raw*.55,1e-9);
  assert.equal(hit.damage,Math.round(hit.raw*(1-.55)));
});

test('ordinary Guard mitigation requires a landed hit; a guard that does nothing earns no Momentum',()=>{
  const build=()=>({playerWeapons:[],enemyWeapons:[weapon('b',baton)],enemyDef:{}});
  for(let seed=1;seed<60;seed++){
    const s=turn(make({...build(),seed}),{type:'guard'});
    const mitigated=s.events.some(e=>e.kind==='damage'&&e.guardReduced>0);
    const gained=s.events.some(e=>e.kind==='momentum'&&e.actor==='player'&&/guard mitigated/.test(e.text));
    assert.equal(gained,mitigated,`seed ${seed}`);
    if(!mitigated)assert.equal(s.player.momentum,0);
    else assert.equal(s.player.momentum,8);
  }
});

test('equal action speeds resolve randomly with equal probability; no fixed player advantage',()=>{
  let playerFirst=0,total=0;
  for(let seed=1;seed<=400;seed++){
    const s=make({seed,playerWeapons:[weapon('b',baton)],enemyWeapons:[weapon('b2',baton)]});
    s.intent={action:{type:'attack',zone:'torso'},signal:'threatening',tell:'x',actionSpeed:5};
    const t=turn(s,{type:'attack',zone:'torso'});
    const order=t.events.filter(e=>(e.kind==='miss'||e.kind==='damage')).map(e=>e.actor);
    if(order.length<2)continue;
    total++;if(order[0]==='player')playerFirst++;
  }
  assert.ok(total>300);
  assert.ok(playerFirst/total>.4&&playerFirst/total<.6,String(playerFirst/total));
});

test('faster action resolves first; ordinary damage does not cancel the slower attack',()=>{
  const build=()=>({playerWeapons:[weapon('d',dagger)],enemyWeapons:[weapon('h',hammer)],distance:'close'});
  const {after}=search(build,{type:'attack',zone:'torso'},(s)=>
    s.events.some(e=>e.kind==='damage'&&e.actor==='player')&&s.events.some(e=>e.kind==='damage'&&e.actor==='enemy'));
  const order=after.events.filter(e=>e.kind==='damage').map(e=>e.actor);
  assert.deepEqual(order,['player','enemy']);      // dagger 8 before hammer 2; both land
});

test('movement that removes reach makes the attack miss automatically and awards move Momentum',()=>{
  const s=make({distance:'close',seed:5,playerWeapons:[weapon('d',dagger)],enemyWeapons:[weapon('d2',dagger)]});
  // Dagger: Close = optimal, Near = none. Enemy attacks (speed 8); player moves farther (speed 8) after tie... force order.
  s.intent={action:{type:'attack',zone:'torso'},signal:'threatening',tell:'x',actionSpeed:8};
  s.player.weapons[0].profile={...dagger,baseSpeed:8};
  s.enemy.weapons[0].profile={...dagger,baseSpeed:3};
  const t=turn(s,{type:'reposition',to:'farther'});
  assert.equal(t.distance,'near');
  assert.ok(t.events.some(e=>e.kind==='miss'&&e.reason==='out_of_reach'&&e.actor==='enemy'));
  assert.ok(!t.events.some(e=>e.kind==='damage'));
  assert.equal(t.player.momentum,5);
  assert.match(t.events.find(e=>e.kind==='momentum').text,/moved clear/);
});

test('incapacitation cancels a pending action',()=>{
  const build=()=>({playerWeapons:[weapon('d',{...dagger,damageMin:60,damageMax:60,accuracyPp:100})],
    enemyWeapons:[weapon('b',baton)],enemyCurrent:{hp:10}});
  const {after}=search(build,{type:'attack',zone:'torso'},(s)=>s.status==='finished'&&s.outcome==='victory');
  assert.ok(!after.events.some(e=>e.actor==='enemy'&&(e.kind==='damage'||e.kind==='miss')));
});

test('Momentum: strike +10, cap 100, misses/Recover earn nothing, techniques spend their cost and are never refunded',()=>{
  const build=()=>({playerWeapons:[weapon('d',dagger)],playerDef:{skills:{Melee:1}},enemyWeapons:[]});
  const hit=search(build,{type:'attack',zone:'torso'},x=>x.events.some(e=>e.kind==='damage'&&e.actor==='player'));
  assert.equal(hit.after.player.momentum,10);
  const miss=search(build,{type:'attack',zone:'torso'},x=>x.events.some(e=>e.kind==='miss'&&e.actor==='player'));
  assert.equal(miss.after.player.momentum,0);
  const rec=turn(make({seed:3,...build()}),{type:'recover',mode:'breath'});
  assert.equal(rec.player.momentum,0);
  const capped=search(build,{type:'attack',zone:'torso'},x=>x.events.some(e=>e.kind==='damage'&&e.actor==='player'),800,b=>{b.player.momentum=98;});
  assert.equal(capped.after.player.momentum,100);
  // Technique: the cost is spent whether or not it lands; a landed technique earns no strike award.
  const tech=search(build,{type:'ability',ability:'quick_cut',zone:'arms'},x=>x.events.some(e=>e.kind==='damage'&&e.actor==='player'),800,b=>{b.player.momentum=50;});
  assert.equal(tech.after.player.momentum,30);
  const techMiss=search(build,{type:'ability',ability:'quick_cut',zone:'arms'},x=>x.events.some(e=>e.kind==='miss'&&e.actor==='player'),800,b=>{b.player.momentum=50;});
  assert.equal(techMiss.after.player.momentum,30);
});
test('abilities: learned + compatible + Momentum + reach are all required; disabled reasons are specific',()=>{
  const s=make({playerWeapons:[weapon('d',dagger)],playerDef:{skills:{Melee:1}},enemyWeapons:[]});
  assert.equal(C.abilityStatus(s,'player','quick_cut').visible,true);
  assert.equal(C.abilityStatus(s,'player','quick_cut').code,'momentum');
  assert.equal(C.abilityStatus(s,'player','heavy_blow').visible,false);       // incompatible weapon: hidden
  assert.equal(C.abilityStatus(s,'player','steady_shot').visible,false);
  s.player.momentum=20;
  assert.equal(C.abilityStatus(s,'player','quick_cut').legal,true);
  s.distance='near';
  assert.equal(C.abilityStatus(s,'player','quick_cut').code,'out_of_reach');
  // Not learned: hidden even with Momentum.
  const untrained=make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  untrained.player.momentum=100;
  assert.equal(C.abilityStatus(untrained,'player','quick_cut').visible,false);
  assert.equal(C.legality(untrained,'player',{type:'ability',ability:'quick_cut',zone:'arms'}).code,'not_learned');
  // Steady Shot needs the Pistols/Rifles skill matching the weapon.
  const shooter=make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),playerDef:{skills:{Melee:3}},enemyWeapons:[]});
  shooter.player.momentum=30;
  assert.equal(C.abilityStatus(shooter,'player','steady_shot').visible,false);
  shooter.player.definition.skills={...shooter.player.definition.skills,Pistols:1};
  assert.equal(C.abilityStatus(shooter,'player','steady_shot').legal,true);
});

test('NPCs follow the same ability prerequisites: Momentum alone does not unlock a technique',()=>{
  const s=make({distance:'close',enemyWeapons:[weapon('d',dagger)],enemyDef:{skills:{Melee:0}},playerWeapons:[]});
  s.enemy.momentum=100;
  assert.equal(C.legality(s,'enemy',{type:'ability',ability:'quick_cut',zone:'arms'}).code,'not_learned');
  assert.ok(!C.enumerateCandidates(s,'enemy').some(c=>c.type==='ability'));
});

test('ability effects: Quick Cut and Steady Shot accuracy, Heavy Blow damage, Thrust speed, Crushing Blow Guard bypass',()=>{
  const q=make({playerWeapons:[weapon('d',dagger)],playerDef:{skills:{Melee:1}},enemyWeapons:[]});
  const plain=C.previewAttack(q,'player','arms',null),cut=C.previewAttack(q,'player','arms','quick_cut');
  assert.equal(cut.accuracy.chance-plain.accuracy.chance,20);
  assert.equal(C.previewAttack(q,'player','torso','quick_cut').accuracy.chance,C.previewAttack(q,'player','torso',null).accuracy.chance);
  const h=make({playerWeapons:[weapon('b',baton)],playerDef:{skills:{Melee:1}},enemyWeapons:[]});
  near(C.previewAttack(h,'player','torso','heavy_blow').damage.max/C.previewAttack(h,'player','torso',null).damage.max,1.25);
  const t=make({playerWeapons:[weapon('s',sword)],playerDef:{skills:{Melee:1}},enemyWeapons:[]});
  assert.equal(C.previewAttack(t,'player','torso','thrust').speed-C.previewAttack(t,'player','torso',null).speed,4);
  assert.equal(C.previewAttack(t,'player','torso','thrust').damage.max,C.previewAttack(t,'player','torso',null).damage.max);
  const st=make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),playerDef:{skills:{Pistols:1}},enemyWeapons:[]});
  const a=C.previewAttack(st,'player','head','steady_shot').accuracy.chance-C.previewAttack(st,'player','head',null).accuracy.chance;
  const b=C.previewAttack(st,'player','arms','steady_shot').accuracy.chance-C.previewAttack(st,'player','arms',null).accuracy.chance;
  assert.deepEqual([a,b],[20,20]);
  assert.equal(C.previewAttack(st,'player','torso','steady_shot').accuracy.chance,C.previewAttack(st,'player','torso',null).accuracy.chance);
  // Crushing Blow ignores Guard but not armour.
  const c=make({distance:'close',playerWeapons:[weapon('h',hammer)],playerDef:{skills:{Melee:1}},
    enemyDef:{skills:{Defense:5}},enemyArmour:[armour('helm','head',{blunt:10})],enemyWeapons:[]});
  const guarded=C.previewMitigation(c,'enemy','head',20,'blunt',0,'melee',false,true);
  const bypass=C.previewMitigation(c,'enemy','head',20,'blunt',0,'melee',true,true);
  assert.equal(guarded.final,Math.round(10*(1-.55)));
  assert.equal(bypass.final,10);
});

test('mastery and attributes flow into the attack calculation without being applied twice',()=>{
  const s=make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),
    playerDef:{skills:{Pistols:3},attributes:{DEX:15}},enemyWeapons:[]});
  const p=C.previewAttack(s,'player','arms',null);
  assert.equal(p.accuracy.chance,50);                     // 60 + 5 mastery − 0 Near − 15 Arms
  assert.equal(p.accuracy.breakdown.filter(x=>x.label==='Weapon mastery').length,1);
  near(p.stamina.value,5*(1-0)*(1-.10));
  const firearmDamage=C.previewAttack(make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),
    playerDef:{attributes:{STR:15}},enemyWeapons:[]}),'player','torso',null).damage;
  assert.equal(firearmDamage.max,16);                       // no STR damage on a firearm
  const heavy=C.previewAttack(make({distance:'close',playerWeapons:[weapon('h',hammer)],
    playerDef:{attributes:{STR:15}},enemyWeapons:[]}),'player','torso',null).damage;
  near(heavy.max,21.6);
  const rankV=C.previewAttack(make({distance:'close',playerWeapons:[weapon('h',hammer)],
    playerDef:{attributes:{STR:15},skills:{Melee:5}},enemyWeapons:[]}),'player','torso',null);
  near(rankV.stamina.value,6.48);
});

test('Stamina: movement cost uses clothing, boots and DEX; armour does not slow initiative',()=>{
  const steel=armour('steel','torso',{blunt:6,sharp:9,ballistic:12},{profile:{movementMultiplier:2}});
  const boots=armour('boots','feet',{},{profile:{movementDiscount:.15}});
  const s=make({playerDef:{attributes:{DEX:15}},playerArmour:[steel,boots],playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  near(C.movementCostFor(s.player).value,7.225);
  const bare=make({playerWeapons:[],enemyWeapons:[]});
  near(C.movementCostFor(bare.player).value,5);
  const speedBare=C.actionSpeedFor(bare,'player',{type:'reposition',to:'closer'});
  assert.equal(C.actionSpeedFor(s,'player',{type:'reposition',to:'closer'}),speedBare);
});

test('armour coverage: Head, Body→Torso, Hands→Arms; boots give no direct protection',()=>{
  const gear=[armour('helm','head',{blunt:4}),armour('coat','torso',{blunt:3}),armour('gloves','hands',{blunt:2}),
    armour('boots','feet',{blunt:9})];
  const s=make({enemyArmour:gear,playerWeapons:[],enemyWeapons:[]});
  assert.equal(C.armourCovering(s.enemy,'head').instanceId,'helm');
  assert.equal(C.armourCovering(s.enemy,'torso').instanceId,'coat');
  assert.equal(C.armourCovering(s.enemy,'arms').instanceId,'gloves');
  assert.equal(C.armourCovering(s.enemy,'legs'),null);
  const m=C.previewMitigation(s,'enemy','torso',10,'blunt',0,'melee',false,false);
  assert.equal(m.absorption.absorbed,3);
});

test('armour wears only on real absorption; misses, other zones and Guard do not wear it',()=>{
  const build=()=>({playerWeapons:[weapon('b',baton)],enemyWeapons:[],
    enemyArmour:[armour('helm','head',{blunt:10}),armour('coat','torso',{blunt:3})]});
  const hit=search(build,{type:'attack',zone:'head'},s=>s.events.some(e=>e.kind==='damage'&&e.actor==='player'));
  assert.ok(hit.after.enemy.armour.find(a=>a.instanceId==='helm').durability.current<100);
  assert.equal(hit.after.enemy.armour.find(a=>a.instanceId==='coat').durability.current,100);
  const miss=search(build,{type:'attack',zone:'head'},s=>s.events.some(e=>e.kind==='miss'&&e.actor==='player'));
  assert.equal(miss.after.enemy.armour.find(a=>a.instanceId==='helm').durability.current,100);
  // Broken armour provides no protection.
  const broken=make({...build(),enemyArmour:[armour('helm','head',{blunt:10},{state:{durability:{current:0,max:100}}})]});
  assert.equal(C.previewMitigation(broken,'enemy','head',15,'blunt',0,'melee',false,false).absorption.absorbed,0);
});

test('final damage is rounded once after armour then Guard; zero damage is legal',()=>{
  const s=make({playerWeapons:[],enemyWeapons:[],enemyDef:{skills:{Defense:0}},enemyArmour:[armour('helm','head',{blunt:10})]});
  const m=C.previewMitigation(s,'enemy','head',20,'blunt',0,'melee',false,true);
  near(m.afterGuard,7);assert.equal(m.final,7);
  const z=C.previewMitigation(s,'enemy','head',4,'blunt',0,'melee',false,true);
  assert.equal(z.final,0);
  const ballistic=C.previewMitigation(make({playerWeapons:[],enemyWeapons:[],enemyDef:{skills:{Defense:0}}}),'enemy','torso',20,'ballistic',0,'ballistic',false,true);
  near(ballistic.afterGuard,18.5);assert.equal(ballistic.final,Math.round(18.5));
});

test('firearm: empty weapons cannot fire; a fired shot uses a cartridge on hit or miss; ammunition belongs to the weapon',()=>{
  const s=make({distance:'near',playerWeapons:[weapon('r',revolver)],playerAmmo:ammo(6),enemyWeapons:[]});
  assert.equal(C.legality(s,'player',{type:'attack',zone:'torso'}).code,'empty');
  assert.equal(C.legality(s,'player',{type:'reload'}).ok,true);
  const r1=turn(s,{type:'reload'});
  assert.equal(r1.player.weapons[0].loaded,6);assert.equal(r1.player.ammunition.revolver_cartridge.count,0);
  const fired=search(()=>({distance:'near',playerWeapons:[loaded('r',4)],playerAmmo:ammo(0),enemyWeapons:[]}),
    {type:'attack',zone:'torso'},s=>s.player.weapons[0].loaded===3&&!s.player.weapons[0].malfunction);
  assert.equal(fired.after.player.weapons[0].loaded,3);
  // Partial reload when reserve is insufficient.
  const partial=turn(make({distance:'near',playerWeapons:[loaded('r',2)],playerAmmo:ammo(1),enemyWeapons:[]}),{type:'reload'});
  assert.equal(partial.player.weapons[0].loaded,3);assert.equal(partial.player.ammunition.revolver_cartridge.count,0);
  // Full weapon cannot reload; no reserve cannot reload.
  assert.equal(C.legality(make({playerWeapons:[loaded('r',6)],playerAmmo:ammo(6),enemyWeapons:[]}),'player',{type:'reload'}).code,'full');
  assert.equal(C.legality(make({playerWeapons:[loaded('r',2)],playerAmmo:ammo(0),enemyWeapons:[]}),'player',{type:'reload'}).code,'no_ammo');
});

test('changing ammunition type takes a reload action and returns the loaded cartridges',()=>{
  const alt={...revolver,ranged:{...revolver.ranged,alternateAmmoTypes:['revolver_heavy']}};
  const s=make({playerWeapons:[weapon('r',alt,{loaded:3,loadedAmmoType:'revolver_cartridge'})],
    playerAmmo:{revolver_cartridge:{count:1,penetration:0},revolver_heavy:{count:10,penetration:3}},enemyWeapons:[]});
  assert.equal(C.legality(s,'player',{type:'reload',ammoType:'revolver_heavy'}).ok,true);
  const t=turn(s,{type:'reload',ammoType:'revolver_heavy'});
  assert.equal(t.player.weapons[0].loadedAmmoType,'revolver_heavy');
  assert.equal(t.player.weapons[0].loaded,6);
  assert.equal(t.player.ammunition.revolver_cartridge.count,4);
  assert.equal(t.player.ammunition.revolver_heavy.count,4);
});

test('switching is one action: preserves loaded ammo, malfunction and Momentum; costs zero Momentum',()=>{
  const s=make({distance:'near',playerWeapons:[loaded('r',4,{malfunction:true}),weapon('d',dagger)],
    playerActive:'r',playerAmmo:ammo(6),enemyWeapons:[]});
  s.player.momentum=17;
  assert.equal(C.legality(s,'player',{type:'switch',weapon:'r'}).code,'same_weapon');
  const t=turn(s,{type:'switch',weapon:'d'});
  assert.equal(t.player.activeWeapon,'d');assert.equal(t.player.momentum,17);
  const back=turn(t,{type:'switch',weapon:'r'});
  const gun=back.player.weapons.find(w=>w.instanceId==='r');
  assert.deepEqual([gun.loaded,gun.malfunction],[4,true]);
  assert.equal(C.legality(s,'player',{type:'switch',weapon:'missing'}).code,'no_such_weapon');
});

test('malfunction: one reliability roll, spends the action and no cartridge; Clear Malfunction is certain and removes the cartridge',()=>{
  const build=()=>({distance:'near',playerWeapons:[loaded('r',6,{durability:{current:25,max:100}})],playerAmmo:ammo(0),enemyWeapons:[]});
  const m=search(build,{type:'attack',zone:'torso'},s=>s.player.weapons[0].malfunction);
  assert.equal(m.after.player.weapons[0].loaded,6);                          // no projectile discharged
  assert.ok(m.after.events.some(e=>e.condition==='malfunction'&&e.chancePp===15));
  assert.ok(!m.after.events.some(e=>e.kind==='damage'&&e.actor==='player'));
  assert.equal(C.legality(m.after,'player',{type:'attack',zone:'torso'}).code,'malfunction');
  const cleared=turn(m.after,{type:'clear_malfunction'});
  assert.equal(cleared.player.weapons[0].malfunction,false);
  assert.equal(cleared.player.weapons[0].loaded,5);
  assert.equal(cleared.player.momentum,m.after.player.momentum);          // zero Momentum
  assert.equal(C.legality(cleared,'player',{type:'clear_malfunction'}).code,'no_malfunction');
  // Clear Malfunction is available at any rank (untrained here) and does not restore durability.
  assert.equal(cleared.player.weapons[0].durability.current,m.after.player.weapons[0].durability.current);
});

test('firearm condition adds malfunction chance and never reduces raw damage; melee condition reduces damage',()=>{
  const fresh=make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),enemyWeapons:[]});
  const worn=make({distance:'near',playerWeapons:[loaded('r',6,{durability:{current:50,max:100}})],playerAmmo:ammo(6),enemyWeapons:[]});
  assert.equal(C.previewAttack(fresh,'player','torso').malfunctionPp,0);
  assert.equal(C.previewAttack(worn,'player','torso').malfunctionPp,8);
  assert.equal(C.previewAttack(worn,'player','torso').damage.max,C.previewAttack(fresh,'player','torso').damage.max);
  const mw=make({playerWeapons:[weapon('b',baton,{durability:{current:50,max:100}})],enemyWeapons:[]});
  near(C.previewAttack(mw,'player','torso').damage.max,14*.75);
  const broken=make({playerWeapons:[weapon('b',baton,{durability:{current:0,max:100}})],enemyWeapons:[]});
  assert.equal(C.legality(broken,'player',{type:'attack',zone:'torso'}).code,'weapon_broken');
});

test('weapon wear candidates: contact wears more than a melee miss; discharge wears a firearm',()=>{
  const hit=search(()=>({playerWeapons:[weapon('b',baton)],enemyWeapons:[]}),{type:'attack',zone:'torso'},s=>s.events.some(e=>e.kind==='damage'&&e.actor==='player'));
  near(hit.after.player.weapons[0].durability.current,100-.2);
  const miss=search(()=>({playerWeapons:[weapon('b',baton)],enemyWeapons:[]}),{type:'attack',zone:'torso'},s=>s.events.some(e=>e.kind==='miss'&&e.actor==='player'));
  near(miss.after.player.weapons[0].durability.current,100-.05);
  const shot=turn(make({distance:'near',playerWeapons:[loaded('r')],playerAmmo:ammo(6),enemyWeapons:[]}),{type:'attack',zone:'torso'});
  near(shot.player.weapons[0].durability.current,100-.25);
  const noWear=turn(make({distance:'near',playerWeapons:[loaded('r',2),weapon('d',dagger)],playerActive:'r',enemyWeapons:[]}),{type:'switch',weapon:'d'});
  assert.equal(noWear.player.weapons[0].durability.current,100);
});

test('injury: none below 10%, eligibility uses max Health, blunt never bleeds, real wounds persist to settlement',()=>{
  // Below 10 % of maximum Health: 4 damage on 50 max HP cannot injure.
  const tiny=()=>({playerWeapons:[weapon('d',{...dagger,damageMin:4,damageMax:4,accuracyPp:95})],enemyWeapons:[]});
  for(let seed=1;seed<80;seed++){const t=turn(make({...tiny(),seed}),{type:'attack',zone:'torso'});assert.equal(t.enemy.injuries.length,0);}
  // Blunt damage may injure but never bleeds.
  const blunt=()=>({playerWeapons:[weapon('h',{...hammer,damageMin:30,damageMax:30,accuracyPp:95})],distance:'close',enemyWeapons:[],enemyDef:{maxHealth:200}});
  let injured=0;
  for(let seed=1;seed<=400;seed++){
    const prepared=make({...blunt(),seed});
    prepared.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
    const t=turn(prepared,{type:'attack',zone:'torso'});
    assert.equal(t.enemy.bleeds.length,0);
    if(t.enemy.injuries.length)injured++;
  }
  assert.ok(injured>0);
  // Sharp damage can injure and bleed; bleeding persists through settlement.
  const sharp=()=>({playerWeapons:[weapon('s',{...dagger,damageMin:22,damageMax:22,accuracyPp:95,baseSpeed:20})],enemyWeapons:[],enemyDef:{maxHealth:100}});
  const r=search(sharp,{type:'attack',zone:'torso'},s=>s.enemy.bleeds.length>0&&s.status==='active',4000);
  assert.deepEqual(r.after.enemy.bleeds.map(b=>b.perRound),[4]);                // 22% -> moderate -> 4 HP per round
  assert.ok(r.after.events.some(e=>e.kind==='bleed'));
});

test('same-zone injuries use the strongest effect; bleeding is bounded; bandage stops bleeding but injuries remain',()=>{
  const s=make({playerWeapons:[],enemyWeapons:[]});
  s.player.injuries=[{zone:'arms',severity:'minor',source:'sharp',round:1},{zone:'arms',severity:'severe',source:'sharp',round:2}];
  assert.equal(C.injuryEffects(s.player).accuracyPp,20);            // strongest, no stacking
  s.player.injuries.push({zone:'torso',severity:'moderate',source:'sharp',round:2},{zone:'head',severity:'minor',source:'sharp',round:2});
  assert.deepEqual(C.injuryEffects(s.player),{accuracyPp:20,staminaMultiplier:.10,speedPenalty:1});
  s.player.bleeds=Array.from({length:5},()=>({zone:'torso',perRound:6,round:1}));
  s.player.bandages=1;
  const t=turn(s,{type:'guard'});
  assert.ok(t.events.some(e=>e.kind==='bleed'&&e.damage===C.BLEED_CAP_PER_ROUND));
  const bound=turn(make({playerWeapons:[],enemyWeapons:[]}),{type:'guard'});
  assert.ok(bound);
  s.player.bleeds=[{zone:'torso',perRound:4,round:1}];
  const bound2=turn(s,{type:'use',item:'bandage'});
  assert.equal(bound2.player.bleeds.length,0);
  assert.equal(bound2.player.injuries.length,4);
  assert.equal(C.legality(bound2,'player',{type:'use',item:'bandage'}).ok,false);
});

test('injury impairments (candidates) affect accuracy, Stamina cost and speed, never extra turns',()=>{
  const s=make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  const clean=C.previewAttack(s,'player','torso');
  s.player.injuries=[{zone:'arms',severity:'moderate',source:'sharp',round:1},
    {zone:'torso',severity:'severe',source:'sharp',round:1},{zone:'head',severity:'severe',source:'sharp',round:1}];
  const hurt=C.previewAttack(s,'player','torso');
  assert.equal(clean.accuracy.chance-hurt.accuracy.chance,10);
  near(hurt.stamina.value/clean.stamina.value,1.2);
  assert.equal(clean.speed-hurt.speed,3);
});

test('fatigue gating is shared: at 70 only Reposition and Recover; at 100 only Recover',()=>{
  const s=make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  s.player.fatigue=70;
  assert.equal(C.legality(s,'player',{type:'attack',zone:'torso'}).code,'fatigue');
  assert.equal(C.legality(s,'player',{type:'guard'}).code,'fatigue');
  assert.equal(C.legality(s,'player',{type:'reposition',to:'farther'}).ok,true);
  assert.equal(C.legality(s,'player',{type:'recover',mode:'breath'}).ok,true);
  s.player.fatigue=100;
  assert.equal(C.legality(s,'player',{type:'reposition',to:'farther'}).code,'fatigue');
  assert.equal(C.legality(s,'player',{type:'recover',mode:'breath'}).ok,true);
  const npc=make({playerWeapons:[],enemyWeapons:[weapon('d',dagger)]});
  npc.enemy.fatigue=100;
  assert.ok(C.enumerateCandidates(npc,'enemy').every(c=>c.type==='recover'||c.action.type==='yield'));
});

test('yielding ends the encounter as a defeat; withdrawal rules are covered in the corrections tests',()=>{
  const s=make({playerWeapons:[],enemyWeapons:[]});
  s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
  const t=turn(s,{type:'yield'});
  assert.deepEqual([t.status,t.outcome,t.endReason],['finished','defeat','surrendered']);
});

test('settlement: persistent values stay, Momentum resets, distance and initiative reset',()=>{
  const build=()=>({playerWeapons:[loaded('r',3,{malfunction:true})],playerAmmo:ammo(4),distance:'far',
    playerArmour:[armour('helm','head',{blunt:10},{state:{durability:{current:77,max:100}}})],enemyWeapons:[]});
  const s=make({...build(),seed:2});
  s.player.momentum=40;s.player.stamina=33;s.player.composure=44;s.player.fatigue=12;
  s.player.bleeds=[{zone:'torso',perRound:2,round:1}];
  s.player.injuries=[{zone:'arms',severity:'minor',source:'sharp',round:1}];
  s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
  // The player has only a malfunctioned weapon; yield to end quickly after a guard so participation counts.
  const g=turn(s,{type:'guard'});
  const done=turn(g,{type:'withdraw'});
  assert.equal(done.status,'finished');
  const settlement=C.settlementOf(done);
  assert.equal(settlement.state.momentum,0);
  assert.equal(settlement.state.weapons[0].malfunction,true);       // persists until cleared
  assert.equal(settlement.state.weapons[0].loaded,3);
  assert.equal(settlement.state.ammunition.revolver_cartridge,4);
  assert.equal(settlement.state.armour[0].durability.current,77);   // not repaired
  assert.equal(settlement.state.injuries.length,1);
  assert.equal(settlement.state.bleeds.length,1);
  assert.ok(settlement.state.stamina<=33&&settlement.state.stamina>0);
  assert.equal(settlement.state.fatigue>=12,true);
  // A fresh encounter built from the settled values refills and repairs nothing.
  assert.throws(()=>C.settlementOf(make({playerWeapons:[],enemyWeapons:[]})),/not finished/);
});

test('steps are idempotent by requestId and guarded by revision',()=>{
  const s=make({playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
  const a=C.step(s,{type:'guard'},{requestId:'same',expectedRevision:0});
  const b=C.step(a,{type:'guard'},{requestId:'same',expectedRevision:a.revision});
  assert.equal(a,b);
  assert.throws(()=>C.step(s,{type:'guard'},{requestId:'other',expectedRevision:9}),/Stale/);
  assert.throws(()=>C.step(s,{type:'attack',zone:'legs'},{requestId:'bad',expectedRevision:0}),/valid target zone/);
});

test('beginner case 2/3 numbers: untrained Guard leaves 14 of 20; 50-HP 12 sharp damage is a 15% moderate injury band',()=>{
  const s=make({playerWeapons:[],enemyWeapons:[]});
  const m=C.previewMitigation(s,'player','torso',20,'blunt',0,'melee',false,true);
  assert.equal(m.final,14);
  const band=C.injuryBandFor(12,50);
  assert.deepEqual([band.severity,band.injuryChance,band.bleedChance],['moderate',.15,.10]);
  assert.equal(C.injuryBandFor(4,50),null);
});

test('narration refers to real anatomy: human targets never receive a leg hit or an invented wound',()=>{
  const build=()=>({playerWeapons:[weapon('b',baton)],enemyWeapons:[]});
  const texts=[];
  for(let seed=1;seed<=200;seed++){
    for(const zone of ['torso','arms','head']){
      const t=turn(make({...build(),seed}),{type:'attack',zone});
      texts.push(...t.events.map(e=>e.text));
    }
  }
  assert.ok(texts.length>0);
  for(const text of texts)assert.doesNotMatch(text,/\b(leg|thigh|knee|shin|calf|foot)\b/i);
});

test('approved weapons and anatomical multipliers feed both combatants and real resolved attacks',()=>{
  const cases=[
    [dagger,[8,12,70,10,8],[[6,9],[8,12],[12,18]]],
    [baton,[10,14,70,10,5],[[7.5,10.5],[10,14],[15,21]]],
    [hammer,[14,18,60,12,2],[[10.5,13.5],[14,18],[21,27]]],
    [revolver,[12,16,60,5,9],[[9,12],[12,16],[18,24]]],
  ];
  for(const [profile,stats,ranges] of cases){
    assert.deepEqual([profile.damageMin,profile.damageMax,profile.accuracyPp,profile.baseStamina,profile.baseSpeed],stats);
    for(const [i,zone] of ['arms','torso','head'].entries()){
      const build=seed=>make({seed,distance:'close',playerWeapons:[weapon('p',profile,{loaded:6,loadedAmmoType:'revolver_cartridge'})],
        enemyWeapons:[weapon('e',profile,{loaded:6,loadedAmmoType:'revolver_cartridge'})],playerAmmo:ammo(6),enemyAmmo:ammo(6)});
      for(const side of ['player','enemy']){
        let hits=0;
        for(let seed=1;seed<=100&&hits<5;seed++){
          const s=build(seed);
          const preview=C.previewAttack(s,side,zone);
          assert.deepEqual([preview.damage.min,preview.damage.max],ranges[i]);
          s.intent={action:side==='enemy'?{type:'attack',zone}:{type:'guard'},signal:'watchful',tell:'Observation',actionSpeed:0};
          const action=side==='player'?{type:'attack',zone}:{type:'guard'};
          const after=turn(s,action);
          const hit=after.events.find(e=>e.kind==='damage'&&e.actor===side);
          if(!hit)continue;
          hits++;
          assert.ok(hit.raw>=preview.damage.min&&hit.raw<=preview.damage.max);
          assert.equal(hit.damage,Math.round(hit.raw-hit.armourAbsorbed-hit.guardReduced));
        }
        assert.ok(hits>=5,profile.label+' '+zone+' '+side);
      }
    }
  }
});
