/**
 * Universal Combat Foundation routes.
 *
 * Lock order: owned character -> receipt -> combat row. Every resolved round,
 * equipment/ammunition/armour change and Health update commit atomically.
 * The development harness (start/loadout) is local-only; Warehouse Watch and
 * other consumers will call startEncounter from their own authorised flows.
 */
import type {FastifyInstance} from 'fastify';
import {fromNodeHeaders} from 'better-auth/node';
import type {IncomingHttpHeaders} from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import pg from 'pg';
import {getGameplayPool} from './database-pool.js';
import {auth} from './auth.js';
import {developerToolsEnabled} from './developer-timing.js';
import {CharacterConditionMissing} from './character-condition-store.js';
import {healthEligibilityOf} from './character-health.js';
import {FoundationCombatError,NPC_TEMPLATES,REPOSITION_TARGETS,isAbilityId,loadoutView,createActor} from '@the-pall/game-core/combat-foundation';
import type {
  Action,CombatLoadoutResponse,CombatRecoveryResponse,CombatStatusResponse,RepositionTarget,
} from '@the-pall/game-core/combat-foundation';
import {
  grantFixtureLoadout,loadPlayerSetup,loadRecord,recoverFromDefeat,snapshot,startEncounter,submitAction,
} from './universal-combat-store.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ZONE=/^[a-z_]{2,20}$/;
type Params={id:string};
type SessionAccount={user:{id:string;emailVerified:boolean}}|null;
type SessionResolver=(headers:IncomingHttpHeaders)=>Promise<SessionAccount>;
type Turn={requestId:string;expectedRevision:number;action:Action};

const hasOnly=(o:Record<string,unknown>,keys:string[])=>Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const AMMO=/^[a-z][a-z0-9_]{2,63}$/;
const isRepositionTarget=(value:unknown):value is RepositionTarget=>
  (REPOSITION_TARGETS as readonly unknown[]).includes(value);

/** No client override for speed, AI intent, damage, ammunition counts or outcomes. */
export function parseAction(value:unknown):Action{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_action');
  const a=value as Record<string,unknown>;
  switch(a.type){
    case 'attack':
      if(!hasOnly(a,['type','zone'])||typeof a.zone!=='string'||!ZONE.test(a.zone))throw Error('invalid_action');
      return {type:'attack',zone:a.zone};
    case 'ability':
      if(!hasOnly(a,['type','ability','zone'])||typeof a.zone!=='string'||!ZONE.test(a.zone)||
         !isAbilityId(a.ability))throw Error('invalid_action');
      return {type:'ability',ability:a.ability,zone:a.zone};
    case 'reposition':
      if(!hasOnly(a,['type','to'])||!isRepositionTarget(a.to))throw Error('invalid_action');
      return {type:'reposition',to:a.to};
    case 'recover':
      if(!hasOnly(a,['type','mode'])||(a.mode!=='breath'&&a.mode!=='nerves'))throw Error('invalid_action');
      return {type:'recover',mode:a.mode};
    case 'use':
      if(!hasOnly(a,['type','item'])||a.item!=='bandage')throw Error('invalid_action');
      return {type:'use',item:'bandage'};
    case 'switch':
      if(!hasOnly(a,['type','weapon'])||typeof a.weapon!=='string'||!UUID.test(a.weapon))throw Error('invalid_action');
      return {type:'switch',weapon:a.weapon};
    case 'reload':
      if(Object.keys(a).length===1)return {type:'reload'};
      if(!hasOnly(a,['type','ammoType'])||typeof a.ammoType!=='string'||!AMMO.test(a.ammoType))throw Error('invalid_action');
      return {type:'reload',ammoType:a.ammoType};
    case 'guard':case 'focus':case 'clear_malfunction':case 'withdraw':
      if(!hasOnly(a,['type']))throw Error('invalid_action');
      return {type:a.type};
    default:throw Error('invalid_action');
  }
}
function parseTurn(value:unknown):Turn{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_body');
  const v=value as Record<string,unknown>;
  if(!hasOnly(v,['requestId','expectedRevision','action']))throw Error('invalid_fields');
  if(typeof v.requestId!=='string'||!UUID.test(v.requestId))throw Error('invalid_request_id');
  if(!Number.isSafeInteger(v.expectedRevision)||(v.expectedRevision as number)<0)throw Error('invalid_revision');
  return {requestId:v.requestId,expectedRevision:v.expectedRevision as number,action:parseAction(v.action)};
}
const databaseSetupError=(e:unknown)=>['42P01','42703'].includes((e as {code?:string})?.code??'');
const allowedOrigin=(h:IncomingHttpHeaders)=>!h.origin||h.origin===(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173');

export function registerUniversalCombatRoutes(app:FastifyInstance,options:{
  pool?:pg.Pool;resolveSession?:SessionResolver;seed?:()=>number;devTools?:boolean;
}={}){
  const pool=getGameplayPool(app,options.pool);
  const resolveSession=options.resolveSession??(async(headers:IncomingHttpHeaders)=>
    auth.api.getSession({headers:fromNodeHeaders(headers)}));
  const seed=options.seed??(()=>randomBytes(4).readUInt32BE(0));
  const dev=options.devTools??developerToolsEnabled();

  type Guard={fail:{code:number;body:{error:string}};session?:undefined}|{fail?:undefined;session:NonNullable<SessionAccount>};
  const guard=async(req:{headers:IncomingHttpHeaders;params:Params},mutating:boolean):Promise<Guard>=>{
    const session=await resolveSession(req.headers);
    if(!session?.user.emailVerified)return {fail:{code:401,body:{error:'unauthorized'}}};
    if(!UUID.test(req.params.id))return {fail:{code:404,body:{error:'not_found'}}};
    if(mutating){
      if(!allowedOrigin(req.headers))return {fail:{code:403,body:{error:'invalid_origin'}}};
      if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
        return {fail:{code:415,body:{error:'json_required'}}};
    }
    return {session};
  };
  const owned=async(db:pg.PoolClient,id:string,account:string,lock:boolean)=>
    (await db.query<{id:string}>(
      `SELECT id FROM player_characters WHERE id=$1 AND account_id=$2${lock?' FOR UPDATE':''}`,[id,account])).rowCount===1;

  app.get<{Params:Params}>('/api/characters/:id/combat',async(req,reply)=>{
    reply.header('Cache-Control','no-store');
    const g=await guard(req,false);
    if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
    const db=await pool.connect();
    try{
      if(!await owned(db,req.params.id,g.session.user.id,false))return reply.code(404).send({error:'not_found'});
      const health=await healthEligibilityOf(db,req.params.id);
      const record=await loadRecord(db,req.params.id);
      const body:CombatStatusResponse=record?{active:record.status==='active',...snapshot(record),health}:{active:false,health};
      return body;
    }catch(error){
      if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
      throw error;
    }finally{db.release();}
  });

  /** Effective weapon, mastery and protection numbers for the character and equipment panels. */
  app.get<{Params:Params}>('/api/characters/:id/combat/loadout',async(req,reply)=>{
    reply.header('Cache-Control','no-store');
    const g=await guard(req,false);
    if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
    const db=await pool.connect();let open=false;
    try{
      await db.query('BEGIN');open=true;
      if(!await owned(db,req.params.id,g.session.user.id,true)){await db.query('ROLLBACK');open=false;
        return reply.code(404).send({error:'not_found'});}
      const {setup}=await loadPlayerSetup(db,req.params.id);
      const actor=createActor(setup);
      const body:CombatLoadoutResponse={...loadoutView(actor),injuries:actor.injuries,bleeding:actor.bleeds};
      await db.query('COMMIT');open=false;
      return body;
    }catch(error){
      if(open){try{await db.query('ROLLBACK');}catch{/* original error */}}
      if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message});
      if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
      throw error;
    }finally{db.release();}
  });

  app.post<{Params:Params}>('/api/characters/:id/combat/turn',async(req,reply)=>{
    reply.header('Cache-Control','no-store');
    const g=await guard(req,true);
    if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
    let command:Turn;
    try{command=parseTurn(req.body);}catch(error){
      return reply.code(400).send({error:error instanceof Error?error.message:'invalid_action'});
    }
    const hash=createHash('sha256').update(JSON.stringify(command)).digest('hex');
    const db=await pool.connect();let open=false;
    try{
      await db.query('BEGIN');open=true;
      if(!await owned(db,req.params.id,g.session.user.id,true)){await db.query('ROLLBACK');open=false;
        return reply.code(404).send({error:'not_found'});}
      const old=await db.query<{request_hash:string;response:unknown}>(
        'SELECT request_hash,response FROM player_character_universal_combat_receipts WHERE character_id=$1 AND request_id=$2',
        [req.params.id,command.requestId]);
      if(old.rowCount){
        await db.query('COMMIT');open=false;
        return old.rows[0].request_hash===hash?old.rows[0].response:reply.code(409).send({error:'idempotency_key_reuse'});
      }
      const record=await submitAction(db,req.params.id,command.action,
        {requestId:command.requestId,expectedRevision:command.expectedRevision});
      const response=snapshot(record);
      await db.query(
        'INSERT INTO player_character_universal_combat_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
        [req.params.id,command.requestId,hash,JSON.stringify(response)]);
      await db.query('COMMIT');open=false;
      return response;
    }catch(error){
      if(open){try{await db.query('ROLLBACK');}catch{/* original error */}open=false;}
      if(error instanceof FoundationCombatError){
        const status=error.code==='stale_revision'?409:error.code==='no_combat'||error.code==='encounter_over'?409:422;
        return reply.code(status).send({error:error.code,message:error.message});
      }
      if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message});
      if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
      throw error;
    }finally{db.release();}
  });

  app.post<{Params:Params}>('/api/characters/:id/combat/recover',async(req,reply)=>{
    reply.header('Cache-Control','no-store');
    const g=await guard(req,true);
    if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
    const body=req.body as Record<string,unknown>|null;
    if(!body||typeof body!=='object'||Array.isArray(body)||
       !hasOnly(body,['requestId','destination',...('expectedCost' in body?['expectedCost']:[])])||
       typeof body.requestId!=='string'||!UUID.test(body.requestId)||
       (body.destination!=='home'&&body.destination!=='clinic')||
       (body.expectedCost!==undefined&&(!Number.isSafeInteger(body.expectedCost)||(body.expectedCost as number)<0)))
      return reply.code(400).send({error:'invalid_body'});
    const destination=body.destination;
    const expectedCost=body.expectedCost as number|undefined;
    const hash=createHash('sha256').update(JSON.stringify({destination,expectedCost})).digest('hex');
    const db=await pool.connect();let open=false;
    try{
      await db.query('BEGIN');open=true;
      if(!await owned(db,req.params.id,g.session.user.id,true)){await db.query('ROLLBACK');open=false;
        return reply.code(404).send({error:'not_found'});}
      const old=await db.query<{request_hash:string;response:unknown}>(
        'SELECT request_hash,response FROM player_character_universal_combat_receipts WHERE character_id=$1 AND request_id=$2',
        [req.params.id,body.requestId]);
      if(old.rowCount){
        await db.query('COMMIT');open=false;
        return old.rows[0].request_hash===hash?old.rows[0].response:reply.code(409).send({error:'idempotency_key_reuse'});
      }
      const result=await recoverFromDefeat(db,req.params.id,destination,{expectedCost});
      const record=await loadRecord(db,req.params.id);
      const response:CombatRecoveryResponse={...result,...snapshot(record!)};
      await db.query(
        'INSERT INTO player_character_universal_combat_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
        [req.params.id,body.requestId,hash,JSON.stringify(response)]);
      await db.query('COMMIT');open=false;
      return response;
    }catch(error){
      if(open){try{await db.query('ROLLBACK');}catch{/* original error */}open=false;}
      if(error instanceof FoundationCombatError)
        return reply.code(error.code==='insufficient_coins'?402:409).send({error:error.code,message:error.message});
      if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
      throw error;
    }finally{db.release();}
  });

  if(dev){
    /** Local QA: put the fixture items in the real inventory. Never exposed in production. */
    app.post<{Params:Params}>('/api/characters/:id/combat/dev/loadout',async(req,reply)=>{
      reply.header('Cache-Control','no-store');
      if(!developerToolsEnabled())return reply.code(404).send({error:'not_found'});
      const g=await guard(req,true);
      if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
      const db=await pool.connect();let open=false;
      try{
        await db.query('BEGIN');open=true;
        if(!await owned(db,req.params.id,g.session.user.id,true)){await db.query('ROLLBACK');open=false;
          return reply.code(404).send({error:'not_found'});}
        if(await loadRecord(db,req.params.id,true).then(r=>r?.status==='active')){
          await db.query('ROLLBACK');open=false;return reply.code(409).send({error:'combat_active'});}
        await grantFixtureLoadout(db,req.params.id);
        await db.query('COMMIT');open=false;
        return {ok:true};
      }catch(error){
        if(open){try{await db.query('ROLLBACK');}catch{/* original error */}}
        if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
        throw error;
      }finally{db.release();}
    });
    app.post<{Params:Params}>('/api/characters/:id/combat/dev/start',async(req,reply)=>{
      reply.header('Cache-Control','no-store');
      if(!developerToolsEnabled())return reply.code(404).send({error:'not_found'});
      const g=await guard(req,true);
      if(g.fail)return reply.code(g.fail.code).send(g.fail.body);
      const body=req.body as Record<string,unknown>|null;
      if(!body||typeof body!=='object'||typeof body.template!=='string'||!(body.template in NPC_TEMPLATES)||
         (body.distance!==undefined&&!['contact','close','near','far'].includes(body.distance as string)))
        return reply.code(400).send({error:'invalid_body'});
      const db=await pool.connect();let open=false;
      try{
        await db.query('BEGIN');open=true;
        if(!await owned(db,req.params.id,g.session.user.id,true)){await db.query('ROLLBACK');open=false;
          return reply.code(404).send({error:'not_found'});}
        const record=await startEncounter(db,req.params.id,{encounterId:'dev-'+randomBytes(6).toString('hex'),
          template:body.template,seed:seed(),distance:body.distance as 'near'|undefined,
          terrain:{cover:body.cover===true},practice:body.practice!==false,
          recovery:body.practice===false?['home','clinic']:[]});
        await db.query('COMMIT');open=false;
        return {active:true,...snapshot(record)};
      }catch(error){
        if(open){try{await db.query('ROLLBACK');}catch{/* original error */}open=false;}
        if(error instanceof FoundationCombatError)return reply.code(409).send({error:error.code,message:error.message});
        if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message});
        if(databaseSetupError(error))return reply.code(503).send({error:'combat_schema_missing',setup:'npm run combat-foundation:migrate'});
        throw error;
      }finally{db.release();}
    });
  }
}
