# Character System

## Core attributes

- **STR — Strength:** physical potential, carrying, heavy jobs/equipment, melee and heavy-tool training.
- **DEX — Dexterity:** coordination, firearms, movement, locks and delicate technical work.
- **INT — Intellect:** learning and reasoning, research, medicine, chemistry, engineering and investigation.
- **RES — Resolve:** endurance under strain, mental resilience and difficult training.

Initial target: STR 5 / DEX 5 / INT 5 / RES 5.

## Progression rule

Attribute → unlocks training/opportunity → training improves skill → skill improves performance.

Attributes should not automatically turn into large combat bonuses.

## Health

New characters begin with **50 maximum Health**.

Long-term natural progression may approach **100**, but 100 should be exceptional.

Injuries can lower the effective Health Ceiling. Example: a character with base maximum 65 and a broken limb may temporarily be limited to 55/55, alongside limb-specific penalties.

## Physical state

- **Stamina:** spendable physical reserve.
- **Fatigue:** harmful state created by overexertion, especially when acting at low or zero Stamina.

## Mental state

- **Composure:** spendable mental reserve.
- **Stress:** harmful state created by mental overload, danger and acting at low or zero Composure.

## Stamina and Composure maximums — approved (2026-12-01)

Maximum Stamina and maximum Composure are each 100. These are fixed resource ceilings, not pools that automatically increase with attributes or skill progression. Progression can improve efficiency through the existing character, skill, equipment and preparation rules. Exact initial current values, Fatigue and Stress bounds, depletion, recovery and migration of existing character saves are separate design decisions; this approval does not reset existing characters or authorize runtime changes.

## Overexertion thresholds — approved (2026-12-01)

| Corresponding reserve | Consequence during qualifying exertion |
| --- | --- |
| 21–100 | Normal exertion |
| 1–20 | Gradual accumulation of Fatigue (physical) or Stress (mental) |
| 0 | Accelerated accumulation during continued exertion |

The action crossing the threshold of 20 can trigger accumulation. Low or zero reserves alone do not generate Fatigue or Stress while idle. Ordinary employment and eligible basic survival actions remain possible at zero reserve through overexertion; zero does not automatically cause injury, job failure or a universal action lock. Existing combat-specific eligibility and genuine incapacitation rules remain applicable. Exact accumulation rates, condition penalties, recovery rates and action-specific limits remain undecided. No runtime change authorized.

## Fatigue and Stress severity — approved (2026-12-01)

Both Fatigue and Stress range from 0 to 100. Higher values are detrimental.

| Value | Severity |
| --- | --- |
| 0 | No impairment from this condition |
| 1–25 | Mild |
| 26–50 | Moderate |
| 51–75 | Severe |
| 76–100 | Critical |

Fatigue primarily impairs physical performance; Stress primarily impairs mental performance. Both negatively influence derived Focus. Exact penalties, accumulation rates and recovery rates remain separate design decisions. Severity labels do not introduce automatic incapacitation or damage. No runtime changes authorized.

## Fatigue and Stress accumulation — approved initial tuning (2026-12-01)

For continuous qualifying exertion, accumulate the corresponding harmful condition according to the current reserve:

| Stamina or Composure | Fatigue or Stress per minute |
| --- | ---: |
| 21–100 | 0 |
| 1–20 | 2 |
| 0 | 5 |

Apply elapsed-time accounting only to actual qualifying exertion in each reserve band, not idle time or breaks. Immediate interaction-based Stamina/Composure costs also trigger immediate Fatigue/Stress accumulation when the relevant threshold is reached or crossed or the character continues exertion at depleted reserves. Apply these costs upon committing the action, not per minute of waiting. Do not count the same exertion twice. Combat retains its action-based accumulation model. Owner approved proportional immediate accumulation: calculate the harmful condition from the amount of qualifying exertion in the low/depleted reserve bands rather than a flat penalty per interaction. Larger exertion in these bands should have greater consequences; splitting an equivalent cost across interactions should not reduce the accumulated condition. **Approved initial immediate-action coefficients (2026-12-01):** no accumulation for reserve spent above 20; +0.25 Fatigue/Stress per point spent within the remaining 0–20 reserve band; +0.50 per point of qualifying exertion beyond the available reserve at zero. Allocate the action cost across the bands, clamp the remaining reserve at zero, and cap Fatigue/Stress at 100. Example: a 20-Stamina action from 10 Stamina incurs 10 × 0.25 + 10 × 0.50 = 7.5 Fatigue. An action ending exactly at 20 without spending any reserve below that boundary has zero proportional accumulation under this calculation. Preserve fractional accumulation rather than rounding each action independently; storage/display precision and reconciliation with combat-specific threshold rules remain architecture/design questions. These are initial tuning values for immediate interactions, not authority to alter existing combat or runtime behavior. The earlier illustrative flat +2/+5 per interaction values are not approved; no numerical combat tuning is inferred from the continuous rates.

## Condition penalty progression — approved (2026-12-01)

Fatigue and Stress penalties increase gradually with the condition value rather than jumping at severity-band boundaries. Severity labels are informational, not discrete performance modifiers. **Owner-approved initial penalties (2026-12-01):** Fatigue increases physical work duration and relevant avoidable ordinary incident risk; Stress increases mental work duration and relevant avoidable ordinary incident risk. Both reduce derived Focus, with its precise formula to be approved separately. Neither directly increases resource consumption. Use continuous linear scaling: +0.4% duration and +0.4% relative incident risk per point of the relevant condition (25 = +10%, 50 = +20%, 75 = +30%, 100 = +40%). Risk increases are relative, not percentage points, and do not increase dark incident probabilities or external/unavoidable faults. Preserve existing incident eligibility and cooldown rules. Exact composition when both conditions are relevant, time-varying condition accounting, probability bounds, interaction with skills/approach/equipment and Focus calculation remain pending; avoid double-counting. These are initial tuning values subject to playtesting, not authorization to change existing combat or runtime behavior. Avoid double-counting the same condition in a single outcome. No runtime changes authorized.

## J1 scope and initialization — approved (2026-12-01)

Preserve existing committed condition values during migration and initialize new Free Play condition from the actual existing tutorial handoff, without resetting reserves or harmful conditions. Preserve tutorial combat and clinic behaviour. Focus applicability is approved, but its numerical formula and implementation are deferred beyond J1. Food recovery multiplier balancing and food gameplay are deferred until food and economy design; neither blocks J1. J1 must establish the four authoritative condition values and their approved recovery and exertion accounting, without implementing the Job Framework. Reconcile the technical plan and documentation against the latest owner-approved rules before implementation; this approval does not authorize a runtime change or PR merge.

## Focus

Focus is **derived, not spent**.

It is influenced by Composure, Stress, Fatigue, pain, injuries, Hunger, Thirst, medicine and other conditions.

Low Focus harms precision actions such as shooting, surgery, research, lock work and delicate crafting.

**Approved employment applicability (2026-12-01):** Focus influences success probability only for relevant skill-dependent precision actions and decisions, such as fault diagnosis, precise repair and document verification. It does not affect routine hauling, guaranteed solutions, overall work duration, resource consumption or incident generation directly. Fatigue and Stress influence Focus under the existing derived-statistic design; do not apply the same condition again to the same precision outcome. No new job subsystem. Exact Focus range, formula and numerical modifiers remain open; defer implementation of Focus until its design is approved.

## Hunger and Thirst

Hunger matters both inside and outside cities.

Thirst is automatically maintained during ordinary life inside safe cities. Outside the city it becomes an active survival need.

Special city crises may temporarily make water management relevant inside the city.

## Pall and Ash resistance

Attributes do not directly provide meaningful Pall/Ash resistance.

Survival depends mainly on:
- respirators and filters;
- sealed clothing;
- appropriate equipment;
- medicine and chemical treatments;
- rare foods and consumables.

## Carrying

Three layers:

1. **Natural Carry Capacity** — improved through STR-gated training, work and skills.
2. **Carried storage** — backpacks, frames and containers.
3. **Transport capacity** — carts, steam-carriages and eventually trains.

## Equipment slots

- Head
- Face
- Body (one clothing outfit covering torso and legs)
- Hands
- Feet
- Back / Backpack
- Primary Weapon
- Secondary Weapon
- Respiratory Filter
- Accessory Slots


The Body slot covers torso and legs as a single wearable outfit; separate Pants equipment is retired from the initial equipment system. The stable internal slot key remains `torso` for compatibility with existing character saves.

Animals such as horses are deferred because they imply their own feeding, disease, injury, Pall exposure and logistics systems.
