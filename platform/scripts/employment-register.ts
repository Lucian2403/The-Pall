/** Controlled production data registration; structural DDL is never executed here.
 * Uses precisely the same code-authoritative sync as local startup. */
import pg from 'pg';
import {employmentStructuralReady,approvedEmploymentRegistration,syncApprovedEmploymentRegistries} from '../apps/api/src/employment-registry.ts';

if(process.env.NODE_ENV!=='production'||process.env.EMPLOYMENT_REGISTRATION_AUTHORIZED!=='1'||
   process.argv.slice(2).join(' ')!=='--register --deployment-authorized'||
   !process.env.DATABASE_URL)
 throw Error('production_employment_registration_requires_explicit_authorization');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
 const db=await pool.connect();
 try{
  if(!await employmentStructuralReady(db))throw Error('employment_foundation_missing_run_employment_migrate');
  // A controlled deployment role needs real database privileges, not a CLI flag alone.
  const access=await db.query<{authorized:boolean}>(`SELECT
   has_table_privilege(current_user,'productive_work_activity_types','INSERT')
   AND has_table_privilege(current_user,'employment_workplaces','INSERT')
   AS authorized`);
  if(access.rows[0]?.authorized!==true)throw Error('employment_registration_database_role_insufficient');
  const approved=approvedEmploymentRegistration();
  await syncApprovedEmploymentRegistries(db);
  console.log('Approved employment identities synchronized:',approved.activityKeys.length,
   'activity types and',approved.workplaces.length,'workplaces');
 }finally{db.release();}
}finally{await pool.end();}
