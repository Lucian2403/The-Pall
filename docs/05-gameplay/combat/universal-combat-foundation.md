# The Pall — Universal Combat Foundation

**Decision record — 2026-12-24, with approved corrections (Addenda A, B and C, 2026-12-28 and 2026-12-29). Design scope closed. Implementation: see [implementation notes](universal-combat-foundation-implementation.md).**

> **Addendum A (section 13A) supersedes any earlier text in this record that it contradicts**: withdrawal, evasive repositioning/cancellation, bleeding cap, cover, malfunction restrictions, bandages, combat experience and defeat recovery. **Addendum B (section 13B) supersedes Addendum A where it differs**: the experience amounts and the learning-difficulty scaling, specialisation progression, and the malfunction check on automatic misses. **Addendum C (section 13C) supersedes the Clinic details of A3** and adds Home Rest Health regeneration and the minimum Health to begin work, crafting or combat.

This consolidates the December universal-combat discussions and the final four approved subjects (injuries, initiative, contextual NPC behaviour, settlement). It is the controlling combat design wherever it expressly supersedes the October proposals or browser v0.5.1 behaviour. Existing approved mechanics, onboarding outcomes, character/equipment/economy contracts and UI are retained where not changed here. Existing implementation is not proof that a newly approved rule is implemented.

Status convention: **Approved** means agreed design; **Provisional** means a discussed example or balance candidate, not permission to finalize the number; **Unresolved** means not agreed and must not be silently completed as part of this record. Future concepts are excluded from this milestone. The agreed scope is universal foundation, then Warehouse Watch as first repeatable consumer. No additional combat system expansion.

## 1. Shared actors, state and data — Approved

- A combatant definition contains attributes, skills, maximum resources, anatomy, available equipment, abilities and (where applicable) NPC behavioural profile. Runtime state is separate: current Health, Stamina, Composure, fatigue, injuries, Momentum, equipped weapon, loaded ammunition, position and committed action; existing relevant conditions remain applicable.
- Player state comes from the persistent character; NPCs use templates. Player and NPC follow the same eligibility, resource, timing, accuracy, protection, damage, injury, equipment and effect rules. No engine branches by character name, encounter identity or origin; no hidden NPC bonuses or player-level scaling.
- NPC templates may have controlled variation; generated properties must remain stable across refresh. Named authored characters retain their authored definitions.
- Distinguish base, effective and current values. A temporary condition changes effective values without overwriting permanent attributes. A treatment that restores a Health ceiling does not necessarily restore current Health.
- Shared anatomy profiles determine valid target zones and descriptions. Human anatomy, animal anatomy and possible future nonhuman/mechanical anatomy are data, not special-case combat engines. Do not assume a human anatomy for an unknown actor.
- Extend the existing equipment/item system rather than creating a second weapon catalogue. Weapon profiles supply damage type/range, accuracy, reach, Stamina expense, action speed, ammunition/capacity if applicable and compatible specialization. Quality, condition and actual components affect effective performance through shared data.
- Preserve the existing one-action turn structure, standard action families (Attack, Guard, Move/Reposition, Use, Recover, Withdraw), honest enemy intent, meaningful contextual actions, genuine nonlethal outcomes and retreat, and approved origin/clinic outcomes. Standard actions spend zero Momentum; their other real costs still apply. Terrain and contextual actions require actual available objects/positions; ordinary movement does not require Momentum.
- Keep melee more common than firearms through actual setting, range, enclosed surroundings, weapon handling, ammunition availability and economics, not an arbitrary firearm penalty. Discussed families include knives/daggers, batons/clubs, swords, axes/hammers, revolvers, rifles, scatterguns, bows and lore-specific ranged weapons; mentioning a family does not create an approved catalogue item.

## 2. Distance, attack eligibility and accuracy — Approved

Four relative distances: **Contact, Close, Near, Far**. No tactical grid or new movement-speed statistic is authorized. Use the approved reach matrix:

| Weapon family | Contact | Close | Near | Far |
| --- | --- | --- | --- | --- |
| Dagger | Best | Optimal | None | None |
| Sword | Optimal | Best | None | None |
| Revolver | Reduced | Optimal | Best | Reduced |
| Rifle | None | Reduced | Optimal | Best |
| Axes / hammers | None | Optimal | Best | None |
| Bow | None | Reduced | Optimal | Best |

Best = 0 percentage points (pp); Optimal = −10 pp; Reduced = −25 pp; None = unavailable. Best does not grant a positive distance bonus. No roll for impossible reach. Other weapon-family rows were not numerically agreed here; do not extrapolate a baton/scattergun profile from this table without establishing its actual item data.

One shared Health pool, exactly three ordinary human aim zones:

| Zone | Accuracy modifier |
| --- | ---: |
| Torso | 0 pp |
| Arms | −15 pp |
| Head | −30 pp |

Arms replaces the former Limbs target. No human leg targeting or ordinary targeted leg injuries. Nonhuman profiles use their own applicable anatomy. Aimed Head is not an automatic critical, wound or execution.

For a legal attack: hit chance = clamp(5%, 95%, effective weapon accuracy − applicable distance penalty − aim penalty − applicable condition penalties + applicable bonuses). All accuracy adjustments are percentage points. Use the actual current state at resolution, not an outdated selection-time preview. Existing legitimate cover/movement/Focus effects may apply without counting the same impairment twice. One normal contact check; weapon reliability and injury/bleeding checks are distinct conditional events, not extra accuracy rolls. The 5% floor does not authorize an illegal attack. No hidden Arms-major accuracy formula from an older proposal is approved by this record. The earlier blanket restriction on positive bonuses is superseded by approved mastery/abilities and applicable equipment/consumable effects.

Example (illustrative weapon values only): a revolver with 65% effective accuracy at Near aimed at Arms has 50% before other modifiers; with rank III mastery (+5 pp), 55% if mastery is not already included in the effective accuracy. At Close with the same rank, 45%. Never add the same mastery twice.

## 3. Mastery and attributes — Approved

Correct weapon specialization only; not unrelated actions. Current skill catalogue remains authoritative (Melee, Pistols, Rifles, Defense; no reinstatement of retired Scatterguns specialization).

| Weapon specialization rank | Accuracy bonus vs rank I | Action speed bonus vs rank I | Weapon attack Stamina reduction |
| --- | ---: | ---: | ---: |
| I | 0 pp | 0 | 0% |
| II | +2 pp | +1 | 0% |
| III | +5 pp | +2 | 0% |
| IV | +7 pp | +3 | 20% |
| V | +10 pp | +4 | 40% |

Bonuses are totals relative to rank I, not sums of preceding table rows. The weapon attack modifiers also apply to compatible abilities. No additional attacks from speed. Untrained characters can perform ordinary attacks; the table does not create a separately approved untrained handling penalty.

Core attributes STR, DEX, INT, RES start at 5 and cap at 15. Each weapon uses one relevant primary handling attribute (STR for force-driven weapons such as hammers, axes and heavy swords; DEX for coordination-driven weapons such as daggers, revolvers and light swords). No simultaneous STR and DEX weapon-cost discount.

- Weapon Stamina discount = 1% per relevant attribute point above 5, max 10%. Apply multiplicatively with the mastery discount: attack STA = base applicable attack STA × (1 − mastery discount) × (1 − relevant attribute discount). At maximum, 0.60 × 0.90 = 0.54 of original cost (46% reduction).
- STR damage bonus = 2% per point above 5, max 20%, for physically powered weapon attacks where applicable. DEX does not add raw damage. Firearm raw damage receives neither STR nor DEX damage bonuses. A bow may use STR when its defined profile calls for physically powered damage.
- DEX movement Stamina discount = 1.5% per point above 5, max 15%, separate from weapon handling. STR does not discount movement. DEX does not provide a new initiative/movement-speed statistic.
- Preserve decimal precision across multipliers; do not round each modifier. Exact internal precision and final resource display rounding are unresolved. Damage is rounded once at the end of its mitigation pipeline.

Example: a 10 STA compatible attack, rank V and handling attribute 15, costs 5.4 STA before other legitimate conditions. A 20 damage physically powered attack at STR 15 has 24 damage before other applicable modifiers; a firearm does not receive that bonus.

## 4. Actions, abilities and effects — Approved

One chosen action per actor per round. Shared abilities/effects can come from learned specialization, compatible weapons, actual equipment, anatomy and consumables. No separate implementation for the same ability per NPC. An ability is an action; an effect defines its magnitude, duration, stacking and removal. Same consumable effect may refresh duration; stronger injury replaces weaker overlapping impairment; bleeding accumulation is bounded. Distinct effects may coexist without duplicate penalties for one impairment.

Standard attacks and existing Focused Stance are universal (no specialization prerequisite). Defensive Stance is a separate ability from ordinary Guard, unlocked by Defense I; it provides protection, with exact effect/cost not established in this discussion. Do not substitute Guard's percentage for Defensive Stance or invent its cost. Preserve existing Focused Stance behaviour pending the actual implementation reconciliation.

| Novice learned technique | Unlock and compatible weapon | Agreed effect | Momentum |
| --- | --- | --- | ---: |
| Quick Cut | Melee I; dagger | Ordinary damage; +20 pp accuracy when aiming at Arms | 20 |
| Heavy Blow | Melee I; baton/club | +25% damage | 20 |
| Thrust | Melee I; sword | Faster attack, same damage | 20 |
| Crushing Blow | Melee I; heavy weapon | Completely bypass Guard, not armour | 30 |
| Steady Shot | Pistols I or Rifles I matching equipped weapon | Ordinary damage; +20 pp accuracy for Arms or Head | 30 |

Only compatible learned techniques with sufficient resources, legal reach/target and physical ability to execute are eligible. One action, no individual novice ability cooldowns. NPCs follow exactly the same prerequisites. An untrained NPC cannot use a learned technique merely because it has Momentum. Thrust's exact speed increase is provisional (6→10 was an example). Other costs not specified by the table are not new locks. No automatic successful hit from spending Momentum.

Existing Momentum configuration retained: starts 0, capped 100, encounter-local, no passive decay, resets at settlement. Meaningful standard strike +10 (actual impact/pressure, including a real defended hit); Guard that actually mitigates +8; move that actually avoids the precommitted attack +5. Misses, ineffective Guard, irrelevant movement, Use/Recover/Withdraw and ordinary contextual actions do not earn it. Techniques do not refund their own cost. At most one qualifying award per selected action; no idle farming. Cost checked against existing Momentum, not a future hit; a begun technique that misses still spends it. Preserve the existing shared cancellation/charge contract; any unresolved cost timing on cancellation before execution must be reconciled rather than invented.

## 5. Equipment actions, ammunition and firearm malfunction — Approved

- Switching weapons is one standard action, zero Momentum. Inventory Equip and existing Use menu must submit the same authoritative action. Inventory remains accessible during combat but cannot bypass turns. Outside combat, switching is immediate.
- Switch preserves each weapon instance's loaded ammo, condition and malfunction, and actor Momentum/conditions. Reload is one standard action; changing ammo type also takes one reload action. Use a consumable in one standard action. Clothing/armour/accessory changes and repairs are unavailable during combat.
- Loaded ammunition belongs to the weapon instance, separate from reserve inventory. A normal fired shot uses a cartridge on hit or miss. Reload transfers actual compatible inventory ammunition up to available capacity, including partial reloads when supply is insufficient. Empty weapons cannot fire. Ammo persists across fights; no automatic refill. Initial foundation reloads available capacity in one action. Exact weapon capacities/ammo catalogues remain item data.
- Weapon condition affects melee damage and firearm reliability differently. One universal firearm malfunction, no categories.

| Melee condition | Damage penalty |
| --- | ---: |
| 100% | 0% |
| 75% | 10% |
| 50% | 25% |
| 25% | 40% |
| 0% | Unusable |

Linear interpolation between the agreed usable thresholds. The precise damage curve below 25% and above zero was not agreed. For an otherwise 20-damage melee weapon: 20, 18, 15 and 12 at the four usable anchor points. No new penalty invented below the last anchor.

| Firearm condition | Additional malfunction chance |
| --- | ---: |
| 100% | 0 pp |
| 75% | +3 pp |
| 50% | +8 pp |
| 25% | +15 pp |
| 10% | +15 pp |
| 0% | Unusable |

Interpolate agreed usable anchors, cap additional chance at 15 pp; do not infer a separate failure category. Raw firearm damage is unchanged by condition. Combine existing component/weapon base reliability and condition modifier into one reliability check, not independent failure rolls. A malfunctioned shot spends the action and does not discharge a projectile. Clear Malfunction is a standard one-action, zero-Momentum operation available at any rank, 100% successful; clears the malfunction and removes the affected cartridge. Does not fire, reload or restore durability. Malfunction persists through switching and encounters until cleared. NPC parity.

Weapon wear rates discussed but **provisional**, per 100 maximum durability: melee miss 0.05, contact 0.20 (even if fully absorbed), firearm discharge 0.25, bow release 0.15; no switching/reload wear. Material, quality and component contribution must be reconciled with existing wear rules, without double-charging. Do not install these as locked numbers. Existing precision-component reliability/wear audit remains a provisional item reference.

## 6. Protection, armour durability and movement — Approved

Flat protection by matching damage type: blunt, sharp, ballistic. Do not treat armour as a universal percentage reduction. Flat penetration reduces matching effective protection to minimum zero; excess penetration does not add damage and does not bypass Guard. Sources may be weapon, ammunition or ability. Apply armour first, then relevant active Guard. Crushing Blow bypasses Guard only. Zero final damage is legal; no mandatory 1 damage. Round final damage once.

One equipped item per existing inventory slot; no layered armour, overlapping protection, new slots or conventional shields.

| Existing slot | Ordinary human combat coverage |
| --- | --- |
| Head | Head |
| Body | Torso |
| Hands (gloves) | Arms |
| Feet | No direct protection; boots may affect movement |
| Face, Filter, Back, Bag, Accessories | No ordinary combat protection |

No conventional shield mechanics in this scope. Reinforced coats and iron/steel-plated clothing can provide significantly better ballistic protection in the same Body slot with cost/weight/movement tradeoffs. No protection from boots against an ordinary human aimed attack. Other environmental equipment effects are not removed.

Armour effective protection = defined full-condition protection × condition fraction. Durability loss = 0.2 durability points × damage actually absorbed by that item after penetration. Wear only the affected protective item on a real absorption; misses, other zones and Guard's own mitigation do not cause armour wear. Broken equipped armour provides no protection. Repair restores condition. If condition is below 1% of maximum durability, set durability to zero.

Example: 100-max-durability helmet with 10 blunt protection struck for 20 blunt damage without penetration, loses 2 durability on first impact and ends at 98%. Repeated identical impacts (with declining absorption) leave approximately 94.1% after 3, 81.7% after 10, 66.8% after 20 and 54.5% after 30. This is an illustrative helmet, not an item grant.

Guard uses the actor's round action; distinct from Defensive Stance. Ordinary Guard mitigation:

| Defense rank | Base Guard |
| --- | ---: |
| Untrained | 30% |
| I | 35% |
| II | 40% |
| III | 45% |
| IV | 50% |
| V | 55% |

Apply a multiplier to the Guard percentage depending on attack profile: blunt/sharp melee 100%, arrow 50%, ballistic 25%. An arrow profile need not introduce a new armour-protection category. Guard is not armour and does not guarantee immunity from status or other threats.

Example: 20 damage remaining after armour, untrained Guard leaves 14 melee / 17 arrow / 18.5 ballistic before final rounding; Defense V leaves 9 / 14.5 / 17.25.

Mobility penalties apply **only to movement Stamina** (reposition, approach, increase distance, cover, withdraw), not action speed, distance, accuracy, attack, Guard, reload, Recover or withdrawal success. Agreed movement-cost intent using base 5 STA:

| Body clothing example | Movement cost multiplier | Example STA |
| --- | ---: | ---: |
| Worker/leather | 1.0 | 5 |
| Reinforced | 1.2 | 6 |
| Iron plated | 1.6 | 8 |
| Steel plated | 2.0 | 10 |

These multipliers express the agreed example costs (corrected from earlier inconsistent percentage labels); they are not a mandate to create specific new items. Apply actual applicable boot discount and DEX movement discount multiplicatively: movement STA = base movement STA × applicable clothing multiplier × (1 − boot discount) × (1 − DEX movement discount). A 15% boot discount was illustrative, not a locked universal boot value. Steel example with DEX 15 and hypothetical 15% boots: 10 × .85 × .85 = 7.225 STA. Do not double-charge encumbrance.

Protection catalogue examples only, NOT locked item data:

| Clothing | Blunt | Sharp | Ballistic |
| --- | ---: | ---: | ---: |
| Worker | 0 | 0 | 0 |
| Leather | 2 | 3 | 0 |
| Reinforced | 3 | 5 | 2 |
| Iron plated | 5 | 7 | 8 |
| Steel plated | 6 | 9 | 12 |

## 7. Injuries and bleeding — Approved (remaining point 1)

One Health pool. Calculate injury eligibility from actual post-protection, post-Guard Health damage as a percentage of the target's maximum Health (not remaining Health). An eligible injury is probabilistic rather than an automatic wound or extra arbitrary damage roll. Use the agreed table:

| Actual damage / max Health | Severity if injury occurs | Injury probability | Bleeding chance conditional on injury and eligible damage profile | Bleed damage per round if bleeding occurs |
| --- | --- | ---: | ---: | ---: |
| Below 10% | None | 0% | 0% | 0 |
| 10% to below 20% | Minor | 8% | 5% | 2 HP |
| 20% to below 30% | Moderate | 15% | 10% | 4 HP |
| 30% to below 50% | Severe | 20% | 15% | 6 HP |
| 50% or greater | Severe | 30% | 20% | 6 HP |

Separate conditional bleeding check only after an injury and only if the attack profile permits it. Sharp and ballistic may qualify; ordinary blunt does not cause external bleeding by default. Combined probabilities for eligible profiles: 0.4%, 1.5%, 3%, 6% respectively. Injury rolls do not change the original impact's damage. Preserve genuine wound/medical treatment rules; no fabricated tutorial injury, no separate body-part HP. Same-zone overlapping impairment uses the strongest effect; no infinite penalty stacking. Bleeding accumulation bounded, with exact cap/timing/removal still unresolved beyond existing treatment mechanics. Bleeding persists after encounter until treated; outside-combat timing is not newly specified.

Discussed functional impairment values **not independently confirmed**:
- Arms: minor/moderate/severe −5/−10/−20 pp accuracy.
- Torso: +5/+10/+20% Stamina cost.
- Head: −1/−2/−3 action speed.
These are retained as candidates, not silently promoted. Applicable injury penalties may affect speed, never additional turns. Health-ceiling reductions, exact injury recovery rates and treatment mapping must follow existing approved character/medical rules; no new numerical severity-to-ceiling formula approved here.

Example: a target with max 50 HP takes 12 actual sharp damage: 24%, moderate injury chance 15%; if injury occurs and the attack profile permits bleeding, 10% conditional chance of 4 HP per round (1.5% overall). A target with the same max HP and 4 actual damage cannot acquire an injury from this hit.

## 8. Initiative and resolution — Approved (remaining point 2)

- Guard establishes protection before offensive resolution regardless of action speed, using the actor's one action. Other committed actions resolve in descending effective action speed. Equal timing resolves randomly with equal probability, not a fixed player advantage.
- Action speed depends on the selected action and applicable mastery, ability and injury modifiers; damage, action speed and Stamina are independent. No separate opening initiative roll or attribute-speed formula. No separate movement speed statistic.
- **Weapon readiness was explicitly rejected.** The equipped weapon is considered ready at combat start. Opening round follows the same rules as later rounds; initial distance may reflect actual encounter circumstances. No drawn/holstered state, drawing action or extra initiative mechanic.
- NPC commits before the player selects an action. Resolve the actual state when an action executes: range, accuracy, protection, damage and eligibility can change because a preceding action resolved. Ordinary damage alone does not cancel the pending attack. Actual incapacitation or a qualifying interruption can cancel it; an action whose prerequisites no longer hold cannot execute. A move that makes a previously legal attack impossible cancels that attack's execution, not a 5% roll. Do not invent new interruption categories or free reactions.
- Reposition is one action, competes in ordinary initiative, zero Momentum cost. Fixed Reposition action speed 8 was discussed after rejecting DEX-derived movement speed; numerical speed 8 remains provisional rather than a separately explicit approval. Example weapon speeds (dagger 8, sword 6, baton 5, axe 4, hammer 2, revolver 9 when loaded) were illustrative, not a final catalogue. Do not assign these to every corresponding weapon automatically.
- Preserve genuine terrain, range and precommitted intent semantics; display actual changes rather than claiming guaranteed outcomes.

Example: at Contact a dagger action with illustrative speed 8 and a loaded revolver action with speed 9 both legally attack. Revolver resolves first, dagger still executes unless the actor is incapacitated or otherwise loses eligibility. If the player instead commits Guard, protection is established before the revolver shot. No weapon draw is needed in either first-round example.

## 9. Contextual NPC behaviour — Approved (remaining point 3)

Use contextual tactical evaluation, not a fixed sequential if/else chain. Evaluate legal actions using both combatants' actual states and options. Multiple reusable decision rules contribute to each action's desirability. Profiles express experience, risk tolerance, objective and surrender tendencies; a novice may misjudge a threat a veteran recognizes. No machine learning/external AI service, no new AI progression, no cheats.

Required inputs: relative Health, Stamina, Composure, fatigue and injuries; Momentum and legally accessible abilities; equipped and alternative available weapons, ammo, condition and malfunction; range and actual weapon effectiveness; opponent protection, probable damage/hit opportunity, threat and retreat opportunities; existing encounter objective and behaviour profile. Existing surrender/withdrawal mechanics extended rather than arbitrarily replaced. Do not make any preference an unconditional priority. NPC cannot inspect the player's currently unsubmitted action; commit before player selection.

**Initial scope: 30 reusable contextual decision rules in eight categories**, approved distribution. Individual scoring coefficients and thresholds are still provisional; this is not authorization to invent 30 final numerical rules in the documentation.

| Category | Count | Discussed circumstances |
| --- | ---: | --- |
| Survival | 5 | Relative Health, injuries, defeat risk, surrender, withdrawal |
| Resource management | 4 | Stamina, Composure, fatigue, recovery opportunity |
| Distance/position | 5 | Weapon range, approach, distance, cover, escape |
| Weapon management | 4 | Ammunition, reload, malfunction, switching |
| Offensive decisions | 4 | Hit probability, damage potential, target selection, opponent protection |
| Defensive decisions | 3 | Incoming threat, Guard effectiveness, opponent capabilities |
| Momentum/abilities | 3 | Ability eligibility, offensive opportunity, opponent Momentum |
| Encounter objectives | 2 | Duty, self-preservation |
| Total | 30 | |

User-required scenario acceptance cases (preferences, not guaranteed choices):
1. Injured, low-Health NPC facing a player also near defeat can attempt a last attack instead of immediately surrendering.
2. NPC firearm malfunctioned; player Far with melee weapon: prefer safe opportunity to clear malfunction and reload if necessary, as separate actions. At Contact, switching to a usable alternative or defending may be preferable.
3. NPC has sufficient Momentum but player is outside attack reach: do not spend an offensive technique on an illegal target; consider reposition, conserve Momentum.
4. Player has enough Momentum for a dangerous eligible ability: increase NPC preference for Guard or reposition. No knowledge of the actual unsubmitted choice.

Additional discussed examples: empty player revolver and no effective alternative increases offensive pressure; low NPC Stamina against capable player increases value of Recover/defensive movement/withdrawal; substantial ballistic armour may favour an available more effective weapon. No weapon is created for an NPC by the scoring system. A Petty Thief with dagger approaches and prefers ordinary attacks, more willing to yield; a trained Hostile Intruder with revolver seeks Near distance, reloads and uses eligible Steady Shot opportunities.

Illustrative desirability values only (not coefficients):

| NPC action, malfunctioned revolver | Player Far with dagger | Player Contact with dagger |
| --- | ---: | ---: |
| Clear Malfunction | 85 | 25 |
| Switch to available baton | 20 | 80 |
| Reposition | 40 | 55 |
| Guard | 10 | 60 |

An unavailable action cannot become selectable merely because it would have scored well. Weights and detailed rule implementation remain to be balanced against these cases.

## 10. Settlement, persistent consequences and experience — Approved (remaining point 4)

| State | Settlement |
| --- | --- |
| Health, Stamina, Composure | Remaining values persist |
| Fatigue | Persists |
| Injuries | Persist until treated/recovered |
| Bleeding | Persists until treated |
| Loaded ammunition, weapon/armour condition | Remaining values persist |
| Firearm malfunction | Persists until cleared |
| Momentum | Resets to zero |
| Temporary effects | Expire/persist according to actual defined duration |
| Distance, initiative | Reset |

Existing permanent/derived character rules remain applicable. Encounter start must not refill reserves or repair equipment. Do not reset persistent conditions by changing weapons or starting a new encounter.

Meaningful combat participation earns relevant Arms experience regardless of victory, defeat or withdrawal; relevant specialization experience follows actual weapon use/defensive actions. Immediate withdrawal without meaningful participation earns no combat experience. No Arms experience for employment completion without combat, and no duplicate reward for the same combat settlement. Exact experience amounts, qualifying action thresholds and anti-farming implementation remain unresolved. Combat settlement and employment settlement are separate; apply actual results once, not a second reward from reporting the same fight.

## 11. Player-facing information and integration — Approved

- Preserve existing combat UI layout and origin/onboarding flows, inventory interaction and standard action placements. No broad UI redesign.
- A compact ability section dynamically displays learned, weapon-compatible abilities. Unlearned/incompatible abilities are hidden; learned compatible but temporarily unavailable abilities remain visible and disabled with a reason (e.g. insufficient Momentum/STA, range, ammo, injury). Update after a weapon switch actually resolves. Keep layout stable; do not add permanent empty slots for hypothetical abilities.
- Tooltips show actual effect, expense, requirements and availability. Existing action inspector shows actual current numeric combat calculation including accuracy/range/aim/mastery/condition where relevant and clear descriptions. Character/equipment panels show actual effective damage, Stamina cost, mastery and relevant equipment/protection information, with breakdowns.
- Permanent Codex documentation: Core Stats, combat/actions/initiative, weapons/ammunition, mastery, abilities, Momentum, protection, injuries and effects. Explain persistence and legitimate action restrictions. Numbers come from the same shared authoritative definitions as the engine; no independent stale UI copy or misleading hit probability. Explain cause of unavailability.
- Combat narration must describe real events and valid anatomy, no human leg hits and no fabricated wounds. Preserve existing writing constraints: literal, concrete language, no personification/metaphors or invented circumstances.

## 12. Warehouse Watch — retained approved boundary, not a new job implementation

The foundation is reusable, not a Warehouse Watch-specific combat fork. Warehouse Watch is the first repeatable consumer after the foundation is implemented. Existing job discussion remains separate; the following is recorded to preserve the agreed interface and prevent earlier provisional gear/protection numbers overriding the foundation.

Municipal Security Office; employer Captain Edmund Faust, Superintendent of Municipal Security. Cosmetic workplace assignment: Coal Storage Warehouse, Quarantine Depot, Municipal Records House, same mechanics and rewards. Employer-issued service revolver with compatible ammo, reinforced guard coat, heavy boots and Guard Baton, **no gloves**. Real inventory items with temporary municipal ownership: cannot sell/trade/retain; return on settlement/abandonment; preserve and restore replaced personal equipment. No new item subsystem. Petty Thief uses knife, Armed Thief club, Hostile Intruder revolver. Baton recommended for the first two, firearm for intruder; no artificial weapon restriction. Employer firearms are intended for threats warranting lethal force, blunt damage not guaranteed nonlethal.

| Combat outcome | Employment consequence |
| --- | --- |
| Intruder defeated/surrenders | Continue duty if physically capable |
| Intruder retreats without stealing | Continue duty |
| Guard seriously injured but property secured | Eligible for authorized early release |
| Guard defeated | Actual property loss/duty completion determine settlement |
| Guard abandons duty | Abandoned employment |

Employment pauses during combat and resumes or settles from the actual outcome. Victory is not automatic Excellent; defeat not automatic total failure. Wages for duty, Arms XP only actual meaningful combat. Authorized early release with property secured was discussed as full wage; exact settlement values remain to be established in the job's separate specification. Treatment at player's expense. No forced injury or scripted win.

Retained job design: Arms/Defense novice work, recommended Defense I, Resolve primary (canonical RES); secondary Agility/DEX label was proposed, not locked here. Both STA and COM drain with time as other jobs. Earlier size proposals 5/7/9 min, 29/35/42 coins; approved direction +2 minutes per size and +15–20% wages relative to comparable jobs, exact numbers and drain provisional. Incident allocation previously discussed: 55% uneventful, 10% Suspicious Visitor, 10% Unsecured Entrance, 10% Attempted Theft, 10% Hostile Intruder, 5% dark incident. Safe call assistance, Skilled order surrender/check with possible escalation, Risky actual confrontation. Exact incident choices, checks, inappropriate firearm use, settlement amounts and final job spec remain separate work. Procedural enemy portrait layers remain stable, context-appropriate, deterministic; no runtime AI portraits and appearance does not determine hostility/skill. Named recurring characters authored.

Approved Faust first encounter text (verbatim):
> Can you handle a weapon? I need guards for three municipal buildings. You'll be assigned to one of them. If some bastard tries to enter without permission, stop him. If you need assistance, call for it. I don't expect you to fight every drunken idiot who causes trouble. Now, move.

Faust's retained art/character description: 49, broad shoulders, grey hair, moustache, crooked nose, charcoal military municipal uniform buttoned, Russian military fur hat, brass insignia, leather gloves, NPC boots and holstered revolver. Authoritative, impatient, contemptuous, mocking, deliberate insults/vulgarity rather than every line. Former military service details not locked. Cosmetic holster in portrait does not introduce mechanical readiness.

**Warehouse balancing examples only:** baton damage 10–14, accuracy 70%, blunt, 10 STA; revolver damage 18–24, accuracy 65%, ballistic, 5 STA, capacity 6, total 12 cartridges including loaded. Petty Thief 50 HP/80 STA/65 COM, knife 8–12 sharp, 60% accuracy; Armed Thief 50 HP/90 STA/75 COM, club 14–17 blunt, 49%; Intruder 50 HP/90 STA/90 COM, revolver 18–24 ballistic, 65%, 6 rounds. Candidate all zero fatigue/Momentum, low/moderate/low Guard preference, high/moderate/low willingness to surrender respectively. Not final NPC stats. Earlier 10% coat and 5% boots protection explicitly superseded: flat coat protection; boots no direct ordinary protection.

## 13. Verification examples and acceptance criteria

The previously agreed proposal standard is 2–3 beginner and 2–3 explicitly hypothetical endgame examples. These examples exercise approved mechanics only; none creates new items, lore, abilities or thresholds.

**Beginner cases**
1. A novice dagger opponent at Near cannot execute Quick Cut regardless of Momentum. It may approach; if opposing revolver resolves before the approach, the shot uses Near accuracy. If movement resolves first, use the new range and recheck legality. Opening and later rounds use the same timing.
2. An untrained player Guards a valid incoming ordinary melee hit with 20 post-armour damage: 30% Guard leaves 14 before final rounding. Award +8 Momentum only if it actually mitigated. A miss independently of Guard earns no Guard reward.
3. A 50-max-HP target takes 12 net sharp damage: 15% moderate injury chance, conditional 10% bleed chance if profile allows. A clean hit with no injury remains possible. If bleeding occurs, persist it after combat; do not clear it on employment settlement.

**Hypothetical high-end stress tests (not established world canon)**
1. A hypothetical rank V STR-15 heavy-weapon user with 10 base attack STA spends 5.4 before other applicable conditions. Crushing Blow at 30 Momentum ignores Guard but not matching armour, still one action with normal eligibility.
2. A hypothetical rank V DEX-15 firearm user with 5 base STA spends 2.7 before other applicable conditions. A 50%-condition firearm adds 8 pp to malfunction probability, not 25% raw damage loss. Clear Malfunction costs one action and removes affected cartridge; ammo/condition/malfunction survive encounter boundaries until actual operations change them.
3. A hypothetical steel-plated fighter with DEX 15 and illustrative 15% movement-cost boots pays 7.225 STA for a base-5 movement action; armour does not slow initiative. A ranged opponent uses current distance, armour, available options and player Momentum to choose its committed action, never the unsubmitted selection.

**Implementation acceptance coverage (requirements derived from above):**
- Same action validation/resolution for NPC and player with identical state/inputs, legal anatomy, no encounter-name branching; definitions separate from runtime state; stable NPC variation.
- Every row/column in distance table and exact aim modifiers; 5–95 clamp only for legal attacks; current execution-state modifiers; rank/attribute formula boundaries and no duplicated modifiers.
- Ability compatibility, exact approved effects/costs, one action, dynamic UI and disabled reasons. Momentum gain only on qualifying results, cap/reset/no refund or idle farm.
- Flat armour/penetration then Guard, all Defense ranks and attack-type multipliers, zero damage, correct slot coverage, wear only on actual absorption, repair/broken behaviour. No leg target, armour layer or conventional shield. Clothing/boots/DEX movement STA only.
- Switch/reload/consumable one action, inventory cannot bypass; ammo per instance and partial reload; condition anchors; one reliability roll, universal malfunction clearing, persistence, NPC parity. Unresolved below-25% melee curve not asserted as agreed.
- Exact injury bands and conditional bleed probabilities/rates; ineligible damage profile cannot externally bleed by default; no injury below 10%; real wounds persist. Do not silently implement provisional impairment numbers or undefined bleeding caps as locked design.
- Guard protection first, descending effective speed and fair ties, first round identical, no readiness state, ordinary damage does not cancel actions; actual incapacitation/lost eligibility can. Recalculate legality after earlier movement.
- NPC 30-rule budget and eight-category distribution; four user-mandated scenario tests in section 9; preferences respond to player state/options, not current selection; distinguish novice and experienced profiles without cheats.
- Persistence and reset table, no refill/repair by entering or leaving combat, combat/XP settlement once, no XP from immediate unengaged withdrawal, employment outcome independent of victory; existing onboarding remains valid and no forced tutorial wound.
- Numeric UI/inspector/Codex use shared data; actual combat narration respects human Arms and valid anatomical descriptions. No UI redesign.

## 13A. Addendum A — approved corrections (2026-12-28)

Approved after the first implementation review. Where a value is marked **provisional** it is a balancing candidate. Nothing here reopens another approved decision.

### A1. Combat mechanics

- **Withdrawal.** Unavailable at Contact and Close. At Near it is probability-based (success chance **provisional**: 50%). At Far it succeeds with certainty if the combatant is still at Far when the action executes; if an earlier action this round changed the distance, the rule for the actual distance applies. A failed attempt still spends the action and its movement Stamina. Withdrawal ends the encounter as a withdrawal.
- **Evasive repositioning (replaces the earlier "cancelled before any roll" wording).** A committed attack executes even if the target has moved outside valid reach; the result is an automatic miss. It consumes the applicable Stamina, Momentum, ammunition and durability exactly as a normal attack would. No hit or injury roll is made. **Addendum B1: a ranged weapon still takes the ordinary firearm malfunction check; on a malfunction no shot is fired, so ammunition and durability are not consumed, while the committed Stamina and Momentum and the evader's rewards stand.** A successful evasion (the move that took the target out of reach) awards the mover +5 Momentum. If the attacker is incapacitated before its action executes, the action is cancelled and consumes nothing.
- **Bleeding.** Each wound's bleeding is stored individually and persists. The total taken per round is the cumulative sum capped at **12 HP**.
- **Cover.** Incoming ranged attacks lose **50** percentage points of accuracy; a combatant attacking with a ranged weapon from cover loses **15** percentage points. Melee is unaffected both ways. Entering or leaving available cover costs one Reposition action. Attacking does not remove cover. A distance Reposition leaves cover as part of that action. Cover requires an actual available object.
- **Firearm malfunction.** While a malfunction is present the weapon cannot fire, reload or change ammunition type. Switching weapons stays available. Clear Malfunction is unchanged (section 5).
- **Bandages.** One bandage treats one bleeding wound, the most severe first. It restores no Health and removes no injury penalty.
- **Equipment quality.** The existing quality system is preserved. No combat-specific quality modifiers are added now (deferred, A5).

### A2. Combat experience (provisional values; amounts and specialisation wording superseded by Addendum B2 and B3)

| Outcome | Arms experience (**provisional**, superseded by B2) |
| --- | ---: |
| Victory | 25 |
| Defeat | 10 |
| Withdrawal | 5 |
| Insufficient participation | 0 |

- Participation requires at least **two meaningful combat actions**. An action is meaningful if it dealt actual Health damage, its Guard actually mitigated a hit, or its repositioning successfully evaded a committed attack. Each selected action counts at most once.
- Specialisation credit follows the successful relevant actions taken during the encounter (Melee, Pistols or Rifles for damage dealt with a weapon of that specialisation; Defense for mitigating Guard and evasion), never the weapon held at settlement. The existing progression model stores experience per major skill only, so the Arms award is the single stored reward and specialisation credit is recorded with the settlement; no additional experience system is introduced.
- Experience is awarded once per encounter at settlement. Repeated actions do not multiply it. Practice encounters award no persistent experience.
- Comparison with employment: employment grants about 100 experience per minute of work (`employmentWorkloadXp`), so a 3–5 minute fight at 25 experience is roughly one tenth of a comparable employment minute. The rates are recorded in the implementation notes for balancing review; they are not adjusted here because the table above is the approved provisional set.

### A3. Defeat recovery

- For city encounters, a defeated player chooses between waking up at **Home** and at the **Clinic**. The set of offered destinations is defined by the encounter, not by the engine.
- **Home:** basic stabilisation: active bleeding stops and Health becomes 1, then ordinary Rest and recovery apply.
- **Clinic.** Paid, immediate treatment (the existing fee and the "Health restored" wording of A3 are superseded by C2): `ceil(missingHealth / 5) + 2 × injuryCount` coins, covering Health, Stamina and Composure to maximum, Fatigue to zero, all injuries and all bleeding. Home recovery stays free.
- Injuries (except as treated), remaining Stamina/Composure/Fatigue, equipment durability, ammunition and firearm malfunctions are preserved. Until the choice is made the character cannot start other activities.

### A4. Coexistence

An active combat, or a defeat awaiting recovery, blocks employment commands, travel, rest, rent payment, inventory changes other than the combat Switch, and starting another fight. A fight cannot start while employment, travel or rest is in progress.

### A5. Deferred, not implemented

First Aid Pack; additional combat-specific equipment quality modifiers; Danger Zone rescue and debt mechanics.

## 13B. Addendum B — approved corrections (2026-12-28)

### B1. Implementation defects

- Entering and leaving cover (`reposition` to `cover` and `leave_cover`) are accepted by the API action validator and the frontend action model, like every other action in section 13A.
- The ordinary firearm malfunction check applies to a committed ranged attack that misses automatically after evasive repositioning (A1).

### B2. Combat experience calibration (provisional, pending gameplay calibration)

| Outcome | Base Arms experience (**provisional**) |
| --- | ---: |
| Victory | 250 |
| Defeat | 100 |
| Withdrawal | 50 |
| Insufficient participation | 0 |

- The base is multiplied by the existing learning-difficulty curve (`skills-progression.md`, "Learning difficulty") using the character's Arms level against the **encounter's recommended Arms level**: 150% at five or more levels below, 100% when equal, 75% five above, 50% ten above, and the **permanent 25% floor** from twenty levels above. This is the same function employment uses; no other reduction is added.
- Each encounter template carries its recommended Arms level (**provisional**; default 5 as for novice employment, veteran opponents 10).
- The minimum of two meaningful actions, award exactly once at settlement, and the exclusion of practice encounters are unchanged (A2).

### B3. Specialisation progression (existing architecture retained)

- One Arms experience pool. There are no specialisation experience pools and no new progression system.
- The encounter records participation credit for Melee, Pistols, Rifles and Defense from the successful actions actually taken (A2), only when overall participation is meaningful and the encounter is not practice. The credit is evidence of relevant practice, not experience and not a rank.
- Specialisation ranks advance sequentially through their existing qualification requirements (`skills-progression.md`, "Ordinary specialization rank qualification"). Reaching a Major Skill level establishes eligibility only; combat never advances a rank automatically.

## 13C. Addendum C — approved character recovery rules (2026-12-29)

Supersedes the Clinic details of A3 (the fee and what treatment restores). Home stabilisation is unchanged. Nothing here changes onboarding, which keeps its fixed 10-coin clinic.

### C1. Home recovery

- After a combat defeat, Home stabilisation is **free**: active bleeding stops and Health becomes 1. Existing injuries remain.
- **Home Rest** also restores Health at **1 Health per minute**, inside the existing Rest activity. Whole minutes only, counted from the start of the Rest run, exactly however often the run is read. Health never exceeds maximum Health.
- **Active bleeding prevents Health regeneration** (Rest still restores Stamina, Composure and Fatigue as before).
- Rest lasts until Stamina, Composure and Fatigue are restored **and** Health is full (no Health time is added while a wound bleeds). Stopping Rest keeps the Health earned so far.
- Stamina, Composure and Fatigue recovery are unchanged. Health regenerates only in Home Rest, never in other contexts.

### C2. Clinic treatment

- Paid, **immediate** treatment through the Clinic option of the defeat recovery. It restores Health to maximum, Stamina to maximum, Composure to maximum, Fatigue to zero, treats all injuries and stops all bleeding. Stress is not part of it.
- **Price: `ceil(missingHealth / 5) + 2 × injuryCount`** coins. Every benefit above is included in that price; nothing else is charged.
- The server computes and displays the price before confirmation (from saved Health and injuries). The confirmation carries the price that was shown; a different price is refused and never charged.
- Payment and treatment are one transaction. A repeated or concurrent request cannot charge twice or treat twice.
- A character who cannot afford treatment keeps free Home recovery.

### C3. Minimum Health

- Employment, crafting and combat require at least **15% of maximum Health**, rounded up (50 maximum requires 8).
- Enforced by one shared server-side check (`healthEligibility`); the interface shows the restriction and its reason. Employment is checked when work starts, combat when an encounter starts; crafting will use the same check when it exists.
- It does **not** apply to travelling, trading, dialogue, inventory management or resting.

### C4. Seek Treatment at the Clinic (approved 2026-12-29)

- Ordinary medical treatment is also available **independently of combat defeat**: a **Seek Treatment** interaction in the Clinic scene, beside the existing employment interaction ("Ask for work", unchanged).
- It is the same treatment, the same price rule and the same transaction as C2. The confirmation lists the benefits (Health, Stamina and Composure to maximum; Fatigue cleared; injuries treated; bleeding stopped; **Stress is not affected**) and the server-calculated price before payment.
- Available only at the Clinic (not travelling), with no running Rest or job and no active combat. If there is nothing to treat (full Health, no injuries, no bleeding) it is refused and charges nothing.
- Insufficient funds (402) and a changed price (409) change no character state; Home Rest stays free. A repeated request (same request id) returns the saved answer; a new request after treatment finds nothing to treat. Concurrent requests charge once.

### C5. Live Health

- Health changed by Home Rest appears in the HUD, Character Sheet and activity interfaces **without a page refresh**. The server stays authoritative (1 Health per minute, maximum cap, none while bleeding); the shared status snapshot carries the saved Health and the next regeneration instant, and the existing deadline-based refresh reads it at that instant. No second timer and no polling while nothing is resting.

### C6. Clinic presentation (approved 2026-12-29)

- Three states in the Clinic scene. **Initial:** *Seek Treatment* and *Ask for Work*. **Assessment:** a dedicated *Medical Treatment* panel; the employment interaction is hidden while treatment is considered. **Completion:** a compact receipt. *Return to Conversation* (and cancelling) returns to the initial interaction; nothing is charged or changed by cancelling.
- The assessment is a Condition / After Treatment table of Health, Stamina, Composure, Fatigue, injuries and bleeding, built from the saved condition the server returns (never illustrative values), a separate *Treatment Fee* with *Available Funds* beneath it, and a note that Stress is unaffected. Conditions that need nothing read *No change*.
- The receipt lists only what actually changed (from the saved condition before and after the single transaction) and the coins paid. It contains no NPC dialogue.
- Colour: muted brown for secondary information, desaturated green for improvements, restrained red for injuries, bleeding and insufficient funds. Existing icons are used where they exist (Health, Stamina, Fatigue, coins); Composure, injuries and bleeding have none and show an empty slot.
- **Coins sound.** A successful **paid** treatment plays the existing coin sound (`playCoinTransactionSfx`, the same one used for other confirmed payments) once, only after the server confirms it. It does not play on click, cancellation, a failed or refused request, insufficient funds, a zero-cost treatment, a refresh or reconnect (a page load never plays it), or a repeated request id. Global mute and volume apply because it uses the shared audio path; no new asset.

### C7. Injuries & Wounds on the Character Sheet (approved 2026-12-29)

- The Free Play Character Sheet shows an **Injuries & Wounds** section to the right of the condition statistics on wide screens, beneath them on narrow ones.
- It lists each persistent injury (body part, severity, and the existing functional penalty that applies in combat) and each bleeding wound with its Health loss per round, plus the capped total (A1: never more than 12 per round) and the reminder that Health does not regenerate while bleeding. Healthy characters see "No active injuries or bleeding."
- Injuries stay until successfully treated; Home Rest never removes them. The data is the saved wound state, carried on the shared status snapshot, so treatment or a new wound changes the section on the next synchronisation (on focus, at an activity deadline, or when the page loads); no new mechanic, state or migration. Penalty values are the existing provisional balancing candidates.

## 14. Boundary register: unresolved / provisional / future / superseded

**Provisional or unresolved, not silently finalized:** base weapon/action speeds, fixed Reposition speed 8, Thrust timing increment, Defensive Stance exact effect/cost, weapon catalogue damage/accuracy/STA/ammo stats and wear rates, baton/scattergun range rows, below-25% melee damage curve, decimal precision, outside-combat bleeding ticking and treatment details (the 12 HP per-round cap is approved, A1), discussed functional injury penalties, precise Health ceiling/recovery mapping, contextual NPC rule weights/thresholds, XP amounts (values in A2 are provisional, recalibrated in B2), Warehouse job settlement numbers/choices/gear/enemy balance. Use existing resource/recovery, Focus, cover, medical, and component rules wherever unchanged; do not copy old candidate formulas into new locks. Existing stamina/fatigue model and exhaustion gating remain the baseline unless explicitly reconciled: current v0.5.1 test values (attack 10 STA default, Guard 15, Move 5, Use 2, Recover 20/10 exhausted, mental recover 12, low reserve 20, fatigue growth/recovery and Focused Stance values) are prototype reference, not universal new locked item values. No duplicate component wear/reliability roll.

**Future only:** Rapid Reload mastery (highest rank matching Pistols/Rifles; proposed 35 Momentum, reload then one normal shot in the same action, slower than normal shot, actual ammo, ordinary hit/damage, NPC parity). Shared ability/effect representation can support combined actions but this is not a novice ability or current catalogue requirement. Speculative Dune-like aura shielding using Pall-zone resources is a future mid/endgame technology concept, not a conventional shield or approved current mechanic. Mechanical anatomy is hypothetical capability, not a new enemy catalogue.

**Explicitly superseded:** human Limbs/leg target and old head/limb penalties; earlier three-distance/contact-only prototype and speculative range tables; independent readiness/draw/starting initiative and DEX movement-speed formula; earlier Guard values and blanket mitigation, layered armour, overlapping slots and boot protection; shield equip/remove combat action; percentage coat armour; separate malfunction categories; old candidate injury determinism/bleeding values; older proposed accuracy/Arms bonus formulas where inconsistent with this record; previous suggestions restricting positive bonuses to items alone; automatic ammo refill, if present in any prototype; any assumption of forced victory/defeat employment outcome. Older documents remain historical explanations or existing implementation references, not competing instructions on these points.

## References

[Combat index](README.md), [October foundation](approved-combat-foundation.md), [initiative](initiative-and-intent-proposal.md), [standard actions](standard-action-menu-proposal.md), [Momentum](momentum-generation-and-spending-proposal.md), [enemy Momentum](enemy-momentum-and-techniques-proposal.md), [enemy AI](enemy-ai-decision-system-proposal.md), [damage and protection](damage-protection-injuries-proposal.md), [accuracy and aiming](hit-chance-aiming-and-skills-proposal.md), [resources](stamina-fatigue-composure-stress-focus-proposal.md), [wounds and care](wounds-bleeding-incapacitation-treatment-proposal.md), [narrative hit locations — prior implementation](hit-locations.md), [browser v0.5.1](browser-slice-v0-5-1-retreat-fix.md), [character rules](../../01-player/character-system.md), [skill progression](../../01-player/skills-progression.md), [character creation](../../01-player/character-creation.md), [equipment system](../../04-equipment/core/equipment-system.md), [precision mechanisms](../../03-resources/catalogue/precision-mechanisms-audit.md), [clinic policy](../onboarding/shared-clinic-examination-policy.md).

Documentation only. No gameplay code, database, catalogue, asset, prototype, onboarding or employment implementation was changed by this decision record.
