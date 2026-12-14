'use strict';
importScripts('i18n.js');

function updateTitle(language) {
  TRI18n.set(language);
  chrome.action.setTitle({title:'ChatGPT Minimap · '+TRI18n.t('toolbar')}).catch(()=>{});
}
chrome.storage.onChanged.addListener((changes, area)=>{
  if(area==='local' && changes.minimapLanguage)updateTitle(changes.minimapLanguage.newValue);
});
chrome.storage.local.get('minimapLanguage').then(p=>updateTitle(p.minimapLanguage)).catch(()=>updateTitle());

chrome.action.onClicked.addListener(tab => {
  if (tab.id != null) chrome.tabs.sendMessage(tab.id, {type: 'turn-reader-toggle'}).catch(() => {});
});

// The tab cache is memory-only. IndexedDB belongs to the extension origin
// and is created for durable content only after explicit per-chat opt-in.
let database;
function openStore(){
  if(!database)database=new Promise((resolve,reject)=>{
    const request=indexedDB.open('turn-reader-v2',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('items');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  return database;
}
async function transaction(write,fn){
  const db=await openStore();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('items',write?'readwrite':'readonly');
    const store=tx.objectStore('items');
    const result=fn(store);
    tx.oncomplete=()=>resolve(result?.result);
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
const tabKey=(tab,id)=>'tr-tab:'+tab+':'+id;
const keyRange=id=>IDBKeyRange.bound([id],[id,[]],false,true);
async function localTab(tab,id){
  const key=tabKey(tab,id);
  const s=(await chrome.storage.session.get(key))[key];
  return s?.id===id?s:{id,meta:null,bodies:{}};
}
async function handle(m,sender){
  const tab=sender.tab.id,id=m.id,k=tabKey(tab,id);
  const isPrivate=sender.tab.incognito;
  if(isPrivate)return {private:true};
  const get=key=>transaction(false,s=>s.get([id,key]));
  const saved=await get('catalog');
  if(m.op==='open'){
    if(saved)return {meta:saved.meta,keys:saved.keys,token:saved.token};
    const volatile=await localTab(tab,id);
    return {meta:volatile.meta,keys:Object.keys(volatile.bodies)};
  }
  if(m.op==='body'){
    if(saved)return {body:await get('body:'+m.key)};
    return {body:(await localTab(tab,id)).bodies[m.key]};
  }
  if(m.op==='clear'){
    await transaction(true,s=>s.delete(keyRange(id)));
    const all=await chrome.storage.session.get(null);
    const stale=Object.keys(all).filter(n=>n.startsWith('tr-tab:')&&all[n]?.id===id);
    if(stale.length)await chrome.storage.session.remove(stale);
    return {cleared:true};
  }
  if(m.op!=='write'||!Array.isArray(m.meta?.rows))throw new Error('invalid operation');
  const {meta}=m;
  // A second open tab must not erase rows it has not yet seen. Preserve
  // those entries around the nearest shared key in the on-disk order.
  if(saved){
    const next=new Map(meta.rows.map(r=>[r.key,r]));
    const deleted=new Set(m.remove||[]);
    let before=[];
    for(const old of saved.meta.rows){
      if(deleted.has(old.key))continue;
      if(!next.has(old.key)){before.push(old);continue}
      if(before.length){
        meta.rows.splice(meta.rows.findIndex(r=>r.key===old.key),0,...before);before=[];
      }
    }
    meta.rows.push(...before);
  }
  const valid=new Set(meta.rows.map(r=>r.key));
  const removed=new Set(m.remove||[]);
  if(m.enable||saved&&m.token===saved.token){
    const prior=m.enable&&!saved?await localTab(tab,id):null;
    const changes=[...Object.entries(prior?.bodies||{}).filter(([key])=>!removed.has(key)),...m.put];
    const keys=new Set(saved?.keys);
    const token=saved?.token||crypto.randomUUID();
    await transaction(true,s=>{
      for(const name of keys)if(removed.has(name)){s.delete([id,'body:'+name]);keys.delete(name)}
      for(const [name,v] of changes)if(valid.has(name)){
        s.put(v,[id,'body:'+name]);keys.add(name);
      }
      s.put({token,meta,keys:[...keys]},[id,'catalog']);
    });
    await chrome.storage.session.remove(k);
    return {token,keys:[...keys]};
  }
  if(m.token||saved)return {conflict:true};
  const volatile=await localTab(tab,id);
  const bodies=volatile.bodies;
  for(const name of Object.keys(bodies))if(!valid.has(name)||removed.has(name))delete bodies[name];
  for(const [name,v] of m.put)if(valid.has(name)){delete bodies[name];bodies[name]=v}
  // Budget separately from the DOM render cache. Keep the index even if
  // old serialized answers need to be evicted.
  let budget=780000;
  for(const name of Object.keys(bodies).reverse()){
    const size=bodies[name].text.length+(bodies[name].question?.length||0);
    if(size>budget)delete bodies[name];else budget-=size;
  }
  try{await chrome.storage.session.set({[k]:{id,meta,bodies}})}
  catch{await chrome.storage.session.set({[k]:{id,meta,bodies:{}}});return {keys:[],trimmed:true}}
  return {keys:Object.keys(bodies)};
}
let work=Promise.resolve();
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(m?.type!=='tr-history'||s.id!==chrome.runtime.id||s.frameId!==0||!s.tab||!s.url?.startsWith('https://chatgpt.com/')||
    typeof m.id!=='string'||!/^[-a-zA-Z0-9_]{1,180}$/.test(m.id))return;
  work=work.then(()=>handle(m,s)).then(data=>reply({ok:true,...data}),()=>reply({ok:false})).catch(()=>{});
  return true;
});
chrome.tabs.onRemoved.addListener(tab=>{
  work=work.then(async()=>{
    const names=chrome.storage.session.getKeys?await chrome.storage.session.getKeys():Object.keys(await chrome.storage.session.get(null));
    await chrome.storage.session.remove(names.filter(k=>k.startsWith(tabKey(tab,''))));
  }).catch(()=>{});
});
