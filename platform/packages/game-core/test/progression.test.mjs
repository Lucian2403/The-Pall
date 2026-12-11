import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MAJOR_XP_THRESHOLDS,MAX_MAJOR_XP,MAJOR_SKILLS,SPECIALIZATIONS,RANK_MAJOR_THRESHOLDS,
  ORIGIN_SPECIALIZATION,ORIGIN_CATALOGUE,exactXp,rawMajorLevel,accumulateXp,
  progressionFromLegacy,validateProgression,progressionView,applyTutorialGrantChange,
} from '../dist/index.js';

test('P3 approved 101 thresholds, exact anchors, strictly increasing marginal costs and boundaries',()=>{
  const source=readFileSync(new URL('../../../../docs/01-player/major-skill-xp-thresholds-v0-1.md',import.meta.url),'utf8');
  const approved=[...source.matchAll(/^\| (\d+) \| (\d+) \|/gm)].map(m=>Number(m[2]));
  assert.equal(approved.length,101);
  assert.deepEqual(MAJOR_XP_THRESHOLDS,approved);
  assert.equal(MAX_MAJOR_XP,9000000);
  let prior=0;
  for(let level=1;level<=100;level++){
    const threshold=BigInt(approved[level]),cost=approved[level]-approved[level-1];
    assert.ok(cost>prior);prior=cost;
    assert.equal(rawMajorLevel(exactXp(threshold*1000n-1n,1000n)),level-1);
    assert.equal(rawMajorLevel(exactXp(threshold)),level);
    if(level<100)assert.equal(rawMajorLevel(exactXp(threshold*1000n+1n,1000n)),level);
  }
  assert.equal(rawMajorLevel(exactXp(0n)),0);
  assert.throws(()=>rawMajorLevel(exactXp(9000001n)),/xp_above_cap/);
  assert.deepEqual(RANK_MAJOR_THRESHOLDS,[0,0,15,30,50,65,80]);
});

test('P3 exact XP fractions carry forward and saturate only at level 100',()=>{
  assert.deepEqual(exactXp(2n,6n),{numerator:'1',denominator:'3'});
  let xp=exactXp(2250n);
  xp=accumulateXp(xp,exactXp(400n));
  assert.deepEqual(xp,exactXp(2650n));assert.equal(rawMajorLevel(xp),5);
  xp=accumulateXp(exactXp(199n),exactXp(1n,3n));
  xp=accumulateXp(xp,exactXp(2n,3n));
  assert.deepEqual(xp,exactXp(200n));assert.equal(rawMajorLevel(xp),1);
  assert.deepEqual(accumulateXp(exactXp(89999999n,10n),exactXp(1n,3n)),exactXp(9000000n));
  assert.deepEqual(accumulateXp(exactXp(9000000n),exactXp(100n)),exactXp(9000000n));
  for(const x of [{numerator:'01',denominator:'1'},{numerator:'1',denominator:'0'},
    {numerator:'2',denominator:'2'},{numerator:'-1',denominator:'1'},{numerator:1,denominator:'1'}])
    assert.throws(()=>rawMajorLevel(x),/xp_fraction/);
});

test('P3 all six origin grants and actual saved raw values; never derive XP from preview',()=>{
  const expected={Millhand:['Craftsmanship','Smithing'],Bellrunner:['Industry','Hauling'],
    Squatter:['Fieldcraft','Foraging'],Stitcher:['Medicine','First Aid'],
    Scrapper:['Mechanics','Industrial Machinery'],Inkbound:['Scholarship','Investigation']};
  assert.deepEqual(ORIGIN_SPECIALIZATION,Object.fromEntries(Object.entries(expected).map(([o,v])=>[o,v[1]])));
  for(const origin of ORIGIN_CATALOGUE){
    const [major,spec]=expected[origin.origin];
    assert.equal(origin.majorSkill,major);
    const view=progressionView(progressionFromLegacy(origin.origin,{[major]:3,Arms:1}), '0');
    assert.equal(view.rawMajor[major],3);assert.equal(view.wholeXp[major],1000);
    assert.equal(view.rawMajor.Arms,1);assert.equal(view.wholeXp.Arms,200);
    assert.equal(view.rank[spec],1);assert.equal(Object.values(view.rank).reduce((s,x)=>s+x,0),1);
    assert.equal(Object.keys(view.rawMajor).length,8);assert.equal(Object.keys(view.rank).length,28);
  }
  for(const major of MAJOR_SKILLS)for(let level=0;level<=100;level++){
    const view=progressionView(progressionFromLegacy('Millhand',{[major]:level}),'0');
    assert.equal(view.rawMajor[major],level);
    assert.equal(view.wholeXp[major],MAJOR_XP_THRESHOLDS[level]);
  }
  const zero=progressionView(progressionFromLegacy('Stitcher',{}),'0');
  assert.ok(Object.values(zero.rawMajor).every(v=>v===0));
  assert.equal(zero.rank['First Aid'],1);assert.equal(Object.hasOwn(zero.rank,'Trauma'),false);
});

test('P3 malformed grants, ranks and state fail closed',()=>{
  for(const v of [null,[],{Industry:'3'},{Industry:-1},{Industry:101},{Industry:.5},{Trauma:1},{Unknown:0}])
    assert.throws(()=>progressionFromLegacy('Millhand',v),/invalid_legacy_skill_grants/);
  assert.throws(()=>progressionFromLegacy('Unknown',{}),/invalid_progression_origin/);
  const valid=progressionFromLegacy('Millhand',{Craftsmanship:3});
  for(const v of [{...valid,xp:{}},{...valid,rank:{}},{...valid,rank:{...valid.rank,Smithing:7}},
    {...valid,rank:{...valid.rank,Trauma:1}},{...valid,routeGrant:{major:'Arms',xp:exactXp(1n)}}])
    assert.throws(()=>validateProgression(v));
  assert.throws(()=>progressionView(valid,'-1'),/invalid_progression_revision/);
});

test('P3 explicit tutorial +1 and reversible exact credit preserve earned XP and saved ranks',()=>{
  const origin='Millhand',before={Craftsmanship:3},after={...before,Industry:1};
  const initial=progressionFromLegacy(origin,before);
  const granted=applyTutorialGrantChange(initial,origin,before,after);
  assert.equal(progressionView(granted,'1').rawMajor.Industry,1);
  assert.deepEqual(granted.routeGrant,{major:'Industry',xp:exactXp(200n)});
  assert.deepEqual(granted.rank,initial.rank);
  assert.equal(applyTutorialGrantChange(granted,origin,after,after),granted);
  const withPractice={...granted,xp:{...granted.xp,Industry:accumulateXp(granted.xp.Industry,exactXp(1000n,3n))}};
  const rewound=applyTutorialGrantChange(withPractice,origin,after,before);
  assert.deepEqual(rewound.xp.Industry,exactXp(1000n,3n));assert.equal(rewound.routeGrant,null);
  const regrant=applyTutorialGrantChange(rewound,origin,before,after);
  assert.equal(rawMajorLevel(regrant.xp.Industry),2);
  assert.deepEqual(applyTutorialGrantChange(regrant,origin,after,before),rewound);
  const migrated=progressionFromLegacy(origin,after);
  assert.deepEqual(applyTutorialGrantChange(migrated,origin,after,before),initial);
  assert.throws(()=>applyTutorialGrantChange(initial,origin,before,{Craftsmanship:4}),/invalid_tutorial_grant_change/);
  assert.throws(()=>applyTutorialGrantChange(granted,origin,after,{...after,Commerce:1}),/tutorial_grant_already_recorded/);
});
