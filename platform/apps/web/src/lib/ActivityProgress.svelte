<script lang="ts">
  import {formatDuration} from './format-duration';
  import {activityClock,activityNow,type ActivityClockSample} from './activity-clock';
  import {activityRemainingSeconds, activityProgress, type ActivityRun} from '@the-pall/game-core';
  let {activity, clock, compact=false}: {activity: ActivityRun; clock:ActivityClockSample;compact?:boolean} = $props();
  const now=$derived(activityNow(clock,$activityClock));
  const remaining = $derived(activityRemainingSeconds(activity, now));
  const progress = $derived(activityProgress(activity, now));
  const workPhase=$derived(activity.accountingPolicy==='productive_work'?activity.work.state.phase:null);
</script>

<div class="activity-progress" class:compact>
  {#if compact||workPhase!=='awaiting_decision'}<p aria-live="off">{workPhase==='break'?'Taking a break':workPhase==='awaiting_decision'?'Decision needed':workPhase==='resolving_incident'?'Resolving incident':workPhase==='abandoned'?'Abandoned':workPhase==='completed'?'Completed':workPhase==='working'&&activity.accountingPolicy==='productive_work'&&activity.work.nextBoundaryAt&&now>=Date.parse(activity.work.nextBoundaryAt)?'Checking…':remaining > 0 ? formatDuration(remaining) + ' remaining' : 'Finishing…'}</p>{/if}
  <progress max="100" value={progress} aria-label={activity.label + ' progress'}></progress>
</div>

<style>
  .activity-progress{margin:12px 0}
  .activity-progress p{margin:6px 0}
  .activity-progress.compact{margin:0;min-width:85px}
  .compact p{font-size:12px;margin:0 0 3px;white-space:nowrap}
  .compact progress{height:5px}
  progress{display:block;width:100%;height:12px;accent-color:#9d743d}
</style>
