<script lang="ts">
  import ActivityLayout from '$lib/ActivityLayout.svelte';
  import CombatRoundChronicle from '$lib/CombatRoundChronicle.svelte';
  import CombatTooltip from '$lib/CombatTooltip.svelte';
  import CombatInspector from '$lib/CombatInspector.svelte';
  import {ITEM_ART} from '$lib/inventory-types';
  import {playCombatSfx} from '$lib/pall-audio';
  import type {CombatFloatingFeedback} from '$lib/millhand-combat-feedback';
  import type {CombatEventView} from '$lib/millhand-combat-model';
  import type {
    CombatActionEntry,CombatAbilityEntry,CombatActorSummary,CombatTooltipData,
    FoundationAction,FoundationCombatView,
  } from '$lib/universal-combat-model';
  import {SEVERITY_LABEL,percentWidth} from '$lib/universal-combat-model';

  let {view,pending,errorMessage,perform,characterId,recover,feedback=[],coins=0}:{
    view:FoundationCombatView;pending:boolean;errorMessage:string;characterId:string;
    perform:(action:FoundationAction)=>Promise<void>;
    recover:(destination:'home'|'clinic',expectedCost?:number)=>Promise<void>;
    feedback?:CombatFloatingFeedback[];coins?:number;
  }=$props();

  const XP_REASON:Record<string,string>={victory:'Victory',defeat:'Defeat',withdrawal:'Withdrawal',
    insufficient:'Not enough meaningful actions (2 needed)',practice:'Practice fight: no experience'};

  // The established hotbar: same icons, tile size and Confirm control as the earlier fights.
  const iconBase='/ui-kit/combat-actions/';
  type GroupId='attack'|'special'|'defence'|'move'|'recover'|'focus'|'weapon'|'use'|'withdraw';
  type Tile={id:GroupId;label:string;title:string;asset?:string;art?:string;symbol?:string};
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

  const ability=$derived<CombatAbilityEntry|null>(group==='special'
    ?(view.abilities.find(a=>a.id===abilityId)??view.abilities[0]??null):null);
  const zoneEntry=$derived(ability?(ability.zones.find(z=>z.zone===abilityZone)??ability.zones[0]):null);
  const selectedEntry=$derived<CombatActionEntry|null>(group==='special'?null
    :(view.actions.find(a=>a.id===entryId&&a.group===group)??entriesOf(group)[0]??null));
  const selectedAction=$derived<FoundationAction|null>(zoneEntry?zoneEntry.action:selectedEntry?.action??null);
  const selectedEnabled=$derived(ability?(ability.enabled&&!!zoneEntry?.enabled):selectedEntry?.enabled??false);
  const selectedReason=$derived(ability?(ability.reason??(zoneEntry&&!zoneEntry.enabled?'That target cannot be reached.':null))
    :selectedEntry?.reason??null);
  const selectedCode=$derived(ability?ability.code:selectedEntry?.code??null);
  const selectedTitle=$derived(ability?`${ability.label} — ${zoneEntry?.label??''}`:selectedEntry?.tooltip.title??'');
  const selectedTip=$derived<CombatTooltipData|null>(ability?ability.tooltip:selectedEntry?.tooltip??null);
  const inspector=$derived(zoneEntry?zoneEntry.inspector:selectedEntry?.inspector??null);
  const activeTile=$derived(tiles.find(t=>t.id===group));
  const unavailableGroup=(id:GroupId)=>id==='special'
    ?!view.abilities.some(a=>a.enabled):!entriesOf(id).some(e=>e.enabled);
  // A tile summarises its group; a single-choice group shows that choice's own tooltip.
  function tileTip(tile:Tile):CombatTooltipData{
    const entries=entriesOf(tile.id);
    if(tile.id==='special'){
      const any=view.abilities.find(a=>a.enabled);
      return {title:tile.title,effect:'Learned special attacks that fit the weapon in your hands.',expense:['Momentum and Stamina'],
        requirements:['Learned ability','Compatible weapon'],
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
  function chooseEntry(entry:CombatActionEntry){group=entry.group as GroupId;entryId=entry.id;}
  function chooseAbility(next:CombatAbilityEntry){abilityId=next.id;}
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

  const resources=(a:CombatActorSummary)=>[
    {key:'stamina',label:'Stamina',value:a.stamina,max:a.staminaMax},
    {key:'composure',label:'Composure',value:a.composure,max:a.composureMax},
    {key:'fatigue',label:'Fatigue',value:a.fatigue,max:100},
    {key:'momentum',label:'Momentum',value:a.momentum,max:100},
  ];
  const outcomeText=$derived(view.outcome==='victory'
    ?(view.endReason==='surrendered'?`${view.enemy.name} yields.`:view.endReason==='withdrew'?`${view.enemy.name} leaves the fight.`:`${view.enemy.name} can no longer continue.`)
    :view.outcome==='escaped'?'You leave the fight.':'You are defeated.');
  // Opponents reuse the established portraits; the practice opponents have none of their own.
  const portrait=$derived(/dagger/i.test(view.enemy.name)
    ?{up:'/locations/stitcher/owler.webp',down:'/locations/stitcher/owler-defeated.webp'}
    :{up:'/characters/flint/flint-standing.webp',down:'/characters/flint/flint-defeated.webp'});
  const opponentDown=$derived(ended&&view.outcome==='victory');
  const chronicle=$derived(view.events.filter(e=>e.kind!=='intent') as unknown as CombatEventView[]);
  const hasReserve=(a:CombatActorSummary)=>a.weapon.loaded!==null;
  const experience=$derived(view.settlement?.experience);
</script>

<svelte:window onkeydown={hotkey}/>

{#snippet fighter(actor:CombatActorSummary,title:string,opponent:boolean)}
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
        <img src={opponentDown?portrait.down:portrait.up} alt=""/>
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
          {#if experience}
            <p class="xp-line">
              {#if experience.reason==='practice'||experience.reason==='insufficient'}
                <span data-testid="xp" hidden>{experience.armsXp}</span>
                <span data-testid="xp-reason">{XP_REASON[experience.reason]}</span>
              {:else}
                Arms experience <b data-testid="xp">{experience.armsXp}</b>
                <span class="xp-basis" data-testid="xp-reason">{XP_REASON[experience.reason]}</span>
              {/if}
            </p>
            {#if experience.baseXp>0}
              <p class="xp-basis" data-testid="xp-learning">{experience.baseXp} base × {experience.learningPercent}% (Arms {experience.armsLevel} vs recommended {experience.recommendedArms})</p>
            {/if}
          {/if}
          {#if view.settlement}
            <details class="consequences">
              <summary>Fight consequences</summary>
              <dl class="settlement" aria-label="Fight consequences">
                <div><dt>Health</dt><dd>{view.settlement.state.hp}</dd></div>
                <div><dt>Stamina</dt><dd>{Math.round(view.settlement.state.stamina*10)/10}</dd></div>
                <div><dt>Fatigue</dt><dd>{Math.round(view.settlement.state.fatigue*10)/10}</dd></div>
                <div><dt>Injuries</dt><dd>{view.settlement.state.injuries.length}</dd></div>
                <div><dt>Bleeding</dt><dd>{view.settlement.state.bleeds.reduce((n,b)=>n+b.perRound,0)} per round</dd></div>
                <div><dt>Meaningful actions</dt><dd>{view.settlement.experience.meaningfulActions}</dd></div>
              </dl>
            </details>
            <p class="after">Your condition, equipment and ammunition are saved as they now stand.</p>
          {/if}
          {#if view.recovery?.state==='pending'}
            <section class="recovery" aria-label="Where do you wake up?" data-testid="recovery">
              <h3>You wake up…</h3>
              <p>Choose where you recover. Your injuries, remaining strength, equipment condition and ammunition stay as they are, except where treated.</p>
              <div class="recovery-choices">
                {#if view.recovery.options.includes('home')}
                  <button type="button" disabled={pending} data-testid="recover-home" onclick={()=>recover('home')}>
                    <b>At Home · free</b><span>Bleeding stops and you have 1 Health. Injuries remain. Rest at Home to recover Health.</span>
                  </button>
                {/if}
                {#if view.recovery.options.includes('clinic')&&view.recovery.clinic}
                  {@const clinic=view.recovery.clinic}
                  {@const short=coins<clinic.cost}
                  <button type="button" disabled={pending||short} data-testid="recover-clinic" onclick={()=>recover('clinic',clinic.cost)}>
                    <b>At the Clinic · <span data-testid="clinic-cost">{clinic.cost}</span> coins</b>
                    <span>Immediate treatment: Health, Stamina and Composure to maximum, Fatigue cleared, {clinic.injuryCount} {clinic.injuryCount===1?'injury':'injuries'} and any bleeding treated. All included in the price.</span>
                    {#if short}<span class="short" data-testid="clinic-short">You have {coins} coins. Recover at Home instead; it is free.</span>{/if}
                  </button>
                {/if}
              </div>
            </section>
          {:else if view.recovery?.state==='recovered'}
            <p class="after" data-testid="recovered">You woke up {view.recovery.choice==='home'?'at Home':'at the Clinic'}.</p>
          {/if}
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
                    <span class="tile-badge" class:bad={view.player.weapon.malfunction||view.player.weapon.loaded===0}
                      data-testid="weapon-badge">{view.player.weapon.malfunction?'Jam':`${view.player.weapon.loaded}/${view.player.weapon.capacity}`}</span>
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
              onclick={()=>detailsOpen=!detailsOpen}>{detailsOpen?'Hide details':'Details'}</button>
          </div>
        </div>
        {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
      </section>
    {/if}
  </div>
  {/snippet}

  {#snippet panel()}
  <div class="combat-console">
    {#if detailsOpen&&!ended}
      <div id="combat-action-inspector" class="inspector-slot"><CombatInspector title={selectedTitle||'—'} {inspector}/></div>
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
  .battle{min-width:0;background:#1b1815;color:#eed8b5;font-family:var(--pall-font-reading,Georgia,serif);
    --activity-padding:0;--activity-gap:0}
  .alley{position:relative;min-height:clamp(540px,38vw,660px);isolation:isolate;overflow:hidden;
    background:#1b222b url('/locations/alley/alley-background.webp') center/cover no-repeat}
  .alley::after{content:'';position:absolute;inset:auto 0 0;height:235px;
    background:linear-gradient(transparent,#161410aa 65%,#181512f0);pointer-events:none;z-index:1}
  .stage-scenery{position:absolute;inset:0;pointer-events:none}
  .opponent-figure{position:absolute;left:3%;bottom:7%;width:29%;height:84%;display:flex;flex-direction:column;
    align-items:center;justify-content:flex-end;z-index:1}
  .opponent-figure img{max-height:calc(100% - 28px);max-width:100%;object-fit:contain;object-position:center bottom;
    filter:drop-shadow(0 7px 11px #000b)}
  .scene-label{box-sizing:border-box;display:flex;align-items:center;justify-content:center;
    min-height:31px;padding:2px 8px;background:transparent;color:#2e1d11;text-align:center;
    border:solid transparent;border-width:8px 12px 7px;
    border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png');
    border-image-slice:145 190 125 190 fill;border-image-width:8px 12px 7px;border-image-repeat:stretch;
    font:700 11px/1.15 var(--pall-font-reading,Georgia,serif)}
  .figure-label{width:min(100%,250px)}
  .parchment{position:absolute;top:25px;right:2%;width:min(37%,525px);box-sizing:border-box;z-index:3;
    padding:12px 15px 13px;color:#2b1c11;background:transparent;border:solid transparent;
    border-width:21px 25px 20px;border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png');
    border-image-slice:145 190 125 190 fill;border-image-width:21px 25px 20px;border-image-repeat:stretch;
    pointer-events:auto;filter:drop-shadow(0 6px 10px #0008)}
  .parchment h2{font:700 clamp(19px,1.5vw,25px)/1.2 Georgia,serif;margin:0;text-transform:uppercase}
  .parchment p{margin:0 0 7px;line-height:1.4}
  .encounter-line{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}
  .distance{font:700 11px/1.4 Arial,sans-serif;letter-spacing:.045em;color:#5c3d26;text-transform:uppercase;white-space:nowrap}
  .telegraph-title{font:700 11px/1.3 Arial,sans-serif;letter-spacing:.065em;color:#563b26}
  .parchment .intent{font:16px/1.4 Georgia,serif}
  .parchment .outcome{font-weight:700}
  .xp-line{font:600 14px/1.4 Georgia,serif}
  .xp-basis{font:italic 600 12px/1.4 Georgia,serif;color:#5b4129}
  .parchment .after{border-top:1px solid #baa17f;padding-top:8px;font-size:12px}
  .heavy{color:#8b2a1f;font-weight:700}
  .codex-link{font:700 10px/1.3 Arial,sans-serif;color:#5c3d26;letter-spacing:.04em;text-transform:uppercase}
  .return-link{font-weight:700;color:#5b2d16}
  .consequences{margin:0 0 6px;font:600 12px/1.4 Georgia,serif}
  .consequences summary{cursor:pointer;color:#5b4129}
  .settlement{display:grid;grid-template-columns:repeat(2,1fr);gap:3px 12px;margin:6px 0 0;font-size:12px}
  .settlement div{display:flex;justify-content:space-between;border-bottom:1px solid #baa17f}
  .settlement dd{margin:0;font-weight:700}
  .recovery{margin:8px 0;padding:8px 10px;border:1px solid #8a6040;background:#f0e1c4}
  .recovery h3{margin:0 0 4px;font:700 15px/1.2 Georgia,serif}
  .recovery-choices{display:grid;gap:6px}
  .recovery-choices button{display:grid;gap:2px;text-align:left;cursor:pointer;padding:7px 10px;color:#2b1c11;background:#e2cba3;border:1px solid #8a6040;font:13px/1.35 Georgia,serif}
  .recovery-choices button:disabled{opacity:.5;cursor:wait}
  .recovery-choices span{font-size:12px;color:#4a3320}
  .recovery-choices .short{color:#842a21;font-weight:700}

  .enemy-status{position:absolute;z-index:3;top:30px;left:31%;width:min(25%,380px);min-width:260px;container:enemy-status / inline-size}
  @container enemy-status (max-width:349px){
    .enemy-status .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
    .enemy-status .resource+.resource{border-left:0;padding-left:0}
  }

  .action-zone{position:absolute;right:2.2%;bottom:16px;z-index:4;display:grid;justify-items:end;gap:5px;min-width:0;width:min(74%,790px)}
  .actions-row{display:flex;justify-content:flex-end;align-items:stretch;gap:7px;box-sizing:border-box;
    width:max-content;max-width:100%;margin:0 0 0 auto;padding:5px;background:#1d1815ed;border:1px solid #9c7649;
    border-radius:5px;box-shadow:0 3px 16px #000b}
  .choices{display:grid;grid-template-columns:repeat(var(--tiles),minmax(0,54px));gap:4px;min-width:0}
  .action-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;
    box-sizing:border-box;width:54px;height:57px;min-width:0;padding:6px 2px 2px;
    background:linear-gradient(#403026,#201b18);color:#f2dbb2;border:2px solid #7a5e40;border-radius:3px;
    cursor:pointer;transition:border-color .12s ease,background .12s ease}
  .action-tile img{width:30px;height:30px;object-fit:contain;filter:sepia(.35) brightness(1.3);pointer-events:none}
  .action-tile img.art{filter:none}
  .action-tile .action-name{font:700 9px/1.12 Georgia,serif;color:#f3dcad;text-align:center;white-space:nowrap}
  .action-tile .hotkey{position:absolute;top:1px;left:3px;color:#ccad7c;font:700 9px/1 Arial,sans-serif}
  .action-tile .symbol{display:grid;place-items:center;width:30px;height:30px;font:700 30px/1 Georgia,serif;
    color:#e9d9ad;text-shadow:0 0 7px #cba35f}
  .tile-badge{position:absolute;top:1px;right:3px;min-width:13px;padding:0 2px;color:#fff2d1;background:#4f5f35;
    border:1px solid #9bb26a;border-radius:2px;font:700 9px/1.25 Arial,sans-serif}
  .tile-badge.bad{background:#7a2a1d;border-color:#d98068}
  .action-tile.chosen{border-color:#f0c77f;box-shadow:inset 0 0 0 1px #d2ac64,0 0 7px #e7b45885;
    background:linear-gradient(#5b422a,#30251b)}
  .action-tile.unavailable:not(.chosen){opacity:.45;filter:saturate(.55)}
  .action-tile:hover,.commit:hover:not(:disabled){border-color:#e9c68d}
  .confirm-holder{display:flex;flex-direction:column;gap:3px;flex:none;width:74px;min-width:0;padding:0 0 0 6px;
    border-left:1px solid #856448}
  .commit{display:flex;align-items:center;justify-content:center;gap:3px;box-sizing:border-box;width:100%;height:36px;
    padding:2px 4px;color:#f5dfb4;background:linear-gradient(#5d472a,#3b2b1b);border:1px solid #b38d52;
    border-radius:3px;cursor:pointer;font:700 10px/1 Georgia,serif}
  .commit img{width:21px;height:21px;object-fit:contain;filter:brightness(1.5) sepia(.25)}
  .commit.unavailable{opacity:.5}
  .commit:disabled{opacity:.4;cursor:wait}
  .details-toggle{width:100%;min-height:18px;padding:1px 3px;color:#dec49d;background:#2d241e;border:1px solid #7c6349;
    border-radius:2px;cursor:pointer;font:700 10px/1.1 Georgia,serif}
  .details-toggle:hover{background:#4a3629}
  .action-details{display:flex;flex-direction:column;align-items:stretch;gap:4px;box-sizing:border-box;
    width:min(100%,680px);margin:0 0 0 auto;padding:8px 15px;background:transparent;color:#352417;
    border:solid transparent;border-width:10px 14px 9px;border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png');
    border-image-slice:145 190 125 190 fill;border-image-width:10px 14px 9px;border-image-repeat:stretch}
  .chosen-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 0 4px;
    border-bottom:1px solid #b18f69;font:700 16px/1.2 Georgia,serif}
  .heading-title{display:flex;align-items:center;gap:8px}
  .heading-title img{object-fit:contain;filter:brightness(.65) sepia(.2)}
  .heading-title img.item-icon{filter:none}
  .quick-numbers{font:700 12px/1.2 Georgia,serif;color:#5d3a1d;white-space:nowrap}
  .target-list{display:grid;gap:1px}
  .target-line{display:flex;align-items:center;gap:6px 9px;flex-wrap:wrap;width:100%;text-align:left;padding:3px 6px;
    border:1px solid transparent;background:transparent;color:#382318;cursor:pointer;font:600 12px/1.35 Georgia,serif}
  .target-line span{white-space:nowrap}
  .target-line span+span{padding-left:9px;border-left:1px solid #b69a77}
  .target-line.selected-target{background:#ecd4a5;border-color:#b68b55;border-radius:3px}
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
  .error{margin:0;padding:8px 12px;background:#29140fef;border:1px solid #b45d4a;color:#ffc6ae;font:13px/1.45 Arial,sans-serif;text-align:center}
  .action-tile:focus-visible,.commit:focus-visible,.details-toggle:focus-visible,.choice:focus-visible,.target-line:focus-visible{
    outline:2px solid #ffda9d;outline-offset:3px}

  .fighter{min-width:0;box-sizing:border-box;background:#29221eea;border:1px solid #8b6847;padding:15px 16px}
  .fighter.opponent{border-color:#92674a}
  .fighter-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
  .fighter h3{margin:0;font:700 clamp(17px,1.35vw,23px)/1.2 Georgia,serif;color:#f4dfb8}
  .hp-value{white-space:nowrap;color:#e8bd7e;font:700 clamp(18px,1.6vw,25px)/1.2 Georgia,serif;font-variant-numeric:tabular-nums}
  .hp-value span{font:700 13px/1.2 Georgia,serif;color:#e4c69a}
  .hp-track{height:12px;border:1px solid #967049;overflow:hidden;background:#0d0c0b;border-radius:2px;margin:10px 0}
  .hp-fill{display:block;height:100%;background:linear-gradient(90deg,#b89558,#f4d397);transition:width .2s ease}
  .hp-fill.critical,.opponent .hp-fill{background:linear-gradient(90deg,#783326,#bd4a2e)}
  .resources{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:0;gap:6px}
  .resource{min-width:0}
  .resource+.resource{border-left:1px solid #866447;padding-left:8px}
  .resource-top{display:flex;justify-content:space-between;align-items:baseline;gap:6px;min-width:0}
  .resource-top dt{color:#d3b182;font:11px/1.25 Georgia,serif}
  .resource-top dd{margin:0;color:#eed2a5;font:700 14px/1.25 Georgia,serif;font-variant-numeric:tabular-nums}
  .mini-track{display:block;height:7px;margin-top:6px;background:#0d0c0b;border:1px solid #967049;border-radius:3px;overflow:hidden}
  .mini-fill{display:block;height:100%;transition:width .2s ease}
  .mini-fill.stamina{background:linear-gradient(90deg,#326343,#71a67c)}
  .mini-fill.composure{background:linear-gradient(90deg,#466580,#8aafc8)}
  .mini-fill.fatigue{background:linear-gradient(90deg,#8e542b,#d59a52)}
  .mini-fill.momentum{background:linear-gradient(90deg,#8b733d,#e6cb7c)}
  .weapon-line{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:10px 0 0;color:#e1c89f;font:13px/1.3 Georgia,serif}
  .weapon-line b{color:#f2dbb2}
  .ammo{font-variant-numeric:tabular-nums;color:#cfe0b0}.ammo.empty{color:#ff9d8a;font-weight:700}
  .chip{padding:0 6px;border:1px solid #8b6847;border-radius:9px;font:700 11px/1.5 Arial,sans-serif;color:#e8cf9f}
  .chip.alert,.alert{color:#ff9d8a;border-color:#a8503f}
  .secondary-stats{margin-top:9px;border-top:1px solid #4f3e31;padding-top:6px}
  .secondary-stats summary{cursor:pointer;color:#b99b78;font:11px/1.4 Arial,sans-serif}
  .secondary-stats dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:8px 0 0}
  .secondary-stats dl div{display:flex;justify-content:space-between;gap:6px;font:12px/1.3 Arial,sans-serif}
  .secondary-stats dt{color:#c1a582}.secondary-stats dd{margin:0;color:#f0d7ac}

  .combat-console{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:stretch;gap:14px;padding:14px 16px;min-width:0}
  .inspector-slot{grid-column:1/-1}
  .player-status{min-width:0;position:relative}
  .player-status .fighter{height:100%}
  .practice-note{grid-column:1/-1;margin:0;font:italic 11px/1.4 Georgia,serif;color:#a8957a}
  @container activity (min-width:1380px){
    .combat-console{grid-template-columns:minmax(0,1fr);align-content:start;border-left:1px solid #5b442f}
    .player-status .fighter{height:auto}
    .player-status .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
    .player-status .resource+.resource{border-left:0;padding-left:0}
  }
  .combat-float{position:absolute;z-index:6;top:29%;left:52%;pointer-events:none;user-select:none;white-space:nowrap;
    color:#ff786a;font:900 clamp(22px,2.6vw,44px)/1.1 Georgia,serif;font-variant-numeric:tabular-nums;letter-spacing:.03em;
    -webkit-text-stroke:1px #47160c;text-shadow:0 2px 3px #160705,0 0 12px #e72e2b8c;
    animation:combat-feedback-float 1100ms ease-out both}
  .combat-float.missed{color:#f1e4ca;font-size:clamp(18px,2vw,33px);-webkit-text-stroke:1px #422e1c;text-shadow:0 2px 5px #120d07}
  .player-status .combat-float{top:-28px;left:50%}
  @keyframes combat-feedback-float{
    0%{opacity:0;transform:translate(-50%,18px) scale(.75)}
    18%{opacity:1;transform:translate(-50%,0) scale(1.14)}
    67%{opacity:1;transform:translate(-50%,-20px) scale(1)}
    100%{opacity:0;transform:translate(-50%,-49px) scale(.98)}
  }
  @keyframes combat-feedback-reduced{0%{opacity:0}10%{opacity:1}80%{opacity:1}100%{opacity:0}}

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
    .actions-row{margin:0 auto}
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
    .actions-row{width:100%;flex-wrap:wrap;justify-content:center}
    .choices{width:100%;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}
    .action-tile{width:100%;height:53px;padding:5px 1px 1px}
    .confirm-holder{display:flex;flex-direction:row;align-items:stretch;width:100%;padding:4px 0 0;border-left:0;border-top:1px solid #816748}
    .commit{width:60%;height:31px}
    .details-toggle{width:40%;min-height:31px}
    .action-details{width:100%}
    .target-line span+span{border:0;padding:0}
    .combat-console{padding:9px;gap:9px}
    .resources{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media(prefers-reduced-motion:reduce){
    .hp-fill,.mini-fill,.action-tile{transition:none}
    .combat-float{animation:combat-feedback-reduced 1100ms linear both}
  }
</style>
