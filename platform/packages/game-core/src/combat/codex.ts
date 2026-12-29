/**
 * Permanent Codex documentation for the Universal Combat Foundation.
 * Every number is read from the shared definitions the engine resolves with;
 * there is no separate copy that could go stale.
 */
import {TEST_CONFIG} from '../../vendor/combat-v0.5.1/combat.mjs';
import {
  ABILITIES,APPROVED_REACH_MATRIX,ATTRIBUTE_MAX,ATTRIBUTE_MIN,ATTRIBUTE_RULES,BALANCING_CANDIDATES,
  DISTANCE_LABELS,DISTANCES,FIREARM_CONDITION_ANCHORS,GUARD_BASE_BY_RANK,GUARD_PROFILE_MULTIPLIER,
  HUMAN_ANATOMY_FOUNDATION,INJURY_BANDS,MASTERY_TABLE,MELEE_CONDITION_ANCHORS,MOMENTUM,
  REACH_PENALTY_PP,SLOT_COVERAGE,ARMOUR_WEAR_PER_ABSORBED_POINT,FIREARM_MALFUNCTION_CAP_PP,BLEED_CAP_PER_ROUND,COVER_ACCURACY_PP,MIN_MEANINGFUL_ACTIONS,
} from './definitions.js';
import {NPC_RULES,RULE_CATEGORIES,RULE_CATEGORY_COUNTS} from './npc.js';

export type CodexTable={caption:string;columns:string[];rows:(string|number)[][]};
export type CodexSection={id:string;title:string;paragraphs:string[];tables:CodexTable[]};

const pct=(x:number)=>`${Math.round(x*10000)/100}%`;
const sign=(n:number)=>n>0?`+${n}`:n<0?`−${Math.abs(n)}`:'0';
const GRADE_TEXT={best:'Best',optimal:'Optimal',reduced:'Reduced',none:'None'} as const;
const FAMILY_LABEL:Record<string,string>={dagger:'Dagger',sword:'Sword',revolver:'Revolver',rifle:'Rifle',
  axe_hammer:'Axes and hammers',bow:'Bow'};
const RANKS=['Untrained','I','II','III','IV','V'];

export function buildCodex():CodexSection[]{
  const zones=HUMAN_ANATOMY_FOUNDATION.zones;
  return [
    {id:'core-stats',title:'Core Stats',
      paragraphs:[
        `Strength, Dexterity, Intellect and Resolve start at ${ATTRIBUTE_MIN} and are capped at ${ATTRIBUTE_MAX}.`,
        `Each weapon uses one handling attribute. Strength drives force weapons such as hammers, axes and heavy swords; Dexterity drives coordination weapons such as daggers, revolvers and light swords. The two never discount the same weapon at once.`,
        `Weapon Stamina discount: ${pct(ATTRIBUTE_RULES.weaponStaminaDiscountPerPoint)} per handling point above ${ATTRIBUTE_MIN}, up to ${pct(ATTRIBUTE_RULES.weaponStaminaDiscountMax)}. It multiplies with the mastery discount: cost × (1 − mastery) × (1 − attribute).`,
        `Strength damage: ${pct(ATTRIBUTE_RULES.strengthDamagePerPoint)} per point above ${ATTRIBUTE_MIN}, up to ${pct(ATTRIBUTE_RULES.strengthDamageMax)}, on physically powered attacks. Firearms receive no Strength or Dexterity damage bonus.`,
        `Movement Stamina discount (Dexterity only): ${pct(ATTRIBUTE_RULES.movementStaminaDiscountPerPoint)} per point above ${ATTRIBUTE_MIN}, up to ${pct(ATTRIBUTE_RULES.movementStaminaDiscountMax)}. Dexterity does not add damage and does not create a movement-speed statistic.`],
      tables:[]},
    {id:'actions',title:'Combat, Actions and Initiative',
      paragraphs:[
        'Each round every combatant takes one action. The opponent commits to its action before you choose, and the committed action is shown honestly. The opponent cannot see your choice.',
        'Standard actions: Attack, Guard, Move or Reposition, Use, Recover and Withdraw. They cost no Momentum; their other costs still apply.',
        'Guard is established before attacks resolve, whatever the action speed. Every other action resolves from the highest effective action speed to the lowest. Equal speeds are decided at random with equal probability.',
        'An action resolves against the state at the moment it executes. Damage alone does not cancel a pending action. A committed attack still executes when its target has moved out of reach: it misses automatically but spends its Stamina, Momentum, ammunition and durability, and the mover gains Momentum. An incapacitated combatant does not act and spends nothing.',
        'There is no drawn or holstered weapon state: the equipped weapon is ready when the fight starts.',
        `Reposition moves one distance step and resolves at speed ${BALANCING_CANDIDATES.repositionSpeed} (balancing candidate). Withdraw is unavailable at Contact and Close, has a ${Math.round(BALANCING_CANDIDATES.withdrawNearChance*100)}% chance at Near (provisional) and is certain at Far if you are still at Far when it resolves.`],
      tables:[
        {caption:'Distance',columns:['Distance','Meaning'],rows:DISTANCES.map(d=>[DISTANCE_LABELS[d],
          d==='contact'?'Engaged; no space between combatants':d==='close'?'Within a step or two':d==='near'?'Out of arm and blade reach':'Across open ground'])},
        {caption:'Aim zones (human anatomy)',columns:['Zone','Accuracy'],
          rows:Object.values(zones).map(z=>[z.label,z.aimPenaltyPp?`−${z.aimPenaltyPp} percentage points`:'0'])}],},
    {id:'weapons',title:'Weapons, Reach and Ammunition',
      paragraphs:[
        'Hit chance = effective weapon accuracy − distance penalty − aim penalty − applicable condition penalties + applicable bonuses, limited to 5–95%. The limit never makes an out-of-reach attack legal: out of reach at the moment you choose, no attack can be selected.',
        `Reach grades: Best ${sign(-REACH_PENALTY_PP.best!)} pp, Optimal −${REACH_PENALTY_PP.optimal} pp, Reduced −${REACH_PENALTY_PP.reduced} pp, None unavailable. Best gives no positive bonus.`,
        'A fired shot uses a cartridge whether it hits or misses. Loaded ammunition belongs to the weapon; reserve ammunition stays in your pack. Reload loads up to capacity in one action, partially if supply is short, and changing ammunition type also takes a reload. Empty weapons cannot fire.',
        'In combat the Reload tile groups Reload, Clear Malfunction and switching weapon (it reads Weapon when you carry no firearm), and the Bandage tile holds bandages. Special lists only the attacks you have learned that fit the weapon in your hands; one that is not usable yet stays visible and says what it needs. Confirming an empty firearm only clicks and spends no turn.',
        `Firearms have one universal malfunction. Weapon reliability and condition combine into a single check. A malfunction spends the action and fires nothing. While it is present the weapon cannot fire, reload or change ammunition, but you may still switch weapons. Clear Malfunction is one action, costs no Momentum, always succeeds, removes the affected cartridge and does not reload or repair.`,
        'Melee condition reduces damage; firearm condition adds malfunction chance and never reduces damage. Switching weapons is one action and changes nothing else about either weapon.'],
      tables:[
        {caption:'Reach by distance',columns:['Weapon',...DISTANCES.map(d=>DISTANCE_LABELS[d])],
          rows:(Object.keys(APPROVED_REACH_MATRIX) as (keyof typeof APPROVED_REACH_MATRIX)[]).map(f=>
            [FAMILY_LABEL[f],...DISTANCES.map(d=>GRADE_TEXT[APPROVED_REACH_MATRIX[f][d]])])},
        {caption:'Melee condition',columns:['Condition','Damage penalty'],
          rows:[...MELEE_CONDITION_ANCHORS.map(([c,p])=>[`${c}%`,pct(p)] as (string|number)[]),['0%','Unusable']]},
        {caption:'Firearm condition',columns:['Condition','Additional malfunction chance'],
          rows:[...FIREARM_CONDITION_ANCHORS.map(([c,p])=>[`${c}%`,`+${p} pp`] as (string|number)[]),['0%','Unusable']]}],},
    {id:'mastery',title:'Mastery',
      paragraphs:['Mastery applies to the specialization of the equipped weapon (Melee, Pistols or Rifles) and to compatible abilities only. Bonuses are totals relative to rank I, not sums of the rows above. Untrained fighters can attack normally.'],
      tables:[{caption:'Weapon specialization rank',columns:['Rank','Accuracy','Action speed','Attack Stamina'],
        rows:RANKS.map((r,i)=>[r,`+${MASTERY_TABLE.accuracyPp[i]} pp`,`+${MASTERY_TABLE.actionSpeed[i]}`,pct(MASTERY_TABLE.staminaReduction[i])])}]},
    {id:'abilities',title:'Abilities',
      paragraphs:['An ability is an action. Only learned abilities that suit the equipped weapon are shown; a learned ability that cannot be used right now stays visible with the reason. Every combatant, including the opponent, follows the same prerequisites. Spending Momentum never guarantees a hit, and a technique that misses still spends its Momentum.'],
      tables:[{caption:'Novice techniques',columns:['Technique','Weapon','Effect','Momentum'],
        rows:Object.values(ABILITIES).map(a=>[a.label,a.id==='steady_shot'?'Revolver or rifle (Pistols or Rifles I)':a.compatibleFamilies.map(f=>FAMILY_LABEL[f]??f).join(', ')+(a.compatibleHeavy?', heavy weapons':''),a.effect,a.momentumCost])}]},
    {id:'momentum',title:'Momentum',
      paragraphs:[
        `Momentum starts at ${MOMENTUM.start}, is capped at ${MOMENTUM.cap}, belongs to one encounter and resets afterwards. It does not decay.`,
        `Gains: a meaningful standard strike +${MOMENTUM.strike} (a real defended hit counts); a Guard that actually reduces a hit +${MOMENTUM.guard}; a move that actually avoids the committed attack +${MOMENTUM.move}. Misses, ineffective Guard, irrelevant movement, Use, Recover, Withdraw and ordinary contextual actions earn nothing. At most one award per action. Techniques never refund their cost.`],
      tables:[]},
    {id:'protection',title:'Protection, Guard and Movement',
      paragraphs:[
        'Armour gives flat protection against one damage type: blunt, sharp or ballistic. Penetration reduces the matching protection down to zero; extra penetration adds no damage and does not bypass Guard. Armour applies first, then any active Guard. Final damage is rounded once and may be zero.',
        `Protection scales with condition. Each point of damage an item actually absorbs costs ${ARMOUR_WEAR_PER_ABSORBED_POINT} durability. Misses, other zones and Guard cause no armour wear. Broken armour protects nothing.`,
        `Cover applies to ranged attacks only: incoming ranged attacks lose ${COVER_ACCURACY_PP.incomingRanged} percentage points, and your own ranged attacks from cover lose ${COVER_ACCURACY_PP.outgoingRanged}. Melee is unaffected. Entering or leaving cover costs one Reposition action; attacking does not remove it.`,
        'Mobility penalties apply to movement Stamina only: base movement × clothing multiplier × (1 − boot discount) × (1 − Dexterity discount). Armour never changes action speed, accuracy, Guard, reload or Recover.'],
      tables:[
        {caption:'Coverage by equipment slot',columns:['Slot','Protects'],
          rows:Object.entries(SLOT_COVERAGE).map(([slot,zone])=>[slot,zone?String(zone):'No direct protection'])},
        {caption:'Base Guard by Defense rank',columns:['Defense','Melee','Arrow','Ballistic'],
          rows:GUARD_BASE_BY_RANK.map((g,i)=>[RANKS[i],pct(g*GUARD_PROFILE_MULTIPLIER.melee),pct(g*GUARD_PROFILE_MULTIPLIER.arrow),pct(g*GUARD_PROFILE_MULTIPLIER.ballistic)])}]},
    {id:'injuries',title:'Injuries, Bleeding and Effects',
      paragraphs:[
        'Injury eligibility uses the damage actually dealt after armour and Guard as a share of maximum Health. An eligible blow only might injure. Sharp and ballistic injuries may also bleed; ordinary blunt injuries do not.',
        `Injuries do not change the damage of the blow that caused them. The strongest effect in one zone applies; impairments do not stack. Each wound bleeds on its own and persists after the fight until treated, but the total lost in one round never exceeds ${BLEED_CAP_PER_ROUND} Health. One bandage treats one bleeding wound, the most severe first; it restores no Health and removes no injury penalty.`,
        `Functional impairments (Arms −${BALANCING_CANDIDATES.injuryImpairment.accuracy.minor}/−${BALANCING_CANDIDATES.injuryImpairment.accuracy.moderate}/−${BALANCING_CANDIDATES.injuryImpairment.accuracy.severe} pp accuracy; Torso +${BALANCING_CANDIDATES.injuryImpairment.stamina.minor*100}/+${BALANCING_CANDIDATES.injuryImpairment.stamina.moderate*100}/+${BALANCING_CANDIDATES.injuryImpairment.stamina.severe*100}% Stamina cost; Head −${BALANCING_CANDIDATES.injuryImpairment.speed.minor}/−${BALANCING_CANDIDATES.injuryImpairment.speed.moderate}/−${BALANCING_CANDIDATES.injuryImpairment.speed.severe} action speed) are balancing candidates, not approved constants.`],
      tables:[{caption:'Injury bands',columns:['Damage / max Health','Severity','Injury','Bleeding (if eligible)','Bleed per round'],
        rows:INJURY_BANDS.map(b=>[b.maxPercent===Infinity?`${b.minPercent}% or more`:`${b.minPercent}% to under ${b.maxPercent}%`,b.severity,pct(b.injuryChance),pct(b.bleedChance),`${b.bleedPerRound} Health`])}]},
    {id:'persistence',title:'Persistence and Restrictions',
      paragraphs:[
        'After a fight Health, Stamina, Composure and Fatigue stay as they are. Injuries and bleeding persist until treated. Loaded ammunition and weapon and armour condition persist, and a malfunction persists until cleared. Momentum, distance and initiative reset. Starting a fight refills nothing and repairs nothing.',
        `Combat earns Arms experience once per encounter: a base ${BALANCING_CANDIDATES.combatXp.victory} for a victory, ${BALANCING_CANDIDATES.combatXp.defeat} for a defeat and ${BALANCING_CANDIDATES.combatXp.withdrawal} for a withdrawal (provisional, pending gameplay calibration). The existing learning-difficulty curve then scales the base by your Arms level against the encounter's recommended Arms level: 150% at five or more levels below, 100% when equal, 75% five above, 50% ten above, and a permanent 25% floor from twenty above. It requires at least ${MIN_MEANINGFUL_ACTIONS} meaningful actions: dealing real Health damage, a Guard that actually reduces a hit, or a reposition that evades an attack. Practice fights award nothing.`,
        'All of it goes into the single Arms pool. Melee, Pistols, Rifles and Defense also record credit for the successful actions you actually made, wherever your equipment ends up. That credit is evidence of participation only: specialisation ranks still advance through their existing qualification requirements, and a high Arms level only makes you eligible.',
        'A defeated player in a city encounter wakes up at Home (free: bleeding stopped, 1 Health, injuries kept, then Rest restores 1 Health per minute unless a wound bleeds) or at the Clinic (immediate paid treatment: ceil(missing Health / 5) + 2 per injury coins restores Health, Stamina and Composure, clears Fatigue and treats every injury and wound). Remaining equipment condition, ammunition and malfunctions are kept. Employment, crafting and combat need at least 15% of maximum Health.',
        'The inventory stays open during a fight but cannot bypass turns: changing weapons is the same action as the Switch action. Clothing, armour and accessory changes and repairs are unavailable in combat.',
        `Fatigue limits actions as before: at ${TEST_CONFIG.fatigueAttackLock} only Reposition and Recover, at ${TEST_CONFIG.fatigueCap} only Recover.`],
      tables:[]},
    {id:'opponent-decisions',title:'How Opponents Decide',
      paragraphs:['Opponents score every action that is legal for them using thirty reusable rules in eight categories. They read the real state of both fighters, never your unsubmitted choice, and they cannot use an action the rules do not allow. Experience changes how reliably a threat is judged. There are no hidden bonuses.'],
      tables:[{caption:'Decision rules',columns:['Category','Rules','What they weigh'],
        rows:RULE_CATEGORIES.map(c=>[c,RULE_CATEGORY_COUNTS[c],NPC_RULES.filter(r=>r.category===c).map(r=>r.label).join(', ')])}]},
  ];
}
