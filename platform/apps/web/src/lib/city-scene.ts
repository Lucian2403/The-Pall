import type {CityOverviewSnapshot,CityPointOfInterest} from '@the-pall/game-core';
import {isEmploymentLocation} from './city-map-assets';
import {jobBoardHref} from './job-board-preview';

/** Destination tokens are catalogue data, not route paths. Only implemented
 * physical interfaces are eligible; the server still owns access and travel. */
export function cityLocationHref(characterId:string,p:CityPointOfInterest|undefined):string|null{
 if(p?.availability!=='available')return null;
 const root='/characters/'+encodeURIComponent(characterId);
 switch(p.destination){
  case 'home':return root+'/home';
  case 'jobs':return jobBoardHref(characterId);
  default:return isEmploymentLocation(p.id)&&p.destination==='employment-'+p.id?root+'/overview?view='+encodeURIComponent(p.id):null;
 }
}
export function currentSceneHref(characterId:string,city:CityOverviewSnapshot):string{
 const overview='/characters/'+encodeURIComponent(characterId)+'/overview';
 if(city.journey)return overview;
 return cityLocationHref(characterId,city.pointsOfInterest.find(p=>p.id===city.currentLocationId))??overview;
}
export function cityLocationLabel(city:CityOverviewSnapshot):string{
 const name=city.pointsOfInterest.find(p=>p.id===(city.journey?.destinationId??city.currentLocationId))?.name;
 return name?(city.journey?'Travelling to '+name:name):'Location unavailable';
}
