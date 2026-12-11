<script lang="ts">
 import {uiAssets} from './ui-assets';
 let {label,ariaLabel,class:className='',disabled=false,onclick}:{
  label:string;ariaLabel?:string;class?:string;disabled?:boolean;onclick:()=>void
 }=$props();
 let ready=$state(false),failed=$state(false);
</script>
<button type="button" class={'ui-framed-action '+className} class:frame-ready={ready}
 {disabled} aria-label={ariaLabel??label} {onclick}>
 {#if !failed}
  <img class="action-frame" src={uiAssets.frames.dark} alt="" aria-hidden="true"
   onload={()=>{ready=true;}} onerror={()=>{ready=false;failed=true;}}/>
 {/if}
 <span>{label}</span>
</button>
<style>
 .ui-framed-action{
  position:relative;isolation:isolate;box-sizing:border-box;display:inline-grid;place-items:center;
  width:min(100%,210px);min-height:44px;aspect-ratio:4.55;max-width:100%;overflow:hidden;
  padding:4px 12px;border:0;border-radius:4px;background:#4c3220;color:#fff0ce;
  font:400 16px/1.2 var(--pall-font-reading,Georgia,serif);text-align:center;text-shadow:none;cursor:pointer;
 }
 .frame-ready{background:transparent}
 .action-frame{position:absolute;left:50%;top:50%;width:111.5%;max-width:none;height:auto;transform:translate(-50%,-50%);visibility:hidden;pointer-events:none}
 .frame-ready .action-frame{visibility:visible}
 span{position:relative;z-index:1;overflow-wrap:anywhere;min-width:0}
 .ui-framed-action:hover:not(:disabled){filter:brightness(1.14)}
 .ui-framed-action:active:not(:disabled){filter:brightness(.94)}
 .ui-framed-action:focus-visible{outline:2px solid #5a3615;outline-offset:2px}
 .ui-framed-action:disabled{opacity:.55;cursor:default}
</style>
