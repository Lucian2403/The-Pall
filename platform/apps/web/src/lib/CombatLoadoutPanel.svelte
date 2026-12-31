<script lang="ts">
  import type {CombatLoadoutResponse} from '@the-pall/game-core/combat-foundation';
  import {SEVERITY_LABEL} from './universal-combat-model';
  import {titleCase} from './activity-presentation';

  let {characterId,revision}:{characterId:string;revision:number}=$props();
  let data=$state<CombatLoadoutResponse|null>(null);
  let error=$state('');
  let epoch=0;

  // Numbers come from the combat engine's own definitions; nothing is calculated here.
  async function load(id:string,_revision:number){
    const mine=++epoch;
    try{
      const response=await fetch('/api/characters/'+encodeURIComponent(id)+'/combat/loadout',{cache:'no-store'});
      if(!response.ok)throw Error(response.status===503?'Combat statistics need the combat database migration.':'Combat statistics are unavailable.');
      const body=await response.json() as CombatLoadoutResponse;
      if(mine===epoch){data=body;error='';}
    }catch(cause){if(mine===epoch)error=cause instanceof Error?cause.message:'Combat statistics are unavailable.';}
  }
  $effect(()=>{void load(characterId,revision);});
  const pp=(n:number)=>n>0?`+${n}`:n<0?`−${Math.abs(n)}`:'0';
  const pct=(n:number)=>`${Math.round(n*1000)/10}%`;
</script>

<details class="combat-stats" open>
  <summary>Combat statistics</summary>
  {#if error}<p class="muted">{error}</p>
  {:else if !data}<p class="muted">Loading…</p>
  {:else}
    {#each data.weapons.filter(w=>w.active) as w (w.instanceId)}
      <section class="weapon" aria-label={`Equipped weapon: ${w.name}`} data-testid="loadout-weapon">
        <h4>{w.name} <small>{titleCase(w.damageType)} · {titleCase(w.attackProfile)}</small></h4>
        <dl>
          <div><dt>Damage</dt><dd>{w.damage.min}–{w.damage.max}
            <small>(weapon {w.damage.baseMin}–{w.damage.baseMax}{w.damage.strengthBonus>0?`, Strength +${pct(w.damage.strengthBonus)}`:''}{w.damage.conditionPenalty>0?`, condition −${pct(w.damage.conditionPenalty)}`:''})</small></dd></div>
          <div><dt>Accuracy</dt><dd>{w.accuracyPp}%
            <small>({w.accuracyBreakdown.map(b=>`${b.label} ${pp(b.pp)}`).join(', ')})</small></dd></div>
          <div><dt>Stamina per attack</dt><dd>{w.stamina.value}
            <small>(base {w.stamina.base}{w.stamina.masteryReduction?`, mastery −${pct(w.stamina.masteryReduction)}`:''}{w.stamina.attributeDiscount?`, ${w.stamina.handling} −${pct(w.stamina.attributeDiscount)}`:''})</small></dd></div>
          <div><dt>Action speed</dt><dd>{w.speed.value}<small> (weapon {w.speed.base}{w.speed.mastery?`, mastery +${w.speed.mastery}`:''})</small></dd></div>
          <div><dt>Mastery</dt><dd>{w.specialization?`${w.specialization} rank ${w.rank}`:'None'}</dd></div>
          <div><dt>Condition</dt><dd>{w.condition.percent}%{w.condition.usable?'':' — broken'}</dd></div>
          {#if w.ranged}
            <div><dt>Loaded</dt><dd>{w.ranged.loaded}/{w.ranged.capacity}{w.ranged.malfunction?' — malfunction':''}</dd></div>
            <div><dt>Malfunction chance</dt><dd>{w.ranged.malfunctionPp} pp</dd></div>
          {/if}
        </dl>
        <table aria-label="Reach by distance">
          <thead><tr>{#each w.reach as r (r.distance)}<th scope="col">{r.label}</th>{/each}</tr></thead>
          <tbody><tr>{#each w.reach as r (r.distance)}<td>{r.penaltyPp===null?'None':titleCase(r.grade)+(r.penaltyPp?` −${r.penaltyPp}`:'')}</td>{/each}</tr></tbody>
        </table>
      </section>
    {:else}
      <p class="muted">No weapon equipped: you fight unarmed.</p>
    {/each}
    <section class="protection" aria-label="Protection" data-testid="loadout-protection">
      <h4>Protection</h4>
      <table>
        <thead><tr><th scope="col">Zone</th><th scope="col">Item</th><th scope="col">Blunt</th><th scope="col">Sharp</th><th scope="col">Ballistic</th></tr></thead>
        <tbody>
          {#each data.protection.zones as z (z.zone)}
            <tr><th scope="row">{titleCase(z.zone)}</th><td>{z.item?`${z.item} (${z.condition}%)`:'—'}</td>
              <td>{z.protection?.blunt??0}</td><td>{z.protection?.sharp??0}</td><td>{z.protection?.ballistic??0}</td></tr>
          {/each}
        </tbody>
      </table>
      <p class="line">Guard: melee {data.protection.guard.melee}% · arrow {data.protection.guard.arrow}% · ballistic {data.protection.guard.ballistic}%</p>
      <p class="line">Movement Stamina: {data.protection.movement.stamina}
        <small>(base {data.protection.movement.base} × clothing {data.protection.movement.clothingMultiplier}
          × boots {1-data.protection.movement.bootDiscount} × Dexterity {Math.round((1-data.protection.movement.dexterityDiscount)*1000)/1000})</small></p>
    </section>
    {#if data.injuries.length||data.bleeding.length}
      <section aria-label="Injuries"><h4>Injuries</h4>
        <ul>
          {#each data.injuries as i (i.zone)}<li>{SEVERITY_LABEL[i.severity]??i.severity} injury: {titleCase(i.zone)}</li>{/each}
          {#if data.bleeding.length}<li class="alert">Bleeding {data.bleeding.reduce((n,b)=>n+b.perRound,0)} Health per round</li>{/if}
        </ul>
      </section>
    {/if}
    <p class="muted"><a href="/codex#weapons" target="_blank" rel="noreferrer">Combat Codex</a></p>
  {/if}
</details>

<style>
  .combat-stats{margin:10px 0 0;padding:8px 10px;border:1px solid #7f5f3d;border-radius:4px;background:#1a1411d8;color:#ead5ae;font:500 12px/1.4 Georgia,serif}
  summary{cursor:pointer;font:700 12px/1.3 Georgia,serif;letter-spacing:.04em;text-transform:uppercase;color:#f2d9a8}
  h4{margin:8px 0 4px;font:700 13px/1.3 Georgia,serif}h4 small{font-weight:500;color:#bfa579}
  dl{margin:0;display:grid;gap:2px}dl div{display:grid;grid-template-columns:minmax(110px,36%) 1fr;gap:8px}
  dt{color:#bfa579;font-weight:700}dd{margin:0}small{color:#a8957a}
  table{border-collapse:collapse;margin:6px 0;width:100%}
  th,td{padding:3px 6px;border:1px solid #5d4730;text-align:left}
  .muted{margin:6px 0 0;color:#a8957a}.line{margin:3px 0}.alert{color:#ff9d8a}
  ul{margin:0;padding-left:16px}
</style>
