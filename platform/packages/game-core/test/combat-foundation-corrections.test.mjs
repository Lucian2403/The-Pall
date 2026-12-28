import test from 'node:test';
import assert from 'node:assert/strict';
import {C,make,turn,weapon,armour,dagger,baton,revolver} from './combat-foundation-fixtures.mjs';

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,`${a} !== ${b}`);
const ammo=n=>({revolver_cartridge:{count:n,penetration:0}});
const gun=(id='r',n=6,extra={})=>weapon(id,revolver,{loaded:n,loadedAmmoType:'revolver_cartridge',...extra});
const guard=s=>{s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};return s;};
const base=(o={})=>make({playerWeapons:[],enemyWeapons:[],...o});

/* ---------- Withdrawal ---------- */
test('withdrawal: unavailable at Contact and Close, offered at Near and Far',()=>{
  for(const d of ['contact','close']){
    const s=base({distance:d});
    const v=C.legality(s,'player',{type:'withdraw'});
    assert.equal(v.ok,false);assert.equal(v.code,'withdraw_blocked');
    assert.ok(!C.enumerateCandidates(s,'enemy').some(c=>c.action.type==='withdraw'));
  }
  for(const d of ['near','far']){
    assert.equal(C.legality(base({distance:d}),'player',{type:'withdraw'}).ok,true);
    assert.ok(C.enumerateCandidates(base({distance:d}),'enemy').some(c=>c.action.type==='withdraw'));
  }
});

test('withdrawal at Near is a provisional probability; failure spends the action and Stamina and the fight continues',()=>{
  let ok=0,fail=0;
  for(let seed=1;seed<=300;seed++){
    const s=guard(base({distance:'near',seed}));
    const t=turn(s,{type:'withdraw'});
    if(t.status==='finished'){ok++;assert.deepEqual([t.outcome,t.endReason],['escaped','withdrew']);}
    else{fail++;assert.ok(t.player.stamina<s.player.stamina);assert.ok(t.events.some(e=>e.condition==='withdraw_failed'));}
  }
  assert.ok(ok>0&&fail>0);
  const rate=ok/(ok+fail);
  assert.ok(Math.abs(rate-C.BALANCING_CANDIDATES.withdrawNearChance)<.1,String(rate));
});

test('withdrawal at Far is certain if still at Far at execution; an earlier approach changes the rule that applies',()=>{
  for(let seed=1;seed<=60;seed++){
    const t=turn(guard(base({distance:'far',seed})),{type:'withdraw'});
    assert.deepEqual([t.status,t.outcome],['finished','escaped']);
  }
  // The opponent resolves its approach first (speed 8 > withdraw 5): Near rules now apply, so it is not certain.
  let failed=0;
  for(let seed=1;seed<=200;seed++){
    const s=base({distance:'far',seed});
    s.intent={action:{type:'reposition',to:'closer'},signal:'repositioning',tell:'x',actionSpeed:8};
    const t=turn(s,{type:'withdraw'});
    assert.equal(t.distance,'near');
    if(t.status==='active')failed++;
  }
  assert.ok(failed>0);
  // Approach to Close: withdrawal cannot succeed at all.
  const s=base({distance:'near',seed:3});
  s.intent={action:{type:'reposition',to:'closer'},signal:'repositioning',tell:'x',actionSpeed:8};
  const t=turn(s,{type:'withdraw'});
  assert.equal(t.distance,'close');assert.equal(t.status,'active');
});

/* ---------- Evasive repositioning ---------- */
test('evasion: the committed attack still executes, misses automatically and consumes Stamina, ammunition and durability',()=>{
  const rifle={kind:'weapon',family:'rifle',label:'Rifle',specialization:'Rifles',damageType:'ballistic',attackProfile:'ballistic',
    damageMin:25,damageMax:30,accuracyPp:70,baseStamina:8,baseSpeed:3,handling:'DEX',strengthDamage:false,wear:'firearm',
    ranged:{ammoType:'rifle_round',capacity:5,baseMalfunctionPp:0}};
  const s=base({distance:'close',seed:4,playerWeapons:[weapon('pd',dagger)],
    enemyWeapons:[weapon('rf',rifle,{loaded:5,loadedAmmoType:'rifle_round',durability:{current:100,max:100}})]});
  s.intent={action:{type:'attack',zone:'torso'},signal:'threatening',tell:'x',actionSpeed:3};
  assert.equal(C.legality(s,'enemy',s.intent.action).ok,true);            // legal when committed
  const before=s.enemy.stamina;
  const t=turn(s,{type:'reposition',to:'closer'});                         // speed 8 resolves before the rifle (3)
  assert.equal(t.distance,'contact');
  const miss=t.events.find(e=>e.kind==='miss'&&e.actor==='enemy');
  assert.equal(miss.automatic,true);assert.equal(miss.reason,'out_of_reach');
  assert.ok(t.enemy.stamina<before);                                       // Stamina consumed
  assert.equal(t.enemy.weapons[0].loaded,4);                               // cartridge consumed
  near(t.enemy.weapons[0].durability.current,100-.25);                     // discharge wear
  assert.equal(t.enemy.weapons[0].malfunction,false);                      // no reliability roll
  assert.ok(!t.events.some(e=>e.kind==='damage'));
  assert.equal(t.player.momentum,C.MOMENTUM.move);                         // +5 for the evasion
  assert.equal(t.player.stats.evasions,1);assert.equal(t.player.stats.meaningful,1);
  assert.equal(t.player.stats.credits.Defense,1);
});

test('evasion: an automatically missing firearm attack takes the normal malfunction check',()=>{
  const rifle=(baseMalfunctionPp)=>({kind:'weapon',family:'rifle',label:'Rifle',specialization:'Rifles',damageType:'ballistic',attackProfile:'ballistic',
    damageMin:25,damageMax:30,accuracyPp:70,baseStamina:8,baseSpeed:3,handling:'DEX',strengthDamage:false,wear:'firearm',
    ranged:{ammoType:'rifle_round',capacity:5,baseMalfunctionPp}});
  const run=(pp,seed=4)=>{
    const s=base({distance:'close',seed,playerWeapons:[weapon('pd',dagger)],
      enemyWeapons:[weapon('rf',rifle(pp),{loaded:5,loadedAmmoType:'rifle_round',durability:{current:100,max:100}})]});
    s.intent={action:{type:'attack',zone:'torso'},signal:'threatening',tell:'x',actionSpeed:3};
    return {s,t:turn(s,{type:'reposition',to:'closer'})};
  };
  const {s,t}=run(100);
  assert.equal(t.distance,'contact');
  const gun=t.enemy.weapons[0];
  assert.equal(gun.malfunction,true);
  assert.equal(gun.loaded,5);                                              // no shot fired, nothing consumed
  assert.equal(gun.durability.current,100);
  assert.ok(t.events.some(e=>e.condition==='malfunction'&&e.actor==='enemy'&&e.automatic===true));
  assert.ok(!t.events.some(e=>e.kind==='miss'&&e.actor==='enemy'));
  assert.ok(t.enemy.stamina<s.enemy.stamina);                              // the committed Stamina is still spent
  assert.equal(t.player.momentum,C.MOMENTUM.move);                         // evasion rewards are kept
  assert.equal(t.player.stats.evasions,1);assert.equal(t.player.stats.credits.Defense,1);
  const clean=run(0).t.enemy.weapons[0];
  assert.deepEqual([clean.malfunction,clean.loaded],[false,4]);
  // The chance comes from the ordinary preview, so a mid-range value malfunctions some of the time.
  let hits=0;
  for(let seed=1;seed<=200;seed++)if(run(50,seed).t.enemy.weapons[0].malfunction)hits++;
  assert.ok(hits>40&&hits<160,String(hits));
});

test('evasion: a technique spends its Momentum; a melee attack wears the weapon as a miss',()=>{
  const s=base({distance:'close',seed:5,playerWeapons:[weapon('pd',dagger)],
    enemyWeapons:[weapon('d2',dagger)],enemyDef:{skills:{Melee:1}}});
  s.enemy.momentum=40;
  s.intent={action:{type:'ability',ability:'quick_cut',zone:'arms'},signal:'heavy threat',tell:'x',actionSpeed:8};
  s.player.weapons[0].profile={...dagger,baseSpeed:20};
  const t=turn(s,{type:'reposition',to:'farther'});
  assert.equal(t.distance,'near');
  assert.equal(t.enemy.momentum,20);
  near(t.enemy.weapons[0].durability.current,100-C.BALANCING_CANDIDATES.weaponWear.meleeMiss);
  assert.ok(t.enemy.stamina<s.enemy.stamina);
});

test('incapacitation before execution cancels the attack and consumes nothing',()=>{
  let found=false;
  for(let seed=1;seed<=800&&!found;seed++){
    const s=base({seed,playerWeapons:[weapon('d',{...dagger,damageMin:60,damageMax:60,accuracyPp:100,baseSpeed:20})],
      enemyWeapons:[gun('r',6)],enemyAmmo:ammo(6),enemyCurrent:{hp:10},distance:'close'});
    s.intent={action:{type:'attack',zone:'torso'},signal:'threatening',tell:'x',actionSpeed:9};
    const t=turn(s,{type:'attack',zone:'torso'});
    if(t.status==='finished'&&t.outcome==='victory'){
      found=true;
      assert.equal(t.enemy.stamina,s.enemy.stamina);
      assert.equal(t.enemy.weapons[0].loaded,6);
      assert.equal(t.enemy.weapons[0].durability.current,100);
      assert.ok(!t.events.some(e=>e.actor==='enemy'&&(e.kind==='miss'||e.kind==='damage')));
    }
  }
  assert.ok(found);
});

/* ---------- Bleeding ---------- */
test('bleeding: wounds persist individually, total per round is capped at 12',()=>{
  const s=base();
  s.player.bleeds=Array.from({length:5},(_,i)=>({zone:'torso',perRound:6,round:i}));
  const t=turn(guard(s),{type:'guard'});
  assert.equal(t.player.bleeds.length,5);                              // nothing merged or dropped
  assert.equal(s.player.hp-t.player.hp,12);
  assert.equal(C.bleedDamageThisRound([2,4]),6);
  assert.equal(C.bleedDamageThisRound([6,6,6]),12);
  assert.equal(C.BLEED_CAP_PER_ROUND,12);
});

test('bandage: one bandage treats the most severe bleeding wound only; no Health, injuries unchanged',()=>{
  const s=guard(base());
  s.player.bandages=2;s.player.hp=30;
  s.player.bleeds=[{zone:'arms',perRound:2,round:1},{zone:'torso',perRound:6,round:1},{zone:'head',perRound:4,round:1}];
  s.player.injuries=[{zone:'arms',severity:'minor',source:'sharp',round:1}];
  const t=turn(s,{type:'use',item:'bandage'});
  assert.deepEqual(t.player.bleeds.map(b=>b.perRound).sort(),[2,4]);
  assert.equal(t.player.bandages,1);
  assert.deepEqual(t.player.injuries,s.player.injuries);
  // Remaining bleeding of 6 HP is the only Health change: no restoration.
  assert.equal(t.player.hp,30-6);
});

/* ---------- Cover ---------- */
test('cover: −50 pp incoming ranged, −15 pp outgoing ranged, melee unaffected',()=>{
  const ranged=make({distance:'near',terrain:{cover:true},playerWeapons:[gun('r')],playerAmmo:ammo(6),enemyWeapons:[weapon('d',dagger)]});
  const clean=C.previewAttack(ranged,'player','torso').accuracy.chance;
  ranged.enemy.cover=true;
  assert.equal(clean-C.previewAttack(ranged,'player','torso').accuracy.chance,50);
  ranged.enemy.cover=false;ranged.player.cover=true;
  assert.equal(clean-C.previewAttack(ranged,'player','torso').accuracy.chance,15);
  ranged.enemy.cover=true;
  assert.equal(clean-C.previewAttack(ranged,'player','torso').accuracy.raw,65);   // both penalties add (raw, before the 5% floor)
  const melee=make({distance:'contact',terrain:{cover:true},playerWeapons:[weapon('b',baton)],enemyWeapons:[weapon('d',dagger)]});
  const m=C.previewAttack(melee,'player','torso').accuracy.chance;
  melee.enemy.cover=true;melee.player.cover=true;
  assert.equal(C.previewAttack(melee,'player','torso').accuracy.chance,m);
  assert.deepEqual({...C.COVER_ACCURACY_PP},{incomingRanged:50,outgoingRanged:15});
});

test('cover: entering and leaving each cost one Reposition action; attacking does not remove it',()=>{
  const s=make({distance:'contact',seed:2,terrain:{cover:true},playerWeapons:[weapon('b',baton)],enemyWeapons:[]});
  assert.equal(C.legality(s,'player',{type:'reposition',to:'leave_cover'}).code,'not_in_cover');
  const inCover=turn(guard(s),{type:'reposition',to:'cover'});
  assert.equal(inCover.player.cover,true);assert.equal(inCover.round,s.round+1);
  assert.ok(inCover.player.stamina<s.player.stamina);
  assert.equal(C.legality(inCover,'player',{type:'reposition',to:'cover'}).code,'in_cover');
  const attacked=turn(guard(inCover),{type:'attack',zone:'torso'});
  assert.equal(attacked.player.cover,true);
  const out=turn(guard(attacked),{type:'reposition',to:'leave_cover'});
  assert.equal(out.player.cover,false);assert.equal(out.round,attacked.round+1);
  assert.equal(C.legality(base({terrain:{cover:false}}),'player',{type:'reposition',to:'cover'}).code,'no_cover');
});

/* ---------- Malfunction ---------- */
test('malfunction: no firing, reloading or ammunition change; switching and clearing stay available',()=>{
  const alt={...revolver,ranged:{...revolver.ranged,alternateAmmoTypes:['revolver_heavy']}};
  const s=make({distance:'near',playerWeapons:[weapon('r',alt,{loaded:3,loadedAmmoType:'revolver_cartridge',malfunction:true}),weapon('d',dagger)],
    playerActive:'r',playerAmmo:{revolver_cartridge:{count:6,penetration:0},revolver_heavy:{count:6,penetration:2}},enemyWeapons:[]});
  assert.equal(C.legality(s,'player',{type:'attack',zone:'torso'}).code,'malfunction');
  assert.equal(C.legality(s,'player',{type:'reload'}).code,'malfunction');
  assert.equal(C.legality(s,'player',{type:'reload',ammoType:'revolver_heavy'}).code,'malfunction');
  assert.equal(C.legality(s,'player',{type:'switch',weapon:'d'}).ok,true);
  assert.equal(C.legality(s,'player',{type:'clear_malfunction'}).ok,true);
  const cleared=turn(guard(s),{type:'clear_malfunction'});
  assert.equal(C.legality(cleared,'player',{type:'reload'}).ok,true);
  assert.ok(!C.enumerateCandidates(s,'player').some(c=>c.action.type==='reload'));
});

/* ---------- Experience ---------- */
function finished(kind,{meaningful=2,practice=false,recovery=[]}={}){
  const s=base({distance:kind==='escaped'?'far':'close',seed:3,practice,recovery});
  s.player.stats.meaningful=meaningful;
  if(kind==='escaped'){guard(s);return turn(s,{type:'withdraw'});}
  if(kind==='defeat'){guard(s);return turn(s,{type:'yield'});}
  s.intent={action:{type:'yield'},signal:'uncertain',tell:'x',actionSpeed:5};
  return turn(s,{type:'recover',mode:'breath'});
}
test('experience table: base victory 250, defeat 100, withdrawal 50, insufficient participation 0',()=>{
  assert.deepEqual({...C.BALANCING_CANDIDATES.combatXp},{victory:250,defeat:100,withdrawal:50,insufficient:0});
  const v=C.settlementOf(finished('victory'));
  assert.deepEqual([v.outcome,v.experience.armsXp,v.experience.reason],['victory',250,'victory']);
  const d=C.settlementOf(finished('defeat'));
  assert.deepEqual([d.outcome,d.experience.armsXp],['defeat',100]);
  const w=C.settlementOf(finished('escaped'));
  assert.deepEqual([w.outcome,w.experience.armsXp],['escaped',50]);
  for(const kind of ['victory','defeat','escaped']){
    const one=C.settlementOf(finished(kind,{meaningful:1}));
    assert.deepEqual([one.experience.armsXp,one.experience.reason,one.experience.meaningful],[0,'insufficient',false]);
    assert.deepEqual(one.experience.specialisationCredits,{});
  }
  assert.equal(C.MIN_MEANINGFUL_ACTIONS,2);
});

test('learning difficulty scales the base reward against the recommended Arms level, with a permanent 25% floor',()=>{
  const fight=finished('victory');                                      // recommended Arms level defaults to 5
  assert.equal(fight.recommendedArms,5);
  const xp=level=>C.settlementOf(fight,'player',level).experience;
  const expected=[[0,375],[2,325],[4,275],[5,250],[10,187.5],[15,125],[25,62.5],[26,62.5],[60,62.5],[100,62.5]];
  for(const [level,value] of expected)assert.equal(xp(level).armsXp,value,`Arms ${level}`);
  assert.deepEqual([xp(5).learningPercent,xp(0).learningPercent,xp(100).learningPercent],[100,150,25]);
  assert.deepEqual([xp(10).baseXp,xp(10).recommendedArms,xp(10).armsLevel],[250,5,10]);
  // Exact fractions are what the store accumulates.
  assert.deepEqual(xp(10).armsXpExact,{numerator:'375',denominator:'2'});
  // Defeat and withdrawal use the same curve; insufficient participation and practice stay at zero at every level.
  assert.equal(C.settlementOf(finished('defeat'),'player',100).experience.armsXp,25);
  assert.equal(C.settlementOf(finished('escaped'),'player',100).experience.armsXp,12.5);
  assert.equal(C.settlementOf(finished('victory',{meaningful:1}),'player',0).experience.armsXp,0);
  assert.equal(C.settlementOf(finished('victory',{practice:true}),'player',0).experience.armsXp,0);
});

test('a veteran template recommends a higher Arms level than a novice opponent',()=>{
  assert.equal(C.NPC_TEMPLATES['practice-hammer'].recommendedArms,10);
  assert.equal(C.NPC_TEMPLATES['practice-dagger'].recommendedArms,undefined);   // falls back to the default of 5
  assert.equal(base().recommendedArms,C.BALANCING_CANDIDATES.defaultRecommendedArms);
  assert.equal(C.BALANCING_CANDIDATES.defaultRecommendedArms,5);
});

test('practice encounters award no persistent experience',()=>{
  const p=C.settlementOf(finished('victory',{practice:true}));
  assert.deepEqual([p.experience.armsXp,p.experience.practice,p.experience.reason],[0,true,'practice']);
});

test('meaningful actions: real damage, mitigating Guard and evasion each count once per action',()=>{
  let dealt=null;
  for(let seed=1;seed<=400&&!dealt;seed++){
    const s=make({seed,playerWeapons:[weapon('d',dagger)],enemyWeapons:[]});
    s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
    const t=turn(s,{type:'attack',zone:'torso'});
    if(t.events.some(e=>e.kind==='damage'&&e.actor==='player'&&e.damage>0))dealt=t;
  }
  assert.equal(dealt.player.stats.meaningful,0===1?0:dealt.player.stats.meaningful);
  assert.ok(dealt);
  // The enemy guarded the blow: a mitigating Guard is meaningful for the guarder.
  assert.equal(dealt.enemy.stats.meaningful,1);assert.equal(dealt.enemy.stats.credits.Defense,1);
  assert.equal(dealt.player.stats.meaningful,1);assert.equal(dealt.player.stats.credits.Melee,1);
  // A miss and an ineffective Guard add nothing.
  const quiet=turn(guard(base()),{type:'guard'});
  assert.equal(quiet.player.stats.meaningful+quiet.enemy.stats.meaningful,0);
});

test('specialisation credit follows successful actions, not the weapon held at settlement',()=>{
  let state=null;
  for(let seed=1;seed<=400&&!state;seed++){
    const s=make({seed,distance:'near',playerWeapons:[weapon('b',baton),gun('r')],playerActive:'b',playerAmmo:ammo(6),enemyWeapons:[]});
    s.distance='contact';s.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
    const t=turn(s,{type:'attack',zone:'torso'});
    if(t.player.stats.credits.Melee)state=t;
  }
  assert.ok(state);
  state.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
  const sw=turn(state,{type:'switch',weapon:'r'});
  sw.distance='far';sw.intent={action:{type:'guard'},signal:'watchful',tell:'x',actionSpeed:10};
  const done=turn(sw,{type:'withdraw'});
  done.player.stats.meaningful=Math.max(2,done.player.stats.meaningful);    // overall meaningful participation is required
  assert.equal(C.weaponOf(done.player).profile.specialization,'Pistols');   // holding a pistol at the end
  const credits=C.settlementOf(done).experience.specialisationCredits;
  assert.ok(credits.Melee>=1);assert.equal(credits.Pistols,undefined);
});

/* ---------- Defeat recovery ---------- */
test('defeat recovery options are defined by the encounter and reported at settlement',()=>{
  const city=C.settlementOf(finished('defeat',{recovery:['home','clinic']}));
  assert.deepEqual([city.recovery.pending,city.recovery.options],[true,['home','clinic']]);
  assert.equal(C.settlementOf(finished('victory',{recovery:['home','clinic']})).recovery.pending,false);
  assert.equal(C.settlementOf(finished('defeat')).recovery.pending,false);        // an encounter that offers none
  assert.deepEqual(C.settlementOf(finished('defeat',{recovery:['home']})).recovery.options,['home']);
});

/* ---------- NPC parity ---------- */
test('NPC uses the new rules: leave cover is a candidate only when in cover; no reload while malfunctioned',()=>{
  const s=make({distance:'near',terrain:{cover:true},playerWeapons:[weapon('d',dagger)],enemyWeapons:[gun('r',2,{malfunction:true})],enemyAmmo:ammo(6)});
  assert.ok(!C.enumerateCandidates(s,'enemy').some(c=>c.action.type==='reload'));
  assert.ok(!C.enumerateCandidates(s,'enemy').some(c=>c.action.type==='reposition'&&c.action.to==='leave_cover'));
  s.enemy.cover=true;
  assert.ok(C.enumerateCandidates(s,'enemy').some(c=>c.action.type==='reposition'&&c.action.to==='leave_cover'));
  assert.equal(C.legality(s,'enemy',C.decideNpcAction(s,'enemy')).ok,true);
});
