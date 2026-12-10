/** Approved source data. Strings extracted from the pinned 2026-12-08 sources.
 * Pure data only; contextual dialogue/incident execution is not enabled in J3.1.
 */
import {deepFreeze,type Definition,type JobFamily} from './definitions.js';
export const REFERENCE_JOBS=deepFreeze({
  "coal-unloading": {
    "id": "coal-unloading",
    "version": 1,
    "name": "Coal Unloading",
    "employer": "depot-foreman",
    "employerName": "Depot Foreman",
    "workplace": "depot",
    "workplaceName": "Depot",
    "difficulty": "novice",
    "major": "Industry",
    "specialization": "Hauling",
    "relevantAttribute": "STR",
    "resource": "stamina",
    "requirements": {
      "minimumMajor": 0,
      "recommendedMajor": 5,
      "minimumRank": 0
    },
    "workloads": {
      "small": {
        "durationSeconds": 180,
        "resourcePoints": 15,
        "baseCoins": 25
      },
      "medium": {
        "durationSeconds": 240,
        "resourcePoints": 20,
        "baseCoins": 30
      },
      "large": {
        "durationSeconds": 360,
        "resourcePoints": 30,
        "baseCoins": 35
      }
    },
    "conditions": [
      "intact",
      "damaged",
      "poorly-secured"
    ],
    "equipment": [
      {
        "id": "manual-carrying",
        "label": "Manual carrying",
        "durationPercent": 100,
        "costPercent": 100
      },
      {
        "id": "wheelbarrow",
        "label": "Wheelbarrow",
        "durationPercent": 85,
        "costPercent": 75
      },
      {
        "id": "handcart",
        "label": "Handcart",
        "durationPercent": 75,
        "costPercent": 60
      }
    ],
    "notices": [
      {
        "id": "coal-standard",
        "text": "Labourer wanted to unload coal and carry it to the bunker. Handcart provided.",
        "guard": "handcart-available"
      },
      {
        "id": "coal-urgent",
        "text": "Need someone to unload coal before the next shift.",
        "guard": "urgent-shift"
      },
      {
        "id": "coal-damaged",
        "text": "Some of the coal sacks are torn. Need someone to unload them without spilling more coal.",
        "guard": "known-torn-sacks"
      }
    ],
    "objectives": {
      "standardPrimary": "deliver-cargo",
      "carefulPrimary": "deliver-without-significant-loss",
      "carefulBonus": "zero-additional-loss"
    },
    "incidents": [
      {
        "id": "torn-sack",
        "name": "Torn sack",
        "description": "The side of a coal sack has split. The coal is starting to come through.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "actions": [
          {
            "label": "Repack coal",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 25
          },
          {
            "label": "Patch sack",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Continue carrying",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 100,
            "attribute": "STR",
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Repacking required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Minor coal loss",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 10
        }
      },
      {
        "id": "damaged-handcart",
        "name": "Damaged handcart",
        "description": "Something's wrong with one of the handcart wheels. It isn't turning properly.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "requiresEquipment": "handcart",
        "actions": [
          {
            "label": "Request replacement",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Repair wheel",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Continue using cart",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 95,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Replacement required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Cart breaks; replacement required",
          "correctionRequired": true,
          "irreversibleLossPercentagePoints": 0
        }
      },
      {
        "id": "unstable-cargo",
        "name": "Unstable cargo",
        "description": "The load has shifted. Move it as it is and some of the coal could fall.",
        "classification": "avoidable",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "actions": [
          {
            "label": "Unload and restack",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 25
          },
          {
            "label": "Secure cargo",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Move unsecured load",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 95,
            "attribute": "STR",
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 25
          }
        ],
        "skilledFailure": {
          "description": "Restacking required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Significant coal loss",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 30
        }
      }
    ],
    "darkDescription": "There are some unfamiliar marks on the side of one of the sacks."
  },
  "steam-pump-maintenance": {
    "id": "steam-pump-maintenance",
    "version": 1,
    "name": "Steam Pump Maintenance",
    "employer": "maintenance-foreman",
    "employerName": "Maintenance Foreman",
    "workplace": "mechanical-yard",
    "workplaceName": "Mechanical Yard",
    "difficulty": "novice",
    "major": "Mechanics",
    "specialization": "Pressure Systems",
    "relevantAttribute": "INT",
    "resource": "stamina",
    "requirements": {
      "minimumMajor": 0,
      "recommendedMajor": 5,
      "minimumRank": 0
    },
    "workloads": {
      "small": {
        "durationSeconds": 240,
        "resourcePoints": 10,
        "baseCoins": 25
      },
      "medium": {
        "durationSeconds": 360,
        "resourcePoints": 15,
        "baseCoins": 30
      },
      "large": {
        "durationSeconds": 480,
        "resourcePoints": 20,
        "baseCoins": 35
      }
    },
    "conditions": [
      "pressure-leak",
      "blocked-valve",
      "loose-connection",
      "worn-seal"
    ],
    "equipment": [
      {
        "id": "basic-tools",
        "label": "Basic tools",
        "durationPercent": 100,
        "costPercent": 100
      },
      {
        "id": "maintenance-toolkit",
        "label": "Maintenance toolkit",
        "durationPercent": 80,
        "costPercent": 75
      }
    ],
    "notices": [
      {
        "id": "pump-leak",
        "text": "One of the steam pumps is losing pressure. Need someone to find and fix the leak. Tools provided.",
        "guard": "reported-pressure-leak"
      },
      {
        "id": "pump-valve",
        "text": "A valve on the steam pump is blocked. Need someone to clear it.",
        "guard": "known-blockage"
      },
      {
        "id": "pump-careful",
        "text": "Need someone to check the steam pump and replace any worn seals.",
        "guard": "careful-seals"
      }
    ],
    "objectives": {
      "standardPrimary": "restore-functionality",
      "carefulPrimary": "restore-without-additional-damage",
      "carefulBonus": "resolve-all-existing-defects"
    },
    "incidents": [
      {
        "id": "stubborn-valve",
        "name": "Stubborn valve",
        "description": "The valve won't turn. It seems to be stuck.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "actions": [
          {
            "label": "Request assistance",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Loosen valve",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Force valve",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 95,
            "attribute": "STR",
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 25
          }
        ],
        "skilledFailure": {
          "description": "Assistance required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Valve damaged; corrective repair required",
          "correctionRequired": true,
          "irreversibleLossPercentagePoints": 0
        }
      },
      {
        "id": "damaged-tool",
        "name": "Damaged tool",
        "description": "The tool you're using is damaged. It might not hold if you carry on with it.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "actions": [
          {
            "label": "Request replacement",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Repair tool",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Continue using tool",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 95,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Replacement required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Tool breaks; replacement required",
          "correctionRequired": true,
          "irreversibleLossPercentagePoints": 0
        }
      },
      {
        "id": "pressure-buildup",
        "name": "Unexpected pressure buildup",
        "description": "The pressure in the pump is rising while you're working on it.",
        "classification": "avoidable",
        "baseWeight": {
          "numerator": 40,
          "denominator": 3
        },
        "actions": [
          {
            "label": "Release pressure slowly",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "stamina",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 25
          },
          {
            "label": "Adjust regulator",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "stamina",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "INT",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Continue repair under pressure",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "stamina",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 95,
            "attribute": "DEX",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 25
          }
        ],
        "skilledFailure": {
          "description": "Manual pressure release required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Pump damage; major contractual violation",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 100,
          "lossCondition": "pump-non-operational"
        }
      }
    ],
    "darkDescription": "You notice unfamiliar markings beneath the pump housing."
  },
  "checking-delivery-records": {
    "id": "checking-delivery-records",
    "version": 1,
    "name": "Checking Delivery Records",
    "employer": "delivery-clerk",
    "employerName": "Delivery Clerk",
    "workplace": "depot",
    "workplaceName": "Depot",
    "difficulty": "novice",
    "major": "Commerce",
    "specialization": "Contracts",
    "relevantAttribute": "INT",
    "resource": "composure",
    "requirements": {
      "minimumMajor": 0,
      "recommendedMajor": 5,
      "minimumRank": 0
    },
    "workloads": {
      "small": {
        "durationSeconds": 180,
        "resourcePoints": 15,
        "baseCoins": 25
      },
      "medium": {
        "durationSeconds": 300,
        "resourcePoints": 25,
        "baseCoins": 30
      },
      "large": {
        "durationSeconds": 420,
        "resourcePoints": 35,
        "baseCoins": 35
      }
    },
    "conditions": [
      "complete",
      "incomplete",
      "inconsistent"
    ],
    "equipment": [
      {
        "id": "basic-records",
        "label": "Basic records",
        "durationPercent": 100,
        "costPercent": 100
      },
      {
        "id": "complete-reference-ledger",
        "label": "Complete reference ledger",
        "durationPercent": 80,
        "costPercent": 80
      }
    ],
    "notices": [
      {
        "id": "records-standard",
        "text": "Clerk wanted to check delivery papers against the depot ledger. Report any mistakes.",
        "guard": "ledger-comparison"
      },
      {
        "id": "records-incomplete",
        "text": "Some delivery papers have missing entries. Need someone to check and complete them.",
        "guard": "known-missing-entries"
      },
      {
        "id": "records-urgent",
        "text": "Need someone to check the remaining delivery papers before they are collected.",
        "guard": "urgent-collection"
      }
    ],
    "objectives": {
      "standardPrimary": "verify-records",
      "carefulPrimary": "verify-without-major-errors",
      "carefulBonus": "resolve-all-existing-discrepancies"
    },
    "incidents": [
      {
        "id": "missing-signature",
        "name": "Missing signature",
        "description": "One of the delivery papers doesn't seem to have the required signature.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 4
        },
        "apparentDiscrepancyOnly": true,
        "actions": [
          {
            "label": "Request confirmation",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "composure",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Verify supporting records",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "composure",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "INT",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Approve unsigned document",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "composure",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Confirmation required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Minor contractual violation",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 10
        }
      },
      {
        "id": "duplicate-invoice",
        "name": "Duplicate invoice",
        "description": "Two invoices list what looks like the same delivery.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 4
        },
        "apparentDiscrepancyOnly": true,
        "actions": [
          {
            "label": "Request clerk assistance",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "composure",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Cross-check invoices",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "composure",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "INT",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Approve both invoices",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "composure",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Assistance required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Major accounting error",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 30
        }
      },
      {
        "id": "incorrect-cargo-quantity",
        "name": "Incorrect cargo quantity",
        "description": "The quantity written on the delivery papers doesn't look right.",
        "classification": "external",
        "baseWeight": {
          "numerator": 40,
          "denominator": 4
        },
        "apparentDiscrepancyOnly": true,
        "actions": [
          {
            "label": "Request recount",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "composure",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 0
          },
          {
            "label": "Reconcile delivery records",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "composure",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "INT",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Accept recorded quantity",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "composure",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Recount required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Major reporting error",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 30
        }
      },
      {
        "id": "incorrect-ledger-entry",
        "name": "Incorrect ledger entry",
        "description": "The entry you've just made may not match the original document.",
        "classification": "avoidable",
        "baseWeight": {
          "numerator": 40,
          "denominator": 4
        },
        "apparentDiscrepancyOnly": true,
        "actions": [
          {
            "label": "Recheck and correct the entry",
            "profile": "safe",
            "durationSeconds": 45,
            "resource": "composure",
            "costPoints": 2,
            "baseSuccessPercent": 100,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 0,
            "minimumRank": 0,
            "basePracticeXp": 25
          },
          {
            "label": "Reconcile against the original document",
            "profile": "skilled",
            "durationSeconds": 25,
            "resource": "composure",
            "costPoints": 5,
            "baseSuccessPercent": 75,
            "ceilingPercent": 100,
            "attribute": "INT",
            "focus": true,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 50
          },
          {
            "label": "Submit without further verification",
            "profile": "risky",
            "durationSeconds": 5,
            "resource": "composure",
            "costPoints": 10,
            "baseSuccessPercent": 50,
            "ceilingPercent": 100,
            "attribute": null,
            "focus": false,
            "minimumMajor": 0,
            "recommendedMajor": 5,
            "minimumRank": 0,
            "basePracticeXp": 0
          }
        ],
        "skilledFailure": {
          "description": "Guaranteed full recheck required",
          "correctionRequired": true
        },
        "riskyFailure": {
          "description": "Minor contractual violation",
          "correctionRequired": false,
          "irreversibleLossPercentagePoints": 10
        }
      }
    ],
    "darkDescription": "Someone has drawn unfamiliar symbols in the margin of a delivery paper."
  }
} as const satisfies Record<JobFamily,Definition>);
export const PLAYER_DIALOGUE=deepFreeze({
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
export const EMPLOYER_DIALOGUE=deepFreeze({
  "depot-foreman": {
    "Report": "Now then. All this coal's for the bunker. Have a look at the sacks first.",
    "Inspect / prepare": "There's a cart you can use. Carry it by hand if you'd rather.",
    "Start": "Go on, then. Mind the sacks.",
    "Excellent": "Aye, that's a proper job. There's a bit extra for you.",
    "Satisfactory": "That'll do. Here's what we agreed.",
    "Poor": "Some of that coal's been lost. I can't pay you the full amount for it.",
    "Failed": "I'll have to see what's left of the load.",
    "Abandoned": "Leave it, then. I'll get someone to finish."
  },
  "maintenance-foreman": {
    "Report": "It's that pump there. Have a look at it before you start pulling anything apart.",
    "Inspect / prepare": "Have a look through the tools. Make sure you've got what you need.",
    "Start": "Right, then. Get on with the pump.",
    "Excellent": "That's working as it should. You've earned the extra.",
    "Satisfactory": "It's running again. Here's your money.",
    "Poor": "It's running, but there's still a fault. I can't pay you the full amount.",
    "Failed": "I'll need someone else on that pump.",
    "Abandoned": "All right. Leave the tools here."
  },
  "delivery-clerk": {
    "Report": "Right, the delivery papers. I need you to check them against the depot ledger.",
    "Inspect / prepare": "I've put the records out for you. If a figure doesn't match, tell me which one.",
    "Start": "That's it. Bring me the papers when you're done.",
    "Excellent": "Good. All in order. I'll put the extra on your pay.",
    "Satisfactory": "That's the lot checked, then. Here's your pay.",
    "Poor": "There are mistakes in these entries. It'll have to be less than we agreed.",
    "Failed": "I can't accept these papers as they are.",
    "Abandoned": "Leave the papers with me. I'll see to them."
  }
} as const);
export const EMPLOYER_CONTEXT_VARIANTS=deepFreeze({
  "manualOnly": "You'll have to carry it by hand.",
  "late": {
    "depot-foreman": "You're late. I'll have to cut the pay.",
    "maintenance-foreman": "You've taken too long on it.",
    "delivery-clerk": "You were meant to have these back sooner."
  }
} as const);
