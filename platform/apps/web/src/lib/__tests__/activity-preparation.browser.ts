/** Browser-only presentation fixture. No API, gameplay, character or persistence access. */
import {mount,unmount,tick} from 'svelte';
import {CONDITION_UNITS_PER_POINT as U} from '@the-pall/game-core';
import ActivityPreparation from '../ActivityPreparation.svelte';
import {workPreview} from '../employment-presentation';
export async function verifyPreparationFixtures(){
 const host=document.createElement('div');
 host.className='activity-reading';
 host.style.cssText='position:fixed;top:0;left:0;width:min(320px,100vw);background:#eddbb8;z-index:100000;container-type:inline-size';
 document.body.append(host);
 let instance:ReturnType<typeof mount>|undefined;
 try{
  const check=(condition:unknown,message:string)=>{if(!condition)throw Error(message);};
  const fields=[{id:'method',label:'Reference material',value:'ledger',options:[{value:'ledger',label:'Complete reference ledger with a long descriptive name'}]}];
  let chosen='',reviewed=false,started=false;
  instance=mount(ActivityPreparation,{target:host,props:{fields,preview:workPreview({durationMs:132000,context:'mental',costs:{stamina:0,composure:7*U},checkpointMs:null}),onChange:(id:string,value:string)=>{chosen=id+':'+value;},onReview:()=>{reviewed=true;},onStart:()=>{started=true;},preparationHeading:'Research method',previewHeading:'Expected effort',reviewLabel:'Check references',startLabel:'Begin research'}});
  await tick();
  check(host.innerText.includes('2 min 12 sec')&&host.innerText.includes('Composure cost')&&!host.innerText.includes('Stamina'),'mental resource rendering');
  check(host.querySelector('[aria-label="Research method"] h3')?.textContent==='Research method'&&host.querySelector('[aria-label="Expected effort"] h3')?.textContent==='Expected effort','configurable headings and accessible labels');
  check(host.querySelector('.activity-review')?.textContent?.trim()==='Check references'&&host.querySelector('.activity-primary')?.textContent?.trim()==='Begin research','configurable action labels');
  check(host.querySelector('.activity-warning-copy')===null,'no assumed warnings');
  const primary=host.querySelector<HTMLButtonElement>('.activity-primary')!,secondary=host.querySelector<HTMLButtonElement>('.activity-review')!;
  check(getComputedStyle(primary,'::before').borderImageSource.includes('accept-frame-dark.webp')&&getComputedStyle(secondary,'::before').borderImageSource.includes('accept-frame-light.webp'),'original primary and secondary frames');
  check(primary.offsetHeight===secondary.offsetHeight&&primary.offsetWidth===secondary.offsetWidth,'equal action dimensions');
  check(getComputedStyle(primary).color!==getComputedStyle(secondary).color,'primary emphasis through contrast');
  for(const button of [primary,secondary]){
   const style=getComputedStyle(button);
   check(style.fontWeight==='700'&&Math.abs(parseFloat(style.webkitTextStrokeWidth)-.12)<.001&&style.fontSynthesisWeight==='none'&&style.textShadow==='none','approved bold reading emphasis without synthetic weight');
  }
  const label=host.querySelector('dt')!,value=host.querySelector('dd')!;
  check(getComputedStyle(value).fontWeight==='700'&&getComputedStyle(label).fontWeight==='700'&&getComputedStyle(value).color!==getComputedStyle(label).color&&parseFloat(getComputedStyle(value).fontSize)>parseFloat(getComputedStyle(label).fontSize),'metric values emphasized by size and ink contrast');
  check(parseFloat(getComputedStyle(label).fontSize)===14&&parseFloat(getComputedStyle(value).fontSize)>=19,'original compact metric typography');
  const select=host.querySelector('select')!;
  for(const element of [select,host.querySelector('.preparation-field>span')!]){
   const style=getComputedStyle(element);
   check(style.fontWeight==='700'&&Math.abs(parseFloat(style.webkitTextStrokeWidth)-.12)<.001&&style.fontSynthesisWeight==='none','approved bold preparation text');
  }
  check(getComputedStyle(label).webkitTextStrokeWidth==='0px'&&getComputedStyle(value).webkitTextStrokeWidth==='0px','metric typography unchanged');
  select.dispatchEvent(new Event('change',{bubbles:true}));
  host.querySelector<HTMLButtonElement>('.activity-review')!.click();
  host.querySelector<HTMLButtonElement>('.activity-primary')!.click();
  check(chosen==='method:ledger'&&reviewed&&started,'generic preparation callbacks');
  check(host.scrollWidth<=host.clientWidth+1,'long content fits narrow container');
  await unmount(instance);instance=undefined;
  instance=mount(ActivityPreparation,{target:host,props:{fields:[],preview:workPreview({durationMs:240000,context:'combined',costs:{stamina:2*U,composure:3*U},checkpointMs:null},['Check the equipment before continuing.']),onChange:()=>{},onStart:()=>{}}});
  await tick();
  check(host.querySelector('.activity-preparation')===null,'empty preparation omitted');
  check(host.querySelector('[aria-label="Work preview"] h3')?.textContent==='Work preview','default preview heading');
  check(host.querySelector('.activity-warning-copy')?.textContent==='Check the equipment before continuing.','caller-supplied warnings only');
  const warning=getComputedStyle(host.querySelector('.activity-warning-copy')!);
  check(warning.fontWeight==='700'&&Math.abs(parseFloat(warning.webkitTextStrokeWidth)-.12)<.001&&warning.fontStyle==='italic','approved bold warning text preserves italic');
  check(host.innerText.includes('Stamina cost')&&host.innerText.includes('Composure cost'),'combined resource rendering');
  check(host.scrollWidth<=host.clientWidth+1,'combined metrics fit narrow container');
  await unmount(instance);instance=undefined;
  instance=mount(ActivityPreparation,{target:host,props:{fields:[],preview:null,onChange:()=>{},onStart:()=>{}}});
  await tick();
  check(host.querySelector('.activity-preparation')===null&&host.querySelector('.activity-preview')===null&&host.innerText.trim()==='Start Work','irrelevant sections omitted');
  return true;
 }finally{if(instance)await unmount(instance);host.remove();}
}
