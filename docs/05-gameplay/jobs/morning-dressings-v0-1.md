# Morning Dressings v0.1

**Status:** Approved repeatable employment definition implemented through the universal job framework. This is paid ordinary work and remains separate from the unpaid Stitcher charity-bed tutorial.

## Identity and requirements

| Field | Value |
| --- | --- |
| Internal ID | `morning-dressings` |
| Default title | Morning Dressings |
| Employer | Claudia Cyka |
| Workplace | Cinder Row Infirmary |
| Major Skill | Medicine |
| Specialization | First Aid |
| Primary / secondary attributes | INT / DEX |
| Primary resource | Composure |
| Difficulty | Novice |
| Minimum / recommended Major Skill | 0 / 5 |
| Minimum specialization rank | 0 |
| Qualification | First Aid I |

Medicine remains limited to First Aid, Surgery and Herbalism. Historical tutorial identifiers and the separate unpaid Stage 2 round are unchanged.

## Contract generation

Supported titles are Morning Dressings, Evening Dressings, Ward Dressings, Change Wound Dressings, Clean and Dress Wounds and Charity Ward Round. The selected title is frozen into the accepted contract. The generator does not invent a world-time system to justify Morning or Evening wording. Charity Ward Round is paid in repeatable employment.

| Workload | Patients | Base duration | Composure | Wage |
| --- | ---: | ---: | ---: | ---: |
| Small | 2 | 180 seconds | 17 | 25 coins |
| Medium | 4 | 300 seconds | 27 | 30 coins |
| Large | 6 | 420 seconds | 37 | 35 coins |

The infirmary owns all supplies. Contracts do not award linen, medicine, equipment or inventory items.

### Working approaches

- **Prepare Dressings Manually:** 100% duration, 100% Composure, lower material use.
- **Use Prepared Dressings:** 80% duration, 75% Composure, higher material use.

Sixty percent of generated offers expose manual preparation only. Forty percent expose both approaches. Material use is visible contract metadata, not a new inventory or supply simulation.

## Notices

- **Standard:** Hands wanted at Cinder Row Infirmary. Several patients need their dressings changed. Clean linen and water supplied. Report to the Matron.
- **Limited supplies:** Work available at Cinder Row Infirmary. Dressings need changing in the ward. Clean linen is running short. Use only what's needed and record what's taken.
- **Careful:** Ward assistant wanted. Several patients require fresh dressings. Check the ward notes before attending each bed. Supplies provided.
- **Urgent:** Immediate help needed at Cinder Row Infirmary. The dressing round is behind schedule. Report to the Matron and attend the assigned beds without delay.

Notice selection is guarded by actual generated conditions and demand. Urgent notices require a represented dressing deadline; the limited-supplies and careful notices require their respective authored circumstances.

## Objectives and settlement

- **Standard:** Complete the assigned dressing round; bonus for finishing within base duration.
- **Urgent:** Finish within 125% of base duration; bonus for finishing within 80%.
- **Careful:** Complete without significant care errors; bonus for requiring no additional corrections.

Universal settlement remains Excellent 110%, Satisfactory 100%, Poor 80%, Failed 50% multiplied by usable completed fraction, and Abandoned 0%. Successful qualifying contracts use the existing First Aid qualification path. Wages, XP, qualification and replacement are idempotent.

## Ordinary incidents

Incident mass is Uneventful 55%, four ordinary incidents at 10% each, and Dark 5%. Shared cooldowns, timing and probability profiles apply.

Medical action costs are Safe 45 seconds / 4 Composure / guaranteed, Skilled 25 seconds / 7 Composure, and Risky 5 seconds / 12 Composure. Mandatory corrections use the Safe duration and 4 Composure and award no additional XP.

1. **Contaminated Linen (avoidable):** discard the affected linen; or trim it with DEX; or take fresh linen without recording the waste. A contaminated portion never touches a wound. Risky failure loses 10 performance points and requires correction.
2. **Loose Dressing (external):** replace it; adjust and secure it with DEX; or leave it. Risky failure loses 10 points and requires correction.
3. **Unclear Ward Note (external):** ask Claudia; compare the treatment record with INT; or proceed without confirmation. Incorrect dressing preparation is intercepted before application. Risky failure loses 10 points and requires correction.
4. **Unexpected Finding (external):** call Claudia; examine and report with INT; or continue without reporting. Claudia intercepts unsafe treatment. Risky failure loses 30 points and requires correction, producing Failed performance under the unchanged universal threshold.

Action XP is 25 Medicine for Safe actions except Unclear Ward Note and Unexpected Finding, 50 Medicine for successful Skilled practice, and 0 for Risky actions. Failed Skilled actions use the existing reduced practice award.

## Dark incident: Unusual Ward Entry

Examine the crossed-out ward-register entry for 15 seconds and 4 Composure, or ignore it at no cost. Examination only reveals that neighbouring entries contain no further record. There is no XP, loot, wage, quest activation, permanent discovery flag or Teaching Bed reveal.

## Approved Claudia dialogue

The shared employment lifecycle presents these exact lines under their existing guards:

- Report: “I've put the beds you're to see on the sheet. Look at the wounds before you start. I don't want to find out later that you've dressed something I ought to have seen.”
- Prepare: “Take what linen you need. If you spoil any, write it down. I'm not answering for it.”
- Start: “Go on, then. They're waiting.”
- Excellent: “No mistakes, and you've finished already. Here. I've put a little extra in.”
- Satisfactory: “Have you checked them all? Good. Here's your money.”
- Poor: “I've had to do some of your work again. I'm not paying you the full amount for that.”
- Failed: “Leave it. I'll see to the patients myself. You haven't done enough for the full wage.”
- Abandoned: “You're leaving? Fine. Put the linen back before you go.”
- Late: “I needed those beds seen to earlier. You're getting less than we agreed.”

The “finished already” line is withheld when the actual elapsed time exceeds base duration. Contextual incident exchanges are available only when the shared interaction state actually supports that circumstance.

## Assets and presentation

Repeatable work reuses the existing Cinder Row assets:

- Ward: `/locations/clinic/clinic-workshop-cold.webp`
- Claudia: `/characters/claudia/claudia-front.webp` and existing approved portrait variants
- Ambience: `/audio/the-pall/medical-clinic-ambience.mp3`
- Register: `/locations/stitcher/ward-register.webp`
- Wash basin: `/locations/stitcher/wash-basin.webp`
- Applicable clean dressings and linen-shears assets

No replacement artwork, placeholder environment or unrelated ambience is generated. The existing map Clinic destination opens the Cinder Row employment scene, where Claudia's NPC interaction and Job Board contracts share the same lifecycle.

## Boundaries

This profession does not introduce surgery, disease simulation, permanent patient records, healing formulas, procedural portraits, new medical inventory or the Teaching Bed narrative. The Stitcher tutorial remains an unpaid, zero-ordinary-XP charity round with its existing grants and branch choices.

Existing four-profession initial boards may contain a persisted disabled fifth slot. That state remains valid and is upgraded in place when the ordinary board-fill pass issues Morning Dressings; existing offers, history and accepted jobs are retained.
