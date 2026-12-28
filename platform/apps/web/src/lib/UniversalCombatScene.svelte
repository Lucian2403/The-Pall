<script lang="ts">
  import CombatTooltip from '$lib/CombatTooltip.svelte';
  import CombatInspector from '$lib/CombatInspector.svelte';
  import type {
    CombatActionEntry,CombatAbilityEntry,CombatActorSummary,CombatEventData,CombatTooltipData,
    FoundationAction,FoundationCombatView,
  } from '$lib/universal-combat-model';
  import {SEVERITY_LABEL,percentWidth,titleCase} from '$lib/universal-combat-model';

  let {view,pending,errorMessage,perform,characterId,recover}:{
    view:FoundationCombatView;pending:boolean;errorMessage:string;characterId:string;
    perform:(action:FoundationAction)=>Promise<void>;
    recover:(destination:'home'|'clinic')=>Promise<void>;
  }=$props();
  const XP_REASON:Record<string,string>={victory:'Victory',defeat:'Defeat',withdrawal:'Withdrawal',
    insufficient:'Not enough meaningful actions (2 needed)',practice:'Practice fight: no experience'};

  const iconBase='/ui-kit/combat-actions/';
  const groups=[
    {id:'attack',label:'Attack',asset:'strike.webp'},
    {id:'defence',label:'Guard',asset:'guard.webp'},
    {id:'move',label:'Move',asset:'reposition.webp'},
    {id:'use',label:'Use',asset:null},
    {id:'recover',label:'Recover',asset:'recover.webp'},
    {id:'focus',label:'Focus',asset:null},
    {id:'withdraw',label:'Withdraw',asset:null},
  ] as const;
  type GroupId=typeof groups[number]['id'];

  const ended=$derived(view.status==='finished');
  let group=$state<GroupId>('attack');
  let entryId=$state<string>('attack:torso');
  let abilityKey=$state<string|null>(null);
  let fullHistory=$state(false);

  const entriesOf=(id:GroupId)=>view.actions.filter(a=>a.group===id);
  const groupTip=(id:GroupId,label:string):CombatTooltipData=>{
    const list=entriesOf(id);
    if(list.length===1)return list[0].tooltip;
    const any=list.find(e=>e.enabled);
    return {title:label,effect:list.length?`Choose: ${list.map(e=>e.label).join(', ')}.`:'Nothing to choose from right now.',
      expense:[],requirements:[],
      availability:{available:!!any,reason:any?null:(list[0]?.reason??'Not available.')}};
  };
  const abilityEntry=$derived.by(()=>{
    if(!abilityKey)return null;
    const [id,zone]=abilityKey.split('|');
    const ability=view.abilities.find(a=>a.id===id);
    const zoneEntry=ability?.zones.find(z=>z.zone===zone);
    return ability&&zoneEntry?{ability,zoneEntry}:null;
  });
  const selectedEntry=$derived<CombatActionEntry|null>(
    abilityKey?null:view.actions.find(a=>a.id===entryId)??entriesOf(group)[0]??null);
  const selectedAction=$derived<FoundationAction|null>(
    abilityEntry?abilityEntry.zoneEntry.action:selectedEntry?.action??null);
  const selectedEnabled=$derived(abilityEntry?abilityEntry.zoneEntry.enabled:selectedEntry?.enabled??false);
  const selectedReason=$derived(abilityEntry?abilityEntry.ability.reason:selectedEntry?.reason??null);
  const selectedTitle=$derived(abilityEntry?`${abilityEntry.ability.label} — ${abilityEntry.zoneEntry.label}`
    :selectedEntry?.tooltip.title??'');
  const inspector=$derived(abilityEntry?abilityEntry.zoneEntry.inspector:selectedEntry?.inspector??null);

  function chooseGroup(id:GroupId){
    group=id;abilityKey=null;
    const list=entriesOf(id);
    entryId=(list.find(e=>e.enabled)??list[0])?.id??entryId;
  }
  function chooseEntry(entry:CombatActionEntry){abilityKey=null;group=entry.group;entryId=entry.id;}
  function chooseAbility(ability:CombatAbilityEntry,zone?:string){
    const first=zone??(ability.zones.find(z=>z.zone==='torso')??ability.zones[0])?.zone;
    if(first)abilityKey=`${ability.id}|${first}`;
  }
  function commit(){
    if(!selectedAction||!selectedEnabled||pending)return;
    void perform(selectedAction);
  }
  // Reset a selection that stopped existing (for example after a weapon switch).
  $effect(()=>{
    if(abilityKey&&!abilityEntry)abilityKey=null;
    if(!abilityKey&&!view.actions.some(a=>a.id===entryId)){
      const list=entriesOf(group);entryId=(list.find(e=>e.enabled)??list[0]??view.actions[0])?.id??entryId;
    }
  });
  function hotkey(event:KeyboardEvent){
    if(ended||pending||event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
    if(!/^[1-7]$/.test(event.key))return;
    const target=event.target;
    if(target instanceof HTMLElement&&target.closest('input,select,textarea,[contenteditable="true"],dialog'))return;
    event.preventDefault();chooseGroup(groups[Number(event.key)-1].id);
  }

  const rounds=$derived.by(()=>{
    const by=new Map<number,CombatEventData[]>();
    for(const event of view.events){
      if(event.kind==='intent')continue;
      (by.get(event.round)??by.set(event.round,[]).get(event.round)!).push(event);
    }
    return [...by.entries()].map(([round,events])=>({round,events})).sort((a,b)=>a.round-b.round);
  });
  const shownRounds=$derived(fullHistory?rounds:rounds.slice(-3));
  const resources=(a:CombatActorSummary)=>[
    {key:'stamina',label:'Stamina',value:a.stamina,max:a.staminaMax},
    {key:'composure',label:'Composure',value:a.composure,max:a.composureMax},
    {key:'fatigue',label:'Fatigue',value:a.fatigue,max:100},
    {key:'momentum',label:'Momentum',value:a.momentum,max:100},
  ];
  const outcomeText=$derived(view.outcome==='victory'
    ?(view.endReason==='surrendered'?`${view.enemy.name} yields.`:view.endReason==='withdrew'?`${view.enemy.name} leaves the fight.`:`${view.enemy.name} can no longer continue.`)
    :view.outcome==='escaped'?'You leave the fight.':'You are defeated.');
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
    <p class="weapon-line">
      <b>{actor.weapon.name}</b> · condition {actor.weapon.condition}%
      {#if actor.weapon.loaded!==null} · loaded {actor.weapon.loaded}/{actor.weapon.capacity}{/if}
      {#if actor.weapon.malfunction}<span class="alert"> · malfunction</span>{/if}
    </p>
    {#if actor.injuries.length||actor.bleeding>0||actor.cover||actor.focusedTurnsRemaining>0}
      <ul class="conditions" aria-label={title+' conditions'}>
        {#each actor.injuries as injury (injury.zone)}
          <li>{SEVERITY_LABEL[injury.severity]??injury.severity} injury: {injury.label}</li>
        {/each}
        {#if actor.bleeding>0}<li class="alert">Bleeding {actor.bleeding} Health per round</li>{/if}
        {#if actor.cover}<li>In cover</li>{/if}
        {#if actor.focusedTurnsRemaining>0}<li>Focused Stance: {actor.focusedTurnsRemaining} turns</li>{/if}
      </ul>
    {/if}
  </div>
{/snippet}

<section class="battle" aria-label="Combat encounter">
  <div class="field">
    <div class="top-row">
      {@render fighter(view.enemy,view.enemy.name,true)}
      <aside class="parchment" aria-label="Current encounter situation">
        <div class="encounter-line">
          <h2>{ended?'The fight ends':'Round '+String(view.round).padStart(2,'0')}</h2>
          <a class="codex-link" href="/codex#actions" target="_blank" rel="noreferrer">Combat Codex</a>
        </div>
        <ol class="distance-scale" aria-label={`Distance: ${view.distance.label}`}>
          {#each view.distance.levels as level,i (level)}
            <li class:here={i===view.distance.index} aria-current={i===view.distance.index?'true':undefined}>{level}</li>
          {/each}
        </ol>
        {#if ended}
          <p class="outcome" data-testid="outcome">{outcomeText}</p>
          {#if view.settlement}
            <dl class="settlement" aria-label="Fight consequences">
              <div><dt>Health</dt><dd>{view.settlement.state.hp}</dd></div>
              <div><dt>Stamina</dt><dd>{Math.round(view.settlement.state.stamina*10)/10}</dd></div>
              <div><dt>Fatigue</dt><dd>{Math.round(view.settlement.state.fatigue*10)/10}</dd></div>
              <div><dt>Injuries</dt><dd>{view.settlement.state.injuries.length}</dd></div>
              <div><dt>Bleeding</dt><dd>{view.settlement.state.bleeds.reduce((n,b)=>n+b.perRound,0)} per round</dd></div>
              <div><dt>Arms experience</dt><dd data-testid="xp">{view.settlement.experience.armsXp}</dd></div>
              {#if view.settlement.experience.baseXp>0}
                <div><dt>Learning</dt><dd data-testid="xp-learning">{view.settlement.experience.baseXp} base × {view.settlement.experience.learningPercent}% (Arms {view.settlement.experience.armsLevel} vs recommended {view.settlement.experience.recommendedArms})</dd></div>
              {/if}
              <div><dt>Meaningful actions</dt><dd>{view.settlement.experience.meaningfulActions}</dd></div>
              <div><dt>Basis</dt><dd data-testid="xp-reason">{XP_REASON[view.settlement.experience.reason]}</dd></div>
            </dl>
            <p class="after">Your condition, equipment and ammunition are saved as they now stand.</p>
          {/if}
          {#if view.recovery?.state==='pending'}
            <section class="recovery" aria-label="Where do you wake up?" data-testid="recovery">
              <h3>You wake up…</h3>
              <p>Choose where you recover. Your injuries, remaining strength, equipment condition and ammunition stay as they are, except where treated.</p>
              <div class="recovery-choices">
                {#if view.recovery.options.includes('home')}
                  <button type="button" disabled={pending} data-testid="recover-home" onclick={()=>recover('home')}>
                    <b>At Home</b><span>Bleeding stops and you have 1 Health. Then rest as usual.</span>
                  </button>
                {/if}
                {#if view.recovery.options.includes('clinic')}
                  <button type="button" disabled={pending} data-testid="recover-clinic" onclick={()=>recover('clinic')}>
                    <b>At the Clinic</b><span>Treatment for {view.recovery.clinicFee} coins: Health restored, injuries and bleeding treated.</span>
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
          <p class="telegraph-title">Observable intention</p>
          <p class="intent" class:heavy={view.enemyIntent.signal==='heavy threat'} data-testid="intent">{view.enemyIntent.tell}</p>
        {/if}
      </aside>
      {@render fighter(view.player,'You',false)}
    </div>

    <div class="middle-row">
      <section class="chronicle" aria-label="Battle Chronicle">
        <div class="chronicle-heading">
          <h3>Battle Chronicle</h3>
          <button type="button" onclick={()=>fullHistory=!fullHistory} aria-expanded={fullHistory}>
            {fullHistory?'Latest rounds':'All rounds'}
          </button>
        </div>
        <div class="log-window" role="log" aria-live="off">
          {#if !shownRounds.length}<p class="no-events">Nothing has happened yet.</p>{/if}
          <ol class="round-list">
            {#each shownRounds as r (r.round)}
              <li class="round-entry">
                <div class="round-heading">Round {String(r.round).padStart(2,'0')}</div>
                {#each r.events as e,i (i)}
                  <p class={'event '+e.kind}>{e.text}</p>
                {/each}
              </li>
            {/each}
          </ol>
        </div>
      </section>
      <CombatInspector title={selectedTitle||'—'} {inspector}/>
    </div>

    {#if !ended}
      <section class="action-zone" aria-label="Combat decisions">
        <div class="actions-row">
          <div class="choices" role="group" aria-label="Choose a combat action">
            {#each groups as g,i (g.id)}
              {@const list=entriesOf(g.id)}
              {@const any=list.some(e=>e.enabled)}
              <CombatTooltip tip={groupTip(g.id,g.label)}>
                <button class="action-tile" class:chosen={!abilityKey&&group===g.id} class:unavailable={!any}
                  type="button" aria-pressed={!abilityKey&&group===g.id} aria-disabled={!any}
                  data-testid={'group-'+g.id} onclick={()=>chooseGroup(g.id)}>
                  <span class="hotkey" aria-hidden="true">{i+1}</span>
                  {#if g.asset}<img src={iconBase+g.asset} alt="" width="28" height="28"/>
                  {:else}<span class="symbol" aria-hidden="true">{g.id==='focus'?'◎':g.id==='use'?'✚':'↩'}</span>{/if}
                  <span class="action-name">{g.label}</span>
                </button>
              </CombatTooltip>
            {/each}
          </div>
          <div class="confirm-holder">
            <button class="commit" type="button" data-testid="confirm" disabled={pending||!selectedEnabled} onclick={commit}>
              {pending?'Wait':'Confirm'}
            </button>
          </div>
        </div>

        <div class="choice-panel" aria-label="Choices for the selected action">
          {#if !abilityKey}
            <div class="choice-list" role="group" aria-label={`${groups.find(g=>g.id===group)?.label} options`}>
              {#each entriesOf(group) as entry (entry.id)}
                <CombatTooltip tip={entry.tooltip}>
                  <button type="button" class="choice" class:selected-choice={entry.id===entryId}
                    class:unavailable={!entry.enabled} aria-pressed={entry.id===entryId}
                    aria-disabled={!entry.enabled} data-testid={'choice-'+entry.id} onclick={()=>chooseEntry(entry)}>
                    <span>{entry.label}</span>
                    {#if entry.inspector.hitChance!==null}<span class="meta">{entry.inspector.hitChance}%</span>{/if}
                  </button>
                </CombatTooltip>
              {/each}
            </div>
          {:else if abilityEntry}
            <div class="choice-list" role="group" aria-label={`${abilityEntry.ability.label} target`}>
              {#each abilityEntry.ability.zones as z (z.zone)}
                <button type="button" class="choice" class:selected-choice={abilityEntry.zoneEntry.zone===z.zone}
                  class:unavailable={!z.enabled} aria-pressed={abilityEntry.zoneEntry.zone===z.zone}
                  onclick={()=>chooseAbility(abilityEntry.ability,z.zone)}>
                  <span>{z.label}</span>
                  {#if z.inspector.hitChance!==null}<span class="meta">{z.inspector.hitChance}%</span>{/if}
                </button>
              {/each}
            </div>
          {/if}
          {#if !selectedEnabled&&selectedReason}
            <p class="reason" role="status" data-testid="reason">{selectedReason}</p>
          {/if}
        </div>

        {#if view.abilities.length}
          <div class="abilities" role="group" aria-label="Abilities" data-testid="abilities">
            <span class="abilities-title">Abilities</span>
            {#each view.abilities as ability (ability.id)}
              <CombatTooltip tip={ability.tooltip} align="end">
                <button type="button" class="ability" class:chosen={abilityEntry?.ability.id===ability.id}
                  class:unavailable={!ability.enabled} aria-pressed={abilityEntry?.ability.id===ability.id}
                  aria-disabled={!ability.enabled} data-testid={'ability-'+ability.id} onclick={()=>chooseAbility(ability)}>
                  <b>{ability.label}</b><span class="cost">{ability.momentumCost} Momentum</span>
                  {#if !ability.enabled&&ability.reason}<span class="why">{ability.reason}</span>{/if}
                </button>
              </CombatTooltip>
            {/each}
          </div>
        {/if}
        {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
      </section>
    {/if}
    {#if view.practice}<p class="candidates-note" data-testid="practice-note">Practice encounter: no experience is awarded.</p>{/if}
    <p class="candidates-note">{view.prototypeValues.note}</p>
  </div>
</section>

<style>
  .battle{min-width:0;background:#1b1815;color:#eed8b5;font-family:var(--pall-font-reading,Georgia,serif)}
  .field{box-sizing:border-box;padding:14px;display:grid;gap:12px;
    background:linear-gradient(#171310e6,#171310f2),#1b222b url('/locations/alley/alley-background.webp') center/cover no-repeat}
  .top-row{display:grid;grid-template-columns:minmax(220px,1fr) minmax(260px,1.2fr) minmax(220px,1fr);gap:12px;align-items:start}
  .middle-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:12px;align-items:start}
  .fighter{box-sizing:border-box;padding:10px 12px;background:#1d1815ed;border:1px solid #8c6a45;border-radius:5px}
  .fighter.opponent{border-color:#a35d4a}
  .fighter-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  .fighter h3{margin:0;font:700 15px/1.2 Georgia,serif}
  .hp-value{font:700 16px/1 Georgia,serif}.hp-value span{font-size:11px;color:#bfa579}
  .hp-track{height:9px;margin:6px 0 8px;background:#352a22;border:1px solid #5d4730;border-radius:2px;overflow:hidden}
  .hp-fill{display:block;height:100%;background:#a44a3b}.hp-fill.critical{background:#d33}
  .resources{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;margin:0 0 6px}
  .resource-top{display:flex;justify-content:space-between;font-size:11px}
  .resource dt{color:#bfa579}.resource dd{margin:0;font-weight:700}
  .mini-track{display:block;height:5px;background:#352a22;border-radius:2px;overflow:hidden}
  .mini-fill{display:block;height:100%;background:#8a8f5a}
  .mini-fill.stamina{background:#6fa06a}.mini-fill.composure{background:#6b88b0}
  .mini-fill.fatigue{background:#b08a4b}.mini-fill.momentum{background:#c2a14a}
  .weapon-line{margin:2px 0 4px;font-size:12px;color:#d6c19b}
  .conditions{margin:0;padding:0 0 0 16px;font-size:12px;color:#d6c19b}
  .alert{color:#ff9d8a}
  .parchment{box-sizing:border-box;padding:12px 15px;color:#2b1c11;background:#e9d6b5;border:2px solid #8a6040;
    border-radius:3px;box-shadow:0 6px 14px #0008}
  .parchment h2{font:700 clamp(18px,1.5vw,24px)/1.2 Georgia,serif;margin:0;text-transform:uppercase}
  .parchment p{margin:0 0 7px;line-height:1.4}
  .encounter-line{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px}
  .codex-link{font:700 11px/1.3 Arial,sans-serif;color:#5c3d26;letter-spacing:.04em;text-transform:uppercase}
  .distance-scale{list-style:none;margin:0 0 10px;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
  .distance-scale li{padding:5px 0;text-align:center;font:700 11px/1 Arial,sans-serif;text-transform:uppercase;
    border:1px solid #b99e7e;background:#d9c19b;color:#6a4f35}
  .distance-scale li.here{background:#5b3d26;color:#ffe9c0;border-color:#2b1c11}
  .telegraph-title{font:700 11px/1.3 Arial,sans-serif;letter-spacing:.065em;color:#563b26}
  .intent{font:16px/1.4 Georgia,serif}.heavy{color:#8b2a1f;font-weight:700}
  .outcome{font-weight:700;font-size:17px}
  .settlement{display:grid;grid-template-columns:repeat(2,1fr);gap:3px 12px;margin:0 0 8px;font-size:13px}
  .settlement div{display:flex;justify-content:space-between;border-bottom:1px solid #baa17f}
  .settlement dd{margin:0;font-weight:700}
  .after{font-size:12px}.return-link{font-weight:700;color:#5b2d16}
  .recovery{margin:8px 0;padding:8px 10px;border:1px solid #8a6040;background:#f0e1c4}
  .recovery h3{margin:0 0 4px;font:700 15px/1.2 Georgia,serif}
  .recovery-choices{display:grid;gap:6px}
  .recovery-choices button{display:grid;gap:2px;text-align:left;cursor:pointer;padding:7px 10px;color:#2b1c11;background:#e2cba3;border:1px solid #8a6040;font:13px/1.35 Georgia,serif}
  .recovery-choices button:disabled{opacity:.5;cursor:wait}
  .recovery-choices span{font-size:12px;color:#4a3320}
  .chronicle{box-sizing:border-box;padding:9px 11px;background:#1a1411f0;border:1px solid #7f5f3d;border-radius:4px}
  .chronicle-heading{display:flex;justify-content:space-between;align-items:center;margin:0 0 6px}
  .chronicle-heading h3{margin:0;font:700 13px/1.3 Georgia,serif;letter-spacing:.04em;text-transform:uppercase}
  .chronicle-heading button{cursor:pointer;color:#f2d9a8;background:#2b221b;border:1px solid #7f5f3d;font:700 11px/1.2 Georgia,serif;padding:3px 8px}
  .log-window{max-height:240px;overflow:auto}
  .round-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
  .round-heading{font:700 11px/1.3 Arial,sans-serif;letter-spacing:.06em;color:#bfa579;text-transform:uppercase}
  .event{margin:2px 0;font-size:13px;line-height:1.4}
  .event.damage{color:#ffd9c6}.event.miss{color:#cdb68d}.event.momentum,.event.technique{color:#e6cd86}
  .event.wound,.event.bleed{color:#ff9d8a}.event.outcome{font-weight:700;color:#fff0cc}
  .no-events{color:#a8957a;font-style:italic;margin:0}
  .action-zone{display:grid;gap:8px;justify-items:stretch}
  .actions-row{display:flex;justify-content:space-between;align-items:stretch;gap:8px;flex-wrap:wrap;
    padding:6px;background:#1d1815ed;border:1px solid #9c7649;border-radius:5px}
  .choices{display:flex;gap:4px;flex-wrap:wrap}
  .action-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;
    width:62px;height:60px;padding:6px 2px 2px;background:linear-gradient(#403026,#201b18);color:#f2dbb2;
    border:2px solid #7a5e40;border-radius:3px;cursor:pointer}
  .action-tile img{width:28px;height:28px;object-fit:contain;filter:sepia(.35) brightness(1.3)}
  .symbol{font-size:22px;line-height:28px}
  .action-name{font:700 10px/1.1 Arial,sans-serif;text-transform:uppercase;letter-spacing:.03em}
  .hotkey{position:absolute;top:1px;left:4px;font:700 9px/1 Arial,sans-serif;color:#bda57a}
  .action-tile.chosen{border-color:#f0c26a;background:linear-gradient(#5a4128,#2b2018)}
  .action-tile.unavailable,.choice.unavailable,.ability.unavailable{opacity:.55}
  .commit{min-width:110px;cursor:pointer;padding:8px 16px;background:#6b2f1f;color:#ffe9c0;border:2px solid #c0864c;
    border-radius:3px;font:700 14px/1.2 Georgia,serif}
  .commit:disabled{opacity:.45;cursor:not-allowed}
  .choice-panel{padding:8px;background:#1d1815d8;border:1px solid #6e5236;border-radius:4px}
  .choice-list{display:flex;flex-wrap:wrap;gap:6px}
  .choice{display:inline-flex;gap:10px;align-items:center;cursor:pointer;padding:6px 10px;background:#2b221b;
    color:#f2dbb2;border:1px solid #7a5e40;border-radius:3px;font:700 12px/1.2 Georgia,serif}
  .choice.selected-choice,.ability.chosen{border-color:#f0c26a;background:#43321f}
  .choice .meta{color:#9fd4a4}
  .reason{margin:8px 0 0;color:#ff9d8a;font-size:12px}
  .abilities{display:flex;flex-wrap:wrap;gap:6px;align-items:stretch;padding:6px 8px;background:#1d1815d8;
    border:1px solid #6e5236;border-radius:4px}
  .abilities-title{align-self:center;font:700 11px/1 Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#bfa579}
  .ability{display:flex;flex-direction:column;align-items:flex-start;gap:1px;cursor:pointer;padding:5px 10px;
    background:#2b221b;color:#f2dbb2;border:1px solid #7a5e40;border-radius:3px;font:12px/1.25 Georgia,serif;text-align:left}
  .ability .cost{color:#e6cd86;font-size:11px}.ability .why{color:#ff9d8a;font-size:11px;max-width:230px}
  .error{margin:0;color:#ff9d8a}
  .candidates-note{margin:0;font-size:11px;color:#a8957a;font-style:italic}
  @media (max-width:900px){.top-row,.middle-row{grid-template-columns:minmax(0,1fr)}}
</style>
