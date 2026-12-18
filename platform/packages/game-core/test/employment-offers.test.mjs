import test from 'node:test';
import assert from 'node:assert/strict';
import {MAJOR_SKILLS,SPECIALIZATIONS} from '../dist/character/progression.js';
import {EMPLOYMENT_SITES,employmentGenerationContext,initialEmploymentOffers,issueEmploymentBoard,issueEmploymentDirect,acceptEmploymentOffer,reportEmploymentOffer,inspectEmploymentOffer,prepareEmploymentOffer,markEmploymentStarted,cancelEmploymentOffer,replaceSettledEmploymentOffer} from '../dist/jobs/employment-offers.js';
const COAL_SITE=EMPLOYMENT_SITES.find(s=>s.employer==='depot-foreman');
const progression={rawMajor:Object.fromEntries(MAJOR_SKILLS.map(m=>[m,0])),rank:Object.fromEntries(SPECIALIZATIONS.map(s=>[s,0]))};
const circumstance={family:'coal-unloading',workload:'medium',demand:'standard',condition:'intact',availableEquipment:['manual-carrying','handcart'],knownFacts:{}};
const context=employmentGenerationContext([circumstance],progression,[COAL_SITE]);
const boardLocation={id:'job-board',travelling:false},depot={id:'depot',travelling:false};
const first=()=>0, noDraw=()=>{throw Error('unexpected_entropy');};
const allocate=()=>{let i=0;return ()=>`offer-${++i}`;};
test('GEN / LIFE physical board, persisted slot identity and exact free cancellation',()=>{
 const id=allocate(),empty=initialEmploymentOffers('character');
 assert.throws(()=>issueEmploymentBoard(empty,depot,context,first,id),/wrong_location/);
 assert.throws(()=>issueEmploymentBoard(empty,{...boardLocation,travelling:true},context,first,id),/wrong_location/);
 const issued=issueEmploymentBoard(empty,boardLocation,context,first,id);
 assert.deepEqual(issued.board.slots.map(s=>s.status),['offered','unavailable','unavailable','unavailable','unavailable','disabled']);
 assert.equal(issueEmploymentBoard(issued,boardLocation,context,noDraw,()=>{throw Error('unexpected_id');}),issued);
 const offer=issued.board.slots[0].offer;
 assert.throws(()=>acceptEmploymentOffer(issued,depot,offer.identity.contractId),/wrong_location/);
 const accepted=acceptEmploymentOffer(issued,boardLocation,offer.identity.contractId);
 assert.equal(accepted.board.slots[0].status,'reserved');
 assert.equal(accepted.accepted.contract,offer);
 assert.throws(()=>acceptEmploymentOffer(accepted,boardLocation,offer.identity.contractId),/already_accepted/);
 const cancelled=cancelEmploymentOffer(accepted,offer.identity.contractId);
 assert.equal(cancelled.board.slots[0].offer,offer);
 assert.deepEqual(cancelled,issued);
});
test('LIFE direct and board share one accepted contract, retained independent offers',()=>{
 const id=allocate(),issued=issueEmploymentBoard(initialEmploymentOffers('character'),boardLocation,context,first,id);
 const both=issueEmploymentDirect(issued,depot,context,first,id);
 assert.notEqual(both.directOffers['depot-foreman'].identity.contractId,both.board.slots[0].offer.identity.contractId);
 assert.equal(issueEmploymentDirect(both,depot,context,noDraw,id),both);
 const accepted=acceptEmploymentOffer(both,depot,both.directOffers['depot-foreman'].identity.contractId);
 assert.throws(()=>acceptEmploymentOffer(accepted,boardLocation,both.board.slots[0].offer.identity.contractId),/already_accepted/);
 assert.deepEqual(cancelEmploymentOffer(accepted,both.directOffers['depot-foreman'].identity.contractId),both);
});
test('LIFE reporting, inspection, equipment validation, explicit start and source-specific replacement',()=>{
 const id=allocate();let state=issueEmploymentBoard(initialEmploymentOffers('character'),boardLocation,context,first,id);
 state=issueEmploymentDirect(state,depot,context,first,id);
 const original=state.board.slots[0].offer.identity.contractId,direct=state.directOffers['depot-foreman'];
 state=acceptEmploymentOffer(state,boardLocation,original);
 assert.throws(()=>markEmploymentStarted(state,depot,original,'run'),/stale_contract/);
 assert.throws(()=>reportEmploymentOffer(state,boardLocation,original),/wrong_location/);
 state=reportEmploymentOffer(state,depot,original);
 assert.throws(()=>prepareEmploymentOffer(state,depot,original,'handcart','standard'),/stale_contract/);
 state=inspectEmploymentOffer(state,depot,original);
 assert.throws(()=>prepareEmploymentOffer(state,depot,original,'wheelbarrow','standard'),/invalid_preparation/);
 state=prepareEmploymentOffer(state,depot,original,'handcart','standard');
 state=markEmploymentStarted(state,depot,original,'run');
 assert.throws(()=>cancelEmploymentOffer(state,original),/cannot_cancel/);
 assert.throws(()=>replaceSettledEmploymentOffer(state,original,'different-run',context,first,id),/stale_run/);
 state=replaceSettledEmploymentOffer(state,original,'run',context,first,id);
 assert.notEqual(state.board.slots[0].offer.identity.contractId,original);
 assert.equal(state.directOffers['depot-foreman'],direct);
 assert.equal(state.accepted,null);
 assert.throws(()=>replaceSettledEmploymentOffer(state,original,'run',context,first,id),/stale_contract/);
});

test('GEN equipment draw boundaries remain exact across duplicated circumstances, compatible notices and both sources',()=>{
 const options=['manual-carrying','wheelbarrow','handcart'];
 const full={...circumstance,availableEquipment:options};
 const damaged={...full,workload:'large',demand:'careful',condition:'damaged',knownFacts:{knownTornSacks:true}};
 const contexts=[
  employmentGenerationContext([full],progression,[COAL_SITE],true),
  employmentGenerationContext([full,damaged],progression,[COAL_SITE],true),
  employmentGenerationContext([damaged,full,damaged,full],progression,[COAL_SITE],true)
 ];
 assert.deepEqual(contexts[1].candidates,contexts[2].candidates);
 for(const ctx of contexts)for(const channel of ['board','direct'])for(const candidateChoice of [0,1])for(const [index,count] of [[0,1],[24,1],[25,2],[59,2],[60,3],[99,3]]){
  const id=allocate(),empty=initialEmploymentOffers('character');
  const loc=channel==='board'?boardLocation:depot;
  const issue=channel==='board'?issueEmploymentBoard:issueEmploymentDirect;
  const offerOf=s=>channel==='board'?s.board.slots[0].offer:s.directOffers['depot-foreman'];
  let equipmentDraws=0;
  const draw=n=>{if(n===100){equipmentDraws++;return index;}return candidateChoice?n-1:0;};
  const issued=issue(empty,loc,ctx,draw,id),offer=offerOf(issued);
  assert.equal(equipmentDraws,1);
  assert.deepEqual(offer.equipmentOptions.map(e=>e.id),options.slice(0,count));
  assert.equal(issue(issued,loc,ctx,noDraw,id),issued);
  let accepted=acceptEmploymentOffer(issued,loc,offer.identity.contractId);
  assert.equal(accepted.accepted.contract,offer);
  assert.deepEqual(cancelEmploymentOffer(accepted,offer.identity.contractId),issued);
  accepted=reportEmploymentOffer(accepted,depot,offer.identity.contractId);
  accepted=inspectEmploymentOffer(accepted,depot,offer.identity.contractId);
  if(count<3)assert.throws(()=>prepareEmploymentOffer(accepted,depot,offer.identity.contractId,options[count],'standard'),/invalid_preparation/);
  accepted=prepareEmploymentOffer(accepted,depot,offer.identity.contractId,options[count-1],'rushed');
  accepted=markEmploymentStarted(accepted,depot,offer.identity.contractId,'run');
  const replacement=replaceSettledEmploymentOffer(accepted,offer.identity.contractId,'run',ctx,n=>n===100?(count===3?0:99):0,id);
  assert.notEqual(offerOf(replacement).identity.contractId,offer.identity.contractId);
  assert.deepEqual(offerOf(replacement).equipmentOptions.map(e=>e.id),count===3?options.slice(0,1):options);
  assert.deepEqual(offer.equipmentOptions.map(e=>e.id),options.slice(0,count));
 }
});

test('Pump second slot, retained offers per employer, cancellation and independent replacement',()=>{
 const yard={id:'mechanical-yard',travelling:false},id=allocate();
 const pump={family:'steam-pump-maintenance',workload:'medium',demand:'standard',condition:'pressure-leak',availableEquipment:['basic-tools','maintenance-toolkit'],knownFacts:{reportedPressureLeak:true}};
 const ctx=employmentGenerationContext([circumstance,pump],progression,EMPLOYMENT_SITES,true);
 for(const [drawIndex,expected] of [[0,1],[59,1],[60,2],[99,2]]){
  const draw=n=>n===100?drawIndex:0;
  let state=issueEmploymentBoard(initialEmploymentOffers('character'),boardLocation,ctx,draw,id);
  assert.deepEqual(state.board.slots.map(s=>s.status),['offered','offered','unavailable','unavailable','unavailable','disabled']);
  const coal=state.board.slots[0].offer,pumpOffer=state.board.slots[1].offer;
  assert.equal(pumpOffer.family,pump.family);assert.equal(pumpOffer.equipmentOptions.length,expected);
  state=issueEmploymentDirect(state,depot,ctx,draw,id);
  state=issueEmploymentDirect(state,yard,ctx,draw,id);
  const retained=state.directOffers['depot-foreman'],direct=state.directOffers['maintenance-foreman'];
  assert.equal(direct.equipmentOptions.length,expected);
  assert.equal(issueEmploymentDirect(state,yard,ctx,noDraw,id),state);
  assert.throws(()=>acceptEmploymentOffer(state,depot,direct.identity.contractId),/wrong_location/);
  let accepted=acceptEmploymentOffer(state,yard,direct.identity.contractId);
  assert.deepEqual(cancelEmploymentOffer(accepted,direct.identity.contractId),state);
  accepted=reportEmploymentOffer(accepted,yard,direct.identity.contractId);
  accepted=inspectEmploymentOffer(accepted,yard,direct.identity.contractId);
  assert.throws(()=>prepareEmploymentOffer(accepted,yard,direct.identity.contractId,'handcart','standard'),/invalid_preparation/);
  accepted=prepareEmploymentOffer(accepted,yard,direct.identity.contractId,direct.equipmentOptions.at(-1).id,'standard');
  accepted=markEmploymentStarted(accepted,yard,direct.identity.contractId,'run');
  const replacement=replaceSettledEmploymentOffer(accepted,direct.identity.contractId,'run',ctx,n=>n===100?99:0,id);
  assert.equal(replacement.directOffers['depot-foreman'],retained);
  assert.notEqual(replacement.directOffers['maintenance-foreman'].identity.contractId,direct.identity.contractId);
  assert.equal(replacement.board.slots[0].offer,coal);assert.equal(replacement.board.slots[1].offer,pumpOffer);
 }
});

test('Records slot 3 and two independent Depot employers, identical retained snapshots and 60/40 configuration',()=>{
 const records={family:'checking-delivery-records',workload:'medium',demand:'standard',condition:'complete',availableEquipment:['basic-records','complete-reference-ledger'],knownFacts:{ledgerComparison:true}};
 const pump={family:'steam-pump-maintenance',workload:'medium',demand:'standard',condition:'pressure-leak',availableEquipment:['basic-tools','maintenance-toolkit'],knownFacts:{reportedPressureLeak:true}};
 const ctx=employmentGenerationContext([circumstance,pump,records],progression,EMPLOYMENT_SITES,true);
 for(const [index,count] of [[0,1],[59,1],[60,2],[99,2]]){
  const id=allocate(),draw=n=>n===100?index:0;
  let s=issueEmploymentBoard(initialEmploymentOffers('character'),boardLocation,ctx,draw,id);
  assert.deepEqual(s.board.slots.map(x=>x.status),['offered','offered','offered','unavailable','unavailable','disabled']);
  const boardRecords=s.board.slots[2].offer,coalBoard=s.board.slots[0].offer,pumpBoard=s.board.slots[1].offer;
  assert.equal(boardRecords.employerName,'Ruth Porter');
  assert.equal(boardRecords.resource,'composure');
  assert.deepEqual(boardRecords.equipmentOptions.map(e=>e.id),count===1?['basic-records']:['basic-records','complete-reference-ledger']);
  s=issueEmploymentDirect(s,depot,ctx,draw,id,'depot-foreman');
  const coalDirect=s.directOffers['depot-foreman'];
  s=issueEmploymentDirect(s,depot,ctx,draw,id,'delivery-clerk');
  const recordsDirect=s.directOffers['delivery-clerk'];
  assert.equal(recordsDirect.family,'checking-delivery-records');
  assert.equal(recordsDirect.employer,'delivery-clerk');
  assert.deepEqual(recordsDirect.equipmentOptions,boardRecords.equipmentOptions);
  assert.equal(s.directOffers['depot-foreman'],coalDirect);
  assert.equal(issueEmploymentDirect(s,depot,ctx,noDraw,id,'delivery-clerk'),s);
  assert.equal(issueEmploymentDirect(s,depot,ctx,noDraw,id,'depot-foreman'),s);
  const cancel=cancelEmploymentOffer(acceptEmploymentOffer(s,depot,recordsDirect.identity.contractId),recordsDirect.identity.contractId);
  assert.deepEqual(cancel,s);
  let a=acceptEmploymentOffer(s,depot,recordsDirect.identity.contractId);
  assert.throws(()=>acceptEmploymentOffer(a,depot,coalDirect.identity.contractId),/already_accepted/);
  a=reportEmploymentOffer(a,depot,recordsDirect.identity.contractId);
  a=inspectEmploymentOffer(a,depot,recordsDirect.identity.contractId);
  if(count===1)assert.throws(()=>prepareEmploymentOffer(a,depot,recordsDirect.identity.contractId,'complete-reference-ledger','standard'),/invalid_preparation/);
  a=prepareEmploymentOffer(a,depot,recordsDirect.identity.contractId,recordsDirect.equipmentOptions.at(-1).id,'careful');
  a=markEmploymentStarted(a,depot,recordsDirect.identity.contractId,'records-run');
  const after=replaceSettledEmploymentOffer(a,recordsDirect.identity.contractId,'records-run',ctx,draw,id);
  assert.equal(after.directOffers['depot-foreman'],coalDirect);
  assert.equal(after.board.slots[0].offer,coalBoard);
  assert.equal(after.board.slots[1].offer,pumpBoard);
  assert.equal(after.board.slots[2].offer,boardRecords);
  assert.notEqual(after.directOffers['delivery-clerk'].identity.contractId,recordsDirect.identity.contractId);
 }
});
