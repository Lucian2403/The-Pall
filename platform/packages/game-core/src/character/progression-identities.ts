/** Approved progression identities only (Skills and Progression, 2026-12-08).
 * Shared by authored jobs, the future general selector and P3.
 * No saved progression, rank grants, XP, migration or legacy UI cutover.
 */
export const PROGRESSION_IDENTITIES = Object.freeze({
  Arms: Object.freeze(["Melee","Pistols","Rifles","Defense"] as const),
  Fieldcraft: Object.freeze(["Scavenging","Navigation","Foraging"] as const),
  Industry: Object.freeze(["Hauling","Mining","Construction","Refining"] as const),
  Mechanics: Object.freeze(["Pressure Systems","Precision Mechanisms","Weapon Maintenance","Industrial Machinery"] as const),
  Craftsmanship: Object.freeze(["Smithing","Carpentry","Tailoring","Cooking"] as const),
  Medicine: Object.freeze(["First Aid","Surgery","Herbalism"] as const),
  Scholarship: Object.freeze(["Pall Research","Investigation","Engineering Theory"] as const),
  Commerce: Object.freeze(["Trading","Logistics","Contracts"] as const),
});

export type MajorSkill = keyof typeof PROGRESSION_IDENTITIES;
export type Specialization = (typeof PROGRESSION_IDENTITIES)[MajorSkill][number];
/** A specialization must belong to the named Major Skill. */
export type ProfessionIdentity = {
  [Major in MajorSkill]: Readonly<{
    major: Major;
    specialization: (typeof PROGRESSION_IDENTITIES)[Major][number];
  }>;
}[MajorSkill];
