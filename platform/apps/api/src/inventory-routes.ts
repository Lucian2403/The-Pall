/** Server-owned inventory and rented-room chest.
 * Currency is NOT an item; equipment slots, modifiers, trading and loot follow.
 */
import type {FastifyInstance} from 'fastify';
import type {IncomingHttpHeaders} from 'node:http';
import {fromNodeHeaders} from 'better-auth/node';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {getGameplayPool} from './database-pool.js';
import {auth} from './auth.js';
import {activityBlocks} from '@the-pall/game-core';
import {settleActivity} from './activity-engine.js';
import {CharacterConditionMissing} from './character-condition-store.js';
import {physicallyAtHome} from './character-location.js';
import {inventoryView,planTransfer,planEquip,InventoryInvalidAction,EQUIPMENT_SLOTS} from './inventory-model.js';
import type {InventoryRow,StorageLocation,EquipmentSlot} from './inventory-model.js';
import {FoundationCombatError} from '@the-pall/game-core/combat-foundation';
import {hasActiveCombat,loadRecord,submitAction} from './universal-combat-store.js';

type Session={user:{id:string;emailVerified:boolean}}|null;
type ResolveSession=(headers:IncomingHttpHeaders)=>Promise<Session>;
type Character={id:string;origin:string;tutorial_stage:number;tutorial_status:string};
type InventoryState={revision:string|number};
type Command=
 |{kind:'transfer';requestId:string;expectedRevision:number;
   itemInstanceId:string;quantity:number;to:StorageLocation}
 |{kind:'equip';requestId:string;expectedRevision:number;
   itemInstanceId:string;slot:EquipmentSlot};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const base='/api/characters/:id/inventory';
const TOKEN=/^[a-f0-9]{64}$/;
const tokenHash=(value:string)=>createHash('sha256').update(value).digest('hex');
const chestContextSQL=`SELECT 1 FROM player_character_storage_context
 WHERE character_id=$1 AND token_hash=$2 AND expires_at>NOW() LIMIT 1`;
const keepPrivate=(rows:InventoryRow[],allowed:boolean)=>allowed
 ?rows:rows.filter(item=>item.location!=='home_chest');
const validHome=(character:Character)=>character.tutorial_stage===8&&
 ['IN_PROGRESS','COMPLETED'].includes(character.tutorial_status);
async function homeAvailable(db:pg.PoolClient,character:Character):Promise<boolean>{
 return validHome(character)&&
   (await db.query(verifiedHome,[character.id])).rowCount===1&&
   await physicallyAtHome(db,character.id);
}
async function chestAccess(db:pg.PoolClient,character:Character,
 token:unknown):Promise<boolean>{
 if(typeof token!=='string'||!TOKEN.test(token))return false;
 if(!await homeAvailable(db,character))return false;
 return (await db.query(chestContextSQL,[character.id,tokenHash(token)])).rowCount===1;
}
const selectRows=String.raw`SELECT i.id,i.item_code,i.location,i.equipment_slot,i.quantity,
 i.quality_tier,i.current_durability,i.max_durability,i.grant_key,
 d.name,d.category,d.description,d.stackable,d.max_stack,d.weight_kg,
 d.volume_l,d.carry_volume_bonus_l,d.carry_slots_bonus,d.equip_slot,
 d.rarity_label,d.armour_rating,d.design_status,
 d.damage_rating,d.pall_protection,d.ash_protection,d.carry_weight_bonus_kg,
 d.combat_profile,i.loaded_ammo,i.loaded_ammo_type,i.malfunction
 FROM player_character_item_instances i
 JOIN pall_item_definitions d ON d.code=i.item_code
 WHERE i.character_id=$1 ORDER BY i.created_at,i.id`;
const verifiedHome=String.raw`SELECT 1 FROM player_character_tutorial_home
 WHERE character_id=$1 LIMIT 1`;
function parseCommand(body:unknown):Command{
 if(!body||typeof body!=='object'||Array.isArray(body))throw Error('invalid_body');
 const v=body as Record<string,unknown>;
 if(v.kind!=='transfer'&&v.kind!=='equip')throw Error('invalid_command');
 const expected=v.kind==='transfer'
   ?'expectedRevision,itemInstanceId,kind,quantity,requestId,to'
   :'expectedRevision,itemInstanceId,kind,requestId,slot';
 if(Object.keys(v).sort().join(',')!==expected)throw Error('invalid_fields');
 if(typeof v.requestId!=='string'||!UUID.test(v.requestId))throw Error('invalid_command');
 if(typeof v.itemInstanceId!=='string'||!UUID.test(v.itemInstanceId))
   throw Error('invalid_item_id');
 if(!Number.isSafeInteger(v.expectedRevision)||(v.expectedRevision as number)<0)
   throw Error('invalid_revision');
 const common={requestId:v.requestId as string,
   expectedRevision:v.expectedRevision as number,itemInstanceId:v.itemInstanceId as string};
 if(v.kind==='equip'){
   if(typeof v.slot!=='string'||!EQUIPMENT_SLOTS.some(s=>s===v.slot))
     throw Error('invalid_equipment_slot');
   return {kind:'equip',...common,slot:v.slot as EquipmentSlot};
 }
 if(!Number.isSafeInteger(v.quantity)||(v.quantity as number)<=0)
   throw Error('invalid_quantity');
 if(v.to!=='pack'&&v.to!=='home_chest')throw Error('invalid_location');
 return {kind:'transfer',...common,quantity:v.quantity as number,
   to:v.to as StorageLocation};
}
function schemaMissing(error:unknown){return ['42P01','42703'].includes((error as {code?:string})?.code??'');}
const allowedOrigin=(h:IncomingHttpHeaders)=>!h.origin||
 h.origin===(process.env.AUTH_BASE_URL??'http://127.0.0.1:5173');
export function registerInventoryRoutes(app:FastifyInstance,options:{
 pool?:pg.Pool;resolveSession?:ResolveSession
}={}){
 const pool=getGameplayPool(app,options.pool);
 const resolveSession=options.resolveSession??(async(headers:IncomingHttpHeaders)=>
  auth.api.getSession({headers:fromNodeHeaders(headers)}));

 // The home page opens this short-lived room context through an authenticated
 // request. Navigation/closing explicitly revokes it; TTL covers lost tabs.
 // No remote chest command is authorized by a client window flag alone.
 app.post<{Params:{id:string}}>(base+'/storage-context',async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const session=await resolveSession(req.headers);
  if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  if(!allowedOrigin(req.headers))return reply.code(403).send({error:'invalid_origin'});
  if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
   return reply.code(415).send({error:'json_required'});
  const body=req.body;
  if(!body||typeof body!=='object'||Array.isArray(body))
   return reply.code(400).send({error:'invalid_body'});
  const data=body as Record<string,unknown>;
  if(data.action!=='open'&&data.action!=='close')
   return reply.code(400).send({error:'invalid_action'});
  if(data.action==='open'&&Object.keys(data).join(',')!=='action'||
     data.action==='close'&&(Object.keys(data).sort().join(',')!=='action,token'||
       typeof data.token!=='string'||!TOKEN.test(data.token)))
   return reply.code(400).send({error:'invalid_fields'});
  const db=await pool.connect();
  try{
   const ch=await db.query<Character>(
    'SELECT id,origin,tutorial_stage,tutorial_status FROM player_characters WHERE id=$1 AND account_id=$2',
    [req.params.id,session.user.id]);
   if(!ch.rowCount)return reply.code(404).send({error:'not_found'});
   if(data.action==='close'){
    await db.query('DELETE FROM player_character_storage_context WHERE character_id=$1 AND token_hash=$2',
      [req.params.id,tokenHash(data.token as string)]);
    return {closed:true};
   }
   if(!await homeAvailable(db,ch.rows[0]))
    return reply.code(409).send({error:'storage_not_unlocked'});
   const token=randomBytes(32).toString('hex');
   await db.query('DELETE FROM player_character_storage_context WHERE character_id=$1 AND expires_at<=NOW()',
     [req.params.id]);
   await db.query(`INSERT INTO player_character_storage_context(character_id,token_hash,expires_at)
     VALUES($1,$2,NOW()+interval '10 minutes')`,[req.params.id,tokenHash(token)]);
   return {token,expiresInSeconds:600};
  }catch(error){
   if(schemaMissing(error))return reply.code(503).send({error:'inventory_schema_missing',setup:'npm run inventory:migrate'});
   throw error;
  }finally{db.release();}
 });
 app.get<{Params:{id:string}}>(base,async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const session=await resolveSession(req.headers);
  if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');open=true;
   const char=await db.query<Character>(
    'SELECT id,origin,tutorial_stage,tutorial_status FROM player_characters WHERE id=$1 AND account_id=$2',
    [req.params.id,session.user.id]
   );
   if(!char.rowCount){await db.query('ROLLBACK');open=false;return reply.code(404).send({error:'not_found'});}
   const state=await db.query<InventoryState>(
    'SELECT revision FROM player_character_inventory_state WHERE character_id=$1',
    [req.params.id]
   );
   if(!state.rowCount){await db.query('ROLLBACK');open=false;
    return reply.code(503).send({error:'inventory_not_initialized',setup:'npm run inventory:migrate'});}
   const rows=await db.query<InventoryRow>(selectRows,[req.params.id]);
   const storageEnabled=await chestAccess(db,char.rows[0],req.headers['x-pall-storage-context']);
   await db.query('COMMIT');open=false;
   return {...inventoryView(keepPrivate(rows.rows,storageEnabled),
     Number(state.rows[0].revision),storageEnabled),combatActive:await hasActiveCombat(db,req.params.id)};
  }catch(error){
   if(open){try{await db.query('ROLLBACK');}catch{/* preserve original */}}
   if(schemaMissing(error))return reply.code(503).send({
    error:'inventory_schema_missing',setup:'npm run inventory:migrate'
   });
   throw error;
  }finally{db.release();}
 });

 app.post<{Params:{id:string}}>(base,async(req,reply)=>{
  reply.header('Cache-Control','no-store');
  const session=await resolveSession(req.headers);
  if(!session?.user.emailVerified)return reply.code(401).send({error:'unauthorized'});
  if(!UUID.test(req.params.id))return reply.code(404).send({error:'not_found'});
  if(!allowedOrigin(req.headers))return reply.code(403).send({error:'invalid_origin'});
  if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
   return reply.code(415).send({error:'json_required'});
  let cmd:Command;
  try{cmd=parseCommand(req.body);}
  catch(error){return reply.code(400).send({error:error instanceof Error?error.message:'invalid_body'});}
  const hash=createHash('sha256').update(JSON.stringify(cmd)).digest('hex');
  const db=await pool.connect();let open=false;
  try{
   await db.query('BEGIN');open=true;
   // Same character-first lock hierarchy as stage/character deletion.
   const chars=await db.query<Character>(
    'SELECT id,origin,tutorial_stage,tutorial_status FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE',
    [req.params.id,session.user.id]);
   if(!chars.rowCount){await db.query('ROLLBACK');open=false;return reply.code(404).send({error:'not_found'});}
   const storageEnabled=await chestAccess(db,chars.rows[0],req.headers['x-pall-storage-context']);
   const oldReceipt=await db.query<{request_hash:string;response:unknown}>(
    'SELECT request_hash,response FROM player_character_inventory_receipts WHERE character_id=$1 AND request_id=$2',
    [req.params.id,cmd.requestId]);
   if(oldReceipt.rowCount){
    await db.query('COMMIT');open=false;
    if(oldReceipt.rows[0].request_hash!==hash)
     return reply.code(409).send({error:'idempotency_key_reuse'});
    const saved=oldReceipt.rows[0].response as ReturnType<typeof inventoryView>;
    return {...saved,storageEnabled,
      chest:storageEnabled?saved.chest:{...saved.chest,items:[]}};
   }
   const activity=await settleActivity(db,req.params.id);
   if(activityBlocks(activity.activity,cmd.kind==='equip'?'inventory.equip':'inventory.transfer')){
    await db.query('COMMIT');open=false;return reply.code(409).send({error:'activity_in_progress'});
   }
   const state=await db.query<InventoryState>(
    'SELECT revision FROM player_character_inventory_state WHERE character_id=$1 FOR UPDATE',
    [req.params.id]);
   if(!state.rowCount){await db.query('ROLLBACK');open=false;
    return reply.code(503).send({error:'inventory_not_initialized',setup:'npm run inventory:migrate'});}
   const revision=Number(state.rows[0].revision);
   if(revision!==cmd.expectedRevision){
    await db.query('ROLLBACK');open=false;
    return reply.code(409).send({error:'stale_revision',currentRevision:revision});
   }
   // Personal gear is independent of Stage VIII. Chest access alone requires
   // a verified, unexpired server-side room context.
   const before=await db.query<InventoryRow>(selectRows+' FOR UPDATE OF i',[req.params.id]);
   const source=before.rows.find(item=>item.id===cmd.itemInstanceId);
   const usesChest=(cmd.kind==='transfer'&&cmd.to==='home_chest')||
     source?.location==='home_chest';
   if(usesChest&&!storageEnabled){
    await db.query('ROLLBACK');open=false;
    return reply.code(409).send({error:'storage_context_required'});
   }
   // An active universal combat owns equipment: inventory cannot bypass turns. Equipping
   // a weapon submits the same authoritative Switch action as the combat Use menu; clothing,
   // armour, accessories, transfers and repairs are unavailable until the fight settles.
   if(await hasActiveCombat(db,req.params.id)){
    const kind=(await db.query<{kind:string|null}>(
     `SELECT d.combat_profile->>'kind' AS kind FROM player_character_item_instances i
      JOIN pall_item_definitions d ON d.code=i.item_code WHERE i.character_id=$1 AND i.id=$2`,
     [req.params.id,cmd.itemInstanceId])).rows[0]?.kind;
    if(!(cmd.kind==='equip'&&cmd.slot==='primary_weapon'&&kind==='weapon')){
     await db.query('ROLLBACK');open=false;
     return reply.code(409).send({error:'combat_action_required'});
    }
    try{
     const record=await loadRecord(db,req.params.id,true);
     await submitAction(db,req.params.id,{type:'switch',weapon:cmd.itemInstanceId},
      {requestId:cmd.requestId,expectedRevision:record!.state.revision});
    }catch(error){
     if(!(error instanceof FoundationCombatError))throw error;
     await db.query('ROLLBACK');open=false;
     return reply.code(409).send({error:'combat_'+error.code,message:error.message});
    }
    const after=await db.query<InventoryRow>(selectRows,[req.params.id]);
    const switched={...inventoryView(keepPrivate(after.rows,storageEnabled),revision+1,storageEnabled),
     combatActive:await hasActiveCombat(db,req.params.id)};
    await db.query(
     'INSERT INTO player_character_inventory_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
     [req.params.id,cmd.requestId,hash,JSON.stringify(switched)]);
    await db.query('COMMIT');open=false;
    return switched;
   }
   let planned:ReturnType<typeof planTransfer>;
   try{planned=cmd.kind==='equip'
     ?planEquip(before.rows,cmd.itemInstanceId,cmd.slot)
     :planTransfer(before.rows,cmd.itemInstanceId,cmd.quantity,cmd.to,randomUUID());}
   catch(error){
    if(!(error instanceof InventoryInvalidAction))throw error;
    await db.query('ROLLBACK');open=false;
    return reply.code(409).send({error:error.message});
   }
   for(const edit of planned.edits){
    if(edit.kind==='update'){
     await db.query(
      'UPDATE player_character_item_instances SET quantity=$3,location=$4,equipment_slot=$5 WHERE character_id=$1 AND id=$2',
      [req.params.id,edit.id,edit.quantity,edit.location,edit.equipmentSlot]);
    }else if(edit.kind==='remove'){
     await db.query('DELETE FROM player_character_item_instances WHERE character_id=$1 AND id=$2',
      [req.params.id,edit.id]);
    }else{
     await db.query(
      `INSERT INTO player_character_item_instances
        (id,character_id,item_code,location,quantity,quality_tier,
          current_durability,max_durability)
       SELECT $3,character_id,item_code,$4,$5,quality_tier,
          current_durability,max_durability
       FROM player_character_item_instances WHERE character_id=$1 AND id=$2`,
      [req.params.id,edit.sourceId,edit.id,edit.location,edit.quantity]);
    }
   }
   await db.query(
    'UPDATE player_character_inventory_state SET revision=revision+1,updated_at=NOW() WHERE character_id=$1',
    [req.params.id]);
   const result=inventoryView(keepPrivate(planned.after,storageEnabled),
     revision+1,storageEnabled);
   await db.query(
    'INSERT INTO player_character_inventory_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
    [req.params.id,cmd.requestId,hash,JSON.stringify(result)]);
   await db.query('COMMIT');open=false;
   return result;
  }catch(error){
   if(open){try{await db.query('ROLLBACK');}catch{/* original error */}}
   if(error instanceof CharacterConditionMissing)return reply.code(503).send({error:error.message,setup:'npm run condition:migrate'});
   if(schemaMissing(error))return reply.code(503).send({
    error:'inventory_schema_missing',setup:'npm run inventory:migrate && npm run condition:migrate'
   });
   throw error;
  }finally{db.release();}
 });
}
