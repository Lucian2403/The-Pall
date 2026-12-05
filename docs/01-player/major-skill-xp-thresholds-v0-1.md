# Common Major Skill XP thresholds — proposed validated table v0.1

**Status 2026-12-05:** Calculated candidate implementing the owner-approved curve constraints, pending review of the selected interpolation method. All approved anchors preserved; no change to XP rates or activity multipliers. No runtime implementation authorized.

Source: [Skills and Progression](skills-progression.md#common-cumulative-xp-curve--provisional-owner-approval-2026-12-05).

## Construction

Use shape-preserving piecewise cubic Hermite interpolation (PCHIP) on cumulative XP for levels 0–15 and on natural-log cumulative XP for levels 15–100, exponentiating the latter result. This gives smoothed exponential progression after level 15 without evaluating log(0). Round cumulative results to nearest integer (half up), preserve all eleven approved anchors exactly, then validate strictly increasing positive per-level costs. The table, rather than floating-point interpolation at runtime, is the proposed authoritative configurable data. Earned XP retains fractions separately. This method was selected for the candidate table, not separately owner-approved.

## Mathematical verification

Computed 101 integer thresholds, confirmed all eleven approved anchors, confirmed 100 positive increments and 99 strict increases between successive increments. Level 100 = 9,000,000 XP. Level 4 threshold = 1614, consistent with the approved example of level 4 at 2,250 XP. These are arithmetic validation results, not executed game or migration tests. Baseline-equivalent hours = cumulative XP / 6,000; actual practice time depends on approved learning and difficulty modifiers.

## Threshold table

| Level | Cumulative XP | Additional XP from previous level |
| ---: | ---: | ---: |
| 0 | 0 | — |
| 1 | 200 | 200 |
| 2 | 537 | 337 |
| 3 | 1000 | 463 |
| 4 | 1614 | 614 |
| 5 | 2400 | 786 |
| 6 | 3333 | 933 |
| 7 | 4417 | 1084 |
| 8 | 5634 | 1217 |
| 9 | 6967 | 1333 |
| 10 | 8400 | 1433 |
| 11 | 9979 | 1579 |
| 12 | 11748 | 1769 |
| 13 | 13688 | 1940 |
| 14 | 15779 | 2091 |
| 15 | 18000 | 2221 |
| 16 | 20914 | 2914 |
| 17 | 24249 | 3335 |
| 18 | 28049 | 3800 |
| 19 | 32358 | 4309 |
| 20 | 37219 | 4861 |
| 21 | 42670 | 5451 |
| 22 | 48745 | 6075 |
| 23 | 55471 | 6726 |
| 24 | 62862 | 7391 |
| 25 | 70922 | 8060 |
| 26 | 79636 | 8714 |
| 27 | 88970 | 9334 |
| 28 | 98867 | 9897 |
| 29 | 109246 | 10379 |
| 30 | 120000 | 10754 |
| 31 | 131175 | 11175 |
| 32 | 142903 | 11728 |
| 33 | 155186 | 12283 |
| 34 | 168027 | 12841 |
| 35 | 181432 | 13405 |
| 36 | 195414 | 13982 |
| 37 | 209991 | 14577 |
| 38 | 225187 | 15196 |
| 39 | 241036 | 15849 |
| 40 | 257578 | 16542 |
| 41 | 274867 | 17289 |
| 42 | 292966 | 18099 |
| 43 | 311954 | 18988 |
| 44 | 331923 | 19969 |
| 45 | 352984 | 21061 |
| 46 | 375264 | 22280 |
| 47 | 398915 | 23651 |
| 48 | 424114 | 25199 |
| 49 | 451063 | 26949 |
| 50 | 480000 | 28937 |
| 51 | 510686 | 30686 |
| 52 | 542748 | 32062 |
| 53 | 576253 | 33505 |
| 54 | 611278 | 35025 |
| 55 | 647912 | 36634 |
| 56 | 686254 | 38342 |
| 57 | 726415 | 40161 |
| 58 | 768523 | 42108 |
| 59 | 812718 | 44195 |
| 60 | 859162 | 46444 |
| 61 | 908033 | 48871 |
| 62 | 959534 | 51501 |
| 63 | 1013891 | 54357 |
| 64 | 1071357 | 57466 |
| 65 | 1132216 | 60859 |
| 66 | 1196786 | 64570 |
| 67 | 1265425 | 68639 |
| 68 | 1338532 | 73107 |
| 69 | 1416556 | 78024 |
| 70 | 1500000 | 83444 |
| 71 | 1588773 | 88773 |
| 72 | 1682626 | 93853 |
| 73 | 1781890 | 99264 |
| 74 | 1886923 | 105033 |
| 75 | 1998113 | 111190 |
| 76 | 2115881 | 117768 |
| 77 | 2240680 | 124799 |
| 78 | 2373006 | 132326 |
| 79 | 2513393 | 140387 |
| 80 | 2662425 | 149032 |
| 81 | 2820733 | 158308 |
| 82 | 2989007 | 168274 |
| 83 | 3167997 | 178990 |
| 84 | 3358520 | 190523 |
| 85 | 3561467 | 202947 |
| 86 | 3777813 | 216346 |
| 87 | 4008620 | 230807 |
| 88 | 4255052 | 246432 |
| 89 | 4518380 | 263328 |
| 90 | 4800000 | 281620 |
| 91 | 5101676 | 301676 |
| 92 | 5425143 | 323467 |
| 93 | 5771920 | 346777 |
| 94 | 6143617 | 371697 |
| 95 | 6541943 | 398326 |
| 96 | 6968707 | 426764 |
| 97 | 7425821 | 457114 |
| 98 | 7915305 | 489484 |
| 99 | 8439284 | 523979 |
| 100 | 9000000 | 560716 |

## Runtime verification requirements

Load the same table for all eight Major Skills. Check all anchors and integer thresholds, strict marginal growth, boundary behavior immediately below/at/above each threshold, fractional earned XP, level-100 saturation, exactly-once settlement and explicit tutorial grants. Do not infer the existing-save migration policy from this table; that requires separate specification.
