import test from 'node:test';
import assert from 'node:assert/strict';
import {PROGRESSION_IDENTITIES} from '../dist/character/progression-identities.js';
import {
  classifyProfessions, eligibleCandidates, professionKey, emptyBoardHistory,
  recordBoardIssuance, selectBoardCandidate, selectDirectCandidate,
} from '../dist/jobs/generator-selection.js';
import {
  emptyBoard, generateBoard, replaceBoardOffer, generateDirectOffer, replaceDirectOffer,
} from '../dist/jobs/generator.js';
import {enumerateReferenceCandidates, referenceOfferIssuer} from '../dist/jobs/reference-generator.js';
import {REFERENCE_JOBS} from '../dist/jobs/reference-catalogue.js';
import {snapshotContract} from '../dist/jobs/contract-validation.js';

const majors = Object.keys(PROGRESSION_IDENTITIES);
const allSpecs = Object.values(PROGRESSION_IDENTITIES).flat();
const site = {employer:'fixture-employer', workplace:'fixture-workplace'};
const noDraw = () => { throw Error('unexpected random draw'); };
const first = () => 0;
const progression = (levels = {}, ranks = {}) => ({
  rawMajor: {...Object.fromEntries(majors.map(m=>[m,0])), ...levels},
  rank: {...Object.fromEntries(allSpecs.map(s=>[s,0])), ...ranks},
});
const candidate = (candidateId, major, specialization, changes = {}) => ({
  candidateId, family:'fixture-'+candidateId, major, specialization, ...site,
  minimumMajor:0, recommendedMajor:5, minimumRank:0, otherRequirementsMet:true,
  terms:Object.freeze({fixture:candidateId}), ...changes,
});
const context = (candidates, p = progression(), availableSites = [site]) =>
  ({candidates, progression:p, availableSites});
function issueFixture(owner = 'character') {
  let serial = 0;
  return (c, source) => Object.freeze({
    identity:Object.freeze({contractId:'contract-'+(++serial), characterId:owner, source:Object.freeze({...source})}),
    family:c.family, major:c.major, specialization:c.specialization,
    employer:c.employer, workplace:c.workplace, terms:c.terms,
  });
}
const occupied = board => board.slots.filter(s=>s.status==='offered'||s.status==='reserved').map(s=>s.offer);
const choose = (pool, p, retained=[], history=emptyBoardHistory(), draw=first) =>
  selectBoardCandidate(context(pool,p),retained,history,draw);
const expectedError = message => error => error instanceof Error && error.message===message;
const a = candidate('a','Arms','Melee');
const b = candidate('b','Arms','Pistols');
const c = candidate('c','Industry','Hauling');
const d = candidate('d','Mechanics','Pressure Systems');
const e = candidate('e','Fieldcraft','Foraging');
const f = candidate('f','Commerce','Contracts');
const g = candidate('g','Medicine','First Aid');
const h = candidate('h','Scholarship','Investigation');
const i = candidate('i','Craftsmanship','Smithing');

test('GEN-02.01/.02 complete raw classification at inclusive thresholds',()=>{
  assert.deepEqual(Object.values(classifyProfessions(progression())),Array(8).fill('exploratory'));
  const p=progression({Arms:50,Industry:40,Mechanics:39,Commerce:15,Medicine:14,Fieldcraft:1});
  assert.deepEqual(classifyProfessions(p),{
    Arms:'established',Fieldcraft:'developing',Industry:'established',Mechanics:'developing',
    Craftsmanship:'exploratory',Medicine:'developing',Scholarship:'exploratory',Commerce:'developing',
  });
  assert.equal(classifyProfessions(progression({Arms:25,Industry:15})).Industry,'established');
  assert.equal(classifyProfessions(progression({Arms:26,Industry:15})).Industry,'developing');
  assert.equal(classifyProfessions(progression({Arms:15,Industry:14})).Arms,'established');
  assert.equal(classifyProfessions(progression({Arms:15,Industry:14})).Industry,'developing');
  assert.equal(classifyProfessions(progression({Arms:100,Industry:90})).Industry,'established');
});

test('GEN-05 reject partial, cosmetic, effective-only and invalid progression',()=>{
  const p=progression();
  const missing=progression();delete missing.rawMajor.Arms;
  const missingRank=progression();delete missingRank.rank.Melee;
  for(const bad of [missing,missingRank,{rawMajor:{Industry:1},rank:p.rank},
    progression({Arms:-1}),progression({Arms:101}),progression({Arms:1.1}),progression({Arms:'1'}),
    progression({}, {Melee:7}),progression({}, {Melee:1.5}),
    {...p, effectiveMajor:p.rawMajor},progression({Unknown:1}),progression({}, {Trauma:1})])
    assert.throws(()=>classifyProfessions(bad),expectedError('invalid_generation_progression'));
});

test('GEN-03.01 / GEN-05 eligibility, correct specialization, compatible employer and workplace',()=>{
  const p=progression({Industry:4},{Hauling:1});
  const above=candidate('above','Industry','Hauling',{minimumMajor:4,recommendedMajor:9,minimumRank:1});
  const blocked=[
    candidate('level','Industry','Hauling',{minimumMajor:5,recommendedMajor:8}),
    candidate('rank','Industry','Hauling',{minimumRank:2}),
    candidate('other-rank','Industry','Mining',{minimumRank:1}),
    candidate('equipment','Industry','Hauling',{otherRequirementsMet:false}),
    candidate('employer','Industry','Hauling',{employer:'another'}),
    candidate('workplace','Industry','Hauling',{workplace:'another'}),
  ];
  assert.deepEqual(eligibleCandidates(context([above,...blocked],p)),[above]);
  assert.equal(choose([above,...blocked],p,[],emptyBoardHistory(),noDraw),above);
  assert.equal(selectDirectCandidate(context(blocked,p),site,noDraw),null);
  assert.equal(eligibleCandidates(context([c],progression())).length,1); // rank0, raw0
  for(const bad of [{...a,specialization:'Hauling'},{...a,major:'invented'},
    {...a,minimumMajor:6},{...a,recommendedMajor:6},{...a,minimumRank:7},
    {...a,otherRequirementsMet:undefined},{...a,candidateId:''}])
    assert.throws(()=>eligibleCandidates(context([bad])),expectedError('invalid_generation_candidate'));
  assert.throws(()=>eligibleCandidates(context([a,a])),expectedError('invalid_generation_candidate'));
  assert.equal(eligibleCandidates(context([{...a,recommendedMajor:6,minimumGapException:true}])).length,1);
});

test('nine registered candidates never expand the six-slot general board',()=>{
 const pool=[a,b,c,d,e,f,g,h,i];
 const board=generateBoard(emptyBoard('character','general'),context(pool),first,issueFixture());
 assert.equal(pool.length,9);
 assert.equal(board.slots.length,6);
 assert.equal(occupied(board).length,6);
 assert.equal(board.history.ordinal,6);
 assert.equal(generateBoard(board,context(pool),first,issueFixture()),board);
});
test('GEN-02.03 / GEN-03.01/.02 feasible 2–2–2 and diversity across all eight Major Skills',()=>{
  const p=progression({Arms:30,Industry:25,Mechanics:10,Commerce:5});
  const board=generateBoard(emptyBoard('character','general'),context([a,b,c,d,e,f,g,h,i],p),first,issueFixture());
  const offers=occupied(board), classes=classifyProfessions(p);
  assert.equal(offers.length,6);
  assert.deepEqual(Object.fromEntries(['established','developing','exploratory'].map(k=>
    [k,offers.filter(o=>classes[o.major]===k).length])),{established:2,developing:2,exploratory:2});
  assert.equal(new Set(offers.map(professionKey)).size,6);
  for(const major of majors) assert.ok(offers.filter(o=>o.major===major).length<=2);
  assert.equal(board.history.ordinal,6);
  assert.equal(board.history.entries.length,6);
  // Every canonical Major can independently supply an eligible generic offer.
  for(const offer of [a,c,d,e,f,g,h,i]) {
    assert.equal(occupied(generateBoard(emptyBoard('character','general'),context([offer],p),noDraw,issueFixture())).length,2);
  }
});

test('GEN-02.03 / GEN-03.03 category fallback, cap and unavailable slots',()=>{
  for(const p of [progression(),progression(Object.fromEntries(majors.map(m=>[m,10]))),
    progression(Object.fromEntries(majors.map(m=>[m,30])))]) {
    const board=generateBoard(emptyBoard('character','general'),context([a,c,d,e,f,g],p),first,issueFixture());
    assert.equal(occupied(board).length,6);
    assert.equal(new Set(occupied(board).map(professionKey)).size,6);
  }
  const p=progression({Arms:30,Industry:10});
  const retained=[a,b];
  // Established has a deficit of 0 here; even an Established deficit cannot bypass cap.
  assert.equal(choose([a,b,c],p,retained,emptyBoardHistory(),noDraw),c);
  assert.equal(choose([a,b],p,retained,emptyBoardHistory(),noDraw),null);
  const sparse=generateBoard(emptyBoard('character','general'),context([a]),noDraw,issueFixture());
  assert.equal(occupied(sparse).length,2);
  assert.equal(sparse.slots.filter(s=>s.status==='unavailable').length,4);
  assert.equal(sparse.history.ordinal,2);
  assert.equal(sparse.history.entries[0].lastIssuedOrdinal,2);
});

test('GEN-03.02/.04 strict priority: category deficit then diversity then oldest history then proximity',()=>{
  const p=progression({Arms:30,Industry:25,Mechanics:7,Commerce:6});
  const represented=[a,c,d,f];
  const history=recordBoardIssuance(recordBoardIssuance(emptyBoardHistory(),e),b);
  // Exploratory category is the only deficit, irrespective of closer level or old history.
  assert.equal(choose([a,b,e],p,represented,history,noDraw),e);
  // Within a tier, an unrepresented pair wins over an older represented pair.
  assert.equal(choose([a,b],p,[a],history,noDraw),b);
  const older=recordBoardIssuance(recordBoardIssuance(emptyBoardHistory(),a),c);
  const near={...c,minimumMajor:20,recommendedMajor:25};
  assert.equal(choose([a,near],p,[],older,noDraw),a);
  assert.equal(choose([a,near,e],p,[],older,noDraw),e); // never represented first
});

test('GEN-03.05 closest recommended level, easier fallback and eligible above-current',()=>{
  const p=progression({Industry:42});
  const variants=[0,15,30,40,45,60].map((level,index)=>candidate('difficulty-'+index,'Industry','Hauling',
    {minimumMajor:Math.max(0,level-5),recommendedMajor:level}));
  assert.equal(choose(variants,p,[],emptyBoardHistory(),noDraw).recommendedMajor,40);
  assert.equal(choose(variants.filter(v=>v.recommendedMajor!==40),p,[],emptyBoardHistory(),noDraw).recommendedMajor,45);
  assert.equal(choose(variants.filter(v=>v.recommendedMajor<40),p,[],emptyBoardHistory(),noDraw).recommendedMajor,30);
  assert.equal(choose([variants.at(-1)],p,[],emptyBoardHistory(),noDraw),null);
});

test('GEN-03.04 equal candidates use sorted injected integer draw only once',()=>{
  const left={...c,candidateId:'alpha',minimumMajor:35,recommendedMajor:40};
  const right={...c,candidateId:'omega',minimumMajor:39,recommendedMajor:44};
  const p=progression({Industry:42});
  let calls=0;
  const last=n=>{calls++;assert.equal(n,2);return n-1;};
  assert.equal(choose([right,left],p,[],emptyBoardHistory(),last),right);
  assert.equal(choose([left,right],p,[],emptyBoardHistory(),last),right);
  assert.equal(calls,2);
  assert.equal(choose([right,left],p,[],emptyBoardHistory(),first),left);
  for(const invalid of [-1,2,0.5,NaN,undefined]) assert.throws(
    ()=>choose([left,right],p,[],emptyBoardHistory(),()=>invalid),expectedError('invalid_generation_random_index'));
  assert.equal(choose([left],p,[],emptyBoardHistory(),noDraw),left);
  assert.equal(choose([],p,[],emptyBoardHistory(),noDraw),null);
});

test('GEN-03.04 history ordinals are monotonic, immutable and latest per profession',()=>{
  const initial=emptyBoardHistory();
  const one=recordBoardIssuance(initial,a),two=recordBoardIssuance(one,c),three=recordBoardIssuance(two,a);
  assert.deepEqual(initial,{ordinal:0,entries:[]});
  assert.equal(one.entries[0].lastIssuedOrdinal,1);
  assert.equal(two.entries.length,2);
  assert.equal(three.ordinal,3);
  assert.equal(three.entries.find(x=>x.major==='Arms').lastIssuedOrdinal,3);
  assert.ok(Object.isFrozen(three)&&Object.isFrozen(three.entries)&&three.entries.every(Object.isFrozen));
  assert.equal(choose([a,c],progression(),[],three,noDraw),c);
  for(const history of [{ordinal:1,entries:[]},{ordinal:0,entries:[{...a,lastIssuedOrdinal:1}]},
    {ordinal:2,entries:[{...a,lastIssuedOrdinal:2},{...c,lastIssuedOrdinal:2}]}])
    assert.throws(()=>choose([a],progression(),[],history,noDraw),expectedError('invalid_board_history'));
});

test('GEN-02.04 / GEN-06.01 retained/reserved board survives reconnect, level changes and empty catalogue',()=>{
  const pool=[a,c,d,e,f,g];
  const issue=issueFixture();
  const before=generateBoard(emptyBoard('character','general'),context(pool),first,issue);
  const loaded=JSON.parse(JSON.stringify(before));
  loaded.slots[0].status='reserved';
  const expected=structuredClone(loaded);
  const result=generateBoard(loaded,context([],progression({Arms:100})),noDraw,()=>{throw Error('unexpected issue');});
  assert.equal(result,loaded);
  assert.deepEqual(result,expected);
  assert.equal(before.history.ordinal,6);
  // With a genuine vacancy, reclassify using current raw levels but retain old terms.
  const partial=generateBoard(emptyBoard('character','general'),context([a]),noDraw,issue);
  const grown=generateBoard(partial,context([a,c,d,e,f,g],progression({Arms:100,Industry:5})),first,issue);
  assert.equal(grown.slots[0],partial.slots[0]);assert.equal(grown.slots[1],partial.slots[1]);
  assert.equal(grown.history.ordinal,6);
});

test('GEN-07.03 pure source replacement changes exactly one slot and never reissues unrelated vacancy',()=>{
  const issue=issueFixture();
  const old=generateBoard(emptyBoard('character','general'),context([a,c]),first,issue);
  const position=old.slots.find(s=>s.status==='offered').position;
  const id=old.slots[position-1].offer.identity.contractId;
  const next=replaceBoardOffer(old,position,id,context([d,e]),first,issue);
  assert.equal(next.history.ordinal,old.history.ordinal+1);
  assert.notEqual(next.slots[position-1].offer.identity.contractId,id);
  for(let n=0;n<6;n++)if(n!==position-1)assert.equal(next.slots[n],old.slots[n]);
  const missing=replaceBoardOffer(old,position,id,context([]),noDraw,issue);
  assert.deepEqual(missing.slots[position-1],{position,status:'unavailable'});
  assert.equal(missing.history,old.history);
  assert.throws(()=>replaceBoardOffer(next,position,id,context([d]),noDraw,issue),expectedError('invalid_consumed_board_offer'));
  assert.throws(()=>replaceBoardOffer(old,position,id,context([d]),noDraw,
    (selected,source)=>({...issue(selected,source),identity:{contractId:id,characterId:'character',source}})),
    expectedError('invalid_generated_offer'));
  assert.equal(old.slots[position-1].offer.identity.contractId,id);
});

test('GEN-06.01/.02/.03 direct offer retains source, bypasses board preferences and uses difficulty',()=>{
  const p=progression({Industry:42,Arms:100});
  const near={...c,candidateId:'near',minimumMajor:35,recommendedMajor:40,terms:{fixture:'near'}};
  const far={...c,candidateId:'far',minimumMajor:0,recommendedMajor:5,terms:{fixture:'far'}};
  const wrong={...near,candidateId:'wrong',employer:'other'};
  const unavailable={...near,candidateId:'wrong-site',workplace:'other'};
  const pool=[a,near,far,wrong,unavailable];
  const issue=issueFixture();
  const board=generateBoard(emptyBoard('character','general'),context([c],p),noDraw,issue);
  assert.equal(occupied(board).length,2);
  const direct=generateDirectOffer('character',site,null,context(pool,p),noDraw,issue);
  assert.equal(direct.terms,near.terms);
  assert.equal(direct.identity.source.channel,'direct');
  assert.equal(direct.identity.source.employer,site.employer);
  const loaded=JSON.parse(JSON.stringify(direct));
  assert.equal(generateDirectOffer('character',site,loaded,context([],progression()),noDraw,()=>{throw Error('issue');}),loaded);
  assert.equal(board.history.ordinal,2);
  assert.throws(()=>generateDirectOffer('another',site,loaded,context(pool,p),noDraw,issue),expectedError('invalid_generated_offer'));
  const replacement=replaceDirectOffer('character',site,direct,direct.identity.contractId,context([far],p),noDraw,issue);
  assert.notEqual(replacement.identity.contractId,direct.identity.contractId);
  assert.equal(replacement.family,far.family);
  assert.equal(replaceDirectOffer('character',site,direct,direct.identity.contractId,context([]),noDraw,issue),null);
  assert.throws(()=>replaceDirectOffer('character',site,replacement,direct.identity.contractId,context([near],p),noDraw,issue),
    expectedError('invalid_consumed_direct_offer'));
  assert.equal(generateDirectOffer('character',site,null,context([wrong,unavailable],p),noDraw,issue),null);
});

const coal={family:'coal-unloading',workload:'small',demand:'standard',condition:'intact',
  availableEquipment:['handcart','manual-carrying'],knownFacts:{}};
const pump={family:'steam-pump-maintenance',workload:'medium',demand:'standard',condition:'pressure-leak',
  availableEquipment:['basic-tools'],knownFacts:{reportedPressureLeak:true}};
const records={family:'checking-delivery-records',workload:'large',demand:'careful',condition:'complete',
  availableEquipment:['basic-records'],knownFacts:{ledgerComparison:true}};
const referenceSites=Object.values(REFERENCE_JOBS).map(d=>({employer:d.employer,workplace:d.workplace}));
const referencePool=enumerateReferenceCandidates([coal,pump,records]);
const referenceContext=(pool=referencePool,p=progression(),sites=referenceSites)=>context(pool,p,sites);
function referenceIssuer(owner='character'){
  let serial=0;
  return referenceOfferIssuer(owner,()=>owner+'-offer-'+(++serial));
}

test('GEN-01.02 / GEN-04.03 enumerate only approved compatible notice tuples, stable normalized IDs',()=>{
  const all=enumerateReferenceCandidates([
    {...coal,demand:'urgent',condition:'damaged',knownFacts:{knownTornSacks:true,shiftDeadlineRepresented:true}},
    {...pump,condition:'blocked-valve',knownFacts:{knownBlockage:true}},
    {...pump,demand:'careful',condition:'worn-seal',knownFacts:{sealServiceInScope:true}},
    {...records,demand:'urgent',condition:'incomplete',knownFacts:{knownMissingEntries:true,collectionDeadlineRepresented:true,ledgerComparison:true}},
    pump,
  ]);
  assert.equal(all.length,9);
  assert.equal(new Set(all.map(x=>x.terms.notice)).size,9);
  assert.deepEqual(enumerateReferenceCandidates([coal,{...coal,availableEquipment:[...coal.availableEquipment].reverse()}]),enumerateReferenceCandidates([coal]));
  const one={...coal,demand:'urgent',condition:'damaged',knownFacts:{knownTornSacks:true,shiftDeadlineRepresented:true}};
  const two={...one,knownFacts:{shiftDeadlineRepresented:true,knownTornSacks:true}};
  assert.deepEqual(enumerateReferenceCandidates([one,two]).map(x=>x.candidateId),enumerateReferenceCandidates([one]).map(x=>x.candidateId));
  assert.deepEqual(enumerateReferenceCandidates([pump,records,coal]).map(x=>x.candidateId),referencePool.map(x=>x.candidateId));
  assert.deepEqual(enumerateReferenceCandidates([{...coal,availableEquipment:['manual-carrying']}]).map(x=>x.terms.notice),['coal-manual']);
  assert.deepEqual(enumerateReferenceCandidates([{...coal,demand:'urgent',knownFacts:{}}]).map(x=>x.terms.notice),['coal-standard']);
  assert.throws(()=>enumerateReferenceCandidates([{...coal,knownFacts:{knownTornSacks:true}}]),/incompatible_job_known_facts/);
  assert.throws(()=>enumerateReferenceCandidates([{...coal,family:'carry-crates'}]),/invalid_job_circumstances/);
  assert.equal(referencePool.length,3);
  assert.ok(referencePool.every(x=>x.minimumMajor===0&&x.minimumRank===0&&x.recommendedMajor===5));
});

test('GEN-04.01/.02/.03 initial three family exception: real immutable terms, disabled slot compatibility',()=>{
  const issue=referenceIssuer();
  const before=emptyBoard('character','initial');
  const result=generateBoard(before,referenceContext(),noDraw,issue);
  assert.equal(result.slots.length,6);
  assert.deepEqual(occupied(result).map(x=>x.family),Object.keys(REFERENCE_JOBS).slice(0,3));
  assert.deepEqual(result.slots.slice(3),[{position:4,status:'unavailable'},{position:5,status:'unavailable'},{position:6,status:'disabled'}]);
  assert.equal(result.history.ordinal,3);
  assert.equal(new Set(occupied(result).map(professionKey)).size,3);
  for(const offer of occupied(result)){
    const candidate=referencePool.find(x=>x.family===offer.family);
    assert.deepEqual(offer,snapshotContract(offer.identity,candidate.terms));
    assert.ok(Object.isFrozen(offer));
  }
  assert.deepEqual(occupied(result).map(o=>o.wageCoins),[25,30,39]);
  const replacement=replaceBoardOffer(result,1,result.slots[0].offer.identity.contractId,referenceContext(),noDraw,issue);
  assert.equal(replacement.slots[0].offer.family,'coal-unloading');
  for(let n=1;n<6;n++)assert.equal(replacement.slots[n],result.slots[n]);
  assert.throws(()=>replaceBoardOffer(result,4,'fake',referenceContext(),noDraw,issue),expectedError('invalid_consumed_board_offer'));
  assert.equal(generateBoard(result,referenceContext([]),noDraw,issue),result);
  const blocked=generateBoard(before,referenceContext(referencePool,progression(),[]),noDraw,issue);
  assert.equal(occupied(blocked).length,0);
  assert.deepEqual(blocked.slots.map(s=>s.status),['unavailable','unavailable','unavailable','unavailable','unavailable','disabled']);
  assert.equal(blocked.history.ordinal,0);
});

test('GEN-06 reference direct offers are per employer even at the same workplace',()=>{
  const issue=referenceIssuer();
  const depot={employer:'depot-foreman',workplace:'depot'};
  const clerk={employer:'delivery-clerk',workplace:'depot'};
  const one=generateDirectOffer('character',depot,null,referenceContext(),noDraw,issue);
  const two=generateDirectOffer('character',clerk,null,referenceContext(),noDraw,issue);
  assert.equal(one.family,'coal-unloading');assert.equal(two.family,'checking-delivery-records');
  assert.notEqual(one.identity.contractId,two.identity.contractId);
  assert.equal(generateDirectOffer('character',depot,one,referenceContext([]),noDraw,issue),one);
  assert.equal(generateDirectOffer('character',clerk,two,referenceContext([]),noDraw,issue),two);
  assert.throws(()=>generateDirectOffer('character',clerk,one,referenceContext(),noDraw,issue),/invalid_generated_offer/);
  const newOne=replaceDirectOffer('character',depot,one,one.identity.contractId,referenceContext(),noDraw,issue);
  assert.equal(newOne.family,one.family);
  assert.notEqual(newOne.identity.contractId,one.identity.contractId);
  assert.equal(generateDirectOffer('character',clerk,two,referenceContext([]),noDraw,issue),two);
  const forged={...referencePool[0],recommendedMajor:0};
  assert.throws(()=>issue(forged,{channel:'board',slot:1}),expectedError('invalid_reference_generation_candidate'));
});

test('GEN-03 exhaustive small-pool oracle: fill capacity, best distribution and diversity',()=>{
  // Independent brute force over the eligible profession multiset; no use of
  // production lookahead or ranking. Repetition permitted, hard cap two.
  const source=[a,b,c,d,e,f];
  const configurations=[progression(),progression({Arms:30,Industry:25,Mechanics:5,Commerce:10}),
    progression({Arms:30,Industry:10,Mechanics:30,Fieldcraft:10,Commerce:30})];
  function score(picks,raw){
    const highest=Math.max(...Object.values(raw));
    const cats=[0,0,0];
    for(const x of picks){
      const v=raw[x.major];
      cats[v===0?2:v>=15&&highest-v<=10?0:1]++;
    }
    return [picks.length,-cats.reduce((sum,n)=>sum+Math.max(0,2-n),0),new Set(picks.map(x=>x.major+'/'+x.specialization)).size];
  }
  const better=(a,b)=>a[0]>b[0]||(a[0]===b[0]&&(a[1]>b[1]||(a[1]===b[1]&&a[2]>b[2])));
  function oracle(pool,p){
    let best=[0,-6,0];
    function visit(start,picks){
      const s=score(picks,p.rawMajor);if(better(s,best))best=s;
      if(picks.length===6)return;
      for(let j=start;j<pool.length;j++)if(picks.filter(x=>x.major===pool[j].major).length<2)
        visit(j,[...picks,pool[j]]);
    }
    visit(0,[]);return best;
  }
  for(const p of configurations)for(let mask=0;mask<2**source.length;mask++){
    const pool=source.filter((_,j)=>mask&(1<<j));
    const expected=oracle(pool,p);
    for(const draw of [first,n=>n-1]){
      const result=generateBoard(emptyBoard('character','general'),context(pool,p),draw,issueFixture());
      assert.deepEqual(score(occupied(result),p.rawMajor),expected,'mask '+mask+' raw '+JSON.stringify(p.rawMajor));
    }
  }
});

test('GEN-06.03 direct equal-distance candidates use sorted draw, no board history or category input',()=>{
  const p=progression({Industry:42,Arms:100});
  const left={...c,candidateId:'alpha',minimumMajor:35,recommendedMajor:40};
  const right={...c,candidateId:'omega',minimumMajor:39,recommendedMajor:44};
  let draws=0;
  const draw=n=>{draws++;assert.equal(n,2);return n-1;};
  assert.equal(selectDirectCandidate(context([right,left],p),site,draw),right);
  assert.equal(selectDirectCandidate(context([left,right],p),site,draw),right);
  assert.equal(draws,2);
  assert.throws(()=>selectDirectCandidate(context([left,right],p),site,()=>2),expectedError('invalid_generation_random_index'));
  const firstOwner=generateDirectOffer('first',site,null,context([left],p),noDraw,issueFixture('first'));
  const secondOwner=generateDirectOffer('second',site,null,context([left],p),noDraw,issueFixture('second'));
  assert.equal(firstOwner.identity.characterId,'first');
  assert.equal(secondOwner.identity.characterId,'second');
  assert.throws(()=>generateDirectOffer('first',site,secondOwner,context([left],p),noDraw,issueFixture('first')),
    expectedError('invalid_generated_offer'));
});

test('GEN-04 initial mode never promotes generic fixture families or wrong canonical profession',()=>{
  const board=emptyBoard('character','initial');
  const generic=generateBoard(board,context([a,b,c,d,e,f,g,h,i]),noDraw,issueFixture());
  assert.equal(generic,board);
  const forged={...a,family:'coal-unloading',employer:'depot-foreman',workplace:'depot'};
  assert.throws(()=>generateBoard(board,context([forged],progression(),referenceSites),noDraw,issueFixture()),
    expectedError('invalid_initial_family'));
  const valid=generateBoard(board,referenceContext(),noDraw,referenceIssuer());
  const bad=structuredClone(valid);
  bad.slots[0].offer.major='Arms';bad.slots[0].offer.specialization='Melee';
  assert.throws(()=>generateBoard(bad,referenceContext(),noDraw,referenceIssuer()),expectedError('invalid_initial_family'));
  const badPlaceholder=structuredClone(valid);badPlaceholder.slots[3].offer=badPlaceholder.slots[0].offer;
  assert.throws(()=>generateBoard(badPlaceholder,referenceContext(),noDraw,referenceIssuer()),expectedError('invalid_board_slot'));
});

test('GEN-03.04 rejected issuance leaves input unchanged; no history advance on empty pool',()=>{
  const board=emptyBoard('character','general');
  const before=structuredClone(board);
  assert.throws(()=>generateBoard(board,context([a]),noDraw,()=>{throw Error('issuer failed');}),/issuer failed/);
  assert.deepEqual(board,before);
  assert.equal(generateBoard(board,context([]),noDraw,issueFixture()),board);
  const filled=generateBoard(board,context([a]),noDraw,issueFixture());
  assert.equal(filled.history.ordinal,2);
  assert.deepEqual(board,before);
});
