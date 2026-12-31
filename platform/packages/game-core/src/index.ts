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

export {activityRunning,activityCanFinish,activityRemainingSeconds,activityProgress,activityDeadline,statusDeadline,permittedWorkActions} from './activity.js';
export type {ActivityRun,RestActivityRun,WorkActivityRun,WorkControl,ActivitySnapshot} from './activity.js';

export {ACTIVITY_CONFIRMATION_SECONDS,requiresActivityConfirmation} from './activity.js';
export type {ActivityOffer} from './activity.js';

export {PHYSICAL_ACTIONS,activityBlocks,ACTIVITY_NOTIFICATION_SECONDS,requiresActivityNotification} from './activity.js';
export type {ActivityAction,GameNotification,NotificationInbox,ActivityStatusSnapshot,HealthSample,WoundSample} from './activity.js';

export {CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS,clampCondition,elapsedConditionMs,recoverCondition,remainingBedRestMs,continuousOverexertion,applyImmediateCost,conditionMultiplier} from './character/condition.js';
export type {Condition,Reserve,RecoveryContext,ReserveBandSegment} from './character/condition.js';
export {HEALTH_REGEN_MS_PER_POINT,MIN_HEALTH_PERCENT,CLINIC_HEALTH_PER_COIN,CLINIC_COINS_PER_INJURY,CLINIC_CONDITION_TARGETS,HEALTH_RESTRICTED_ACTIVITIES,minimumHealthToAct,healthEligibility,clinicTreatmentCost,clinicTreatmentQuote,restMinutes,nextHealthTickMs,restHealthGain,healthRestMs} from './character/recovery.js';
export type {HealthEligibility,HealthRestrictedActivity} from './character/recovery.js';
export {woundsView,injuryPenalty} from './character/wounds-view.js';
export type {WoundsView,WoundLine,BleedLine} from './character/wounds-view.js';

export {commitWorkPlan,validateWorkPlan,cumulativeWorkDebit,applyProductiveWork} from './character/productive-work.js';
export type {WorkContext,WorkCosts,WorkPlan} from './character/productive-work.js';
export {startWorkState,validateWorkState,nextWorkBoundary,advanceWork,transitionWork,projectWork} from './character/work-timeline.js';
export type {ResolutionContext,ProductiveWorkPhase,WorkState,WorkAction,WorkResult} from './character/work-timeline.js';

// Shared canonical progression identities and authoritative XP model.
export {PROGRESSION_IDENTITIES} from './character/progression-identities.js';
export type {MajorSkill, Specialization, ProfessionIdentity} from './character/progression-identities.js';
// J3.1 pure authored content only; no employment route or progression owner.
export {EMPLOYMENT_PROFESSIONS,JOB_FAMILIES,ACTIVE_EMPLOYMENT_FAMILIES,activeEmploymentFamily,WORKLOADS,DEMANDS,APPROACHES,BASE_WAGES,DEMAND_WAGE_PERCENT,NOVICE_REQUIREMENTS,ACTION_PROFILES,INCIDENT_BASE,INCIDENT_COOLDOWNS,NOVICE_INCIDENT_TIMING,STRANGE_MARKINGS,CORRECTION_PROFILE,PERFORMANCE_WAGE_PERCENT,contractWage,objectiveTerms} from './jobs/definitions.js';
export type {JobFamily,ActiveEmploymentFamily,Workload,Demand,Definition,JobResource,JobAttribute,Employer,Workplace,EquipmentId,ConditionId,NoticeId,NoticeGuard,Objective,Requirements,Equipment,WorkloadTerms,Notice,ActionProfile,ActionMetadata,Incident,ApproachTerms,ObjectiveTerms,KnownFacts,CandidateInput,ContractSource,ContractIdentity,ImmutableContract} from './jobs/definitions.js';
export {REFERENCE_JOBS,PLAYER_DIALOGUE,EMPLOYER_DIALOGUE,EMPLOYER_DIALOGUE_GUARDS,EMPLOYER_CONTEXT_VARIANTS,MORNING_DRESSINGS_CONTEXT_DIALOGUE} from './jobs/reference-catalogue.js';
export {validateDefinition,compatibleNotices,validateCandidate,meetsNoviceSkillRequirements,snapshotContract} from './jobs/contract-validation.js';

// J3.2 pure generation and source-specific replacement proposals; no store or routes.
export {PROFESSION_CATEGORIES, classifyProfessions, eligibleCandidates, professionKey, emptyBoardHistory, recordBoardIssuance, selectBoardCandidate, selectDirectCandidate} from './jobs/generator-selection.js';
export type {ProfessionCategory, GenerationProgression, EmployerSite, SelectionCandidate, GenerationContext, DrawIndex, Profession, HistoryEntry, BoardHistory} from './jobs/generator-selection.js';
export {BOARD_POSITIONS, emptyBoard, generateBoard, replaceBoardOffer, generateDirectOffer, replaceDirectOffer} from './jobs/generator.js';
export type {BoardPosition, BoardMode, GenerationSource, GeneratedOffer, BoardSlot, BoardState, IssueOffer} from './jobs/generator.js';
export {enumerateReferenceCandidates, referenceOfferIssuer} from './jobs/reference-generator.js';
export type {ReferenceCircumstance} from './jobs/reference-generator.js';

export {MAJOR_XP_THRESHOLDS, MAX_MAJOR_XP} from './character/progression-thresholds.js';
export {MAJOR_SKILLS,SPECIALIZATIONS,RANK_MAJOR_THRESHOLDS,ORIGIN_SPECIALIZATION,exactXp,rawMajorLevel,accumulateXp,validateLegacyGrants,progressionFromLegacy,validateProgression,progressionView,applyTutorialGrantChange} from './character/progression.js';
export type {ExactXp,ProgressionState,ProgressionLevels,ProgressionView} from './character/progression.js';

// Shared novice employment rules; live service must commit through the existing engine.
export {quoteEmploymentPlan,employmentIncidentDistribution,selectEmploymentIncident,employmentActionChance,resolveEmploymentOrdinary,employmentCorrection,incidentOutcomeNarration,recordIncidentFeedback,employmentActionCost,employmentCorrectionCost,employmentDarkIncident,employmentLearningPercent,employmentWorkloadXp,employmentActionXp,evaluateEmploymentSettlement} from './jobs/employment-rules.js';
export type {EmploymentApproach,Performance,IncidentSelection,IncidentHistory,WeightedIncident,IncidentDistribution,IncidentFeedback} from './jobs/employment-rules.js';

export {EMPLOYMENT_SITES,employmentGenerationContext,initialEmploymentOffers,issueEmploymentBoard,issueEmploymentDirect,acceptEmploymentOffer,reportEmploymentOffer,inspectEmploymentOffer,prepareEmploymentOffer,markEmploymentStarted,cancelEmploymentOffer,replaceSettledEmploymentOffer} from './jobs/employment-offers.js';
export type {EmploymentLocation,AcceptedEmployment,EmploymentOffers} from './jobs/employment-offers.js';
