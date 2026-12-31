<script lang="ts">
  import type {CombatSnapshot} from '@the-pall/game-core/combat-foundation';
  let {settlement}:{settlement:CombatSnapshot['settlement']}=$props();
  const experience=$derived(settlement?.experience);
  const XP_REASON:Record<string,string>={victory:'Victory',defeat:'Defeat',withdrawal:'Withdrawal',
    insufficient:'Not enough meaningful actions (2 needed)',practice:'Practice fight: no experience'};
</script>

{#if experience}
  <p class="xp-line">
    {#if experience.reason==='practice'||experience.reason==='insufficient'}
      <span data-testid="xp" hidden>{experience.armsXp}</span>
      <span data-testid="xp-reason">{XP_REASON[experience.reason]}</span>
    {:else}
      Arms experience <b data-testid="xp">{experience.armsXp}</b>
      <span class="xp-basis" data-testid="xp-reason">{XP_REASON[experience.reason]}</span>
    {/if}
  </p>
  {#if experience.baseXp>0}
    <p class="xp-basis" data-testid="xp-learning">{experience.baseXp} base × {experience.learningPercent}% (Arms {experience.armsLevel} vs recommended {experience.recommendedArms})</p>
  {/if}
{/if}
{#if settlement}
  <details class="consequences">
    <summary>Fight consequences</summary>
    <dl class="settlement" aria-label="Fight consequences">
      <div><dt>Health</dt><dd>{settlement.state.hp}</dd></div>
      <div><dt>Stamina</dt><dd>{Math.round(settlement.state.stamina*10)/10}</dd></div>
      <div><dt>Fatigue</dt><dd>{Math.round(settlement.state.fatigue*10)/10}</dd></div>
      <div><dt>Injuries</dt><dd>{settlement.state.injuries.length}</dd></div>
      <div><dt>Bleeding</dt><dd>{settlement.state.bleeds.reduce((n,b)=>n+b.perRound,0)} per round</dd></div>
      <div><dt>Meaningful actions</dt><dd>{settlement.experience.meaningfulActions}</dd></div>
    </dl>
  </details>
  <p class="after">Your condition, equipment and ammunition are saved as they now stand.</p>
{/if}
<style>
  .xp-line{font:600 14px/1.4 Georgia,serif}
  .xp-basis{font:italic 600 12px/1.4 Georgia,serif;color:#5b4129}
  .consequences{margin:0 0 6px;font:600 12px/1.4 Georgia,serif}
  .consequences summary{cursor:pointer;color:#5b4129}
  .settlement{display:grid;grid-template-columns:repeat(2,1fr);gap:3px 12px;margin:6px 0 0;font-size:12px}
  .settlement div{display:flex;justify-content:space-between;border-bottom:1px solid #baa17f}
  .settlement dd{margin:0;font-weight:700}
</style>
