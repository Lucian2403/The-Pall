# Food and Survival Economy

## Purpose

Cheap food keeps the player functioning. Good food improves recovery. Excellent food is preparation for a specific plan.

## Supply

NPCs may sell basic provisions and ingredients such as:

- bread;
- vegetables;
- chicken meat;
- pork;
- beef;
- game meat;
- eggs;
- milk;
- flour.

Fishing and fish-based food are **LATER**. Fruit is also deferred unless later cooking design gives it a distinct economic role.

The city tavern serves roughly 5–10 proper meals. Tavern food is deliberately more expensive than equivalent player-cooked food so kitchens and Cooking have economic value.

## Fullness

Eating raises Fullness.

There is no separate overeating penalty. At the Fullness cap, the player simply cannot eat more.

## Food effects

Food may:

- restore Hunger;
- multiply Stamina recovery for a duration;
- rarely multiply Composure recovery;
- provide situational effects.

## Recovery trade-off

Stamina recovery multipliers may range approximately from **x2 to x10**.

Durations may range approximately from **10 minutes to 5 hours**.

A dominant food combining maximum multiplier and maximum duration should not exist.

Valid shapes include:
- x10 for 10 minutes;
- x2 for 5 hours;
- x6 for a medium duration.

Exact values remain balance data rather than hard-coded rules.

## Food variety — v0.1 owner direction (2026-11-30)

Track recent consumption per character and individual recipe, not merely consecutive meals or broad ingredient families. The same recipe purchased at the Inn or cooked at home counts as the same meal. Diminishing returns apply to recovery benefits, not Hunger restoration or Fullness.

The owner's revised tuning values replace the previous placeholders:

| Consumption of the same recipe since reset | Recovery effectiveness |
| --- | ---: |
| First | 100% |
| Second | 100% |
| Third | 85% |
| Fourth | 70% |
| Fifth and subsequent | 45% |

## Food tiers and recipe reset — approved design (2026-11-30)

Three food tiers: I (basic provisions), II (proper meals), III (special meals). Tiers describe food category and intended value, not necessarily effect duration. Recipe assignments remain to be designed. Quality variants and Inn/home-cooked versions of the same recipe share its identity for diminishing returns.

A qualifying meal is a distinct other recipe of equal or higher tier, successfully consumed since the last consumption of the target recipe. Repeated portions of one other recipe count only once. Lower-tier food does not qualify. Apply the following to the target recipe's NEXT consumption state:

| Distinct qualifying recipes | Effect |
| --- | --- |
| 0–1 | No improvement |
| 2 | Restore to at least the third-consumption state (85%); never worsen an already better state |
| 3 | Full reset to the first-consumption state (100%) |

Alternatively, eight real-world hours without consuming the target recipe fully resets it, including offline time. A full reset restores both initial 100% consumptions. After consuming the target recipe again, begin a new distinct-meal count for that recipe; further consumption advances the effectiveness ladder normally. Existing Fullness restrictions apply. The timing and thresholds are configurable balance defaults, subject to playtesting. The reset affects future consumption, not an already active bonus.

Food recovery bonuses do not stack. A newly consumed meal replaces the previous recovery bonus, with a warning if weaker. Effectiveness scales only the additional recovery bonus: effective multiplier = 1 + (original multiplier − 1) × effectiveness (as a fraction). Hunger restoration, Fullness and effect duration are unaffected. Penalties never reduce natural recovery below its unbuffed rate. Food remains a consumable purchased for coins or cooked from ingredients with a time cost.

## Stamina recovery states — approved principles (2026-11-30)

- Passive recovery during idle time and non-physical activities, including ordinary shopping, NPC interaction and non-physical employment.
- Bed Rest provides faster recovery and replaces, rather than stacks with, passive recovery.
- Ordinary travel within a city is a gameplay navigation abstraction, not exertion: it permits passive Stamina and Composure recovery at their normal eligible rates and introduces no inherent resource costs. Suspend passive physical recovery during actual physical exertion (including qualifying expedition travel outside cities, physical work and physical incident resolution); mental recovery depends independently on mental exertion. Combat retains its separate recovery rules. Expedition travel recovery and consumption details require their own design approval. Within employment, voluntary breaks and non-exertional waiting for a blocking incident decision permit passive recovery while work progress is suspended. Food accelerates eligible recovery; it does not reduce the actual Stamina cost of physical work. World time, deadlines and food-effect duration continue during breaks. See [employment timing](../jobs/jobs-and-time.md#employment-timing--approved-revision-2026-11-30).
- Eligible recovery continues offline. Food effect time elapses in real time, including offline, and recovery cannot exceed the Stamina maximum.
- Fatigue may recover during eligible inactivity, including employment breaks and non-exertional waiting, more slowly than Stamina. Recovering Stamina does not automatically remove Fatigue; food multipliers do not automatically accelerate Fatigue recovery. See approved recovery rates below.

**Owner-approved initial Stamina recovery tuning (2026-12-01):** recover from 0 to 100 in 30 minutes during eligible passive recovery and 7 minutes during Bed Rest, before food effects (100/30 and 100/7 Stamina per minute respectively; suspended recovery remains zero). These replace the earlier +2/+10 test rates. Use exact elapsed-time accounting rather than independently rounding each tick; final accounting precision remains an architecture decision. Existing food multiplier principles and recipe variety rules remain, but multiplier magnitudes and meal prices require review because strong food combined with faster Bed Rest may trivialize Stamina. This is approved initial tuning, subject to playtesting, not authorization to change existing runtime rest before J1 approval. **Owner-approved initial Composure recovery tuning (2026-12-01):** Composure uses the same base rates as Stamina: 0 to 100 in 30 minutes of eligible passive recovery or 7 minutes of Bed Rest. Mental exertion suspends Composure recovery; physical exertion alone does not suspend it if the activity is otherwise eligible. Apply the same elapsed-time and maximum-cap principles. Food effects remain resource-specific; Stamina food bonuses do not automatically apply to Composure, and dedicated Composure food bonuses remain rare. **Owner-approved initial Fatigue and Stress recovery tuning (2026-12-01):** each condition recovers from 100 to 0 in 50 minutes of eligible passive recovery (2 points/minute) or 15 minutes of Bed Rest (100/15 points/minute). Recovery is suspended during corresponding qualifying exertion and follows the established eligible recovery states. Food recovery multipliers do not automatically accelerate Fatigue or Stress recovery. Apply exact elapsed-time accounting and clamp at zero; these rates are initial balance settings subject to playtesting. These rates are initial tuning, not final balance or authorization to change runtime behavior before J1 approval. Cooking is an eligible passive activity only when it is non-physical under the eventual activity definition. Food prices, duration and multipliers must be balanced with wages and cooking costs.

## Independent concurrent recovery — approved (2026-12-01)

Fatigue and Stress recover independently alongside their corresponding reserves whenever the respective passive recovery is eligible, including ordinary city travel. Stamina or Composure need not be full before Fatigue or Stress recovery begins. Physical work suspends Stamina and Fatigue recovery; mental work suspends Composure and Stress recovery; combined exertion suspends all four. Eligible breaks, non-exertional waiting, shopping, ordinary dialogue and inactivity allow all four to recover. Bed Rest uses its separate enhanced rates concurrently. Existing combat recovery rules remain separate. Offline recovery uses identical eligibility and elapsed-time rules.

## Free Play Bed Rest behaviour — approved (2026-12-01)

The player selects Rest at Home. All four conditions recover concurrently and gradually at their respective approved Bed Rest rates, replacing passive recovery. The player may stop resting at any time and retains the recovery already earned. Rest ends automatically when Stamina and Composure reach 100 and Fatigue and Stress reach 0. Eligible Bed Rest recovery continues offline under the same rules. There is no mandatory fixed rest duration. This approval concerns new Free Play rest behaviour; tutorial behaviour and migration of existing active rest commitments remain subject to the J1 technical plan. No runtime changes authorized.

## City versus expedition survival

Inside safe cities:
- Hunger matters.
- Thirst is abstracted and automatically maintained.
- Stamina and Composure remain relevant.

Outside:
- Hunger matters.
- Thirst becomes active.
- Stamina and Composure matter.
- equipment and environmental protection become expedition logistics.
