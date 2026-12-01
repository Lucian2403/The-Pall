import type {CityPointOfInterest} from '@the-pall/game-core';

/** UI-only entry. Keep the physical POI unavailable until real reporting/travel is approved. */
export function jobBoardHref(characterId:string){
  return '/characters/'+encodeURIComponent(characterId)+'/overview?view=jobs';
}
export function isJobBoardPreview(point:CityPointOfInterest|undefined){
  return point?.id==='job-board'&&point.availability==='unavailable';
}

export type JobRisk='Low'|'Moderate';
export type PreviewJob=Readonly<{
  id:string;title:string;employer:string;faction:string;family:string;skill:string;
  description:string;pay:number;distance:number;minutes:number;risk:JobRisk;symbol:string;
}>;

/** Mock notices only. Never use these values for offers, wages, travel or XP. */
export const previewJobs:readonly PreviewJob[]=[
  {id:'coal',title:'Coal Unloading',employer:'Depot foreman',faction:'Depot',family:'Industry',skill:'Hauling',description:'Unload a coal delivery and stack the sacks under cover.',pay:24,distance:2,minutes:4,risk:'Low',symbol:'⚒'},
  {id:'pump',title:'Steam Pump Maintenance',employer:'Yard mechanic',faction:'Mechanical Yard',family:'Mechanics',skill:'Pressure Systems',description:'Inspect a steam pump and put it back into service.',pay:38,distance:5,minutes:7,risk:'Moderate',symbol:'⚙'},
  {id:'crates',title:'Carry Crates',employer:'Warehouse keeper',faction:'Depot',family:'Industry',skill:'Hauling',description:'Move marked crates into the depot store.',pay:18,distance:2,minutes:3,risk:'Low',symbol:'▣'},
  {id:'records',title:'Checking Delivery Records',employer:'Depot clerk',faction:'Depot',family:'Commerce',skill:'Contracts',description:'Check delivery papers against the depot ledger.',pay:22,distance:2,minutes:5,risk:'Low',symbol:'▤'},
  {id:'message',title:'Deliver a Message',employer:'Dispatch clerk',faction:'Dispatch House',family:'Fieldcraft',skill:'Navigation',description:'Carry a sealed note to the district office.',pay:16,distance:3,minutes:5,risk:'Low',symbol:'✉'},
  {id:'survey',title:'District Survey',employer:'Survey overseer',faction:'City Office',family:'Scholarship',skill:'Investigation',description:'Help mark the length of a service passage.',pay:32,distance:6,minutes:8,risk:'Moderate',symbol:'◇'}
];
// All skill names use the canonical tree; the mock job-to-skill assignments are illustrative.
export type BoardFilters={family:string;faction:string;distance:string;risk:string;sort:string};
export function visiblePreviewJobs(filters:BoardFilters){
  const matching=previewJobs.filter(job=>
    (!filters.family||job.family===filters.family)&&
    (!filters.faction||job.faction===filters.faction)&&
    (!filters.distance||job.distance<=Number(filters.distance))&&
    (!filters.risk||job.risk===filters.risk));
  return filters.sort==='pay'?[...matching].sort((a,b)=>b.pay-a.pay):
    filters.sort==='distance'?[...matching].sort((a,b)=>a.distance-b.distance):matching;
}
