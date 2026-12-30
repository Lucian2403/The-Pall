<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {Tooltip} from '@the-pall/game-core/combat-foundation';

  let {tip,children,align='start'}:{tip:Tooltip;children:Snippet;align?:'start'|'end'}=$props();
  const id=$props.id();
  let visible=$state(false);

  // Capture activation before the selected action can replace its control.
  function interactions(node:HTMLElement){
    const enter=(event:PointerEvent)=>{if(event.pointerType==='mouse')visible=true;};
    const dismiss=()=>{visible=false;};
    const focus=(event:FocusEvent)=>{
      visible=event.target instanceof HTMLElement&&event.target.matches(':focus-visible');
    };
    node.addEventListener('pointerenter',enter);
    node.addEventListener('pointerleave',dismiss);
    node.addEventListener('pointerdown',dismiss,true);
    node.addEventListener('click',dismiss,true);
    node.addEventListener('focusin',focus);
    node.addEventListener('focusout',dismiss);
    return {destroy(){
      node.removeEventListener('pointerenter',enter);
      node.removeEventListener('pointerleave',dismiss);
      node.removeEventListener('pointerdown',dismiss,true);
      node.removeEventListener('click',dismiss,true);
      node.removeEventListener('focusin',focus);
      node.removeEventListener('focusout',dismiss);
    }};
  }
</script>

<!-- The tooltip text comes from the same server projection that resolves the action. -->
<span class="tip-host" use:interactions aria-describedby={id}>
  {@render children()}
  <span class="tip" class:end={align==='end'} class:visible role="tooltip" {id}>
    <strong class="tip-title">{tip.title}</strong>
    <span class="tip-effect">{tip.effect}</span>
    {#if tip.expense.length}
      <span class="tip-row"><b>Cost:</b> {tip.expense.join(' · ')}</span>
    {/if}
    {#if tip.requirements.length}
      <span class="tip-row"><b>Requires:</b> {tip.requirements.join(' · ')}</span>
    {/if}
    <span class="tip-row" class:blocked={!tip.availability.available}>
      <b>{tip.availability.available?'Available now':'Unavailable'}</b>
      {#if tip.availability.reason} — {tip.availability.reason}{/if}
    </span>
  </span>
</span>

<style>
  .tip-host{position:relative;display:inline-flex;min-width:0}
  .tip{position:absolute;z-index:30;left:0;bottom:calc(100% + 8px);width:max-content;max-width:min(290px,80vw);
    display:none;flex-direction:column;gap:4px;box-sizing:border-box;padding:9px 11px;text-align:left;
    background:#211a15;color:#f0dcb8;border:1px solid #a98152;border-radius:4px;
    box-shadow:0 8px 24px #000c;font:500 12px/1.4 Georgia,serif;pointer-events:none}
  .tip.end{left:auto;right:0}
  .tip.visible{display:flex}
  .tip-title{font:700 13px/1.3 Georgia,serif;color:#ffe7bd}
  .tip-row{color:#d9c299}
  .tip-row b{color:#f2d9a8}
  .tip-row.blocked{color:#e59a8b}
  .tip-row.blocked b{color:#ffb4a3}
</style>
