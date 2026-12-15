import test from 'node:test';
import assert from 'node:assert/strict';
import {MAJOR_SKILLS,SPECIALIZATIONS} from '../dist/character/progression.js';
import {COAL_SITE,coalGenerationContext,initialEmploymentOffers,issueCoalBoard,issueCoalDirect,acceptCoalOffer,reportCoalOffer,inspectCoalOffer,prepareCoalOffer,markCoalStarted,cancelCoalOffer,replaceSettledCoalOffer} from '../dist/jobs/employment-offers.js';
const progression={rawMajor:Object.fromEntries(MAJOR_SKILLS.map(m=>[m,0])),rank:Object.fromEntries(SPECIALIZATIONS.map(s=>[s,0]))};
const circumstance={family:'coal-unloading',workload:'medium',demand:'standard',condition:'intact',availableEquipment:['manual-carrying','handcart'],knownFacts:{}};
const context=coalGenerationContext([circumstance],progression,[COAL_SITE]);
const boardLocation={id:'job-board',travelling:false},depot={id:'depot',travelling:false};
const first=()=>0, noDraw=()=>{throw Error('unexpected_entropy');};
const allocate=()=>{let i=0;return ()=>`offer-${++i}`;};
test('GEN / LIFE physical board, persisted slot identity and exact free cancellation',()=>{
 const id=allocate(),empty=initialEmploymentOffers('character');
 assert.throws(()=>issueCoalBoard(empty,depot,context,first,id),/wrong_location/);
 assert.throws(()=>issueCoalBoard(empty,{...boardLocation,travelling:true},context,first,id),/wrong_location/);
 const issued=issueCoalBoard(empty,boardLocation,context,first,id);
 assert.deepEqual(issued.board.slots.map(s=>s.status),['offered','unavailable','unavailable','disabled','disabled','disabled']);
 assert.equal(issueCoalBoard(issued,boardLocation,context,noDraw,()=>{throw Error('unexpected_id');}),issued);
 const offer=issued.board.slots[0].offer;
 assert.throws(()=>acceptCoalOffer(issued,depot,offer.identity.contractId),/wrong_location/);
 const accepted=acceptCoalOffer(issued,boardLocation,offer.identity.contractId);
 assert.equal(accepted.board.slots[0].status,'reserved');
 assert.equal(accepted.accepted.contract,offer);
 assert.throws(()=>acceptCoalOffer(accepted,boardLocation,offer.identity.contractId),/already_accepted/);
 const cancelled=cancelCoalOffer(accepted,offer.identity.contractId);
 assert.equal(cancelled.board.slots[0].offer,offer);
 assert.deepEqual(cancelled,issued);
});
test('LIFE direct and board share one accepted contract, retained independent offers',()=>{
 const id=allocate(),issued=issueCoalBoard(initialEmploymentOffers('character'),boardLocation,context,first,id);
 const both=issueCoalDirect(issued,depot,context,first,id);
 assert.notEqual(both.direct.identity.contractId,both.board.slots[0].offer.identity.contractId);
 assert.equal(issueCoalDirect(both,depot,context,noDraw,id),both);
 const accepted=acceptCoalOffer(both,depot,both.direct.identity.contractId);
 assert.throws(()=>acceptCoalOffer(accepted,boardLocation,both.board.slots[0].offer.identity.contractId),/already_accepted/);
 assert.deepEqual(cancelCoalOffer(accepted,both.direct.identity.contractId),both);
});
test('LIFE reporting, inspection, equipment validation, explicit start and source-specific replacement',()=>{
 const id=allocate();let state=issueCoalBoard(initialEmploymentOffers('character'),boardLocation,context,first,id);
 state=issueCoalDirect(state,depot,context,first,id);
 const original=state.board.slots[0].offer.identity.contractId,direct=state.direct;
 state=acceptCoalOffer(state,boardLocation,original);
 assert.throws(()=>markCoalStarted(state,depot,original,'run'),/stale_contract/);
 assert.throws(()=>reportCoalOffer(state,boardLocation,original),/wrong_location/);
 state=reportCoalOffer(state,depot,original);
 assert.throws(()=>prepareCoalOffer(state,depot,original,'handcart','standard'),/stale_contract/);
 state=inspectCoalOffer(state,depot,original);
 assert.throws(()=>prepareCoalOffer(state,depot,original,'wheelbarrow','standard'),/invalid_preparation/);
 state=prepareCoalOffer(state,depot,original,'handcart','standard');
 state=markCoalStarted(state,depot,original,'run');
 assert.throws(()=>cancelCoalOffer(state,original),/cannot_cancel/);
 assert.throws(()=>replaceSettledCoalOffer(state,original,'different-run',context,first,id),/stale_run/);
 state=replaceSettledCoalOffer(state,original,'run',context,first,id);
 assert.notEqual(state.board.slots[0].offer.identity.contractId,original);
 assert.equal(state.direct,direct);
 assert.equal(state.accepted,null);
 assert.throws(()=>replaceSettledCoalOffer(state,original,'run',context,first,id),/stale_contract/);
});

test('GEN equipment draw boundaries remain exact across duplicated circumstances, compatible notices and both sources',()=>{
 const options=['manual-carrying','wheelbarrow','handcart'];
 const full={...circumstance,availableEquipment:options};
 const damaged={...full,workload:'large',demand:'careful',condition:'damaged',knownFacts:{knownTornSacks:true}};
 const contexts=[
  coalGenerationContext([full],progression,[COAL_SITE],true),
  coalGenerationContext([full,damaged],progression,[COAL_SITE],true),
  coalGenerationContext([damaged,full,damaged,full],progression,[COAL_SITE],true)
 ];
 assert.deepEqual(contexts[1].candidates,contexts[2].candidates);
 for(const ctx of contexts)for(const channel of ['board','direct'])for(const candidateChoice of [0,1])for(const [index,count] of [[0,1],[24,1],[25,2],[59,2],[60,3],[99,3]]){
  const id=allocate(),empty=initialEmploymentOffers('character');
  const loc=channel==='board'?boardLocation:depot;
  const issue=channel==='board'?issueCoalBoard:issueCoalDirect;
  const offerOf=s=>channel==='board'?s.board.slots[0].offer:s.direct;
  let equipmentDraws=0;
  const draw=n=>{if(n===100){equipmentDraws++;return index;}return candidateChoice?n-1:0;};
  const issued=issue(empty,loc,ctx,draw,id),offer=offerOf(issued);
  assert.equal(equipmentDraws,1);
  assert.deepEqual(offer.equipmentOptions.map(e=>e.id),options.slice(0,count));
  assert.equal(issue(issued,loc,ctx,noDraw,id),issued);
  let accepted=acceptCoalOffer(issued,loc,offer.identity.contractId);
  assert.equal(accepted.accepted.contract,offer);
  assert.deepEqual(cancelCoalOffer(accepted,offer.identity.contractId),issued);
  accepted=reportCoalOffer(accepted,depot,offer.identity.contractId);
  accepted=inspectCoalOffer(accepted,depot,offer.identity.contractId);
  if(count<3)assert.throws(()=>prepareCoalOffer(accepted,depot,offer.identity.contractId,options[count],'standard'),/invalid_preparation/);
  accepted=prepareCoalOffer(accepted,depot,offer.identity.contractId,options[count-1],'rushed');
  accepted=markCoalStarted(accepted,depot,offer.identity.contractId,'run');
  const replacement=replaceSettledCoalOffer(accepted,offer.identity.contractId,'run',ctx,n=>n===100?(count===3?0:99):0,id);
  assert.notEqual(offerOf(replacement).identity.contractId,offer.identity.contractId);
  assert.deepEqual(offerOf(replacement).equipmentOptions.map(e=>e.id),count===3?options.slice(0,1):options);
  assert.deepEqual(offer.equipmentOptions.map(e=>e.id),options.slice(0,count));
 }
});
