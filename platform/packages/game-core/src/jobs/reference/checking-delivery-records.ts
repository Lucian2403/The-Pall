/** Approved Checking Delivery Records reference content; no profession-specific execution. */
import {BASE_WAGES, INCIDENT_BASE, NOVICE_REQUIREMENTS, createIncidentAction, type Definition} from '../definitions.js';
import type {ProfessionIdentity} from '../../character/progression-identities.js';

const ordinaryIncidentWeight = {
  numerator: INCIDENT_BASE.ordinaryPercent,
  denominator: 4,
} as const;

export const CHECKING_DELIVERY_RECORDS = {
  id: "checking-delivery-records",
  version: 1,
  name: "Checking Delivery Records",
  employer: "delivery-clerk",
  employerName: "Delivery Clerk",
  workplace: "depot",
  workplaceName: "Depot",
  difficulty: "novice",
  major: "Commerce",
  specialization: "Contracts",
  relevantAttribute: "INT",
  resource: "composure",
  requirements: NOVICE_REQUIREMENTS,
  workloads: {
    small: {durationSeconds: 180, resourcePoints: 15, baseCoins: BASE_WAGES.small},
    medium: {durationSeconds: 300, resourcePoints: 25, baseCoins: BASE_WAGES.medium},
    large: {durationSeconds: 420, resourcePoints: 35, baseCoins: BASE_WAGES.large},
  },
  conditions: ["complete", "incomplete", "inconsistent"],
  equipment: [
    {id: "basic-records", label: "Basic records", durationPercent: 100, costPercent: 100},
    {id: "complete-reference-ledger", label: "Complete reference ledger", durationPercent: 80, costPercent: 80},
  ],
  notices: [
    {
      id: "records-standard",
      text: "Clerk wanted to check delivery papers against the depot ledger. Report any mistakes.",
      guard: "ledger-comparison",
    },
    {
      id: "records-incomplete",
      text: "Some delivery papers have missing entries. Need someone to check and complete them.",
      guard: "known-missing-entries",
    },
    {
      id: "records-urgent",
      text: "Need someone to check the remaining delivery papers before they are collected.",
      guard: "urgent-collection",
    },
  ],
  objectives: {
    standardPrimary: "verify-records",
    carefulPrimary: "verify-without-major-errors",
    carefulBonus: "resolve-all-existing-discrepancies",
  },
  incidents: [
    {
      id: "missing-signature",
      name: "Missing signature",
      description: "One of the delivery papers doesn't seem to have the required signature.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      apparentDiscrepancyOnly: true,
      actions: [
        createIncidentAction("safe", {
          label: "Request confirmation",
          resource: "composure",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Verify supporting records",
          resource: "composure",
          attribute: "INT",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Approve unsigned document",
          resource: "composure",
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Confirmation required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Minor contractual violation",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 10,
      },
    },
    {
      id: "duplicate-invoice",
      name: "Duplicate invoice",
      description: "Two invoices list what looks like the same delivery.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      apparentDiscrepancyOnly: true,
      actions: [
        createIncidentAction("safe", {
          label: "Request clerk assistance",
          resource: "composure",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Cross-check invoices",
          resource: "composure",
          attribute: "INT",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Approve both invoices",
          resource: "composure",
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Assistance required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Major accounting error",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 30,
      },
    },
    {
      id: "incorrect-cargo-quantity",
      name: "Incorrect cargo quantity",
      description: "The quantity written on the delivery papers doesn't look right.",
      classification: "external",
      baseWeight: ordinaryIncidentWeight,
      apparentDiscrepancyOnly: true,
      actions: [
        createIncidentAction("safe", {
          label: "Request recount",
          resource: "composure",
          basePracticeXp: 0,
        }),
        createIncidentAction("skilled", {
          label: "Reconcile delivery records",
          resource: "composure",
          attribute: "INT",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Accept recorded quantity",
          resource: "composure",
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Recount required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Major reporting error",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 30,
      },
    },
    {
      id: "incorrect-ledger-entry",
      name: "Incorrect ledger entry",
      description: "The entry you've just made may not match the original document.",
      classification: "avoidable",
      baseWeight: ordinaryIncidentWeight,
      apparentDiscrepancyOnly: true,
      actions: [
        createIncidentAction("safe", {
          label: "Recheck and correct the entry",
          resource: "composure",
          basePracticeXp: 25,
        }),
        createIncidentAction("skilled", {
          label: "Reconcile against the original document",
          resource: "composure",
          attribute: "INT",
          basePracticeXp: 50,
        }),
        createIncidentAction("risky", {
          label: "Submit without further verification",
          resource: "composure",
          basePracticeXp: 0,
        }),
      ],
      skilledFailure: {
        description: "Guaranteed full recheck required",
        correctionRequired: true,
      },
      riskyFailure: {
        description: "Minor contractual violation",
        correctionRequired: false,
        irreversibleLossPercentagePoints: 10,
      },
    },
  ],
  darkDescription: "Someone has drawn unfamiliar symbols in the margin of a delivery paper.",
} as const satisfies Definition & ProfessionIdentity;

export const CHECKING_DELIVERY_RECORDS_EMPLOYER_DIALOGUE = {
  "Report": "Right, the delivery papers. I need you to check them against the depot ledger.",
  "Inspect / prepare": "I've put the records out for you. If a figure doesn't match, tell me which one.",
  "Start": "That's it. Bring me the papers when you're done.",
  "Excellent": "Good. All in order. I'll put the extra on your pay.",
  "Satisfactory": "That's the lot checked, then. Here's your pay.",
  "Poor": "There are mistakes in these entries. It'll have to be less than we agreed.",
  "Failed": "I can't accept these papers as they are.",
  "Abandoned": "Leave the papers with me. I'll see to them.",
} as const;

export const CHECKING_DELIVERY_RECORDS_LATE_DIALOGUE = "You were meant to have these back sooner.";
