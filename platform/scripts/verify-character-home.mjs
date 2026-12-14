import {strict as assert} from 'node:assert';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const route=read('apps/web/src/routes/characters/[id]/+page.svelte');
const home=read('apps/web/src/lib/CharacterHome.svelte');
const skillPanel=read('apps/web/src/lib/CharacterSkills.svelte');
const skills=read('apps/web/src/lib/character-skills.ts');
const canon=read('../docs/01-player/skills-progression.md');
const charDoc=read('../docs/01-player/character-system.md');
const shell=read('apps/web/src/lib/TutorialShell.svelte');
const markup=home.slice(0,home.indexOf('<style>'));
const css=home.slice(home.indexOf('<style>'));
const panelMarkup=skillPanel.slice(0,skillPanel.indexOf('<style>'));
const panelCss=skillPanel.slice(skillPanel.indexOf('<style>'));

// Keep account ownership boundaries, owner HUD and all real chapter routes.
for(const fragment of [
  "fetch('/api/characters/' + encodeURIComponent(page.params.id!), {cache: 'no-store'})",
  'response.status === 401','response.status === 404',
  '<TutorialShell {character} activePage="character"',
  "smithingBackdrop={!freePlay&&character.origin==='Millhand'}",
  'compactBanner={freePlay}', 'sceneLocation={freePlay?physicalLocation:undefined}',
  "cityMap={character.tutorial.stage===8&&character.tutorial.status==='COMPLETED'",
  '<CharacterHome {character} {activityStatus}/>',
  'avatarId?: string | null;',
  'href="/characters"','href="/account"'
]) assert.ok(route.includes(fragment),'Lost route contract: '+fragment);
assert.ok(shell.includes('class="resource-strip"') &&
  shell.includes('class="city-banner"') &&
  shell.includes('lockedSections'),
  'Keep resource meters, city masthead and original onboarding navigation');
for(const target of ['/opening','/millhand/work','/millhand/missing-stamp','/millhand/second-job']){
  assert.ok(markup.includes("href:base+'"+target+"'"),
    'Missing existing stage route '+target);
}
assert.ok(markup.includes("character.tutorial.stage===5") &&
  markup.includes("character.tutorial.status==='NOT_STARTED'") &&
  markup.includes("character.origin==='Millhand'"),
  'Stage routing must follow saved character data');

// Real saved character identity and origin illustration, not mock data.
for(const field of [
  'originVisual(character.origin)','artwork.src','character.name',
  'avatarId={character.avatarId??null}','character.startingLocation'
]) assert.ok(markup.includes(field),'Missing saved character value: '+field);
for(const field of [
  'formatted(character.health)','formatted(character.stamina??{current:100,maximum:100})',
  'formatted(character.fatigue)','formatted(character.focus)',
  'String(character.coins)',"character.tutorial.stage+' / 8'"
]) assert.ok(markup.includes(field),'Missing saved or explicitly untracked resource: '+field);

// Four full names and descriptions from the approved character system.
const descriptions={
  STR:['Strength','Physical potential, carrying, heavy jobs/equipment, melee and heavy-tool training.'],
  DEX:['Dexterity','Coordination, firearms, movement, locks and delicate technical work.'],
  INT:['Intellect','Learning and reasoning, research, medicine, chemistry, engineering and investigation.'],
  RES:['Resolve','Endurance under strain, mental resilience and difficult training.']
};
for(const [key,[name,description]] of Object.entries(descriptions)){
  assert.ok(charDoc.includes('**'+key+' — '+name+':') &&
    markup.includes("key:'"+key+"',name:'"+name+"'") &&
    markup.includes(description) &&
    markup.includes('attribute.description'),
    'Missing approved attribute name or description for '+key);
}

// Preserve the exact pre-cutover fallback and verify the active canonical tree independently.
const skillTransition=JSON.parse(read('scripts/fixtures/pre-progression-skill-ui.json'));
const entries=[...canon.matchAll(/^\| \*\*(.+?)\*\* \| (.+?) \|$/gm)];
const names=[...skills.matchAll(/\{major:'([^']+)', subskills:\[([^\]]+)\]\}/g)];
assert.equal(entries.length,8,'Canon must list exactly eight majors');
assert.equal(names.length,8,'UI must list exactly eight majors');
assert.deepEqual(entries.map(m=>[m[1],m[2].split(', ')]),skillTransition.approvedTree,'Approved 28-branch target changed');
assert.equal(entries.flatMap(m=>m[2].split(', ')).length,28,'Approved target must contain 28 branches');
let subCount=0;
for(let i=0;i<8;i++){
  const [major,legacyParts]=skillTransition.legacyTree[i];
  assert.equal(names[i][1],major,'Legacy Major Skill name/order differs from accepted runtime baseline');
  assert.equal(names[i][1],entries[i][1],'Major Skill name/order differs from canon');
  const parts=names[i][2].match(/'([^']+)'/g)?.map(x=>x.slice(1,-1))??[];
  assert.deepEqual(parts,legacyParts,'Incorrect legacy specialization list before P3 cutover');
  subCount+=parts.length;
}
assert.equal(subCount,32,'Inactive migration retains all legacy UI branches');
const {PROGRESSION_IDENTITIES,progressionFromLegacy,progressionView}=await import('../packages/game-core/dist/index.js');
assert.deepEqual(Object.entries(PROGRESSION_IDENTITIES),skillTransition.approvedTree);
assert.ok(panelMarkup.includes('progression?MAJOR_SKILLS.map(major=>({major,subskills:PROGRESSION_IDENTITIES[major]})):CHARACTER_SKILLS'));
assert.ok(panelMarkup.includes("if(progression)return progression.rawMajor[major as MajorSkill]+' / 100'"));
assert.ok(panelMarkup.includes('if(progression)return roman[progression.rank[skill as Specialization]]'));
assert.ok(panelMarkup.includes('MAJOR_XP_THRESHOLDS[level+1]'));
assert.ok(markup.includes('progression={character.progression}'));
const active=progressionView(progressionFromLegacy('Millhand',{Craftsmanship:3,Industry:1}),'0');
assert.equal(active.rawMajor.Arms,0);
assert.equal(active.rawMajor.Industry,1);
assert.equal(active.wholeXp.Industry,200);
assert.equal(active.rank.Smithing,1);
assert.equal(active.rank.Hauling,0);

// Verify both historical display exception and latest approved progression target.
// UI checks below still assert all existing display offsets, rank previews and grants;
// migration and UI changes require separate P3 scope, not a test relaxation.
assert.ok(canon.includes('Major Skills use a long 0–100 progression') &&
  canon.includes('Specializations use a smaller tier structure') &&
  canon.includes('**1 / 100** instead of a dash') &&
  canon.includes('not a persisted level or an award of XP') &&
  canon.includes('**I–VI**') &&
  canon.includes('starting specialization preview') &&
  canon.includes('grants **+3 levels** to the chosen background Major Skill') &&
  canon.includes('Actual-level migration and origin specialization grants') &&
  canon.includes('Stored 3 = 1,000 XP; stored 1 = 200 XP; absent/zero = 0 XP') &&
  canon.includes('remove the former display-only 1 and route offset'),
  'Canonical progression and staged legacy exception changed: review before merging');
assert.ok(panelMarkup.includes("majorSkillBonuses[major]") &&
  panelMarkup.includes("majorSkillDisplayLevel(origin,major,majorSkillBonuses)+' / 100'") &&
  panelMarkup.includes("majorSkillDisplayLevel(origin,major,majorSkillBonuses)") &&
  panelMarkup.includes("The API stores")===false &&
  panelMarkup.includes('provisional display baseline') &&
  panelMarkup.includes("'I · starting'") &&
  panelMarkup.includes("origin==='Millhand'") &&
  panelMarkup.includes("(majorSkillBonuses.Craftsmanship??0)>=3") &&
  panelMarkup.includes("major==='Craftsmanship'&&skill==='Smithing'") &&
  // Check the preview/persistence contract, not an exact UI sentence.
  panelMarkup.includes('starting preview') &&
  panelMarkup.includes('rank not persisted') &&
  !panelMarkup.includes("'— / 100'") &&
  !panelMarkup.includes('— / TBD'),
  'Roman tier presentation must preserve provisional 1/100 baseline without inventing saved levels');

// Dropdowns must expand a vertical list, not a concatenated row.
for(const frag of [
  '<details class="skill-category">','<summary data-pall-sfx="click">',
  '<ul class="subskills">','<li><span>{skill}</span>',
  'skillGroups as group',
  'View all the skills',
  '<dialog bind:this={windowElement}',
  'role=', // see additional role-agnostic native dialogue check below
]){
  if(frag==='role=')continue;
  assert.ok(panelMarkup.includes(frag),'Missing interactive skills UI: '+frag);
}
assert.ok(panelMarkup.includes('onpointerdown={dragBegin}') &&
  panelMarkup.includes('onpointermove={dragMove}') &&
  panelMarkup.includes('onpointerup={dragEnd}') &&
  panelMarkup.includes('onpointercancel={dragEnd}') &&
  panelMarkup.includes('onkeydown={moveKeyboard}') &&
  panelMarkup.includes('showModal()') &&
  panelMarkup.includes('windowElement?.close()') &&
  panelMarkup.includes('aria-labelledby="all-skills-title"') &&
  panelMarkup.includes('aria-label="Close skills window"'),
  'Skills window must be draggable and keyboard accessible');
assert.ok(panelCss.includes('.skills-window::backdrop') &&
  panelCss.includes('.window-list{display:grid;grid-template-columns:repeat(2') &&
  panelCss.includes('@media(max-width:700px)'),
  'Skills popup must include backdrop, desktop columns and mobile layout');

// Stage 1 has ONE combined personal notice + work module, high in the hero.
// The first welcome paragraph must not repeat the task, and there is no second
// competing heading. The primary game action should be legible and prominent.
assert.ok(!markup.includes('<h3>Another shift begins.</h3>') &&
  markup.includes("At Guther Anvil's workshop, a new council plate lot awaits.") &&
  markup.includes('Report to Guther Anvil at the bench to begin your first shift.') &&
  !markup.includes('A council plate lot waits on Guther Anvil'),
  'Opening notice and current-work copy should not repeat the same sentence');
assert.ok(css.includes('min-height:60px;max-width:100%') &&
  css.includes('font:600 17px/1.25 var(--pall-font-reading,Georgia,serif)') &&
  css.includes('border-width:15px 32px 14px;border-image-width:15px 32px 14px;'),
  'Primary work button must be larger without losing owner frame proportions');
assert.ok(markup.includes('class="arrival-layout"') &&
  markup.includes('class="personal-notices"') &&
  markup.includes('<h2>Personal notices</h2>') &&
  markup.includes('class="notice-work work-order"') &&
  markup.includes('{#if newArrival}') &&
  markup.includes('{#if !newArrival}') &&
  markup.includes('showArrival') &&
  markup.includes('localStorage.setItem(arrivalKey') &&
  markup.includes('localStorage.removeItem(arrivalKey)') &&
  markup.includes('onclick={toggleArrival}') &&
  markup.includes("'Hide notice':'Show notice'") &&
  markup.includes('aria-expanded={showArrival}'),
  'Welcome notice must be reversible without hiding the workshop action');
// Scope this check to the Personal notices component, not to the first
// matching raw text offset anywhere in the page. Whitespace and incidental
// copy changes must not report that a working Stage 1 CTA has vanished.
const noticeStart=markup.indexOf('<aside class="personal-notices"');
const noticeEnd=markup.indexOf('</aside>',noticeStart);
assert.ok(noticeStart>=0 && noticeEnd>noticeStart,'Personal notices region is missing');
const personalNotice=markup.slice(noticeStart,noticeEnd);
const firstStage=personalNotice.indexOf('{#if newArrival}');
const stageOneAction=personalNotice.indexOf('<section class="notice-work work-order"');
let laterStage=-1;
if(firstStage>=0){
  // Walk Svelte's nested if/else delimiters and find the else paired with
  // {#if newArrival}. Do not depend on the wording or indentation of its copy.
  let depth=0;
  const branches=personalNotice.slice(firstStage);
  for(const token of branches.matchAll(/\{#if[^}]*\}|\{:else[^}]*\}|\{\/if\}/g)){
    if(token[0].startsWith('{#if'))depth++;
    else if(token[0]==='{/if}')depth--;
    else if(token[0].startsWith('{:else')&&depth===1){
      laterStage=firstStage+token.index;
      break;
    }
  }
}
assert.ok(firstStage>=0 && stageOneAction>firstStage &&
  laterStage>stageOneAction &&
  personalNotice.slice(firstStage,laterStage).includes('href={work.href}'),
  'Stage 1 CTA must be nested in the notice');

// The Stage 1 action is a single prominent Work Order in Personal notices.
// Its dynamic title/description/route are still derived from the saved stage.
assert.ok(markup.includes('<section class="notice-work work-order" aria-label="Current work order">') &&
  markup.includes('<span class="work-order-kicker">Current work order</span>') &&
  markup.includes('<span class="work-order-stage">Stage I</span>') &&
  markup.includes('<a class="framed-action work-order-action" href={work.href}') &&
  markup.includes("data-pall-sfx={character.origin==='Millhand'&&newArrival?'smithing':'click'}>{work.label}</a>") &&
  markup.includes('<h3>{work.title}</h3>') &&
  markup.includes('<p>{work.description}</p>'),
  'The first available work must be a real linked, accessible assignment');
const workStyles=css.slice(css.indexOf('  .notice-work{'),css.indexOf('  .quiet-action{'));
assert.ok(workStyles.includes('width:100%') &&
  workStyles.includes("border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png')") &&
  workStyles.includes('border-image-slice:145 190 125 190 fill') &&
  workStyles.includes('.personal-notices .work-order h3{') &&
  workStyles.includes('.personal-notices .work-order p{') &&
  workStyles.includes('width:min(100%,310px)') &&
  workStyles.includes('min-height:64px') &&
  css.includes('.work-order-action{width:100%;font-size:16px}'),
  'Work Order requires one full-width parchment, readable ink, large main action and mobile sizing');

// Remove all owner-struck labels and inventory from this screen.
for(const removed of [
  'GRAND CYLINDER CITY · {character.origin.toUpperCase()}',
  'YOUR CHARACTER','YOUR RECORD',
  '8 MAJOR SKILLS',
  'The attributes and skill disciplines of your chosen character.',
  'All agreed disciplines are listed below.',
  'Starting equipment','starterItemRequirements.map'
]) assert.ok(!markup.includes(removed),'Owner removed text still visible: '+removed);
assert.ok(!markup.includes('group.subskills.join'),'Subskills must render as lists');

// Owner-approved game buttons, not generic modern controls.
for(const state of ['normal','hover','pressed']){
  const sprite='/ui-kit/buttons/button-'+state+'-trim.png';
  assert.ok(css.includes(sprite) && panelCss.includes(sprite),'Lost '+state+' sprite');
}
const noticeStyles=css.slice(css.indexOf('  .personal-notices{'),css.indexOf('  .personal-notices h2{'));
assert.ok(noticeStyles.includes('border:0') &&
  noticeStyles.includes('background:none') &&
  noticeStyles.includes('box-shadow:none') &&
  // The image-darkening gradient is on the scene's inline style, not CSS.
  markup.includes('linear-gradient(270deg,#120e0bdd'),
  'Notice text should appear directly over darkened chosen-origin art, without a panel');
assert.ok(markup.includes('class="attribute-code"') &&
  markup.includes('class="record-ornament"') &&
  css.includes('.attribute-row dd{') &&
  css.includes('background:linear-gradient(110deg,#f1dfc2') && 
  css.includes('font:700 15px/1.5 var(--pall-font-reading,Georgia,serif)') &&
  css.includes('color:#24160d;text-shadow:none'),
  'Character record must use the approved stat-ledger visual treatment');
assert.ok(markup.includes('origin={character.origin}') &&
  panelCss.includes('var(--pall-font-reading,Georgia,serif)') &&
  css.includes('var(--pall-font-reading,Georgia,serif)'),
  'Character UI must consume installed New Standard font tokens');
assert.ok(css.includes('/ui-kit/frames/dialogue-frame-trim.png') &&
  css.includes('@media(max-width:900px)') &&
  panelCss.includes('.window-top'),
  'Preserve frame art and responsive behavior');
// This pass widens the notice and uses the owner's original dialogue-frame art
// for each expandable Major Skill. The text remains dark on parchment.
assert.ok(css.includes('grid-template-columns:minmax(0,.72fr) minmax(0,1.28fr)') &&
  css.includes('width:100%;box-sizing:border-box') &&
  css.includes('@media(max-width:1250px)') &&
  css.includes('@media(max-width:900px)'),
  'Personal Notices should span the unused right-hand origin illustration');
assert.ok(panelCss.includes('.skill-category{') &&
  panelCss.includes("border-image-source:url('/ui-kit/frames/dialogue-frame-trim.png')") &&
  panelCss.includes('border-image-slice:145 190 125 190 fill') &&
  panelCss.includes('.subskills li{border-bottom:1px solid #bca17c;color:#352316}') &&
  panelCss.includes('.window-skill li{border-bottom:1px solid #594735;color:#e1cfb7}') &&
  !panelCss.includes('var(--pall-font-reading,var('),
  'Skill dropdowns need readable nine-slice parchment without corrupting modal styles');

// Each icon is original transparent SVG line art that may be reused elsewhere.
for(const name of ['health','stamina','fatigue','focus','coins','stage']){
  const file='apps/web/static/ui-kit/icons/character-'+name+'.svg';
  assert.ok(existsSync(resolve(root,file)), 'Missing resource icon: '+file);
  const svg=read(file);
  assert.ok(svg.includes('viewBox="0 0 48 48"') &&
    svg.includes('<svg ') && svg.includes('</svg>') &&
    svg.includes('stroke="#b58b57"'),
    'Malformed original brass icon: '+name);
  assert.ok(markup.includes("id:'"+name+"'"),
    'Missing original health/stamina/fatigue/focus/coins/stage resource: '+name);
}
assert.ok(markup.includes("isMeasured(value:Measured|undefined)") &&
  markup.includes('resource.known?resource.label:\'Not tracked yet\'') &&
  markup.includes("value:formatted(character.stamina??{current:100,maximum:100})") &&
  markup.includes('provisional:!isMeasured(character.stamina)') &&
  shell.includes("staminaShown=$derived(isMeasured(combatStamina)") &&
  shell.includes(":isMeasured(character.stamina)") &&
  shell.includes("combatStamina?:{current:number;maximum:number}") &&
  shell.includes("{current:100,maximum:100}") &&
  markup.includes("value:formatted(character.focus)") &&
  markup.includes('class:untracked={!resource.known}') &&
  markup.includes('class="resource-grid"') &&
  !markup.includes('character.stamina??0') &&
  !markup.includes('character.focus??0'),
  'Outside combat Stamina remains provisional when untracked; combat may supply the measured value');

// Existing Stage 3 saves already persist a once-only +1 majorSkillBonuses
// entry for the selected second-job route. With the approved provisional
// 1/100 UI baseline, the grant must display as 2/100 without altering SQL.
const {majorSkillDisplayLevel}=await import('../apps/web/src/lib/major-skill-display.ts');
const starting={Craftsmanship:3};
assert.equal(majorSkillDisplayLevel('Millhand','Craftsmanship',starting),3);
assert.equal(majorSkillDisplayLevel('Millhand','Industry',starting),1);
assert.equal(majorSkillDisplayLevel('Millhand','Commerce',starting),1);
assert.equal(majorSkillDisplayLevel('Millhand','Scholarship',starting),1);
for(const major of ['Industry','Commerce','Scholarship']){
  const granted={...starting,[major]:1};
  assert.equal(majorSkillDisplayLevel('Millhand',major,granted),2,
    'The already-persisted second-job grant must visibly raise '+major);
  assert.equal(majorSkillDisplayLevel('Millhand','Craftsmanship',granted),3,
    'The original Craftsmanship +3 must not become +4');
  assert.equal(majorSkillDisplayLevel('Millhand','Arms',granted),1);
  assert.equal(majorSkillDisplayLevel('Bellrunner',major,granted),
    major==='Commerce'?2:1,
    'Bellrunner only receives baseline-plus-grant on its approved different Major Skills');
}
const bellrunnerStarting={Industry:3};
for(const major of ['Commerce','Medicine','Mechanics']){
  const granted={...bellrunnerStarting,[major]:1};
  assert.equal(majorSkillDisplayLevel('Bellrunner',major,granted),2,
    'Bellrunner route grant must display as provisional baseline plus saved +1: '+major);
  assert.equal(majorSkillDisplayLevel('Bellrunner','Industry',granted),3,
    'Origin Industry +3 must remain unchanged');
}
assert.ok(panelMarkup.includes('import {majorSkillDisplayLevel}') &&
  panelMarkup.includes("secondJobRouteAward(major:string)") &&
  panelMarkup.includes('title={majorSkillTitle(group.major)}') &&
  panelMarkup.includes('Your chosen second-job route grants +1') &&
  panelMarkup.includes("origin==='Bellrunner'&&major==='Industry'&&skill==='Hauling'"),
  'The skills list and window must explain the Bellrunner route +1 and Hauling I preview');

assert.ok(markup.includes('class:management={freePlay}')&&markup.includes('style={freePlay?undefined:')&&markup.includes('{#if !freePlay}<aside class="personal-notices"')&&markup.includes('{#if !freePlay}{#if !newArrival}'),'Completed introduction must use neutral management sheet without tutorial notices or work orders');
assert.ok(route.includes("fetch(base+'/city'")&&route.includes('cityLocationLabel(city)')&&shell.includes('!freePlayCharacter'),'Free Play Character uses authoritative location and hides introduction status');
console.log('PASS: Wide unframed notice, readable parchment attributes, framed skill dropdowns, six original resource icons with honest API state and existing game contracts.');

