/** Display helpers for the Universal Combat Foundation screens. Combat contracts live in @the-pall/game-core/combat-foundation;
 * the web app never calculates combat numbers. */
export const SEVERITY_LABEL:Record<string,string>={minor:'Minor',moderate:'Moderate',severe:'Severe'};
export const percentWidth=(value:number,max:number)=>
  `${Math.max(0,Math.min(100,Math.round(100*value/Math.max(1,max))))}%`;
export const titleCase=(value:string)=>value.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
