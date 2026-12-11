<script lang="ts">
 import type {ActivityFact} from './activity-presentation';
 import UiAssetIcon from './UiAssetIcon.svelte';
 let {items,layout='terms'}:{items:readonly ActivityFact[];layout?:'terms'|'metrics'}=$props();
</script>
{#if items.length}
 <dl class="activity-facts" class:metrics={layout==='metrics'}>
  {#each items as item (item.label)}
   <div class="activity-fact" class:emphasized={item.emphasis} class:icon-row={Boolean(item.icon)}>
    <dt>{item.label}</dt>
    <dd class:with-icon={Boolean(item.icon)}>{#if item.icon}<UiAssetIcon name={item.icon}/>{/if}<span>{item.value}</span></dd>
   </div>
  {/each}
 </dl>
{/if}
<style>
 .activity-facts{margin:0 0 18px;padding:3px 12px;border:1px solid #94704455;border-radius:8px;background:#b48a462b;color:var(--activity-ink,#28170d);font:400 var(--activity-copy-size,18px)/1.36 var(--pall-font-reading,Georgia,serif)}
 .activity-fact{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;padding:8px 3px;align-items:start;border-bottom:1px solid #94704444}
 .activity-fact:last-child{border-bottom:0}
 .activity-fact.icon-row{align-items:center}
 dt{color:var(--activity-label-ink,#4d311c);font-weight:600;overflow-wrap:anywhere}
 dd{margin:0;color:var(--activity-ink,#28170d);font-weight:500;min-width:0;overflow-wrap:anywhere}
 dd.with-icon{display:flex;align-items:center;gap:6px;--ui-icon-size:28px}
 dd.with-icon>span{min-width:0;overflow-wrap:anywhere}
 .emphasized dd{font-size:19px;font-weight:700;line-height:1.28}
 .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,128px),1fr));gap:10px;padding:10px 12px;margin-bottom:10px}
 .metrics .activity-fact{display:flex;flex-direction:column;gap:3px;align-items:start;border:0;padding:3px 4px}
 .metrics dt{font-size:16px}
 .metrics dd{font-size:19px;line-height:1.2;font-variant-numeric:tabular-nums}
 .metrics .emphasized dd{font-size:clamp(20px,4.4cqw,25px)}
 @container activity-panel (max-width:340px){.activity-fact{grid-template-columns:1fr;gap:2px;padding:6px 0}}
</style>
