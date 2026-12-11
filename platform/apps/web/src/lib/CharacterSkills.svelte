<script lang="ts">
  import {PROGRESSION_IDENTITIES, MAJOR_SKILLS, MAJOR_XP_THRESHOLDS, type MajorSkill, type Specialization, type ProgressionView} from '@the-pall/game-core';
  import {CHARACTER_SKILLS} from '$lib/character-skills';
  import {majorSkillDisplayLevel} from '$lib/major-skill-display';

  let {majorSkillBonuses,origin,progression}:{
    majorSkillBonuses:Record<string,number>;
    origin:string;
    progression?:ProgressionView;
  }=$props();
  const skillGroups=$derived(progression?MAJOR_SKILLS.map(major=>({major,subskills:PROGRESSION_IDENTITIES[major]})):CHARACTER_SKILLS);
  const roman=['—','I','II','III','IV','V','VI'] as const;
  let windowElement:HTMLDialogElement|undefined;
  let dialogPosition=$state({x:100,y:70});
  let dragStart:{x:number;y:number;left:number;top:number}|null=null;

  function displayMajor(major:string){
    if(progression)return progression.rawMajor[major as MajorSkill]+' / 100';
    // Legacy-only compatibility: saved route grants must become visible above the provisional 1/100
    // baseline; Craftsmanship's existing +3 remains 3/100.
    return majorSkillDisplayLevel(origin,major,majorSkillBonuses)+' / 100';
  }
  function secondJobRouteAward(major:string):boolean{
    const routeMajor=origin==='Millhand'
      ?['Industry','Commerce','Scholarship'].includes(major)
      :origin==='Bellrunner'
        ?['Commerce','Medicine','Mechanics'].includes(major)
        :origin==='Stitcher'
          ?['Industry','Commerce','Scholarship'].includes(major)
          :false;
    return routeMajor&&Number.isSafeInteger(majorSkillBonuses[major])&&
      majorSkillBonuses[major]>0;
  }
  function majorSkillTitle(major:string):string{
    if(progression){
      const key=major as MajorSkill,level=progression.rawMajor[key],xp=progression.wholeXp[key];
      return level===100?xp.toLocaleString()+' XP · Maximum level':
        xp.toLocaleString()+' / '+MAJOR_XP_THRESHOLDS[level+1].toLocaleString()+' cumulative XP';
    }
    return secondJobRouteAward(major)
      ?'Your second-job route granted +1 to '+major+'. The 1/100 baseline is still provisional.'
      :'Major Skill on the 100-level scale. Without a saved grant, 1/100 is a provisional display baseline.';
  }
  // Pre-P3 introductory preview, not a persisted rank. Approved ranks are
  // I–VI; preserve this legacy display until the authoritative cutover.
  function startingSpecialization(major:string,skill:string):boolean{
    return (origin==='Millhand'&&major==='Craftsmanship'&&skill==='Smithing'&&
      (majorSkillBonuses.Craftsmanship??0)>=3)||
      (origin==='Bellrunner'&&major==='Industry'&&skill==='Hauling'&&
      (majorSkillBonuses.Industry??0)>=3)||
      (origin==='Stitcher'&&major==='Medicine'&&skill==='Trauma'&&
      (majorSkillBonuses.Medicine??0)>=3);
  }
  function specializationLabel(major:string,skill:string){
    if(progression)return roman[progression.rank[skill as Specialization]];
    return startingSpecialization(major,skill)?'I · starting':'—';
  }
  function specializationTitle(major:string,skill:string){
    if(progression)return progression.rank[skill as Specialization]>0?'Saved specialization rank':'No specialization rank recorded';
    return startingSpecialization(major,skill)
      ?'Starting specialization preview; rank not persisted in the current character API'
      :'No specialization rank recorded';
  }
  function openWindow(){
    if(!windowElement||windowElement.open)return;
    windowElement.showModal();
    const width=windowElement.getBoundingClientRect().width;
    const height=windowElement.getBoundingClientRect().height;
    dialogPosition={
      x:Math.max(8,Math.round((window.innerWidth-width)/2)),
      y:Math.max(8,Math.round((window.innerHeight-height)/2))
    };
  }
  function dragBegin(event:PointerEvent){
    if(event.button!==0||!windowElement)return;
    const handle=event.currentTarget as HTMLElement;
    dragStart={
      x:event.clientX,y:event.clientY,
      left:dialogPosition.x,top:dialogPosition.y
    };
    handle.setPointerCapture(event.pointerId);
  }
  function dragMove(event:PointerEvent){
    if(!dragStart||!windowElement)return;
    const bounds=windowElement.getBoundingClientRect();
    dialogPosition={
      x:Math.max(0,Math.min(window.innerWidth-Math.min(bounds.width,window.innerWidth),dragStart.left+event.clientX-dragStart.x)),
      y:Math.max(0,Math.min(window.innerHeight-48,dragStart.top+event.clientY-dragStart.y))
    };
  }
  function dragEnd(){dragStart=null}
  function moveKeyboard(event:KeyboardEvent){
    if(!event.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const amount=20;
    dialogPosition={
      x:Math.max(0,Math.min(window.innerWidth-100,dialogPosition.x+(event.key==='ArrowLeft'?-amount:event.key==='ArrowRight'?amount:0))),
      y:Math.max(0,Math.min(window.innerHeight-48,dialogPosition.y+(event.key==='ArrowUp'?-amount:event.key==='ArrowDown'?amount:0)))
    };
  }
</script>

<section class="skills-module" aria-label="Major skills and subskills">
  <div class="skills-toolbar">
    <h3>Skills & Specializations</h3>
    <button class="framed-action view-all" type="button" data-pall-sfx="paper" onclick={openWindow}>View all the skills</button>
  </div>
  <div class="skill-accordions">
    {#each skillGroups as group (group.major)}
      <details class="skill-category">
        <summary data-pall-sfx="click">
          <span class="skill-name">{group.major}</span>
          <span class:trained={(progression?progression.rawMajor[group.major as MajorSkill]:(majorSkillBonuses[group.major]??0))>0} class="level" title={majorSkillTitle(group.major)}>
            {displayMajor(group.major)}
          </span>
          <span class="twist" aria-hidden="true">⌄</span>
        </summary>
        <ul class="subskills">
          {#each group.subskills as skill (skill)}
            <li><span>{skill}</span><span class:starting={specializationLabel(group.major,skill)!=='—'} class="tier"
              title={specializationTitle(group.major,skill)}>{specializationLabel(group.major,skill)}</span></li>
          {/each}
        </ul>
      </details>
    {/each}
  </div>
</section>

<dialog bind:this={windowElement} class="skills-window"
  style:left={dialogPosition.x+'px'} style:top={dialogPosition.y+'px'}
  aria-labelledby="all-skills-title">
  <div class="window-top">
    <button class="drag-handle" type="button"
      aria-label="Drag skills window; Alt plus arrow keys also move the window"
      onpointerdown={dragBegin} onpointermove={dragMove}
      onpointerup={dragEnd} onpointercancel={dragEnd}
      onkeydown={moveKeyboard}>
      <span class="grip" aria-hidden="true">⠿</span>
      <span id="all-skills-title">All skills & specializations</span>
    </button>
    <button class="window-close" type="button" data-pall-sfx="paper" aria-label="Close skills window" onclick={()=>windowElement?.close()}>×</button>
  </div>
  <div class="window-body">
    {#if progression}
    <p class="skill-note">Saved Major Skill levels advance with cumulative XP. Specializations have recorded ranks I–VI; — means untrained.</p>
    {:else}
    <p class="skill-note">Progression migration is not active. Major Skills use a 100-level scale. Skills without a recorded grant display a provisional 1 / 100 baseline. Your chosen second-job route grants +1 to a different Major Skill, displayed as 2 / 100 over that baseline (Industry, Commerce or Scholarship for Millhand and Stitcher; Commerce, Medicine or Mechanics for Bellrunner). Roman I–IV specializations are planned; Smithing I, Hauling I and Trauma I are starting previews, not persisted training ranks.</p>
    {/if}
    <div class="window-list">
      {#each skillGroups as group (group.major)}
        <section class="window-skill">
          <h3>{group.major} <span>{displayMajor(group.major)}</span></h3>
          {#if progression}<p class="skill-note">{majorSkillTitle(group.major)}</p>{/if}
          <ul>
            {#each group.subskills as skill (skill)}
              <li><span>{skill}</span><span class:starting={specializationLabel(group.major,skill)!=='—'} class="tier"
                title={specializationTitle(group.major,skill)}>{specializationLabel(group.major,skill)}</span></li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  </div>
</dialog>

<style>
  .skills-module{min-width:0}
  .skills-toolbar{
    display:flex;align-items:center;justify-content:space-between;
    gap:10px;flex-wrap:wrap;margin-bottom:15px;
  }
  .skills-toolbar h3{margin:0;color:#efd6b1;font:600 21px/1.25 var(--pall-font-reading,Georgia,serif)}
  .framed-action{
    display:inline-flex;align-items:center;justify-content:center;
    min-height:43px;padding:2px 8px;
    border:solid transparent;border-width:10px 22px 9px;
    border-image-source:url('/ui-kit/buttons/button-normal-trim.png');
    border-image-slice:50 180 45 180 fill;border-image-width:10px 22px 9px;
    background:transparent;color:#2e1a0c;
    font:600 14px/1.3 var(--pall-font-reading,Georgia,serif);cursor:pointer;
  }
  .framed-action:hover{border-image-source:url('/ui-kit/buttons/button-hover-trim.png')}
  .framed-action:active{border-image-source:url('/ui-kit/buttons/button-pressed-trim.png')}
  button:focus-visible,summary:focus-visible{outline:2px solid #f0c38a;outline-offset:3px}
  /* Approved nine-slice dialogue art frames each expandable discipline.
     The paper interior carries dark ink; only the opened list expands. */
  .skill-accordions{
    display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
    gap:11px;align-items:start;
  }
  .skill-category{
    min-width:0;box-sizing:border-box;
    border-style:solid;border-color:transparent;
    border-width:24px 28px 22px;
    border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png');
    border-image-slice:145 190 125 190 fill;
    border-image-width:24px 28px 22px;
    border-image-repeat:stretch;
    border-radius:0;background:transparent;
    color:#29190e;padding:3px 4px 7px;
    box-shadow:0 5px 14px #0006;
  }
  .skill-category[open]{
    box-shadow:0 0 0 1px #b38652,0 7px 18px #0009;
  }
  .skill-category summary{
    display:flex;align-items:center;gap:8px;
    padding:4px 5px;cursor:pointer;list-style:none;
    min-height:32px;color:#2c1c12;
  }
  .skill-category summary:hover{background:#a37a4826}
  .skill-category summary::-webkit-details-marker{display:none}
  .skill-name{
    flex:1;min-width:0;color:#2e1c10;
    font:700 17px/1.27 var(--pall-font-reading,Georgia,serif);
  }
  .level{
    flex:none;color:#664a31;font-variant-numeric:tabular-nums;
    font:700 13px/1.2 var(--pall-font-reading,Georgia,serif);
  }
  .level.trained{color:#684023}
  .twist{color:#694629;font-size:22px;line-height:1;transition:transform .16s ease}
  details[open] .twist{transform:rotate(180deg)}
  .subskills{
    list-style:none;margin:8px 0 0;padding:8px 4px 3px;
    border-top:1px solid #a78661;
  }
  .subskills li,.window-skill li{
    display:flex;align-items:center;justify-content:space-between;gap:12px;
    padding:8px 2px;
    font:600 14px/1.4 var(--pall-font-reading,Georgia,serif);
  }
  .subskills li{border-bottom:1px solid #bca17c;color:#352316}
  .subskills li:last-child,.window-skill li:last-child{border-bottom:0}
  .window-skill ul{list-style:none;margin:0;padding:0}
  .window-skill li{border-bottom:1px solid #594735;color:#e1cfb7}
  .tier{
    flex:none;white-space:nowrap;color:#65492e;
    font:600 12px/1.3 var(--pall-font-reading,Georgia,serif);
    font-variant-numeric:tabular-nums;
  }
  .tier.starting{color:#7b411f;font-weight:700}
  .window-skill .tier{color:#c6ac86}
  .window-skill .tier.starting{color:#f0c88e}
  .skills-window{
    position:fixed;inset:auto;max-width:calc(100vw - 24px);
    width:min(830px,calc(100vw - 24px));max-height:min(84vh,810px);
    overflow:hidden;margin:0;padding:0;
    color:#e7d5b7;background:#241e18;border:2px solid #a67c4e;
    box-shadow:0 25px 85px #000e;
  }
  .skills-window::backdrop{background:#080604bc}
  .window-top{
    display:flex;align-items:stretch;justify-content:space-between;
    background:#57402a;border-bottom:1px solid #af8553;
  }
  .drag-handle{
    flex:1;display:flex;align-items:center;gap:10px;min-width:0;
    text-align:left;touch-action:none;cursor:grab;
    padding:13px 18px;border:0;color:#f5e0bf;background:transparent;
    font:600 20px/1.25 var(--pall-font-reading,Georgia,serif);
  }
  .drag-handle:active{cursor:grabbing}
  .grip{color:#d5b286;font-size:21px}
  .window-close{
    width:54px;flex:none;cursor:pointer;background:#4a3020;
    color:#f1d1a4;border:0;border-left:1px solid #a67c4e;
    font:30px/1 var(--pall-font-reading,Georgia,serif);
  }
  .window-close:hover{background:#734628}
  .window-body{max-height:calc(min(84vh,810px) - 62px);overflow:auto;padding:17px 22px 23px}
  .skill-note{
    font:14px/1.5 var(--pall-font-reading,Georgia,serif);color:#d5bb9a;margin:0 0 14px;
    border-left:2px solid #a0794c;padding-left:12px;
  }
  .window-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
  .window-skill{min-width:0;padding:12px;border:1px solid #654d37;background:#352b23}
  .window-skill h3{
    display:flex;align-items:baseline;justify-content:space-between;gap:9px;
    color:#f1d9b4;margin:0 0 9px;font:600 18px/1.3 var(--pall-font-reading,Georgia,serif);
  }
  .window-skill h3 span{color:#d5aa70;font:600 13px/1.2 var(--pall-font-reading,Georgia,serif)}
  .window-skill ul{padding:0}
  @media(max-width:700px){
    .skill-accordions,.window-list{grid-template-columns:1fr}
    .skills-window{width:calc(100vw - 16px);max-height:85vh}
    .window-body{padding:13px;max-height:calc(85vh - 62px)}
  }
</style>
