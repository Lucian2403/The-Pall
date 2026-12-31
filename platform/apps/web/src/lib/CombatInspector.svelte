<script lang="ts">
  import type {Inspector} from '@the-pall/game-core/combat-foundation';

  let {title,inspector,costs,available,reason,effect}:{
    title:string;inspector:Inspector|null;costs:readonly string[];
    available:boolean;reason:string|null;effect:string|null;
  }=$props();
  const signed=(n:number)=>n>0?`+${n}`:n<0?`−${Math.abs(n)}`:'0';
  const protectionLabels=new Set(['Target armour','Penetration','If the target guards']);
  const protection=$derived(inspector?.lines.filter(line=>protectionLabels.has(line.label))??[]);
  const secondary=$derived((inspector?.lines??[]).filter(line=>
    !protectionLabels.has(line.label)&&line.label!=='Damage before protection'&&line.label!=='Momentum cost'&&
    (line.label!=='Hit chance'||line.value.includes('(raw '))));
</script>

<section class="inspector" aria-label={`Action inspector: ${title}`}>
  <header class="inspector-heading">
    <span class="eyebrow">Action inspector</span>
    <h4>{title}</h4>
    <p class="availability" class:blocked={!available} role="status">
      {available?'Available now':'Unavailable'}{#if !available&&reason} — {reason}{/if}
    </p>
  </header>

  {#if effect}<p class="effect">{effect}</p>{/if}

  {#if inspector?.hitChance!==null&&inspector?.hitChance!==undefined||inspector?.damage||costs.length}
    <dl class="overview">
      {#if inspector?.hitChance!==null&&inspector?.hitChance!==undefined}
        <div><dt>Chance to hit</dt><dd class="metric">{inspector.hitChance}%</dd></div>
      {/if}
      {#if inspector?.damage}
        <div><dt>Damage before protection</dt><dd class="metric">{inspector.damage.min}–{inspector.damage.max}</dd></div>
      {/if}
      {#if costs.length}
        <div><dt>Cost</dt><dd>{costs.join(' · ')}</dd></div>
      {/if}
    </dl>
  {/if}

  {#if inspector&&(inspector.hitBreakdown.length||protection.length)}
    <div class="breakdowns">
      {#if inspector.hitBreakdown.length}
        <section aria-label="Accuracy modifiers">
          <h5>Accuracy modifiers</h5>
          <dl class="accuracy">
            {#each inspector.hitBreakdown as part (part.label)}
              <div><dt>{part.label}</dt><dd class:neg={part.pp<0}>{signed(part.pp)} pp</dd></div>
            {/each}
          </dl>
        </section>
      {/if}
      {#if protection.length}
        <section aria-label="Target protection">
          <h5>Target protection</h5>
          <dl class="lines">
            {#each protection as line (line.label)}
              <div><dt>{line.label}</dt><dd>{line.value}</dd></div>
            {/each}
          </dl>
        </section>
      {/if}
    </div>
  {/if}

  {#if secondary.length||inspector?.notes.length}
    <details class="calculations">
      <summary>Calculation details</summary>
      {#if secondary.length}
        <dl class="lines">
          {#each secondary as line (line.label)}
            <div><dt>{line.label==='Stamina cost'?'Stamina calculation':line.label}</dt><dd>{line.value}</dd></div>
          {/each}
        </dl>
      {/if}
      {#each inspector?.notes??[] as note (note)}<p class="note">{note}</p>{/each}
    </details>
  {/if}
</section>

<style>
  .inspector{box-sizing:border-box;min-width:0;padding:13px 16px;background:#29221eea;border:1px solid #8c6947;
    color:#ecd1a8;font:500 13px/1.45 Georgia,serif;scrollbar-color:#947651 #30281f;scrollbar-width:thin}
  .inspector-heading{border-bottom:1px solid #70543d;padding-bottom:8px}
  .eyebrow{font:700 10px/1.3 Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#c49a66}
  h4{margin:3px 0;font:700 20px/1.2 Georgia,serif;color:#f4dfb8}
  .availability{margin:4px 0 0;color:#9fd4a4;font-weight:700}
  .availability.blocked{color:#ffb4a3}
  .effect{margin:9px 0;color:#ead5ae}
  .overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,135px),1fr));gap:12px;margin:12px 0}
  .overview div{min-width:0;padding:7px 10px;border-left:2px solid #947651;background:#39291f}
  .overview dt{font:700 11px/1.4 Arial,sans-serif;color:#cdb68d}
  .overview dd{margin:4px 0 0;font-weight:700;color:#f2d9a8}
  .overview .metric{font:700 22px/1.2 Georgia,serif;font-variant-numeric:tabular-nums}
  .breakdowns{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:12px}
  .breakdowns section{min-width:0;border-top:1px solid #70543d;padding-top:8px}
  h5{margin:0 0 7px;font:700 14px/1.3 Georgia,serif;color:#edc898}
  .accuracy,.lines{margin:0;display:grid;gap:5px}
  .accuracy div{display:flex;justify-content:space-between;gap:12px}
  .accuracy dd{color:#9fd4a4;font-weight:700;white-space:nowrap}
  .accuracy dd.neg{color:#e59a8b}
  .lines div{display:grid;grid-template-columns:minmax(95px,38%) minmax(0,1fr);gap:8px}
  dt{color:#bfa579}dd{margin:0;overflow-wrap:anywhere}
  .calculations{margin-top:12px;padding-top:8px;border-top:1px solid #70543d}
  summary{cursor:pointer;color:#edc898;font-weight:700}
  summary:focus-visible{outline:2px solid #ffda9d;outline-offset:3px}
  .calculations .lines{margin-top:10px}
  .note{margin:8px 0 0;color:#b49773;font-style:italic}
</style>
