/** Initial approved version-1 reference registry. Content, not a generator. */
import {deepFreeze, EMPLOYMENT_PROFESSIONS, type Definition, type JobFamily, type Employer} from './definitions.js';
import {COAL_UNLOADING, COAL_UNLOADING_EMPLOYER_DIALOGUE, COAL_UNLOADING_LATE_DIALOGUE, COAL_MANUAL_ONLY_DIALOGUE, COAL_WHEELBARROW_DIALOGUE} from './reference/coal-unloading.js';
import {STEAM_PUMP_MAINTENANCE, STEAM_PUMP_MAINTENANCE_EMPLOYER_DIALOGUE, STEAM_PUMP_MAINTENANCE_LATE_DIALOGUE} from './reference/steam-pump-maintenance.js';
import {CHECKING_DELIVERY_RECORDS, CHECKING_DELIVERY_RECORDS_EMPLOYER_DIALOGUE, CHECKING_DELIVERY_RECORDS_LATE_DIALOGUE} from './reference/checking-delivery-records.js';
import {STRIP_CONDEMNED_PUMP, STRIP_CONDEMNED_PUMP_EMPLOYER_DIALOGUE, STRIP_CONDEMNED_PUMP_LATE_DIALOGUE} from './reference/strip-condemned-pump.js';
import {MORNING_DRESSINGS, MORNING_DRESSINGS_EMPLOYER_DIALOGUE, MORNING_DRESSINGS_LATE_DIALOGUE, MORNING_DRESSINGS_CONTEXT_DIALOGUE} from './reference/morning-dressings.js';

export const REFERENCE_JOBS = deepFreeze({
  'coal-unloading': COAL_UNLOADING,
  'steam-pump-maintenance': STEAM_PUMP_MAINTENANCE,
  'checking-delivery-records': CHECKING_DELIVERY_RECORDS,
  'strip-condemned-pump': STRIP_CONDEMNED_PUMP,
  'morning-dressings': MORNING_DRESSINGS,
} satisfies Record<JobFamily, Definition>);

/** Registration authority: profession definitions must match the identity manifest.
 * This does not deserialize gameplay content or authorize database entries. */
for(const identity of EMPLOYMENT_PROFESSIONS){
 const definition=REFERENCE_JOBS[identity.id];
 if(!definition||definition.id!==identity.id||definition.employer!==identity.employer||definition.workplace!==identity.workplace)
  throw Error('invalid_employment_profession_manifest');
}


export const PLAYER_DIALOGUE = deepFreeze({
  "Request work": [
    "Is there any work available?",
    "Got any work for me?",
    "Anything that needs doing?"
  ],
  "Report for work": [
    "I'm here for the job.",
    "I've come about the notice.",
    "Reporting for work."
  ],
  "Inspect": [
    "Let me take a look.",
    "Let's see what needs doing.",
    "I'll check it first."
  ],
  "Start work": [
    "I'll get started.",
    "Right, I'll get to work.",
    "I've got what I need."
  ],
  "Take a break": [
    "I need a short break.",
    "I'll rest for a moment.",
    "Give me a minute."
  ],
  "Resume work": [
    "Back to work.",
    "I'm ready to carry on.",
    "Let's finish this."
  ],
  "Completion": [
    "The work is done.",
    "I've finished the job.",
    "That's everything taken care of."
  ],
  "Cancel before starting": [
    "I can't take this job.",
    "I'll have to withdraw.",
    "You'll need to find someone else."
  ],
  "Abandon work": [
    "I can't finish this.",
    "I'm stopping here.",
    "I won't be able to complete the job."
  ]
} as const);

export {MORNING_DRESSINGS_CONTEXT_DIALOGUE};

export const EMPLOYER_DIALOGUE = deepFreeze({
  'depot-foreman': COAL_UNLOADING_EMPLOYER_DIALOGUE,
  'maintenance-foreman': STEAM_PUMP_MAINTENANCE_EMPLOYER_DIALOGUE,
  'delivery-clerk': CHECKING_DELIVERY_RECORDS_EMPLOYER_DIALOGUE,
  'salvage-foreman': STRIP_CONDEMNED_PUMP_EMPLOYER_DIALOGUE,
  'claudia-cyka': MORNING_DRESSINGS_EMPLOYER_DIALOGUE,
} as const);

export const EMPLOYER_DIALOGUE_GUARDS:Readonly<Partial<Record<Employer,Readonly<{excellentWithinBaseDuration:true}>>>>=deepFreeze({
 'claudia-cyka': {excellentWithinBaseDuration: true},
});

export const EMPLOYER_CONTEXT_VARIANTS = deepFreeze({
  manualOnly: COAL_MANUAL_ONLY_DIALOGUE,
  wheelbarrowOnly: COAL_WHEELBARROW_DIALOGUE,
  late: {
    'depot-foreman': COAL_UNLOADING_LATE_DIALOGUE,
    'maintenance-foreman': STEAM_PUMP_MAINTENANCE_LATE_DIALOGUE,
    'delivery-clerk': CHECKING_DELIVERY_RECORDS_LATE_DIALOGUE,
    'salvage-foreman': STRIP_CONDEMNED_PUMP_LATE_DIALOGUE,
    'claudia-cyka': MORNING_DRESSINGS_LATE_DIALOGUE,
  },
} as const);
