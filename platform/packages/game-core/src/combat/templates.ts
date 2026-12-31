/**
 * Foundation fixtures: item definitions and opponent templates used by the
 * development harness and the tests. Every number is a PROVISIONAL balancing
 * candidate taken from the approved examples; none is catalogue data and none
 * represents Warehouse Watch (which is not implemented).
 */
import {HUMAN_ANATOMY_FOUNDATION,QUADRUPED_ANATOMY,reachRow} from './definitions.js';
import type {ItemCombatProfile,WeaponProfile} from './definitions.js';
import type {NpcBehaviour} from './types.js';
import type {ActorSetup} from './engine.js';

export type FixtureItem={
  code:string;name:string;category:string;description:string;equipSlot:string|null;
  stackable:boolean;maxStack:number;weightKg:number;volumeL:number;durability:number|null;
  combatProfile:ItemCombatProfile|null;damageRating?:number;armourRating?:number;
};
const DESIGN_NOTE='Foundation development fixture. Development fixture, not catalogue data.';

export const FIXTURE_WEAPONS:Readonly<Record<string,WeaponProfile>>=Object.freeze({
  fixture_dagger:{kind:'weapon',family:'dagger',label:'Fixture Dagger',specialization:'Melee',
    damageType:'sharp',attackProfile:'melee',damageMin:8,damageMax:12,accuracyPp:70,baseStamina:10,
    baseSpeed:8,handling:'DEX',strengthDamage:false,wear:'melee'},
  // No baton reach row is approved; this fixture row is a labelled candidate.
  fixture_baton:{kind:'weapon',family:'baton',label:'Fixture Baton',specialization:'Melee',
    damageType:'blunt',attackProfile:'melee',damageMin:10,damageMax:14,accuracyPp:70,baseStamina:10,
    baseSpeed:5,handling:'STR',strengthDamage:true,wear:'melee',
    reach:reachRow('best','optimal','none','none')},
  fixture_hammer:{kind:'weapon',family:'axe_hammer',label:'Fixture Hammer',specialization:'Melee',
    damageType:'blunt',attackProfile:'melee',damageMin:14,damageMax:18,accuracyPp:60,baseStamina:12,
    baseSpeed:2,handling:'STR',strengthDamage:true,heavy:true,wear:'melee'},
  fixture_revolver:{kind:'weapon',family:'revolver',label:'Fixture Revolver',specialization:'Pistols',
    damageType:'ballistic',attackProfile:'ballistic',damageMin:12,damageMax:16,accuracyPp:60,baseStamina:5,
    baseSpeed:9,handling:'DEX',strengthDamage:false,wear:'firearm',
    ranged:{ammoType:'fixture_cartridge',capacity:6,baseMalfunctionPp:0}},
});

export const FIXTURE_ITEMS:readonly FixtureItem[]=Object.freeze([
  {code:'fixture_dagger',name:'Fixture Dagger',category:'weapon',equipSlot:'primary_weapon',stackable:false,maxStack:1,
    weightKg:.4,volumeL:.6,durability:100,combatProfile:FIXTURE_WEAPONS.fixture_dagger,damageRating:(FIXTURE_WEAPONS.fixture_dagger.damageMin+FIXTURE_WEAPONS.fixture_dagger.damageMax)/2,
    description:`A plain steel dagger. ${DESIGN_NOTE}`},
  {code:'fixture_baton',name:'Fixture Baton',category:'weapon',equipSlot:'primary_weapon',stackable:false,maxStack:1,
    weightKg:.9,volumeL:1.2,durability:100,combatProfile:FIXTURE_WEAPONS.fixture_baton,damageRating:(FIXTURE_WEAPONS.fixture_baton.damageMin+FIXTURE_WEAPONS.fixture_baton.damageMax)/2,
    description:`A weighted wooden baton. ${DESIGN_NOTE}`},
  {code:'fixture_revolver',name:'Fixture Revolver',category:'weapon',equipSlot:'primary_weapon',stackable:false,maxStack:1,
    weightKg:1.1,volumeL:1,durability:100,combatProfile:FIXTURE_WEAPONS.fixture_revolver,damageRating:(FIXTURE_WEAPONS.fixture_revolver.damageMin+FIXTURE_WEAPONS.fixture_revolver.damageMax)/2,
    description:`A six-chamber revolver. ${DESIGN_NOTE}`},
  {code:'fixture_cartridge',name:'Fixture Cartridge',category:'ammunition',equipSlot:null,stackable:true,maxStack:100,
    weightKg:.03,volumeL:.02,durability:null,combatProfile:{kind:'ammunition',ammoType:'fixture_cartridge'},
    description:`A revolver cartridge. ${DESIGN_NOTE}`},
  {code:'fixture_cap',name:'Fixture Reinforced Cap',category:'armour',equipSlot:'head',stackable:false,maxStack:1,
    weightKg:.6,volumeL:.8,durability:100,armourRating:4,
    combatProfile:{kind:'armour',slot:'head',protection:{blunt:4,sharp:3,ballistic:0}},
    description:`A stiffened cap. ${DESIGN_NOTE}`},
  {code:'fixture_coat',name:'Fixture Reinforced Coat',category:'armour',equipSlot:'torso',stackable:false,maxStack:1,
    weightKg:2.8,volumeL:4,durability:100,armourRating:5,
    combatProfile:{kind:'armour',slot:'torso',protection:{blunt:3,sharp:5,ballistic:2},movementMultiplier:1.2},
    description:`A coat with sewn-in plates. ${DESIGN_NOTE}`},
  {code:'fixture_gloves',name:'Fixture Work Gloves',category:'armour',equipSlot:'hands',stackable:false,maxStack:1,
    weightKg:.3,volumeL:.5,durability:100,armourRating:2,
    combatProfile:{kind:'armour',slot:'hands',protection:{blunt:2,sharp:3,ballistic:0}},
    description:`Thick leather gloves. ${DESIGN_NOTE}`},
  {code:'fixture_boots',name:'Fixture Heavy Boots',category:'armour',equipSlot:'feet',stackable:false,maxStack:1,
    weightKg:1.4,volumeL:2,durability:100,
    // Boots give no direct protection; the 15 % movement discount is illustrative.
    combatProfile:{kind:'armour',slot:'feet',protection:{blunt:0,sharp:0,ballistic:0},movementDiscount:.15},
    description:`Heavy boots. ${DESIGN_NOTE}`},
  {code:'fixture_bandage',name:'Fixture Bandage',category:'medical',equipSlot:null,stackable:true,maxStack:20,
    weightKg:.05,volumeL:.1,durability:null,combatProfile:null,
    description:`A clean linen bandage. ${DESIGN_NOTE}`},
]);

export type NpcTemplate=Readonly<{
  id:string;name:string;behaviour:NpcBehaviour;
  portrait:Readonly<{up:string;down:string}>;
  attributes:{STR:number;DEX:number;INT:number;RES:number};
  skills:{Melee:number;Pistols:number;Rifles:number;Defense:number};
  maxHealth:number;maxStamina:number;maxComposure:number;
  /** Controlled variation: inclusive integer ranges chosen once per encounter and then stored. */
  variation?:Readonly<{maxHealth?:readonly [number,number];maxStamina?:readonly [number,number]}>;
  anatomy:'human'|'quadruped';
  /** Recommended Arms level for the learning-difficulty curve (provisional). */
  recommendedArms?:number;
  weapons:readonly {code:string;loaded?:number}[];active:string;
  armour:readonly {code:string}[];cartridges?:number;
  distance:'contact'|'close'|'near'|'far';
}>;

const flintPortrait={up:'/characters/flint/flint-standing.webp',down:'/characters/flint/flint-defeated.webp'} as const;
const owlerPortrait={up:'/locations/stitcher/owler.webp',down:'/locations/stitcher/owler-defeated.webp'} as const;
const behaviour=(b:Partial<NpcBehaviour>):NpcBehaviour=>({experience:'trained',riskTolerance:.5,
  surrenderTendency:.3,guardPreference:.3,objective:'duty',...b});
export const NPC_TEMPLATES:Readonly<Record<string,NpcTemplate>>=Object.freeze({
  'practice-dagger':{id:'practice-dagger',name:'Practice Opponent (dagger)',portrait:owlerPortrait,
    behaviour:behaviour({experience:'novice',riskTolerance:.35,surrenderTendency:.8,guardPreference:.2}),
    attributes:{STR:5,DEX:5,INT:5,RES:5},skills:{Melee:0,Pistols:0,Rifles:0,Defense:0},
    maxHealth:50,maxStamina:80,maxComposure:65,variation:{maxHealth:[46,54]},anatomy:'human',
    weapons:[{code:'fixture_dagger'}],active:'fixture_dagger',armour:[],distance:'near'},
  'practice-club':{id:'practice-club',name:'Practice Opponent (baton)',portrait:flintPortrait,
    behaviour:behaviour({experience:'trained',riskTolerance:.6,surrenderTendency:.4,guardPreference:.45}),
    attributes:{STR:5,DEX:5,INT:5,RES:5},skills:{Melee:1,Pistols:0,Rifles:0,Defense:1},
    maxHealth:50,maxStamina:90,maxComposure:75,variation:{maxHealth:[46,54]},anatomy:'human',
    weapons:[{code:'fixture_baton'}],active:'fixture_baton',armour:[{code:'fixture_cap'}],distance:'close'},
  'practice-revolver':{id:'practice-revolver',name:'Practice Opponent (revolver)',portrait:flintPortrait,
    behaviour:behaviour({experience:'trained',riskTolerance:.7,surrenderTendency:.1,guardPreference:.3}),
    attributes:{STR:5,DEX:5,INT:5,RES:5},skills:{Melee:1,Pistols:1,Rifles:0,Defense:0},
    maxHealth:50,maxStamina:90,maxComposure:90,anatomy:'human',
    weapons:[{code:'fixture_revolver',loaded:6},{code:'fixture_baton'}],active:'fixture_revolver',
    armour:[],cartridges:6,distance:'near'},
  'practice-hammer':{id:'practice-hammer',name:'Practice Opponent (hammer)',portrait:flintPortrait,
    behaviour:behaviour({experience:'veteran',riskTolerance:.8,surrenderTendency:.1,guardPreference:.25,objective:'aggression'}),
    attributes:{STR:5,DEX:5,INT:5,RES:5},skills:{Melee:1,Pistols:0,Rifles:0,Defense:2},
    maxHealth:50,maxStamina:100,maxComposure:90,anatomy:'human',recommendedArms:10,
    weapons:[{code:'fixture_hammer'}],active:'fixture_hammer',armour:[{code:'fixture_coat'}],distance:'close'},
});

const hashSeed=(seed:number,salt:string)=>{
  let h=2166136261^seed;
  for(const ch of salt)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)/2**32;
};
const pick=(range:readonly [number,number]|undefined,fallback:number,seed:number,salt:string)=>
  range?range[0]+Math.floor(hashSeed(seed,salt)*(range[1]-range[0]+1)):fallback;

/** Instantiate a template. Variation depends only on the seed, so it is stable across refresh. */
export function instantiateNpc(templateId:string,seed:number):ActorSetup{
  const t=NPC_TEMPLATES[templateId];
  if(!t)throw new Error('unknown_npc_template');
  const weapons=t.weapons.map((w,i)=>{
    const profile=FIXTURE_WEAPONS[w.code];
    return {instanceId:`npc-weapon-${i}`,itemCode:w.code,name:profile.label,profile,
      durability:{current:100,max:100},loaded:w.loaded??0,
      loadedAmmoType:profile.ranged&&(w.loaded??0)>0?profile.ranged.ammoType:null,malfunction:false};
  });
  const armourOf=(code:string)=>{
    const fixture=FIXTURE_ITEMS.find(x=>x.code===code);
    if(fixture?.combatProfile?.kind!=='armour')throw new Error('unknown_npc_armour');
    return {name:fixture.name,profile:fixture.combatProfile};
  };
  const armour=t.armour.map((a,i)=>({instanceId:`npc-armour-${i}`,itemCode:a.code,...armourOf(a.code),
    durability:{current:100,max:100}}));
  const maxHealth=pick(t.variation?.maxHealth,t.maxHealth,seed,'health');
  const maxStamina=pick(t.variation?.maxStamina,t.maxStamina,seed,'stamina');
  return {
    definition:{id:`npc:${t.id}`,name:t.name,kind:'npc',attributes:t.attributes,skills:t.skills,
      maxHealth,maxStamina,maxComposure:t.maxComposure,
      anatomy:t.anatomy==='human'?HUMAN_ANATOMY_FOUNDATION:QUADRUPED_ANATOMY,behaviour:t.behaviour},
    weapons,activeWeapon:weapons.find(w=>w.itemCode===t.active)?.instanceId??null,armour,
    ammunition:t.cartridges?{fixture_cartridge:{count:t.cartridges,penetration:0}}:{},
  };
}
