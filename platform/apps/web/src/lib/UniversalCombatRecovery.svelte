<script lang="ts">
  import type {CombatSnapshot} from '@the-pall/game-core/combat-foundation';
  let {recovery,pending,coins,recover}:{
    recovery:CombatSnapshot['recovery'];pending:boolean;coins:number;
    recover:(destination:'home'|'clinic',expectedCost?:number)=>Promise<void>;
  }=$props();
</script>

{#if recovery?.state==='pending'}
  <section class="recovery" aria-label="Where do you wake up?" data-testid="recovery">
    <h3>You wake up…</h3>
    <p>Choose where you recover. Your injuries, remaining strength, equipment condition and ammunition stay as they are, except where treated.</p>
    <div class="recovery-choices">
      {#if recovery.options.includes('home')}
        <button type="button" disabled={pending} data-testid="recover-home" onclick={()=>recover('home')}>
          <b>At Home · free</b><span>Bleeding stops and you have 1 Health. Injuries remain. Rest at Home to recover Health.</span>
        </button>
      {/if}
      {#if recovery.options.includes('clinic')&&recovery.clinic}
        {@const clinic=recovery.clinic}
        {@const short=coins<clinic.cost}
        <button type="button" disabled={pending||short} data-testid="recover-clinic" onclick={()=>recover('clinic',clinic.cost)}>
          <b>At the Clinic · <span data-testid="clinic-cost">{clinic.cost}</span> coins</b>
          <span>Immediate treatment: Health, Stamina and Composure to maximum, Fatigue cleared, {clinic.injuryCount} {clinic.injuryCount===1?'injury':'injuries'} and any bleeding treated. All included in the price.</span>
          {#if short}<span class="short" data-testid="clinic-short">You have {coins} coins. Recover at Home instead; it is free.</span>{/if}
        </button>
      {/if}
    </div>
  </section>
{:else if recovery?.state==='recovered'}
  <p class="after" data-testid="recovered">You woke up {recovery.choice==='home'?'at Home':'at the Clinic'}.</p>
{/if}
<style>
  .recovery{margin:8px 0;padding:8px 10px;border:1px solid #8a6040;background:#f0e1c4}
  .recovery h3{margin:0 0 4px;font:700 15px/1.2 Georgia,serif}
  .recovery-choices{display:grid;gap:6px}
  .recovery-choices button{display:grid;gap:2px;text-align:left;cursor:pointer;padding:7px 10px;color:#2b1c11;background:#e2cba3;border:1px solid #8a6040;font:13px/1.35 Georgia,serif}
  .recovery-choices button:disabled{opacity:.5;cursor:wait}
  .recovery-choices span{font-size:12px;color:#4a3320}
  .recovery-choices .short{color:#842a21;font-weight:700}
</style>
