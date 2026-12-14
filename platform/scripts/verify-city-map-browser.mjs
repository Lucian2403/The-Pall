import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {resolve,join} from 'node:path';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';

/* Real city component browser smoke test; fixtures are never production POIs. */
const root=resolve(import.meta.dirname,'..');
const isWindows=process.platform==='win32';
const chromeCandidates=[process.env.CHROME_PATH,...(isWindows?[
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Google','Chrome','Application','chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
]:['google-chrome','chromium','chromium-browser'])].filter(Boolean);
const chrome=chromeCandidates.find(x=>/[\\/]/.test(x)?existsSync(x):
  spawnSync('which',[x],{stdio:'ignore'}).status===0);
if(!chrome)throw Error('Chromium required for game-shell geometry (set CHROME_PATH).');
const profile=mkdtempSync(join(tmpdir(),'pall-game-shell-'));
const port=5189,cdpPort=9250;
const server=isWindows
  ?spawn('npm run dev -w @the-pall/web -- --port '+port+' --strictPort',
    {cwd:root,stdio:['ignore','pipe','pipe'],shell:true})
  :spawn('npm',['run','dev','-w','@the-pall/web','--','--port',String(port),'--strictPort'],
    {cwd:root,stdio:['ignore','pipe','pipe'],detached:true});
let output='';
for(const stream of [server.stdout,server.stderr])stream.on('data',x=>{
  output+=String(x);if(output.length>25000)output=output.slice(-25000);
});
let browser,ws;
const killTree=child=>{
  if(!child?.pid)return;
  if(isWindows)spawnSync('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore'});
  else child.kill('SIGKILL');
};
const close=()=>{
  try{ws?.close();}catch{}
  try{killTree(browser);}catch{}
  try{
    if(isWindows)killTree(server);
    else if(server.pid)process.kill(-server.pid,'SIGTERM');
  }catch{try{server.kill('SIGTERM');}catch{}}
  try{rmSync(profile,{recursive:true,force:true});}catch{}
};
const timeout=setTimeout(()=>{
  console.error('Game-shell browser QA timed out: '+output.slice(-2000));
  close();process.exit(124);
},240000);
timeout.unref();
async function until(fn,ms=18000,label='condition'){
  const deadline=Date.now()+ms;let last;
  while(Date.now()<deadline){
    try{const result=await fn();if(result)return result;}catch(e){last=e;}
    await delay(175);
  }
  throw Error('Timed out waiting for '+label+(last?': '+last.message:'')+' Vite: '+output.slice(-2500));
}
try{
  const origin='http://127.0.0.1:'+port;
  await until(async()=>(await fetch(origin+'/__shell-qa')).ok,60000,'SvelteKit web server');
  browser=spawn(chrome,[
    '--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
    '--no-first-run','--remote-allow-origins=*',
    '--remote-debugging-port='+cdpPort,'--user-data-dir='+profile,'about:blank'
  ],{stdio:'ignore'});
  const tab=await until(async()=>{
    const tabs=await (await fetch('http://127.0.0.1:'+cdpPort+'/json')).json();
    return tabs.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);
  },18000,'Chromium tab');
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok,bad)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',bad,{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',e=>{
    let msg;try{msg=JSON.parse(e.data);}catch{return;}
    const call=msg.id&&pending.get(msg.id);if(!call)return;
    pending.delete(msg.id);
    if(msg.error)call.reject(Error(JSON.stringify(msg.error)));else call.resolve(msg.result??{});
  });
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{
    const callId=++id;
    const timer=setTimeout(()=>{pending.delete(callId);reject(Error('CDP deadline: '+method));},13000);
    pending.set(callId,{resolve(v){clearTimeout(timer);resolve(v);},reject(e){clearTimeout(timer);reject(e);}});
    ws.send(JSON.stringify({id:callId,method,params}));
  });
  const evalJS=async expression=>{
    const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error('Browser exception: '+JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  await cmd('Page.enable');await cmd('Runtime.enable');
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:String.raw`(()=>{
    const original=window.fetch.bind(window);
    const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'content-type':'application/json'}});
    const homeRoot='/api/characters/qa-home';
    window.homeCounts={get:0,start:0,journal:0,rewind:0};
    let homeRevision=3,rest=null,noticeReadAt=null;
    const homeCondition=()=>rest?.completedAt?{stamina:100,composure:100,fatigue:0,stress:0}:{stamina:40,composure:50,fatigue:20,stress:10};
    const homeSnapshot=()=>({stage:8,revision:homeRevision,phase:'COMPLETE',homeId:'starter-rented-room',
      origin:'Millhand',branch:'restamp',outcome:'player_victory',characterName:'QA Home',coins:10,rent:150,
      shortfall:140,rentPaid:false,rentPaidAt:null,rentDue:150,noticeTitle:'FINAL NOTICE',noticeText:'Rent due.',
      closingSpeech:'',completed:true,condition:homeCondition(),activity:rest,serverNow:new Date().toISOString(),
      restOffer:{key:'home.rest',label:'Resting',durationSeconds:15},notifications:{items:rest?.completedAt?[{id:'activity.completed:'+rest.id,kind:'activity.completed',title:'Rest complete',message:'You have finished resting.',createdAt:rest.completedAt,readAt:noticeReadAt}]:[],unread:rest?.completedAt&&!noticeReadAt?1:0}});
    // Opt-in browser fixture for the active J1.3 contract; persisted only in
    // this disposable Chromium session to test remounts and navigation.
    const j14=new URL(location.href).searchParams.has('conditionFixture');
    const fixtureKey='pall-j14-browser-fixture';
    let runtime=j14?JSON.parse(sessionStorage.getItem(fixtureKey)||'null'):null;
    if(j14&&!runtime)runtime={values:{stamina:40,composure:50,fatigue:20,stress:10},at:Date.now(),revision:3,sampleRevision:1,activity:null};
    const saveRuntime=()=>sessionStorage.setItem(fixtureKey,JSON.stringify(runtime));
    const running=()=>runtime.activity&&!runtime.activity.completedAt&&!runtime.activity.stoppedAt&&!runtime.activity.abandonedAt;
    // J2.5 browser fixture tests the rendered controls and refresh behavior;
    // the real PostgreSQL suite, not this mock, proves exact accounting.
    const workStamp=ms=>new Date(ms).toISOString();
    function workSnapshot(now){
      const run=runtime.activity,w=run.work,s=w.state,p=w.plan;
      const elapsed=Math.max(0,now-s.cursorMs);
      if(s.phase==='working'){
        const target=s.checkpointResolved?p.durationMs:p.checkpointMs;
        const delta=Math.min(elapsed,target-s.progressMs);
        for(const k of ['stamina','composure'])runtime.values[k]=Math.max(0,runtime.values[k]-p.costs[k]/1260000*delta/p.durationMs);
        s.progressMs+=delta;
        if(s.progressMs===target){
          s.phase=target===p.durationMs?'completed':'awaiting_decision';w.revision=String(Number(w.revision)+1);
          if(s.phase==='completed'){s.terminalAtMs=s.cursorMs+delta;run.completedAt=workStamp(s.terminalAtMs);}
        }
      }else if(s.phase==='break'||s.phase==='awaiting_decision'){
        for(const k of ['stamina','composure'])runtime.values[k]=Math.min(100,runtime.values[k]+elapsed/18000);
      }else if(s.phase==='resolving_incident'&&now>=s.resolution.endsAtMs){
        s.phase='working';s.resolution=null;w.revision=String(Number(w.revision)+1);
      }
      s.cursorMs=now;runtime.at=now;runtime.sampleRevision++;
      const active=running();
      run.endsAt=s.phase==='working'?workStamp(now+p.durationMs-s.progressMs):s.phase==='resolving_incident'?workStamp(s.resolution.endsAtMs):null;
      w.nextBoundaryAt=s.phase==='working'?workStamp(now+(s.checkpointResolved?p.durationMs:p.checkpointMs)-s.progressMs):s.phase==='resolving_incident'?run.endsAt:null;
      w.permittedActions=({working:['break','abandon'],break:['resume','abandon'],awaiting_decision:['resolve','abandon'],resolving_incident:['abandon']})[s.phase]||[];
      const stamp=workStamp(now);
      saveRuntime();
      return {activity:run,activityRevision:runtime.revision,serverNow:stamp,stamina:runtime.values.stamina,
        conditionSample:{values:{...runtime.values},revision:String(runtime.sampleRevision),reconciledAt:stamp,sampledAt:stamp,
          context:s.phase==='working'?'productiveWork':s.phase==='resolving_incident'?s.resolution.context:'passive',deadline:w.nextBoundaryAt},
        restOffer:active?null:{key:'home.rest',label:'Resting',durationSeconds:180,durationMs:180000,confirmationRequired:true},
        notifications:{items:[],unread:0}};
    }
    function runtimeStatus(){
      if(runtime.activity?.accountingPolicy==='productive_work')return workSnapshot(Date.now());
      const now=Date.now(),bed=running(),elapsed=Math.max(0,now-runtime.at);
      const v=runtime.values;
      const reserveRate=100/(bed?420000:1800000),harmRate=100/(bed?900000:3000000);
      for(const key of ['stamina','composure'])v[key]=Math.min(100,v[key]+elapsed*reserveRate);
      for(const key of ['fatigue','stress'])v[key]=Math.max(0,v[key]-elapsed*harmRate);
      if(bed&&now>=Date.parse(runtime.activity.endsAt)){
        runtime.activity.completedAt=runtime.activity.endsAt;runtime.revision++;
        runtime.values={stamina:100,composure:100,fatigue:0,stress:0};
      }
      runtime.at=now;runtime.sampleRevision++;saveRuntime();
      const stamp=new Date(now).toISOString(),s=runtime.values;
      const durationMs=Math.ceil(Math.max((100-s.stamina)*4200,(100-s.composure)*4200,s.fatigue*9000,s.stress*9000));
      return {activity:runtime.activity,activityRevision:runtime.revision,serverNow:stamp,stamina:s.stamina,
        conditionSample:{values:{...s},revision:String(runtime.sampleRevision),reconciledAt:stamp,sampledAt:stamp,context:running()?'bedRest':'passive',deadline:running()?runtime.activity.endsAt:null},
        restOffer:running()?null:{key:'home.rest',label:'Resting',durationSeconds:Math.ceil(durationMs/1000),durationMs,confirmationRequired:durationMs>=15000},
        notifications:{items:[],unread:0}};
    }
    const runtimeHome=()=>{const status=runtimeStatus();return {...homeSnapshot(),...status,revision:runtime.revision,condition:status.conditionSample.values};};
    if(j14){
      window.j14Full=()=>{runtime.values={stamina:100,composure:100,fatigue:0,stress:0};runtime.at=Date.now();saveRuntime();};
      window.j14Run=()=>runtime.activity;
      window.j14Values=()=>({...runtime.values});
      window.homeCounts.stop=0;
    }
    const root='/api/characters/qa-city';
    const points=[{id:'starter-rented-room',name:'Home',description:'Room',symbol:'⌂',icon:'',position:{x:.2,y:.6},displayOrder:1,availability:'available',destination:'home'},
     {id:'job-board',name:'Job Board',description:'Find paid work',symbol:'▤',icon:'',position:{x:.7,y:.3},displayOrder:2,availability:'available',destination:'qa-only'},
     {id:'clinic',name:'Clinic',description:'Medical services',symbol:'✚',icon:'',position:{x:.4,y:.3},displayOrder:3,availability:'unavailable',destination:null}];
    let journey=null,landed=false;window.cityStarts=0;
    window.previewJobBoard=new URL(location.href).searchParams.has('boardFixture');
    const snapshot=()=>({cityId:'grand-cylinder-city',name:'Grand Cylinder City',config:{width:1400,height:1000,distanceScale:.02,walkingSpeed:1.4,minimumSeconds:2,roundingSeconds:1},pointsOfInterest:window.previewJobBoard?points.map(p=>p.id==='job-board'?{...p,destination:'jobs'}:p):points,currentLocationId:landed?'job-board':'starter-rented-room',revision:landed?2:journey?1:0,journey,serverNow:new Date().toISOString(),arrived:landed});
    window.fetch=(input,options)=>{
      const route=new URL(typeof input==='string'?input:input.url,location.href).pathname;
      if(route.startsWith(homeRoot)){
        if(route===homeRoot)return Promise.resolve(json({character:{id:'qa-home',name:'QA Home',origin:'Millhand',sex:'Male',coins:10,avatarId:null,welcomeSeen:true,startingLocation:'Home',health:{current:43,maximum:50},tutorial:{stage:8,status:'COMPLETED'},attributes:{STR:5,DEX:5,INT:5,RES:5},majorSkillBonuses:{Craftsmanship:3},starterItemRequirements:[],...(j14?{progression:{"revision":"7","rawMajor":{"Arms":0,"Fieldcraft":0,"Industry":1,"Mechanics":0,"Craftsmanship":3,"Medicine":0,"Scholarship":0,"Commerce":0},"wholeXp":{"Arms":0,"Fieldcraft":0,"Industry":200,"Mechanics":0,"Craftsmanship":1000,"Medicine":0,"Scholarship":0,"Commerce":0},"rank":{"Melee":0,"Pistols":0,"Rifles":0,"Defense":0,"Scavenging":0,"Navigation":0,"Foraging":0,"Hauling":0,"Mining":0,"Construction":0,"Refining":0,"Pressure Systems":0,"Precision Mechanisms":0,"Weapon Maintenance":0,"Industrial Machinery":0,"Smithing":1,"Carpentry":0,"Tailoring":0,"Cooking":0,"First Aid":0,"Surgery":0,"Herbalism":0,"Pall Research":0,"Investigation":0,"Engineering Theory":0,"Trading":0,"Logistics":0,"Contracts":0}}}:{})},...(j14?{activityStatus:runtimeStatus()}:{})}));
        if(j14&&route===homeRoot+'/tutorial/home'){
          if(options?.method==='POST'){
            const request=JSON.parse(options.body),offer=runtimeStatus().restOffer;
            if(request.action!=='rest'||request.expectedRevision!==runtime.revision||!offer||request.offeredDurationMs<offer.durationMs||(offer.confirmationRequired&&!request.confirmed))
              return Promise.resolve(json({error:'rest_confirmation_required'},409));
            if(offer.durationMs>0){
              window.homeCounts.start++;window.j14StartPayload=request;
              const now=runtime.at;runtime.revision++;
              runtime.activity={id:request.requestId,key:'home.rest',label:'Resting',location:'Home',accountingPolicy:'gradual_rest',startedAt:new Date(now).toISOString(),endsAt:new Date(now+offer.durationMs).toISOString(),completedAt:null,stoppedAt:null};
              saveRuntime();
            }
          }else window.homeCounts.get++;
          return Promise.resolve(json(runtimeHome()));
        }
        if(j14&&route===homeRoot+'/dev/work'){
          runtimeStatus();
          if(options?.method!=='POST')return Promise.resolve(json({offers:running()?[]:['physical','mental','combined'].map(fixture=>({fixture,durationMs:180000,costs:{stamina:fixture==='mental'?0:18900000,composure:fixture==='physical'?0:18900000},checkpointMs:60000}))}));
          const cmd=JSON.parse(options.body),now=Date.now();
          window.j25LastCommand=cmd;
          if(cmd.kind==='start'){
            if(running()||!cmd.confirmed)return Promise.resolve(json({error:'activity_in_progress'},409));
            const plan={durationMs:180000,costs:{stamina:cmd.fixture==='mental'?0:18900000,composure:cmd.fixture==='physical'?0:18900000},context:cmd.fixture,checkpointMs:60000};
            runtime.activity={id:cmd.requestId,key:'work.fixture',label:'Synthetic work',accountingPolicy:'productive_work',startedAt:workStamp(now),endsAt:workStamp(now+180000),completedAt:null,abandonedAt:null,
              work:{plan,state:{phase:'working',progressMs:0,cursorMs:now,checkpointResolved:false,resolution:null,terminalAtMs:null},checkpointId:'mock-checkpoint',revision:'0',nextBoundaryAt:workStamp(now+60000),permittedActions:['break','abandon']}};
          }else{
            const run=runtime.activity,w=run.work,s=w.state;
            if(cmd.runId!==run.id||cmd.expectedRevision!==w.revision||!w.permittedActions.includes(cmd.kind))return Promise.resolve(json({error:'stale_work_run'},409));
            if(cmd.kind==='break')s.phase='break';
            if(cmd.kind==='resume')s.phase='working';
            if(cmd.kind==='resolve'){s.phase='resolving_incident';s.checkpointResolved=true;s.resolution={endsAtMs:now+10000,context:w.plan.context};}
            if(cmd.kind==='abandon'){s.phase='abandoned';s.terminalAtMs=now;s.resolution=null;run.abandonedAt=workStamp(now);}
            w.revision=String(Number(w.revision)+1);s.cursorMs=now;
          }
          workSnapshot(now);
          return Promise.resolve(json({ok:true}));
        }
        if(j14&&route===homeRoot+'/free-play/activity/stop-rest'){
          const request=JSON.parse(options.body);runtimeStatus();
          if(!running()||request.runId!==runtime.activity.id||request.expectedRevision!==runtime.revision)return Promise.resolve(json({error:'stale_rest_run'},409));
          window.homeCounts.stop++;window.j14StopPayload=request;
          runtime.activity.stoppedAt=new Date(runtime.at).toISOString();runtime.revision++;saveRuntime();
          return Promise.resolve(json({...runtimeStatus(),outcome:'stopped'}));
        }
        if(j14&&route===homeRoot+'/free-play/activity')return Promise.resolve(json(runtimeStatus()));
        if(j14&&route===homeRoot+'/free-play')return Promise.resolve(json({unlocked:true,announcementSeen:true}));
        if(j14&&route===homeRoot+'/free-play/city')return Promise.resolve(json({...snapshot(),...runtimeStatus(),currentLocationId:'starter-rented-room',revision:0,journey:null,arrived:false}));

        if(route===homeRoot+'/tutorial/home'){
          if(options?.method==='POST'){
            const request=JSON.parse(options.body);
            if(request.action!=='rest')return Promise.resolve(json({error:'invalid_action'},400));
            window.homeCounts.start++;homeRevision++;
            const now=Date.now();
            rest={id:request.requestId,key:'home.rest',label:'Resting',location:'Home',startedAt:new Date(now).toISOString(),endsAt:new Date(now+15000).toISOString(),completedAt:null};
          }else{
            window.homeCounts.get++;
            if(rest&&!rest.completedAt&&Date.now()>=Date.parse(rest.endsAt)){
              rest={...rest,completedAt:new Date().toISOString()};homeRevision++;
            }
          }
          return Promise.resolve(json(homeSnapshot()));
        }
        if(route===homeRoot+'/free-play/notifications/read'){noticeReadAt=new Date().toISOString();return Promise.resolve(json(homeSnapshot()));}
        if(route===homeRoot+'/journal'){window.homeCounts.journal++;return Promise.resolve(json({characterId:'qa-home',completed:[],nextCursor:null}));}
        if(route===homeRoot+'/dev/rewind-stage'){window.homeCounts.rewind++;return Promise.resolve(json({enabled:true,canRewind:true,stage:8,targetStage:7}));}
        return Promise.resolve(json({error:'unavailable'},404));
      }
      if(!route.startsWith(root))return original(input,options);
      if(route===root)return Promise.resolve(json({character:{id:'qa-city',name:'QA City',origin:'Millhand',sex:'Male',coins:10,avatarId:null,welcomeSeen:true,startingLocation:'Home',health:{current:50,maximum:50},tutorial:{stage:8,status:'COMPLETED'}}}));
      if(route===root+'/free-play')return Promise.resolve(json({unlocked:true,announcementSeen:true}));
      if(route===root+'/free-play/city/travel'){
        window.cityStarts++;
        if(window.previewJobBoard&&document.cookie.includes('pall_timed_actions=off')){landed=true;journey=null;return Promise.resolve(json(snapshot()));}
        journey={originId:'starter-rented-room',destinationId:'job-board',startedAt:new Date().toISOString(),arrivesAt:new Date(Date.now()+60000).toISOString()};
        return Promise.resolve(json(snapshot()));
      }
      if(route===root+'/free-play/city')return Promise.resolve(json(snapshot()));
      if(route.endsWith('/dev/rewind-stage'))return Promise.resolve(json({enabled:window.previewJobBoard,canRewind:false,stage:8,targetStage:null}));
      return Promise.resolve(json({error:'unavailable'},404));
    };
  })();`});
  // Real Home UI, isolated mock server: only the activity clock runs locally.
  await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await cmd('Page.navigate',{url:origin+'/characters/qa-home/home'});
  await until(()=>evalJS("!!document.querySelector('.hotspot.bed')"),30000,'Home ready');
  await evalJS("document.querySelector('.hotspot.book').click()");
  await until(()=>evalJS("window.homeCounts.journal===1&&window.homeCounts.rewind===1&&!!document.querySelector('#personal-journal')"),5000,'Journal and rewind loaded');
  await evalJS("window.savedJournal=document.querySelector('#personal-journal');window.savedRoom=document.querySelector('.home-artwork')");
  const initialCounts=await evalJS("({...window.homeCounts})");
  await evalJS("document.querySelector('.hotspot.bed').click()");
  await until(()=>evalJS("!!document.querySelector('dialog[open]')"),5000,'Confirmation');
  assert.equal(await evalJS("document.activeElement.textContent.trim()"),'Cancel');
  assert.ok(await evalJS("document.querySelector('dialog[open]').textContent.includes('15 seconds')"));
  await evalJS("[...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Cancel').click()");
  await until(()=>evalJS("!document.querySelector('dialog[open]')"),5000,'Cancel closes modal');
  assert.equal(await evalJS("window.homeCounts.start"),0,'Cancel never starts an activity');
  await evalJS("document.querySelector('.hotspot.bed').click()");
  await until(()=>evalJS("!!document.querySelector('dialog[open]')"),5000,'Second confirmation');
  await evalJS("[...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Confirm').click()");
  await until(()=>evalJS("!!document.querySelector('.rest-dialogue .activity-progress progress')"),5000,'Activity started');
  assert.equal(await evalJS("window.homeCounts.start"),1);
  assert.ok(await evalJS("document.querySelector('.hud-activity').textContent.includes('Resting · Home')"));
  assert.equal(await evalJS("document.querySelector('.hotspot.chest').disabled"),false);
  assert.ok(await evalJS("!!document.querySelector('a[title=\"City overview\"]')"));
  const before=await evalJS("document.querySelector('.rest-dialogue .activity-progress progress').value");
  const runningCounts=await evalJS("({...window.homeCounts})");
  await delay(3200);
  assert.ok(await evalJS("document.querySelector('.rest-dialogue .activity-progress progress').value")>before,'Countdown advances locally');
  // The HUD stays mounted while the room dialogue is replaced. Both must
  // retain the same server clock sample when a rest panel mounts again.
  const readProgress=()=>evalJS("(()=>{const read=s=>{const p=document.querySelector(s+' .activity-progress');return {value:p.querySelector('progress').value,text:p.querySelector('p').textContent}};return {hud:read('.hud-activity'),room:read('.rest-dialogue')}})()");
  for(const [hotspot,close] of [['.hotspot.kitchen','Continue'],['.hotspot.notice-object','Close notice']]){
    const beforeSwitch=await readProgress();
    await evalJS("document.querySelector("+JSON.stringify(hotspot)+").click()");
    await until(()=>evalJS("!document.querySelector('.rest-dialogue .activity-progress')"),3000,'Inspection replaces rest panel');
    await delay(850);
    await evalJS("[...document.querySelectorAll('.home-dialogue button')].find(b=>b.textContent.trim()==="+JSON.stringify(close)+").click()");
    await until(()=>evalJS("!!document.querySelector('.rest-dialogue .activity-progress progress')"),3000,'Rest panel reopened');
    const reopened=await readProgress();
    assert.ok(reopened.room.value>=beforeSwitch.room.value-1,'Reopened panel must not lose elapsed progress');
    assert.ok(Math.abs(reopened.room.value-reopened.hud.value)<2,'Room and HUD share elapsed progress');
    assert.equal(reopened.room.text,reopened.hud.text,'Room and HUD show the same countdown');
  }
  assert.deepEqual(await evalJS("({...window.homeCounts})"),runningCounts,'No polling, journal reload or rewind request during countdown');
  assert.equal(await evalJS("window.savedJournal===document.querySelector('#personal-journal')&&window.savedRoom===document.querySelector('.home-artwork')"),true,'Room and journal stay mounted');
  await until(()=>evalJS("document.querySelector('.rest-dialogue h1')?.textContent==='Rest complete'"),22000,'Deadline completion');
  assert.equal(await evalJS("window.homeCounts.get"),runningCounts.get+1,'One server reconciliation at completion');
  await until(()=>evalJS("document.querySelector('.notification-toast')?.textContent.includes('Rest complete')"),5000,'Completion notification');
  assert.ok(await evalJS("!!document.querySelector('[data-shell-service=notifications] .badge')"));
  await evalJS("document.querySelector('[data-shell-service=notifications] button').click()");
  await until(()=>evalJS("!!document.querySelector('.notification-panel .read-all')"),5000,'Notification inbox');
  await evalJS("document.querySelector('.notification-panel .read-all').click()");
  await until(()=>evalJS("!document.querySelector('[data-shell-service=notifications] .badge')"),5000,'Unread count cleared');
  assert.ok(await evalJS("document.querySelector('.notification-panel').textContent.includes('Rest complete')"),'Read notification remains in inbox');
  assert.equal(await evalJS("window.homeCounts.journal"),initialCounts.journal);
  assert.equal(await evalJS("window.homeCounts.rewind"),initialCounts.rewind);
  await delay(2000);
  assert.equal(await evalJS("window.homeCounts.get"),runningCounts.get+1,'No idle polling after completion');
  console.log('PASS: activity confirmation, cancel without request, local countdown, stable journal and room, one deadline GET');
  // Active condition contract: exact backend offer, local HUD, character
  // record and city control. Reopen real pages against the same fixture run.
  await evalJS("sessionStorage.removeItem('pall-j14-browser-fixture')");
  async function openConditionPage(suffix,width){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await evalJS('window.__pallLeaving=true').catch(()=>{});
    await cmd('Page.navigate',{url:origin+'/characters/qa-home'+suffix+'?conditionFixture=1'});
    await until(()=>evalJS("!window.__pallLeaving&&!!window.j14Run&&!!document.querySelector('.resource-cluster')&&document.querySelector('.resource-cluster').textContent.includes('Composure')"),30000,'Condition HUD '+suffix);
  }
  async function startConditionRest(){
    await evalJS("document.querySelector('.hotspot.bed').click()");
    await until(()=>evalJS("!!document.querySelector('dialog[open]')"),5000,'Dynamic confirmation');
    assert.ok(await evalJS("document.querySelector('dialog[open]').textContent.includes('keep the recovery earned')"));
    await evalJS("[...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Confirm').click()");
    await until(()=>evalJS("!!document.querySelector('.stop-rest')"),5000,'Stop Rest control');
    const payload=await evalJS("window.j14StartPayload");
    assert.ok(payload.confirmed&&payload.offeredDurationMs>15000&&payload.requestId);
  }
  const stamina=()=>evalJS("Number(document.querySelector('[role=progressbar][aria-label=Stamina]').getAttribute('aria-valuenow'))");
  await openConditionPage('/home',1440);
  await until(()=>evalJS("!!document.querySelector('.admin-mode summary')"),5000,'Local Admin mode');
  assert.equal(await evalJS("document.querySelector('.admin-mode').open"),false,'Admin tools are collapsed by default');
  assert.ok(await evalJS("document.querySelector('.admin-mode .chapter-meta')?.textContent.includes('Stage 8')"));
  await evalJS("document.querySelector('.admin-mode summary').click()");
  await until(()=>evalJS("!!document.querySelector('.admin-mode[open] .debug-resources summary')"),5000,'Debug resource controls');
  await evalJS("document.querySelector('.debug-resources summary').click()");
  assert.deepEqual(await evalJS("[...document.querySelectorAll('.debug-resource-buttons button')].map(b=>b.textContent.trim())"),['Drain Stamina to 40','Drain Composure to 40','Drain Health to 50%','Restore Health','Set Coins']);
  assert.equal(await evalJS("[...document.querySelectorAll('.debug-resource-buttons button')].slice(0,4).every(b=>!b.disabled)"),true);
  assert.equal(await evalJS("document.querySelector('.debug-resource-buttons button:last-child').disabled"),true);
  await evalJS("(()=>{const input=document.querySelector('.debug-coins input');input.value='0';input.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await until(()=>evalJS("!document.querySelector('.debug-resource-buttons button:last-child').disabled"),5000,'Zero coin balance is valid');
  await evalJS("document.querySelector('.debug-resources summary').click();document.querySelector('.admin-mode summary').click()");
  await startConditionRest();
  assert.equal(await evalJS("document.querySelector('.admin-mode').open"),false);
  assert.ok(await evalJS("(()=>{const stop=document.querySelector('.stop-rest'),journal=document.querySelector('.scene-journal-button'),readout=document.querySelector('.activity-readout');const trim=el=>getComputedStyle(el).borderImageSource;return !stop.closest('.admin-mode')&&!readout.closest('.admin-mode')&&trim(stop)===trim(journal)&&trim(readout)===trim(journal)&&trim(journal).includes('button-normal-trim.png')})()"),'Official activity controls reuse Journal trim outside Admin mode');
  assert.equal(await evalJS("[...document.querySelectorAll('.debug-resource-buttons button')].every(b=>b.disabled)"),true);
  const startStamina=await stamina(),runningGets=await evalJS("window.homeCounts.get");
  await delay(1800);
  assert.ok(await stamina()>startStamina,'Enhanced recovery advances locally');
  assert.equal(await evalJS("window.homeCounts.get"),runningGets,'No per-tick Home fetch');
  const runId=await evalJS("window.j14Run().id");
  await openConditionPage('',390);
  await until(()=>evalJS("!!document.querySelector('.stop-rest')&&document.querySelector('.resource-grid')?.textContent.includes('Stress')"),5000,'Character sheet active condition');
  const agreement=await evalJS("(()=>{const hud=document.querySelector('.resource-cluster');const cards=[...document.querySelectorAll('.resource-item')];return ['Stamina','Composure','Fatigue','Stress'].every(label=>{const node=cards.find(c=>c.querySelector('.resource-label')?.textContent===label);return !!node&&hud.textContent.includes(node.querySelector('.resource-value').textContent);});})()");
  assert.equal(agreement,true,'HUD and sheet share one displayed sample');
  await until(()=>evalJS("document.querySelectorAll('.skill-category').length===8"),5000,'Authoritative skill groups');
  const levels=await evalJS("Object.fromEntries([...document.querySelectorAll('.skill-category')].map(x=>[x.querySelector('.skill-name').textContent,x.querySelector('.level').textContent.trim()]))");
  assert.equal(levels.Arms,'0 / 100');
  assert.equal(levels.Industry,'1 / 100');
  assert.equal(levels.Craftsmanship,'3 / 100');
  await evalJS("document.querySelector('.view-all').click()");
  await until(()=>evalJS("!!document.querySelector('.skills-window[open]')"),5000,'Authoritative skill window');
  assert.equal(await evalJS("document.querySelectorAll('.skills-window .window-skill li').length"),28);
  assert.ok(await evalJS("document.querySelector('.skills-window').textContent.includes('First Aid')"));
  assert.ok(await evalJS("!document.querySelector('.skills-window').textContent.includes('Trauma')"));
  assert.ok(await evalJS("[...document.querySelectorAll('.skills-window li')].find(x=>x.firstElementChild.textContent==='Smithing').lastElementChild.textContent==='I'"));
  assert.ok(await evalJS("[...document.querySelectorAll('.skills-window li')].find(x=>x.firstElementChild.textContent==='Hauling').lastElementChild.textContent==='—'"));
  assert.ok(await evalJS("document.querySelector('.skills-window').textContent.includes('200 / 537 cumulative XP')"));
  await evalJS("document.querySelector('.skills-window .window-close').click()");
  console.log('PASS: active P3 Character Sheet displays actual levels, whole XP and all 28 saved ranks at phone width');
  assert.equal(await evalJS("window.j14Run().id"),runId);
  assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'Character condition at phone width');
  await evalJS("document.querySelector('.stop-rest').click()");
  await until(()=>evalJS("!document.querySelector('.stop-rest')&&document.querySelector('.stop-rest-message')?.textContent.includes('Earned recovery')"),5000,'Stop from Character page');
  assert.ok(await evalJS("window.j14Run().stoppedAt&&!window.j14Run().completedAt&&window.j14Values().stamina<100"));
  assert.equal(await evalJS("window.homeCounts.stop"),1);
  assert.equal(await evalJS("!!document.querySelector('.notification-toast')"),false);
  await openConditionPage('/home',390);
  await until(()=>evalJS("document.querySelector('.rest-dialogue h1')?.textContent==='Rest stopped'"),5000,'Stopped result on Home');
  await startConditionRest();
  const secondRun=await evalJS("window.j14Run().id");
  await openConditionPage('/overview',320);
  await until(()=>evalJS("!!document.querySelector('.stop-rest')&&document.querySelectorAll('.marker').length===3"),8000,'City activity status');
  assert.equal(await evalJS("window.j14Run().id"),secondRun);
  assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'Stop control at 320px');
  await evalJS("document.querySelector('.stop-rest').click()");
  await until(()=>evalJS("!document.querySelector('.stop-rest')&&window.j14Run().stoppedAt"),5000,'Stop from City page');
  await openConditionPage('/home',390);
  await evalJS("window.j14Full();document.querySelector('.hotspot.bed').click()");
  await until(()=>evalJS("document.querySelector('.rest-dialogue h1')?.textContent==='No rest needed'"),5000,'Full condition no-op');
  assert.equal(await evalJS("window.homeCounts.start"),0);
  assert.equal(await evalJS("!!document.querySelector('dialog[open]')"),false);
  await evalJS("sessionStorage.removeItem('pall-j14-browser-fixture')");
  console.log('PASS: dynamic condition offer, local projection, shared HUD and Character record, Stop Rest on Character/city, 390/320px layout, no-op at full condition');
  // New isolated fixture: synthetic workload controls stay inside Admin.
  await openConditionPage('/home',1440);
  const clickWork=async(label)=>{
    await until(()=>evalJS("Array.from(document.querySelectorAll('.debug-work button')).some(b=>!b.disabled&&b.textContent.trim()==="+JSON.stringify(label)+")"),5000,label);
    await evalJS("Array.from(document.querySelectorAll('.debug-work button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+").click()");
  };
  async function openWorkAdmin(){
    await until(()=>evalJS("!!document.querySelector('.debug-work summary')"),5000,'Work debug capability');
    await evalJS("if(!document.querySelector('.admin-mode').open)document.querySelector('.admin-mode summary').click();if(!document.querySelector('.debug-work').open)document.querySelector('.debug-work summary').click()");
  }
  assert.equal(await evalJS("document.querySelector('.admin-mode').open"),false);
  await openWorkAdmin();
  await clickWork('Load synthetic workloads');
  await clickWork('Physical workload');
  await clickWork('Confirm start work');
  await until(()=>evalJS("window.j14Run()?.work?.state.phase==='working'&&document.querySelector('.activity-readout')?.textContent.includes('Synthetic work')"),5000,'Working HUD');
  assert.equal(await evalJS("!!document.querySelector('.stop-rest')"),false);
  const workStamina=await stamina(),workGets=await evalJS("window.homeCounts.get");
  await delay(2200);
  assert.ok(await stamina()<workStamina,'Progressive work debit projects locally');
  assert.equal(await evalJS("window.homeCounts.get"),workGets,'No per-tick work network calls');
  await clickWork('Take break');
  await until(()=>evalJS("document.querySelector('.activity-readout')?.textContent.includes('Taking a break')"),5000,'Paused status');
  const frozen=await evalJS("window.j14Run().work.state.progressMs");
  await openConditionPage('',390);
  await until(()=>evalJS("document.querySelector('.activity-readout')?.textContent.includes('Taking a break')"),5000,'Paused Character status');
  assert.equal(await evalJS("window.j14Run().work.state.progressMs"),frozen);
  await openWorkAdmin();
  assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'Work controls fit phone width');
  await clickWork('Resume work');
  await until(()=>evalJS("window.j14Run().work.state.phase==='working'"),5000,'Resume');
  await openConditionPage('/overview',320);
  await until(()=>evalJS("document.querySelector('.activity-readout')?.textContent.includes('Synthetic work')"),5000,'Work in City');
  await openWorkAdmin();
  assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'320px work controls');
  await clickWork('Abandon work');await clickWork('Confirm abandonment');
  await until(()=>evalJS("window.j14Run().work.state.phase==='abandoned'&&!document.querySelector('.activity-readout')"),5000,'Abandonment releases HUD');
  await evalJS("sessionStorage.removeItem('pall-j14-browser-fixture')");
  console.log('PASS: local workload offer, start, projection, break, resume, abandon and mobile Admin controls');

  for(const width of [1600,1440,1024,390,320]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await evalJS('window.__pallLeaving=true').catch(()=>{});
    await cmd('Page.navigate',{url:origin+'/characters/qa-city/overview'});
    await until(()=>evalJS("!window.__pallLeaving&&document.querySelectorAll('.marker').length===3"),30000,'City map at '+width);
    await evalJS('document.fonts.ready.then(()=>true)');
    assert.equal(await evalJS("!!document.querySelector('vite-error-overlay')"),false);
    assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'No page overflow at '+width);
    const geometry=await evalJS("(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};return {directory:box('.directory'),map:box('.map-frame'),details:box('.details'),workspace:box('.workspace'),toggle:getComputedStyle(document.querySelector('.directory-toggle')).display,frame:getComputedStyle(document.querySelector('.map-frame')).borderImageSource,background:getComputedStyle(document.querySelector('.city-workspace')).backgroundImage}})()");
    assert.ok(geometry.frame.includes('engraved-frame.svg')&&geometry.background.includes('parchment-grain.svg'),'Local city ornament and texture applied');
    if(width>=1440){
      assert.ok(Math.abs(geometry.directory.y-geometry.map.y)<2&&Math.abs(geometry.details.y-geometry.map.y)<2,'Three aligned desktop columns');
      assert.ok(Math.abs(geometry.directory.h-geometry.map.h)<2&&Math.abs(geometry.details.h-geometry.map.h)<2,'Equal-height desktop panels');
      assert.ok(geometry.map.w>geometry.directory.w*1.8&&geometry.map.w>geometry.details.w*1.8,'Map remains dominant');
    }else if(width===1024){
      assert.ok(geometry.details.y>=geometry.map.y+geometry.map.h-1,'Tablet details below map');
    }
    if(geometry.toggle!=='none')await evalJS("document.querySelector('.directory-toggle').click()");
    assert.equal(await evalJS("document.querySelector('.directory-item').getAttribute('aria-pressed')"),'true');
    await evalJS("document.querySelectorAll('.directory-item')[1].click()");
    assert.equal(await evalJS("document.querySelector('.details h2').textContent.includes('Job Board')"),true);
    assert.equal(await evalJS("window.cityStarts"),0);
    const before=await evalJS("document.querySelector('.walking-time').textContent");
    await evalJS("document.querySelector('[aria-label=\"Zoom in\"]').click()");
    assert.equal(await evalJS("document.querySelector('.walking-time').textContent"),before);
    assert.equal(await evalJS("document.querySelector('.marker.selected').getAttribute('aria-label')"),'Job Board');
    await evalJS("document.querySelector('.marker[aria-label^=\"Clinic\"]').click()");
    assert.equal(await evalJS("document.querySelector('.walk').disabled"),true);
    await evalJS("document.querySelectorAll('.directory-item')[1].click()");
    await until(()=>evalJS("!document.querySelector('.walk').disabled"),5000,'Travel enabled');
    await evalJS("document.querySelector('.walk').click()");
    await until(()=>evalJS("!!document.querySelector('.journey progress')"),5000,'Travel progress');
    assert.equal(await evalJS("window.cityStarts"),1);
    const shot=await cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
    const folder=resolve(root,'test-artifacts','city-map');
    mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'city-map-'+width+'.png'),Buffer.from(shot.data,'base64'));
    console.log('PASS: city map, parchment layout, synchronized selection, zoom-independent time, disabled POI, explicit travel at '+width+'px');
  }
  // Real destination and debug switch: sidebar selects it; travel opens the notice board.
  for(const width of [1440,390,320]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await cmd('Page.navigate',{url:origin+'/characters/qa-city/overview?boardFixture=1'});
    await until(()=>evalJS("!!document.querySelector('.marker[aria-label^=\"Job Board\"]')"),30000,'Board entry fixture');
    await evalJS("document.querySelector('.marker[aria-label^=\"Job Board\"]').click()");
    await until(()=>evalJS("!!document.querySelector('.details button.walk')&&!!document.querySelector('button[title^=\"Developer only: changes waiting\"]')"),5000,'Job Board travel and developer switch');
    assert.equal(await evalJS("document.querySelector('a[title=\"Jobs\"]').getAttribute('href')"),'/characters/qa-city/overview?view=jobs');
    assert.equal(await evalJS("!!document.querySelector('.notice[data-job]')"),false,'Board hidden until arrival');
    await evalJS("(()=>{const button=document.querySelector('button[title^=\"Developer only: changes waiting\"]');if(button.getAttribute('aria-pressed')==='true')button.click()})()");
    await evalJS("document.querySelector('.details button.walk').click()");
    await until(()=>evalJS("document.querySelectorAll('.notice[data-job]').length===6"),5000,'Six preview notices after instant arrival');
    assert.equal(await evalJS("window.cityStarts"),1,'One travel command');
    assert.equal(await evalJS("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,'No board page overflow');
    assert.equal(await evalJS("document.querySelectorAll('.notice .accept').length"),0,'No accept button before selection');
    assert.equal(await evalJS("!!document.querySelector('.selection,.board-heading,.notice .sketch')"),false,'No separate detail strip, heading plaque or notice icons');
    await evalJS("document.querySelector('.notice[data-job=coal] .notice-select').click()");
    await until(()=>evalJS("!!document.querySelector('.notice[data-job=coal] .accept')"),3000,'Acceptance inside selected notice');
    assert.equal(await evalJS("document.querySelectorAll('.notice .accept').length"),1);
    await evalJS("document.querySelector('.notice[data-job=pump] .notice-select').click()");
    await until(()=>evalJS("!!document.querySelector('.notice[data-job=pump] .accept')"),3000,'Acceptance follows selection');
    assert.equal(await evalJS("!!document.querySelector('.notice[data-job=coal] .accept')"),false);
    assert.equal(await evalJS("getComputedStyle(document.querySelector('.notice-select')).backgroundColor"),'rgba(0, 0, 0, 0)','Transparent card button');
    assert.equal(await evalJS("Number.parseFloat(getComputedStyle(document.querySelector('.notice .description')).fontSize)>=16"),true,'Readable parchment text');
    await evalJS("document.querySelector('.notice[data-job=pump] .accept').click()");
    await until(()=>evalJS("document.querySelector('.notice[data-job=pump] .accept-result')?.textContent.includes('No contract has been accepted')"),3000,'No persistence in accept preview');
    const shot=await cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
    const folder=resolve(root,'test-artifacts','city-map');
    mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'job-board-'+width+'.png'),Buffer.from(shot.data,'base64'));
  }
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  clearTimeout(timeout);
  close();
  await delay(140);
  process.exit(process.exitCode??0);
}
