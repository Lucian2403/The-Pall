/** Approved Steam Pump Maintenance reference content; no profession-specific execution. */
import {BASE_WAGES, INCIDENT_BASE, NOVICE_REQUIREMENTS, createIncidentAction, type Definition} from '../definitions.js';
import type {ProfessionIdentity} from '../../character/progression-identities.js';

const ordinaryIncidentWeight = {
  numerator: INCIDENT_BASE.ordinaryPercent,
  denominator: 3,
} as const;

export const STEAM_PUMP_MAINTENANCE = {
  id: "steam-pump-maintenance",
  version: 1,
  name: "Steam Pump Maintenance",
  employer: "maintenance-foreman",
  employerName: "Ignatius Smog",
  workplace: "mechanical-yard",
  workplaceName: "Mechanical Yard",
  difficulty: "novice",
  major: "Mechanics",
  specialization: "Pressure Systems",
  relevantAttribute: "INT",
  resource: "stamina",
  requirements: NOVICE_REQUIREMENTS,
  workloads: {
    small: {durationSeconds: 240, resourcePoints: 10, baseCoins: BASE_WAGES.small},
    medium: {durationSeconds: 360, resourcePoints: 15, baseCoins: BASE_WAGES.medium},
    large: {durationSeconds: 480, resourcePoints: 20, baseCoins: BASE_WAGES.large},
  },
  conditions: ["pressure-leak", "blocked-valve", "loose-connection", "worn-seal"],
  generationCircumstances: [
    {condition:'pressure-leak',knownFacts:{reportedPressureLeak:true}},
    {condition:'blocked-valve',knownFacts:{knownBlockage:true}},
    {condition:'loose-connection',knownFacts:{reportedPressureLeak:true}},
    {condition:'worn-seal',knownFacts:{sealServiceInScope:true},demands:['careful']},
  ],
  equipment: [
    {id: "basic-tools", label: "Basic tools", durationPercent: 100, costPercent: 100},
    {id: "maintenance-toolkit", label: "Maintenance toolkit", durationPercent: 80, costPercent: 75},
  ],
  equipmentConfigurations: [
    {equipment: ['basic-tools'], weight: 60},
    {equipment: ['basic-tools','maintenance-toolkit'], weight: 40},
  ],
  notices: [
    {
      id: "pump-leak",
      text: "One of the steam pumps is losing pressure. Need someone to find and fix the leak. Tools provided.",
      guard: "reported-pressure-leak",
    },
    {
      id: "pump-valve",
      text: "A valve on the steam pump is blocked. Need someone to clear it.",
      guard: "known-blockage",
    },
    {
      id: "pump-careful",
      text: "Need someone to check the steam pump and replace any worn seals.",
      guard: "careful-seals",
    },
  ],
  objectives: {
    standardPrimary: "restore-functionality",
    carefulPrimary: "restore-without-additional-damage",
    carefulBonus: "resolve-all-existing-defects",
  },
  incidents: [
    {
      id: "stubborn-valve",
      narration: {"safe":"With some assistance, you manage to loosen the valve and get back to work.","skilled":{"success":"You work the valve loose. It turns without much resistance now.","failure":"Despite your efforts, the valve won't move. You'll need someone to help you with it."},"risky":{"success":"It takes some force, but you manage to turn the valve without damaging it.","failure":"You damage the valve trying to force it open. It'll need repairing before you can continue."}},
      riskyCorrection: {label: "Repair valve", description: "The damaged valve has been repaired and is working properly again."},
      name: "Stubborn valve",
      description: "The valve won't turn. It seems to be stuck.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      actions: [
        createIncidentAction("safe", {
          label: "Request assistance",
          resource: "stamina",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Loosen valve",
          resource: "stamina",
          attribute: "DEX",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Force valve",
          resource: "stamina",
          attribute: "STR",
          ceilingPercent: 95,
          basePracticeXp: 25,
        }),
      ],
      skilledFailure: {
        description: "Assistance required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Valve damaged; corrective repair required",
        correctionRequired: true,
        irreversibleLossPercentagePoints: 0,
      },
    },
    {
      id: "damaged-tool",
      narration: {"safe":"You get a replacement for the damaged tool and carry on with the repair.","skilled":{"success":"You manage to repair the tool. It's fit to use again.","failure":"The repair doesn't hold when you try using the tool again. You'll need a replacement."},"risky":{"success":"Despite its condition, the tool holds up while you work.","failure":"The tool breaks while you're using it. You'll have to get another one."}},
      name: "Damaged tool",
      description: "The tool you're using is damaged. It might not hold if you carry on with it.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      actions: [
        createIncidentAction("safe", {
          label: "Request replacement",
          resource: "stamina",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Repair tool",
          resource: "stamina",
          attribute: "DEX",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Continue using tool",
          resource: "stamina",
          ceilingPercent: 95,
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Replacement required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Tool breaks; replacement required",
        correctionRequired: true,
        irreversibleLossPercentagePoints: 0,
      },
    },
    {
      id: "pressure-buildup",
      narration: {"safe":"You gradually release the pressure until it's safe to carry on with the repair.","skilled":{"success":"You adjust the regulator and bring the pressure back to normal.","failure":"Adjusting the regulator hasn't brought the pressure down. You'll have to release it manually."},"risky":{"success":"You manage to carry on with the repair without causing any damage to the pump.","failure":"The pump has been damaged and is no longer working. You'll receive nothing for the job."}},
      name: "Unexpected pressure buildup",
      description: "The pressure in the pump is rising while you're working on it.",
      classification: "avoidable",
      baseWeight: ordinaryIncidentWeight,
      actions: [
        createIncidentAction("safe", {
          label: "Release pressure slowly",
          resource: "stamina",
          basePracticeXp: 25,
        }),
        createIncidentAction("skilled", {
          label: "Adjust regulator",
          resource: "stamina",
          attribute: "INT",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Continue repair under pressure",
          resource: "stamina",
          attribute: "DEX",
          focus: true,
          ceilingPercent: 95,
          basePracticeXp: 25,
        }),
      ],
      skilledFailure: {
        description: "Manual pressure release required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Pump damage; major contractual violation",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 100,
        lossCondition: "pump-non-operational",
      },
    },
  ],
  darkDescription: "You notice unfamiliar markings beneath the pump housing.",
} as const satisfies Definition & ProfessionIdentity;

export const STEAM_PUMP_MAINTENANCE_EMPLOYER_DIALOGUE = {
  "Report": "It's that pump there. Have a look at it before you start pulling anything apart.",
  "Inspect / prepare": "Have a look through the tools. Make sure you've got what you need.",
  "Start": "Right, then. Get on with the pump.",
  "Excellent": "That's working as it should. You've earned the extra.",
  "Satisfactory": "It's running again. Here's your money.",
  "Poor": "It's running, but there's still a fault. I can't pay you the full amount.",
  "Failed": "I'll need someone else on that pump.",
  "Unfinished": "You haven't finished the repair. I can't pay you the full amount.",
  "Abandoned": "All right. Leave the tools here.",
} as const;

export const STEAM_PUMP_MAINTENANCE_LATE_DIALOGUE = "You've taken too long on it. I'm paying you less.";
