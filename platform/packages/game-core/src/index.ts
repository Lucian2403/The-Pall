/** Deterministic *technical fixture*; it does not grant coins/XP/items. */
export type FixtureState = Readonly<{revision: number; value: number}>;
export function advanceFixture(state: FixtureState): FixtureState {
  if (!Number.isSafeInteger(state.revision) || !Number.isSafeInteger(state.value)) throw new Error('invalid_fixture_state');
  if (state.revision < 0 || state.value < 0 || state.revision >= Number.MAX_SAFE_INTEGER || state.value >= Number.MAX_SAFE_INTEGER) throw new Error('invalid_fixture_state');
  return {revision: state.revision + 1, value: state.value + 1};
}

export {ORIGIN_CATALOGUE, APPROVED_STARTING_FACTS, previewCharacterStart} from './character-creation.js';
export type {Origin, CharacterSex} from './character-creation.js';

export {INITIAL_PLATEWORK, WORK_ACTIONS, WORK_ACTION_OBJECT, availableActions, advancePlatework, PlateworkInvalidAction} from './millhand-platework.js';
export type {PlateworkState, PlateworkAction, WorkPhase, Handling, Correction} from './millhand-platework.js';

export {AUTHORED_MISSING_STAMP_EVIDENCE,INITIAL_MISSING_STAMP,MISSING_STAMP_ACTIONS,MISSING_STAMP_ROUTE_SKILL,STAGE_THREE_DIALOGUE_BEAT_COUNT,availableMissingStampActions,advanceMissingStamp,validateMissingStampEvidence,MissingStampInvalidAction} from './millhand-missing-stamp.js';
export type {MissingStampState,MissingStampPhase,MissingStampAction,MissingStampBranch,MissingStampEvidence} from './millhand-missing-stamp.js';

export {planMillhandRewind,MillhandRewindInvalid} from './millhand-rewind.js';
export type {MillhandRewindPlan,MillhandRewindStage,MillhandRewindTarget} from './millhand-rewind.js';

export {SECOND_JOB_ACTIONS,initialSecondJob,availableSecondJobActions,advanceSecondJob,SecondJobInvalidAction} from './millhand-second-job.js';
export type {SecondJobState,SecondJobPhase,SecondJobAction,SecondJobChoice} from './millhand-second-job.js';

export {WAGE_CLAIM_ACTIONS,WAGE_CLAIM_DIALOGUE_COUNTS,initialWageClaim,availableWageClaimActions,previousWageClaim,advanceWageClaim,WageClaimInvalidAction} from './millhand-wage-claim.js';
export type {WageClaimState,WageClaimPhase,WageClaimAction,WageClaimApproach,WageClaimStance} from './millhand-wage-claim.js';

export {cityWalkingSeconds,settleCityJourney,startCityJourney} from './city-overview.js';
export type {CityPointOfInterest,CityOverviewSnapshot,CityCoordinates,CityTravelConfig,CityCatalogue,CityJourney,CityTravelState} from './city-overview.js';

export {activityRunning,activityCanFinish,activityRemainingSeconds,activityProgress,activityDeadline,permittedWorkActions} from './activity.js';
export type {ActivityRun,RestActivityRun,WorkActivityRun,WorkControl,ActivitySnapshot} from './activity.js';

export {ACTIVITY_CONFIRMATION_SECONDS,requiresActivityConfirmation} from './activity.js';
export type {ActivityOffer} from './activity.js';

export {PHYSICAL_ACTIONS,activityBlocks,ACTIVITY_NOTIFICATION_SECONDS,requiresActivityNotification} from './activity.js';
export type {ActivityAction,GameNotification,NotificationInbox,ActivityStatusSnapshot} from './activity.js';

export {CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS,clampCondition,elapsedConditionMs,recoverCondition,remainingBedRestMs,continuousOverexertion,applyImmediateCost,conditionMultiplier} from './character/condition.js';
export type {Condition,Reserve,RecoveryContext,ReserveBandSegment} from './character/condition.js';

export {commitWorkPlan,validateWorkPlan,cumulativeWorkDebit,applyProductiveWork} from './character/productive-work.js';
export type {WorkContext,WorkCosts,WorkPlan} from './character/productive-work.js';
export {startWorkState,validateWorkState,nextWorkBoundary,advanceWork,transitionWork,projectWork} from './character/work-timeline.js';
export type {ResolutionContext,ProductiveWorkPhase,WorkState,WorkAction,WorkResult} from './character/work-timeline.js';
