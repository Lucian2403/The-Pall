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

A recipe's effectiveness can reset through dietary variety or elapsed real time. Owner direction: four different meals or a real-time cooldown. Proposed exact interpretation (pending approval): consume four distinct other recipes since the most recent consumption of the target recipe, OR eight real-world hours elapse since that most recent consumption, including offline time. Repeated portions of another recipe do not count as distinct. Reset returns the next consumption to 100%. Track successful consumption only; existing Fullness restrictions still apply. Exact cooldown length, qualifying meals and reset bookkeeping remain subject to approval/playtesting.

Food recovery bonuses do not stack. Exact replacement rules for an active food effect and the mathematical application of effectiveness to the recovery multiplier remain to be specified; penalties must not reduce natural recovery below its unbuffed rate. Food remains a consumable purchased for coins or cooked from ingredients with a time cost.

## Stamina recovery states — approved principles (2026-11-30)

- Passive recovery during idle time and non-physical activities, including ordinary shopping, NPC interaction and non-physical employment.
- Bed Rest provides faster recovery and replaces, rather than stacks with, passive recovery.
- Suspend natural recovery during travel, combat and physical work that consumes Stamina. Food accelerates eligible recovery; it does not reduce the actual Stamina cost of such work.
- Eligible recovery continues offline. Food effect time elapses in real time, including offline, and recovery cannot exceed the Stamina maximum.
- Recovering Stamina does not automatically remove Fatigue; food multipliers do not automatically accelerate Fatigue recovery.

Provisional balance rates: passive +2 Stamina/minute; Bed Rest +10/minute; suspended 0/minute, before food effects. These are test settings, not final balance or an instruction to alter existing implemented rest. Fatigue, Composure and Stress recovery require separate balancing. Cooking is an eligible passive activity only when it is non-physical under the eventual activity definition. Food prices, duration and multipliers must be balanced with wages and cooking costs.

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
