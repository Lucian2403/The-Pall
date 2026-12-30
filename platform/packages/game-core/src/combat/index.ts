/** Universal Combat Foundation public surface. */
export * from './definitions.js';
export * from './formulas.js';
export * from './types.js';
export {
  nextRandom,weaponOf,weaponFraction,weaponUsable,skillRank,defenseRank,focusTurns,injuryEffects,
  armourCovering,movementCostFor,attackStaminaFor,spendStamina,actionSpeedFor,learnedAbility,
  abilityStatus,attackLegality,legality,previewAttack,previewMitigation,UNARMED_WEAPON,
} from './rules.js';
export {newEncounter,createActor,step,settlementOf} from './engine.js';
export type {ActorSetup,EncounterSetup,SettlementResult} from './engine.js';
export {
  NPC_RULES,NPC_RULE_COUNT,RULE_CATEGORIES,RULE_CATEGORY_COUNTS,DEFAULT_BEHAVIOUR,
  enumerateCandidates,evaluateNpcOptions,decideNpcAction,
} from './npc.js';
export type {RuleCategory,RankedOption,Candidate} from './npc.js';
export {combatView,abilitySection,weaponStats,protectionStats,loadoutView} from './view.js';
export type {
  Tooltip,Inspector,InspectorLine,ActionEntry,ActionGroup,AbilityEntry,AbilityZoneEntry,
  CombatActorView,CombatView,WeaponStatsView,ProtectionView,LoadoutView,
} from './view.js';
export type {
  ClinicQuote,CombatRecoveryView,CombatSnapshot,CombatStatusResponse,CombatRecoveryResponse,CombatLoadoutResponse,
} from './contract.js';
export {buildCodex} from './codex.js';
export type {CodexSection,CodexTable} from './codex.js';
export {FIXTURE_ITEMS,FIXTURE_WEAPONS,NPC_TEMPLATES,instantiateNpc} from './templates.js';
export type {FixtureItem,NpcTemplate} from './templates.js';
