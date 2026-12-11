/** Presentation only: keep exact server durations and calculations unchanged. */
export function formatDuration(seconds:number):string{
 const ms=Math.max(0,Math.round(seconds*1000));
 const minutes=Math.floor(ms/60000),remainder=(ms%60000)/1000;
 return minutes?(minutes+' min'+(remainder?' '+remainder+' sec':'')):remainder+' sec';
}
