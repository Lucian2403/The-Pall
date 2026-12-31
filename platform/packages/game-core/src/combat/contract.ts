/** Universal Combat Foundation — HTTP response contract shared by the API and the web client.
 * Types only: the API builds these values, the browser reads them. */
import type {HealthEligibility} from '../character/recovery.js';
import type {SettlementResult} from './engine.js';
import type {Bleed,Injury,RecoveryDestination} from './types.js';
import type {CombatView,LoadoutView} from './view.js';

/** The Clinic price for a pending defeat, with what it pays for. */
export type ClinicQuote={cost:number;missingHealth:number;injuryCount:number};
export type CombatRecoveryView={
  state:'none'|'pending'|'recovered';choice:RecoveryDestination|null;
  options:readonly RecoveryDestination[];clinic:ClinicQuote|null;
};
/** The saved encounter as returned by every combat route. A settled encounter reads as finished. */
export type CombatSnapshot=CombatView&{
  practice:boolean;settled:boolean;settlement:SettlementResult|null;recordRevision:number;
  recovery:CombatRecoveryView;
};
/** GET /combat: the saved encounter, if any, and whether a fight may begin (minimum Health). */
export type CombatStatusResponse=({active:false}|(CombatSnapshot&{active:boolean}))&{health:HealthEligibility};
/** POST /combat/recover: the choice that was made, with the updated encounter. */
export type CombatRecoveryResponse=CombatSnapshot&{destination:RecoveryDestination;fee:number};
/** GET /combat/loadout: effective weapon and protection numbers, with the persistent wounds. */
export type CombatLoadoutResponse=LoadoutView&{injuries:Injury[];bleeding:Bleed[]};
