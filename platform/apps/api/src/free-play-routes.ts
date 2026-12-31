/** Server-owned boundary between the eight-stage introduction and ordinary
 * gameplay. No rewards, locations, timers or jobs are created here. */
import type {FastifyInstance} from 'fastify';
import type {IncomingHttpHeaders} from 'node:http';
import {fromNodeHeaders} from 'better-auth/node';
import {isPlayableCharacterOrigin} from '@the-pall/contracts';
import pg from 'pg';
import {auth} from './auth.js';
import {getGameplayPool} from './database-pool.js';
import {HOME_ID} from './shared-home-state.js';
import {CITY_OVERVIEW} from './city-poi-catalogue.js';
import {citySnapshot,CityTravelConflict,type TravelCommand} from './city-travel.js';
import {EMPLOYMENT_SITES,activityBlocks,activityRunning,type CityCatalogue} from '@the-pall/game-core';
import {combatBlocks} from './universal-combat-store.js';
import {settleActivity,serverTime} from './activity-engine.js';
import {ConditionActivityRuntime,runtimeConditionActive,RestConflict} from './condition-activity-runtime.js';
import {createHash} from 'node:crypto';
import {developerToolsEnabled,instantTimedActions} from './developer-timing.js';
import {activityStatus,readNotifications} from './notification-store.js';
import {executeWorkCommand,quoteWorkFixtures,type WorkCommand} from './productive-work-accounting.js';
import {employmentReady,dismissEmploymentInteraction,reconcileEmploymentArrival} from './employment-store.js';
import {progressionActive} from './character-progression-store.js';
import {employmentSnapshot,parseEmploymentCommand,type EmploymentCommand} from './employment-service.js';
import {CharacterConditionMissing} from './character-condition-store.js';
import {treatAtClinic,clinicOffer,clinicCondition,ClinicTreatmentError} from './clinic-treatment.js';

const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const base='/api/characters/:id/free-play';
type Session={user:{id:string;emailVerified:boolean}}|null;
type Resolver=(headers:IncomingHttpHeaders)=>Promise<Session>;
type GateRow={
 origin:string;tutorial_stage:number;tutorial_status:string;
 home_phase:string|null;home_id:string|null;home_origin:string|null;
 free_play_intro_seen_at:Date|null;
};
const characterState=`SELECT c.origin,c.tutorial_stage,c.tutorial_status,
  h.state->>'phase' AS home_phase,h.state->>'homeId' AS home_id,
  h.state->>'origin' AS home_origin,c.free_play_intro_seen_at
  FROM player_characters c
  LEFT JOIN player_character_tutorial_home h ON h.character_id=c.id
  WHERE c.id=$1 AND c.account_id=$2`;
const unlocked=(row:GateRow)=>
 isPlayableCharacterOrigin(row.origin)&&row.tutorial_stage===8&&
 row.tutorial_status==='COMPLETED'&&row.home_phase==='COMPLETE'&&
 row.home_id===HOME_ID&&row.home_origin===row.origin;
const schemaMissing=(error:unknown)=>['42P01','42703'].includes(
 (error as {code?:string})?.code??'');

export function registerFreePlayRoutes(app:FastifyInstance,options:{
 pool?:pg.Pool;resolveSession?:Resolver;cityCatalogue?:CityCatalogue;
 /** In-process isolated test dependencies; production registration supplies none. */
 testClock?:()=>Date;testEmploymentEntropy?:(upper:bigint)=>bigint
}={}){
 const pool=getGameplayPool(app,options.pool);
 const resolveSession=options.resolveSession??(async (headers:IncomingHttpHeaders)=>
  auth.api.getSession({headers:fromNodeHeaders(headers)}));
 async function identity(headers:IncomingHttpHeaders){
  const session=await resolveSession(headers);
  return session?.user.emailVerified?session.user.id:null;
 }
 app.get<{Params:{id:string}}>(base,async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  try{
   const found=await pool.query<GateRow>(characterState,[req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin))
    return reply.code(404).send({error:'not_found'});
   if(!unlocked(found.rows[0]))
    return reply.code(409).send({error:'free_play_not_unlocked'});
   return {unlocked:true,announcementSeen:found.rows[0].free_play_intro_seen_at!==null};
  }catch(error){
   if(schemaMissing(error))return reply.code(503).send({error:'free_play_schema_missing',setup:'npm run free-play:migrate'});
   throw error;
  }
 });
 // GET reconciles a due journey; POST is the only way to initiate one.
 for(const method of ['GET','POST'] as const){
 app.route<{Params:{id:string}}>({method,url:method==='GET'?base+'/city':base+'/city/travel',handler:async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  let command:TravelCommand|undefined;
  if(method==='POST'){
   if(req.headers.origin&&req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
    return reply.code(403).send({error:'invalid_origin'});
   if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
    return reply.code(415).send({error:'json_required'});
   const body=req.body as Partial<TravelCommand>|null;
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).sort().join(',')!=='destinationId,expectedRevision,requestId'||
      typeof body.destinationId!=='string'||body.destinationId.length>100||typeof body.requestId!=='string'||!UUID.test(body.requestId)||
      !Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<0)
    return reply.code(400).send({error:'invalid_body'});
   command=body as TravelCommand;
  }
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin)){
    await db.query('ROLLBACK');open=false;return reply.code(404).send({error:'not_found'});
   }
   if(!unlocked(found.rows[0])){
    await db.query('ROLLBACK');open=false;return reply.code(409).send({error:'free_play_not_unlocked'});
   }
   if(found.rows[0].free_play_intro_seen_at===null){
    await db.query('ROLLBACK');open=false;return reply.code(409).send({error:'free_play_announcement_required'});
   }
   const activity=await settleActivity(db,req.params.id,options.testClock?.());
   if(command&&activityBlocks(activity.activity,'travel')){
    await db.query('COMMIT');open=false;return reply.code(409).send({error:'activity_in_progress'});
   }
   if(command&&await combatBlocks(db,req.params.id)){
    await db.query('COMMIT');open=false;return reply.code(409).send({error:'combat_active'});
   }
   const employmentEnabled=await employmentReady(db)&&await progressionActive(db)&&await runtimeConditionActive(db,req.params.id);
   const catalogue=options.cityCatalogue??CITY_OVERVIEW;
   const liveCatalogue:CityCatalogue=employmentEnabled?{...catalogue,pointsOfInterest:catalogue.pointsOfInterest.map(p=>EMPLOYMENT_SITES.some(s=>s.workplace===p.id)?{...p,availability:'available' as const,destination:'employment-'+p.id}:p)}:catalogue;
   const snapshot=await citySnapshot(db,req.params.id,liveCatalogue,command,instantTimedActions(req.headers.cookie),new Date(activity.serverNow));
   if(employmentEnabled){
    const location={id:snapshot.currentLocationId,travelling:Boolean(snapshot.journey)};
    if(command)await dismissEmploymentInteraction(db,req.params.id,location);
    await reconcileEmploymentArrival(db,req.params.id,location);
   }
   const status=await activityStatus(db,req.params.id,activity);
   await db.query('COMMIT');open=false;
   return {...snapshot,...status,...(employmentEnabled?{employmentEnabled:true}:{})};
  }catch(error){
   if(open){try{await db.query('ROLLBACK');}catch{/* Preserve original */}}
   if(error instanceof CityTravelConflict)return reply.code(409).send({error:error.message});
   if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:migrate'});
   if(schemaMissing(error))return reply.code(503).send({error:'city_travel_schema_missing',setup:'npm run city-travel:migrate && npm run condition:migrate'});
   throw error;
  }finally{db.release();}
 }});
 }
 // One authenticated, character-scoped employment boundary, using the same
 // owner lock, condition runtime and clock as other Free Play routes.
 for(const method of ['GET','POST'] as const){
  app.route<{Params:{id:string}}>({method,url:base+'/employment',handler:async(req,reply)=>{
   reply.header('Cache-Control','no-store');
   const owner=await identity(req.headers);
   if(!owner)return reply.code(401).send({error:'unauthorized'});
   if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
   let command:EmploymentCommand|undefined;
   if(method==='POST'){
    if(req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))return reply.code(403).send({error:'invalid_origin'});
    if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))return reply.code(415).send({error:'json_required'});
    try{command=parseEmploymentCommand(req.body);}catch{return reply.code(400).send({error:'invalid_employment_command'});}
   }
   const db=await pool.connect();let open=false;
   try{
    await db.query('BEGIN');open=true;
    const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
    if(!found.rowCount)return reply.code(404).send({error:'not_found'});
    if(!unlocked(found.rows[0])||found.rows[0].free_play_intro_seen_at===null)return reply.code(409).send({error:'free_play_not_unlocked'});
    if(command&&await combatBlocks(db,req.params.id)){
     await db.query('ROLLBACK');open=false;return reply.code(409).send({error:'combat_active'});
    }
    const result=await employmentSnapshot(db,req.params.id,command,options.testClock?.(),options.testEmploymentEntropy);
    await db.query('COMMIT');open=false;return result;
   }catch(error){
    const message=(error as Error).message;
    if(schemaMissing(error)||message==='employment_schema_missing'||message==='progression_not_activated'||message==='condition_runtime_not_activated'||message==='work_persistence_schema_missing'||message==='work_accounting_schema_missing')
     return reply.code(503).send({error:'employment_schema_missing'});
    if(/^(employment_|stale_work_|invalid_work_transition|activity_in_progress|work_confirmation_required|idempotency_key_reuse)/.test(message))return reply.code(409).send({error:message});
    throw error;
   }finally{try{if(open)await db.query('ROLLBACK');}finally{db.release();}}
  }});
 }
 // Read-only screens use this status endpoint when they do not already own a Home/city snapshot.
 // Marking notifications read changes only inbox metadata, never gameplay.
 for(const method of ['GET','POST'] as const){
 app.route<{Params:{id:string}}>({method,url:method==='GET'?base+'/activity':base+'/notifications/read',handler:async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  if(method==='POST'){
   if(req.headers.origin&&req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))return reply.code(403).send({error:'invalid_origin'});
   if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))return reply.code(415).send({error:'json_required'});
   if(!req.body||typeof req.body!=='object'||Array.isArray(req.body)||Object.keys(req.body).length!==0)return reply.code(400).send({error:'invalid_body'});
  }
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin))return reply.code(404).send({error:'not_found'});
   if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
   // Mark existing notifications first, so an activity finishing in this transaction remains unread.
   if(method==='POST')await readNotifications(db,req.params.id);
   const result=await activityStatus(db,req.params.id,await settleActivity(db,req.params.id,options.testClock?.()));
   await db.query('COMMIT');open=false;
   return result;
  }catch(error){
   if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:migrate'});
   if(schemaMissing(error))return reply.code(503).send({error:'activity_schema_missing',setup:'npm run home:migrate && npm run condition:migrate'});
   throw error;
  }finally{
   try{if(open)await db.query('ROLLBACK');}finally{db.release();}
  }
 }});
 }
 // Local QA only. Validated resource targets, owner lock and existing durable receipts.
 if(developerToolsEnabled())app.post<{Params:{id:string}}>('/api/characters/:id/dev/condition',async(req,reply)=>{
   reply.header('Cache-Control','no-store');
   if(!developerToolsEnabled())return reply.code(404).send({error:'not_found'});
   const owner=await identity(req.headers);
   if(!owner)return reply.code(401).send({error:'unauthorized'});
   if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
   if(req.headers.origin&&req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
     return reply.code(403).send({error:'invalid_origin'});
   if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
     return reply.code(415).send({error:'json_required'});
   const body=req.body as Record<string,unknown>|null;
   if(!body||typeof body!=='object'||Array.isArray(body)||
     typeof body.requestId!=='string'||!UUID.test(body.requestId)||
     typeof body.action!=='string'||!['stamina','composure','health','restore_health','set_coins'].includes(body.action))
     return reply.code(400).send({error:'invalid_body'});
   const action=body.action,requestId=body.requestId,id=req.params.id,coins=body.coins;
   if(Object.keys(body).sort().join(',')!==(action==='set_coins'?'action,coins,requestId':'action,requestId')||
     (action==='set_coins'&&(typeof coins!=='number'||!Number.isSafeInteger(coins)||coins<0||coins>1_000_000_000)))
     return reply.code(400).send({error:'invalid_body'});
   const hash=createHash('sha256').update(JSON.stringify({kind:'debug_condition',action,requestId,...(action==='set_coins'?{coins}:{})})).digest('hex');
   const db=await pool.connect();let open=false;
   try{
     await db.query('BEGIN');open=true;
     const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[id,owner]);
     if(!found.rowCount)return reply.code(404).send({error:'not_found'});
     if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
     if(!await runtimeConditionActive(db,id))return reply.code(409).send({error:'condition_runtime_not_active'});
     const receipt=await db.query<{request_hash:string;response:unknown}>(
       'SELECT request_hash,response FROM player_character_tutorial_home_receipts WHERE character_id=$1 AND request_id=$2',[id,requestId]);
     if(receipt.rowCount)return receipt.rows[0].request_hash===hash?receipt.rows[0].response:reply.code(409).send({error:'idempotency_key_reuse'});
     const runtime=await ConditionActivityRuntime.open(db,id,await serverTime(db));
     if(activityRunning(runtime.snapshot.activity))return reply.code(409).send({error:'activity_in_progress'});
     if(action==='stamina'||action==='composure')runtime.debugDrainReserve(action);
     else if(action==='health'){
       // Nonlethal; do not apply combat damage or alter clinic records.
       await db.query('UPDATE player_characters SET current_health=LEAST(current_health,GREATEST(1,FLOOR(max_health/2.0)::integer)) WHERE id=$1',[id]);
     }else if(action==='restore_health'){
       await db.query('UPDATE player_characters SET current_health=max_health WHERE id=$1',[id]);
     }
     await runtime.flush();
     // Reconcile any due settlement first, then set the real wallet under the
     // same character lock. Never modify wages, inventory or settlement records.
     const savedCoins=action==='set_coins'?Number((await db.query<{coins:string}>(
       'UPDATE player_characters SET coins=$2 WHERE id=$1 RETURNING coins',[id,coins])).rows[0].coins):null;
     const result={ok:true,action,...(savedCoins===null?{}:{coins:savedCoins})};
     await db.query('INSERT INTO player_character_tutorial_home_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
       [id,requestId,hash,JSON.stringify(result)]);
     await db.query('COMMIT');open=false;
     return result;
   }catch(error){
     if(error instanceof RestConflict)return reply.code(409).send({error:error.message});
     if(error instanceof CharacterConditionMissing||schemaMissing(error))return reply.code(503).send({error:'condition_runtime_not_ready'});
     throw error;
   }finally{
     try{if(open)await db.query('ROLLBACK');}finally{db.release();}
   }
 });
 // Local QA only: server-authored synthetic workloads, never a generic spend
 // or production employment endpoint. Debug Time OFF is deliberately ignored.
 if(developerToolsEnabled())for(const method of ['GET','POST'] as const){
   app.route<{Params:{id:string}}>({method,url:'/api/characters/:id/dev/work',handler:async(req,reply)=>{
     reply.header('Cache-Control','no-store');
     if(!developerToolsEnabled())return reply.code(404).send({error:'not_found'});
     const owner=await identity(req.headers);
     if(!owner)return reply.code(401).send({error:'unauthorized'});
     const id=req.params.id;
     if(!UUID.test(id))return reply.code(404).send({error:'not_found'});
     if(method==='POST'){
       if(req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
         return reply.code(403).send({error:'invalid_origin'});
       if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
         return reply.code(415).send({error:'json_required'});
       if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))
         return reply.code(400).send({error:'invalid_work_command'});
     }
     const db=await pool.connect();let open=false;
     try{
       await db.query('BEGIN');open=true;
       const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[id,owner]);
       if(!found.rowCount)return reply.code(404).send({error:'not_found'});
       if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
       const result=method==='GET'?await quoteWorkFixtures(db,id,owner):
         await executeWorkCommand(db,id,owner,req.body as WorkCommand);
       await db.query('COMMIT');open=false;
       return result;
     }catch(error){
       const message=error instanceof Error?error.message:'';
       if(message==='invalid_work_command')return reply.code(400).send({error:message});
       if(message==='work_character_not_owned_or_ready')return reply.code(404).send({error:'not_found'});
       if(['activity_in_progress','work_confirmation_required','stale_work_run','stale_work_checkpoint',
         'invalid_work_transition','work_terminal','work_not_found','idempotency_key_reuse',
         'work_effect_already_committed','condition_runtime_not_activated'].includes(message))
         return reply.code(409).send({error:message});
       if(schemaMissing(error)||error instanceof CharacterConditionMissing||
         ['work_persistence_schema_missing','work_accounting_schema_missing'].includes(message))
         return reply.code(503).send({error:'work_runtime_not_ready',setup:'npm run work:migrate -- --writers-stopped-backup-verified'});
       throw error;
     }finally{try{if(open)await db.query('ROLLBACK');}finally{db.release();}}
   }});
 }
 // One narrow authenticated stop command, using the existing Home receipt store.
 app.post<{Params:{id:string}}>(base+'/activity/stop-rest',async(req,reply)=>{
   reply.header('Cache-Control','no-store');
   const owner=await identity(req.headers);
   if(!owner)return reply.code(401).send({error:'unauthorized'});
   if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
   if(req.headers.origin&&req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
     return reply.code(403).send({error:'invalid_origin'});
   if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
     return reply.code(415).send({error:'json_required'});
   const body=req.body as Record<string,unknown>|null;
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).sort().join(',')!=='expectedRevision,requestId,runId'||
     typeof body.requestId!=='string'||!UUID.test(body.requestId)||typeof body.runId!=='string'||!UUID.test(body.runId)||
     !Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<0)
     return reply.code(400).send({error:'invalid_body'});
   const cmd={kind:'stop_rest',requestId:body.requestId,runId:body.runId,expectedRevision:Number(body.expectedRevision)};
   const hash=createHash('sha256').update(JSON.stringify(cmd)).digest('hex');
   const db=await pool.connect();let open=false;
   try{
     await db.query('BEGIN');open=true;
     const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
     if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin))return reply.code(404).send({error:'not_found'});
     if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
     const receipt=await db.query<{request_hash:string;response:unknown}>(
       'SELECT request_hash,response FROM player_character_tutorial_home_receipts WHERE character_id=$1 AND request_id=$2',
       [req.params.id,cmd.requestId]);
     if(receipt.rowCount){
       await db.query('COMMIT');open=false;
       return receipt.rows[0].request_hash===hash?receipt.rows[0].response:reply.code(409).send({error:'idempotency_key_reuse'});
     }
     if(!await runtimeConditionActive(db,req.params.id))return reply.code(409).send({error:'gradual_rest_not_active'});
     const runtime=await ConditionActivityRuntime.open(db,req.params.id,await serverTime(db));
     const outcome=await runtime.stop(cmd.runId,cmd.expectedRevision);
     const status=await activityStatus(db,req.params.id,await runtime.flush());
     const result={...status,outcome};
     await db.query('INSERT INTO player_character_tutorial_home_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
       [req.params.id,cmd.requestId,hash,JSON.stringify(result)]);
     await db.query('COMMIT');open=false;
     return result;
   }catch(error){
     if(error instanceof RestConflict)return reply.code(409).send({error:error.message});
     if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:runtime-migrate'});
     if(schemaMissing(error))return reply.code(503).send({error:'condition_runtime_schema_missing',setup:'npm run condition:runtime-migrate'});
     throw error;
   }finally{
     try{if(open)await db.query('ROLLBACK');}finally{db.release();}
   }
 });
 // Ordinary Clinic treatment, independent of combat. One shared price and one shared transaction with defeat recovery.
 async function clinicBlocked(db:pg.PoolClient,id:string,activityNow:{activity?:unknown},at:Date){
  if(await combatBlocks(db,id))return 'combat_active';
  const city=await citySnapshot(db,id,CITY_OVERVIEW,undefined,false,at);
  if(city.journey||city.currentLocationId!=='clinic')return 'not_at_clinic';
  if(activityRunning(activityNow.activity as Parameters<typeof activityRunning>[0]))return 'activity_in_progress';
  return null;
 }
 const clinicRefusal:Record<string,string>={combat_active:'You cannot be treated during a fight.',
  not_at_clinic:'Treatment is only available at the Clinic.',activity_in_progress:'Finish or stop your current activity first.'};
 app.get<{Params:{id:string}}>(base+'/clinic',async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin))return reply.code(404).send({error:'not_found'});
   if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
   const activity=await settleActivity(db,req.params.id,options.testClock?.());
   const blocked=await clinicBlocked(db,req.params.id,activity,new Date(activity.serverNow));
   const condition=await clinicCondition(db,req.params.id);
   const offer=clinicOffer(condition);
   const coins=Number((await db.query<{coins:string|number}>('SELECT coins FROM player_characters WHERE id=$1',[req.params.id])).rows[0].coins);
   await db.query('COMMIT');open=false;
   return {available:blocked===null,reason:blocked?clinicRefusal[blocked]:offer.needed?null:'You have no wounds or missing Health to treat.',
    needed:offer.needed,cost:offer.cost,missingHealth:offer.missingHealth,injuryCount:offer.injuryCount,bleeding:offer.bleeding,coins,
    affordable:coins>=offer.cost,condition};
  }catch(error){
   if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:migrate'});
   if(schemaMissing(error))return reply.code(503).send({error:'clinic_schema_missing'});
   throw error;
  }finally{try{if(open)await db.query('ROLLBACK');}finally{db.release();}}
 });
 app.post<{Params:{id:string}}>(base+'/clinic/treat',async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  if(req.headers.origin&&req.headers.origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))return reply.code(403).send({error:'invalid_origin'});
  if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))return reply.code(415).send({error:'json_required'});
  const body=req.body as Record<string,unknown>|null;
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).sort().join(',')!=='expectedCost,requestId'||
   typeof body.requestId!=='string'||!UUID.test(body.requestId)||!Number.isSafeInteger(body.expectedCost)||Number(body.expectedCost)<0)
   return reply.code(400).send({error:'invalid_body'});
  const cmd={kind:'clinic_treat',requestId:body.requestId,expectedCost:Number(body.expectedCost)};
  const hash=createHash('sha256').update(JSON.stringify(cmd)).digest('hex');
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',[req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin))return reply.code(404).send({error:'not_found'});
   if(!unlocked(found.rows[0]))return reply.code(409).send({error:'free_play_not_unlocked'});
   const receipt=await db.query<{request_hash:string;response:unknown}>(
    'SELECT request_hash,response FROM player_character_tutorial_home_receipts WHERE character_id=$1 AND request_id=$2',[req.params.id,cmd.requestId]);
   if(receipt.rowCount){
    await db.query('COMMIT');open=false;
    return receipt.rows[0].request_hash===hash?receipt.rows[0].response:reply.code(409).send({error:'idempotency_key_reuse'});
   }
   const activity=await settleActivity(db,req.params.id,options.testClock?.());
   const blocked=await clinicBlocked(db,req.params.id,activity,new Date(activity.serverNow));
   if(blocked){await db.query('ROLLBACK');open=false;return reply.code(409).send({error:blocked,message:clinicRefusal[blocked]});}
   const treatment=await treatAtClinic(db,req.params.id,{expectedCost:cmd.expectedCost});
   const status=await activityStatus(db,req.params.id,await settleActivity(db,req.params.id,options.testClock?.()));
   const result={...status,treatment:{fee:treatment.fee,coins:treatment.coins,missingHealth:treatment.missingHealth,injuryCount:treatment.injuryCount,before:treatment.before,after:treatment.after}};
   await db.query('INSERT INTO player_character_tutorial_home_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
    [req.params.id,cmd.requestId,hash,JSON.stringify(result)]);
   await db.query('COMMIT');open=false;
   return result;
  }catch(error){
   if(error instanceof ClinicTreatmentError){
    await db.query('ROLLBACK');open=false;
    return reply.code(error.code==='insufficient_coins'?402:409).send({error:error.code,message:error.message,...error.quote});
   }
   if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:migrate'});
   if(schemaMissing(error))return reply.code(503).send({error:'clinic_schema_missing'});
   throw error;
  }finally{try{if(open)await db.query('ROLLBACK');}finally{db.release();}}
 });
 // The overview calls this endpoint when the one-time announcement is acknowledged.
 // Safe to retry across multiple tabs, refreshes and reconnects.
 app.post<{Params:{id:string}}>(base+'/announcement',async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const owner=await identity(req.headers);
  if(!owner)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  if(req.headers.origin&&req.headers.origin!==
    (process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
    return reply.code(403).send({error:'invalid_origin'});
  if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
    return reply.code(415).send({error:'json_required'});
  if(!req.body||typeof req.body!=='object'||Array.isArray(req.body)||
     Object.keys(req.body).length!==0)
    return reply.code(400).send({error:'invalid_body'});
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   // Lock the same character row as Stage VIII completion/rewind.
   const found=await db.query<GateRow>(characterState+' FOR UPDATE OF c',
    [req.params.id,owner]);
   if(!found.rowCount||!isPlayableCharacterOrigin(found.rows[0].origin)){
    await db.query('ROLLBACK');open=false;
    return reply.code(404).send({error:'not_found'});
   }
   if(!unlocked(found.rows[0])){
    await db.query('ROLLBACK');open=false;
    return reply.code(409).send({error:'free_play_not_unlocked'});
   }
   await db.query(`UPDATE player_characters
    SET free_play_intro_seen_at=COALESCE(free_play_intro_seen_at,NOW())
    WHERE id=$1 AND account_id=$2`,[req.params.id,owner]);
   await db.query('COMMIT');open=false;
   return {unlocked:true,announcementSeen:true};
  }catch(error){
   if(open){try{await db.query('ROLLBACK');}catch{/* Preserve original */}}
   if(schemaMissing(error))return reply.code(503).send({
    error:'free_play_schema_missing',setup:'npm run free-play:migrate'});
   throw error;
  }finally{db.release();}
 });
}
