import type {UiIconName} from './ui-assets';

/** Shared display-only activity data. Exact quotes and command payloads remain server-owned. */
export type ActivityFact=Readonly<{label:string;value:string;emphasis?:boolean;icon?:UiIconName}>;
export type PreparationField=Readonly<{id:string;label:string;value:string;options:readonly {value:string;label:string}[]}>;
export type ActivityPreview=Readonly<{metrics:readonly ActivityFact[];warnings?:readonly string[]}>;
export function titleCase(value:string){return value.replaceAll('-',' ').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());}
/** One decimal where meaningful; never turn a positive cost into zero. */
export function displayNumber(value:number):string{
 if(value>0&&value<0.1)return '<0.1';
 return new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(value);
}
export function displayChance(value:number):string{
 if(value>0&&value<0.1)return '<0.1%';
 if(value<100&&value>99.9)return '<100%';
 return displayNumber(value)+'%';
}
