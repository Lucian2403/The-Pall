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
  employerName: "Maintenance Foreman",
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
  equipment: [
    {id: "basic-tools", label: "Basic tools", durationPercent: 100, costPercent: 100},
    {id: "maintenance-toolkit", label: "Maintenance toolkit", durationPercent: 80, costPercent: 75},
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
  "Abandoned": "All right. Leave the tools here.",
} as const;

export const STEAM_PUMP_MAINTENANCE_LATE_DIALOGUE = "You've taken too long on it.";
