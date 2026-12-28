<script lang="ts">
  import type {CombatInspectorData} from './universal-combat-model';

  let {title,inspector}:{title:string;inspector:CombatInspectorData|null}=$props();
  const signed=(n:number)=>n>0?`+${n}`:n<0?`−${Math.abs(n)}`:'0';
</script>

<!-- Existing action inspector: the current numeric calculation, not an outdated preview. -->
<section class="inspector" aria-label={`Action inspector: ${title}`}>
  <h4>Action inspector — {title}</h4>
  {#if !inspector||!inspector.lines.length}
    <p class="empty">Nothing to calculate for this action.</p>
  {:else}
    {#if inspector.hitChance!==null}
      <div class="hit">
        <strong class="hit-value">{inspector.hitChance}%</strong><span>chance to hit</span>
      </div>
      <ul class="breakdown" aria-label="Hit chance breakdown">
        {#each inspector.hitBreakdown as part (part.label)}
          <li><span>{part.label}</span><b class:neg={part.pp<0}>{signed(part.pp)} pp</b></li>
        {/each}
      </ul>
    {/if}
    <dl class="lines">
      {#each inspector.lines as line (line.label)}
        <div><dt>{line.label}</dt><dd>{line.value}</dd></div>
      {/each}
    </dl>
    {#each inspector.notes as note (note)}<p class="note">{note}</p>{/each}
  {/if}
</section>

<style>
  .inspector{box-sizing:border-box;padding:9px 11px;background:#1a1411f0;border:1px solid #7f5f3d;
    border-radius:4px;color:#ead5ae;font:500 12px/1.45 Georgia,serif;max-height:260px;overflow:auto}
  h4{margin:0 0 6px;font:700 12px/1.3 Georgia,serif;letter-spacing:.04em;text-transform:uppercase;color:#f2d9a8}
  .hit{display:flex;align-items:baseline;gap:7px;margin:0 0 4px}
  .hit-value{font:700 22px/1 Georgia,serif;color:#ffe6b3}
  .breakdown{list-style:none;margin:0 0 7px;padding:0;display:grid;gap:1px}
  .breakdown li{display:flex;justify-content:space-between;gap:12px;color:#cdb68d}
  .breakdown b{color:#9fd4a4}.breakdown b.neg{color:#e59a8b}
  .lines{margin:0;display:grid;gap:3px}
  .lines div{display:grid;grid-template-columns:minmax(110px,34%) 1fr;gap:8px}
  dt{color:#bfa579;font-weight:700}dd{margin:0;overflow-wrap:anywhere}
  .note,.empty{margin:7px 0 0;color:#a8957a;font-style:italic}
</style>
