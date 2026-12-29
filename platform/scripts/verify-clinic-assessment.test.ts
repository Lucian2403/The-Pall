import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assessmentRows,receiptLines,points,type ClinicCondition} from '../apps/web/src/lib/clinic-assessment.ts';

const hurt:ClinicCondition={health:{current:43,maximum:50},stamina:22.77,composure:17.7,fatigue:58.41,stress:10,injuries:2,bleeding:1};
const well:ClinicCondition={health:{current:50,maximum:50},stamina:100,composure:100,fatigue:0,stress:10,injuries:0,bleeding:0};

test('assessment rows show the saved values and what treatment will change, never invented numbers',()=>{
  const rows=Object.fromEntries(assessmentRows(hurt).map(r=>[r.id,r]));
  assert.deepEqual([rows.health.before,rows.health.after,rows.health.improves],['43 / 50','50 / 50',true]);
  assert.deepEqual([rows.stamina.before,rows.composure.before],['22.7 / 100','17.7 / 100']);   // partial values are never rounded up
  assert.deepEqual([rows.fatigue.before,rows.fatigue.after],['58.5 / 100','0 / 100']);          // fatigue is never rounded down
  assert.deepEqual([rows.injuries.before,rows.injuries.after,rows.injuries.harm],['2 injuries','Treated',true]);
  assert.deepEqual([rows.bleeding.before,rows.bleeding.after,rows.bleeding.harm],['Active','Stopped',true]);
  assert.equal(assessmentRows(hurt).length,6);
});

test('conditions that need nothing are shown neutrally with no change',()=>{
  const rows=assessmentRows({...well,health:{current:40,maximum:50}});
  assert.deepEqual(rows.filter(r=>r.improves).map(r=>r.id),['health']);
  for(const r of rows.filter(r=>!r.improves)){assert.equal(r.after,'No change');assert.equal(r.harm,false);}
  assert.equal(assessmentRows({...well,injuries:1})[4].before,'1 injury');
});

test('only conditions with an existing icon get one',()=>{
  const icons=Object.fromEntries(assessmentRows(hurt).map(r=>[r.id,r.icon]));
  assert.deepEqual(icons,{health:'health',stamina:'stamina',composure:null,fatigue:'fatigue',injuries:null,bleeding:null});
});

test('the receipt lists only actual changes',()=>{
  assert.deepEqual(receiptLines(hurt,well),
    ['Health restored to 50 / 50','Stamina recovered','Composure recovered','Fatigue removed','2 injuries treated','Bleeding stopped']);
  assert.deepEqual(receiptLines({...well,health:{current:30,maximum:50},injuries:1},well),['Health restored to 50 / 50','1 injury treated']);
  assert.deepEqual(receiptLines(well,well),[]);
  assert.equal(points(7),'7');
  assert.equal(points(7.25),'7.3');
});
