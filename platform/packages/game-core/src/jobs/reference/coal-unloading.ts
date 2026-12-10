/** Approved Coal Unloading reference content; no profession-specific execution. */
import {BASE_WAGES, INCIDENT_BASE, NOVICE_REQUIREMENTS, createIncidentAction, type Definition} from '../definitions.js';
import type {ProfessionIdentity} from '../../character/progression-identities.js';

const ordinaryIncidentWeight = {
  numerator: INCIDENT_BASE.ordinaryPercent,
  denominator: 3,
} as const;

export const COAL_UNLOADING = {
  id: "coal-unloading",
  version: 1,
  name: "Coal Unloading",
  employer: "depot-foreman",
  employerName: "Depot Foreman",
  workplace: "depot",
  workplaceName: "Depot",
  difficulty: "novice",
  major: "Industry",
  specialization: "Hauling",
  relevantAttribute: "STR",
  resource: "stamina",
  requirements: NOVICE_REQUIREMENTS,
  workloads: {
    small: {durationSeconds: 180, resourcePoints: 15, baseCoins: BASE_WAGES.small},
    medium: {durationSeconds: 240, resourcePoints: 20, baseCoins: BASE_WAGES.medium},
    large: {durationSeconds: 360, resourcePoints: 30, baseCoins: BASE_WAGES.large},
  },
  conditions: ["intact", "damaged", "poorly-secured"],
  equipment: [
    {id: "manual-carrying", label: "Manual carrying", durationPercent: 100, costPercent: 100},
    {id: "wheelbarrow", label: "Wheelbarrow", durationPercent: 85, costPercent: 75},
    {id: "handcart", label: "Handcart", durationPercent: 75, costPercent: 60},
  ],
  notices: [
    {
      id: "coal-standard",
      text: "Labourer wanted to unload coal and carry it to the bunker. Handcart provided.",
      guard: "handcart-available",
    },
    {
      id: "coal-urgent",
      text: "Need someone to unload coal before the next shift.",
      guard: "urgent-shift",
    },
    {
      id: "coal-damaged",
      text: "Some of the coal sacks are torn. Need someone to unload them without spilling more coal.",
      guard: "known-torn-sacks",
    },
  ],
  objectives: {
    standardPrimary: "deliver-cargo",
    carefulPrimary: "deliver-without-significant-loss",
    carefulBonus: "zero-additional-loss",
  },
  incidents: [
    {
      id: "torn-sack",
      name: "Torn sack",
      description: "The side of a coal sack has split. The coal is starting to come through.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      actions: [
        createIncidentAction("safe", {
          label: "Repack coal",
          resource: "stamina",
          basePracticeXp: 25,
        }),
        createIncidentAction("skilled", {
          label: "Patch sack",
          resource: "stamina",
          attribute: "DEX",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Continue carrying",
          resource: "stamina",
          attribute: "STR",
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Repacking required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Minor coal loss",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 10,
      },
    },
    {
      id: "damaged-handcart",
      name: "Damaged handcart",
      description: "Something's wrong with one of the handcart wheels. It isn't turning properly.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      requiresEquipment: "handcart",
      actions: [
        createIncidentAction("safe", {
          label: "Request replacement",
          resource: "stamina",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Repair wheel",
          resource: "stamina",
          attribute: "DEX",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Continue using cart",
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
        description: "Cart breaks; replacement required",
        correctionRequired: true,
        irreversibleLossPercentagePoints: 0,
      },
    },
    {
      id: "unstable-cargo",
      name: "Unstable cargo",
      description: "The load has shifted. Move it as it is and some of the coal could fall.",
      classification: "avoidable",
      baseWeight: ordinaryIncidentWeight,
      actions: [
        createIncidentAction("safe", {
          label: "Unload and restack",
          resource: "stamina",
          basePracticeXp: 25,
        }),
        createIncidentAction("skilled", {
          label: "Secure cargo",
          resource: "stamina",
          attribute: "DEX",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Move unsecured load",
          resource: "stamina",
          attribute: "STR",
          ceilingPercent: 95,
          basePracticeXp: 25,
        }),
      ],
      skilledFailure: {
        description: "Restacking required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Significant coal loss",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 30,
      },
    },
  ],
  darkDescription: "There are some unfamiliar marks on the side of one of the sacks.",
} as const satisfies Definition & ProfessionIdentity;

export const COAL_UNLOADING_EMPLOYER_DIALOGUE = {
  "Report": "Now then. All this coal's for the bunker. Have a look at the sacks first.",
  "Inspect / prepare": "There's a cart you can use. Carry it by hand if you'd rather.",
  "Start": "Go on, then. Mind the sacks.",
  "Excellent": "Aye, that's a proper job. There's a bit extra for you.",
  "Satisfactory": "That'll do. Here's what we agreed.",
  "Poor": "Some of that coal's been lost. I can't pay you the full amount for it.",
  "Failed": "I'll have to see what's left of the load.",
  "Abandoned": "Leave it, then. I'll get someone to finish.",
} as const;

export const COAL_UNLOADING_LATE_DIALOGUE = "You're late. I'll have to cut the pay.";
export const COAL_MANUAL_ONLY_DIALOGUE = "You'll have to carry it by hand.";
