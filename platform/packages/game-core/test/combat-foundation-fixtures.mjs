import * as C from '../dist/combat/index.js';

/** Test fixtures only. Numbers mirror the spec's illustrative examples and are NOT catalogue data. */
export const attrs=(o={})=>({STR:5,DEX:5,INT:5,RES:5,...o});
export const skills=(o={})=>({Melee:0,Pistols:0,Rifles:0,Defense:0,...o});
export const reach=(contact,close,near,far)=>({contact,close,near,far});

export const dagger={...C.FIXTURE_WEAPONS.fixture_dagger,label:'Dagger'};
export const sword={kind:'weapon',family:'sword',label:'Sword',specialization:'Melee',damageType:'sharp',attackProfile:'melee',
  damageMin:12,damageMax:16,accuracyPp:62,baseStamina:10,baseSpeed:6,handling:'DEX',strengthDamage:true,wear:'melee'};
export const baton={...C.FIXTURE_WEAPONS.fixture_baton,label:'Baton'};
export const hammer={...C.FIXTURE_WEAPONS.fixture_hammer,label:'Hammer'};
export const revolver={...C.FIXTURE_WEAPONS.fixture_revolver,label:'Revolver',
  ranged:{...C.FIXTURE_WEAPONS.fixture_revolver.ranged,ammoType:'revolver_cartridge'}};
export const club={...baton,family:'club',label:'Club'};

export const weapon=(id,profile,extra={})=>({instanceId:id,itemCode:id,name:profile.label,profile,
  durability:{current:100,max:100},loaded:0,loadedAmmoType:null,malfunction:false,...extra});
export const armour=(id,slot,protection,extra={})=>({instanceId:id,itemCode:id,name:id,
  profile:{kind:'armour',slot,protection:{blunt:0,sharp:0,ballistic:0,...protection},...extra.profile},
  durability:{current:100,max:100},...extra.state});

export const definition=(id,o={})=>({id,name:o.name??id,kind:o.kind??'npc',attributes:attrs(o.attributes),
  skills:skills(o.skills),maxHealth:o.maxHealth??50,maxStamina:o.maxStamina??100,maxComposure:o.maxComposure??100,
  anatomy:o.anatomy??C.HUMAN_ANATOMY_FOUNDATION,behaviour:o.behaviour});

export const setup=(o={})=>({practice:o.practice,recovery:o.recovery,id:o.id??'t1',seed:Math.imul(o.seed??7,2654435761)>>>0,distance:o.distance??'contact',terrain:o.terrain,
  player:{definition:definition('p',{name:'Player',kind:'player',...o.playerDef}),
    weapons:o.playerWeapons??[],activeWeapon:o.playerActive,armour:o.playerArmour??[],
    ammunition:o.playerAmmo??{},current:o.playerCurrent},
  enemy:{definition:definition('e',{name:'Opponent',...o.enemyDef}),
    weapons:o.enemyWeapons??[],activeWeapon:o.enemyActive,armour:o.enemyArmour??[],
    ammunition:o.enemyAmmo??{},current:o.enemyCurrent}});
export const make=(o)=>C.newEncounter(setup(o));
let counter=0;
export const turn=(s,action)=>C.step(s,action,{requestId:'r'+(++counter),expectedRevision:s.revision});
export {C};
