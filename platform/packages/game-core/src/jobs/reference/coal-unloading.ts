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
  generationCircumstances: [
    {condition:'intact',knownFacts:{}},
    {condition:'damaged',knownFacts:{knownTornSacks:true}},
    {condition:'poorly-secured',knownFacts:{}},
  ],
  equipment: [
    {id: "manual-carrying", label: "Manual carrying", durationPercent: 100, costPercent: 100},
    {id: "wheelbarrow", label: "Wheelbarrow", durationPercent: 85, costPercent: 75},
    {id: "handcart", label: "Handcart", durationPercent: 75, costPercent: 60},
  ],
  equipmentConfigurations: [
    {equipment: ['manual-carrying'], weight: 25},
    {equipment: ['manual-carrying','wheelbarrow'], weight: 35},
    {equipment: ['manual-carrying','wheelbarrow','handcart'], weight: 40},
  ],
  notices: [
    {
      id: "coal-standard",
      text: "Labourer wanted to unload coal and carry it to the bunker. Handcart provided.",
      guard: "handcart-available",
    },
    {id: "coal-manual", text: "Labourer wanted to unload coal and carry it to the bunker. Hand carrying only.", guard: "manual-only"},
    {id: "coal-wheelbarrow", text: "Labourer wanted to unload coal and carry it to the bunker. Wheelbarrow provided.", guard: "wheelbarrow-only"},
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
      narration: {
        safe: "You transfer the coal into another sack and continue carrying it to the bunker.",
        skilled: {success: "You patch the torn section. The sack holds when you lift it again.", failure: "The patch comes loose as you lift the sack. You'll have to repack the coal."},
        risky: {success: "Despite the tear, you manage to carry the sack without losing any more coal.", failure: "Some of the coal spills along the way. There's no recovering it now, and you'll be paid less for the job."},
      },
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
      narration: {
        safe: "You get another handcart and transfer the load before returning to work.",
        skilled: {success: "You manage to repair the wheel. It turns freely when you move the cart.", failure: "Even after the repair attempt, the wheel won't turn properly. You'll need another handcart."},
        risky: {success: "The damaged wheel slows you down, but you manage to move the coal without further trouble.", failure: "The wheel breaks while you're moving the load. You'll have to get another cart."},
      },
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
      narration: {
        safe: "You unload the coal and arrange the sacks more securely before moving them again.",
        skilled: {success: "You secure the sacks without having to unload them. They remain in place as you move the load.", failure: "The sacks shift again when you try to move them. You'll have to unload and restack the coal."},
        risky: {success: "The sacks shift a little, but you manage to move the load without losing any coal.", failure: "Several sacks fall and spill their contents. Too much coal has been lost to fulfil the agreement."},
      },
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
  "Unfinished": "You haven't finished unloading. I can't pay you the full amount.",
  "Abandoned": "Leave it, then. I'll get someone to finish.",
} as const;

export const COAL_UNLOADING_LATE_DIALOGUE = "You're late. I'll have to cut the pay.";
export const COAL_MANUAL_ONLY_DIALOGUE = "You'll have to carry it by hand.";

export const COAL_WHEELBARROW_DIALOGUE = "There's a wheelbarrow you can use. Carry it by hand if you'd rather.";
