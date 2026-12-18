/** Approved repeatable Cinder Row infirmary employment content. */
import {BASE_WAGES,INCIDENT_BASE,NOVICE_REQUIREMENTS,createIncidentAction,type Definition} from '../definitions.js';
import type {ProfessionIdentity} from '../../character/progression-identities.js';
const weight={numerator:INCIDENT_BASE.ordinaryPercent,denominator:4} as const;
const medicalAction=(profile:'safe'|'skilled'|'risky',label:string,attribute:'DEX'|'INT'|null,basePracticeXp:0|25|50)=>
 createIncidentAction(profile,{label,resource:'composure',attribute,costPoints:{safe:4,skilled:7,risky:12}[profile],basePracticeXp});
export const MORNING_DRESSINGS={
 id:'morning-dressings',version:1,name:'Morning Dressings',
 titleVariants:['Morning Dressings','Evening Dressings','Ward Dressings','Change Wound Dressings','Clean and Dress Wounds','Charity Ward Round'],
 employer:'claudia-cyka',employerName:'Claudia Cyka',workplace:'clinic',workplaceName:'Cinder Row Infirmary',
 difficulty:'novice',major:'Medicine',specialization:'First Aid',relevantAttribute:'INT',resource:'composure',requirements:NOVICE_REQUIREMENTS,
 workloads:{
  small:{durationSeconds:180,resourcePoints:17,baseCoins:BASE_WAGES.small},
  medium:{durationSeconds:300,resourcePoints:27,baseCoins:BASE_WAGES.medium},
  large:{durationSeconds:420,resourcePoints:37,baseCoins:BASE_WAGES.large},
 },
 conditions:['routine-round','limited-linen','complex-notes','behind-schedule'],
 generationCircumstances:[
  {condition:'routine-round',knownFacts:{}},
  {condition:'limited-linen',knownFacts:{limitedLinen:true},demands:['standard','careful']},
  {condition:'complex-notes',knownFacts:{complexWardNotes:true},demands:['careful']},
  {condition:'behind-schedule',knownFacts:{dressingDeadlineRepresented:true},demands:['urgent']},
 ],
 equipment:[
  {id:'manual-dressings',label:'Prepare Dressings Manually',durationPercent:100,costPercent:100,materialUse:'lower'},
  {id:'prepared-dressings',label:'Use Prepared Dressings',durationPercent:80,costPercent:75,materialUse:'higher'},
 ],
 equipmentConfigurations:[
  {equipment:['manual-dressings'],weight:60},
  {equipment:['manual-dressings','prepared-dressings'],weight:40},
 ],
 notices:[
  {id:'dressings-standard',text:'Hands wanted at Cinder Row Infirmary.\n\nSeveral patients need their dressings changed. Clean linen and water supplied. Report to the Matron.',guard:'dressings-general'},
  {id:'dressings-limited',text:"Work available at Cinder Row Infirmary.\n\nDressings need changing in the ward. Clean linen is running short. Use only what's needed and record what's taken.",guard:'dressings-limited'},
  {id:'dressings-careful',text:'Ward assistant wanted.\n\nSeveral patients require fresh dressings. Check the ward notes before attending each bed. Supplies provided.',guard:'dressings-careful'},
  {id:'dressings-urgent',text:'Immediate help needed at Cinder Row Infirmary.\n\nThe dressing round is behind schedule. Report to the Matron and attend the assigned beds without delay.',guard:'dressings-urgent'},
 ],
 objectives:{standardPrimary:'complete-dressing-round',carefulPrimary:'complete-without-care-errors',carefulBonus:'no-additional-corrections'},
 incidents:[
  {
   id:'contaminated-linen',name:'Contaminated Linen',description:'The loose end of a clean dressing brushes against the dirty bed rail.',classification:'avoidable',baseWeight:weight,
   narration:{
    safe:'You discard the affected linen, take a clean piece and record the waste.',
    skilled:{success:'You cut away the contaminated end. There is enough clean linen left to cover the wound.',failure:"The remaining piece is too short. You'll need to take fresh linen."},
    risky:{success:'You take another piece of clean linen and finish the dressing. Claudia does not notice the missing entry.',failure:"Claudia notices that more linen has been used than you've recorded. She tells you to correct the entry."},
   },
   correctionNarration:'You record the discarded linen and complete the dressing with fresh material.',
   actions:[medicalAction('safe','Discard the affected linen.',null,25),medicalAction('skilled','Trim off the contaminated portion.','DEX',50),medicalAction('risky','Take fresh linen without recording the waste.',null,0)],
   skilledFailure:{description:'The affected portion requires fresh linen.',correctionRequired:true},
   riskyFailure:{description:'Claudia requires the linen entry corrected.',correctionRequired:true,irreversibleLossPercentagePoints:10},
  },
  {
   id:'loose-dressing',name:'Loose Dressing',description:'The patient moves their arm, and the dressing begins to slip.',classification:'external',baseWeight:weight,
   narration:{
    safe:'You replace the loose dressing and check that the new one is secure.',
    skilled:{success:'You adjust the dressing without removing it. It stays in place when the patient moves their arm.',failure:"The dressing slips again when the patient moves. You'll have to replace it."},
    risky:{success:'The dressing remains in place when you check the patient again.',failure:'The dressing has slipped far enough to leave part of the wound uncovered. Claudia notices it during her inspection.'},
   },
   correctionNarration:'You replace the dressing and check that it covers the wound properly.',
   actions:[medicalAction('safe','Remove and replace the dressing.',null,25),medicalAction('skilled','Adjust and secure the existing dressing.','DEX',50),medicalAction('risky','Leave the dressing as it is.',null,0)],
   skilledFailure:{description:'The dressing must be replaced.',correctionRequired:true},
   riskyFailure:{description:'The uncovered wound requires a replacement dressing.',correctionRequired:true,irreversibleLossPercentagePoints:10},
  },
  {
   id:'unclear-ward-note',name:'Unclear Ward Note',description:"Part of the patient's ward note is difficult to read. You cannot make out the treatment instructions.",classification:'external',baseWeight:weight,
   narration:{
    safe:'Claudia reads the note and explains which dressing the patient needs.',
    skilled:{success:'You find the corresponding entry in the treatment record and confirm the instructions.',failure:"The earlier entry does not contain enough information. You'll have to ask Claudia."},
    risky:{success:"The dressing you've prepared matches the patient's treatment instructions.",failure:"Claudia checks the dressing you've prepared and tells you it's unsuitable for this patient. You'll have to prepare another."},
   },
   correctionNarration:'Claudia clarifies the instructions. You prepare the correct dressing and complete the treatment.',
   actions:[medicalAction('safe','Ask Claudia to clarify the instructions.',null,0),medicalAction('skilled','Compare the note with the treatment record.','INT',50),medicalAction('risky','Proceed without confirming the instructions.',null,0)],
   skilledFailure:{description:'Claudia must clarify the ward note.',correctionRequired:true},
   riskyFailure:{description:'The unsuitable dressing must be replaced.',correctionRequired:true,irreversibleLossPercentagePoints:10},
  },
  {
   id:'unexpected-finding',name:'Unexpected Finding',description:"After removing the old dressing, you notice swelling around the wound that wasn't mentioned in the ward note.",classification:'external',baseWeight:weight,
   narration:{
    safe:'Claudia examines the wound and tells you how to proceed with the dressing.',
    skilled:{success:'You examine the swollen area and describe your findings to Claudia. She confirms that you can finish the dressing under her supervision.',failure:"You cannot determine whether the swelling requires further treatment. You'll need Claudia to examine the patient."},
    risky:{success:'Claudia examines the patient during her inspection and confirms that no additional treatment is needed.',failure:"Claudia finds the swelling during her inspection. She stops you from continuing and takes over the patient's treatment. You'll receive less than the agreed wage."},
   },
   correctionNarration:'Claudia examines the patient and completes the necessary care. You update the ward record.',
   actions:[medicalAction('safe','Call Claudia to examine the wound.',null,0),medicalAction('skilled','Examine the wound and report your findings.','INT',50),medicalAction('risky','Continue without reporting the swelling.',null,0)],
   skilledFailure:{description:'Claudia must examine the swelling.',correctionRequired:true},
   riskyFailure:{description:'Claudia must take over the patient treatment.',correctionRequired:true,irreversibleLossPercentagePoints:30},
  },
 ],
 darkDescription:"You notice an entry in the ward register that has been crossed out several times. You can still make out the bed number, but not the patient's name.",
 darkIncident:{
  id:'unusual-ward-entry',
  examine:{label:'Examine the entry',outcome:'You look through the neighbouring entries but find no further record of the patient.',durationSeconds:15,resource:'composure',costPoints:4},
  ignore:{label:'Ignore the entry',outcome:'You return to the dressing round.'},
 },
} as const satisfies Definition & ProfessionIdentity;
export const MORNING_DRESSINGS_EMPLOYER_DIALOGUE={
 'Report':"Look at each wound before you change the dressing. If you find anything unusual, come and get me. Don't guess.",
 'Inspect / prepare':"If you spoil any linen, write down how much.",
 'Start':"Well? Go and change the dressings.",
 'Excellent':"You've done well. I've included a little extra.",
 'Satisfactory':"Have you checked every dressing? Good. Here's your money.",
 'Poor':"You made a mistake. I'm paying you less.",
 'Failed':"Leave it. I'll finish the dressings myself.",
 'Abandoned':"You're leaving? Put the unused linen back.",
} as const;
export const MORNING_DRESSINGS_LATE_DIALOGUE="You took too long. I'm paying you less than we agreed.";
export const MORNING_DRESSINGS_CONTEXT_DIALOGUE={
 requestPlayer:"Is there work today?",
 requestClaudia:"Yes. I've listed the beds on the sheet. Read it.",
 reportPlayer:"Is there work today?",
 limitedPlayer:"There's hardly any clean linen left.",
 limitedClaudia:"I know. Use what you need. No more.",
 discardPlayer:"Some linen touched the bed rail. I threw it away.",
 discardClaudia:"How much did you throw away?",
 trimPlayer:"I cut off the end that touched the rail.",
 trimClaudia:"Did you record how much you cut off?",
 correctedExcellent:"You finished early. Here's your pay, with the extra.",
 completedFailed:"You've finished, but I'm not paying you the full wage.",
} as const;
