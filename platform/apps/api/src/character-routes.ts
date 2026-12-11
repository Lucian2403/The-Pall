import type {FastifyInstance} from 'fastify';
import {fromNodeHeaders} from 'better-auth/node';
import type {IncomingHttpHeaders} from 'node:http';
import pg from 'pg';
import {getGameplayPool} from './database-pool.js';
import {createHash, randomUUID} from 'node:crypto';
import {APPROVED_STARTING_FACTS, ORIGIN_CATALOGUE, type ProgressionView} from '@the-pall/game-core';
import {INITIAL_CHARACTER_SLOT_LIMIT, parseCreateCharacterCommand} from '@the-pall/contracts';
import {auth} from './auth.js';
import {runtimeConditionActive} from './condition-activity-runtime.js';
import {settleActivity} from './activity-engine.js';
import {activityStatus} from './notification-store.js';
import {CharacterConditionMissing} from './character-condition-store.js';

import {readProgression,initializeCreatedProgression} from './character-progression-store.js';

const CHARACTER_UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const STARTING_LOCATIONS: Record<string, string> = {
  Millhand: 'Smithing workshop',
  Bellrunner: 'Dispatch House',
  Squatter: 'Hedge Shelter',
  Stitcher: 'Cinder Row Infirmary',
  Scrapper: 'Rust Yard',
  Inkbound: 'Civic Copying Office'
};
const columns = `id, name, sex, origin, str, dex, intel, res, max_health, current_health,
  coins, major_skill_bonuses, starter_item_requirements, starting_location, tutorial_stage, tutorial_status, avatar_id, created_at, welcome_seen_at`;

type CharacterRow = {
  id: string; name: string; sex: string; origin: string;
  str: number; dex: number; intel: number; res: number;
  max_health: number; current_health: number; coins: string | number;
  major_skill_bonuses: Record<string, number>;
  starter_item_requirements: {name: string; quantity: number}[];
  starting_location: string; tutorial_stage: number; tutorial_status: string; avatar_id: string|null; created_at: Date; welcome_seen_at:Date|null;
};

function serialize(row: CharacterRow, progression?: ProgressionView|null) {
  return {
    id: row.id, name: row.name, sex: row.sex, origin: row.origin, avatarId: row.avatar_id,
    attributes: {STR: row.str, DEX: row.dex, INT: row.intel, RES: row.res},
    health: {current: row.current_health, maximum: row.max_health},
    coins: Number(row.coins),
    majorSkillBonuses: row.major_skill_bonuses,
    ...(progression?{progression}:{}),
    starterItemRequirements: row.starter_item_requirements,
    startingLocation: row.starting_location,
    tutorial: {stage: row.tutorial_stage, status: row.tutorial_status},
    welcomeSeen:row.welcome_seen_at!==null,
    createdAt: row.created_at
  };
}

type SessionAccount={user:{id:string;emailVerified:boolean}}|null;
type SessionResolver=(headers:IncomingHttpHeaders)=>Promise<SessionAccount>;

/** An in-process test can supply an isolated database and verified identity
 * resolver. Production always uses Better Auth and its own PostgreSQL pool. */
export function registerCharacterRoutes(app:FastifyInstance,options:{
  pool?:pg.Pool;resolveSession?:SessionResolver;
}={}) {
  const pool=getGameplayPool(app,options.pool);
  const resolveSession=options.resolveSession??(async (headers:IncomingHttpHeaders)=>
    auth.api.getSession({headers:fromNodeHeaders(headers)}));

  app.get('/api/characters', async (request, reply) => {
    const session = await resolveSession(request.headers);
    if (!session?.user.emailVerified) return reply.code(401).send({error: 'unauthorized'});
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const state = await client.query('SELECT revision FROM player_character_account_state WHERE account_id=$1', [session.user.id]);
      const rows = await client.query(`SELECT ${columns} FROM player_characters WHERE account_id=$1 ORDER BY created_at, id`, [session.user.id]);
      const characters=[];
      for(const row of rows.rows as CharacterRow[])characters.push(serialize(row,await readProgression(client,row.id)));
      await client.query('COMMIT');
      return {
        revision: Number(state.rows[0]?.revision ?? 0),
        slots: {used: rows.rowCount ?? 0, limit: INITIAL_CHARACTER_SLOT_LIMIT},
        characters
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  app.get<{Params: {id: string}}>('/api/characters/:id', async (request, reply) => {
    const session = await resolveSession(request.headers);
    if (!session?.user.emailVerified) return reply.code(401).send({error: 'unauthorized'});
    if (!CHARACTER_UUID.test(request.params.id)) return reply.code(404).send({error: 'not_found'});
    reply.header('Cache-Control','no-store');
    const client=await pool.connect();
    let open=false;
    try{
      await client.query('BEGIN');open=true;
      const result=await client.query<CharacterRow>(`SELECT ${columns} FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE`,[request.params.id,session.user.id]);
      if(!result.rowCount)return reply.code(404).send({error:'not_found'});
      let row=result.rows[0];
      const status=row.tutorial_stage===8&&row.tutorial_status==='COMPLETED'&&await runtimeConditionActive(client,row.id)
        ?await activityStatus(client,row.id,await settleActivity(client,row.id)):undefined;
      if(status)row=(await client.query<CharacterRow>(`SELECT ${columns} FROM player_characters WHERE id=$1`,[row.id])).rows[0];
      const progression=await readProgression(client,row.id);
      await client.query('COMMIT');open=false;
      return {character:serialize(row,progression),...(status?{activityStatus:status}:{})};
    }catch(error){
      if(error instanceof CharacterConditionMissing||['42P01','42703'].includes((error as {code?:string})?.code??''))
        return reply.code(503).send({error:'condition_schema_missing',setup:'npm run condition:runtime-migrate'});
      throw error;
    }finally{
      try{if(open)await client.query('ROLLBACK');}finally{client.release();}
    }
  });

  /** Server-owned one-time acknowledgement. Never award progress on this
   * endpoint: Begin Your Story unlocks the already-approved Stage 1 UI only. */
  app.post<{Params:{id:string}}>('/api/characters/:id/welcome',async(request,reply)=>{
    const session=await resolveSession(request.headers);
    if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
    if(!CHARACTER_UUID.test(request.params.id))return reply.code(404).send({error:'not_found'});
    const origin=request.headers.origin;
    if(origin&&origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
      return reply.code(403).send({error:'invalid_origin'});
    if(!request.headers['content-type']?.toLowerCase().startsWith('application/json'))
      return reply.code(415).send({error:'json_required'});
    if(!request.body||typeof request.body!=='object'||Array.isArray(request.body)||
        Object.keys(request.body).length!==0)
      return reply.code(400).send({error:'invalid_body'});

    // Atomic and idempotent. Retried requests cannot create a second welcome
    // acknowledgement or change the character's tutorial/coins/rewards.
    const changed=await pool.query<{welcome_seen_at:Date}>(
      'UPDATE player_characters SET welcome_seen_at=COALESCE(welcome_seen_at,NOW()) WHERE id=$1 AND account_id=$2 RETURNING welcome_seen_at',
      [request.params.id,session.user.id]
    );
    if(!changed.rowCount)return reply.code(404).send({error:'not_found'});
    return {welcomeSeen:true};
  });

  // Developer-only explicit replay of the intro, never on a production host.
  const devHost=process.env.API_HOST??'127.0.0.1';
  if(process.env.NODE_ENV!=='production'&&
    (devHost==='127.0.0.1'||devHost==='localhost'||devHost==='::1')){
    app.post<{Params:{id:string}}>('/api/characters/:id/dev/reset-welcome',async(request,reply)=>{
      const session=await resolveSession(request.headers);
      if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
      if(!CHARACTER_UUID.test(request.params.id))return reply.code(404).send({error:'not_found'});
      const origin=request.headers.origin;
      if(origin&&origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
        return reply.code(403).send({error:'invalid_origin'});
      if(!request.headers['content-type']?.toLowerCase().startsWith('application/json'))
        return reply.code(415).send({error:'json_required'});
      if(!request.body||typeof request.body!=='object'||Array.isArray(request.body)||
          Object.keys(request.body).length!==0)
        return reply.code(400).send({error:'invalid_body'});
      const changed=await pool.query(
        'UPDATE player_characters SET welcome_seen_at=NULL WHERE id=$1 AND account_id=$2 RETURNING id',
        [request.params.id,session.user.id]
      );
      if(!changed.rowCount)return reply.code(404).send({error:'not_found'});
      return {welcomeSeen:false};
    });
  }

  app.post('/api/characters', async (request, reply) => {
    const session = await resolveSession(request.headers);
    if (!session?.user.emailVerified) return reply.code(401).send({error: 'unauthorized'});

    // Reject cross-origin browser writes; local Vite proxy shares AUTH_BASE_URL.
    const origin = request.headers.origin;
    if (origin && origin !== (process.env.AUTH_BASE_URL ?? 'http://127.0.0.1:5173')) {
      return reply.code(403).send({error: 'invalid_origin'});
    }
    if (!request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
      return reply.code(415).send({error: 'json_required'});
    }

    let cmd;
    try { cmd = parseCreateCharacterCommand(request.body); }
    catch (error) {
      return reply.code(400).send({error: error instanceof Error ? error.message : 'invalid_request'});
    }
    const hash = createHash('sha256').update(JSON.stringify({
      name: cmd.name, nameKey: cmd.nameKey, origin: cmd.origin,
      sex: cmd.sex, avatarId: cmd.avatarId, expectedRevision: cmd.expectedRevision
    })).digest('hex');
    const client = await pool.connect();
    let committed = false;
    try {
      await client.query('BEGIN');
      // Every create for the same account locks one parent row. Two-tab create
      // races cannot both pass slot capacity or account-revision checks.
      await client.query('INSERT INTO player_character_account_state(account_id) VALUES ($1) ON CONFLICT DO NOTHING', [session.user.id]);
      const state = await client.query('SELECT revision FROM player_character_account_state WHERE account_id=$1 FOR UPDATE', [session.user.id]);
      const receipt = await client.query('SELECT request_hash, result FROM player_character_create_receipts WHERE account_id=$1 AND request_id=$2', [session.user.id, cmd.requestId]);
      if (receipt.rowCount) {
        await client.query('COMMIT');
        committed = true;
        if (receipt.rows[0].request_hash !== hash) return reply.code(409).send({error: 'idempotency_key_reuse'});
        return receipt.rows[0].result;
      }
      const revision = Number(state.rows[0].revision);
      if (cmd.expectedRevision !== revision) {
        await client.query('ROLLBACK');
        return reply.code(409).send({error: 'stale_revision', currentRevision: revision});
      }
      const count = await client.query('SELECT COUNT(*)::int AS total FROM player_characters WHERE account_id=$1', [session.user.id]);
      if (count.rows[0].total >= INITIAL_CHARACTER_SLOT_LIMIT) {
        await client.query('ROLLBACK');
        return reply.code(409).send({error: 'slots_full'});
      }

      const definition = ORIGIN_CATALOGUE.find(x => x.origin === cmd.origin);
      if (!definition) throw new Error('canonical_origin_missing');
      const bonuses = {[definition.majorSkill]: APPROVED_STARTING_FACTS.originMajorSkillBonusLevels};
      const requirements = APPROVED_STARTING_FACTS.starterItemDisplayNames.map(name => ({name, quantity: 1}));
      const id = randomUUID();
      const inserted = await client.query(
        `INSERT INTO player_characters
        (id, account_id, name, name_key, sex, origin, str, dex, intel, res, max_health, current_health, coins,
         major_skill_bonuses, starter_item_requirements, starting_location, tutorial_stage, tutorial_status, avatar_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13::jsonb,$14::jsonb,$15,1,'NOT_STARTED',$16)
         RETURNING ${columns}`,
        [
          id, session.user.id, cmd.name, cmd.nameKey, cmd.sex, cmd.origin,
          APPROVED_STARTING_FACTS.attributes.STR, APPROVED_STARTING_FACTS.attributes.DEX,
          APPROVED_STARTING_FACTS.attributes.INT, APPROVED_STARTING_FACTS.attributes.RES,
          APPROVED_STARTING_FACTS.maximumHealth, APPROVED_STARTING_FACTS.startingCoins,
          JSON.stringify(bonuses), JSON.stringify(requirements), STARTING_LOCATIONS[cmd.origin], cmd.avatarId
        ]
      );
      const progression=await initializeCreatedProgression(client,id,cmd.origin,bonuses);
      const response = {revision: revision + 1, character: serialize(inserted.rows[0] as CharacterRow,progression)};
      await client.query('INSERT INTO player_character_create_receipts(account_id, request_id, request_hash, character_id, result) VALUES ($1,$2,$3,$4,$5::jsonb)',
        [session.user.id, cmd.requestId, hash, id, JSON.stringify(response)]);
      await client.query('UPDATE player_character_account_state SET revision=revision+1 WHERE account_id=$1', [session.user.id]);
      await client.query('COMMIT');
      committed = true;
      return reply.code(201).send(response);
    } catch (error) {
      if (!committed) {
        try { await client.query('ROLLBACK'); } catch { /* preserving original error */ }
      }
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        return reply.code(409).send({error: 'name_taken'});
      }
      throw error;
    } finally {
      client.release();
    }
  }); 
  // Every destructive action is account-owned and serialized against the same
  // account roster revision as creation. No foreign key cascade is assumed.
  app.delete<{Params:{id:string}}>('/api/characters/:id',async(request,reply)=>{
    const session=await resolveSession(request.headers);
    if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
    if(!CHARACTER_UUID.test(request.params.id))return reply.code(404).send({error:'not_found'});
    const origin=request.headers.origin;
    if(origin && origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
      return reply.code(403).send({error:'invalid_origin'});
    if(!request.headers['content-type']?.toLowerCase().startsWith('application/json'))
      return reply.code(415).send({error:'json_required'});
    const body=request.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||
       Object.keys(body).sort().join(',')!=='confirmedName,expectedRevision')
      return reply.code(400).send({error:'invalid_body'});
    const {confirmedName,expectedRevision}=body as {confirmedName:unknown;expectedRevision:unknown};
    if(typeof confirmedName!=='string'||!Number.isSafeInteger(expectedRevision)||(expectedRevision as number)<0)
      return reply.code(400).send({error:'invalid_body'});
    const client=await pool.connect();let open=false;
    try{
      await client.query('BEGIN');open=true;
      await client.query('INSERT INTO player_character_account_state(account_id) VALUES ($1) ON CONFLICT DO NOTHING',[session.user.id]);
      const state=await client.query<{revision:string}>('SELECT revision FROM player_character_account_state WHERE account_id=$1 FOR UPDATE',[session.user.id]);
      const character=await client.query<{name:string}>('SELECT name FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[request.params.id,session.user.id]);
      if(!character.rowCount){await client.query('ROLLBACK');open=false;return reply.code(404).send({error:'not_found'});}
      if(Number(state.rows[0].revision)!==expectedRevision){
        await client.query('ROLLBACK');open=false;
        return reply.code(409).send({error:'stale_revision',currentRevision:Number(state.rows[0].revision)});
      }
      if(character.rows[0].name!==confirmedName){
        await client.query('ROLLBACK');open=false;return reply.code(400).send({error:'confirmation_mismatch'});
      }
      // Discover all character-owned records through their actual foreign keys,
      // not a stale hand-maintained list of origin-specific tables. PostgreSQL
      // quotes the identifiers; the user-supplied ID stays a bound parameter.
      // Reject unknown FK layouts instead of leaving orphan records behind.
      const dependents=await client.query<{table_name:string;column_name:string;relation:string}>(
        `SELECT format('%I.%I',ns.nspname,cls.relname) AS table_name,
                att.attname AS column_name,cls.relname AS relation
         FROM pg_constraint fk
         JOIN pg_class cls ON cls.oid=fk.conrelid
         JOIN pg_namespace ns ON ns.oid=cls.relnamespace
         LEFT JOIN pg_attribute att ON att.attrelid=cls.oid AND
               array_length(fk.conkey,1)=1 AND att.attnum=fk.conkey[1]
         WHERE fk.contype='f' AND fk.confrelid='player_characters'::regclass
           AND ns.nspname=current_schema()
         ORDER BY cls.relname`
      );
      for(const row of dependents.rows){
        if(row.column_name!=='character_id'||!row.relation.startsWith('player_character_'))
          throw Error('unsupported_character_dependent_table');
        await client.query('DELETE FROM '+row.table_name+' WHERE character_id=$1',[request.params.id]);
      }
      const removed=await client.query('DELETE FROM player_characters WHERE id=$1 AND account_id=$2',[request.params.id,session.user.id]);
      if(removed.rowCount!==1)throw Error('character_delete_race');
      await client.query('UPDATE player_character_account_state SET revision=revision+1 WHERE account_id=$1',[session.user.id]);
      await client.query('COMMIT');open=false;
      return {deleted:true,revision:Number(state.rows[0].revision)+1};
    }catch(err){
      if(open){try{await client.query('ROLLBACK');}catch{}}
      if((err as {code?:string})?.code==='23503')return reply.code(409).send({error:'character_in_use'});
      throw err;
    }finally{client.release();}
  });

  app.patch<{Params:{id:string}}>('/api/characters/:id/avatar',async(request,reply)=>{
    const session=await resolveSession(request.headers);
    if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
    if(!CHARACTER_UUID.test(request.params.id))return reply.code(404).send({error:'not_found'});
    const origin=request.headers.origin;
    if(origin && origin!==(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173'))
      return reply.code(403).send({error:'invalid_origin'});
    if(!request.headers['content-type']?.toLowerCase().startsWith('application/json'))
      return reply.code(415).send({error:'json_required'});
    const body=request.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).join(',')!=='avatarId')
      return reply.code(400).send({error:'invalid_body'});
    const avatarId=(body as {avatarId:unknown}).avatarId;
    const character=await pool.query<{sex:string}>('SELECT sex FROM player_characters WHERE id=$1 AND account_id=$2',[request.params.id,session.user.id]);
    if(!character.rowCount)return reply.code(404).send({error:'not_found'});
    if(typeof avatarId!=='string'||!new RegExp('^'+character.rows[0].sex.toLowerCase()+'-0[1-8]$').test(avatarId))
      return reply.code(400).send({error:'invalid_avatar'});
    await pool.query('UPDATE player_characters SET avatar_id=$3 WHERE id=$1 AND account_id=$2',[request.params.id,session.user.id,avatarId]);
    return {avatarId};
  });

}
