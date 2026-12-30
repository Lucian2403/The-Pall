<script lang="ts">
  import CombatTooltip from './CombatTooltip.svelte';
  import type {CombatActorView,Tooltip} from '@the-pall/game-core/combat-foundation';
  import type {GroupId,Tile} from './universal-combat-model';
  let {tiles,group,weapon,firearm,pending,selectedEnabled,detailsOpen,iconBase,
    tileTip,unavailableGroup,chooseGroup,commit,toggleDetails}:{
    tiles:Tile[];group:GroupId;weapon:CombatActorView['weapon'];firearm:boolean;
    pending:boolean;selectedEnabled:boolean;detailsOpen:boolean;iconBase:string;
    tileTip:(tile:Tile)=>Tooltip;unavailableGroup:(id:GroupId)=>boolean;
    chooseGroup:(id:GroupId)=>void;commit:()=>void;toggleDetails:()=>void;
  }=$props();
</script>

<div class="actions-row">
  <div class="choices" role="group" aria-label="Choose a combat action" style:--tiles={tiles.length}>
    {#each tiles as tile,i (tile.id)}
      <CombatTooltip tip={tileTip(tile)}>
        <button class="action-tile" class:chosen={group===tile.id} class:unavailable={unavailableGroup(tile.id)}
          type="button" aria-pressed={group===tile.id} aria-disabled={unavailableGroup(tile.id)}
          aria-label={`${tile.title}${unavailableGroup(tile.id)?' (unavailable now)':''}`}
          data-testid={'group-'+tile.id} onclick={()=>chooseGroup(tile.id)}>
          <span class="hotkey" aria-hidden="true">{i+1}</span>
          {#if tile.art}<img class="art" src={tile.art} alt="" width="32" height="32" decoding="async"/>
          {:else if tile.asset}<img src={iconBase+tile.asset} alt="" width="32" height="32" decoding="async"/>
          {:else}<span class="symbol" aria-hidden="true">{tile.symbol}</span>{/if}
          <span class="action-name">{tile.label}</span>
          {#if tile.id==='weapon'&&firearm}
            <span class="tile-badge" class:bad={weapon.malfunction||weapon.loaded===0}
              data-testid="weapon-badge">{weapon.malfunction?'Jam':`${weapon.loaded}/${weapon.capacity}`}</span>
          {/if}
        </button>
      </CombatTooltip>
    {/each}
  </div>
  <div class="confirm-holder">
    <button class="commit" type="button" data-testid="confirm" data-pall-sfx="none"
      disabled={pending} class:unavailable={!selectedEnabled} aria-disabled={!selectedEnabled||pending}
      onclick={commit}>
      <img src={iconBase+'confirm-action.webp'} alt="" width="26" height="26"/>
      <span>{pending?'Wait':'Confirm'}</span>
    </button>
    <button type="button" class="details-toggle" data-testid="details-toggle"
      aria-expanded={detailsOpen} aria-controls="combat-action-inspector"
      onclick={toggleDetails}>{detailsOpen?'Hide details':'Details'}</button>
  </div>
</div>
<style>
  .choices{display:grid;grid-template-columns:repeat(var(--tiles),minmax(0,54px));gap:4px;min-width:0}
  .action-tile img.art{filter:none}
  .action-tile .symbol{display:grid;place-items:center;width:30px;height:30px;font:700 30px/1 Georgia,serif;
    color:#e9d9ad;text-shadow:0 0 7px #cba35f}
  .tile-badge{position:absolute;top:1px;right:3px;min-width:13px;padding:0 2px;color:#fff2d1;background:#4f5f35;
    border:1px solid #9bb26a;border-radius:2px;font:700 9px/1.25 Arial,sans-serif}
  .tile-badge.bad{background:#7a2a1d;border-color:#d98068}
  .action-tile.unavailable:not(.chosen){opacity:.45;filter:saturate(.55)}
  .action-tile:hover,.commit:hover:not(:disabled){border-color:#e9c68d}
  .commit{display:flex;align-items:center;justify-content:center;gap:3px;box-sizing:border-box;width:100%;height:36px;
    padding:2px 4px;color:#f5dfb4;background:linear-gradient(#5d472a,#3b2b1b);border:1px solid #b38d52;
    border-radius:3px;cursor:pointer;font:700 10px/1 Georgia,serif}
  .commit.unavailable{opacity:.5}
  .commit:disabled{opacity:.4;cursor:wait}
  .action-tile:focus-visible,.commit:focus-visible,.details-toggle:focus-visible{
    outline:2px solid #ffda9d;outline-offset:3px}
  @media(max-width:920px){
    .actions-row{margin:0 auto}
  }
  @media(max-width:640px){
    .actions-row{width:100%;flex-wrap:wrap;justify-content:center}
    .choices{width:100%;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}
    .action-tile{width:100%;height:53px;padding:5px 1px 1px}
    .confirm-holder{display:flex;flex-direction:row;align-items:stretch;width:100%;padding:4px 0 0;border-left:0;border-top:1px solid #816748}
    .commit{width:60%;height:31px}
    .details-toggle{width:40%;min-height:31px}
  }
  @media(prefers-reduced-motion:reduce){
    .action-tile{transition:none}
  }
</style>
