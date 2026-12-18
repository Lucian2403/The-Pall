import assert from 'node:assert/strict';
import {test} from 'node:test';
import {approvedEmploymentRegistration,requireLocalEmploymentSync} from '../apps/api/src/employment-registry.ts';
import {EMPLOYMENT_PROFESSIONS,REFERENCE_JOBS} from '@the-pall/game-core';

test('manifest drives five validated employment identities and approved workplace set',()=>{
 const registration=approvedEmploymentRegistration();
 assert.deepEqual(registration.activityKeys,EMPLOYMENT_PROFESSIONS.map(p=>'work.'+p.id));
 assert.deepEqual(registration.workplaces,['depot','mechanical-yard','clinic']);
 assert.equal(new Set(registration.activityKeys).size,5);
 for(const p of EMPLOYMENT_PROFESSIONS){
  assert.equal(REFERENCE_JOBS[p.id].employer,p.employer);
  assert.equal(REFERENCE_JOBS[p.id].workplace,p.workplace);
 }
});
test('local sync only with explicit dev opt-in, local DB target and API bind',()=>{
 const base={NODE_ENV:'development',EMPLOYMENT_DEV_REGISTRY_SYNC:'1',API_HOST:'127.0.0.1',DATABASE_URL:'postgresql://test:test@127.0.0.1:5432/pall_local'};
 assert.equal(requireLocalEmploymentSync(base),'pall_local');
 for(const overrides of [
  {NODE_ENV:'production'},{NODE_ENV:'test'},{EMPLOYMENT_DEV_REGISTRY_SYNC:'0'},
  {API_HOST:'0.0.0.0'},{API_HOST:'example.invalid'},
  {DATABASE_URL:'postgresql://test:test@example.invalid/pall_local'},
  {DATABASE_URL:'postgresql://test:test@127.0.0.1/postgres'},
  {DATABASE_URL:'postgresql://test:test@127.0.0.1/pall_local?host=remote.example'},
  {DATABASE_URL:'postgresql://test:test@127.0.0.1/template1'},
 ]){
  assert.throws(()=>requireLocalEmploymentSync({...base,...overrides}),/employment_dev_registry_sync_/);
 }
});

test('production registrar refuses absent or incomplete explicit authorization before opening a DB',async()=>{
 const {spawnSync}=await import('node:child_process');
 const {resolve}=await import('node:path');
 const script=resolve(import.meta.dirname,'employment-register.ts');
 const env={...process.env,NODE_ENV:'production',EMPLOYMENT_REGISTRATION_AUTHORIZED:'0',
  DATABASE_URL:'postgres://no-connection:invalid@127.0.0.1:5432/qa'};
 const denied=spawnSync(process.execPath,['--import','tsx',script,'--register'],{env,encoding:'utf8'});
 assert.notEqual(denied.status,0);
 assert.match(denied.stderr,/production_employment_registration_requires_explicit_authorization/);
});
