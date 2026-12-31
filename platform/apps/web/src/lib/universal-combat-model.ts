import type {ActionGroup} from '@the-pall/game-core/combat-foundation';
/** Display helpers for the Universal Combat Foundation screens. Combat contracts live in @the-pall/game-core/combat-foundation;
 * the web app never calculates combat numbers. */
export const SEVERITY_LABEL:Record<string,string>={minor:'Minor',moderate:'Moderate',severe:'Severe'};
export const percentWidth=(value:number,max:number)=>
  `${Math.max(0,Math.min(100,Math.round(100*value/Math.max(1,max))))}%`;

export type GroupId=ActionGroup|'special';
export type Tile={id:GroupId;label:string;title:string;asset?:string;art?:string;symbol?:string};
