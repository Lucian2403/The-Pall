<script lang="ts">
  import './combat-shared.css';
  import ActivityLayout from '$lib/ActivityLayout.svelte';
  import CombatRoundChronicle from '$lib/CombatRoundChronicle.svelte';
  import CombatTooltip from '$lib/CombatTooltip.svelte';
  import UniversalCombatHotbar from './UniversalCombatHotbar.svelte';
  import UniversalCombatRecovery from './UniversalCombatRecovery.svelte';
  import UniversalCombatSettlement from './UniversalCombatSettlement.svelte';
  import CombatInspector from '$lib/CombatInspector.svelte';
  import {ITEM_ART} from '$lib/inventory-types';
  import {playCombatSfx} from '$lib/pall-audio';
  import type {CombatFloatingFeedback} from '$lib/millhand-combat-feedback';
  import {chronicleEvents} from '$lib/universal-combat-presentation';
  import type {
    AbilityEntry,Action,ActionEntry,CombatActorView,CombatSnapshot,Tooltip,
  } from '@the-pall/game-core/combat-foundation';
  import {SEVERITY_LABEL,percentWidth,type GroupId,type Tile} from '$lib/universal-combat-model';

  let {view,pending,errorMessage,perform,characterId,recover,feedback=[],coins=0}:{
    view:CombatSnapshot;pending:boolean;errorMessage:string;characterId:string;
    perform:(action:Action)=>Promise<void>;
    recover:(destination:'home'|'clinic',expectedCost?:number)=>Promise<void>;
    feedback?:CombatFloatingFeedback[];coins?:number;
  }=$props();

  // The established hotbar: same icons, tile size and Confirm control as the earlier fights.
  const iconBase='/ui-kit/combat-actions/';
  const ended=$derived(view.status==='finished');
  const entriesOf=(id:GroupId)=>view.actions.filter(a=>a.group===id);
  const firearm=$derived(view.player.weapon.capacity!==null);
  const hasWeaponGroup=$derived(entriesOf('weapon').length>0);
  const tiles=$derived.by<Tile[]>(()=>{
    const list:Tile[]=[{id:'attack',label:'Attack',title:'Attack',asset:'strike.webp'}];
    if(view.abilities.length)list.push({id:'special',label:'Special',title:'Special attacks',asset:'press-advantage.webp'});
    list.push({id:'defence',label:'Guard',title:'Guard',asset:'guard.webp'},
      {id:'move',label:'Move',title:'Reposition',asset:'reposition.webp'});
    if(hasWeaponGroup)list.push(firearm
      ?{id:'weapon',label:'Reload',title:'Reload, clear a malfunction or switch weapon',art:ITEM_ART.fixture_cartridge}
      :{id:'weapon',label:'Weapon',title:'Switch weapon',art:ITEM_ART.fixture_baton});
    if(entriesOf('use').length)list.push({id:'use',label:'Bandage',title:'Use a bandage',art:ITEM_ART.fixture_bandage});
    list.push({id:'recover',label:'Rest',title:'Recover',asset:'recover.webp'},
      {id:'focus',label:'Focus',title:'Focused Stance',symbol:'◎'},
      {id:'withdraw',label:'Leave',title:'Withdraw',symbol:'↩'});
    return list;
  });

  let group=$state<GroupId>('attack');
  let entryId=$state('attack:torso');
  let abilityId=$state<string|null>(null);
  let abilityZone=$state('torso');
  let detailsOpen=$state(false);

  const ability=$derived<AbilityEntry|null>(group==='special'
    ?(view.abilities.find(a=>a.id===abilityId)??view.abilities[0]??null):null);
  const zoneEntry=$derived(ability?(ability.zones.find(z=>z.zone===abilityZone)??ability.zones[0]):null);
  const selectedEntry=$derived<ActionEntry|null>(group==='special'?null
    :(view.actions.find(a=>a.id===entryId&&a.group===group)??entriesOf(group)[0]??null));
  const selectedAction=$derived<Action|null>(zoneEntry?zoneEntry.action:selectedEntry?.action??null);
  const selectedEnabled=$derived(ability?(ability.enabled&&!!zoneEntry?.enabled):selectedEntry?.enabled??false);
  const selectedReason=$derived(ability?(ability.reason??(zoneEntry&&!zoneEntry.enabled?'That target cannot be reached.':null))
    :selectedEntry?.reason??null);
  const selectedCode=$derived(ability?ability.code:selectedEntry?.code??null);
  const selectedTitle=$derived(ability?`${ability.label} — ${zoneEntry?.label??''}`:selectedEntry?.tooltip.title??'');
  const selectedTip=$derived<Tooltip|null>(ability?ability.tooltip:selectedEntry?.tooltip??null);
  const inspector=$derived(zoneEntry?zoneEntry.inspector:selectedEntry?.inspector??null);
  const activeTile=$derived(tiles.find(t=>t.id===group));
  const unavailableGroup=(id:GroupId)=>id==='special'
    ?!view.abilities.some(a=>a.enabled):!entriesOf(id).some(e=>e.enabled);
  // A tile summarises its group; a single-choice group shows that choice's own tooltip.
  function tileTip(tile:Tile):Tooltip{
    const entries=entriesOf(tile.id);
    if(tile.id==='special'){
      const any=view.abilities.find(a=>a.enabled);
      return {title:tile.title,effect:'Learned special attacks that fit the weapon in your hands.',expense:['Momentum and Stamina'],
        requirements:[],
        availability:{available:!!any,reason:any?null:(view.abilities[0]?.reason??'Not available.')}};
    }
    if(entries.length===1)return entries[0].tooltip;
    const any=entries.find(e=>e.enabled);
    return {title:tile.title,effect:entries.length?`Choose: ${entries.map(e=>e.label).join(', ')}.`:'Nothing to choose from right now.',
      expense:[],requirements:[],availability:{available:!!any,reason:any?null:(entries[0]?.reason??'Not available.')}};
  }

  function chooseGroup(id:GroupId){
    group=id;
    if(id==='special'){
      const pick=view.abilities.find(a=>a.enabled)??view.abilities[0];
      abilityId=pick?.id??null;return;
    }
    const list=entriesOf(id);
    entryId=(list.find(e=>e.enabled)??list[0])?.id??entryId;
  }
  function chooseEntry(entry:ActionEntry){group=entry.group;entryId=entry.id;}
  function chooseAbility(next:AbilityEntry){abilityId=next.id;}
  // An empty firearm gives audible feedback only: nothing is submitted, so no turn is spent.
  function commit(){
    if(pending||!selectedAction)return;
    if(!selectedEnabled){
      if(selectedCode==='empty')playCombatSfx('emptyFirearm');
      return;
    }
    void perform(selectedAction);
  }
  // Reset a selection that stopped existing (for example after a weapon switch or the last bandage).
  $effect(()=>{
    if(!tiles.some(t=>t.id===group))chooseGroup('attack');
    else if(group!=='special'&&!view.actions.some(a=>a.id===entryId&&a.group===group))chooseGroup(group);
  });
  function hotkey(event:KeyboardEvent){
    if(ended||pending||event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
    if(!/^[1-9]$/.test(event.key))return;
    const target=event.target;
    if(target instanceof HTMLElement&&target.closest('input,select,textarea,[contenteditable="true"],dialog'))return;
    const tile=tiles[Number(event.key)-1];
    if(!tile)return;
    event.preventDefault();chooseGroup(tile.id);
  }

  const resources=(a:CombatActorView)=>[
    {key:'stamina',label:'Stamina',value:a.stamina,max:a.staminaMax},
    {key:'composure',label:'Composure',value:a.composure,max:a.composureMax},
    {key:'fatigue',label:'Fatigue',value:a.fatigue,max:100},
    {key:'momentum',label:'Momentum',value:a.momentum,max:view.momentum.cap},
  ];
  const outcomeText=$derived(view.outcome==='victory'
    ?(view.endReason==='surrendered'?`${view.enemy.name} yields.`:view.endReason==='withdrew'?`${view.enemy.name} leaves the fight.`:`${view.enemy.name} can no longer continue.`)
    :view.outcome==='escaped'?'You leave the fight.':'You are defeated.');
  const portrait=$derived(view.enemy.portrait);
  const opponentDown=$derived(ended&&view.outcome==='victory');
  const chronicle=$derived(chronicleEvents(view.events));
  const hasReserve=(a:CombatActorView)=>a.weapon.loaded!==null;
</script>

<svelte:window onkeydown={hotkey}/>

{#snippet fighter(actor:CombatActorView,title:string,opponent:boolean)}
  <div class="fighter" class:opponent data-testid={opponent?'enemy-card':'player-card'}>
    <div class="fighter-top">
      <h3>{title}</h3>
      <strong class="hp-value">{actor.hp} <span>/ {actor.hpMax} HP</span></strong>
    </div>
    <div class="hp-track" role="progressbar" aria-label={title+' health'} aria-valuemin="0"
      aria-valuemax={actor.hpMax} aria-valuenow={actor.hp}>
      <span class="hp-fill" class:critical={actor.hp<=actor.hpMax/4} style:width={percentWidth(actor.hp,actor.hpMax)}></span>
    </div>
    <dl class="resources" aria-label={title+' combat resources'}>
      {#each resources(actor) as r (r.key)}
        <div class="resource">
          <div class="resource-top"><dt>{r.label}</dt><dd>{Math.round(r.value*10)/10}</dd></div>
          <span class="mini-track" aria-hidden="true"><span class={'mini-fill '+r.key} style:width={percentWidth(r.value,r.max)}></span></span>
        </div>
      {/each}
    </dl>
    <p class="weapon-line" title={`Weapon condition ${actor.weapon.condition}%`}>
      <b>{actor.weapon.name}</b>
      {#if hasReserve(actor)}
        <span class="ammo" class:empty={actor.weapon.loaded===0} data-testid={opponent?undefined:'ammo'}>
          {actor.weapon.loaded}/{actor.weapon.capacity}{#if !opponent} · {actor.weapon.reserve} spare{/if}
        </span>
      {/if}
      {#if actor.weapon.malfunction}<span class="chip alert" data-testid={opponent?undefined:'malfunction'}>Malfunction</span>{/if}
      {#if actor.bleeding>0}<span class="chip alert">Bleeding</span>{/if}
      {#if actor.cover}<span class="chip">In cover</span>{/if}
      {#if actor.focusedTurnsRemaining>0}<span class="chip">Focused</span>{/if}
    </p>
    {#if actor.injuries.length||actor.bleeding>0||actor.bandages>0}
      <details class="secondary-stats">
        <summary>More condition details</summary>
        <dl>
          {#each actor.injuries as injury (injury.zone)}
            <div><dt>{SEVERITY_LABEL[injury.severity]??injury.severity} injury</dt><dd>{injury.label}</dd></div>
          {/each}
          {#if actor.bleeding>0}<div><dt>Bleeding</dt><dd>{actor.bleeding} per round</dd></div>{/if}
          {#if !opponent&&actor.bandages>0}<div><dt>Bandages</dt><dd>{actor.bandages}</dd></div>{/if}
        </dl>
      </details>
    {/if}
  </div>
{/snippet}

<section class="battle" aria-label="Combat encounter">
  <ActivityLayout mode="workspace">
  {#snippet stage()}
  <div class="alley">
    <div class="stage-scenery">
      <div class="opponent-figure" role="img" aria-label={opponentDown?`${view.enemy.name} defeated`:view.enemy.name}>
        {#if portrait}<img src={opponentDown?portrait.down:portrait.up} alt=""/>{/if}
        <span class="scene-label figure-label">{view.enemy.name.toUpperCase()}</span>
        {#each feedback.filter(cue=>cue.target==='enemy') as cue (cue.id)}
          <span class="combat-float" class:missed={cue.kind==='miss'} aria-hidden="true">{cue.label}</span>
        {/each}
      </div>

      <aside class="parchment" aria-label="Current encounter situation">
        <div class="encounter-line">
          <h2>{ended?'The fight ends':'Round '+String(view.round).padStart(2,'0')}</h2>
          {#if !ended}<span class="distance">{view.distance.label} range{view.terrain.cover?' · cover nearby':''}</span>{/if}
        </div>
        {#if ended}
          <p class="outcome" data-testid="outcome">{outcomeText}</p>
          <UniversalCombatSettlement settlement={view.settlement}/>
          <UniversalCombatRecovery recovery={view.recovery} {pending} {coins} {recover}/>
          {#if view.recovery?.state!=='pending'}
            <a class="return-link" href={`/characters/${encodeURIComponent(characterId)}`}>Return to your character</a>
          {/if}
        {:else if view.enemyIntent}
          <p class="telegraph-title">{view.enemy.name.toUpperCase()}'S OBSERVABLE INTENTION</p>
          <p class="intent" class:heavy={view.enemyIntent.signal==='heavy threat'} data-testid="intent">{view.enemyIntent.tell}</p>
        {/if}
        <a class="codex-link" href="/codex#actions" target="_blank" rel="noreferrer">Combat Codex</a>
      </aside>
    </div>

    <section class="enemy-status" aria-label={`${view.enemy.name} combat condition`}>
      {@render fighter(view.enemy,view.enemy.name,true)}
    </section>

    {#if !ended}
      <section class="action-zone" aria-label="Combat decisions">
        <div class="action-details" aria-label="Choices for the selected action">
          <div class="chosen-heading">
            <div class="heading-title">
              {#if activeTile?.art}<img class="item-icon" src={activeTile.art} alt="" width="30" height="30"/>
              {:else if activeTile?.asset}<img src={iconBase+activeTile.asset} alt="" width="22" height="22"/>{/if}
              <span>{selectedTitle||activeTile?.title}</span>
            </div>
            {#if inspector&&(inspector.hitChance!==null||inspector.damage)}
              <span class="quick-numbers">
                {#if inspector.hitChance!==null}{inspector.hitChance}% to hit{/if}
                {#if inspector.damage} · {inspector.damage.min}–{inspector.damage.max} damage{/if}
              </span>
            {/if}
          </div>

          {#if group==='attack'}
            <div class="target-list" role="group" aria-label="Choose the body part to target">
              {#each entriesOf('attack') as entry (entry.id)}
                <CombatTooltip tip={entry.tooltip}>
                  <button type="button" class="target-line" class:selected-target={entry.id===entryId}
                    class:unavailable={!entry.enabled} aria-pressed={entry.id===entryId} aria-disabled={!entry.enabled}
                    data-testid={'choice-'+entry.id} onclick={()=>chooseEntry(entry)}>
                    <span><b>Target:</b> {entry.label}</span>
                    {#if entry.inspector.hitChance!==null}<span><b>Accuracy:</b> {entry.inspector.hitChance}%</span>{/if}
                    {#if entry.inspector.damage}<span><b>Damage:</b> {entry.inspector.damage.min}–{entry.inspector.damage.max}</span>{/if}
                  </button>
                </CombatTooltip>
              {/each}
            </div>
          {:else if group==='special'}
            <div class="choice-list" role="group" aria-label="Special attacks" data-testid="abilities">
              {#each view.abilities as entry (entry.id)}
                <CombatTooltip tip={entry.tooltip}>
                  <button type="button" class="choice" class:selected-choice={ability?.id===entry.id}
                    class:unavailable={!entry.enabled} aria-pressed={ability?.id===entry.id} aria-disabled={!entry.enabled}
                    data-testid={'ability-'+entry.id} onclick={()=>chooseAbility(entry)}>
                    <b>{entry.label}</b><span class="meta">{entry.momentumCost} Momentum</span>
                  </button>
                </CombatTooltip>
              {/each}
            </div>
            {#if ability}
              <div class="target-list" role="group" aria-label={`${ability.label} target`}>
                {#each ability.zones as z (z.zone)}
                  <button type="button" class="target-line" class:selected-target={zoneEntry?.zone===z.zone}
                    class:unavailable={!z.enabled} aria-pressed={zoneEntry?.zone===z.zone} aria-disabled={!z.enabled}
                    data-testid={'ability-zone-'+z.zone} onclick={()=>abilityZone=z.zone}>
                    <span><b>Target:</b> {z.label}</span>
                    {#if z.inspector.hitChance!==null}<span><b>Accuracy:</b> {z.inspector.hitChance}%</span>{/if}
                    {#if z.inspector.damage}<span><b>Damage:</b> {z.inspector.damage.min}–{z.inspector.damage.max}</span>{/if}
                  </button>
                {/each}
              </div>
            {/if}
          {:else}
            <div class="choice-list" role="group" aria-label={`${activeTile?.title??''} options`}>
              {#each entriesOf(group) as entry (entry.id)}
                <CombatTooltip tip={entry.tooltip}>
                  <button type="button" class="choice" class:selected-choice={entry.id===entryId}
                    class:unavailable={!entry.enabled} aria-pressed={entry.id===entryId}
                    aria-disabled={!entry.enabled} data-testid={'choice-'+entry.id} onclick={()=>chooseEntry(entry)}>
                    <span>{entry.label}</span>
                  </button>
                </CombatTooltip>
              {/each}
            </div>
          {/if}
          {#if selectedTip&&group!=='attack'}<p class="action-explanation">{selectedTip.effect}</p>{/if}
          {#if !selectedEnabled&&selectedReason}
            <p class="action-unavailable" role="status" data-testid="reason">{selectedReason}</p>
          {/if}
          {#if group==='special'&&view.abilities.some(a=>!a.enabled&&a.reason)}
            <ul class="ability-reasons" aria-label="Why a special attack is unavailable">
              {#each view.abilities.filter(a=>!a.enabled&&a.reason) as a (a.id)}<li><b>{a.label}:</b> {a.reason}</li>{/each}
            </ul>
          {/if}
        </div>

        <UniversalCombatHotbar {tiles} {group} weapon={view.player.weapon} {firearm} {pending} {selectedEnabled}
          {detailsOpen} {iconBase} {tileTip} {unavailableGroup} {chooseGroup} {commit} toggleDetails={()=>detailsOpen=!detailsOpen}/>
        {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
      </section>
    {/if}
  </div>
  {/snippet}

  {#snippet panel()}
  <div class="combat-console">
    {#if detailsOpen&&!ended}
      <div id="combat-action-inspector" class="inspector-slot"><CombatInspector title={selectedTitle||'—'} {inspector} costs={selectedTip?.expense??[]}
          available={selectedEnabled} reason={selectedReason} effect={ability?.effect??(inspector?.damage?null:selectedTip?.effect??null)}/></div>
    {/if}
    <CombatRoundChronicle events={chronicle}
      emptyText={`${view.enemy.name} stands ready. The first turn has not been committed.`}/>
    <section class="player-status" aria-label="Player combat condition">
      {@render fighter(view.player,'You',false)}
      {#each feedback.filter(cue=>cue.target==='player') as cue (cue.id)}
        <span class="combat-float" class:missed={cue.kind==='miss'} aria-hidden="true">{cue.label}</span>
      {/each}
    </section>
    {#if view.practice}<p class="practice-note" data-testid="practice-note">Practice encounter: no experience is awarded. Values are provisional.</p>{/if}
  </div>
  {/snippet}
  </ActivityLayout>
</section>

<style>
  .alley{position:relative;min-height:clamp(540px,38vw,660px);isolation:isolate;overflow:hidden;
    background:#1b222b url('/locations/alley/alley-background.webp') center/cover no-repeat}
  .opponent-figure{position:absolute;left:3%;bottom:7%;width:29%;height:84%;display:flex;flex-direction:column;
    align-items:center;justify-content:flex-end;z-index:1}
  .opponent-figure img{max-height:calc(100% - 28px);max-width:100%;object-fit:contain;object-position:center bottom;
    filter:drop-shadow(0 7px 11px #000b)}
  .figure-label{width:min(100%,250px)}
  .codex-link{font:700 10px/1.3 Arial,sans-serif;color:#5c3d26;letter-spacing:.04em;text-transform:uppercase}
  .return-link{font-weight:700;color:#5b2d16}
  .enemy-status{position:absolute;z-index:3;top:30px;left:31%;width:min(25%,380px);min-width:260px;container:enemy-status / inline-size}
  @container enemy-status (max-width:349px){
    .enemy-status .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
    .enemy-status .resource+.resource{border-left:0;padding-left:0}
  }

  .action-details{display:flex;flex-direction:column;align-items:stretch;gap:4px;box-sizing:border-box;
    width:min(100%,680px);margin:0 0 0 auto;padding:8px 15px;background:transparent;color:#352417;
    border:solid transparent;border-width:10px 14px 9px;border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png');
    border-image-slice:145 190 125 190 fill;border-image-width:10px 14px 9px;border-image-repeat:stretch}
  .chosen-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 0 4px;
    border-bottom:1px solid #b18f69;font:700 16px/1.2 Georgia,serif}
  .heading-title img{object-fit:contain;filter:brightness(.65) sepia(.2)}
  .heading-title img.item-icon{filter:none}
  .quick-numbers{font:700 12px/1.2 Georgia,serif;color:#5d3a1d;white-space:nowrap}
  .target-line{display:flex;align-items:center;gap:6px 9px;flex-wrap:wrap;width:100%;text-align:left;padding:3px 6px;
    border:1px solid transparent;background:transparent;color:#382318;cursor:pointer;font:600 12px/1.35 Georgia,serif}
  .target-line:hover{background:#f6e5c6}
  .target-line.unavailable,.choice.unavailable{opacity:.55}
  .choice-list{display:flex;flex-wrap:wrap;gap:5px}
  .choice{display:inline-flex;gap:9px;align-items:center;cursor:pointer;padding:4px 10px;background:#ecd8b0;color:#35210f;
    border:1px solid #9d7750;border-radius:3px;font:700 12px/1.2 Georgia,serif}
  .choice .meta{color:#6b4a1d;font-weight:600}
  .choice.selected-choice{background:#f6e2b6;border-color:#5b3d26;box-shadow:inset 0 0 0 1px #8b6a3e}
  .action-explanation{margin:2px 0 0;font:italic 600 12px/1.42 Georgia,serif;color:#563721}
  .action-unavailable{margin:0;color:#842a21;font:700 12px/1.4 Georgia,serif}
  .ability-reasons{margin:0;padding:0 0 0 16px;font:600 11px/1.4 Georgia,serif;color:#6b3a2a}
  .choice:focus-visible,.target-line:focus-visible{
    outline:2px solid #ffda9d;outline-offset:3px}

  .fighter{min-width:0;box-sizing:border-box;background:#29221eea;border:1px solid #8b6847;padding:15px 16px}
  .fighter h3{margin:0;font:700 clamp(17px,1.35vw,23px)/1.2 Georgia,serif;color:#f4dfb8}
  .weapon-line{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:10px 0 0;color:#e1c89f;font:13px/1.3 Georgia,serif}
  .weapon-line b{color:#f2dbb2}
  .ammo{font-variant-numeric:tabular-nums;color:#cfe0b0}.ammo.empty{color:#ff9d8a;font-weight:700}
  .chip{padding:0 6px;border:1px solid #8b6847;border-radius:9px;font:700 11px/1.5 Arial,sans-serif;color:#e8cf9f}
  .chip.alert,.alert{color:#ff9d8a;border-color:#a8503f}
  .secondary-stats{margin-top:9px;border-top:1px solid #4f3e31;padding-top:6px}
.secondary-stats dd{margin:0;color:#f0d7ac}

  .inspector-slot{grid-column:1/-1}
  .practice-note{grid-column:1/-1;margin:0;font:italic 11px/1.4 Georgia,serif;color:#a8957a}
  @container activity (min-width:1380px){
    .combat-console{grid-template-columns:minmax(0,1fr);align-content:start;border-left:1px solid #5b442f}
    .player-status .fighter{height:auto}
    .player-status .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
    .player-status .resource+.resource{border-left:0;padding-left:0}
  }

  @media(max-width:1220px){
    .enemy-status{left:29%;width:27%;min-width:230px}
    .action-zone{right:1.7%;width:77%}
    .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
    .resource+.resource{border-left:0;padding-left:0}
  }
  @media(max-width:920px){
    .alley{min-height:0}
    .stage-scenery{position:relative;min-height:350px}
    .opponent-figure{width:43%;height:89%;bottom:0;left:1%}
    .parchment{width:54%;right:2%;top:15px}
    .enemy-status{position:relative;left:auto;top:auto;width:auto;min-width:0;margin:0 12px 8px}
    .action-zone{position:relative;left:auto;right:auto;bottom:auto;width:auto;justify-items:center;padding:9px 10px;background:#211b17ef}
    .action-details{margin:0 auto}
    .combat-console{grid-template-columns:1fr}
    .resources{grid-template-columns:repeat(4,minmax(0,1fr))}
    .resource+.resource{border-left:1px solid #866447;padding-left:8px}
  }
  @media(max-width:640px){
    .stage-scenery{min-height:0;padding-top:256px}
    .opponent-figure{width:51%;height:256px;top:0;bottom:auto}
    .parchment{position:relative;top:auto;right:auto;width:94%;margin:0 auto 8px;padding:8px 10px;
      border-width:15px 18px 14px;border-image-width:15px 18px 14px}
    .parchment .intent{font-size:14px}
    .action-details{width:100%}
    .target-line span+span{border:0;padding:0}
    .combat-console{padding:9px;gap:9px}
    .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media(prefers-reduced-motion:reduce){
    .hp-fill,.mini-fill{transition:none}
    .combat-float{animation:combat-feedback-reduced 1100ms linear both}
  }
</style>
