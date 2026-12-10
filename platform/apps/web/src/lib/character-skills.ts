/**
 * Temporary pre-P3 presentation of the eight Major Skills and 32 legacy branches.
 * Approved progression uses 28 specializations and ranks I–VI; the existing
 * UI remains unchanged until the separately authorized P3 cutover.
 * These are presentation names, not saved character XP, levels or ranks.
 */
export const CHARACTER_SKILLS = [
  {major:'Arms', subskills:['Melee','Pistols','Rifles','Scatterguns','Defense']},
  {major:'Fieldcraft', subskills:['Scavenging','Navigation','Foraging','Tracking']},
  {major:'Industry', subskills:['Hauling','Mining','Construction','Refining']},
  {major:'Mechanics', subskills:['Pressure Systems','Precision Mechanisms','Weapon Maintenance','Industrial Machinery']},
  {major:'Craftsmanship', subskills:['Smithing','Carpentry','Tailoring','Cooking']},
  {major:'Medicine', subskills:['Trauma','Surgery','Disease','Herbalism']},
  {major:'Scholarship', subskills:['Pall Research','Investigation','Engineering Theory']},
  {major:'Commerce', subskills:['Trading','Negotiation','Logistics','Contracts']}
] as const;
