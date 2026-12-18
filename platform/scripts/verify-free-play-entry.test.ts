/** Structural contracts complement the real PostgreSQL end-to-end gate test.
 * Free Play entry and announcement must not enable ordinary gameplay. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {cityWalkingSeconds,startCityJourney,settleCityJourney,type CityCatalogue} from '@the-pall/game-core';
import {CITY_OVERVIEW} from '../apps/api/src/city-poi-catalogue.ts';
import {formatDuration} from '../apps/web/src/lib/format-duration.ts';

const root=resolve(import.meta.dirname,'..');
const source=(path:string)=>readFileSync(resolve(root,path),'utf8');

test('One Free Play gate checks the actual Stage VIII saved ending',()=>{
 const api=source('apps/api/src/free-play-routes.ts');
 const boot=source('apps/api/src/index.ts');
 const home=source('apps/api/src/tutorial-home-routes.ts');
 assert.ok(boot.includes("registerFreePlayRoutes(api)"));
 for(const element of [
  "tutorial_stage===8","tutorial_status==='COMPLETED'",
  "home_phase==='COMPLETE'","home_id===HOME_ID",
  "home_origin===row.origin","isPlayableCharacterOrigin",
  "WHERE c.id=$1 AND c.account_id=$2",
  "reply.code(409).send({error:'free_play_not_unlocked'})",
  "reply.code(404).send({error:'not_found'})",
  "reply.code(401).send({error:'unauthorized'})",
  "reply.header('Cache-Control','no-store')"
 ]) assert.ok(api.includes(element),'Missing Free Play access rule: '+element);
 assert.ok(!api.includes("coins=coins+"));
 assert.ok(!api.includes("ordinaryXp"));
 assert.ok(!api.includes("UPDATE player_character_tutorial_home"),
  'The gate must never rewrite the approved ending');
 assert.ok(home.includes("state.phase==='COMPLETE'&&old.phase!=='COMPLETE'"));
 assert.ok(home.includes("UPDATE player_characters SET tutorial_status='COMPLETED'"));
});

test('Acknowledgement is additive, idempotent and connected to the one-time UI',()=>{
 const api=source('apps/api/src/free-play-routes.ts');
 const schema=source('db/migrations/0024_free_play_entry.sql');
 const migrate=source('scripts/free-play-migrate.mjs');
 const packageJson=source('package.json');
 const view=source('apps/web/src/routes/characters/[id]/overview/+page.svelte');
 assert.ok(schema.includes('ADD COLUMN IF NOT EXISTS free_play_intro_seen_at TIMESTAMPTZ'));
 assert.ok(schema.includes('ALTER TABLE player_characters'));
 assert.ok(api.includes('FOR UPDATE OF c'));
 assert.ok(api.includes('COALESCE(free_play_intro_seen_at,NOW())'));
 assert.ok(api.includes("base+'/announcement'"));
 assert.ok(api.includes("Object.keys(req.body).length!==0"));
 assert.ok(api.includes("req.headers.origin"));
 assert.ok(migrate.includes('BEGIN')&&migrate.includes('COMMIT')&&migrate.includes('ROLLBACK'));
 assert.ok(packageJson.includes('"free-play:migrate"'));
 const modal=source('apps/web/src/lib/FreePlayAnnouncement.svelte');
 assert.ok(view.includes('access.announcementSeen===false'));
 assert.ok(view.includes('{#key character.id}'));
 assert.ok(view.includes('access={...access,announcementSeen:true}'));
 assert.ok(modal.includes("+'/free-play/announcement'"));
 assert.ok(modal.includes("method:'POST',headers:{'content-type':'application/json'},body:'{}'"));
 assert.ok(modal.includes('!response.ok||result.unlocked!==true||result.announcementSeen!==true'));
 assert.ok(modal.indexOf('result.announcementSeen!==true')<modal.lastIndexOf('await onAcknowledged()'));
 assert.ok(modal.includes('dialog.showModal()'));
 assert.ok(modal.includes('oncancel={(event)=>event.preventDefault()}'));
 assert.ok(modal.includes('disabled={pending}'));
 for(const line of [
   "You're on your own now.",
   "Your introduction to Grand Cylinder City is over. You've finished your first jobs, dealt with your share of trouble, and finally have some control over what happens next.",
   "You have a place to sleep, but the rent is due. You'll need money, and nobody is going to hand it to you.",
   "There's paid work to find. You can develop your skills, learn trades, craft equipment, repair what you own, and take on more dangerous jobs when you're ready.",
   "Almost every action takes real time. Your equipment has limits. Poor preparation and bad decisions can cost you money, supplies, or your life.",
   "You decide what work to accept, where to go, and how much risk you're willing to take.",
   "Grand Cylinder City is open to you.",
   "Enter the City"
 ]){
  assert.ok(modal.includes(line),'Missing approved announcement copy: '+line);
 }
});

test('Completed characters enter a new overview without changing the physical rented room',()=>{
 const overview=source('apps/web/src/routes/characters/[id]/overview/+page.svelte');
 const stage8=source('apps/web/src/routes/characters/[id]/home/+page.svelte');
 const shell=source('apps/web/src/lib/TutorialShell.svelte');
 const roster=source('apps/web/src/routes/characters/+page.svelte');
 const sheet=source('apps/web/src/routes/characters/[id]/+page.svelte');
 const profile=source('apps/web/src/lib/CharacterHome.svelte');
 assert.ok(overview.includes("fetch(base+'/free-play',{cache:'no-store'})"));
 assert.ok(overview.includes('status=\'locked\''));
 assert.ok(overview.includes("activePage={visibleView==='board'?'jobs':'overview'}"));
 assert.ok(!overview.includes('Your life within the walls'));
 assert.ok(!overview.includes('free-play-entry'));
 assert.ok(overview.includes('access.announcementSeen===true'));
 assert.ok(overview.includes('<CityOverview bind:this={cityView} characterId={character.id}')&&overview.includes('onReviewAnnouncement='));
 assert.ok(!overview.includes('requestId:'));
 assert.ok(!overview.includes("coins=coins+"));
 assert.ok(stage8.includes("home.phase==='COMPLETE'"));
 assert.ok(stage8.includes('Continue to Free Play'));
 assert.ok(stage8.includes("perform('finish')"));
 assert.ok(stage8.includes("home.noticeText")&&stage8.includes("home.closingSpeech"));
 assert.ok(shell.includes("href={detail+'/overview'}"));
 assert.ok(shell.includes("character.tutorial.stage===1&&character.welcomeSeen===false"),
  'Stage I welcome cannot reappear over Free Play for older migrated saves');
 assert.ok(shell.includes("character.tutorial.stage === 8"));
 assert.ok(shell.includes("'/home'"));
 assert.ok(roster.includes("finished(character)?'/overview':''"));
 assert.ok(roster.includes("finished(character)?'Enter Free Play':'Select character'"));
 assert.ok(profile.includes('if(freePlay)return null;')&&sheet.includes("cityMap={character.tutorial.stage===8&&character.tutorial.status==='COMPLETED'")&&shell.includes("href={detail+'/overview'}"),'Free Play uses shared map navigation, not a tutorial work order');
 assert.ok(profile.includes("href:base+'/home'"));
 assert.ok(sheet.includes('<CharacterHome {character} {activityStatus}/>'));
});

test('City map has a shared acknowledged catalogue, explicit travel action and dev-only calibration',()=>{
 const api=source('apps/api/src/free-play-routes.ts');
 const catalogue=source('apps/api/src/city-poi-catalogue.ts');
 const city=source('apps/web/src/lib/CityOverview.svelte');
 const map=source('apps/web/src/lib/CityMapViewport.svelte');
 const types=source('packages/game-core/src/city-overview.ts');
 assert.ok(api.includes("method==='GET'?base+'/city':base+'/city/travel'"));
 assert.ok(api.includes("free_play_announcement_required"));
 assert.equal(CITY_OVERVIEW.pointsOfInterest[0].id,'starter-rented-room');
 assert.equal(CITY_OVERVIEW.pointsOfInterest[0].name,'Home');
 assert.equal(CITY_OVERVIEW.pointsOfInterest.length,16);
 assert.equal(new Set(CITY_OVERVIEW.pointsOfInterest.map(p=>p.id)).size,16);
 assert.equal(CITY_OVERVIEW.pointsOfInterest.filter(p=>p.availability==='available').length,3);
 assert.ok(types.includes('pointsOfInterest:readonly CityPointOfInterest[]'));
 assert.match(city,/['"]\/free-play\/city['"]/);
 assert.ok(city.includes('filtered as point (point.id)'));
 assert.match(city,/fetch\(base\s*\+\s*['"]\/travel['"]\s*,\s*\{\s*method:\s*['"]POST['"]/);
 assert.match(city,/function select\(id:\s*string\)\s*\{\s*selectedId\s*=\s*id;\s*\}/);
 assert.ok(city.includes('controller?.abort()'));
 assert.ok(map.includes('{#if dev}'));
 assert.ok(map.includes('width*scale'));
});

test('Distance uses original image aspect ratio, global speed and rounding only',()=>{
 const c={width:1400,height:1000,distanceScale:.02,walkingSpeed:1.4,minimumSeconds:2,roundingSeconds:1};
 assert.equal(cityWalkingSeconds({x:0,y:0},{x:.5,y:0},c),10);
 assert.equal(cityWalkingSeconds({x:0,y:0},{x:0,y:.5},c),8);
 assert.equal(cityWalkingSeconds({x:0,y:0},{x:0,y:0},c),0);
 assert.equal(cityWalkingSeconds({x:0,y:0},{x:.001,y:0},c),2);
 assert.ok(cityWalkingSeconds({x:0,y:0},{x:.8,y:.8},c)>cityWalkingSeconds({x:0,y:0},{x:.2,y:.2},c));
});

test('Journey requires a distinct available destination and settles once at its timestamp',()=>{
 const home=CITY_OVERVIEW.pointsOfInterest[0];
 const fixture={...CITY_OVERVIEW.pointsOfInterest.find(p=>p.id==='job-board')!,availability:'available' as const,destination:'qa-only'};
 const catalogue:CityCatalogue={...CITY_OVERVIEW,pointsOfInterest:[home,fixture]};
 const state={currentLocationId:home.id,revision:0,journey:null};
 const now=new Date('2026-11-25T12:00:00Z');
 assert.throws(()=>startCityJourney(state,CITY_OVERVIEW,'inn',now),/destination_unavailable/);
 assert.throws(()=>startCityJourney(state,catalogue,home.id,now),/already_at_destination/);
 const started=startCityJourney(state,catalogue,fixture.id,now);
 assert.equal(started.currentLocationId,home.id);
 assert.equal(started.revision,1);
 assert.throws(()=>startCityJourney(started,catalogue,fixture.id,now),/travel_in_progress/);
 const arrival=new Date(started.journey!.arrivesAt);
 assert.equal(settleCityJourney(started,new Date(arrival.getTime()-1)),started);
 const landed=settleCityJourney(started,arrival);
 assert.equal(landed.currentLocationId,fixture.id);
 assert.equal(landed.revision,2);
 assert.equal(landed.journey,null);
 assert.equal(settleCityJourney(landed,arrival),landed);
});

test('Previously acknowledged announcements can be reviewed without mutation and replayed after a dev rewind',()=>{
 const view=source('apps/web/src/routes/characters/[id]/overview/+page.svelte');
 const modal=source('apps/web/src/lib/FreePlayAnnouncement.svelte');
 const city=source('apps/web/src/lib/CityOverview.svelte');
 const rewind=source('apps/api/src/millhand-stage-rewind-routes.ts');
 assert.ok(view.includes('reviewOpen=false'));
 assert.ok(view.includes('reviewOnly onAcknowledged='));
 assert.ok(city.includes('Review announcement'));
 assert.ok(modal.includes('if(reviewOnly){await onAcknowledged();return;}'));
 assert.ok(modal.indexOf('if(reviewOnly)')<modal.indexOf('await fetch('));
 assert.ok(rewind.includes("attname='free_play_intro_seen_at'"));
 assert.ok(rewind.includes('UPDATE player_characters SET free_play_intro_seen_at=NULL WHERE id=$1'));
});

test('Owner map uses the complete numbered roster and shared video/image geometry',()=>{
 const map=source('apps/web/src/lib/CityMapViewport.svelte');
 const assets=source('apps/web/src/lib/city-map-assets.ts');
 assert.deepEqual(CITY_OVERVIEW.pointsOfInterest.map(p=>p.name),['Home','Inn','Job Board','City Board','Marketplace','Clothing Trader','Weapon Trader','Materials Merchant','Herbalist','Clinic','Blacksmith','Depot','Mechanical Yard','Workshop & Repairs','City Gates','Forest']);
 assert.deepEqual(CITY_OVERVIEW.pointsOfInterest.map(p=>p.displayOrder),Array.from({length:16},(_,i)=>i+1));
 assert.equal(CITY_OVERVIEW.config.width/CITY_OVERVIEW.config.height,16/9);
 for(const p of CITY_OVERVIEW.pointsOfInterest){
  assert.ok(p.position.x>0&&p.position.x<1&&p.position.y>0&&p.position.y<1);
  assert.equal(p.icon,'/locations/city/poi/'+p.id+'.webp');
 }
 assert.ok(assets.includes("video:'/locations/city/map.webm'")&&assets.includes('useAnimatedMap:true'));
 assert.ok(map.includes('autoplay loop muted playsinline')&&map.includes('prefers-reduced-motion'));
 assert.ok(map.includes('videoFailed=true;videoReady=false;'));
 assert.ok(map.includes("style:left={x+'px'} style:top={y+'px'} style:width={width*scale+'px'} style:height={height*scale+'px'}"));
 assert.ok(map.includes("style:left={x+p.position.x*width*scale+'px'}"));
});


test('Owner-approved POI descriptions remain verbatim and render in the destination panel',()=>{
 const expected=[
  [
    "Home",
    "A shelter from the city's hardships. Rest, recover your strength and prepare for another day."
  ],
  [
    "Inn",
    "A warm meal and a moment's respite. Purchase food and replenish your strength before returning to work."
  ],
  [
    "Job Board",
    "Employers seek willing hands. Find paid work suited to your skills and earn, not always, an honest coin."
  ],
  [
    "City Board",
    "Read municipal announcements, public notices and recent developments affecting the city and its inhabitants."
  ],
  [
    "Marketplace",
    "Among crowded stalls and bargaining voices, buy and sell everyday goods at prevailing market prices."
  ],
  [
    "Clothing Trader",
    "Purchase garments and protective attire suited to the city's labour and the hardships beyond its walls."
  ],
  [
    "Weapon Trader",
    "Acquire firearms, ammunition and other weapons necessary for survival beyond the safety of the city."
  ],
  [
    "Materials Merchant",
    "Purchase raw materials and manufactured components required for crafting, construction and repairs."
  ],
  [
    "Herbalist",
    "Among dried roots and bitter remedies, acquire medicinal herbs and ingredients for restorative preparations."
  ],
  [
    "Clinic",
    "Seek medical attention, have your wounds treated and recover from injuries sustained through labour or misfortune."
  ],
  [
    "Blacksmith",
    "Amid ringing anvils and burning coal, work metal into tools, equipment and useful components."
  ],
  [
    "Depot",
    "Store belongings, materials and equipment safely until they are needed again."
  ],
  [
    "Mechanical Yard",
    "Work among steam engines and worn machinery, salvaging useful mechanical parts and components."
  ],
  [
    "Workshop & Repairs",
    "Put your craftsmanship to use, assemble equipment and restore worn belongings to working condition."
  ],
  [
    "City Gates",
    "Beyond these guarded gates lies uncertain territory. Depart the city to undertake expeditions into the wider world."
  ],
  [
    "Forest",
    "Gather timber, forage for useful plants and collect natural resources beneath the shelter of the trees."
  ]
];
 assert.deepEqual(CITY_OVERVIEW.pointsOfInterest.map(p=>[p.name,p.description]),expected);
 assert.ok(source('apps/web/src/lib/CityOverview.svelte').includes('{selected.description}'));
});


test('Job Board is one read-only Free Play preview at an enabled travel destination',()=>{
 const board=source('apps/web/src/lib/JobBoard.svelte');
 const shell=source('apps/web/src/lib/TutorialShell.svelte');
 const city=source('apps/web/src/lib/CityOverview.svelte');
 const data=source('apps/web/src/lib/job-board-preview.ts');
 assert.ok(shell.includes('href={jobsHref}')&&city.includes('return cityLocationHref(characterId,p)')&&city.includes('city?.currentLocationId==="job-board"&&!city.journey'));
 assert.ok(data.includes("'/overview?view=jobs'"));
 assert.ok(board.includes('visiblePreviewJobs(filters)')&&board.includes('onAccept={()=>acceptPreview(job)}'));
 const card=source('apps/web/src/lib/JobNoticeCard.svelte');
 assert.ok(card.includes('class="notice-select"')&&card.includes('onclick={onAccept}'));
 assert.ok(!board.includes('class="selection"')&&!card.includes('job.symbol'));
 assert.ok(!board.includes('fetch(')&&!data.includes('fetch('));
 assert.equal(CITY_OVERVIEW.pointsOfInterest.find(p=>p.id==='job-board')?.availability,'available');
});


test('Debug time preference is local-development only and defaults to real time',async()=>{
 const {instantTimedActions}=await import('../apps/api/src/developer-timing.ts');
 assert.equal(instantTimedActions(undefined,{NODE_ENV:'development'}),false);
 assert.equal(instantTimedActions('x=1; pall_timed_actions=off',{NODE_ENV:'development',API_HOST:'127.0.0.1'}),true);
 assert.equal(instantTimedActions('pall_timed_actions=off',{NODE_ENV:'production',API_HOST:'127.0.0.1'}),false);
 assert.equal(instantTimedActions('pall_timed_actions=off',{NODE_ENV:'development',API_HOST:'0.0.0.0'}),false);
 assert.equal(instantTimedActions('pall_timed_actions=on',{NODE_ENV:'development'}),false);
});

test('Player-facing durations are human readable without changing underlying time',()=>{
 assert.equal(formatDuration(0),'0 sec');
 assert.equal(formatDuration(7),'7 sec');
 assert.equal(formatDuration(60),'1 min');
 assert.equal(formatDuration(132),'2 min 12 sec');
 assert.equal(formatDuration(240),'4 min');
 assert.equal(formatDuration(450),'7 min 30 sec');
 assert.equal(formatDuration(132.125),'2 min 12.125 sec');
});

 test('Activity presentation supports actual physical, mental and combined cost shapes',async()=>{
 const {workPreview,employmentWarnings,contractFacts,preparationFields}=await import('../apps/web/src/lib/employment-presentation.ts');
 const {displayNumber,displayChance}=await import('../apps/web/src/lib/activity-presentation.ts');
 const {CONDITION_UNITS_PER_POINT:U}=await import('@the-pall/game-core');
 const mentalPlan={durationMs:132125,context:'mental' as const,costs:{stamina:0,composure:7*U},checkpointMs:null};
 const mental=workPreview(mentalPlan,employmentWarnings(mentalPlan,{possible:false,avoidable:false},75));
 assert.deepEqual(mental.metrics,[{label:'Work time',value:'2 min 13 sec',emphasis:true,icon:'time'},{label:'Composure cost',value:'7 points',emphasis:true}]);
 assert.deepEqual(mental.warnings,['Low Composure can cause Stress.']);
 assert.equal(workPreview(mentalPlan).warnings,undefined);
 assert.deepEqual(workPreview(mentalPlan,['Consult the reference ledger.']).warnings,['Consult the reference ledger.']);
 assert.ok(employmentWarnings(mentalPlan,{possible:true,avoidable:true},75).some(w=>w.includes('reduces avoidable risk')));
 assert.ok(!employmentWarnings(mentalPlan,{possible:true,avoidable:false},75).some(w=>w.includes('avoidable risk')));
 const mixed=workPreview({durationMs:240000,context:'combined',costs:{stamina:2*U,composure:3*U},checkpointMs:null});
 assert.deepEqual(mixed.metrics.map(m=>m.label),['Work time','Stamina cost','Composure cost']);
 assert.deepEqual(mixed.metrics.map(m=>m.icon),['time','stamina',undefined]);
 assert.equal(displayNumber(7.00001),'7');assert.equal(displayChance(99.99),'<100%');
 const offer={difficulty:'novice',workload:'small',demand:'careful',major:'Mechanics',specialization:'Pressure Systems',requirements:{minimumMajor:0,minimumRank:0,recommendedMajor:5},objectives:{primary:'restore-without-additional-damage',qualityBonus:'resolve-all-existing-defects',deadlineSeconds:null,bonusWithinSeconds:null,poorOverrunThroughSeconds:null},equipmentOptions:[],approaches:{},incidentRules:{possible:false,avoidable:false}} as unknown as Parameters<typeof contractFacts>[0];
 assert.equal(contractFacts(offer,true).find(f=>f.label==='Primary objective')?.value,'Restore without additional damage');
 assert.deepEqual(preparationFields(offer,'',''),[]);
 assert.ok(!contractFacts(offer).some(f=>f.label==='Risk'));
 assert.ok(contractFacts({...offer,incidentRules:{possible:true,avoidable:false}}).some(f=>f.label==='Risk'));
 assert.equal(contractFacts(offer,true).find(f=>f.label==='Primary objective')?.emphasis,true);
 });

 test('Supplied shared UI art retains its original WebP bytes and transparency',async()=>{
 const {uiAssets}=await import('../apps/web/src/lib/ui-assets.ts');
 const expected:Record<string,string>={
  "/ui-kit/buttons/accept-frame-light.webp": "941a61ad52e6bb5aaeeaae77b033b083b768a7e6",
  "/ui-kit/buttons/accept-frame-dark.webp": "8a9b1b32ed772c6be7a2cd7ccb2244eecfd7c53d",
  "/ui-kit/icons/location-pin.webp": "5c1c3f398cd3fcf2317a13b3b9185fa7026ed8da",
  "/ui-kit/icons/pay-pouch.webp": "4d10517ada3f9141ec2a11e3057966fee2b3e0f7",
  "/ui-kit/icons/stamina-cost.webp": "10f04ae30407f888d252b64e66b4550a5d1c0c68",
  "/ui-kit/icons/work-time.webp": "256d6ea88c46a220a8f019678185b54784c9b3ce",
  "/ui-kit/icons/work-hammer.webp": "255980308bd39a7267a85663b33b1d34fed373ad",
  "/ui-kit/icons/pay-coins.webp": "25437a57011365af1ce2a6439049e71002ca728d",
  "/ui-kit/icons/walking-distance.webp": "7141e4c345922897da6df794ed1b23dff2458f6c"
};
 const paths=[...Object.values(uiAssets.icons).map(icon=>icon.src),...Object.values(uiAssets.frames)];
 assert.deepEqual([...paths].sort(),Object.keys(expected).sort());
 for(const path of paths){
  const bytes=readFileSync(resolve(root,'apps/web/static'+path));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(bytes.toString('ascii',12,16),'VP8X');
  assert.ok(bytes[20]&0x10,'Alpha channel: '+path);
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected[path],path);
 }
 });

 test('Current scene resolves only implemented physical routes and respects travel',async()=>{
 const {currentSceneHref,cityLocationHref,cityLocationLabel}=await import('../apps/web/src/lib/city-scene.ts');
 const root='/characters/qa';
 const points=CITY_OVERVIEW.pointsOfInterest.map(p=>p.id==='depot'?{...p,availability:'available' as const,destination:'employment-depot'}:p);
 const state={...CITY_OVERVIEW,pointsOfInterest:points,currentLocationId:points[0].id,revision:0,journey:null,serverNow:new Date(0).toISOString(),arrived:false};
 assert.equal(currentSceneHref('qa',state),root+'/home');
 assert.equal(currentSceneHref('qa',{...state,currentLocationId:'job-board'}),root+'/overview?view=jobs');
 assert.equal(currentSceneHref('qa',{...state,currentLocationId:'depot'}),root+'/overview?view=depot');
 assert.equal(currentSceneHref('qa',{...state,currentLocationId:'clinic'}),root+'/overview?view=clinic');
 assert.equal(cityLocationHref('qa',{...points[0],availability:'available',destination:'nonexistent'}),null);
 const travelling={...state,journey:{originId:state.currentLocationId,destinationId:'depot',startedAt:state.serverNow,arrivesAt:new Date(1000).toISOString()}};
 assert.equal(currentSceneHref('qa',travelling),root+'/overview');
 assert.equal(cityLocationLabel(travelling),'Travelling to Depot');
 assert.equal(cityLocationLabel({...state,currentLocationId:'depot'}),'Depot');
 });
