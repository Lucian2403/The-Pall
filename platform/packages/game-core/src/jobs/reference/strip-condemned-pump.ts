/** Approved ordinary Rust Yard salvage content. Mechanics execute in the universal engine. */
import {BASE_WAGES,INCIDENT_BASE,NOVICE_REQUIREMENTS,createIncidentAction,type Definition} from '../definitions.js';
import type {ProfessionIdentity} from '../../character/progression-identities.js';
const weight={numerator:INCIDENT_BASE.ordinaryPercent,denominator:4} as const;
export const STRIP_CONDEMNED_PUMP={
 id:'strip-condemned-pump',version:1,name:'Strip a Condemned Pump',
 titleVariants:['Condemned Pump','Decommissioned Pump','Out-of-Service Pump','Scrapped Pump','Defective Pump','Unsafe Pump','Failed Pump'],
 employer:'salvage-foreman',employerName:'Ignatius Smog',
 // Rust Yard sits inside the existing Mechanical Yard city destination; no invented 17th POI.
 workplace:'mechanical-yard',workplaceName:'Rust Yard',
 difficulty:'novice',major:'Mechanics',specialization:'Industrial Machinery',relevantAttribute:'DEX',resource:'stamina',requirements:NOVICE_REQUIREMENTS,
 workloads:{
  small:{durationSeconds:180,resourcePoints:12,baseCoins:BASE_WAGES.small},
  medium:{durationSeconds:300,resourcePoints:18,baseCoins:BASE_WAGES.medium},
  large:{durationSeconds:420,resourcePoints:24,baseCoins:BASE_WAGES.large},
 },
 conditions:['rusted-fittings','loose-mountings','mixed-salvage','faded-removal-marks'],
 generationCircumstances:[
  {condition:'rusted-fittings',knownFacts:{knownRustedFittings:true}},
  {condition:'loose-mountings',knownFacts:{}},
  {condition:'mixed-salvage',knownFacts:{reusableSalvage:true}},
  {condition:'faded-removal-marks',knownFacts:{}},
 ],
 equipment:[
  {id:'basic-yard-tools',label:'Basic yard tools',durationPercent:100,costPercent:100},
  {id:'salvage-toolkit',label:'Salvage toolkit',durationPercent:80,costPercent:75},
 ],
 equipmentConfigurations:[
  {equipment:['basic-yard-tools'],weight:60},
  {equipment:['basic-yard-tools','salvage-toolkit'],weight:40},
 ],
 notices:[
  {id:'salvage-standard',text:"Wanted at Rust Yard.\n\nAn old pump needs stripping. Take off the marked plates and fittings, and put the good metal aside. Tools supplied.",guard:'salvage-general'},
  {id:'salvage-rusted',text:"Work at Rust Yard.\n\nThe bolts on an old pump are badly rusted. Need someone to take off the marked pieces without damaging the good metal. Tools supplied.",guard:'salvage-rusted'},
  {id:'salvage-careful',text:"Hands wanted at Rust Yard.\n\nSome fittings from an old pump are worth keeping. Take off the marked pieces carefully. Sound metal goes in one pile, broken pieces in another.",guard:'salvage-careful'},
  {id:'salvage-urgent',text:"Wanted at Rust Yard.\n\nA pump needs stripping without delay. Remove the marked plates and fittings, then sort the metal. Yard tools supplied.",guard:'salvage-urgent'},
 ],
 objectives:{standardPrimary:'strip-and-sort',carefulPrimary:'strip-without-significant-damage',carefulBonus:'zero-additional-salvage-damage'},
 incidents:[
 {
  id:"slipping-plate",name:"Slipping Plate",description:"The plate shifts as you loosen its bolts. One edge is no longer supported.",classification:"avoidable",baseWeight:weight,
  narration:{safe:"You hold the plate steady while removing the last bolts. It comes away without damage.",skilled:{success:"The wedge holds the plate in place while you remove the bolts. You lift it free without bending it.",failure:"The wedge slips before you've removed the last bolt. You'll have to support the plate properly."},risky:{success:"The plate slips as you remove the last bolt, but you manage to catch it before it falls.",failure:"The plate falls and bends badly. Some of the metal can't be used now, and you'll be paid less for the job."}},
  correctionNarration:"You support the plate and remove the remaining bolts. It comes away without further damage.",
  actions:[createIncidentAction("safe",{label:"Support the plate before removing the bolts.",resource:'stamina',basePracticeXp:25}),createIncidentAction("skilled",{label:"Wedge the plate in place.",resource:'stamina',attribute:"DEX",basePracticeXp:50}),createIncidentAction("risky",{label:"Remove the last bolts without supporting it.",resource:'stamina',attribute:"STR",ceilingPercent:95,basePracticeXp:25})],
  skilledFailure:{description:'Safe correction required',correctionRequired:true},
  riskyFailure:{description:'Salvage loss or required correction',correctionRequired:false,irreversibleLossPercentagePoints:10},
 },
{
  id:"rusted-bolt",name:"Rusted Bolt",description:"One of the bolts won't turn. The head is beginning to round off.",classification:"external",baseWeight:weight,
  narration:{safe:"You put some oil on the bolt and work it loose. The plate comes off without damage.",skilled:{success:"You reach the bolt from the other side and manage to loosen it. The plate comes free.",failure:"You still can't get a proper grip on the bolt. You'll have to oil it and work it loose."},risky:{success:"You pull harder and the bolt finally turns. You remove the plate without damaging it.",failure:"The bolt snaps when you force it. You'll have to remove the broken piece before you can take off the plate."}},
  correctionNarration:"You oil the bolt and gradually work it loose. The plate comes off without damage.",riskyCorrection:{label:"Remove the broken bolt",description:"You remove the broken bolt and take off the plate. The usable metal is still intact."},
  actions:[createIncidentAction("safe",{label:"Oil the bolt and loosen it slowly.",resource:'stamina',basePracticeXp:25}),createIncidentAction("skilled",{label:"Reach the bolt from the other side.",resource:'stamina',attribute:"DEX",basePracticeXp:50}),createIncidentAction("risky",{label:"Force the bolt.",resource:'stamina',attribute:"STR",ceilingPercent:95,basePracticeXp:25})],
  skilledFailure:{description:'Safe correction required',correctionRequired:true},
  riskyFailure:{description:'Salvage loss or required correction',correctionRequired:true,irreversibleLossPercentagePoints:0},
 },
{
  id:"hidden-crack",name:"Hidden Crack",description:"There is a thin line along a fitting marked for reuse. It could be a crack.",classification:"external",baseWeight:weight,
  narration:{safe:"You ask Ignatius to check the fitting. He examines it and tells you which pile it belongs in.",skilled:{success:"You clean the fitting and find a crack running through the metal. You put it with the scrap.",failure:"Even after cleaning the fitting, you can't tell whether the mark is a crack. You'll need Ignatius to check it."},risky:{success:"The mark turns out to be just a scratch. The fitting is still good, and you put it with the usable metal.",failure:"The mark was a crack. You've put a broken fitting with the good metal, and the mistake will cost you part of your pay."}},
  correctionNarration:"Ignatius checks the fitting and tells you which pile it belongs in. You put it in the right place.",
  actions:[createIncidentAction("safe",{label:"Ask Ignatius to inspect the fitting.",resource:'stamina',basePracticeXp:0}),createIncidentAction("skilled",{label:"Examine the damaged area closely.",resource:'stamina',attribute:"INT",basePracticeXp:50}),createIncidentAction("risky",{label:"Put the fitting with the usable parts without checking further.",resource:'stamina',basePracticeXp:0})],
  skilledFailure:{description:'Safe correction required',correctionRequired:true},
  riskyFailure:{description:'Salvage loss or required correction',correctionRequired:false,irreversibleLossPercentagePoints:10},
 },
{
  id:"unclear-removal-mark",name:"Unclear Removal Mark",description:"Part of the painted mark has worn off a fitting. It's hard to tell whether it should come off.",classification:"external",baseWeight:weight,
  narration:{safe:"Ignatius checks the work slip and shows you which fitting to remove. You take off the correct piece.",skilled:{success:"You compare the worn mark with the work slip and identify the correct fitting. You remove it without damage.",failure:"The work slip doesn't make it clear which fitting should come off. You'll have to ask Ignatius."},risky:{success:"You remove the fitting without checking further. It turns out to be the right one, and nothing else is damaged.",failure:"You've removed a fitting Ignatius meant to keep, and damaged it beyond repair. He can't accept the job as finished. You'll only receive part payment for the work that's still usable."}},
  correctionNarration:"Ignatius checks the work slip and points out the correct fitting. You remove it and leave the other parts alone.",
  actions:[createIncidentAction("safe",{label:"Ask Ignatius to confirm the removal mark.",resource:'stamina',basePracticeXp:0}),createIncidentAction("skilled",{label:"Compare the mark with the work slip.",resource:'stamina',attribute:"INT",basePracticeXp:50}),createIncidentAction("risky",{label:"Remove the fitting without checking further.",resource:'stamina',basePracticeXp:0})],
  skilledFailure:{description:'Safe correction required',correctionRequired:true},
  riskyFailure:{description:'Salvage loss or required correction',correctionRequired:false,irreversibleLossPercentagePoints:30},
 }
 ],
 darkDescription:'You notice unfamiliar symbols scratched into the back of an old metal plate.',
} as const satisfies Definition & ProfessionIdentity;
export const STRIP_CONDEMNED_PUMP_EMPLOYER_DIALOGUE={
 'Report':"That pump's marked for scrap. Take off what's on the work slip. Leave the rest.",
 'Inspect / prepare':'Tools are over there. Check the marks before you start.',
 'Start':'Right. Try not to ruin the good metal.',
 'Excellent':"Good pieces, all where they belong. There's a bit extra for that.",
 'Satisfactory':"That'll do. Here's what we agreed.",
 'Poor':"You've ruined some metal I could've used. I'll have to pay you less.",
 'Failed':"I can't take this as a finished job. I'll pay for what's still usable.",
 'Abandoned':"Leave the tools here, then. I'll get somebody else.",
} as const;
export const STRIP_CONDEMNED_PUMP_LATE_DIALOGUE="You were meant to finish sooner. It'll cost you some of the pay.";
