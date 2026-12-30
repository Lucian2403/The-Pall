import type pg from 'pg';
import {readCharacterCondition} from './character-condition-store.js';
import {readWounds} from './character-health.js';
import {activityRunning,nextHealthTickMs} from '@the-pall/game-core';
import type {NotificationInbox,ActivitySnapshot,ActivityStatusSnapshot,HealthSample,WoundSample} from '@the-pall/game-core';

type Notice = {id:string;kind:string;title:string;message:string;workplace?:string};
type Row = {event_id:string;kind:string;title:string;message:string;created_at:Date;read_at:Date|null;resolved_at:string|null;employment_workplace:string|null};

/** Call inside the transaction which commits the underlying game event. */
export async function addNotification(db:pg.PoolClient,id:string,notice:Notice,now:Date){
  // Older non-employment schemas need no workplace column.
  const extra=notice.workplace?',employment_workplace':'';
  const value=notice.workplace?',$7':'';
  await db.query(`INSERT INTO player_character_notifications(character_id,event_id,kind,title,message,created_at${extra})
    VALUES($1,$2,$3,$4,$5,$6${value}) ON CONFLICT(character_id,event_id) DO NOTHING`,
    [id,notice.id,notice.kind,notice.title,notice.message,now,...(notice.workplace?[notice.workplace]:[])]);
}

export async function notificationInbox(db:pg.PoolClient,id:string):Promise<NotificationInbox|null>{
  const exists=await db.query("SELECT to_regclass('player_character_notifications') AS name");
  if(!exists.rows[0]?.name)return null;
  const rows=await db.query<Row>(`SELECT event_id,kind,title,message,created_at,read_at,to_jsonb(n)->>'resolved_at' AS resolved_at,to_jsonb(n)->>'employment_workplace' AS employment_workplace
    FROM player_character_notifications n WHERE character_id=$1 ORDER BY created_at DESC,event_id LIMIT 50`,[id]);
  const count=await db.query<{unread:string}>('SELECT COUNT(*) AS unread FROM player_character_notifications WHERE character_id=$1 AND read_at IS NULL',[id]);
  return {items:rows.rows.map(r=>({id:r.event_id,kind:r.kind,title:r.title,message:r.message,
    createdAt:r.created_at.toISOString(),readAt:r.read_at?.toISOString()??null,
    ...(r.kind.startsWith('employment.')?{href:'/characters/'+encodeURIComponent(id)+'/overview?view='+encodeURIComponent(r.employment_workplace??'depot')}:{}),
    ...(r.kind==='employment.incident'?{resolvedAt:r.resolved_at?new Date(r.resolved_at).toISOString():null}:{})})),unread:Number(count.rows[0].unread)};
}
export async function readNotifications(db:pg.PoolClient,id:string){
  await db.query('UPDATE player_character_notifications SET read_at=NOW() WHERE character_id=$1 AND read_at IS NULL',[id]);
  return notificationInbox(db,id);
}

/** Saved Health plus the next Home Rest regeneration instant, so clients refresh through the shared status channel.
 * Pass the wounds when the caller has already read them in this transaction. */
export async function healthSample(db:pg.PoolClient,id:string,snapshot:ActivitySnapshot,wounds?:WoundSample):Promise<HealthSample|undefined>{
  const row=(await db.query<{current_health:number;max_health:number}>('SELECT current_health,max_health FROM player_characters WHERE id=$1',[id])).rows[0];
  if(!row)return undefined;
  const run=snapshot.activity;
  let nextAt:string|null=null;
  if(run&&run.accountingPolicy!=='productive_work'&&run.accountingPolicy!=='legacy'&&run.key==='home.rest'&&activityRunning(run)&&
    row.current_health<row.max_health&&(wounds??await readWounds(db,id)).bleeds.length===0){
    const tick=nextHealthTickMs(Date.parse(run.startedAt),Date.parse(snapshot.serverNow));
    if(tick<=Date.parse(run.endsAt))nextAt=new Date(tick).toISOString();
  }
  return {current:row.current_health,maximum:row.max_health,nextAt};
}

/** All adapters use the same snapshot shape; no second timer or notification poll. */
export async function activityStatus(db:pg.PoolClient,id:string,snapshot:ActivitySnapshot):Promise<ActivityStatusSnapshot>{
  const notifications=await notificationInbox(db,id);
  const wounds=await readWounds(db,id);
  const health=await healthSample(db,id,snapshot,wounds);
  const {stamina}=snapshot.conditionSample?.values??await readCharacterCondition(db,id);
  let employmentTask:ActivityStatusSnapshot['employmentTask'];
  if((await db.query("SELECT to_regclass('player_character_employment') AS name")).rows[0]?.name){
    const a=(await db.query<{phase:string|null;name:string|null;workplace:string|null}>(`SELECT state->'offers'->'accepted'->>'phase' AS phase,
      state->'offers'->'accepted'->'contract'->>'name' AS name,
      state->'offers'->'accepted'->'contract'->>'workplaceName' AS workplace
      FROM player_character_employment WHERE character_id=$1`,[id])).rows[0];
    employmentTask=a?.phase&&a.name?{title:a.name,entries:[a.phase==='accepted'?'I need to go to '+a.workplace+'.':a.phase==='started'?
      (snapshot.activity?.accountingPolicy==='productive_work'&&snapshot.activity.work.state.phase==='break'?'I am taking a break.':
       snapshot.activity?.accountingPolicy==='productive_work'&&snapshot.activity.work.state.phase==='awaiting_decision'?'I need to decide how to handle the incident.':
       snapshot.activity?.accountingPolicy==='productive_work'&&snapshot.activity.work.state.phase==='resolving_incident'?'I am dealing with the incident.':'I am working.'):
      a.phase==='reported'?'I need to inspect the task.':a.phase==='prepared'?'I have reviewed the work. I need to start.':'I need to prepare before I start work.']}:null;
  }
  return {...snapshot,notifications,stamina,wounds,...(health?{health}:{}),...(employmentTask!==undefined?{employmentTask}:{})};
}
