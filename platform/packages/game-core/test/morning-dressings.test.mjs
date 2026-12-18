import test from 'node:test';
import assert from 'node:assert/strict';
import {REFERENCE_JOBS,EMPLOYER_DIALOGUE,EMPLOYER_CONTEXT_VARIANTS} from '../dist/jobs/reference-catalogue.js';
import {JOB_FAMILIES,ACTIVE_EMPLOYMENT_FAMILIES,APPROACHES,CORRECTION_PROFILE} from '../dist/jobs/definitions.js';
import {validateCandidate,compatibleNotices,snapshotContract,validateDefinition} from '../dist/jobs/contract-validation.js';
import {EMPLOYMENT_SITES,employmentGenerationContext,initialEmploymentOffers,issueEmploymentBoard,issueEmploymentDirect} from '../dist/jobs/employment-offers.js';
import {quoteEmploymentPlan,employmentIncidentDistribution,employmentActionCost,employmentCorrectionCost,employmentDarkIncident,selectEmploymentIncident,resolveEmploymentOrdinary,evaluateEmploymentSettlement,employmentActionXp} from '../dist/jobs/employment-rules.js';
import {MAJOR_SKILLS,SPECIALIZATIONS} from '../dist/character/progression.js';
import {CONDITION_UNITS_PER_POINT as U} from '../dist/character/condition.js';
const d=REFERENCE_JOBS['morning-dressings'];
const titles=['Morning Dressings','Evening Dressings','Ward Dressings','Change Wound Dressings','Clean and Dress Wounds','Charity Ward Round'];
const base={family:d.id,workload:'medium',demand:'standard',condition:'routine-round',knownFacts:{},availableEquipment:['manual-dressings'],notice:'dressings-standard'};
const identity={contractId:'dressings-contract',characterId:'owner',source:{channel:'board',slot:5}};
const snap=()=>snapshotContract(identity,base);
const condition={stamina:100*U,composure:100*U,fatigue:0,stress:0,fatigueRemainder:0,stressRemainder:0};
const progression={rawMajor:Object.fromEntries(MAJOR_SKILLS.map(m=>[m,0])),rank:Object.fromEntries(SPECIALIZATIONS.map(s=>[s,0]))};
const context=(procedural=true)=>employmentGenerationContext([(({notice,...rest})=>rest)(base)],progression,EMPLOYMENT_SITES,procedural?true:undefined);

test('Morning Dressings registers as fifth profession with exact authored identity and immutable paid terms',()=>{
 assert.equal(JOB_FAMILIES[4],d.id);assert.equal(ACTIVE_EMPLOYMENT_FAMILIES[4],d.id);
 assert.equal(validateDefinition(structuredClone(d)),d);
 assert.deepEqual([d.name,d.employer,d.employerName,d.workplace,d.workplaceName,d.major,d.specialization,d.relevantAttribute,d.resource],['Morning Dressings','claudia-cyka','Claudia Cyka','clinic','Cinder Row Infirmary','Medicine','First Aid','INT','composure']);
 assert.deepEqual(d.requirements,{minimumMajor:0,recommendedMajor:5,minimumRank:0});
 assert.deepEqual(Object.values(d.workloads),[{durationSeconds:180,resourcePoints:17,baseCoins:25},{durationSeconds:300,resourcePoints:27,baseCoins:30},{durationSeconds:420,resourcePoints:37,baseCoins:35}]);
 assert.deepEqual(d.titleVariants,titles);
 for(const title of titles){const contract=snapshotContract(identity,base,title);assert.equal(contract.name,title);assert.ok(Object.isFrozen(contract));}
 assert.ok(snap().wageCoins>0);assert.ok(EMPLOYMENT_SITES.some(s=>s.employer==='claudia-cyka'&&s.workplace==='clinic'));
});

test('Morning Dressings upgrades a persisted pre-fifth-profession board without invalidating retained offers',()=>{
 const oldTerms=[
  {family:'coal-unloading',workload:'small',demand:'standard',condition:'intact',availableEquipment:['manual-carrying','handcart'],knownFacts:{},notice:'coal-standard'},
  {family:'steam-pump-maintenance',workload:'small',demand:'standard',condition:'pressure-leak',availableEquipment:['basic-tools'],knownFacts:{reportedPressureLeak:true},notice:'pump-leak'},
  {family:'checking-delivery-records',workload:'small',demand:'standard',condition:'complete',availableEquipment:['basic-records'],knownFacts:{ledgerComparison:true},notice:'records-standard'},
  {family:'strip-condemned-pump',workload:'small',demand:'standard',condition:'loose-mountings',availableEquipment:['basic-yard-tools'],knownFacts:{},notice:'salvage-standard'},
 ];
 const retained=oldTerms.map((terms,index)=>snapshotContract({contractId:'old-'+(index+1),characterId:'owner',source:{channel:'board',slot:index+1}},terms));
 const initial=initialEmploymentOffers('owner');
 const history={ordinal:4,entries:retained.map((offer,index)=>({major:offer.major,specialization:offer.specialization,lastIssuedOrdinal:index+1}))};
 const legacy={...initial,board:{...initial.board,slots:[...retained.map((offer,index)=>({position:index+1,status:'offered',offer})),{position:5,status:'disabled'},{position:6,status:'disabled'}],history}};
 let serial=0;
 const upgraded=issueEmploymentBoard(legacy,{id:'job-board',travelling:false},context(),()=>0,()=>String(++serial));
 assert.equal(upgraded.board.slots[4].status,'offered');
 assert.equal(upgraded.board.slots[4].offer.family,'morning-dressings');
 assert.deepEqual(upgraded.board.slots.slice(0,4),legacy.board.slots.slice(0,4));
 assert.equal(upgraded.board.slots[5],legacy.board.slots[5]);
 assert.equal(upgraded.board.history.ordinal,5);
});

test('Morning Dressings supports truthful notices, objectives and 60/40 working approaches',()=>{
 const cases=[
  base,
  {...base,condition:'limited-linen',knownFacts:{limitedLinen:true},notice:'dressings-limited'},
  {...base,demand:'careful',condition:'complex-notes',knownFacts:{complexWardNotes:true},notice:'dressings-careful'},
  {...base,demand:'urgent',condition:'behind-schedule',knownFacts:{dressingDeadlineRepresented:true},notice:'dressings-urgent'},
 ];
 assert.deepEqual(d.notices.map(n=>n.text),[
  'Hands wanted at Cinder Row Infirmary.\n\nSeveral patients need their dressings changed. Clean linen and water supplied. Report to the Matron.',
  "Work available at Cinder Row Infirmary.\n\nDressings need changing in the ward. Clean linen is running short. Use only what's needed and record what's taken.",
  'Ward assistant wanted.\n\nSeveral patients require fresh dressings. Check the ward notes before attending each bed. Supplies provided.',
  'Immediate help needed at Cinder Row Infirmary.\n\nThe dressing round is behind schedule. Report to the Matron and attend the assigned beds without delay.',
 ]);
 for(const terms of cases)assert.equal(validateCandidate(terms).notice,terms.notice);
 assert.deepEqual(compatibleNotices((({notice,...rest})=>rest)(cases[2])).map(n=>n.id),['dressings-standard','dressings-careful']);
 assert.throws(()=>validateCandidate({...cases[1],knownFacts:{}}),/notice|known_facts/);
 assert.throws(()=>validateCandidate({...cases[3],demand:'standard'}),/known_facts|notice/);
 assert.deepEqual([d.equipment[0],d.equipment[1]].map(e=>[e.id,e.label,e.durationPercent,e.costPercent,e.materialUse]),[
  ['manual-dressings','Prepare Dressings Manually',100,100,'lower'],['prepared-dressings','Use Prepared Dressings',80,75,'higher']
 ]);
 for(const [draw,count] of [[0,1],[59,1],[60,2],[99,2]]){
  let serial=0;const entropy=n=>n===100?draw:0,allocate=()=>String(++serial);
  const board=issueEmploymentBoard(initialEmploymentOffers('owner'),{id:'job-board',travelling:false},context(),entropy,allocate);
  assert.equal(board.board.slots[4].offer.family,d.id);assert.equal(board.board.slots[4].offer.equipmentOptions.length,count);
  const direct=issueEmploymentDirect(board,{id:'clinic',travelling:false},context(),entropy,allocate,'claudia-cyka');
  assert.equal(direct.directOffers['claudia-cyka'].equipmentOptions.length,count);
 }
});

test('Morning Dressings plan costs apply the existing rounding once to all workloads and approaches',()=>{
 for(const workload of ['small','medium','large']){
  for(const equipment of d.equipment){
   for(const approach of Object.keys(APPROACHES)){
    const contract=snapshotContract(identity,{...base,workload,availableEquipment:d.equipment.map(e=>e.id)});
    const plan=quoteEmploymentPlan(contract,equipment.id,approach,0,condition,false);
    assert.equal(plan.costs.stamina,0);
    const expectedResource=Math.round(contract.baseResourcePoints*equipment.costPercent*APPROACHES[approach].costPercent/10000*U);
    assert.equal(plan.costs.composure,expectedResource);
    assert.equal(plan.durationMs,Math.ceil(contract.baseDurationSeconds*1000*equipment.durationPercent*APPROACHES[approach].durationPercent/10000));
   }
  }
 }
});

test('Morning Dressings has exact incident costs, corrections, XP, dark choices and no unsafe persistent outcome',()=>{
 assert.deepEqual(d.incidents.map(i=>[i.classification,i.baseWeight]),[['avoidable',{numerator:40,denominator:4}],...Array(3).fill(['external',{numerator:40,denominator:4}])]);
 assert.deepEqual(d.incidents.map(i=>i.id),['contaminated-linen','loose-dressing','unclear-ward-note','unexpected-finding']);
 for(const incident of d.incidents){
  const [safe,skilled,risky]=incident.actions;
  assert.deepEqual([safe.durationSeconds,skilled.durationSeconds,risky.durationSeconds],[45,25,5]);
  assert.deepEqual([safe.costPoints,skilled.costPoints,risky.costPoints],[4,7,12]);
  assert.deepEqual(incident.actions.map(a=>a.resource),['composure','composure','composure']);
  assert.deepEqual(incident.actions.map(a=>a.focus),[false,true,false]);
  assert.ok(incident.skilledFailure.correctionRequired);assert.ok(incident.riskyFailure.correctionRequired);
  assert.deepEqual(employmentCorrectionCost(incident).costs,{stamina:0,composure:4*U});
  for(const action of incident.actions){
   for(const success of action.profile==='safe'?[true]:[true,false]){
    const result=resolveEmploymentOrdinary(incident,action,success);
    assert.equal(result.lossPercentagePoints,!success&&action.profile==='risky'?incident.riskyFailure.irreversibleLossPercentagePoints:0);
   }
  }
 }
 assert.deepEqual(d.incidents.map(i=>i.actions.map(a=>a.basePracticeXp)),[[25,50,0],[25,50,0],[0,50,0],[0,50,0]]);
 assert.equal(CORRECTION_PROFILE.additionalPracticeXp,0);
 assert.equal(Number(employmentActionXp(d.incidents[0].actions[1],0,true).numerator)>0,true);
 assert.deepEqual(d.incidents.map(i=>i.riskyFailure.irreversibleLossPercentagePoints),[10,10,10,30]);
 const dark=employmentDarkIncident(snap());
 assert.equal(dark.id,'unusual-ward-entry');assert.deepEqual(dark.examine,{label:'Examine the entry',outcome:'You look through the neighbouring entries but find no further record of the patient.',durationSeconds:15,resource:'composure',costPoints:4});
 assert.deepEqual(dark.ignore,{label:'Ignore the entry',outcome:'You return to the dressing round.'});
 const distribution=employmentIncidentDistribution(snap(),'manual-dressings','standard',0,condition,{completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null});
 assert.deepEqual(selectEmploymentIncident(distribution,distribution.total-1n),{kind:'dark',id:'unusual-ward-entry'});
});

test('Morning Dressings settlement, qualification and approved Claudia dialogue stay in the universal lifecycle',()=>{
 const contract=snap();
 const duration=contract.baseDurationSeconds*1000;
 assert.equal(evaluateEmploymentSettlement(contract,duration,duration,duration,0,false).performance,'excellent');
 assert.equal(evaluateEmploymentSettlement(contract,duration,duration,duration,10,false).performance,'poor');
 assert.equal(evaluateEmploymentSettlement(contract,duration,duration,duration,30,false).performance,'failed');
 assert.equal(evaluateEmploymentSettlement(contract,0,duration,duration,0,true).performance,'abandoned');
 const careful=snapshotContract(identity,{...base,demand:'careful',condition:'complex-notes',knownFacts:{complexWardNotes:true},notice:'dressings-careful'});
 assert.equal(evaluateEmploymentSettlement(careful,duration,duration,duration,0,false,0).performance,'excellent');
 assert.equal(evaluateEmploymentSettlement(careful,duration,duration,duration,0,false,1).performance,'satisfactory');
 assert.deepEqual(EMPLOYER_DIALOGUE['claudia-cyka'],{
  Report:"I've put the beds you're to see on the sheet. Look at the wounds before you start. I don't want to find out later that you've dressed something I ought to have seen.",
  'Inspect / prepare':"Take what linen you need. If you spoil any, write it down. I'm not answering for it.",Start:"Go on, then. They're waiting.",Excellent:"No mistakes, and you've finished already. Here. I've put a little extra in.",Satisfactory:"Have you checked them all? Good. Here's your money.",Poor:"I've had to do some of your work again. I'm not paying you the full amount for that.",Failed:"Leave it. I'll see to the patients myself. You haven't done enough for the full wage.",Abandoned:"You're leaving? Fine. Put the linen back before you go."
 });
 assert.equal(EMPLOYER_CONTEXT_VARIANTS.late['claudia-cyka'],"I needed those beds seen to earlier. You're getting less than we agreed.");
 assert.equal(contract.specialization,'First Aid');
});
