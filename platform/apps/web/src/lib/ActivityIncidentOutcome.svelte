<script lang="ts">
 import {CONDITION_UNITS_PER_POINT as U,type IncidentFeedback} from '@the-pall/game-core';
 import {formatDuration} from './format-duration';
 import {displayNumber} from './activity-presentation';
 let {feedback,settled=false}:{feedback:IncidentFeedback;settled?:boolean}=$props();
 const expenditure=$derived((['stamina','composure'] as const).flatMap(resource=>{
  const label=resource==='stamina'?'Stamina':'Composure';
  return feedback.spent[resource]||feedback.unmet[resource]?
   [label+' spent: '+displayNumber(feedback.spent[resource]/U)+(feedback.unmet[resource]?' ('+displayNumber(feedback.unmet[resource]/U)+' additional unmet exertion)':'')]:[];
 }).join(' · '));
</script>
<section class="incident-outcome" aria-label="Incident outcome" role="status">
 <p class="activity-explanation">{feedback.description}</p>
 <p>{feedback.corrected&&feedback.completeTotal?'Total additional time':'Additional time'}: {formatDuration(feedback.durationMs/1000)} · {expenditure||'No Stamina or Composure spent'}</p>
 {#if feedback.corrected&&!feedback.completeTotal}<p>Earlier incident expenditure was not recorded; only the correction is shown.</p>{/if}
 {#if feedback.lossPercentagePoints>0}<p>Irreversible loss: {feedback.lossPercentagePoints} percentage points of usable work.</p>{/if}
 {#if feedback.correctionRequired}<p><strong>{settled?'Required correction was not completed.':'Correction required.'}</strong></p>{/if}
</section>
<style>
 .incident-outcome{border-top:1px solid var(--activity-rule,#9c754b);margin:12px 0;padding:8px 0;color:var(--activity-ink,#20140c)}
 p{margin:4px 0;overflow-wrap:anywhere}
</style>
