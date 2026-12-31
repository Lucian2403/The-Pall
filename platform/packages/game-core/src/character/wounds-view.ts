/** Presentation of persistent combat wounds. Pure: it only reads the saved wound lists and the authoritative anatomy,
 * impairment and bleed-cap definitions; it never decides what a wound does. */
import {ANATOMY_PROFILES,BALANCING_CANDIDATES,BLEED_CAP_PER_ROUND} from '../combat/definitions.js';
import type {WoundSample} from '../activity.js';

export type WoundLine=Readonly<{zone:string;label:string;severity:'minor'|'moderate'|'severe';severityLabel:string;penalty:string|null}>;
export type BleedLine=Readonly<{zone:string;label:string;perRound:number}>;
export type WoundsView=Readonly<{
  injuries:readonly WoundLine[];bleeding:readonly BleedLine[];
  /** Health lost per round while bleeding: the wounds add up, capped like in combat. */
  bleedPerRound:number;none:boolean;
}>;

const HUMAN=ANATOMY_PROFILES.human;
const SEVERITY_ORDER={severe:0,moderate:1,minor:2} as const;
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const pp=(n:number)=>Number(n.toFixed(2)).toString();

/** The existing functional impairment of an injury in its zone (balancing candidates, applied in combat). */
export function injuryPenalty(zone:string,severity:WoundLine['severity']):string|null{
  const kind=HUMAN.zones[zone]?.impairment;
  const table=BALANCING_CANDIDATES.injuryImpairment;
  if(kind==='accuracy')return `Accuracy −${pp(table.accuracy[severity])} points in combat`;
  if(kind==='stamina')return `Stamina costs +${pp(table.stamina[severity]*100)}% in combat`;
  if(kind==='speed')return `Action speed −${pp(table.speed[severity])} in combat`;
  return null;
}

export function woundsView(sample:WoundSample):WoundsView{
  const label=(zone:string)=>HUMAN.zones[zone]?.label??cap(zone);
  const injuries=[...sample.injuries]
    .sort((a,b)=>SEVERITY_ORDER[a.severity]-SEVERITY_ORDER[b.severity]||label(a.zone).localeCompare(label(b.zone)))
    .map(i=>({zone:i.zone,label:label(i.zone),severity:i.severity,severityLabel:cap(i.severity),penalty:injuryPenalty(i.zone,i.severity)}));
  const bleeding=[...sample.bleeds].sort((a,b)=>b.perRound-a.perRound||label(a.zone).localeCompare(label(b.zone)))
    .map(b=>({zone:b.zone,label:label(b.zone),perRound:b.perRound}));
  const total=bleeding.reduce((n,b)=>n+b.perRound,0);
  return {injuries,bleeding,bleedPerRound:Math.min(BLEED_CAP_PER_ROUND,total),none:!injuries.length&&!bleeding.length};
}
