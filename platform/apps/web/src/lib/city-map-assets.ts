import {EMPLOYMENT_SITES} from '@the-pall/game-core';
/** Swap these paths/flags after the final asset pack is supplied. */
export const cityMapAssets={
 map:'/locations/city/map.webp',
 video:'/locations/city/map.webm',
 useAnimatedMap:true,
 fallbackMap:'/locations/city/map-placeholder.svg',
 useFinalMap:true,
 useFinalIcons:true,
 cityAmbience:'/audio/city/city-ambience.mp3',
 walkingAmbience:'/audio/city/walking-ambience.mp3',
 enableAmbience:false,
 fadeMs:450,
 zoomMin:1,zoomMax:4,zoomStep:1.25
} as const;

/** Employment visuals are presentation only. Optional asset failure must
 * never prevent a contract command; reuse approved depot artwork/ambience. */
export const employmentAssets={
 board:{
  background:'/locations/job-board/JobBoardBackground.webp',
  notice:'/locations/job-board/JobItemBackground.webp',
  button:'/locations/job-board/ButtonFrame.webp',
  contractEmblem:'/locations/city/poi/depot.webp'
 },
 coal:{
  environment:'/locations/employment/coal/coal-unloading-yard.webp',
  fallbackEnvironment:'/locations/depot/depot-background-cold.webp',
  incidents:{
   'torn-sack':'/locations/employment/coal/torn-sack.webp',
   'damaged-handcart':'/locations/employment/coal/damaged-handcart.webp',
   'unstable-cargo':'/locations/employment/coal/unstable-cargo.webp',
   'strange-markings':'/locations/employment/coal/strange-markings.webp'
  },
  // Existing claimDepotAmbience owns playback and error handling.
  // No additional SFX playback until files are supplied and enabled.
  optionalSfx:{workLoop:null,incident:null,settlement:null}
 },
 pump:{environment:'/locations/employment/pump/steam-pump-maintenance-yard.webp',incidents:{'stubborn-valve':'/locations/employment/pump/stubborn-valve.webp','damaged-tool':'/locations/employment/pump/damaged-tool.webp','pressure-buildup':'/locations/employment/pump/pressure-buildup.webp','strange-markings':'/locations/employment/pump/strange-markings.webp'},optionalSfx:{ambience:null,startCue:null}},
 salvage:{environment:'/locations/origins/scrapper-yard.webp'},
 medical:{
  environment:'/locations/clinic/clinic-workshop-cold.webp',
  items:{register:'/locations/stitcher/ward-register.webp',basin:'/locations/stitcher/wash-basin.webp'},
  optionalSfx:{ambience:'/audio/the-pall/medical-clinic-ambience.mp3',startCue:null}
 }
} as const;

/** One physical scene per site. Employer NPCs are separate selectable layers,
 * with authority defined by the authored employer registry, not by a page.
 * All employers at a site share its one approved environment and audio owner. */
export const employmentLocations={
 depot:{name:'Depot',environment:employmentAssets.coal.environment,
  fallbackEnvironment:employmentAssets.coal.fallbackEnvironment,stageAspect:2,ambience:'depot',
  npcs:[
   {employerId:'depot-foreman',name:'Hector D. Smoke',portrait:'/characters/hector/hector-d-smoke.webp'},
   {employerId:'delivery-clerk',name:'Ruth Porter',portrait:'/characters/ruth-porter/ruth-porter.webp'},
  ]},
 'mechanical-yard':{name:'Mechanical Yard',environment:employmentAssets.pump.environment,fallbackEnvironment:null,stageAspect:1671/941,ambience:'depot',
  npcs:[{employerId:'maintenance-foreman',name:'Ignatius Smog',portrait:'/characters/maintenance-foreman/maintenance-foreman.webp'}]},
 clinic:{name:'Cinder Row Infirmary',environment:employmentAssets.medical.environment,fallbackEnvironment:null,stageAspect:1671/941,ambience:'clinic',
  npcs:[{employerId:'claudia-cyka',name:'Claudia Cyka',portrait:'/characters/claudia/claudia-front.webp'}]}
} as const;
export type EmploymentLocationId=keyof typeof employmentLocations;
export type EmploymentView='board'|'map'|EmploymentLocationId;
export function isEmploymentLocation(value:unknown):value is EmploymentLocationId{return typeof value==='string'&&Object.hasOwn(employmentLocations,value)&&EMPLOYMENT_SITES.some(s=>s.workplace===value);}
