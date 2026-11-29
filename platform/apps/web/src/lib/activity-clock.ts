import {readable} from 'svelte/store';
import type {ActivityStatusSnapshot} from '@the-pall/game-core';

/** Capture once when an authoritative snapshot arrives, never when a view mounts. */
export type ActivityClockSample=Readonly<{serverNow:string;receivedAt:number}>;
export type TimedActivityStatus=ActivityStatusSnapshot&{clock:ActivityClockSample};
export function sampleActivityClock(serverNow:string,receivedAt=performance.now()):ActivityClockSample{
  return {serverNow,receivedAt};
}
export function activityNow(sample:ActivityClockSample,monotonicNow:number):number{
  return Date.parse(sample.serverNow)+Math.max(0,monotonicNow-sample.receivedAt);
}

/** One presentation clock for every mounted activity indicator. No network IO. */
export const activityClock=readable(0,set=>{
  if(typeof window==='undefined')return;
  const tick=()=>set(performance.now());
  tick();
  const timer=window.setInterval(tick,250);
  return ()=>window.clearInterval(timer);
});
