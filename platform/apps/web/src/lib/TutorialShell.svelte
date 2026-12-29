<script lang="ts">
  import {jobBoardHref} from './job-board-preview';
  import type {Snippet} from 'svelte';
  import {onMount,setContext,untrack} from 'svelte';
  import {activityRunning,statusDeadline,activityBlocks,type ActivityStatusSnapshot} from '@the-pall/game-core';
  import {createActivitySync} from '$lib/activity-sync';
  import ActivityProgress from '$lib/ActivityProgress.svelte';
  import ActivityWorkControls from '$lib/ActivityWorkControls.svelte';
  import {activityClock,sampleActivityClock,type TimedActivityStatus} from '$lib/activity-clock';
  import {acceptsActivitySnapshot,projectCondition,conditionMeasurement,conditionSeverity} from '$lib/condition-view';
  import NotificationCenter from '$lib/NotificationCenter.svelte';
  import {SCENE_JOURNAL_CONTEXT,type SceneJournalController,type SceneJournalRecord,type SceneJournalRegistrar} from '$lib/scene-journal';
  import {isFinaleOrigin,clinicHref} from '$lib/shared-finale-origins';
  import {goto,beforeNavigate} from '$app/navigation';
  import InventoryWorkspace from '$lib/InventoryWorkspace.svelte';
  import {gameWindows,selectWindowCharacter,openGameWindow,resetGameWindows,closeContextWindows} from '$lib/game-window-state';
  import './pall-owner-ui.css';
  import CharacterAvatar from '$lib/CharacterAvatar.svelte';
  import PallAudioControls from '$lib/PallAudioControls.svelte';
  import ShellServiceControl,{type ShellService} from '$lib/ShellServiceControl.svelte';
  import WelcomeToThePall from '$lib/WelcomeToThePall.svelte';
  import PersonalJournal from '$lib/PersonalJournal.svelte';
  import {ACTIVE_EMPLOYMENT_FAMILIES,REFERENCE_JOBS} from '@the-pall/game-core';
   import type {EmploymentLocationId} from './city-map-assets';
   import {setPallAudioScene,claimSmithingWorkshopAmbience,stopSmithingWorkshopAmbience,claimCouncilOfficeAmbience,stopCouncilOfficeAmbience,claimNightAlleyAmbience,stopNightAlleyAmbience,claimDepotAmbience,stopDepotAmbience,claimMedicalClinicAmbience,stopMedicalClinicAmbience,playCoinTransactionSfx,syncEmploymentAudio} from '$lib/pall-audio';

  type SavedCharacter = {
    id: string;
    name: string;
    avatarId?: string|null;
    origin: string;
    sex: string;
    coins: number;
    health: {current: number; maximum: number};
    // These are only rendered as measured values if the server provides them.
    stamina?: {current:number;maximum:number};
    fatigue?: {current:number;maximum:number};
    focus?: {current:number;maximum:number};
    startingLocation: string;
    welcomeSeen?:boolean;
    tutorial: {stage: number; status: string};
  };

  let {
    character,children,activePage = 'scene',sceneLocation,compactBanner = false,
    compactCityVista = false,smithingBackdrop = false,
    councilBackdrop = false,alleyBackdrop = false,depotBackdrop = false,
    industrialCourtyardBackdrop = false,clinicBackdrop = false,
    combatStamina,sceneStage,backToStageFive,backStageBusy = false,backStageError = '',
    cityMap,travelLocked = false,activityStatus,services = {},dock,journalController,journalContent,
    onStorageClosed,onStorageOpened,onActivityRefresh,employmentContext=null
  }:{
    character:SavedCharacter;
    children:Snippet;
    activePage?:'scene'|'character'|'overview'|'jobs';
    sceneLocation?:string;
    /** Deprecated option used by earlier screens to fully hide the panorama. */
    compactBanner?:boolean;
    /** Retained for existing callers; every scene now shares one shallow City header. */
    compactCityVista?:boolean;
    smithingBackdrop?:boolean;
    councilBackdrop?:boolean;
    alleyBackdrop?:boolean;
    depotBackdrop?:boolean;
    /** Same owner depot ambience for the reusable Bellrunner Industrial Courtyard. */
    industrialCourtyardBackdrop?:boolean;
    clinicBackdrop?:boolean;
    /** Only the active combat page supplies live, server-confirmed Stamina. */
    combatStamina?:{current:number;maximum:number};
    /** The clinic remains the Stage 7 scene when its saved exit unlocks Stage 8. */
    sceneStage?:number;
    backToStageFive?:()=>Promise<void>;
    backStageBusy?:boolean;
    backStageError?:string;
    /** A real, routable city map. Absent until one exists; never guessed. */
    cityMap?:{href:string};
    /** The current activity forbids travel (e.g. an encounter in progress). */
    travelLocked?:boolean;
    /** Home/map supply their existing snapshots; other Free Play pages use one deadline sync. */
    activityStatus?:TimedActivityStatus|null;
    onActivityRefresh?:()=>Promise<boolean>;
    /** The visible employment scene owns its progress; the HUD owns it elsewhere. */
    employmentContext?:'board'|EmploymentLocationId|null;
    /** Live Notifications / Chat services. Omitted ones show an honest unavailable state. */
    services?:{notifications?:ShellService;chat?:ShellService};
    /** Future chat/messages dock. It takes its own grid column and reflows the
        activity area (activity layouts are container-driven), never overlaying it. */
    dock?:Snippet;
    /** For pages that mount TutorialShell themselves instead of beneath it.
     * All existing descendant-scene journal context registration still works. */
    journalController?:SceneJournalController;
    /** Pages which render TutorialShell directly register current prose here. */
    journalContent?:SceneJournalRecord;
    /** The home page owns the existing chest-close sound. */
    onStorageClosed?:()=>void;
    onStorageOpened?:()=>void;
  }=$props();
  const inventoryExpanded=$derived($gameWindows.characterId===character.id&&
    $gameWindows.windows.some(record=>record.id==='inventory'));
  // Keep personal inventory open across routes for the same character.
  // Close contextual windows when leaving their scene; clear the registry when
  // leaving the character entirely (selection, account, logout or switch).
  beforeNavigate(({to})=>{
    const path=to?.url.pathname;
    const root='/characters/'+encodeURIComponent(character.id);
    if(!path||(path!==root&&!path.startsWith(root+'/')))resetGameWindows();
    else if(path!==root+'/home')closeContextWindows();
  });
  $effect(()=>{
    const id=character.id;
    selectWindowCharacter(id);
  });
  // The City header is the future map gateway. It only becomes a link when the
  // server-confirmed introduction is complete, travel is not locked by the
  // current activity, AND a real map route has been supplied.
  const tutorialComplete=$derived(character.tutorial.stage>=8&&character.tutorial.status==='COMPLETED');
  const freePlayCharacter=$derived(tutorialComplete&&activePage==='character');
  const freePlayView=$derived(activePage==='overview'||activePage==='jobs'||freePlayCharacter);
  let fallbackStatus=$state<TimedActivityStatus|null>(null);
  let fallbackRefresh:(()=>Promise<boolean>)|undefined;
  let stopPending=$state(false),stopMessage=$state('');
  let stopAttempt:{characterId:string;runId:string;revision:number;requestId:string}|null=null;
  const managedStatus=$derived(activityStatus!==undefined);
  const currentStatus=$derived(managedStatus?activityStatus??null:fallbackStatus);
  const currentActivity=$derived(currentStatus?.activity??null);
  $effect(()=>{
    const run=currentActivity;
    syncEmploymentAudio(run?.accountingPolicy==='productive_work'?{id:run.id,key:run.key,working:run.work.state.phase==='working'}:null);
  });
  $effect(()=>{
    const id=rewindCharacterId;
    const completed=tutorialComplete;
    const managed=managedStatus;
    fallbackStatus=null;
    fallbackRefresh=undefined;
    if(!completed||managed)return;
    let disposed=false;
    const load=async()=>{
      try{
        const response=await fetch('/api/characters/'+encodeURIComponent(id)+'/free-play/activity',{cache:'no-store'});
        if(!response.ok||disposed)return false;
        const snapshot=await response.json() as ActivityStatusSnapshot;
        if(disposed)return false;
        if(!acceptsActivitySnapshot(fallbackStatus,snapshot))return true;
        if(fallbackStatus?.serverNow===snapshot.serverNow){
          fallbackStatus={...snapshot,clock:fallbackStatus.clock};
        }else{
          fallbackStatus={...snapshot,clock:sampleActivityClock(snapshot.serverNow)};
        }
        sync.update(snapshot.serverNow,statusDeadline(snapshot),fallbackStatus.clock.receivedAt,snapshot.activity);
        return true;
      }catch{return false;}
    };
    const sync=createActivitySync(load);
    fallbackRefresh=load;
    untrack(()=>{void sync.refresh();});
    return ()=>{disposed=true;fallbackRefresh=undefined;sync.dispose();};
  });
  const projectedCondition=$derived(tutorialComplete?projectCondition(currentStatus?.conditionSample,currentStatus?.clock,$activityClock,currentActivity):undefined);
  const stoppableRest=$derived(currentActivity?.key==='home.rest'&&currentActivity.accountingPolicy==='gradual_rest'&&activityRunning(currentActivity)&&currentStatus?.activityRevision!==undefined);
  $effect(()=>{const id=character.id;untrack(()=>{if(stopAttempt?.characterId!==id){stopAttempt=null;stopMessage='';stopPending=false;}});});
  async function stopRest(){
    const run=currentActivity,revision=currentStatus?.activityRevision,id=character.id;
    if(!stoppableRest||!run||revision===undefined||stopPending)return;
    if(stopAttempt?.characterId!==id||stopAttempt.runId!==run.id||stopAttempt.revision!==revision){
      stopAttempt={characterId:id,runId:run.id,revision,requestId:crypto.randomUUID()};
    }
    const attempt=stopAttempt;
    stopPending=true;stopMessage='';
    const refresh=onActivityRefresh??fallbackRefresh;
    try{
      const response=await fetch('/api/characters/'+encodeURIComponent(id)+'/free-play/activity/stop-rest',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({requestId:attempt.requestId,runId:attempt.runId,expectedRevision:attempt.revision})
      });
      if(character.id!==id)return;
      if(!response.ok){
        if(response.status<500)stopAttempt=null;
        stopMessage=response.status===409?'The rest activity has changed. Current progress is being reloaded.':'Rest could not be stopped.';
      }else{
        const result=await response.json() as {outcome:'stopped'|'completed'};
        stopAttempt=null;
        stopMessage=result.outcome==='stopped'?'Rest stopped. Earned recovery is retained.':'Rest has already completed.';
      }
      // Never install a historical command receipt as the current sample.
      if(!await refresh?.()&&character.id===id)stopMessage='Current progress could not be reloaded. Refresh before taking another action.';
    }catch{
      if(character.id===id){stopMessage='Connection interrupted. Retry Stop Rest or refresh.';await refresh?.();}
    }finally{if(character.id===id)stopPending=false;}
  }
  const mapState=$derived(!tutorialComplete?'introduction':travelLocked&&!activityRunning(currentActivity)?'activity':!cityMap?'unavailable':'open');
  const mapStatus=$derived(mapState==='introduction'?'Opens after the introduction'
    :mapState==='activity'?'Travel is locked during this activity'
    :mapState==='unavailable'?'Not available yet':'Open the city map');
  const chapter = $derived(tutorialComplete
    ? '/characters/' + encodeURIComponent(character.id) + '/scene'
    : character.tutorial.stage === 8
    ? '/characters/' + encodeURIComponent(character.id) + '/home'
    : character.origin === 'Bellrunner' && character.tutorial.stage === 6
    ? '/characters/' + encodeURIComponent(character.id) + '/bellrunner/combat'
    : character.origin === 'Bellrunner' && character.tutorial.stage === 5
    ? '/characters/' + encodeURIComponent(character.id) + '/bellrunner/dogman'
    : character.origin === 'Bellrunner' && character.tutorial.stage === 4
    ? '/characters/' + encodeURIComponent(character.id) + '/bellrunner/second-job'
    : character.origin === 'Bellrunner' && character.tutorial.stage === 3
    ? '/characters/' + encodeURIComponent(character.id) + '/bellrunner/wrong-bell'
    : character.origin === 'Bellrunner' && character.tutorial.stage === 2
    ? '/characters/' + encodeURIComponent(character.id) + '/bellrunner/dispatch'
    : isFinaleOrigin(character.origin) && character.tutorial.stage === 7
    ? clinicHref(character.id,character.origin)
    : character.origin === 'Stitcher' && character.tutorial.stage === 6
    ? '/characters/' + encodeURIComponent(character.id) + '/stitcher/combat'
    : character.origin === 'Millhand' && character.tutorial.stage === 6
    ? '/characters/' + encodeURIComponent(character.id) + '/millhand/combat'
    : character.origin === 'Millhand' && character.tutorial.stage === 5
    ? '/characters/' + encodeURIComponent(character.id) + '/millhand/wage-claim'
    : character.origin === 'Millhand' && character.tutorial.stage === 4
    ? '/characters/' + encodeURIComponent(character.id) + '/millhand/second-job'
    : character.origin === 'Millhand' && character.tutorial.stage === 3
      ? '/characters/' + encodeURIComponent(character.id) + '/millhand/missing-stamp'
      : character.origin === 'Millhand' && character.tutorial.stage === 2
        ? '/characters/' + encodeURIComponent(character.id) + '/millhand/work'
        : '/characters/' + encodeURIComponent(character.id) + '/opening');
  const detail = $derived('/characters/' + encodeURIComponent(character.id));
  const jobsHref=$derived(jobBoardHref(character.id));
  // The server owns first-entry acknowledgement. QA fixture characters that
  // predate the field remain unaffected; newly created ones explicitly say false.
  let welcomedThisMount=$state(false);
  const welcomeRequired=$derived(character.tutorial.stage===1&&character.welcomeSeen===false&&!welcomedThisMount);
  async function beginWelcomeStory(){
    welcomedThisMount=true;
    if(character.tutorial.stage===1){
      await goto('/characters/'+encodeURIComponent(character.id)+'/opening',
        {replaceState:true,invalidateAll:true});
    }
  }
  // Prefer the currently rendered combat snapshot over the character sheet.
  // Outside combat, retain the existing saved-resource/provisional HUD behavior.
  const staminaShown=$derived(isMeasured(combatStamina)
    ?combatStamina
    :projectedCondition
      ?conditionMeasurement(projectedCondition,'stamina')!
      :typeof currentStatus?.stamina==='number'
      ?{current:currentStatus.stamina,maximum:100}
      :isMeasured(character.stamina)
        ?character.stamina:{current:100,maximum:100});
  // Saved Health from the shared status snapshot (kept current by Home Rest ticks); the character sheet value is only the page-load fallback.
  const healthShown=$derived(currentStatus?.health?{current:currentStatus.health.current,maximum:currentStatus.health.maximum}:character.health);
  const resources=$derived([
    {id:'health',label:'Health',data:healthShown},
    {id:'stamina',label:'Stamina',data:staminaShown}
  ] as const);
  const minorResources=$derived([
    {id:'composure',label:'Composure',data:conditionMeasurement(projectedCondition,'composure')},
    {id:'fatigue',label:'Fatigue',data:conditionMeasurement(projectedCondition,'fatigue')??character.fatigue},
    {id:'stress',label:'Stress',data:conditionMeasurement(projectedCondition,'stress')},
    {id:'focus',label:'Focus',data:character.focus}
  ] as const);
  // The HUD only shows extra condition values the server actually provides.
  const measuredMinorResources=$derived(minorResources.filter(resource=>isMeasured(resource.data)));
  const romanStages=['—','I','II','III','IV','V','VI','VII','VIII'];
  const introStage=$derived(romanStages[character.tutorial.stage]??String(character.tutorial.stage));
  function isMeasured(value:{current:number;maximum:number}|undefined):value is {current:number;maximum:number}{
    return !!value && Number.isFinite(value.current) &&
      Number.isFinite(value.maximum) && value.maximum>0 && value.current>=0;
  }
  function percentage(value:{current:number;maximum:number}){
    return Math.max(0,Math.min(100,100*value.current/value.maximum));
  }

  // Rewind is a development-only server capability. The live game never
  // exposes this button, even if someone manually opens an onboarding URL.
  let canRewind=$state(false);
  let canDebugTime=$state(false);
  let debugResourcePending=$state(false);
  let debugResourceMessage=$state('');
  let debugCoins=$state<number|undefined>(undefined);
  const validDebugCoins=$derived(typeof debugCoins==='number'&&Number.isSafeInteger(debugCoins)&&debugCoins>=0&&debugCoins<=1_000_000_000);
  $effect(()=>{const id=character.id;untrack(()=>{debugCoins=undefined;});});
  type DebugResourceAction='stamina'|'composure'|'health'|'restore_health'|'set_coins';
  async function changeDebugResource(action:DebugResourceAction){
    if(!canDebugTime||!tutorialComplete||!currentStatus?.conditionSample||activityRunning(currentActivity)||debugResourcePending||(action==='set_coins'&&!validDebugCoins))return;
    const id=character.id;
    debugResourcePending=true;debugResourceMessage='';
    try{
      const response=await fetch('/api/characters/'+encodeURIComponent(id)+'/dev/condition',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({action,requestId:crypto.randomUUID(),...(action==='set_coins'?{coins:debugCoins}:{})})
      });
      if(character.id!==id)return;
      if(!response.ok){
        const result=await response.json();
        debugResourceMessage='Debug resource change blocked: '+(result.error??response.status);
        return;
      }
      window.location.reload();
    }catch{
      if(character.id===id)debugResourceMessage='Debug request interrupted. Reload to check saved values.';
    }finally{if(character.id===id)debugResourcePending=false;}
  }
  let timedActions=$state(true);
  function toggleTimedActions(){
    timedActions=!timedActions;
    document.cookie='pall_timed_actions='+(timedActions?'on':'off')+'; Path=/; SameSite=Lax';
  }
  let rewinding=$state(false);
  let rewindError=$state('');
  let rewindFromStage=$state<number|null>(null);
  let rewindTargetStage=$state<number|null>(null);

  // Every playable scene shares one permanent upper-right journal control.
  // Scene components register their already-existing journals through context.
  let sceneJournal=$state<SceneJournalRecord|null>(null);
  const activeSceneJournal=$derived(currentStatus?.employmentTask??journalController??journalContent??sceneJournal);
  let journalVisible=$state(false);
  const journalExpanded=$derived(journalController?journalController.open:journalVisible);
  const registerJournal:SceneJournalRegistrar=(controller)=>{sceneJournal=controller;};
  setContext(SCENE_JOURNAL_CONTEXT,registerJournal);
  function togglePersonalJournal(){
    if(journalController)journalController.toggle();
    else journalVisible=!journalVisible;
  }
  let journalOwner=$state(character.id);
  $effect(()=>{
    const currentId=character.id;
    if(currentId===journalOwner)return;
    // Initial scene registrations survive; a real character switch clears data.
    journalOwner=currentId;
    journalVisible=false;
    sceneJournal=null;
  });

  // Audio scope belongs to the *actual mounted game shell*, not a guess
  // about the URL in a separate root layout. All HUD controls are therefore
  // live for exactly as long as this in-game scene is rendered.
  onMount(()=>{
    setPallAudioScene(true);
    return ()=>setPallAudioScene(false);
  });
  // The actual rendered background decides whether forge ambience belongs
  // here. This is independent of the character route or workshop-related
  // text; the backdrop flag changes dynamically when Stage 4 moves to depot.
  $effect(()=>{
    if(smithingBackdrop)return claimSmithingWorkshopAmbience();
    stopSmithingWorkshopAmbience();
  });
  // Both council interiors use one soundscape. Claim it from the actual
  // painted route, not a generic character stage; keep it outside the popup.
  $effect(()=>{
    if(councilBackdrop)return claimCouncilOfficeAmbience();
    stopCouncilOfficeAmbience();
  });
  // Explicit illustrated alley only, including the pre-combat Stage 6 boundary.
  $effect(()=>{
    if(alleyBackdrop)return claimNightAlleyAmbience();
    stopNightAlleyAmbience();
  });

  // Hector's Dispatch House and the reusable Industrial Courtyard share
  // one existing depot ambience stream, not two overlapping audio elements.
  // The active illustrated scene owns the track and Sound Settings govern it.
  $effect(()=>{
    if(depotBackdrop||industrialCourtyardBackdrop)return claimDepotAmbience();
    stopDepotAmbience();
  });
  // The clinic's owner soundscape is tied to the mounted painted scene only.
  $effect(()=>{
    if(clinicBackdrop)return claimMedicalClinicAmbience();
    stopMedicalClinicAmbience();
  });

  const rewindCharacterId=$derived(character.id);
  const rewindOrigin=$derived(character.origin);
  const rewindStage=$derived(character.tutorial.stage);
  const rewindStatus=$derived(character.tutorial.status);
  // Read the local-only replay contract for each implemented origin.
  // Production/non-loopback never exposes this route or its button.
  $effect(()=>{
    const origin=rewindOrigin;
    const characterId=rewindCharacterId;
    const currentStage=rewindStage;
    void rewindStatus;
    if(origin!=='Millhand'&&origin!=='Bellrunner'&&origin!=='Stitcher')return;
    let stale=false;
    canRewind=false;
    canDebugTime=false;
    rewindFromStage=null;
    rewindTargetStage=null;
    void (async()=>{
      try{
        const response=await fetch('/api/characters/'+encodeURIComponent(characterId)+'/dev/rewind-stage',{cache:'no-store'});
        if(!response.ok||stale)return;
        const data=await response.json() as {enabled:boolean;canRewind:boolean;stage:number;targetStage:number|null};
        if(stale||data.stage!==currentStage)return;
        canRewind=data.enabled&&data.canRewind;
        canDebugTime=data.enabled;
        timedActions=!document.cookie.split(';').some(part=>part.trim()==='pall_timed_actions=off');
        rewindFromStage=data.stage;
        rewindTargetStage=data.targetStage;
      }catch{/* Developer-only capability unavailable; hide control. */}
    })();
    return ()=>{stale=true;};
  });

  async function rewindOneStage(){
    if(!canRewind||rewinding||rewindFromStage===null)return;
    const fromStage=rewindFromStage;
    const warning=character.origin==='Stitcher'
      ?fromStage===6
        ?'TESTING ONLY: Back to Stage 5? This discards Owler combat and the saved Chronicle, restores your exact pre-fight Health and reopens the three night-door preparations. The witnessed refusal, hold, previous work, skills and coins stay saved.'
        :'TESTING ONLY: Back to Stage '+(fromStage-1)+'? This reopens the earlier Cinder Row ward step. '+
        (fromStage===4?'Your chosen second job and its one-time +1 Major Skill grant will be reversed. ':
         fromStage===5?'The selected job and its +1 skill are preserved. ':
         'Earlier saved ward actions will be reopened. ')+
        'No wages, XP, coins, items or Health are added or removed.'
      :character.origin==='Bellrunner'&&fromStage===2
      ?'TESTING ONLY: Return to Bellrunner Stage 1? The saved round acceptance and its request receipts will be cleared so you can replay Hector\'s opening. Character items, coins and skills are preserved.'
      :character.origin==='Bellrunner'&&fromStage===3
      ?'TESTING ONLY: Return to Bellrunner Stage 2? This clears the Wrong Bell investigation and returns you to the final sealed notice. Earlier deliveries, Health, coins and skills are preserved.'
      :character.origin==='Bellrunner'&&fromStage===4
      ?'TESTING ONLY: Return to Bellrunner Stage 3? This restarts the chosen Stage 4 job, including its saved dialogue, inspections and receipts, and removes the original route\'s one-time +1 Major Skill award. Your completed delivery, coins and character are preserved.'
      :character.origin==='Bellrunner'&&fromStage===5
      ?'TESTING ONLY: Return to Bellrunner Stage 4? The completed second job remains saved and your +1 Major Skill is preserved. Only the final departure to the service gate is undone.'
      :fromStage===8
      ?character.origin==='Bellrunner'&&rewindTargetStage===6
        ?'TESTING ONLY: Back to Stage 6 from the completed clinic? This resets the Dogman fight and clinic visit, restores your exact pre-fight Health and refunds the 10-coin clinic fee. Your bag, papers, earlier jobs and skills are preserved.'
        :character.origin==='Bellrunner'
          ?'TESTING ONLY: Return to Stage 7? This reopens the already-paid clinic and resets only the rented-home scene. Your Dogman fight outcome, Health, coins, skills, papers and earlier choices are preserved.'
          :'TESTING ONLY: Return to Stage 7? This restarts the rented-home ending from the paid clinic departure. The clinic fee, your saved fight, Health, coins, skills and earlier choices are preserved.'
      :fromStage===7
      ?character.origin==='Bellrunner'
        ?'TESTING ONLY: Back to Stage 6? This clears the clinic visit and the completed Dogman fight, restores your exact pre-fight Health, and refunds the 10-coin clinic fee if already paid. Your papers, earlier jobs, equipment and skills remain saved.'
        :'TESTING ONLY: Replay the fight in Stage 6? This clears the clinic visit and the completed Flint fight, restores your exact pre-fight Health, and refunds the 10-coin clinic fee if already paid. Earlier jobs, equipment and skill awards remain saved.'
      :fromStage===6
        ?character.origin==='Bellrunner'
          ?'TESTING ONLY: Replay the Dogman fight from Stage 5? This discards the current battle, restores the exact saved pre-fight Health, and returns to the three defensive positions. Your papers, earlier jobs, skills and coins remain unchanged.'
          :'TESTING ONLY: Return to Stage 5 stance selection? This discards Flint combat turns and Chronicle, restores the Health saved at the start of the fight, and keeps the character, rewards and earlier jobs.'
        :'TESTING ONLY: Replay Stage '+(fromStage-1)+'? This resets the stage you are returning to and clears any later-stage progress, including a Stage 3 route skill award if earned. Your character will be kept.';
    if(!window.confirm(warning))return;
    rewinding=true;
    rewindError='';
    try{
      const response=await fetch('/api/characters/'+encodeURIComponent(character.id)+'/dev/rewind-stage',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({expectedStage:fromStage})
      });
      if(!response.ok){
        const data=await response.json() as {error?:string};
        if(response.status===409 && data.error==='stale_stage'){
          rewindError='This character moved to another stage. Reload this page before testing again.';
        }else if(response.status===503 && data.error==='bellrunner_migration_required'){
          rewindError='Bellrunner schema is missing. Run npm run bellrunner:migrate, then restart the API.';
        }else if(response.status===409 && data.error==='unsafe_dispatch_state'){
          rewindError='The accepted Bellrunner round is missing or inconsistent; nothing was reset.';
        }else if(response.status===409 && data.error==='unsafe_wrong_bell_state'){
          rewindError='The saved Bellrunner route or skill award cannot safely be reset. No progress was changed.';
        }else if(response.status===409 && data.error==='unsafe_second_job_state'){
          rewindError='The saved Stage 4 job is inconsistent with its original branch. Nothing was reset.';
        }else if(response.status===503 && data.error==='second_job_schema_missing'){
          rewindError='Stage 4 database setup is missing. Run npm run second-job:migrate from platform, then restart the API.';
        }else if(response.status===503 && data.error==='combat_schema_missing'){
          rewindError='Stage 6 database setup is missing. Run npm run combat:migrate from platform, then restart the API.';
        }else if(response.status===503 && data.error==='clinic_schema_missing'){
          rewindError='Stage 7 database setup is missing. Run npm run clinic:migrate from platform, then restart the API.';
        }else if(response.status===503 && data.error==='home_schema_missing'){
          rewindError='Stage 8 database setup is missing. Run npm run home:migrate from platform, then restart the API.';
        }else if(response.status===409 && data.error==='unsafe_home_state'){
          rewindError='The saved home ending is inconsistent with tutorial progress. Rewind was blocked without changing the clinic or coins.';
        }else if(response.status===409 && data.error==='unsafe_clinic_state'){
          rewindError='Clinic and saved combat records disagree. Rewind was blocked; no progress or coins were changed.';
        }else if(response.status===409 && data.error==='unsafe_clinic_health_state'){
          rewindError='Current Health differs from the saved clinic record. Rewind was blocked to prevent duplicate care or payment.';
        }else if(response.status===409 && data.error==='unsafe_combat_initial_health'){
          rewindError='Cannot restore the original combat Health: the starting save receipt is missing. No progress was changed.';
        }else if(response.status===409 && data.error==='unsafe_stitcher_state'){
          rewindError='The saved ward preparation changed or is incomplete. Nothing was reset.';
        }else if(response.status===409 && data.error==='unsafe_stitcher_combat_state'){
          rewindError='The saved Owler fight and Stage 5 preparation disagree. Nothing was reset.';
        }else if(response.status===409 && data.error==='unsafe_combat_health_state'){
          rewindError='Character Health differs from the saved fight. Rewind was blocked to protect the character.';
        }else{
          rewindError='Could not rewind: '+(data.error??response.status);
        }
        return;
      }
      const data=await response.json() as {stage:number;route:string;coinDelta?:number};
      if(typeof data.coinDelta==='number'&&data.coinDelta>0)playCoinTransactionSfx();
      canRewind=false;
      await goto(data.route,{replaceState:true,invalidateAll:true});
    }catch{
      rewindError='Could not reach the game server. Reload to check the saved stage before retrying.';
    }finally{rewinding=false;}
  }

  // The owner-approved normal Home dashboard unlocks after the shared Stage 8
  // completion transaction. No post-tutorial capabilities are exposed here.
  const lockedSections = [
    {name: 'City', icon: '▥'},
    {name: 'Jobs', icon: '⚒'},
    {name: 'Market', icon: '⚖'},
    {name: 'Contracts', icon: '≡'},
    {name: 'Crafting', icon: '◇'},
    {name: 'Expeditions', icon: '△'}
  ] as const;
</script>

<div class="frame" class:has-dock={!!dock} data-mode={freePlayView?'free-play':'onboarding'}>
  <aside class="rail" aria-label="Game navigation">
    <a class="identity" href="/characters" title="Characters">
      <img class="brand-logo" src="/ui-kit/branding/logo-compact.png" alt="The Pall" width="166" height="107" />
      <span class="motto">A CITY ENDURES</span>
    </a>
    <nav class="nav-list" aria-label="Available pages">
      <a class:active={activePage === 'scene'} class="nav-entry" href={chapter} title="Current scene" aria-current={activePage === 'scene' ? 'page' : undefined}>
        <span class="nav-icon" aria-hidden="true">⌂</span><span class="nav-text">Current scene</span>
      </a>
      {#if tutorialComplete}
        <a class:active={activePage==='overview'} class="nav-entry" href={detail+'/overview'}
          title="City overview" aria-current={activePage==='overview'?'page':undefined}>
          <span class="nav-icon" aria-hidden="true">⌂</span><span class="nav-text">City overview</span>
        </a>
        <a class:active={activePage==='jobs'} class="nav-entry" href={jobsHref} title="Jobs" aria-current={activePage==='jobs'?'page':undefined}>
          <span class="nav-icon" aria-hidden="true">⚒</span><span class="nav-text">Jobs</span>
        </a>
      {/if}
      <a class:active={activePage === 'character'} class="nav-entry" href={detail} title="Character" aria-current={activePage === 'character' ? 'page' : undefined}>
        <span class="nav-icon" aria-hidden="true">◈</span><span class="nav-text">Character</span>
      </a>
      <button type="button" class="nav-entry journal-nav" class:active={journalExpanded}
        aria-controls="personal-journal" aria-expanded={journalExpanded}
        onclick={togglePersonalJournal}>
        <span class="nav-icon" aria-hidden="true">▤</span><span class="nav-text">Journal</span>
      </button>
      <button type="button" class="nav-entry inventory-nav"
        data-open-inventory aria-expanded={inventoryExpanded}
        aria-controls="game-window-inventory"
        onclick={()=>openGameWindow(character.id,'inventory')}>
        <span class="nav-icon" aria-hidden="true">▣</span><span class="nav-text">Inventory</span>
      </button>
      <a class="nav-entry" href="/characters" title="Characters">
        <span class="nav-icon" aria-hidden="true">☰</span><span class="nav-text">Characters</span>
      </a>
    </nav>
    <div class="nav-rule"></div>
    <p class="locked-heading">{tutorialComplete?'COMING LATER':'AFTER YOUR INTRODUCTION'}</p>
    <div class="nav-list">
      {#each lockedSections.filter(item=>!tutorialComplete||item.name!=='Jobs') as item}
        <span class="nav-entry locked" aria-disabled="true" title={item.name+(tutorialComplete?' — not implemented yet':' — unavailable during the eight-stage introduction')}>
          <span class="nav-icon" aria-hidden="true">{item.icon}</span><span class="nav-text">{item.name}</span><span class="lock" aria-label="locked">—</span>
        </span>
      {/each}
    </div>
    <div class="rail-footer">
      <span>WITHIN THE WALLS</span>
      <span>WE REMAIN</span>
    </div>
  </aside>

  <div class="right">
    <header class="topbar">
      <div class="player" aria-label="Current saved character">
        <CharacterAvatar name={character.name} avatarId={character.avatarId} />
        <span class="player-label"><strong>{character.name}</strong><small>{character.origin}</small></span>
      </div>
      <div class="resource-cluster" aria-label="Character condition">
        <div class="resource-strip" aria-label="Health and stamina">
          {#each resources as resource (resource.id)}
            <div class="resource-meter">
              <span class="meter-heading">
                <span class="meter-label">{resource.label}</span>
                <strong class="meter-number">{resource.data.current} / {resource.data.maximum}</strong>
              </span>
              <span class="resource-track" role="progressbar" aria-label={resource.label}
                aria-valuemin="0" aria-valuemax={resource.data.maximum}
                aria-valuenow={Math.min(resource.data.current,resource.data.maximum)}
                title={resource.id==='stamina'&&!isMeasured(combatStamina)&&!isMeasured(character.stamina)&&typeof currentStatus?.stamina!=='number'
                  ?'Provisional full stamina; future combat data will replace this value'
                  :undefined}>
                <span class="resource-interior">
                  <span class={'meter-fill '+resource.id}
                    style={'width:'+percentage(resource.data)+'%'}></span>
                </span>
              </span>
            </div>
          {/each}
        </div>
        {#if measuredMinorResources.length}
          <div class="minor-resources" aria-label="Other condition indicators">
            {#each measuredMinorResources as resource (resource.id)}
              <span class="minor-resource" title={(resource.id==='fatigue'||resource.id==='stress')&&resource.data?conditionSeverity(resource.data.current):resource.label}>
                {#if resource.id==='fatigue'||resource.id==='focus'}<img src={'/ui-kit/icons/character-'+resource.id+'.svg'}
                  width="18" height="18" alt="" aria-hidden="true"/>{/if}
                <span>{resource.label}</span>
                <strong>{resource.data?.current} / {resource.data?.maximum}</strong>
              </span>
            {/each}
          </div>
        {/if}
      </div>
      <div class="top-extras">
        <div class="top-stats">
          <div class="stat coin-stat">
            <img src="/ui-kit/icons/character-coins.svg" alt="" aria-hidden="true" width="25" height="25"/>
            <span><small>Coins</small><strong>{character.coins}</strong></span>
          </div>
          {#if !freePlayCharacter}<div class="stat stage">
            <span><small>Introduction</small><strong>{freePlayView?'Completed':introStage+' / VIII'}</strong></span>
          </div>{/if}
        </div>
        <div class="top-tools" role="group" aria-label="Notifications, chat, sound and account">
          {#if tutorialComplete&&currentStatus?.notifications}
            <NotificationCenter characterId={rewindCharacterId} inbox={currentStatus.notifications} {employmentContext}/>
          {:else}
            <ShellServiceControl kind="notifications" service={services.notifications}/>
          {/if}
          <ShellServiceControl kind="chat" service={services.chat}/>
          <PallAudioControls/>
          <div class="account-link"><a href="/account" aria-label="Account settings">Account</a></div>
        </div>
      </div>
    </header>

    {#if !compactBanner}
    <section class="city-banner" class:city-banner-workstation={compactCityVista}
      aria-labelledby="city-banner-title" data-map-state={mapState}>
      <div class="banner-copy">
        <span class="banner-overline">THE PALL</span>
        <strong id="city-banner-title">Grand Cylinder City</strong>
        <small>{tutorialComplete?character.origin:'Guided introduction · '+character.origin}</small>
      </div>
      {#if mapState==='open'&&cityMap}
        <a class="city-map-gateway" href={cityMap.href} aria-describedby="city-map-status">
          {@render mapIcon()}
          <span class="gateway-text"><span class="gateway-title">City map</span>
            <span class="gateway-status" id="city-map-status">{mapStatus}</span></span>
        </a>
      {:else}
        <button type="button" class="city-map-gateway" aria-disabled="true"
          aria-describedby="city-map-status" title={'City map — '+mapStatus}>
          {@render mapIcon()}
          <span class="gateway-text"><span class="gateway-title">City map</span>
            <span class="gateway-status" id="city-map-status">{mapStatus}</span></span>
          <svg class="gateway-lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
            stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5.5" y="10.5" width="13" height="9.5" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>
          </svg>
        </button>
      {/if}
    </section>
    {/if}

    <!-- One sticky activity row: location, progress, testing rewinds and the
         permanent journal control, so the HUD never adds a separate strip. -->
    <div class="chapter-bar">
      <div class="chapter-label">
        <span class="location-icon" aria-hidden="true">⚒</span>
        <span class="chapter-location">{sceneLocation ?? character.startingLocation}</span>
      </div>
      {#if (character.origin==='Millhand'||character.origin==='Bellrunner') && character.tutorial.stage===6 && backToStageFive && !canRewind}
        <button type="button" class="rewind-button" disabled={backStageBusy}
          title={character.origin==='Bellrunner'
            ? 'Review the saved Stage 5 confrontation. Combat turns and Health are not reset.'
            : 'Return to the saved Stage 5 stance selection before combat begins'}
          onclick={()=>{void backToStageFive();}}>
          {backStageBusy?'Returning…':'← Back to Stage 5'}
        </button>
      {/if}
      {#if (character.origin==='Millhand'||character.origin==='Bellrunner') && character.tutorial.stage===6 && backToStageFive && backStageError}
        <span class="back-stage-error" role="alert">{backStageError}</span>
      {/if}
      {#if currentActivity&&activityRunning(currentActivity)&&currentStatus&&!ACTIVE_EMPLOYMENT_FAMILIES.some(f=>employmentContext===REFERENCE_JOBS[f].workplace&&currentActivity?.key==='work.'+f)}
        <div class="hud-activity" aria-label="Current activity">
          <div class="activity-readout">
            <span><small>CURRENT ACTIVITY</small><strong>{currentActivity.label}{currentActivity.location?' · '+currentActivity.location:''}</strong></span>
            <ActivityProgress activity={currentActivity} clock={currentStatus.clock} compact/>
          </div>
          {#if stoppableRest}<button type="button" class="stop-rest" disabled={stopPending} onclick={()=>{void stopRest();}}>{stopPending?'Stopping…':'Stop Rest'}</button>{/if}
        </div>
      {/if}
      {#if stopMessage}<span class="stop-rest-message" role="status">{stopMessage}</span>{/if}
       <div class="scene-journal-bar" aria-label="Personal journal controls">
        <button type="button" class="scene-journal-button" data-pall-sfx="paper"
          aria-expanded={journalExpanded}
          aria-controls="personal-journal"
          onclick={togglePersonalJournal}>
          {journalExpanded?'Close journal':'Review journal'}
        </button>
      </div>
      <a href="/characters" class="exit-link">Character selection</a>
      {#if canDebugTime}
        <details class="admin-mode">
          <summary>Admin mode</summary>
          <div class="admin-controls" aria-label="Local developer controls">
            <div class="chapter-meta">{freePlayView?'Free Play':'Stage '+(sceneStage??character.tutorial.stage)} · {character.origin}</div>
            {#if canRewind && rewindFromStage!==null && rewindTargetStage!==null}
              <button type="button" class="rewind-button" disabled={rewinding}
                title="Developer testing only: reset the current stage to replay the previous one"
                onclick={() => {void rewindOneStage();}}>
                {rewinding?'Rewinding…':'← Back to Stage '+rewindTargetStage}
              </button>
            {/if}
            {#if canDebugTime&&tutorialComplete}
              <button type="button" class="rewind-button" aria-pressed={timedActions} title="Developer only: changes waiting time for newly started actions" onclick={toggleTimedActions}>Debug · Time: {timedActions?'ON':'OFF'}</button>
               {#if currentStatus?.conditionSample}
                 <details class="debug-resources">
                   <summary>Debug · Resources</summary>
                   <div class="debug-resource-buttons">
                     <button type="button" class="rewind-button" disabled={debugResourcePending||activityRunning(currentActivity)} onclick={()=>{void changeDebugResource('stamina');}}>Drain Stamina to 40</button>
                     <button type="button" class="rewind-button" disabled={debugResourcePending||activityRunning(currentActivity)} onclick={()=>{void changeDebugResource('composure');}}>Drain Composure to 40</button>
                     <button type="button" class="rewind-button" disabled={debugResourcePending||activityRunning(currentActivity)} onclick={()=>{void changeDebugResource('health');}}>Drain Health to 50%</button>
                     <button type="button" class="rewind-button" disabled={debugResourcePending||activityRunning(currentActivity)} onclick={()=>{void changeDebugResource('restore_health');}}>Restore Health</button>
                     <label class="debug-coins">Coin balance
                       <input type="number" min="0" max="1000000000" step="1" placeholder={String(character.coins)} bind:value={debugCoins} disabled={debugResourcePending||activityRunning(currentActivity)}/>
                     </label>
                     <button type="button" class="rewind-button" disabled={debugResourcePending||activityRunning(currentActivity)||!validDebugCoins} onclick={()=>{void changeDebugResource('set_coins');}}>Set Coins</button>
                   </div>
                   {#if activityRunning(currentActivity)}<small>Finish the current activity before changing resources.</small>{/if}
                   {#if debugResourceMessage}<small role="status">{debugResourceMessage}</small>{/if}
                 </details>
                 {#key character.id}<ActivityWorkControls characterId={character.id} activity={currentActivity} refresh={async()=>await (onActivityRefresh??fallbackRefresh)?.()??false}/>{/key}
               {/if}
            {/if}
          </div>
        </details>
      {/if}
    </div>

    {#if rewindError}<p class="rewind-error" role="alert">{rewindError}</p>{/if}
    <div class="chapter-content" id="pall-activity">
      {@render children()}
    </div>

    {#if journalExpanded}
      {#key character.id}
        <PersonalJournal characterId={rewindCharacterId}
          currentTitle={activeSceneJournal?.title??'Current task'}
          currentEntries={activeSceneJournal?.entries??[]}
          onClose={togglePersonalJournal}/>
      {/key}
    {/if}

    <footer class="onboarding-footer">{freePlayView?'FREE PLAY · City travel and employment':'GUIDED CHAPTER · Other game systems are still in development.'}</footer>
  </div>

  {#if dock}
    <aside class="shell-dock" aria-label="Messages dock">{@render dock()}</aside>
  {/if}
</div>
<InventoryWorkspace characterId={character.id} {onStorageClosed} {onStorageOpened}
  inHome={sceneStage===8} blockTransfer={activityBlocks(currentActivity,'inventory.transfer')} blockEquip={activityBlocks(currentActivity,'inventory.equip')}/>

{#snippet mapIcon()}
  <svg class="gateway-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.5 6.5 9 4l6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>
  </svg>
{/snippet}

{#if welcomeRequired}
  <WelcomeToThePall characterId={character.id} onStarted={beginWelcomeStory}/>
{/if}

<nav class="mobile-nav" aria-label="Character navigation">
  {#if tutorialComplete}<a href={detail+'/overview'} aria-current={activePage==='overview'?'page':undefined}><span aria-hidden="true">⌂</span>City</a>
    <a href={jobsHref} aria-current={activePage==='jobs'?'page':undefined}><span aria-hidden="true">⚒</span>Jobs</a>{/if}
  <a href={chapter} aria-current={activePage === 'scene' ? 'page' : undefined}><span aria-hidden="true">⌂</span>Scene</a>
  <a href={detail} aria-current={activePage === 'character' ? 'page' : undefined}><span aria-hidden="true">◈</span>Character</a>
  <button type="button" data-open-inventory
    aria-expanded={inventoryExpanded} aria-controls="game-window-inventory"
    onclick={()=>openGameWindow(character.id,'inventory')}>
    <span aria-hidden="true">▣</span>Inventory
  </button>
  <a href="/characters"><span aria-hidden="true">☰</span>Characters</a>
  {#if !tutorialComplete}<span aria-disabled="true"><span aria-hidden="true">▣</span>More later</span>{/if}
</nav>

<style>
  :global(html){width:100%;min-height:100%;margin:0;padding:0}
  :global(body){width:100%;min-height:100%;margin:0;padding:0;background:#131312;color:#eee3d0;font-family:var(--pall-font-reading,Georgia,serif)}
  :global(*){box-sizing:border-box}
  /* Shell grid: navigation rail | activity column | optional messages dock.
     Rail width is a token so it stays proportionate rather than growing with
     the window. Activity layouts respond to their own container, so a dock
     column automatically reflows them instead of covering scene targets.
     Owner direction (2026-11-10): on wide windows the WHOLE game, sidebar
     included, is one centred frame with dark gutters on both sides. */
  .frame{--pall-rail-w:216px;--pall-dock-w:clamp(280px,22vw,360px);--pall-frame-max:1680px;
    display:grid;grid-template-columns:var(--pall-rail-w) minmax(0,1fr);
    width:100%;max-width:var(--pall-frame-max);min-width:0;min-height:100vh;min-height:100dvh;
    margin:0 auto;padding:0}
  .frame.has-dock{grid-template-columns:var(--pall-rail-w) minmax(0,1fr) var(--pall-dock-w);
    max-width:calc(var(--pall-frame-max) + var(--pall-dock-w))}
  /* Once gutters exist, a hairline and soft shadow define the frame edge. */
  @media(min-width:1681px){
    .frame{border-inline:1px solid #3a2c20;box-shadow:0 0 56px #000c}
  }
  .rail{position:sticky;top:0;align-self:start;display:flex;flex-direction:column;min-width:0;
    height:100vh;height:100dvh;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;
    scrollbar-color:#5e4630 #171715;background:#171715;border:0;border-right:1px solid #56412d;border-radius:0}
  .identity{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:10px 10px;min-height:104px;text-decoration:none;color:#f0dfc7;border-bottom:1px solid #504030;background:#121211;text-align:center;flex:none}
  .brand-logo{width:94%;max-width:164px;height:auto;max-height:84px;object-fit:contain;display:block;filter:drop-shadow(0 1px 3px #0008)}
  .motto{font:12px/1.2 var(--pall-font-label,'Arial Narrow',sans-serif);letter-spacing:.19em;color:#c09b73}
  .nav-list{display:flex;flex-direction:column;gap:1px;padding:7px}
  .nav-entry{display:flex;align-items:center;gap:10px;min-height:42px;padding:8px 12px;color:#e9dbc7;text-decoration:none;font:16px/1.25 var(--pall-font-reading,Georgia,serif);border:1px solid transparent;border-radius:3px}
  a.nav-entry:hover,a.nav-entry:focus-visible{background:#2e281f;border-color:#836241}
  a.nav-entry:focus-visible,.identity:focus-visible{outline:2px solid #e9be7e;outline-offset:-2px}
  .nav-entry.active{background:#473426;border-color:#9a6b3d}
  .nav-icon{width:24px;text-align:center;font-family:Georgia,serif;font-size:22px;color:#ddbb88;flex-shrink:0}
  .nav-entry.locked{opacity:.45;cursor:not-allowed;font-size:15px}
  .lock{margin-left:auto;font-size:13px}
  .nav-rule{border-top:1px solid #403429;margin:6px 17px 10px}
  .locked-heading{margin:0;padding:0 19px;font:10px/1.5 sans-serif;letter-spacing:.1em;color:#aa8a62}
  .back-stage-error{max-width:360px;padding:6px 8px;border:1px solid #a36b3d;color:#f5ce91;background:#4e241d;font:12px/1.35 sans-serif}
  .rail-footer{margin-top:auto;min-height:168px;flex:none;display:flex;flex-direction:column;justify-content:end;gap:3px;padding:25px 20px 17px;color:#d9b98b;font:13px/1.1 var(--pall-font-label,'Arial Narrow',sans-serif);letter-spacing:.23em;background:linear-gradient(0deg,#100e0df2,#100e0d4a 58%,#100e0dbb),url('/ui-kit/sidebar-illustration.png') center center/cover no-repeat;background-color:#181611}
  /* The activity column is the size container for HUD reflow decisions:
     a dock or a narrower rail changes the HUD exactly as a narrower window would. */
  .right{container:pall-shell / inline-size;display:flex;flex-direction:column;min-width:0;min-height:100vh;min-height:100dvh;border:0;background:#1c1a18;border-radius:0}

  /* Industrial brass-and-charcoal HUD: one compact band on desktop. */
  .topbar{
    display:grid;
    grid-template-columns:minmax(170px,max-content) minmax(300px,760px) minmax(max-content,1fr);
    align-items:stretch;min-height:66px;min-width:0;
    background:linear-gradient(180deg,#292119,#201a15 54%,#161311);
    border-top:1px solid #80623f;
    border-bottom:2px solid #a07a4e;
    box-shadow:inset 0 3px #c09d6720,0 4px 10px #0008;
  }
  .player{
    display:flex;align-items:center;gap:11px;min-width:0;
    padding:8px clamp(10px,1.2vw,20px);
    border-right:1px solid #88643b70;
  }
  .player :global(.portrait){
    width:42px;height:48px;border:2px solid #a67f4f;flex:none;
    box-shadow:0 0 0 2px #150f0b,0 3px 10px #0009;
  }
  .player-label{display:flex;flex-direction:column;min-width:0;gap:3px}
  .player strong{
    color:#f3e1c2;
    font:700 18px/1.17 var(--pall-font-reading,Georgia,serif);
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .player small{font:13px/1.1 var(--pall-font-reading,Georgia,serif);color:#c7a878}
  .resource-cluster{
    display:flex;flex-direction:column;justify-content:center;
    min-width:0;gap:5px;padding:7px clamp(10px,1.2vw,20px);
    border-right:1px solid #88643b70;
  }
  .resource-strip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(10px,1.2vw,20px)}
  .resource-meter{display:flex;flex-direction:column;justify-content:center;gap:4px;min-width:0}
  .meter-heading{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0}
  .meter-label{
    color:#d6ae77;font:600 14px/1 var(--pall-font-label,'Arial Narrow',sans-serif);
    letter-spacing:.055em;text-transform:uppercase;
  }
  .meter-number{
    color:#f3dfbb;
    font:700 12px/1.2 var(--pall-font-reading,Georgia,serif);
    font-variant-numeric:tabular-nums;white-space:nowrap;
  }
  .resource-track{
    position:relative;display:block;width:100%;height:17px;min-width:0;
    background:#1b1611 url('/ui-kit/resources/bar-empty.png') center/100% 100% no-repeat;
    border-radius:2px;overflow:hidden;
  }
  /* Bar frame is owner artwork; the fill spans its *entire inner track* at
     100%, unlike the previously padded hp-fill sprite. */
  .resource-interior{position:absolute;inset:4px 9px;overflow:hidden;border-radius:30px;background:#0d0c0a}
  .meter-fill{
    display:block;height:100%;border-radius:inherit;
    box-shadow:inset 0 1px 1px #fff5,0 0 4px #0005;
    transition:width 220ms ease-out;
  }
  .meter-fill.health{background:linear-gradient(180deg,#d65b47,#9e2e23 58%,#651b17)}
  .meter-fill.stamina{background:linear-gradient(180deg,#648e60,#315c39 52%,#183b2b)}
  .minor-resources{display:flex;flex-wrap:wrap;align-items:center;gap:5px clamp(10px,1.4vw,22px);min-width:0;max-width:100%}
  .minor-resource{
    display:flex;align-items:center;gap:5px;min-width:0;max-width:100%;flex:0 0 auto;
    color:#bca585;font:12px/1.1 var(--pall-font-reading,Georgia,serif);
  }
  .minor-resource img{display:block;width:18px;height:18px;flex:none;opacity:.85}
  .minor-resource strong{color:#e7d4b6;font-variant-numeric:tabular-nums;white-space:nowrap}
  .top-extras{
    display:flex;align-items:center;justify-content:flex-end;gap:clamp(8px,.8vw,14px);
    min-width:0;padding:6px clamp(8px,1vw,17px);
  }
  .top-stats,.top-tools{display:flex;align-items:center;gap:clamp(7px,.7vw,12px);min-width:0}
  .top-tools{padding-left:clamp(7px,.7vw,12px);border-left:1px solid #82634170}
  .stat{display:flex;align-items:center;gap:6px;flex:none}
  .stat img{width:24px;height:24px;flex:none}
  .stat>span:last-child{display:flex;flex-direction:column;gap:4px}
  .stat strong{color:#f3dcb8;font:700 16px/1.1 var(--pall-font-reading,Georgia,serif);white-space:nowrap}
  .stat small{
    font:12px/1 var(--pall-font-label,'Arial Narrow',sans-serif);
    letter-spacing:.04em;color:#c6a67c;
  }
  .stat.stage{padding-left:10px;border-left:1px solid #82634170}
  .stat.stage strong{font-size:14px}
  .account-link{display:flex;align-items:center}
  .account-link a{display:flex;align-items:center;min-height:40px;padding:0 4px;color:#f0c995;font:13px/1.1 var(--pall-font-reading,Georgia,serif)}
  .account-link a:hover,.account-link a:focus-visible{color:#ffe6be;text-decoration:underline}
  .account-link a:focus-visible{outline:2px solid #e9be7e;outline-offset:2px}

  /* City header = future map gateway. Taller than the HUD band so the city
     reads as a place; the scene below is sized from what remains, so the
     page itself does not grow. The vista keeps the central tower in frame. */
  .city-banner{position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px;
    height:clamp(88px,8.5cqi,136px);padding:10px clamp(14px,1.6vw,26px);border-bottom:1px solid #5f4935;
    background:linear-gradient(90deg,#11110fd0,#14141238 44%,#1715120a 70%,#11110f99),
      url('/ui-kit/resources/TheCityVista.png') center 12%/cover no-repeat;
    background-color:#222321}
  /* Retained for existing workstation callers; same height, tower-centred crop. */
  .city-banner.city-banner-workstation{background-position:center,center 18%}
  .banner-copy{display:flex;flex-direction:column;gap:3px;min-width:0;text-shadow:0 2px 2px #000}
  .banner-overline{font:12px var(--pall-font-label,'Arial Narrow',sans-serif);letter-spacing:.16em;color:#d3ad7c}
  /* The decorative face becomes illegible at banner scale. Prefer a clear
     serif title; the supplied logo and restrained Bebas labels carry identity. */
  .banner-copy strong{font:normal clamp(21px,1.7cqi,29px)/1.12 var(--pall-font-reading,Georgia,serif);letter-spacing:0;text-shadow:0 2px 4px #000a;white-space:nowrap}
  .banner-copy small{font:13px sans-serif;color:#dac1a2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .city-map-gateway{position:relative;display:flex;align-items:center;gap:9px;flex:none;
    min-height:44px;padding:6px 12px;border:1px solid #9c784b;border-radius:3px;
    background:#15100cd6;color:#efd7b0;text-decoration:none;text-align:left;cursor:pointer;
    font:600 14px/1.15 var(--pall-font-reading,Georgia,serif);box-shadow:0 2px 8px #0009}
  .city-map-gateway[aria-disabled="true"]{cursor:not-allowed;border-style:dashed;border-color:#7d6244;color:#d3bc98;background:#120e0bcc}
  /* When a real map exists the whole panorama is the link (stretched target). */
  a.city-map-gateway{position:static}
  a.city-map-gateway::after{content:'';position:absolute;inset:0}
  a.city-map-gateway:hover,a.city-map-gateway:focus-visible{background:#2b1f15e6;border-color:#d8b073}
  .city-map-gateway:focus-visible{outline:2px solid #efd092;outline-offset:2px}
  .gateway-icon{width:22px;height:22px;flex:none;color:#ddb77f}
  .gateway-lock{width:16px;height:16px;flex:none;color:#bca07a}
  .gateway-text{display:flex;flex-direction:column;gap:2px;min-width:0}
  .gateway-title{font-weight:700}
  .gateway-status{font:12px/1.2 var(--pall-font-reading,Georgia,serif);color:#c9b08b;white-space:nowrap}

  /* Location, progress, testing rewind and the permanent journal control
     share one sticky row: no separate decorative strip pushes the scene down. */
  .chapter-bar{position:sticky;top:0;z-index:20;display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;
    padding:3px clamp(9px,1.3vw,18px);min-height:43px;background:#151513f5;
    border-bottom:1px solid #5b442f;box-shadow:0 3px 8px #0006}
  .chapter-label{display:flex;align-items:center;gap:9px;font-size:18px;min-width:0;flex:0 1 auto}
  .chapter-location{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .location-icon{font-size:19px;color:#d9b782}
  .chapter-meta{color:#c1aa8d;font-size:14px;white-space:nowrap;padding-left:10px;border-left:1px solid #5b442f}
  .exit-link{padding:7px 9px;border:1px solid #705236;color:#e5c39a;text-decoration:none;font-size:12px;white-space:nowrap}
  .exit-link:focus-visible{outline:2px solid #e9be7e;outline-offset:2px}
  .rewind-button{padding:7px 10px;background:#3a2a1b;color:#eed1aa;border:1px solid #aa7841;
    font:12px/1.3 sans-serif;cursor:pointer;white-space:nowrap}
  .rewind-button:hover,.rewind-button:focus-visible{background:#634126;outline:2px solid #d0a678}
  .rewind-button:disabled{opacity:.5;cursor:wait}
  .rewind-error{margin:0;padding:9px 16px;background:#34231c;color:#f0b7a0;font:13px/1.4 sans-serif}
  /* One stable location for Review/Close journal through every illustrated
     scene, conversation, physical task, clinic and active combat. */
  .scene-journal-bar{display:flex;align-items:center;margin-left:auto}
  .scene-journal-button,.stop-rest,.activity-readout{appearance:none;cursor:pointer;min-height:38px;
    border:solid transparent;border-width:8px 13px;
    border-image-source:url('/ui-kit/buttons/button-normal-trim.png');
    border-image-slice:50 180 45 180 fill;border-image-width:8px 13px;
    background:transparent;color:#2e1d11;white-space:nowrap;
    font:700 14px/1.3 var(--pall-font-reading,Georgia,serif)}
  .scene-journal-button:is(:hover,:focus-visible),.stop-rest:is(:hover,:focus-visible):not(:disabled){border-image-source:url('/ui-kit/buttons/button-hover-trim.png')}
  .scene-journal-button:focus-visible,.stop-rest:focus-visible{outline:2px solid #efd092;outline-offset:2px}
  .chapter-content{display:flex;flex-direction:column;flex:1;min-width:0;padding:0}
  /* The sole Journal anchor is #personal-journal, outside activity. */
  .journal-nav,.inventory-nav{appearance:none;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left;width:100%}
  .inventory-nav[aria-expanded="true"]{background:#473426;border-color:#9a6b3d}
  .inventory-nav:hover,.inventory-nav:focus-visible{outline:1px solid #cba16e}
  .onboarding-footer{border-top:1px solid #4d3928;padding:10px 17px;font:11px/1.5 sans-serif;color:#a99783;letter-spacing:.06em}
  .shell-dock{position:sticky;top:0;align-self:start;height:100vh;height:100dvh;min-width:0;overflow:auto;
    border-left:1px solid #56412d;background:#171715}
  .mobile-nav{display:none}

  /* HUD reflow is driven by the activity column's real width (rail, dock and
     window together), not the raw window width. */
  @container pall-shell (max-width:1039px){
    .topbar{grid-template-columns:minmax(0,1fr) auto;min-height:0}
    .player{grid-column:1;grid-row:1;min-height:56px}
    .top-extras{grid-column:2;grid-row:1}
    .resource-cluster{grid-column:1/-1;grid-row:2;border-right:0;border-top:1px solid #59432e;padding:6px 14px 8px}
    .admin-controls .chapter-meta{white-space:normal;overflow-wrap:anywhere}
  }
  @container pall-shell (max-width:599px){
    .topbar{grid-template-columns:minmax(0,1fr) auto}
    .player{padding:6px 10px;min-height:52px;border-right:0}
    .player :global(.portrait){width:36px;height:42px}
    .player strong{font-size:16px}
    .player small{font-size:12px}
    /* Stats stay beside the name; tools become one slim right-aligned row. */
    .top-extras{display:contents}
    .top-stats{grid-column:2;grid-row:1;padding:0 10px;gap:8px}
    .resource-cluster{grid-row:2;padding:6px 10px 7px}
    .top-tools{grid-column:1/-1;grid-row:3;justify-content:flex-end;gap:7px;
      padding:4px 10px 5px;border-left:0;border-top:1px solid #59432e}
    .resource-strip{gap:12px}
    .meter-label{font-size:12px}
    .meter-number{font-size:11px}
    .resource-track{height:15px}
    .minor-resources{gap:5px 12px}
    .minor-resource{font-size:11px}
    .stat img{width:21px;height:21px}
    .stat strong{font-size:15px}
    .stat.stage{padding-left:7px}
    .stat.stage strong{font-size:13px}
    .city-banner{height:66px;padding:6px 12px;gap:10px}
    .banner-overline{display:none}
    .banner-copy small{font-size:12px}
    .gateway-text .gateway-status{display:none}
    .city-map-gateway{padding:5px 9px;gap:7px}
    .chapter-label{font-size:16px}
  }
  @container pall-shell (max-width:379px){
    .gateway-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .stat small{font-size:11px}
    .meter-heading{flex-direction:column;align-items:flex-start;gap:3px}
     .minor-resources{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px}
     .minor-resource{flex-wrap:wrap;gap:3px 5px}
     .minor-resource strong{white-space:normal}
     .chapter-meta{min-width:0;white-space:normal;overflow-wrap:anywhere}
  }

  /* Compact icon rail: keeps the shell recognisable while handing the width
     to the activity on small laptops and tablets. Labels stay accessible. */
  @media(max-width:1199px){
    .frame{--pall-rail-w:72px}
    .identity{min-height:72px;padding:8px 6px}
    .brand-logo{width:58px;max-height:44px}
    .motto,.rail-footer,.lock{display:none}
    .nav-list{padding:6px 5px}
    .nav-entry{justify-content:center;min-height:44px;padding:6px 4px}
    .nav-text,.locked-heading{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .nav-rule{margin:6px 12px}
  }
  @media(min-width:1200px) and (max-height:879px){
    .rail-footer{display:none}
  }
  @media(max-width:760px){
    .frame,.frame.has-dock{display:block;width:100%;min-height:100vh;min-height:100dvh;margin:0;padding:0}
    .rail{display:none}
    /* A docked panel cannot fit beside a phone scene; services must use a drawer here. */
    .shell-dock{display:none}
    .right{min-height:100vh;min-height:100dvh;border:0;border-radius:0;padding-bottom:calc(65px + env(safe-area-inset-bottom))}
    .chapter-bar{padding:3px 9px;gap:7px}
    .exit-link{display:none}
    .rewind-button{padding:6px;font-size:11px;white-space:normal;max-width:125px}
    .scene-journal-button,.stop-rest{font-size:13px}
    .chapter-content{padding:0}
    .mobile-nav{position:fixed;bottom:0;left:0;right:0;display:grid;grid-template-columns:repeat(4,1fr);background:#11100f;border-top:1px solid #89643c;z-index:30;min-height:65px;padding-bottom:env(safe-area-inset-bottom)}
    .mobile-nav a,.mobile-nav>span{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:7px 2px;color:#dec8aa;text-decoration:none;font:11px sans-serif}
    .mobile-nav a[aria-current]{background:#423020}
    .mobile-nav a span,.mobile-nav>span span{font:21px Georgia,serif}
    .mobile-nav>span{opacity:.45}
  }
  @media(pointer:coarse){
    .scene-journal-button{min-height:44px}
    .account-link a{min-height:44px}
  }
  @media(prefers-reduced-motion:reduce){
    .meter-fill{transition:none}
  }
  .debug-resources{min-width:0;max-width:100%;color:#eed1aa;font:12px/1.4 sans-serif}
  .debug-resources summary{cursor:pointer;padding:7px 10px;border:1px solid #aa7841;background:#3a2a1b}
  .debug-resource-buttons{display:flex;flex-wrap:wrap;gap:4px;padding-top:5px}
  .debug-resource-buttons button{min-height:36px;white-space:normal}
  .debug-coins{display:flex;flex-direction:column;gap:2px;max-width:100%}
  .debug-coins input{box-sizing:border-box;width:130px;max-width:100%;min-height:30px;padding:4px 6px;border:1px solid #aa7841;border-radius:3px;background:#27221c;color:#eed1aa}
  .debug-resources small{display:block;overflow-wrap:anywhere}
  .admin-mode{min-width:0;max-width:100%;color:#c1aa8d;font:12px/1.4 sans-serif}
  .admin-mode summary{cursor:pointer;padding:7px 10px;border:1px dashed #82613b;background:#27221c;color:#d7be99}
  .admin-mode[open]{flex:1 1 100%;box-sizing:border-box;border-top:1px dashed #68503a;padding-top:5px}
  .admin-controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 0;min-width:0;max-width:100%}
  .admin-controls .chapter-meta{border:0;padding:0;font-size:13px}
  .hud-activity{display:flex;gap:5px;align-items:center;min-width:0;max-width:100%;box-sizing:border-box;flex-wrap:wrap}
  .activity-readout{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;min-width:0;max-width:100%;box-sizing:border-box;cursor:default;font-weight:700}
  .activity-readout span{display:grid;gap:2px;min-width:0}
  .activity-readout small{font:700 9px/1.1 var(--pall-font-reading,Georgia,serif);letter-spacing:.08em;color:#503820}
  .activity-readout strong{font-size:13px;white-space:normal;overflow-wrap:anywhere}
  .stop-rest{min-height:44px;max-width:100%;white-space:nowrap}
  .stop-rest:disabled{opacity:.55;cursor:wait}
  .stop-rest-message{font-size:12px;color:#e7d3b3;max-width:100%;overflow-wrap:anywhere}
  @media(max-width:700px){
    .hud-activity{flex:1 1 100%;justify-content:flex-start}
    .activity-readout{flex:1 1 auto}
    .stop-rest{flex:none}
  }
</style>