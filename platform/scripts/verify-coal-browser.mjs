/** Real browser against the isolated Fastify/PostgreSQL integration server.
 * No fetch mock or client-generated reward. Test clock moves only in Node. */
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {resolve,join} from 'node:path';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
export async function runCoalBrowser(characterId,advance,audit){
 const root=resolve(import.meta.dirname,'..');
 const chrome=[process.env.CHROME_PATH,'google-chrome','chromium','chromium-browser'].filter(Boolean).find(x=>/[\\/]/.test(x)?existsSync(x):spawnSync('which',[x],{stdio:'ignore'}).status===0);
 if(!chrome)throw Error('Chromium required for Coal browser integration');
 const profile=mkdtempSync(join(tmpdir(),'pall-coal-browser-'));
 const server=spawn(process.platform==='win32'?'npm.cmd':'npm',['run','dev','-w','@the-pall/web','--','--host','127.0.0.1','--port','5173','--strictPort'],{cwd:root,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',shell:process.platform==='win32'});
 let output='',browser,ws,diagnostic=async()=>'';
 for(const stream of [server.stdout,server.stderr])stream.on('data',b=>{output=(output+String(b)).slice(-6000);});
 async function until(fn,label,ms=25000){
  const deadline=Date.now()+ms;let last;
  while(Date.now()<deadline){try{const result=await fn();if(result)return result;}catch(e){last=e;}await delay(150);}
  throw Error('Coal browser timeout: '+label+' '+(last?.message??'')+' '+await diagnostic()+' '+output);
 }
 try{
  const origin='http://127.0.0.1:5173',rootHref=origin+'/characters/'+characterId+'/overview';
  await until(async()=>(await fetch(origin)).ok,'Vite',60000);
  browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-allow-origins=*','--remote-debugging-port=9253','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  const tab=await until(async()=>{const tabs=await (await fetch('http://127.0.0.1:9253/json')).json();return tabs.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);},'Chromium tab');
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok,bad)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',bad,{once:true});});
  let serial=0;const pending=new Map();
  ws.addEventListener('message',event=>{
   const msg=JSON.parse(event.data),call=pending.get(msg.id);
   if(!call)return;pending.delete(msg.id);clearTimeout(call.timer);
   if(msg.error)call.reject(Error(JSON.stringify(msg.error)));else call.resolve(msg.result??{});
  });
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);
   pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
  const evalJS=async expression=>{
   const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result?.value;
  };
  diagnostic=async()=>{try{return JSON.stringify(await evalJS('({url:location.href,body:document.body?.innerText.slice(0,2500),buttons:[...document.querySelectorAll("button")].map(b=>[b.textContent.trim().slice(0,100),b.disabled])})'));}catch{return '';}};
  const selectLocation=(name)=>until(()=>evalJS(`(()=>{const b=[...document.querySelectorAll('.directory-item')].find(b=>b.querySelector('.location-name')?.textContent.trim()===${JSON.stringify(name)});if(!b)return false;b.click();return true;})()`),'select '+name);
  const button=(label)=>until(()=>evalJS(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()===${JSON.stringify(label)});if(!b)return false;b.click();return true;})()`),'button '+label);
  const text=(phrase)=>until(()=>evalJS(`document.body.innerText.includes(${JSON.stringify(phrase)})`),'text '+phrase);
  // Capture the real seeded browser's panel, not a mockup. CI-only evidence
  // is emitted in bounded chunks so it can be visually reviewed from job logs.
  const captureTypography=async(label,selector)=>{
   if(!process.env.CI)return;
   await evalJS("document.fonts.ready.then(()=>true)");
   const result=await evalJS(`(()=>{const panel=document.querySelector(${JSON.stringify(selector)});if(!panel)throw Error('Missing review panel');const r=panel.getBoundingClientRect();const styles=[...panel.querySelectorAll('.player-speech,.player-speech span,.npc-speech,.activity-action,.activity-choice span,.activity-choice small,.activity-decision>p,.activity-explanation,.preparation-field>span,.preparation-field select,.activity-warning-copy,.activity-fact dt,.activity-fact dd,.activity-title,.ui-framed-action')].map(e=>{const s=getComputedStyle(e);return {text:e.textContent.trim().slice(0,100),family:s.fontFamily,weight:s.fontWeight,size:s.fontSize,synthesisWeight:s.fontSynthesisWeight,stroke:s.webkitTextStrokeWidth,shadow:s.textShadow,color:s.color}});return {clip:{x:Math.max(0,r.x+scrollX),y:Math.max(0,r.y+scrollY),width:r.width,height:r.height,scale:1},styles,fonts:[...document.fonts].filter(f=>f.family.includes('Pall New Standard')).map(f=>({family:f.family,weight:f.weight,status:f.status}))}})()`);
   console.log('TYPOGRAPHY_STYLES '+label+' '+JSON.stringify({styles:result.styles,fonts:result.fonts}));
   const {data}=await cmd('Page.captureScreenshot',{format:'jpeg',quality:85,clip:result.clip,captureBeyondViewport:true,fromSurface:true});
   for(let offset=0;offset<data.length;offset+=2000)console.log('TYPOGRAPHY_IMAGE '+label+' '+offset+' '+data.slice(offset,offset+2000));
  };
  const workplace=audit?.workplace??'depot',workplaceName=audit?.workplaceName??'Depot',expectedConfigurations=audit?.configurations??3;
  const records=audit?.family==='checking-delivery-records',salvage=audit?.family==='strip-condemned-pump',dressings=audit?.family==='morning-dressings';
 // Claudia's conversation buttons are "Ask for work" and "Inspect assigned beds"; every depot and yard employer uses "Request Work" and "Inspect".
 const requestWork=dressings?'Ask for work':'Request Work',inspectWork=dressings?'Inspect assigned beds':'Inspect';
   // Character-sheet physical ID differs from the employer-facing Clinic label.
   const physicalLocation=workplace==='clinic'?'Clinic':workplaceName;
  const depotReady=async()=>{await until(()=>evalJS(`!!document.querySelector('.employment-location')&&document.querySelector('.chapter-location')?.textContent.trim()===${JSON.stringify(workplaceName)}`),workplaceName+' scene');if(workplace==='mechanical-yard'&&!salvage)await until(()=>evalJS("(()=>{const s=document.querySelector('.employment-location'),e=s?.querySelector('img.environment'),p=s?.querySelector('img.portrait');return e?.complete&&e.naturalWidth===1671&&e.naturalHeight===941&&p?.complete&&p.naturalWidth===1024&&p.naturalHeight===1536&&e.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>0&&new URL(e.src).pathname==='/locations/employment/pump/steam-pump-maintenance-yard.webp'&&new URL(p.src).pathname==='/characters/maintenance-foreman/maintenance-foreman.webp'})()"),workplaceName+' owner images loaded');
   if(salvage)await until(()=>evalJS("(()=>{const s=document.querySelector('.employment-location');const e=s?.querySelector('img.environment'),p=s?.querySelector('img.portrait');return e?.complete&&e.naturalWidth>0&&p?.complete&&p.naturalWidth===1024&&p.naturalHeight===1536&&e.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>0&&new URL(p.src).pathname==='/characters/maintenance-foreman/maintenance-foreman.webp'&&(['/locations/employment/pump/steam-pump-maintenance-yard.webp','/locations/origins/scrapper-yard.webp'].includes(new URL(e.src).pathname))})()"),'Rust Yard existing art and Ignatius portrait loaded');
   if(dressings)await until(()=>evalJS("(()=>{const s=document.querySelector('.employment-location'),e=s?.querySelector('img.environment'),p=s?.querySelector('img.portrait');return e?.complete&&e.naturalWidth>0&&p?.complete&&p.naturalWidth>0&&e.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>0&&new URL(e.src).pathname==='/locations/clinic/clinic-workshop-cold.webp'&&new URL(p.src).pathname==='/characters/claudia/claudia-front.webp'})()"),'Cinder Row infirmary ward and Claudia portrait loaded');};
  // One Depot contains independent character layers. Their hit areas,
  // portraits and work contexts must remain separate at desktop and phone sizes.
  const salvageReady=()=>until(()=>evalJS("(()=>{const s=document.querySelector('.employment-location'),e=s?.querySelector('img.environment'),p=s?.querySelector('img.portrait');return s?.querySelectorAll('figure.npc').length===1&&e?.complete&&e.naturalWidth>0&&new URL(e.src).pathname==='/locations/origins/scrapper-yard.webp'&&p?.complete&&p.naturalWidth===1024&&p.naturalHeight===1536&&new URL(p.src).pathname==='/characters/maintenance-foreman/maintenance-foreman.webp'&&document.documentElement.scrollWidth<=innerWidth+1})()"),'approved Rust Yard art, sole Ignatius portrait and responsive scene');
  const clerkReady=()=>until(()=>evalJS("(()=>{const root=document.querySelector('.employment-location');if(!root)return false;const h=root.querySelector('[aria-label=\\\"Hector D. Smoke\\\"] img.portrait'),r=root.querySelector('[aria-label=\\\"Ruth Porter\\\"] img.portrait');if(!h?.complete||!h.naturalWidth||!r?.complete||r.naturalWidth!==1024||r.naturalHeight!==1536)return false;const a=root.querySelectorAll('figure.npc');if(a.length!==2)return false;const x=a[0].getBoundingClientRect(),y=a[1].getBoundingClientRect();return x.width>0&&y.width>0&&x.right<=y.left+1&&r.src.endsWith('/characters/ruth-porter/ruth-porter.webp')})()"),'two independent Depot NPCs decoded and nonoverlapping');
  const chooseEmployer=async(name)=>{
   const selector='button.npc-select[aria-label='+JSON.stringify(name)+']';
   await until(()=>evalJS(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;b.click();return true})()`),'select '+name);
   await until(()=>evalJS(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-pressed')==='true'`),'selected '+name);
  };
  const reload=async()=>{await cmd('Page.reload');await depotReady();};
  const navigateLink=(label)=>until(()=>evalJS(`(()=>{const a=[...document.querySelectorAll('a.nav-entry')].find(a=>a.querySelector('.nav-text')?.textContent.trim()===${JSON.stringify(label)});if(!a)return false;a.click();return true})()`),'navigate '+label);
  const currentScene=async()=>{
   const previous=await evalJS('window.sceneTransitions');
   await until(()=>evalJS("(()=>{const a=document.querySelector('a[title=\"Current scene\"]');if(!a)return false;a.click();return true})()"),'current scene');
   await until(()=>evalJS(`window.sceneTransitions>${previous}&&!location.pathname.endsWith('/scene')`),'resolved current scene');
  };
  const characterReady=async(location)=>{
   await until(()=>evalJS("document.querySelector('.character-arrival.management h1')?.textContent==='Character Sheet'"),'Free Play Character Sheet');
   await until(()=>evalJS(`document.querySelector('.chapter-location')?.textContent.trim()===${JSON.stringify(location)}`),'physical location '+location);
   assert.equal(await evalJS("document.querySelector('.personal-notices,.work-notice,.stat.stage')===null"),true);
   assert.equal(await evalJS("getComputedStyle(document.querySelector('.character-arrival')).backgroundImage==='none'"),true);
   assert.equal(await evalJS("!!document.querySelector('.hero-portrait')&&!!document.querySelector('.attribute-panel')&&!!document.querySelector('.skill-category')"),true);
  };
  await cmd('Page.enable');await cmd('Runtime.enable');
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:"window.sceneTransitions=0;const nativePush=history.pushState.bind(history);history.pushState=function(...args){if(String(args[2]).split('?')[0].endsWith('/scene'))window.sceneTransitions++;return nativePush(...args)};window.confirmCalls=[];window.confirm=(message)=>{window.confirmCalls.push(message);return true};document.cookie='pall_timed_actions=off; path=/';const NativeAudio=window.Audio;window.workTracks=[];window.depotTracks=[];window.Audio=function(...args){const audio=new NativeAudio(...args);if(String(args[0]).endsWith('/work/coal-unloading.mp3'))window.workTracks.push(audio);if(String(args[0]).endsWith('/depot-ambience.mp3'))window.depotTracks.push(audio);if(String(args[0]).endsWith('/medical-clinic-ambience.mp3'))window.clinicTracks=(window.clinicTracks??[]).concat(audio);return audio};window.Audio.prototype=NativeAudio.prototype;"});
  await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await cmd('Page.navigate',{url:rootHref+'?view='+workplace});
  await selectLocation(workplace==='clinic'?'Clinic':workplaceName);await button('Walk there');await depotReady();
  // Both employment destinations own the same one-loop Depot recording, never
  // a second Pump-only soundscape. The real browser builds the audio element.
  await until(()=>evalJS(dressings?"(window.clinicTracks??[]).length===1&&window.clinicTracks[0].loop===true":"window.depotTracks.length===1&&window.depotTracks[0].loop===true"),workplaceName+' approved ambience owner');
  await text(requestWork);
  if(workplace==='depot')await clerkReady();
  if(audit){
   let checked=0,networkGap=null,ordinaryChecked=0;const configurations=new Set();
   const endpoint='/api/characters/'+characterId+'/free-play/employment';
   if(records){
    // Exercise both real employer conversations on a phone before the board
    // lifecycle. Switching and reloading must retain each original offer.
    await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await clerkReady();
    const directOffer=async(name,employerId)=>{
     await chooseEmployer(name);await button('Request Work');
     const offer=await until(async()=>{
      const state=await evalJS(`fetch(${JSON.stringify(endpoint)},{cache:'no-store'}).then(r=>r.json())`);
      return state.directRequested&&state.directEmployerId===employerId&&state.direct?.employer===employerId&&state.direct;
     },'direct offer from '+name);
     await text(offer.name);return offer;
    };
    const hector=await directOffer('Hector D. Smoke','depot-foreman');
    const ruth=await directOffer('Ruth Porter','delivery-clerk');
    assert.equal(hector.family,'coal-unloading');assert.equal(ruth.family,'checking-delivery-records');
    assert.notEqual(hector.identity.contractId,ruth.identity.contractId);
    await reload();await clerkReady();
    await until(()=>evalJS("document.querySelector('button.npc-select[aria-label=\\\"Ruth Porter\\\"]')?.getAttribute('aria-pressed')==='true'"),'Ruth conversation restored');
    await text(ruth.name);
    assert.deepEqual(await directOffer('Hector D. Smoke','depot-foreman'),hector,'Hector retained independent immutable offer');
    assert.deepEqual(await directOffer('Ruth Porter','delivery-clerk'),ruth,'Ruth retained independent immutable offer');
    await button('Decline');await text('Request Work');
    assert.equal((await evalJS(`fetch(${JSON.stringify(endpoint)},{cache:'no-store'}).then(r=>r.json())`)).directRequested,false);
    await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await clerkReady();
    console.log('PASS mobile Chromium independent Depot employment offers, immutable terms, employer selection and refresh recovery');
   }
   const decision=()=>evalJS("document.querySelector('.activity-decision')?.innerText??null");
   const setSelect=(value)=>until(()=>evalJS(`(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===${JSON.stringify(value)}));if(!s)return false;s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`),'select '+value);
   for(let job=0;job<40&&(checked<2||configurations.size<expectedConfigurations||ordinaryChecked===0);job++){
    let offered;
    const fromBoard=job===0&&(workplace==='mechanical-yard'||records||dressings);
    if(fromBoard){
     await cmd('Page.navigate',{url:rootHref+'?view=jobs'});
     await selectLocation('Job Board');await button('Walk there');
     const board=await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`);
     assert.equal(board.board[0].offer.family,'coal-unloading');assert.equal(board.board[1].offer.family,'steam-pump-maintenance');assert.equal(board.board[2].offer.family,'checking-delivery-records');
     assert.equal(board.board[3].offer.family,'strip-condemned-pump');assert.equal(board.board[4].offer.family,'morning-dressings');offered=board.board[salvage?3:records?2:dressings?4:1].offer;
     await text(offered.name); // Match the immutable server-issued title, including Dressings variants.
    }else{
     if(records)await chooseEmployer('Ruth Porter');
     if(salvage){await button('Strip a Condemned Pump');await salvageReady();}
     await button(requestWork);await text('Accept Job');
     offered=(await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`)).direct;
     if(records)assert.equal(offered.employer,'delivery-clerk');if(salvage)assert.equal(offered.employer,'salvage-foreman');if(dressings)assert.equal(offered.employer,'claudia-cyka');
    }
    const options=offered.equipmentOptions,selected=options.at(-1).id;
    configurations.add(options.length);
    for(const item of options)await text(item.label);
    await cmd('Emulation.setDeviceMetricsOverride',{width:options.length===1?390:1440,height:options.length===1?844:1000,deviceScaleFactor:1,mobile:options.length===1});
    if(fromBoard){
     const title=offered.name;
     await until(()=>evalJS(`(()=>{const card=[...document.querySelectorAll('[data-job]')].find(e=>e.innerText.includes(${JSON.stringify(title)}));const button=card?.querySelector('.accept');if(!button||button.disabled)return false;button.click();return true})()`),'accept '+title+' from slot '+(dressings?5:salvage?4:records?3:2));
     await text('Go to '+offered.workplaceName);
     await until(()=>evalJS(`(()=>{const a=[...document.querySelectorAll('a.activity-action')].find(e=>e.textContent.trim()===${JSON.stringify('Go to '+offered.workplaceName)});if(!a)return false;a.click();return true})()`),'go to '+workplaceName);
     await selectLocation(workplace==='clinic'?'Clinic':workplaceName);await button('Walk there');await depotReady();
     if(salvage)await salvageReady();
     if(records){await clerkReady();assert.equal(await evalJS("document.querySelector('button.npc-select[aria-label=\\\"Ruth Porter\\\"]')?.getAttribute('aria-pressed')"),'true');}
    }else await button('Accept Job');
    await button(inspectWork);
    await until(()=>evalJS("!!document.querySelector('.preparation-field select')"),'preparation');
    assert.deepEqual(await evalJS("(()=>{const s=[...document.querySelectorAll('.preparation-field select')].find(s=>[...s.options].some(o=>o.value==='manual-carrying'||o.value==='basic-tools'||o.value==='basic-records'||o.value==='basic-yard-tools'||o.value==='manual-dressings'));return s?[...s.options].map(o=>o.value):[]})()"),options.length===1?[]:options.map(o=>o.id));
    if(options.length>1)await setSelect(selected);
    await setSelect('rushed');await button('Review');
    await text('Start Work');
    const prepared=await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`);
    assert.deepEqual(prepared.accepted.preparation,{equipment:selected,approach:'rushed'});
    const duration=prepared.quote.durationMs;
    if(records||dressings){assert.equal(prepared.accepted.contract.resource,'composure');assert.ok(prepared.quote.costs.composure>0);assert.equal(prepared.quote.costs.stamina,0);}
    await button('Start Work');await text('Take a Break');
    const persisted=await audit.readActive();
    assert.deepEqual(persisted.preparation,{equipment:selected,approach:'rushed'});
    const selection=persisted.active.selection;
    assert.equal(await decision(),null);
    if(selection.kind==='none'){advance(duration);await reload();await text(requestWork);continue;}
    assert.equal(Number(persisted.work.checkpoint_ms),10000);
    advance(9999);
    const pre=await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`);
    assert.equal(pre.incident,null);assert.equal(pre.activity.work.state.progressMs,9999);
    assert.equal(await decision(),null);
    if(checked===1){
     // One network failure only; no gameplay response or entropy is mocked.
     await evalJS(`(()=>{const native=window.fetch.bind(window);window.auditDropped=false;window.fetch=(input,init)=>{if(!window.auditDropped&&String(typeof input==='string'?input:input.url).endsWith('/free-play/employment')&&(!init?.method||init.method==='GET')){window.auditDropped=true;return Promise.reject(new Error('isolated checkpoint network interruption'));}return native(input,init)}})()`);
    }
    advance(1);
    if(checked===1){
     await until(()=>evalJS('window.auditDropped'),'checkpoint GET interruption',20000);
     await delay(11000);
     networkGap=!(await decision());
     console.log('INCIDENT_BROWSER_NETWORK '+JSON.stringify({automaticRecovery:!networkGap,selection}));
     assert.equal(networkGap,false,'Failed checkpoint GET must retry automatically, without focus or navigation');
    }
    await until(decision,'real automatic incident presentation',25000);
    const shown=await decision();
    const authoritative=await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`);
    assert.ok(shown.includes(authoritative.incident.description));
    assert.equal(authoritative.activity.work.state.progressMs,10000);
    await reload();await until(decision,'incident survives refresh');assert.equal(await decision(),shown);
    await navigateLink('Character');await characterReady(physicalLocation);await currentScene();await depotReady();
    await until(decision,'incident survives scene navigation');assert.equal(await decision(),shown);
     const choice=selection.kind==='dark'?authoritative.incident.choices.find(c=>c.id==='ignore')?.label:authoritative.incident.choices[0].label;
     assert.ok(choice,'Authoritative incident choice must have an approved label');
    if(selection.kind==='ordinary')ordinaryChecked++;
    await until(()=>evalJS(`(()=>{const b=[...document.querySelectorAll('.activity-choice')].find(b=>!b.disabled&&b.querySelector('span')?.textContent===${JSON.stringify(choice)});if(!b)return false;b.click();return true;})()`),'resolve random incident');
    const seconds=selection.kind==='dark'?0:authoritative.incident.choices[0].durationSeconds;
    if(seconds){await text('Resolving incident');advance(seconds*1000);}
    else await text('Take a Break'); // zero-duration choice must commit before advancing the test clock
    await reload();await text('Take a Break');
    const feedback=await evalJS("document.querySelector('[aria-label=\"Incident outcome\"]')?.innerText");
    const completed=await evalJS(`fetch(${JSON.stringify(endpoint)}).then(r=>r.json())`);
    assert.equal(feedback,completed.incidentFeedback.description);
    assert.ok(feedback);assert.doesNotMatch(feedback,/Additional time|spent:|usable work|Irreversible loss|Correction required/);
    await navigateLink('Character');await characterReady(physicalLocation);await currentScene();await depotReady();
    assert.equal(await evalJS("document.querySelector('[aria-label=\"Incident outcome\"]')?.innerText"),feedback);
    advance(duration-10000);await reload();await text(requestWork);checked++;
    console.log('INCIDENT_BROWSER_SELECTED '+JSON.stringify({selection,preparation:persisted.preparation,checkpointMs:10000,refresh:true,navigation:true}));
   }
   assert.ok(checked>=2&&ordinaryChecked>0,'Need two naturally selected incidents including ordinary narration for browser coverage');assert.equal(configurations.size,expectedConfigurations,'All generated equipment configurations completed in Chromium');
   console.log('PASS real Chromium '+workplaceName+' all generated configurations, ordinary narration, checkpoint, refresh, navigation and network interruption audit');
   return;
  }
  const coinBalance=()=>evalJS("Number(document.querySelector('.coin-stat strong')?.textContent)");
  const walletUrl='/api/characters/'+characterId;
  const savedWallet=()=>evalJS(`fetch(${JSON.stringify(walletUrl)},{cache:'no-store'}).then(r=>r.json()).then(s=>s.character.coins)`);
  const capability=await evalJS(`fetch(${JSON.stringify(walletUrl+'/dev/rewind-stage')},{cache:'no-store'}).then(r=>r.json())`);
  assert.deepEqual(capability,{enabled:true,canRewind:false,stage:8,targetStage:null});
  const setCoins=async amount=>{
   await until(()=>evalJS("!!document.querySelector('.admin-mode .debug-coins input')"),'local coin control');
   assert.equal(await evalJS("document.querySelector('.admin-mode').open"),false);
   await evalJS("document.querySelector('.admin-mode').open=true;document.querySelector('.debug-resources').open=true");
   await evalJS(`(()=>{const input=document.querySelector('.debug-coins input');input.value=${JSON.stringify(String(amount))};input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   await button('Set Coins');
   await until(async()=>await coinBalance()===amount,'saved wallet '+amount);
   await reload();await until(async()=>await coinBalance()===amount,'reloaded wallet '+amount);
   assert.equal(await savedWallet(),amount,'Authoritative wallet after reload');
  };
  await setCoins(0);await setCoins(1234);
  console.log('PASS real browser: set wallet to zero and increase it, persisted after refresh');
  await navigateLink('Character');await characterReady('Depot');
  await currentScene();await depotReady();await text('Request Work');
  await navigateLink('City overview');
  await until(()=>evalJS("location.pathname.endsWith('/overview')&&!location.search&&!!document.querySelector('.directory-item')"),'city map at Depot');
  await currentScene();await depotReady();await text('Request Work');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Direct employment\"]')===null"),true);
  await reload();await text('Request Work');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Direct employment\"]')===null"),true);
  await cmd('Page.navigate',{url:rootHref+'?view=jobs'});
  await selectLocation('Job Board');await button('Walk there');
  await text('Coal Unloading');
  await currentScene();await until(()=>evalJS("location.search==='?view=jobs'&&!!document.querySelector('[data-job] .accept')"),'Job Board current scene');
  await until(()=>evalJS("!!document.querySelector('[data-job] .accept')"),'notice directly actionable');
  assert.equal(await evalJS("document.querySelector('[data-job] .notice-select')===null"),true);
  await until(()=>evalJS("(()=>{const card=document.querySelector('[data-job]'),icons=[...card.querySelectorAll('.terms [data-ui-icon]')],frame=card.querySelector('.accept .action-frame');return icons.length===3&&icons.every(i=>i.querySelector('img').naturalWidth===1254)&&frame?.naturalWidth===2048&&frame.naturalHeight===682})()"),'supplied notice icons and action frame decoded');
  assert.deepEqual(await evalJS("[...document.querySelectorAll('[data-job]')].map(card=>[...card.querySelectorAll('.terms [data-ui-icon]')].map(i=>i.dataset.uiIcon))"),[['pay','work','distance'],['pay','work','distance'],['pay','work','distance'],['pay','work','distance'],['pay','work','distance']]);
  assert.deepEqual(await evalJS("[...document.querySelectorAll('[data-job]')].slice(0,3).map(card=>['Coal Unloading','Steam Pump Maintenance','Checking Delivery Records'].find(name=>card.innerText.includes(name)))"),['Coal Unloading','Steam Pump Maintenance','Checking Delivery Records']);
   assert.ok(['Condemned Pump','Decommissioned Pump','Out-of-Service Pump','Scrapped Pump','Defective Pump','Unsafe Pump','Failed Pump'].includes(await evalJS("[...document.querySelectorAll('[data-job]')][3]?.querySelector('.title')?.textContent.trim()")));
   assert.ok(['Morning Dressings','Evening Dressings','Ward Dressings','Change Wound Dressings','Clean and Dress Wounds','Charity Ward Round'].includes(await evalJS("[...document.querySelectorAll('[data-job]')][4]?.querySelector('.title')?.textContent.trim()")));
   assert.equal(await evalJS("document.querySelectorAll('[data-job]').length"),5);
  assert.equal(await evalJS("(()=>{const icons=[...document.querySelectorAll('[data-job] .terms [data-ui-icon]')];return icons.every(i=>i.offsetWidth===28&&i.offsetHeight===28&&getComputedStyle(i.querySelector('img')).objectFit==='contain')})()"),true);
  assert.equal(await evalJS("(()=>{const r=document.querySelector('[data-job] .accept .action-frame').getBoundingClientRect();return Math.abs(r.width/r.height-2048/682)<.01})()"),true);
  assert.equal(await evalJS("(()=>{const s=getComputedStyle(document.querySelector('[data-job] .accept'));return s.fontWeight==='700'&&s.webkitTextStrokeWidth==='0.12px'&&s.fontSynthesisWeight==='none'&&s.textShadow==='none'})()"),true);
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJS('document.documentElement.scrollWidth<=innerWidth+1'),true);
  await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  assert.equal(await evalJS("document.querySelector('[data-job]').innerText.includes('Primary objective')"),true);
  assert.equal(await evalJS("document.querySelector('[data-job]').parentElement.querySelector('.panel')!==null"),false);
  // Single-line actions use identical dimensions within each step; long choice
  // descriptions may grow rather than truncating their consequences.
  const equalActions=(labels,context)=>until(()=>evalJS(`(()=>{const scope=document.querySelector('[aria-label="Current employment"]');if(!scope)return false;const actions=${JSON.stringify(labels)}.map(label=>[...scope.querySelectorAll('.activity-action')].find(a=>a.textContent.trim()===label));if(actions.some(a=>!a))return false;const first=actions[0];return actions.every(a=>a.offsetWidth===first.offsetWidth&&a.offsetHeight===first.offsetHeight&&getComputedStyle(a).fontWeight==='700'&&getComputedStyle(a).fontSynthesisWeight==='none'&&getComputedStyle(a).webkitTextStrokeWidth==='0.12px'&&getComputedStyle(a).textShadow==='none'&&getComputedStyle(a,'::before').borderImageSource.includes(a.classList.contains('activity-primary')?'accept-frame-dark.webp':'accept-frame-light.webp'))})()`),context);
  await button('Accept Job');
  await until(()=>evalJS("document.querySelector('[aria-label=\"Current employment\"] h2')?.textContent.trim()==='Coal Unloading'"),'accepted contract');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Current employment\"]').innerText.includes('Accepted — report to the Depot Foreman')"),false);
  assert.equal(await evalJS("document.querySelector('.employment').innerText.match(/Coal Unloading/g)?.length"),1);
  assert.equal(await evalJS("document.querySelector('.employment').innerText.includes('Travel to the Depot from')"),false);
  assert.equal(await evalJS("document.querySelector('.employment .activity-facts').innerText.includes('Requirements')"),false);
  assert.equal(await evalJS("[...document.querySelectorAll('.employment header a')].some(a=>a.textContent.trim()==='City Map')"),false);
  await equalActions(['Go to Depot','Cancel before starting'],'accepted board action geometry and frames');
  await button('Review journal');
  await until(()=>evalJS("document.querySelector('#personal-journal #journal-reading')?.innerText.includes('Coal Unloading')"),'active journal task');
  await button('Origins');
  await until(()=>evalJS("document.querySelector('#personal-journal .task-list')?.innerText.includes('Chapter 1')"),'origin chapter');
  assert.equal(await evalJS("document.querySelector('#personal-journal').innerText.includes('Legacy routine work')"),false);
  await button('Chronicle');
  await until(()=>evalJS("document.querySelector('#personal-journal').innerText.includes('No chronicle entries yet.')"),'reserved chronicle');
  await button('Current');
  assert.equal(await evalJS("document.querySelector('#journal-reading').innerText.includes('Coal Unloading')"),true);
  await button('Close journal');
  await until(()=>evalJS("(()=>{const a=[...document.querySelectorAll('a')].find(a=>a.textContent.trim()==='Go to Depot');if(!a)return false;a.click();return true;})()"),'Go to Depot');
  await selectLocation('Depot');await button('Walk there');
  await depotReady();
  await until(()=>evalJS("(()=>{const portrait=document.querySelector('.employment-location [aria-label=\"Hector D. Smoke\"] img.portrait');return portrait?.naturalWidth>0&&portrait.src.endsWith('/characters/hector/hector-d-smoke.webp')})()"),'existing Hector portrait decoded');
  assert.equal(await evalJS("document.querySelector('.employment-location .npc .placeholder')===null"),true);
  await until(()=>evalJS("document.querySelector('.employment-location[data-activity-mode=\"scene\"] .activity-panel [aria-label=\"Current employment\"]')!==null"),'current contract in reading column');
  await equalActions(['Inspect','Cancel before starting'],'arrival opens inspection directly');
  assert.equal(await evalJS("[...document.querySelectorAll('.employment button')].some(b=>b.textContent.trim()==='Report for work')"),false);
  const reportedDialogue=await evalJS("document.querySelector('.player-speech').innerText");
  await reload();await equalActions(['Inspect','Cancel before starting'],'reported phase retained after refresh');
  assert.equal(await evalJS("document.querySelector('.player-speech').innerText"),reportedDialogue);
  const readableTerms=()=>evalJS("(()=>{const scope=document.querySelector('[aria-label=\"Current employment\"]'),rows=[...scope.querySelectorAll('.activity-fact')],difficulty=rows.find(r=>r.querySelector('dt')?.textContent==='Difficulty'),objective=rows.find(r=>r.querySelector('dt')?.textContent==='Primary objective'),wage=rows.find(r=>r.querySelector('dt')?.textContent==='Agreed wage');if(!difficulty||!objective||!wage)return false;const label=getComputedStyle(difficulty.querySelector('dt')),value=getComputedStyle(difficulty.querySelector('dd')),important=getComputedStyle(objective.querySelector('dd'));return parseFloat(label.fontSize)===16&&parseFloat(value.fontSize)===16&&Number(label.fontWeight)===700&&Number(value.fontWeight)===700&&Number(important.fontWeight)===700&&label.color!==value.color&&important.color===value.color&&[label,value,important].every(s=>s.webkitTextStrokeWidth==='0px')&&parseFloat(important.fontSize)===18&&((getComputedStyle(difficulty).columnGap==='10px'&&getComputedStyle(difficulty).paddingTop==='8px')||(getComputedStyle(difficulty).columnGap==='2px'&&getComputedStyle(difficulty).paddingTop==='6px'))&&getComputedStyle(scope.querySelector('.activity-facts')).marginBottom==='16px'&&parseFloat(getComputedStyle(wage).borderBottomWidth)===0})()");
  assert.equal(await readableTerms(),true);
  const readableDialogue=()=>evalJS("(()=>{const scope=document.querySelector('[aria-label=\"Current employment\"]'),player=scope.querySelector('.player-speech'),npc=scope.querySelector('.npc-speech'),facts=scope.querySelector('.activity-facts');if(!player||!npc||!facts)return false;const p=getComputedStyle(player),n=getComputedStyle(npc),label=getComputedStyle(player.querySelector('span'));return parseFloat(p.fontSize)===17&&parseFloat(n.fontSize)===17&&Number(p.fontWeight)===700&&Number(n.fontWeight)===700&&p.color==='rgb(27, 14, 6)'&&n.color===p.color&&[p,n,label].every(s=>s.webkitTextStrokeWidth==='0.12px'&&s.fontSynthesisWeight==='none'&&s.textShadow==='none')&&parseFloat(label.fontSize)===13&&Number(label.fontWeight)===700&&p.marginTop==='12px'&&n.marginTop==='12px'&&n.paddingLeft==='12px'&&n.fontStyle==='normal'&&parseFloat(n.borderLeftWidth)>=2&&player.getBoundingClientRect().top>facts.getBoundingClientRect().bottom&&npc.getBoundingClientRect().top>player.getBoundingClientRect().bottom})()");
  assert.equal(await readableDialogue(),true);
  await captureTypography('inspection','.depot-dialogue');

  await button('Inspect');
  await until(()=>evalJS("!!document.querySelector('.preparation-field select')"),'preparation');
  await evalJS("(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='manual-carrying'));if(s){s.value=s.options[s.options.length-1].value;s.dispatchEvent(new Event('change',{bubbles:true}));}return true;})()");
  await equalActions(['Review','Cancel before starting'],'preparation action geometry and frames');
  assert.equal(await readableTerms(),true);
  await button('Review');
  await until(()=>evalJS("!!document.querySelector('.activity-preview')&&!!document.querySelector('.activity-primary')"),'reviewed preparation');
  const duration=await evalJS("fetch('/api'+location.pathname.replace('/overview','/free-play/employment')).then(r=>r.json()).then(s=>s.quote.durationMs)");
  assert.equal(await evalJS("document.querySelector('.activity-preview').innerText.includes('Stamina cost')"),true);
  await until(()=>evalJS("(()=>{const icons=[...document.querySelectorAll('.activity-preview [data-ui-icon]')];return icons.length===2&&icons.every(i=>i.querySelector('img').naturalWidth===1254)})()"),'supplied preparation icons decoded');
  assert.deepEqual(await evalJS("[...document.querySelectorAll('.activity-preview [data-ui-icon]')].map(i=>i.dataset.uiIcon)"),['time','stamina']);
  assert.equal(await evalJS("document.querySelector('.activity-preview').innerText.includes('Composure cost')"),false);
  assert.equal(await evalJS("document.querySelector('.activity-warning-copy').innerText.includes('Incidents may cost extra time')"),true);
  assert.equal(await evalJS("(()=>{const panel=document.querySelector('[aria-label=\"Current employment\"]'),regular=panel.querySelector('.activity-fact:not(.emphasized) dd'),important=panel.querySelector('.activity-fact.emphasized dd');return Number(getComputedStyle(important).fontWeight)===700&&Number(getComputedStyle(regular).fontWeight)===700&&parseFloat(getComputedStyle(important).fontSize)>parseFloat(getComputedStyle(regular).fontSize)})()"),true);
  await equalActions(['Review','Start Work','Cancel before starting'],'reviewed preparation action geometry and frames');
  assert.equal(await evalJS("(()=>{const nodes=[...document.querySelectorAll('.preparation-field>span,.preparation-field select,.activity-warning-copy')];return nodes.length>=document.querySelectorAll('.preparation-field').length*2+1&&nodes.every(e=>{const s=getComputedStyle(e);return s.fontWeight==='700'&&s.fontSynthesisWeight==='none'&&s.webkitTextStrokeWidth==='0.12px'&&s.textShadow==='none'})})()"),true);
  await captureTypography('preparation','.depot-dialogue');
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await equalActions(['Review','Start Work','Cancel before starting'],'mobile preparation action geometry and frames');
  assert.equal(await readableTerms(),true);
  assert.equal(await evalJS('document.documentElement.scrollWidth<=innerWidth+1'),true);
  await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  assert.ok(duration>10000);
  // CDP's explicit user activation lets Chromium's real HTMLAudioElement
  // honour autoplay policy while using the same reliable DOM action as the
  // existing lifecycle test. No fetch, server response or audio is mocked.
  const trustedButton=(label)=>until(async()=>{
   const r=await cmd('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()===${JSON.stringify(label)});if(!b)return false;b.click();return true})()`,returnByValue:true,userGesture:true});
   if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));
   return r.result?.value;
  },'activated '+label);
  await trustedButton('Start Work');
  await equalActions(['Take a Break','Abandon Work'],'working action geometry and frames');
  assert.equal(await evalJS('window.confirmCalls.length'),0);
  assert.equal(await evalJS('window.workTracks.every(a=>a.paused)'),true);
  await until(()=>evalJS("window.workTracks.length===1&&!window.workTracks[0].paused&&window.workTracks[0].readyState>=2"),'fresh start one-shot',10000);
  assert.equal(await evalJS('window.workTracks[0].loop'),false);
  await until(()=>evalJS('window.workTracks[0].ended'),'one-shot natural end',10000);
  await button('Take a Break');await text('Taking a break');
  await until(()=>evalJS("document.querySelector('.hud-activity')===null&&document.querySelectorAll('.employment .activity-progress').length===1"),'single progress display');
  assert.equal(await evalJS("document.querySelector('.employment').innerText.match(/Coal Unloading/g)?.length"),1);
  await reload();await equalActions(['Resume Work','Abandon Work'],'break action geometry and frames');await trustedButton('Resume Work');
  await until(()=>evalJS("[...document.querySelectorAll('button')].some(b=>!b.disabled&&b.textContent.trim()==='Take a Break')"),'resume committed');
  await delay(1600);assert.equal(await evalJS('window.workTracks.length'),0);
  await navigateLink('Character');await characterReady('Depot');
  await currentScene();await depotReady();await equalActions(['Take a Break','Abandon Work'],'active employment current scene');
  await delay(1600);assert.equal(await evalJS('window.workTracks.every(a=>a.paused)'),true);
  // A genuinely hidden, permission-granted Chromium tab must reconcile
  // the scheduled employment boundary without focus or a manual fetch.
  // Observe the native constructor, not a simulated notification permission.
  await navigateLink('Character');await characterReady('Depot');
  await cmd('Browser.grantPermissions',{origin,permissions:['notifications']});
  assert.equal(await evalJS('Notification.permission'),'granted');
  await evalJS("(()=>{window.qaNotifications=[];const Native=window.Notification;window.Notification=new Proxy(Native,{construct(target,args){const notice=Reflect.construct(target,args);window.qaNotifications.push({title:args[0],tag:args[1]?.tag,hidden:document.hidden});return notice;}})})()");
  const other=await cmd('Target.createTarget',{url:'about:blank'});
  try{
   await cmd('Target.activateTarget',{targetId:other.targetId});
   await until(()=>evalJS('document.hidden'),'real hidden Chromium tab');
   advance(10000);
   await until(()=>evalJS("window.qaNotifications.some(n=>n.hidden&&n.tag?.startsWith('employment.incident:'))"),'native hidden-tab incident notification',30000);
   assert.equal(await evalJS("window.qaNotifications.filter(n=>n.tag?.startsWith('employment.incident:')).length"),1);
  }finally{
   await cmd('Target.activateTarget',{targetId:tab.id});
   await cmd('Target.closeTarget',{targetId:other.targetId});
  }
  await until(()=>evalJS('!document.hidden'),'visible Chromium tab restored');
  await until(()=>evalJS("(()=>{const b=document.querySelector('.notification-center .service-trigger');if(!b)return false;b.click();return true})()"),'open persisted notification inbox');
  await until(()=>evalJS("(()=>{const entry=[...document.querySelectorAll('.notification-panel article')].find(a=>a.textContent.includes('decision required'));const link=entry?.querySelector('a');if(!link)return false;link.click();return true})()"),'incident notification opens employment');
  await depotReady();
  await text('unfamiliar marks');
  console.log('PASS real hidden Chromium tab: granted native notification, one event, persisted link opens mandatory incident');
  await reload();await text('unfamiliar marks');
  assert.equal(await evalJS('window.workTracks.every(a=>a.paused)'),true);
  console.log('PASS real browser: fresh Start Work one-shot, natural end, no resume/reload/navigation replay, incident silence');
  assert.equal(await evalJS("[...document.querySelectorAll('.activity-choice')].every(a=>getComputedStyle(a,'::before').borderImageSource.includes('accept-frame-light.webp'))"),true);
  assert.equal(await evalJS("(()=>{const nodes=[...document.querySelectorAll('.activity-decision>p,.activity-choice,.activity-choice span,.activity-choice small')];return nodes.length>0&&nodes.every(e=>{const s=getComputedStyle(e);return s.fontWeight==='700'&&s.webkitTextStrokeWidth==='0.12px'&&s.textShadow==='none'})})()"),true);
  await captureTypography('incident','.depot-dialogue');
  await until(()=>evalJS("(()=>{const b=[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim().startsWith('Examine markings'));if(!b)return false;b.click();return true;})()"),'dark incident choice');
  await text('Resolving incident');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Incident outcome\"]')===null"),true);
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJS('document.documentElement.scrollWidth<=innerWidth+1'),true);
  advance(15000);
  await reload();
  await text('You examine the markings.');
  const feedback=await evalJS("document.querySelector('[aria-label=\"Incident outcome\"]')?.innerText");
  assert.equal(feedback,'You examine the markings.');
  await text('Take a Break');
  await reload();
  await text('You examine the markings.');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Incident outcome\"]')?.innerText"),feedback);
  advance(duration-10000);
  const settlement=()=>until(()=>evalJS("document.querySelector('[aria-label=\"Employment settlement\"]')?.innerText"),'settlement');
  await reload();
  const result=await settlement();
  assert.match(result,/Wages\s+\d+ coins/);
  const paid=1234+Number(result.match(/Wages\s+(\d+) coins/)[1]);
  await until(async()=>await coinBalance()===paid,'settled wallet HUD');
  assert.equal(await savedWallet(),paid,'Employment adds real wages to the persisted debug-set wallet');
  console.log('PASS real browser: persisted debug wallet plus exactly the earned employment wage');
  assert.match(result,/^(Excellent|Satisfactory|Poor|Failed|Abandoned)\b/);
  assert.doesNotMatch(result,/Coal Unloading|Balance:/);
  assert.match(result,/Hauling I acquired/);
  assert.doesNotMatch(result,/Additional time|Composure spent|Stamina spent|usable work|Irreversible loss|You examine the markings/);
  await button('Review journal');
  await until(()=>evalJS("document.querySelector('#journal-reading')?.innerText.includes('No current tasks.')"),'terminal journal cleared');
  assert.equal(await evalJS("document.querySelector('#journal-reading').innerText.includes('Coal Unloading')"),false);
  await button('Close journal');
  console.log('PASS browser Journal Current, Origins chapters, reserved Chronicle, terminal removal');
  assert.equal(await evalJS("(()=>{const n=document.querySelector('[aria-label=\"Employment settlement\"] .npc-speech');return parseFloat(getComputedStyle(n).fontSize)===17&&getComputedStyle(n).fontStyle==='normal'&&getComputedStyle(n).webkitTextStrokeWidth==='0.12px'&&getComputedStyle(n).textShadow==='none'&&Number(getComputedStyle(n).fontWeight)===700})()"),true);
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Direct employment\"]')===null"),true);
  await reload();
  assert.equal(await settlement(),result);
  await text('Request Work');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Direct employment\"]')===null"),true);
  await button('Request Work');
  const requested=()=>until(()=>evalJS("document.querySelector('[aria-label=\"Direct employment\"]')?.innerText"),'requested contract');
  const first=await requested();
  assert.equal(await evalJS("(()=>{const p=document.querySelector('[aria-label=\"Direct employment\"] .player-speech');return getComputedStyle(p).webkitTextStrokeWidth==='0.12px'&&getComputedStyle(p).textShadow==='none'&&Number(getComputedStyle(p).fontWeight)===700&&getComputedStyle(p).fontSize==='17px'})()"),true);
  assert.match(first,/Is there any work available\?|Got any work for me\?|Anything that needs doing\?/);
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Employment settlement\"]')===null"),true);
  await reload();assert.equal(await requested(),first);
  assert.equal(await evalJS("(()=>{const b=document.querySelector('[aria-label=\"Direct employment\"] .activity-secondary');return getComputedStyle(b).fontWeight==='700'&&getComputedStyle(b).webkitTextStrokeWidth==='0.12px'&&getComputedStyle(b).textShadow==='none'})()"),true);
  await captureTypography('direct-offer','.depot-dialogue');
  await button('Decline');await text('Request Work');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Direct employment\"]')===null"),true);
  await button('Request Work');await requested();
  await button('Accept Job');
  await until(()=>evalJS("document.querySelector('[aria-label=\"Current employment\"] h2')?.textContent.trim()==='Coal Unloading'"),'next contract');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Employment settlement\"]')===null"),true);
  await equalActions(['Inspect','Cancel before starting'],'direct acceptance reports immediately');
  await reload();await equalActions(['Inspect','Cancel before starting'],'second contract after reload');
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Employment settlement\"]')===null"),true);
  assert.equal(await evalJS("document.querySelector('[aria-label=\"Current employment\"]').innerText.includes('I’ve finished the job')"),false);
  await button('Inspect');await button('Review');await text('Start Work');
  await trustedButton('Start Work');await equalActions(['Take a Break','Abandon Work'],'second fresh start');
  await button('Take a Break');await text('Taking a break');await delay(1600);
  assert.equal(await evalJS('window.workTracks.every(a=>a.paused)'),true);
  await trustedButton('Resume Work');await text('Take a Break');await delay(1600);
  assert.equal(await evalJS('window.workTracks.every(a=>a.paused)'),true);
  await button('Abandon Work');await text('Abandoned');
  console.log('PASS second new start interrupted before cue, no replay on resume; Current Scene and neutral Character management');
  assert.equal(await evalJS("import('/src/lib/__tests__/activity-preparation.browser.ts').then(m=>m.verifyPreparationFixtures())"),true);
  console.log('PASS universal activity preparation: mental, combined, custom labels, supplied warnings, selective emphasis, empty sections and callbacks');
  console.log('PASS real Coal browser: board → travel → Depot → preparation → break → reload → incident → settlement, 390px');
 }finally{
  try{ws?.close();}catch{}
  try{browser?.kill('SIGKILL');}catch{}
  try{if(server.pid)process.kill(-server.pid,'SIGTERM');}catch{server.kill('SIGTERM');}
  try{rmSync(profile,{recursive:true,force:true});}catch{}
 }
}
