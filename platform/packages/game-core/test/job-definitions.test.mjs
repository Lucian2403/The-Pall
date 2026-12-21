import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 JOB_FAMILIES,APPROACHES,ACTION_PROFILES,BASE_WAGES,DEMAND_WAGE_PERCENT,
 INCIDENT_BASE,INCIDENT_COOLDOWNS,NOVICE_INCIDENT_TIMING,STRANGE_MARKINGS,CORRECTION_PROFILE,PERFORMANCE_WAGE_PERCENT,
 contractWage,objectiveTerms,
} from '../dist/jobs/definitions.js';
import {REFERENCE_JOBS,PLAYER_DIALOGUE,EMPLOYER_DIALOGUE,EMPLOYER_CONTEXT_VARIANTS} from '../dist/jobs/reference-catalogue.js';
import {validateDefinition,validateCandidate,compatibleNotices,snapshotContract,meetsNoviceSkillRequirements} from '../dist/jobs/contract-validation.js';

const doc=name=>readFileSync(new URL('../../../../docs/05-gameplay/jobs/'+name,import.meta.url),'utf8');
const rows=(text,re)=>text.split('\n').filter(line=>re.test(line)).map(line=>line.split('|').slice(1,-1).map(x=>x.trim()));
const clone=x=>JSON.parse(JSON.stringify(x));
// Keep the pinned J3.1 baseline comparisons scoped to their original three definitions.
// The fourth family has independent exhaustive acceptance tests.
const defs=Object.values(REFERENCE_JOBS).slice(0,3);
const coal={family:'coal-unloading',workload:'medium',demand:'standard',condition:'intact',
 availableEquipment:['manual-carrying','handcart'],knownFacts:{},notice:'coal-standard'};
const pump={family:'steam-pump-maintenance',workload:'medium',demand:'standard',condition:'pressure-leak',
 availableEquipment:['basic-tools'],knownFacts:{reportedPressureLeak:true},notice:'pump-leak'};
const records={family:'checking-delivery-records',workload:'large',demand:'careful',condition:'complete',
 availableEquipment:['basic-records','complete-reference-ledger'],knownFacts:{ledgerComparison:true},notice:'records-standard'};
const ident={contractId:'offer-test',characterId:'owner-test',source:{channel:'board',slot:1}};
const compatible=c=>{const {notice,...rest}=c;return compatibleNotices(rest).map(n=>n.id);};

test('GEN-01.01 / REF-01 exact approved version-1 definitions and required fields',()=>{
 assert.deepEqual(Object.keys(REFERENCE_JOBS),JOB_FAMILIES);
 assert.deepEqual(defs.map(d=>[d.name,d.major,d.specialization,d.employerName,d.workplaceName,d.resource,d.relevantAttribute]),[
 ['Coal Unloading','Industry','Hauling','Depot Foreman','Depot','stamina','STR'],
 ['Steam Pump Maintenance','Mechanics','Pressure Systems','Ignatius Smog','Mechanical Yard','stamina','INT'],
 ['Checking Delivery Records','Commerce','Contracts','Ruth Porter','Depot','composure','INT']]);
 for(const [i,d] of defs.entries()){
  assert.equal(validateDefinition(clone(d)),d);
  assert.equal(d.version,1);assert.equal(d.difficulty,'novice');
  assert.deepEqual(d.requirements,{minimumMajor:0,recommendedMajor:5,minimumRank:0});
  assert.deepEqual(Object.values(d.workloads).map(w=>[w.durationSeconds,w.resourcePoints,w.baseCoins]),
   [[[180,15,25],[240,20,30],[360,30,35]],[[240,10,25],[360,15,30],[480,20,35]],[[180,15,25],[300,25,30],[420,35,35]]][i]);
  assert.deepEqual(d.conditions,[['intact','damaged','poorly-secured'],['pressure-leak','blocked-valve','loose-connection','worn-seal'],['complete','incomplete','inconsistent']][i]);
  for(const key of Object.keys(d)){const broken=clone(d);delete broken[key];assert.throws(()=>validateDefinition(broken),/job_definition/);}
  for(const change of [{version:2},{id:'carry-crates'},{difficulty:'expert'},{major:'Arms'},{name:''},{notices:[]},{equipment:[]},{requirements:{minimumMajor:1,recommendedMajor:5,minimumRank:0}},{workloads:{...d.workloads,small:{durationSeconds:0,resourcePoints:0,baseCoins:999}}},{incidents:new Array(d.incidents.length)}])
   assert.throws(()=>validateDefinition({...d,...change}),/job_definition/);
 }
 assert.deepEqual(defs.flatMap(d=>d.equipment.map(e=>[e.id,e.durationPercent,e.costPercent])),[
 ['manual-carrying',100,100],['wheelbarrow',85,75],['handcart',75,60],['basic-tools',100,100],['maintenance-toolkit',80,75],['basic-records',100,100],['complete-reference-ledger',80,80]]);
 assert.deepEqual(APPROACHES,{careful:{durationPercent:125,costPercent:80,avoidableRiskPercent:75},standard:{durationPercent:100,costPercent:100,avoidableRiskPercent:100},rushed:{durationPercent:80,costPercent:125,avoidableRiskPercent:125}});
});

test('SET-01 / SET-04 / REF-02.04 all wages and objective terms fixed from unmodified B',()=>{
 assert.deepEqual(BASE_WAGES,{small:25,medium:30,large:35});
 assert.deepEqual(DEMAND_WAGE_PERCENT,{standard:100,urgent:115,careful:110});
 assert.deepEqual(['small','medium','large'].map(w=>['standard','urgent','careful'].map(d=>contractWage(w,d))),[[25,29,28],[30,35,33],[35,40,39]]);
 assert.throws(()=>contractWage('tiny','urgent'),/invalid_job_wage_terms/);
 for(const [i,d] of defs.entries()){
  for(const [w,v] of Object.entries(d.workloads)){
   const B=v.durationSeconds;
   assert.deepEqual(objectiveTerms(d,w,'standard'),{primary:['deliver-cargo','restore-functionality','verify-records'][i],qualityBonus:null,bonusWithinSeconds:B,deadlineSeconds:null,poorOverrunThroughSeconds:null});
   assert.deepEqual(objectiveTerms(d,w,'urgent'),{primary:['deliver-cargo','restore-functionality','verify-records'][i],qualityBonus:null,bonusWithinSeconds:B*.8,deadlineSeconds:B*1.25,poorOverrunThroughSeconds:B*1.25*1.25});
   assert.deepEqual(objectiveTerms(d,w,'careful'),{primary:['deliver-without-significant-loss','restore-without-additional-damage','verify-without-major-errors'][i],qualityBonus:['zero-additional-loss','resolve-all-existing-defects','resolve-all-existing-discrepancies'][i],bonusWithinSeconds:null,deadlineSeconds:null,poorOverrunThroughSeconds:null});
  }
 }
 assert.deepEqual(PERFORMANCE_WAGE_PERCENT,{excellent:110,satisfactory:100,poor:80,failedMaximum:50,abandoned:0});
});

test('REF-02.01 all eleven locked notices equal reconciled source verbatim',()=>{
 const files=['coal-unloading-v0-1.md','steam-pump-maintenance-v0-1.md','checking-delivery-records-v0-1.md'];
 for(const [i,d] of defs.entries()){
  const text=doc(files[i]).split('## Approved Job Board advertisement example')[1];
  const expected=[...text.matchAll(/^- \*\*[^*]+:\*\* (.+)$/gm)].map(m=>m[1].trimEnd());
  assert.equal(expected.length,i===0?5:3);
  assert.deepEqual(d.notices.map(n=>n.text),expected);
 }
});

test('GEN-01.02 / R-09 each notice requires truthful compatible circumstances',()=>{
 const good=[
 coal,{...coal,demand:'urgent',knownFacts:{shiftDeadlineRepresented:true},notice:'coal-urgent'},
 {...coal,condition:'damaged',knownFacts:{knownTornSacks:true},notice:'coal-damaged'},
 pump,{...pump,condition:'blocked-valve',knownFacts:{knownBlockage:true},notice:'pump-valve'},
 {...pump,demand:'careful',condition:'worn-seal',knownFacts:{sealServiceInScope:true},notice:'pump-careful'},
 records,{...records,condition:'incomplete',knownFacts:{knownMissingEntries:true},notice:'records-incomplete'},
 {...records,demand:'urgent',knownFacts:{collectionDeadlineRepresented:true},notice:'records-urgent'},
 ];
 good.push({...coal,availableEquipment:['manual-carrying'],notice:'coal-manual'}, {...coal,availableEquipment:['manual-carrying','wheelbarrow'],notice:'coal-wheelbarrow'});
 assert.equal(new Set(good.map(c=>c.notice)).size,11);
 for(const c of good){
  assert.equal(validateCandidate(c).notice,c.notice);assert.ok(compatible(c).includes(c.notice));
 }
 const bad=[
 {...coal,availableEquipment:['manual-carrying']},
 {...good[1],knownFacts:{}},{...good[1],demand:'standard'},
 {...good[2],knownFacts:{}},{...good[2],condition:'intact'},
 {...pump,knownFacts:{}},{...pump,condition:'blocked-valve'},
 {...good[4],knownFacts:{}},{...good[4],condition:'pressure-leak'},
 {...good[5],knownFacts:{}},{...good[5],demand:'urgent'},
 {...records,knownFacts:{}},{...good[7],knownFacts:{}},{...good[7],condition:'complete'},
 {...good[8],knownFacts:{}},{...good[8],demand:'careful'},
 ];
 for(const c of bad)assert.throws(()=>validateCandidate(c),/incompatible_job_/);
 assert.deepEqual(compatible({...coal,availableEquipment:['manual-carrying']}),['coal-manual']);
 assert.deepEqual(compatible({...coal,availableEquipment:['manual-carrying','wheelbarrow']}),['coal-wheelbarrow']);
 assert.throws(()=>validateCandidate({...coal,notice:'coal-manual'}),/incompatible_job_notice/);
 assert.throws(()=>validateCandidate({...coal,notice:'coal-wheelbarrow'}),/incompatible_job_notice/);
 assert.deepEqual(compatible({...coal,demand:'urgent',knownFacts:{}}),['coal-standard']);
 assert.deepEqual(compatible({...pump,condition:'loose-connection'}),['pump-leak']);
 assert.deepEqual(compatible({...records,condition:'incomplete'}),['records-standard']);
});

test('GEN-01.03 / GEN-05 reject unsupported inputs, use raw novice requirements only',()=>{
 for(const bad of [
 null,{}, {...coal,family:'carry-crates'},{...coal,workload:'tiny'},{...coal,demand:'express'},
 {...coal,condition:'complete'},{...coal,availableEquipment:[]},{...coal,availableEquipment:['handcart','handcart']},
 {...coal,availableEquipment:['basic-tools']},{...coal,availableEquipment:new Array(1)},
 {...coal,knownFacts:{reportedPressureLeak:true}},{...coal,knownFacts:{knownTornSacks:'yes'}},
 {...coal,notice:'pump-leak'},{...coal,wageCoins:999},{...coal,seed:1},{...coal,hiddenIncident:'torn-sack'},
 {...coal,notice:'invented-notice'},{...coal,baseDurationSeconds:1},
 ])assert.throws(()=>validateCandidate(bad),/job_/);
 for(const level of [0,1,3,5,15,100])for(const rank of [0,1,6])assert.equal(meetsNoviceSkillRequirements(level,rank),true);
 for(const [level,rank] of [[-1,0],[101,0],[1.5,0],[0,-1],[0,7],[0,1.5],[undefined,0],[0,undefined],['1',0],[{raw:0,effective:20},0]])assert.equal(meetsNoviceSkillRequirements(level,rank),false);
});

test('GEN-01.02 / G05/G06 immutable shared channel snapshots do not mutate or reprice inputs',()=>{
 const c=clone(coal),identity=clone(ident);
 const a=snapshotContract(identity,c);
 assert.equal(a.wageCoins,30);assert.equal(a.baseDurationSeconds,240);assert.equal(a.baseResourcePoints,20);
 assert.equal(a.notice.id,'coal-standard');assert.deepEqual(a.identity,ident);
 assert.deepEqual(a.equipmentOptions.map(e=>e.id),['manual-carrying','handcart']);
 assert.equal(a.definitionVersion,1);
 assert.deepEqual(a,snapshotContract(identity,c));
 for(const x of [a,a.identity,a.identity.source,a.requirements,a.notice,a.objectives,a.equipmentOptions,a.equipmentOptions[0],a.incidentCatalogue,a.incidentCatalogue[0].actions[0],a.knownFacts,a.approaches])assert.equal(Object.isFrozen(x),true);
 c.workload='large';c.availableEquipment.pop();c.knownFacts.knownTornSacks=true;identity.source.slot=2;
 assert.equal(a.workload,'medium');assert.equal(a.identity.source.slot,1);assert.equal(a.equipmentOptions.length,2);assert.deepEqual(a.knownFacts,{});
 const direct=snapshotContract({...ident,source:{channel:'direct',employer:'delivery-clerk'}},records);
 assert.equal(direct.wageCoins,39);assert.equal(direct.resource,'composure');assert.equal(direct.objectives.deadlineSeconds,null);
 assert.throws(()=>snapshotContract({...ident,source:{channel:'direct',employer:'depot-foreman'}},records),/invalid_contract_source/);
 for(const source of [{channel:'board',slot:0},{channel:'board',slot:7},{channel:'board',slot:1.5},{channel:'board',slot:1,employer:'depot-foreman'},{channel:'direct',employer:'depot-foreman',slot:1},{channel:'other'}])assert.throws(()=>snapshotContract({...ident,source},coal),/invalid_contract_source/);
 assert.throws(()=>snapshotContract({...ident,characterId:''},coal),/invalid_contract_identity/);
 // A board slot range is a source identity only. Actual initial 3+3 allocation and acceptance are J3.2+.
 assert.equal(Object.hasOwn(a,'selectedIncident'),false);assert.equal(Object.hasOwn(a,'startedAt'),false);
});

test('REF-03 / INC-03 / XP-04 exact ten ordinary rows, thirty action rows, descriptions and metadata',()=>{
 const I=doc('initial-incident-catalogue-v0-1.md'),R=doc('reference-job-content-review-v0-1.md');
 const table=rows(I,/^\| (Coal|Pump|Records) \/ /);
 const descriptions=new Map(rows(R,/^\| (Torn sack|Damaged handcart|Unstable cargo|Stubborn valve|Damaged tool|Unexpected pressure buildup|Missing signature|Duplicate invoice|Incorrect cargo quantity|Incorrect ledger entry|Strange Markings — (Coal|Pump|Records)) \|/));
 const metadata=rows(I,/^\| (Torn sack|Damaged handcart|Unstable cargo|Stubborn valve|Damaged tool|Unexpected pressure buildup|Missing signature|Duplicate invoice|Incorrect cargo quantity|Incorrect ledger entry) \| \d/);
 const all=defs.flatMap(d=>d.incidents);
 assert.equal(all.length,10);assert.equal(new Set(all.map(i=>i.id)).size,10);assert.equal(all.flatMap(i=>i.actions).length,30);
 assert.deepEqual(INCIDENT_BASE,{nonePercent:55,ordinaryPercent:40,darkPercent:5});
 assert.deepEqual(INCIDENT_COOLDOWNS,{sameOrdinaryCompletedJobs:2,anyDarkCompletedJobs:5,sameRepeatableDarkCompletedJobs:30});
 assert.deepEqual(NOVICE_INCIDENT_TIMING,{productiveSeconds:10,shortDurationFraction:{numerator:1,denominator:2}});
 assert.deepEqual(ACTION_PROFILES,{safe:{durationSeconds:45,costPoints:2,baseSuccessPercent:100,recommendedMajor:0},skilled:{durationSeconds:25,costPoints:5,baseSuccessPercent:75,recommendedMajor:5},risky:{durationSeconds:5,costPoints:10,baseSuccessPercent:50,recommendedMajor:5}});
 for(const d of defs){
  for(const i of d.incidents){
   const row=table.find(r=>r[0].split(' / ')[1]===i.name),m=metadata.find(r=>r[0]===i.name);
   assert.ok(row&&m);assert.equal(i.description,descriptions.get(i.name));
   assert.equal(i.classification,row[1].startsWith('Avoidable')?'avoidable':'external');
   assert.deepEqual(i.baseWeight,{numerator:40,denominator:d.id==='checking-delivery-records'?4:3});
   assert.equal(i.requiresEquipment,i.name==='Damaged handcart'?'handcart':undefined);
   assert.equal(i.apparentDiscrepancyOnly,d.id==='checking-delivery-records'?true:undefined);
   assert.deepEqual(i.actions.map(a=>a.label),row.slice(2,5));
   assert.deepEqual(i.actions.map(a=>a.basePracticeXp),m[1].split('/').map(Number));
   assert.deepEqual(i.actions.map(a=>a.attribute),[null,m[2],m[3]==='None'?null:m[3]]);
   assert.deepEqual(i.actions.map(a=>a.focus),[false,true,i.name==='Unexpected pressure buildup']);
   assert.deepEqual(i.actions.map(a=>a.ceilingPercent),[100,100,m[4]==='Yes'?95:100]);
   assert.deepEqual(i.skilledFailure,{description:row[5],correctionRequired:true});
   assert.equal(i.riskyFailure.description,row[6]);
   assert.equal(i.riskyFailure.irreversibleLossPercentagePoints,Number(m[5].replace('pp','')));
   assert.equal(i.riskyFailure.correctionRequired,i.riskyFailure.irreversibleLossPercentagePoints===0);
   assert.equal(i.riskyFailure.lossCondition,i.name==='Unexpected pressure buildup'?'pump-non-operational':undefined);
   for(const a of i.actions){
    const profile=ACTION_PROFILES[a.profile];for(const [k,v] of Object.entries(profile))assert.equal(a[k],v);
    assert.equal(a.resource,d.resource);assert.equal(a.minimumMajor,0);assert.equal(a.minimumRank,0);
   }
  }
 }
 assert.deepEqual(CORRECTION_PROFILE,{durationSeconds:45,costPoints:2,guaranteed:true,additionalPracticeXp:0});
 assert.deepEqual(STRANGE_MARKINGS,{id:'strange-markings',repeatable:true,examine:{durationSeconds:15,resource:'composure',costPoints:2,guaranteed:true,basePracticeXp:0},ignore:{durationSeconds:0,costPoints:0,guaranteed:true,basePracticeXp:0}});
 assert.deepEqual(defs.map(d=>d.darkDescription),['Coal','Pump','Records'].map(k=>descriptions.get('Strange Markings — '+k)));
});

test('REF-02.02/.03 preserve approved 27 player and 24 employer lines plus contextual alternatives',()=>{
 const F=doc('universal-job-framework-v0-1.md'),R=doc('reference-job-content-review-v0-1.md');
 const player=rows(F.split('## J7.3 — Routine player dialogue variants')[1].split('\n## ')[0],/^\| (Request work|Report for work|Inspect|Start work|Take a break|Resume work|Completion|Cancel before starting|Abandon work) \|/);
 const employer=rows(R,/^\| (Report|Inspect \/ prepare|Start|Excellent|Satisfactory|Poor|Failed|Abandoned) \|/);
 assert.equal(player.length,9);assert.equal(employer.length,8);
 assert.deepEqual(PLAYER_DIALOGUE,Object.fromEntries(player.map(([k,...v])=>[k,v])));
 for(const [i,d] of defs.entries())assert.deepEqual(EMPLOYER_DIALOGUE[d.employer],Object.fromEntries(employer.map(r=>[r[0],r[i+1]])));
 assert.equal(Object.values(PLAYER_DIALOGUE).flat().length,27);
 assert.equal(Object.values(EMPLOYER_DIALOGUE).flatMap(Object.values).length,40);
 for(const s of [EMPLOYER_CONTEXT_VARIANTS.manualOnly,EMPLOYER_CONTEXT_VARIANTS.wheelbarrowOnly,...Object.entries(EMPLOYER_CONTEXT_VARIANTS.late).filter(([employer])=>!['salvage-foreman','claudia-cyka','maintenance-foreman'].includes(employer)).map(([,line])=>line)])assert.ok(R.includes('“'+s+'”'));
});


// Independent, fixed resolved catalogue extracted from merged J3.1, before
// any refactoring. Do not regenerate this fixture from the implementation.
const baseline = JSON.parse(readFileSync(new URL('./fixtures/j3-1-reference-baseline.json', import.meta.url), 'utf8'));

test('J3.1.1 resolved reference definitions and dialogue equal merged J3.1', () => {
  assert.equal(baseline.baseline, 'dc1f12a04f8a4b6536e954815dead084bf6802a5');
  assert.equal(baseline.sourceBlob, 'a1ce68850afe53c988ea723adf09f13cc3ad7eb4');
  // Keep the historical fixture immutable. Compare approved amendments independently
  // to the owner-authored documentation, then compare every unchanged field.
  const amended=clone(REFERENCE_JOBS);
   delete amended['strip-condemned-pump']; // The historical J3.1 baseline contained three professions.
   delete amended['morning-dressings'];
  const coalDef=amended['coal-unloading'];
  assert.deepEqual(coalDef.equipmentConfigurations,[{equipment:['manual-carrying'],weight:25},{equipment:['manual-carrying','wheelbarrow'],weight:35},{equipment:['manual-carrying','wheelbarrow','handcart'],weight:40}]);
  delete coalDef.equipmentConfigurations;
  assert.deepEqual(coalDef.generationCircumstances,[{condition:'intact',knownFacts:{}},{condition:'damaged',knownFacts:{knownTornSacks:true}},{condition:'poorly-secured',knownFacts:{}}]);
  delete coalDef.generationCircumstances;
  assert.deepEqual(coalDef.notices.filter(n=>['coal-manual','coal-wheelbarrow'].includes(n.id)).map(n=>[n.id,n.guard]),[['coal-manual','manual-only'],['coal-wheelbarrow','wheelbarrow-only']]);
  coalDef.notices=coalDef.notices.filter(n=>!['coal-manual','coal-wheelbarrow'].includes(n.id));
  const copy=rows(doc('coal-unloading-v0-1.md'),/^\| (Torn sack|Damaged handcart|Unstable cargo) \| (Repack coal|Patch sack|Continue carrying|Request replacement|Repair wheel|Continue using cart|Unload and restack|Secure cargo|Move unsecured load) \| (Success|Failure) \|/);
  assert.equal(copy.length,15);
  for(const incident of coalDef.incidents){
   const lines=copy.filter(r=>r[0]===incident.name);
   const find=(profile,result)=>lines.find(r=>r[1]===incident.actions.find(a=>a.profile===profile).label&&r[2]===result)[3];
   assert.deepEqual(incident.narration,{safe:find('safe','Success'),skilled:{success:find('skilled','Success'),failure:find('skilled','Failure')},risky:{success:find('risky','Success'),failure:find('risky','Failure')}});
   delete incident.narration;
  }
  const pumpDef=amended['steam-pump-maintenance'];
  assert.deepEqual(pumpDef.equipmentConfigurations,[{equipment:['basic-tools'],weight:60},{equipment:['basic-tools','maintenance-toolkit'],weight:40}]);
  delete pumpDef.equipmentConfigurations;
  assert.deepEqual(pumpDef.generationCircumstances,[{condition:'pressure-leak',knownFacts:{reportedPressureLeak:true}},{condition:'blocked-valve',knownFacts:{knownBlockage:true}},{condition:'loose-connection',knownFacts:{reportedPressureLeak:true}},{condition:'worn-seal',knownFacts:{sealServiceInScope:true},demands:['careful']}]);
  delete pumpDef.generationCircumstances;
  const pumpCopy=rows(doc('steam-pump-maintenance-v0-1.md'),/^\| (Stubborn valve|Damaged tool|Unexpected pressure buildup) \| .+ \| (Success|Failure) \|/);
  assert.equal(pumpCopy.length,16);
  for(const incident of pumpDef.incidents){
   const lines=pumpCopy.filter(r=>r[0]===incident.name);
   const find=(profile,result)=>lines.find(r=>r[1]===incident.actions.find(a=>a.profile===profile).label&&r[2]===result)[3];
   assert.deepEqual(incident.narration,{safe:find('safe','Success'),skilled:{success:find('skilled','Success'),failure:find('skilled','Failure')},risky:{success:find('risky','Success'),failure:find('risky','Failure')}});
   if(incident.id==='stubborn-valve')assert.deepEqual(incident.riskyCorrection,{label:'Repair valve',description:lines.find(r=>r[1]==='Repair valve')[3]});
   else assert.equal(incident.riskyCorrection,undefined);
   delete incident.narration;delete incident.riskyCorrection;
  }
  const recordsDef=amended['checking-delivery-records'];
  assert.equal(recordsDef.employerName,'Ruth Porter');
  recordsDef.employerName='Delivery Clerk'; // Historical fixture predates approved named Clerk.
  assert.deepEqual(recordsDef.equipmentConfigurations,[{equipment:['basic-records'],weight:60},{equipment:['basic-records','complete-reference-ledger'],weight:40}]);
  delete recordsDef.equipmentConfigurations;
  assert.deepEqual(recordsDef.generationCircumstances,[{condition:'complete',knownFacts:{ledgerComparison:true}},{condition:'incomplete',knownFacts:{ledgerComparison:true,knownMissingEntries:true}},{condition:'inconsistent',knownFacts:{ledgerComparison:true}}]);
  delete recordsDef.generationCircumstances;
  const recordsCopy=rows(doc('checking-delivery-records-v0-1.md'),/^\| (Missing signature|Duplicate invoice|Incorrect cargo quantity|Incorrect ledger entry) \| .+ \| (Success|Failure) \|/);
  assert.equal(recordsCopy.length,24);
  for(const incident of recordsDef.incidents){
   const lines=recordsCopy.filter(r=>r[0]===incident.name);
   const find=(profile,result)=>lines.find(r=>r[1]===incident.actions.find(a=>a.profile===profile).label&&r[2]===result)[3];
   assert.deepEqual(incident.narration,{safe:find('safe','Success'),skilled:{success:find('skilled','Success'),failure:find('skilled','Failure')},risky:{success:find('risky','Success'),failure:find('risky','Failure')}});
   assert.equal(incident.correctionNarration,lines.find(r=>r[1].includes('(correction)'))[3]);
   delete incident.narration;delete incident.correctionNarration;
  }
  assert.equal(EMPLOYER_CONTEXT_VARIANTS.wheelbarrowOnly,"There's a wheelbarrow you can use. Carry it by hand if you'd rather.");
  const {wheelbarrowOnly,...oldVariants}=EMPLOYER_CONTEXT_VARIANTS;
  oldVariants.late={...oldVariants.late};delete oldVariants.late['salvage-foreman'];delete oldVariants.late['claudia-cyka'];oldVariants.late['maintenance-foreman']="You've taken too long on it.";
  const oldEmployerDialogue=Object.fromEntries(Object.entries(EMPLOYER_DIALOGUE).filter(([employer])=>!['salvage-foreman','claudia-cyka'].includes(employer)));
  const actual = {REFERENCE_JOBS:amended, PLAYER_DIALOGUE, EMPLOYER_DIALOGUE:oldEmployerDialogue, EMPLOYER_CONTEXT_VARIANTS:oldVariants};
  function assertDeeplyFrozen(value) {
    if (value !== null && typeof value === 'object') {
      assert.ok(Object.isFrozen(value));
      for (const child of Object.values(value)) assertDeeplyFrozen(child);
    }
  }
  for (const [key, value] of Object.entries(actual)) {
    assert.deepEqual(value, baseline[key], key);
    assert.deepEqual(Object.keys(value), Object.keys(baseline[key]), key + ' order');
    assertDeeplyFrozen(({REFERENCE_JOBS,PLAYER_DIALOGUE,EMPLOYER_DIALOGUE,EMPLOYER_CONTEXT_VARIANTS})[key]);
  }
});

test('J3.1.1 immutable board/direct snapshots preserve all eleven notices and contract terms', () => {
  // Expected data uses the pre-refactor fixture, independent wage table and
  // original objective arithmetic, not the current construction functions.
  const cases = [
    [coal, ['standard','urgent','careful']],
    [{...coal, demand:'urgent', knownFacts:{shiftDeadlineRepresented:true}, notice:'coal-urgent'}, ['urgent']],
    [{...coal, condition:'damaged', knownFacts:{knownTornSacks:true}, notice:'coal-damaged'}, ['standard','urgent','careful']],
    [pump, ['standard','urgent','careful']],
    [{...pump, condition:'blocked-valve', knownFacts:{knownBlockage:true}, notice:'pump-valve'}, ['standard','urgent','careful']],
    [{...pump, demand:'careful', condition:'worn-seal', knownFacts:{sealServiceInScope:true}, notice:'pump-careful'}, ['careful']],
    [records, ['standard','urgent','careful']],
    [{...records, condition:'incomplete', knownFacts:{knownMissingEntries:true}, notice:'records-incomplete'}, ['standard','urgent','careful']],
    [{...records, demand:'urgent', knownFacts:{collectionDeadlineRepresented:true}, notice:'records-urgent'}, ['urgent']],
  ];
  const wages = {small:{standard:25,urgent:29,careful:28},medium:{standard:30,urgent:35,careful:33},large:{standard:35,urgent:40,careful:39}};
  const approaches = {
    careful:{durationPercent:125,costPercent:80,avoidableRiskPercent:75},
    standard:{durationPercent:100,costPercent:100,avoidableRiskPercent:100},
    rushed:{durationPercent:80,costPercent:125,avoidableRiskPercent:125},
  };
  let count = 0;
  for (const [original, demands] of cases) {
    const d = baseline.REFERENCE_JOBS[original.family];
    for (const demand of demands) for (const workload of ['small','medium','large']) {
      const c = {...original, demand, workload};
      const w = d.workloads[workload];
      const B = w.durationSeconds;
      for (const source of [{channel:'board',slot:1}, {channel:'direct',employer:d.employer}]) {
        const identity = {...ident, source};
        const expected = {
          identity, definitionVersion:1, family:d.id, name:d.name, difficulty:d.difficulty,
          employer:d.employer, employerName:d.id==='checking-delivery-records'?'Ruth Porter':d.employerName, workplace:d.workplace, workplaceName:d.workplaceName,
          major:d.major, specialization:d.specialization, relevantAttribute:d.relevantAttribute,
          requirements:d.requirements, workload, demand, condition:c.condition, knownFacts:c.knownFacts,
          notice:d.notices.find(n=>n.id===c.notice),
          equipmentOptions:d.equipment.filter(e=>c.availableEquipment.includes(e.id)),
          approaches, baseDurationSeconds:B, baseResourcePoints:w.resourcePoints,
          resource:d.resource, wageCoins:wages[workload][demand],
          objectives:{
            primary:demand==='careful'?d.objectives.carefulPrimary:d.objectives.standardPrimary,
            qualityBonus:demand==='careful'?d.objectives.carefulBonus:null,
            bonusWithinSeconds:demand==='careful'?null:demand==='urgent'?B*.8:B,
            deadlineSeconds:demand==='urgent'?B*1.25:null,
            poorOverrunThroughSeconds:demand==='urgent'?B*1.5625:null,
          },
          incidentCatalogue:d.incidents, darkDescription:d.darkDescription,
        };
        const actual = snapshotContract(identity, c);
        const comparable=clone(actual);for(const incident of comparable.incidentCatalogue){delete incident.narration;delete incident.riskyCorrection;delete incident.correctionNarration;}
        assert.deepEqual(comparable, expected, c.notice + '/' + workload + '/' + demand + '/' + source.channel);
        assert.ok(Object.isFrozen(actual) && Object.isFrozen(actual.identity.source) &&
          Object.isFrozen(actual.requirements) && Object.isFrozen(actual.incidentCatalogue) &&
          Object.isFrozen(actual.objectives) && Object.isFrozen(actual.notice));
        count++;
      }
    }
  }
  assert.equal(count, 126);
});

test('J3.1.1 both compatibility boundaries retain exact errors and false/absent facts', () => {
  const examples = [
    [{...coal, condition:'damaged'}, 'knownTornSacks', 'coal-damaged', {condition:'intact'}],
    [{...coal, demand:'urgent'}, 'shiftDeadlineRepresented', 'coal-urgent', {demand:'standard'}],
    [{...pump, condition:'blocked-valve', knownFacts:{}}, 'knownBlockage', 'pump-valve', {condition:'pressure-leak'}],
    [{...pump, demand:'careful', condition:'worn-seal', knownFacts:{}}, 'sealServiceInScope', 'pump-careful', {demand:'standard'}],
    [{...records, condition:'incomplete', knownFacts:{}}, 'knownMissingEntries', 'records-incomplete', {condition:'complete'}],
    [{...records, demand:'urgent', knownFacts:{}}, 'collectionDeadlineRepresented', 'records-urgent', {demand:'careful'}],
    [{...pump, knownFacts:{}}, 'reportedPressureLeak', 'pump-leak', {condition:'blocked-valve'}],
  ];
  const exactError = message => error => error instanceof Error && error.message === message;
  for (const [good, fact, notice, contradictory] of examples) {
    const valid = {...good, notice, knownFacts:{[fact]:true}};
    assert.equal(validateCandidate(valid).notice, notice);
    assert.ok(compatible(valid).includes(notice));
    const invalid = {...valid, ...contradictory};
    assert.throws(()=>validateCandidate(invalid), exactError('incompatible_job_known_facts'));
    assert.throws(()=>compatible(invalid), exactError('incompatible_job_known_facts'));
    for (const knownFacts of [{}, {[fact]:false}]) {
      const absent = {...invalid, knownFacts};
      assert.throws(()=>validateCandidate(absent), exactError('incompatible_job_notice'));
      assert.ok(!compatible(absent).includes(notice));
    }
  }
  assert.throws(()=>validateCandidate({...coal, knownFacts:{knownTornSacks:'true'}}), exactError('invalid_job_known_facts'));
  assert.deepEqual(compatible({...coal, availableEquipment:['manual-carrying']}), ['coal-manual']);
  assert.throws(()=>validateCandidate({...coal,availableEquipment:['manual-carrying']}),exactError('incompatible_job_notice'));
  assert.deepEqual(compatible({...pump, condition:'loose-connection'}), ['pump-leak']);
});

test('J3.1.1 canonical progression identities cover the approved tree without legacy state', async () => {
  const {PROGRESSION_IDENTITIES} = await import('../dist/character/progression-identities.js');
  const approved = readFileSync(new URL('../../../../docs/01-player/skills-progression.md', import.meta.url), 'utf8');
  const tree = [...approved.matchAll(/^\| \*\*(.+?)\*\* \| (.+?) \|$/gm)]
    .map(m=>[m[1],m[2].split(', ')]);
  assert.deepEqual(Object.entries(PROGRESSION_IDENTITIES), tree);
  assert.equal(tree.length, 8);
  const branches = tree.flatMap(([,specializations])=>specializations);
  assert.equal(branches.length, 28);
  assert.equal(new Set(branches).size, 28);
  assert.ok(Object.isFrozen(PROGRESSION_IDENTITIES));
  for (const [major, specializations] of Object.entries(PROGRESSION_IDENTITIES)) {
    assert.ok(Object.isFrozen(specializations), major);
  }
  for (const d of defs) assert.ok(PROGRESSION_IDENTITIES[d.major].includes(d.specialization));
  assert.throws(()=>validateDefinition({...defs[0], major:'Arms', specialization:'Melee'}), /invalid_authored_job_definition/);
});
