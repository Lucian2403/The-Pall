# Shared Character Condition and Recovery — J1

**Gameplay baseline approved by owner, 2026-12-01. Technical specification approved 2026-12-01; J1.1 authorized, later increments require review.** This is the canonical source for Free Play condition formulas. It consolidates the owner-approved Character System, Food and Survival, and J1.0 direction without authorizing runtime changes.

## Condition and initialization

Stamina is the physical reserve; Composure is the mental reserve. Fatigue is harmful physical overexertion; Stress is harmful mental overexertion. All four range from 0 to 100, including fractions. Reserve ceilings do not grow with attributes or skills; efficiency may improve through separately approved progression. Preserve committed existing condition values in migration and initialize from the actual tutorial handoff. Tutorial combat and clinic remain unchanged.

Fatigue and Stress severity labels are informational: 0 none; 1–25 mild; 26–50 moderate; 51–75 severe; 76–100 critical. They are not discrete mechanical thresholds. The precise presentation of fractional values near labels is a UI decision, not a change in the continuous calculation.

## Recovery

The following durations describe a full 100-point change at constant base rate. For a resource, increase toward 100; for a harmful condition, decrease toward 0.

| Condition | Passive full recovery | Bed Rest full recovery |
| --- | ---: | ---: |
| Stamina | 30 min | 7 min |
| Composure | 30 min | 7 min |
| Fatigue | 50 min | 15 min |
| Stress | 50 min | 15 min |

Rate magnitude = 100 / full recovery duration. Account for actual elapsed eligible time; preserve fractions and clamp at the target, discarding excess. Each condition recovers independently and concurrently. Reserve fullness is not a prerequisite for Fatigue or Stress recovery. Bed Rest replaces passive rates, never stacks with them.

| Context | Physical pair (Stamina, Fatigue) | Mental pair (Composure, Stress) |
| --- | --- | --- |
| Idle, ordinary shopping/dialogue, eligible breaks, non-exertional waiting | Passive | Passive |
| Ordinary city travel | Passive | Passive |
| Physical exertion only | Suspended | Passive if otherwise eligible |
| Mental exertion only | Passive if otherwise eligible | Suspended |
| Combined exertion | Suspended | Suspended |
| Bed Rest | Enhanced | Enhanced |
| Tutorial combat/clinic | Existing rules | Existing rules |

Ordinary city travel consumes neither reserve. No recovery restriction solely for viewing the map, inventory or Journal. Online and offline use identical elapsed-time and eligibility rules. Expedition travel, Free Play combat, cooking activity classification and food gameplay are deferred. Food effects are resource-specific future modifiers, not part of J1; see [Food and Survival](../05-gameplay/survival/food-survival.md).

## Bed Rest

New Free Play rest at Home gradually recovers all four conditions concurrently, using enhanced rates. Stop at any time and retain earned recovery; automatically finish when both reserves are full and both harmful conditions are zero. Continues offline. No mandatory fixed duration; no direct Health, wound, coin, equipment or skill effect. Honor already-started legacy rest commitments at cutover; preserve tutorial rest. Existing activity restrictions and confirmation/notification policies are unchanged unless explicitly approved otherwise; see the [technical decision register](../../platform/docs/character-condition.md#decisions).

## Continuous exertion

Qualifying elapsed physical or mental exertion adds the corresponding harmful condition according to the actual reserve band during that interval.

| Corresponding reserve | Accumulation per minute |
| --- | ---: |
| 21–100 | 0 |
| 1–20 | 2 |
| 0 | 5 |

Use elapsed time in each band, not only the starting/ending reserve. No accumulation from low or zero reserves while idle. For fractional reserves: above 20 is normal, above zero through 20 is low, exactly zero is depleted. Zero reserves do not automatically prevent ordinary employment or eligible basic survival actions, inflict injury, cause job failure or impose a universal lock. Existing combat eligibility and genuine incapacitation remain separate. Continuous reserve-cost schedules are activity-specific; J1 provides accounting, not work rates.

## Immediate exertion

An immediate qualifying action allocates its cost across the reserve bands:

| Expenditure | Harmful condition per point |
| --- | ---: |
| Above 20 | 0 |
| Within remaining 0–20 reserve | 0.25 |
| Beyond available reserve | 0.50 |

Deduct the reserve and add the corresponding harmful condition on commitment, respecting bounds. A cost ending exactly at 20 contributes no low-band expenditure. Example: spending 20 from 10 produces 7.5 harmful condition. Equivalent split expenditures without intervening changes must not reduce total accumulation. Do not also charge continuous accumulation for the same exertion. Preserve fractions and prevent replay/request-frequency exploits. Existing combat action coefficients remain untouched.

## Condition penalties

Each relevant point of Fatigue (physical) or Stress (mental) increases work duration and relative avoidable ordinary incident risk by 0.4%, continuously, up to +40% at 100. The duration/risk multiplier for one relevant condition is 1 + 0.004 × condition. The risk adjustment is relative, not percentage points; does not increase dark incidents or external/unavoidable faults. Preserve eligibility and cooldowns. Neither condition directly increases resource consumption. Do not apply the same condition twice to the same outcome. Combined-condition composition, time-varying duration, probability bounds and composition with skills, equipment and approach remain Job Framework decisions; J1 may expose the pure single-condition modifier but must not implement job outcomes.

Focus is derived, not spent; Fatigue and Stress influence it. See [Character System](character-system.md#focus) for approved applicability. Formula and implementation deferred. Food multiplier balancing and gameplay, expedition travel, Free Play combat, skill progression and the Universal Job Framework are outside J1.

See [J1 final technical plan](../../platform/docs/character-condition.md) for migration, accounting, integration and acceptance gates. J1.1 implementation authorized; no production migration or later increment authorized.
