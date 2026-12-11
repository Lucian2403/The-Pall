<script lang="ts">
 import {uiAssets,type UiIconName} from './ui-assets';
 let {name}:{name:UiIconName}=$props();
 const asset=$derived(uiAssets.icons[name]);
 let failed=$state<string|null>(null);
</script>

{#if failed!==asset.src}
 <span class="ui-asset-icon" data-ui-icon={name} aria-hidden="true">
  <img src={asset.src} alt="" style:--icon-scale={asset.scale} onerror={()=>{failed=asset.src;}}/>
 </span>
{/if}
<style>
 .ui-asset-icon{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;width:var(--ui-icon-size,28px);height:var(--ui-icon-size,28px);overflow:hidden;vertical-align:middle;pointer-events:none}
 img{display:block;width:100%;height:100%;object-fit:contain;transform:scale(var(--icon-scale));transform-origin:center}
</style>
