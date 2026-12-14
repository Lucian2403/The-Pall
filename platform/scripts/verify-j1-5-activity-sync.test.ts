import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {createActivitySync} from '../apps/web/src/lib/activity-sync';

function browser(t:TestContext){
 const descriptors=new Map(['window','document','performance'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const window=new EventTarget();
 const document=Object.assign(new EventTarget(),{hidden:false});
 let now=0;
 let cleanup=()=>{};
 Object.defineProperties(globalThis,{
   window:{configurable:true,value:window},document:{configurable:true,value:document},
   performance:{configurable:true,value:{now:()=>now}}
 });
 t.mock.timers.enable({apis:['setTimeout']});
 t.after(()=>{
   cleanup();
   t.mock.timers.reset();
   for(const [key,descriptor] of descriptors){
     if(descriptor)Object.defineProperty(globalThis,key,descriptor);
     else Reflect.deleteProperty(globalThis,key);
   }
 });
 const tick=async(ms:number)=>{
   now+=ms;t.mock.timers.tick(ms);
   await Promise.resolve();await Promise.resolve();
 };
 return {window,document,tick,onCleanup:(fn:()=>void)=>{cleanup=fn;}};
}
const start=new Date(0).toISOString(),end=new Date(1000).toISOString();

test('J1.5 stale successful deadline response retains one bounded confirmation retry',async t=>{
 const b=browser(t);let calls=0;
 const sync=createActivitySync(async()=>{
   calls++;
   // The first response is stale and rejected by the page; no update.
   if(calls===2)sync.update(undefined,null);
   return true;
 });
 b.onCleanup(()=>sync.dispose());
 sync.update(start,end,0);
 await b.tick(1150);assert.equal(calls,1);
 await b.tick(4999);assert.equal(calls,1);
 await b.tick(1);assert.equal(calls,2);
 await b.tick(60000);assert.equal(calls,2,'No idle polling after completion');
 b.window.dispatchEvent(new Event('online'));await Promise.resolve();
 assert.equal(calls,3,'Reconnect refreshes authoritative state');
 sync.dispose();
 b.window.dispatchEvent(new Event('online'));await b.tick(60000);
 assert.equal(calls,3,'Disposed page cannot refresh');
});

test('J1.5 failed and hidden deadline confirmations resume without background polling',async t=>{
 const b=browser(t);let calls=0;
 const sync=createActivitySync(async()=>{
   calls++;
   if(calls===1)return false;
   sync.update(undefined,null);return true;
 });
 b.onCleanup(()=>sync.dispose());
 sync.update(start,end,0);
 await b.tick(1150);assert.equal(calls,1);
 b.document.hidden=true;b.document.dispatchEvent(new Event('visibilitychange'));
 await b.tick(60000);assert.equal(calls,1);
 b.document.hidden=false;b.document.dispatchEvent(new Event('visibilitychange'));
 await Promise.resolve();await Promise.resolve();assert.equal(calls,2);
 await b.tick(60000);assert.equal(calls,2);
});


test('A blocked activity keeps one panel confirmation retry after its deadline becomes null',async t=>{
 const b=browser(t);let calls=0;
 const sync=createActivitySync(async()=>{
  calls++;
  if(calls===1){
   // City read reached the checkpoint, then employment-panel read failed.
   sync.update(undefined,null);
   sync.retryConfirmation();
   return false;
  }
  if(calls===2)return false; // a further interrupted read cannot lose the retry
  sync.update(undefined,null);return true;
 });
 b.onCleanup(()=>sync.dispose());
 sync.update(start,end,0);
 await b.tick(1150);assert.equal(calls,1);
 await b.tick(4999);assert.equal(calls,1);
 await b.tick(1);assert.equal(calls,2);
 await b.tick(5000);assert.equal(calls,3);
 await b.tick(60000);assert.equal(calls,3,'No idle polling once panel is confirmed');
});
