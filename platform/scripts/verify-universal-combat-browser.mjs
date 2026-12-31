/** Real Chromium against the isolated Universal Combat HTTP/PostgreSQL test server. */
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {resolve,join} from 'node:path';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
export async function runUniversalCombatBrowser(characterId,owner,prepare){
 const root=resolve(import.meta.dirname,'..');
 const chrome=[process.env.CHROME_PATH,'google-chrome','chromium','chromium-browser'].filter(Boolean).find(x=>/[\\/]/.test(x)?existsSync(x):spawnSync('which',[x],{stdio:'ignore'}).status===0);
 if(!chrome)throw Error('Chromium required for Coal browser integration');
 const profile=mkdtempSync(join(tmpdir(),'pall-combat-browser-'));
 const server=spawn(process.platform==='win32'?'npm.cmd':'npm',['run','dev','-w','@the-pall/web','--','--host','127.0.0.1','--port','5173','--strictPort'],{cwd:root,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',shell:process.platform==='win32'});
 let output='',browser,ws,diagnostic=async()=>'';
 for(const stream of [server.stdout,server.stderr])stream.on('data',b=>{output=(output+String(b)).slice(-6000);});
 async function until(fn,label,ms=25000){
  const deadline=Date.now()+ms;let last;
  while(Date.now()<deadline){try{const result=await fn();if(result)return result;}catch(e){last=e;}await delay(150);}
  throw Error('Combat browser timeout: '+label+' '+(last?.message??'')+' '+await diagnostic()+' '+output);
 }
 try{
  const origin='http://127.0.0.1:5173',rootHref=origin+'/characters/'+characterId+'/combat';
  await until(async()=>(await fetch(origin)).ok,'Vite',60000);
  browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-allow-origins=*','--remote-debugging-port=9254','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  const tab=await until(async()=>{const tabs=await (await fetch('http://127.0.0.1:9254/json')).json();return tabs.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);},'Chromium tab');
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

  const selector=id=>'[data-testid='+JSON.stringify(id)+']';
  const exists=id=>evalJS(`!!document.querySelector(${JSON.stringify(selector(id))})`);
  const ready=id=>until(()=>exists(id),id);
  const click=id=>until(()=>evalJS(`(()=>{const e=document.querySelector(${JSON.stringify(selector(id))});if(!e||e.disabled)return false;e.click();return true})()`),'click '+id);
  const select=(id,value)=>until(()=>evalJS(`(()=>{const e=document.querySelector(${JSON.stringify(selector(id))});if(!e)return false;e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`),'select '+id);
  const read=async()=>await evalJS(`fetch('/api/characters/${characterId}/combat',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error(await r.text());return r.json()})`);
  const turn=async()=>{const before=await read();await click('confirm');return until(async()=>{const after=await read();return after.revision>before.revision?after:false},'saved turn');};
  const reload=async()=>{await evalJS('window.__qaOldPage=true');await cmd('Page.reload');
    await until(()=>evalJS("!window.__qaOldPage&&document.readyState==='complete'"),'reloaded document');await ready('intent');};
  await cmd('Page.enable');
  await cmd('Network.enable');
  await cmd('Network.setExtraHTTPHeaders',{headers:{'x-test-principal':owner}});
  await cmd('Page.navigate',{url:rootHref});
  await ready('start-practice');
  await select('template','practice-club');
  await select('distance','contact');
  await click('start-practice');await ready('intent');
  const first=await read();
  assert.equal(first.status,'active');
  assert.equal(await evalJS(`document.querySelector(${JSON.stringify(selector('intent'))}).textContent.trim()`),first.enemyIntent.tell);
  assert.doesNotMatch(first.enemyIntent.tell,/committed to/);
  // Bring the opponent to the brink in the disposable test state; resolve the actual attack in Chromium.
  await prepare('victory');
  await reload();
  await click('choice-attack:head');await click('details-toggle');
  const preview=(await read()).actions.find(a=>a.id==='attack:head').inspector;
  assert.deepEqual(preview.damage,{min:15,max:21});
  await until(()=>evalJS(`document.querySelector('#combat-action-inspector')?.textContent.includes(${JSON.stringify(preview.damage.min+'–'+preview.damage.max)})`),'head damage preview');
  assert.ok(await evalJS("document.querySelector('#combat-action-inspector details')?.open===false"));
  const won=await turn();
  assert.equal(won.outcome,'victory');
  const hit=won.turnEvents.find(e=>e.kind==='damage'&&e.actor==='player');
  assert.ok(hit);assert.ok(hit.raw>=preview.damage.min&&hit.raw<=preview.damage.max);
  assert.equal(hit.damage,Math.round(hit.raw-hit.armourAbsorbed-hit.guardReduced));
  await ready('new-practice');await click('new-practice');await ready('start-practice');
  assert.equal(await evalJS(`document.querySelector(${JSON.stringify(selector('start-practice'))}).disabled`),false);
  assert.equal(await exists('health-restriction'),false);
  // Reload reconstructs the development form defaults; select the intended setup again.
  await select('template','practice-club');await select('distance','contact');
  await click('practice'); // city encounter: defeat must require a recovery choice
  await click('start-practice');await ready('intent');
  const second=await read();
  assert.notEqual(second.id,first.id);assert.equal(second.revision,0);
  assert.equal(await evalJS("document.querySelectorAll('.combat-float').length"),0);
  await prepare('defeat');
  await reload();
  await click('group-recover');
  const lost=await turn();
  assert.equal(lost.outcome,'defeat');
  await ready('recovery');assert.equal(await exists('new-practice'),false);
  assert.equal(lost.recovery.state,'pending');
  await click('recover-home');await ready('recovered');await ready('new-practice');
  await click('new-practice');await ready('health-restriction');
  assert.equal(await evalJS(`document.querySelector(${JSON.stringify(selector('start-practice'))}).disabled`),true);
  console.log('PASS real Chromium: consecutive practice/city encounters, observational cue, Inspector damage, actual hit, victory restart, pending recovery and post-defeat Health restriction');
 }finally{
   try{ws?.close();}catch{}
   try{browser?.kill('SIGKILL');}catch{}
   try{if(process.platform==='win32')server.kill();else process.kill(-server.pid,'SIGKILL');}catch{}
   rmSync(profile,{recursive:true,force:true});
 }
}
