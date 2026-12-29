import {nextWorkBoundary,type ProductiveWorkPhase,type WorkState} from './character/work-timeline.js';
import type {WorkPlan,WorkContext} from './character/productive-work.js';

/** Shared timing contract. A browser clock displays progress; it never commits results. */
type ActivityCommon = Readonly<{
  id: string;
  key: string;
  label: string;
  location?: string;
  blockedActions?: readonly ActivityAction[];
  startedAt: string;
  completedAt: string | null;
  stoppedAt?: string | null;
}>;
export type RestActivityRun=ActivityCommon&Readonly<{endsAt:string;accountingPolicy?:'legacy'|'gradual_rest'}>;
export type WorkActivityRun=ActivityCommon&Readonly<{
  accountingPolicy:'productive_work';endsAt:string|null;abandonedAt:string|null;
  work:Readonly<{plan:WorkPlan;state:WorkState;revision:string;checkpointId:string|null;
    nextBoundaryAt:string|null;permittedActions:readonly WorkControl[]}>;
}>;
export type ActivityRun=RestActivityRun|WorkActivityRun;
export type WorkControl='break'|'resume'|'resolve'|'abandon';
export function permittedWorkActions(phase:ProductiveWorkPhase):readonly WorkControl[]{
  switch(phase){
    case 'working':return ['break','abandon'];
    case 'break':return ['resume','abandon'];
    case 'awaiting_decision':return ['resolve','abandon'];
    case 'resolving_incident':return ['abandon'];
    default:return [];
  }
}

export type ActivitySnapshot = Readonly<{
  activity: ActivityRun | null;
  serverNow: string;
  activityRevision?: number;
  restOffer?: ActivityOffer|null;
  conditionSample?: Readonly<{
    values: Readonly<{stamina:number;composure:number;fatigue:number;stress:number}>;
    revision: string; reconciledAt: string; sampledAt: string;
    context: 'passive'|'bedRest'|'legacyRest'|'productiveWork'|WorkContext; deadline: string|null;
  }>;
}>;

export function activityRunning(run: ActivityRun | null | undefined): boolean {
  if(!run)return false;
  if(run.accountingPolicy==='productive_work')return run.work.state.phase!=='completed'&&run.work.state.phase!=='abandoned';
  return run.completedAt === null && !run.stoppedAt;
}

/** The clock continues during interaction. A mandatory unresolved interaction
 * can delay completion beyond the nominal end; it never pauses elapsed time. */
export function activityCanFinish(run: ActivityRun, now: Date, interactionPending = false): boolean {
  return run.accountingPolicy!=='productive_work' && activityRunning(run) && !interactionPending && now.getTime() >= Date.parse(run.endsAt);
}

/** Shared scheduler target: mandatory checkpoint/resolution boundary, not the
 * uninterrupted completion forecast. No deadline while indefinitely paused. */
export function activityDeadline(run:ActivityRun|null|undefined):string|null{
  if(!run||!activityRunning(run))return null;
  return run.accountingPolicy==='productive_work'?run.work.nextBoundaryAt:run.endsAt;
}
function productiveProgress(run:WorkActivityRun,now:number){
  const {plan,state}=run.work;
  if(state.phase!=='working')return state.progressMs;
  const boundary=run.work.nextBoundaryAt===null?nextWorkBoundary(plan,state)!:Date.parse(run.work.nextBoundaryAt);
  return Math.min(plan.durationMs,state.progressMs+Math.max(0,Math.floor(Math.min(now,boundary)-state.cursorMs)));
}
export function activityRemainingSeconds(run: ActivityRun, now: number): number {
  if(run.accountingPolicy==='productive_work')return activityRunning(run)?Math.ceil((run.work.plan.durationMs-productiveProgress(run,now))/1000):0;
  return activityRunning(run) ? Math.max(0, Math.ceil((Date.parse(run.endsAt) - now) / 1000)) : 0;
}

export function activityProgress(run: ActivityRun, now: number): number {
  if(run.accountingPolicy==='productive_work')return 100*productiveProgress(run,now)/run.work.plan.durationMs;
  if (run.stoppedAt) now=Date.parse(run.stoppedAt);
  else if (!activityRunning(run)) return 100;
  const start = Date.parse(run.startedAt);
  const duration = Date.parse(run.endsAt) - start;
  return Math.max(0, Math.min(100, 100 * (now - start) / duration));
}

/** Server-owned preview of an available activity, not permission to start it. */
export type ActivityOffer = Readonly<{key:string;label:string;durationSeconds:number;durationMs?:number;confirmationRequired?:boolean;
  /** Rest also restores Health (1 per minute) unless a wound bleeds. */
  health?:Readonly<{current:number;maximum:number;bleeding:boolean}>}>;
export const ACTIVITY_CONFIRMATION_SECONDS = 15;
export function requiresActivityConfirmation(seconds:number):boolean {
  return seconds >= ACTIVITY_CONFIRMATION_SECONDS;
}

/** Browsing is not an action. Only mutations pass through this policy. */
export type ActivityAction = 'travel' | 'inventory.transfer' | 'inventory.equip' | 'rent.pay' | 'activity.start';
export const PHYSICAL_ACTIONS: readonly ActivityAction[] = ['travel','inventory.transfer','inventory.equip','rent.pay','activity.start'];
export function activityBlocks(run:ActivityRun|null|undefined, action:ActivityAction):boolean {
  return activityRunning(run) && (run!.blockedActions ?? PHYSICAL_ACTIONS).includes(action);
}
export const ACTIVITY_NOTIFICATION_SECONDS = 10;
export function requiresActivityNotification(seconds:number):boolean {
  return seconds > ACTIVITY_NOTIFICATION_SECONDS;
}
export type GameNotification = Readonly<{
  id:string; kind:string; title:string; message:string; createdAt:string; readAt:string|null; href?:string; resolvedAt?:string|null;
}>;
export type NotificationInbox = Readonly<{items:readonly GameNotification[]; unread:number}>;
/** Saved Health at the snapshot instant. `nextAt` is the next Home Rest regeneration tick, if one is pending. */
export type HealthSample=Readonly<{current:number;maximum:number;nextAt:string|null}>;
/** Persistent combat wounds exactly as saved (zone ids, not labels); presentation is derived from them. */
export type WoundSample=Readonly<{
  injuries:readonly Readonly<{zone:string;severity:'minor'|'moderate'|'severe'}>[];
  bleeds:readonly Readonly<{zone:string;perRound:number}>[];
}>;
/** The one scheduler target for status refreshes: the activity deadline or the next Health tick, whichever is first. */
export function statusDeadline(status:Readonly<{activity?:ActivityRun|null;health?:HealthSample|null}>|null|undefined):string|null{
  const a=activityDeadline(status?.activity),h=status?.health?.nextAt??null;
  return a&&h?(Date.parse(h)<Date.parse(a)?h:a):a??h;
}
export type ActivityStatusSnapshot = ActivitySnapshot & Readonly<{
  health?:HealthSample;
  wounds?:WoundSample;
  notifications?:NotificationInbox|null;
  stamina?:number;
  employmentTask?:Readonly<{title:string;entries:readonly string[]}>|null;
}>;
