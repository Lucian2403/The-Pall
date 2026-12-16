import test from 'node:test';
import assert from 'node:assert/strict';
import {REFERENCE_JOBS,EMPLOYER_DIALOGUE,EMPLOYER_CONTEXT_VARIANTS} from '../dist/jobs/reference-catalogue.js';
import {validateDefinition,compatibleNotices,validateCandidate,snapshotContract} from '../dist/jobs/contract-validation.js';
import {enumerateReferenceCandidates,referenceOfferIssuer} from '../dist/jobs/reference-generator.js';
import {EMPLOYMENT_SITES,employmentGenerationContext,initialEmploymentOffers,issueEmploymentBoard,issueEmploymentDirect} from '../dist/jobs/employment-offers.js';
import {STRANGE_MARKINGS,APPROACHES,INCIDENT_BASE,CORRECTION_PROFILE} from '../dist/jobs/definitions.js';
import {employmentIncidentDistribution,quoteEmploymentPlan,resolveEmploymentOrdinary,employmentCorrection,evaluateEmploymentSettlement,employmentActionCost,employmentActionChance,employmentActionXp} from '../dist/jobs/employment-rules.js';
import {MAJOR_SKILLS,SPECIALIZATIONS} from '../dist/character/progression.js';
import {CONDITION_UNITS_PER_POINT as U} from '../dist/character/condition.js';
const d=REFERENCE_JOBS['strip-condemned-pump'];
const titles=['Condemned Pump','Decommissioned Pump','Out-of-Service Pump','Scrapped Pump','Defective Pump','Unsafe Pump','Failed Pump'];
const tools=['basic-yard-tools','salvage-toolkit'];
const conditions=['rusted-fittings','loose-mountings','mixed-salvage','faded-removal-marks'];
const base={family:d.id,workload:'medium',demand:'standard',condition:'loose-mountings',knownFacts:{},availableEquipment:tools,notice:'salvage-standard'};
const c={stamina:100*U,composure:100*U,fatigue:0,stress:0,fatigueRemainder:0,stressRemainder:0};
const history={completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null};
const identity={contractId:'salvage-contract',characterId:'owner',source:{channel:'board',slot:4}};
const snap=()=>snapshotContract(identity,base);
const progression={rawMajor:Object.fromEntries(MAJOR_SKILLS.map(m=>[m,0])),rank:Object.fromEntries(SPECIALIZATIONS.map(s=>[s,0]))};
test('Rust Yard: one stable profession, seven immutable job titles, no invented city POI',()=>{
 assert.equal(validateDefinition(structuredClone(d)),d);
 assert.deepEqual(d.titleVariants,titles);
 assert.equal(d.name,'Strip a Condemned Pump');
 assert.deepEqual([d.employer,d.employerName,d.workplace,d.workplaceName],['salvage-foreman','Ignatius Smog','mechanical-yard','Rust Yard']);
 assert.deepEqual([d.major,d.specialization,d.relevantAttribute,d.resource],['Mechanics','Industrial Machinery','DEX','stamina']);
 assert.deepEqual(d.requirements,{minimumMajor:0,recommendedMajor:5,minimumRank:0});
 assert.deepEqual(d.conditions,conditions);
 assert.deepEqual(Object.values(d.workloads),[{durationSeconds:180,resourcePoints:12,baseCoins:25},{durationSeconds:300,resourcePoints:18,baseCoins:30},{durationSeconds:420,resourcePoints:24,baseCoins:35}]);
 for(let index=0;index<7;index++){
  const tuple=enumerateReferenceCandidates([(({notice,...other})=>other)(base)])[0];
  const offer=referenceOfferIssuer('owner',()=>String(index),n=>n===7?index:0)(tuple,{channel:'board',slot:4});
  assert.equal(offer.name,titles[index]);assert.equal(offer.family,d.id);
  assert.equal(offer.identity.source.slot,4);
  assert.ok(Object.isFrozen(offer)&&Object.isFrozen(offer.notice));
  assert.equal(snapshotContract(identity,base,titles[index]).name,titles[index]);
 }
 assert.throws(()=>snapshotContract(identity,base,'Unapproved Pump'),/invalid_job_title/);
 assert.equal(snap().name,titles[0]);
 assert.ok(EMPLOYMENT_SITES.some(s=>s.employer===d.employer&&s.workplace===d.workplace));
});
test('Rust Yard: four exact notices, title-compatible conditions and genuine urgent/careful demands',()=>{
 assert.deepEqual(d.notices.map(n=>n.text),[
  'Wanted at Rust Yard.\n\nAn old pump needs stripping. Take off the marked plates and fittings, and put the good metal aside. Tools supplied.',
  'Work at Rust Yard.\n\nThe bolts on an old pump are badly rusted. Need someone to take off the marked pieces without damaging the good metal. Tools supplied.',
  'Hands wanted at Rust Yard.\n\nSome fittings from an old pump are worth keeping. Take off the marked pieces carefully. Sound metal goes in one pile, broken pieces in another.',
  'Wanted at Rust Yard.\n\nA pump needs stripping without delay. Remove the marked plates and fittings, then sort the metal. Yard tools supplied.',
 ]);
 const rusted={...base,condition:'rusted-fittings',knownFacts:{knownRustedFittings:true},notice:'salvage-rusted'};
 const careful={...base,condition:'mixed-salvage',knownFacts:{reusableSalvage:true},demand:'careful',notice:'salvage-careful'};
 const urgent={...base,demand:'urgent',notice:'salvage-urgent'};
 for(const term of [base,rusted,careful,urgent])assert.equal(validateCandidate(term).notice,term.notice);
 for(const [value,fail] of [[{...rusted,condition:'loose-mountings'},'known_facts'],[{...careful,demand:'standard'},'notice'],[{...careful,knownFacts:{}},'notice'],[{...urgent,demand:'standard'},'notice'],[{...rusted,knownFacts:{}},'notice']])
  assert.throws(()=>validateCandidate(value),new RegExp('incompatible_job_'+fail));
 assert.deepEqual(compatibleNotices((({notice,...other})=>other)(base)).map(n=>n.id),['salvage-standard']);
 assert.deepEqual(compatibleNotices((({notice,...other})=>other)(careful)).map(n=>n.id),['salvage-standard','salvage-careful']);
 const u=snapshotContract(identity,urgent);
 assert.equal(u.objectives.deadlineSeconds,375);
 assert.equal(u.objectives.bonusWithinSeconds,240);
 assert.equal(snap().objectives.bonusWithinSeconds,300);
 assert.equal(snapshotContract(identity,careful).objectives.qualityBonus,'zero-additional-salvage-damage');
});
test('Rust Yard: retained board and direct offers have independent identity and exact 60/40 equipment thresholds',()=>{
 const circumstances=[(({notice,...other})=>other)(base)];
 const context=employmentGenerationContext(circumstances,progression,EMPLOYMENT_SITES,true);
 const site={id:d.workplace,travelling:false},board={id:'job-board',travelling:false};
 for(const [index,count] of [[0,1],[59,1],[60,2],[99,2]]){
  let serial=0;
  const draw=n=>n===100?index:0,allocate=()=>String(++serial);
  const state=issueEmploymentBoard(initialEmploymentOffers('owner'),board,context,draw,allocate);
  assert.equal(state.board.slots[3].offer.family,d.id);
  const boardOffer=state.board.slots[3].offer;
  assert.equal(boardOffer.equipmentOptions.length,count);
  const direct=issueEmploymentDirect(state,site,context,draw,allocate,'salvage-foreman');
  assert.equal(direct.directOffers['salvage-foreman'].equipmentOptions.length,count);
  assert.notEqual(direct.directOffers['salvage-foreman'].identity.contractId,boardOffer.identity.contractId);
  const retained=issueEmploymentDirect(direct,site,context,()=>{throw Error('unwanted draw')},()=>{throw Error('unwanted ID')},'salvage-foreman');
  assert.equal(retained,direct);
 }
});
test('Rust Yard: all 20 ordinary outcomes, four corrections, exact loss and hazardous ceilings',()=>{
 assert.equal(d.incidents.length,4);
 assert.deepEqual(d.incidents.map(i=>i.id),['slipping-plate','rusted-bolt','hidden-crack','unclear-removal-mark']);
 assert.deepEqual(d.incidents.map(i=>i.classification),['avoidable','external','external','external']);
 assert.deepEqual(d.incidents.map(i=>i.baseWeight),Array(4).fill({numerator:40,denominator:4}));
 assert.deepEqual(d.incidents.map(i=>i.riskyFailure.irreversibleLossPercentagePoints),[10,0,10,30]);
 assert.deepEqual(d.incidents.map(i=>i.riskyFailure.correctionRequired),[false,true,false,false]);
 for(const inc of d.incidents){
  const [safe,skilled,risky]=inc.actions;
  assert.deepEqual([safe.durationSeconds,skilled.durationSeconds,risky.durationSeconds],[45,25,5]);
  assert.deepEqual([safe.costPoints,skilled.costPoints,risky.costPoints],[2,5,10]);
  assert.deepEqual([safe.baseSuccessPercent,skilled.baseSuccessPercent,risky.baseSuccessPercent],[100,75,50]);
  assert.deepEqual(inc.actions.map(a=>a.focus),[false,true,false]);
  assert.equal(safe.resource,'stamina');assert.equal(skilled.resource,'stamina');assert.equal(risky.resource,'stamina');
  assert.deepEqual([safe.minimumRank,skilled.minimumRank,risky.minimumRank],[0,0,0]);
  assert.deepEqual(resolveEmploymentOrdinary(inc,safe,true),{correctionRequired:false,lossPercentagePoints:0,description:inc.narration.safe});
  assert.equal(resolveEmploymentOrdinary(inc,skilled,true).description,inc.narration.skilled.success);
  assert.equal(resolveEmploymentOrdinary(inc,skilled,false).description,inc.narration.skilled.failure);
  assert.equal(resolveEmploymentOrdinary(inc,risky,true).description,inc.narration.risky.success);
  assert.equal(resolveEmploymentOrdinary(inc,risky,false).description,inc.narration.risky.failure);
  assert.equal(employmentCorrection(inc,'skilled').description,inc.correctionNarration);
  assert.equal(employmentActionCost(risky).costs.stamina,10*U);
  assert.equal(employmentActionXp(safe,5,true).numerator>=0,true);
  assert.equal(Number(employmentActionChance(risky,0,{STR:5,DEX:5,INT:5},c).numerator)*100/Number(employmentActionChance(risky,0,{STR:5,DEX:5,INT:5},c).denominator)<=risky.ceilingPercent,true);
 }
 assert.deepEqual(d.incidents.map(i=>i.actions.map(a=>a.basePracticeXp)),[[25,50,25],[25,50,25],[0,50,0],[0,50,0]]);
 assert.deepEqual(d.incidents.map(i=>i.actions.map(a=>a.attribute)),[[null,'DEX','STR'],[null,'DEX','STR'],[null,'INT',null],[null,'INT',null]]);
 assert.deepEqual(d.incidents.map(i=>i.actions[2].ceilingPercent),[95,95,100,100]);
 assert.equal(employmentCorrection(d.incidents[1],'risky').description,'You remove the broken bolt and take off the plate. The usable metal is still intact.');
 assert.notEqual(employmentCorrection(d.incidents[1],'skilled').description,employmentCorrection(d.incidents[1],'risky').description);
 assert.deepEqual(CORRECTION_PROFILE,{durationSeconds:45,costPoints:2,guaranteed:true,additionalPracticeXp:0});
});
test('Rust Yard: universal duration, incident distribution, settlement and zero reward dark mechanics',()=>{
 const contract=snap();
 assert.equal(quoteEmploymentPlan(contract,'basic-yard-tools','standard',0,c,false).durationMs,300000);
 assert.equal(quoteEmploymentPlan(contract,'basic-yard-tools','standard',0,c,false).costs.stamina,18*U);
 assert.equal(quoteEmploymentPlan(contract,'salvage-toolkit','standard',0,c,false).durationMs,240000);
 assert.equal(quoteEmploymentPlan(contract,'salvage-toolkit','standard',0,c,false).costs.stamina,13.5*U);
 const dist=employmentIncidentDistribution(contract,'basic-yard-tools','standard',0,c,history);
 const weights=Object.fromEntries(dist.entries.map(e=>[e.selection.kind==='ordinary'?e.selection.id:e.selection.kind,Number(e.weight)*100/Number(dist.total)]));
 assert.deepEqual(weights,{none:55,'slipping-plate':10,'rusted-bolt':10,'hidden-crack':10,'unclear-removal-mark':10,dark:5});
 assert.equal(evaluateEmploymentSettlement(contract,300000,300000,300000,0,false).performance,'excellent');
 const minor=evaluateEmploymentSettlement(contract,300000,300000,300000,10,false);
 assert.equal(minor.performance,'poor');assert.equal(minor.coins,24);
 const major=evaluateEmploymentSettlement(contract,300000,300000,300000,30,false);
 assert.equal(major.performance,'failed');assert.equal(major.coins,11);
 assert.equal(evaluateEmploymentSettlement(contract,300000,300000,300000,0,true).coins,0);
 assert.equal(d.darkDescription,'You notice unfamiliar symbols scratched into the back of an old metal plate.');
 assert.deepEqual(STRANGE_MARKINGS.examine,{durationSeconds:15,resource:'composure',costPoints:2,guaranteed:true,basePracticeXp:0});
 assert.deepEqual(STRANGE_MARKINGS.ignore,{durationSeconds:0,costPoints:0,guaranteed:true,basePracticeXp:0});
});
test('Ignatius approved recurring employment dialogue, with no tutorial replacement',()=>{
 const e=EMPLOYER_DIALOGUE['salvage-foreman'];
 assert.equal(e.Report,"That pump's marked for scrap. Take off what's on the work slip. Leave the rest.");
 assert.equal(e['Inspect / prepare'],'Tools are over there. Check the marks before you start.');
 assert.equal(e.Start,'Right. Try not to ruin the good metal.');
 assert.equal(e.Excellent,"Good pieces, all where they belong. There's a bit extra for that.");
 assert.equal(e.Satisfactory,"That'll do. Here's what we agreed.");
 assert.equal(e.Poor,"You've ruined some metal I could've used. I'll have to pay you less.");
 assert.equal(e.Failed,"I can't take this as a finished job. I'll pay for what's still usable.");
 assert.equal(e.Abandoned,"Leave the tools here, then. I'll get somebody else.");
 assert.equal(EMPLOYER_CONTEXT_VARIANTS.late['salvage-foreman'],"You were meant to finish sooner. It'll cost you some of the pay.");
 assert.equal(REFERENCE_JOBS['steam-pump-maintenance'].employerName,'Ignatius Smog');
 assert.equal(REFERENCE_JOBS['steam-pump-maintenance'].workplaceName,'Mechanical Yard');
});
