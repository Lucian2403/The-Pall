/** Read-only server projection. Game windows do not calculate item stats. */
export type EquipSlot='head'|'face'|'torso'|'hands'|'feet'|'back'
 |'primary_weapon'|'secondary_weapon'|'respiratory_filter'|'accessory_1'|'accessory_2';
export type Item={
 id:string;code:string;name:string;category:string;description:string;
 rarity:string;armour:number;carrySlotsBonus:number;
 equipSlot:EquipSlot|null;equipmentSlot:EquipSlot|null;
 quantity:number;stackable:boolean;maxStack:number;qualityTier:number;
 weightKg:number;volumeL:number;carryVolumeBonusL:number;
 currentDurability:number|null;maxDurability:number|null;designStatus:string;
 combatProfile?:CombatProfile|null;loadedAmmo?:number|null;loadedAmmoType?:string|null;malfunction?:boolean;
};
/** Read-only copy of the item's combat definition, shown in inspection. */
export type CombatProfile=
 |{kind:'weapon';family:string;label:string;damageType:string;attackProfile:string;
   damageMin:number;damageMax:number;accuracyPp:number;baseStamina:number;baseSpeed:number;
   ranged?:{ammoType:string;capacity:number;baseMalfunctionPp:number}}
 |{kind:'armour';slot:string;protection:{blunt:number;sharp:number;ballistic:number};
   movementMultiplier?:number;movementDiscount?:number}
 |{kind:'ammunition';ammoType:string;penetration?:number};
export type Container={
 slotsUsed:number;maxSlots:number;weightKg:number;volumeL:number;
 maxWeightKg:number;maxVolumeL:number;overCapacity:boolean;items:Item[]
};
export type EquipmentBonuses={
 armour:number;weaponDamage:number|null;pallProtection:number;ashProtection:number;
 maxWeightKg:number;inventorySlots:number;maxVolumeL:number
};
export type InventorySnapshot={revision:number;storageEnabled:boolean;combatActive?:boolean;
 pack:Container;chest:Container;equipment:{items:Item[]};bonuses:EquipmentBonuses};
export type Place='pack'|'home_chest'|'equipped';
export const equipmentSlots:{id:EquipSlot;label:string;x:number;y:number}[]=[
 {id:'head',label:'Head',x:35,y:0},
 {id:'face',label:'Face',x:68,y:0},
 {id:'respiratory_filter',label:'Filter',x:2,y:0},
 {id:'hands',label:'Hands',x:2,y:24},
 {id:'torso',label:'Body',x:35,y:24},
 {id:'back',label:'Back / Bag',x:68,y:24},
 {id:'primary_weapon',label:'Primary',x:2,y:48},
 {id:'secondary_weapon',label:'Secondary',x:68,y:48},
 {id:'accessory_1',label:'Accessory I',x:2,y:72},
 {id:'feet',label:'Feet',x:35,y:72},
 {id:'accessory_2',label:'Accessory II',x:68,y:72}
];
export const measure=(value:number)=>value.toFixed(1);
export const titleCase=(value:string)=>value.replace(/_/g,' ')
 .replace(/\b\w/g,letter=>letter.toUpperCase());
// Supplied equipment artwork, registered once for the inventory windows and the combat scene.
export const ITEM_ART:Readonly<Record<string,string>>=Object.freeze({
 basic_clothes:'/items/daily-worker-clothes.webp',
 crude_small_bag:'/items/simple-bag.webp',
 fixture_revolver:'/items/ItemEq_Revolver.webp',
 fixture_cartridge:'/items/ItemEq_RevolverAmmo.webp',
 fixture_coat:'/items/ItemEq_BasicCoat.webp',
 fixture_boots:'/items/ItemEq_Boots.webp',
 fixture_dagger:'/items/ItemEq_Dagger.webp',
 fixture_baton:'/items/ItemEq_GuardBaton.webp',
 fixture_bandage:'/items/ItemCons_Bandage.webp'
});
export const itemImage=(item:Item)=>Object.hasOwn(ITEM_ART,item.code)?ITEM_ART[item.code]:null;
export const itemMark=(item:Item)=>item.code==='basic_clothes'?'WC'
 :item.code==='crude_small_bag'?'SB'
 :item.name.split(/\s+/).map(word=>word[0]).join('').slice(0,3).toUpperCase();
export const itemType=(item:Item)=>item.rarity+' '+titleCase(item.category);
export const itemBenefit=(item:Item)=>item.category==='clothing'
 ?item.armour+' Armour'
 :item.carrySlotsBonus>0?item.carrySlotsBonus+' Slots':null;
