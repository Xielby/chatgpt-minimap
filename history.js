'use strict';
const TRHistory=(()=>{
  function chatId(){
    const m=location.pathname.match(/\/c\/([a-zA-Z0-9_-]{1,120})\/?$/);
    return m&&location.hostname==='chatgpt.com'?m[1]:'';
  }
  function partition(){
    // Only a namespace for a shared Chrome profile, never a credential.
    const label=document.documentElement.getAttribute('data-theme-account-id')||'';
    let hash=2166136261;
    for(const ch of label)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
    return (hash>>>0).toString(36);
  }
  // Chapter names come from the chat, independent of the interface language.
  function matchChapter(text){
    const match=text?.match(/第\s*[零〇一二三四五六七八九十百千万两0-9]{1,6}\s*章|\bchapter\s+[0-9]{1,6}\b/i)?.[0];
    return match?.startsWith('第')?match.replace(/\s/g,''):match?.replace(/\s+/g,' ')||'';
  }
  function chapter(row){
    if(row.chapter)return row.chapter;
    const heading=row.answers.at(-1)?.querySelector('h1:not(.sr-only),h2:not(.sr-only),h3:not(.sr-only)');
    return matchChapter(row.title)||matchChapter(heading?.textContent);
  }
  function create(hooks){
    const cid=chatId(), id=cid?partition()+'_'+cid:'';
    let closed=false,ready=false,stopped=false,token='',blocked=!id||!!chrome.extension.inIncognitoContext;
    let job=0,writeTimer=0,epoch=0,queue=Promise.resolve(),warned=false,signature='',bytes=0;
    const cache=new Map(),known=new Set(),pending=new Map(),drop=new Set(),tasks=new Map(),captured=new WeakMap();
    const active=()=>!closed&&chatId()===cid;
    const canWrite=()=>!blocked&&!stopped&&ready&&active();
    const eligible=r=>r&&r.key.startsWith('id:');
    function warn(){
      if(warned||!active())return;
      warned=true;hooks.notice('storageFull');
    }
    async function rpc(op,params={}){
      const response=await chrome.runtime.sendMessage({type:'tr-history',id,op,...params});
      if(!response?.ok)throw new Error('storage');
      return response;
    }
    function forget(key){
      const prev=cache.get(key);
      if(prev){bytes-=prev.text.length;cache.delete(key)}
    }
    function invalidate(key){
      forget(key);known.delete(key);pending.delete(key);tasks.delete(key);drop.add(key);
    }
    function put(key,data,dirty=true){
      if(!data?.text||data.text.length>TRArchive.max)return;
      forget(key);
      cache.set(key,data);bytes+=data.text.length;
      while(bytes>8000000)forget(cache.keys().next().value);
      if(dirty&&key.startsWith('id:')&&!blocked&&!stopped)pending.set(key,data);
    }
    function has(key){return cache.has(key)||pending.has(key)||known.has(key)}
    function get(key){return cache.get(key)||pending.get(key)}
    async function load(row){
      if(get(row.key))return get(row.key);
      if(!known.has(row.key)||!canWrite())return null;
      const version=epoch;
      try{
        const r=await rpc('body',{key:row.key});
        if(!active()||version!==epoch||!known.has(row.key))return null;
        if(!r.body||r.body.title!==row.title){known.delete(row.key);return null}
        if(get(row.key))return get(row.key);
        put(row.key,r.body,false);
        return r.body;
      }catch{warn();return null}
    }
    async function start(){
      if(ready||closed)return;
      try{
        if(!blocked){
          const s=await rpc('open');
          if(!active())return;
          if(s.private)blocked=true;
          token=s.token||'';
          if(s.meta?.rows){
            for(const key of s.keys||[])if(!drop.has(key))known.add(key);
            hooks.restore(s.meta);
          }
        }
      }catch{warn();blocked=true}
      finally{
        if(active()){
          ready=true;
          hooks.change();
          schedule();
        }
      }
    }
    function snapshotMeta(){
      const {rows,positions}=hooks.current();
      const entries=rows.filter(eligible).map(r=>({key:r.key,title:r.title,imageOnly:r.imageOnly,serial:r.serial,rev:r.rev||'',chapter:chapter(r),fromBottom:r.fromBottom}));
      const set=new Set(entries.map(r=>r.key));
      return {rows:entries,positions:[...positions].filter(([name])=>set.has(name.slice(name.indexOf('|')+1))).slice(-1600)};
    }
    function flush(enable=false,final=false){
      clearTimeout(writeTimer);writeTimer=0;
      if(!canWrite()&&(!final||!ready||blocked||stopped||closed))return queue;
      const meta=snapshotMeta();
      if(!meta.rows.length)return queue;
      const sign=JSON.stringify(meta);
      if(!enable&&!pending.size&&!drop.size&&signature===sign)return queue;
      const putData=[...pending],remove=[...drop],version=epoch;
      if(enable)for(const [k,v] of cache)if(!pending.has(k))putData.push([k,v]);
      pending.clear();drop.clear();signature=sign;
      queue=queue.then(async()=>{
        if(version!==epoch)return;
        const result=await rpc('write',{meta,put:putData,remove,enable,token});
        if(epoch!==version||!active())return;
        if(result.conflict){
          stopped=true;token='';hooks.notice('otherTab');hooks.change();return;
        }
        token=result.token||'';
        if(result.trimmed&&!warned){warned=true;hooks.notice('trimmed')}
        known.clear();for(const k of result.keys||[])if(!drop.has(k))known.add(k);
        hooks.change();
      }).catch(()=>{signature='';warn()});
      return queue;
    }
    function schedule(positionOnly=false){
      if(!canWrite())return;
      if(writeTimer&&!positionOnly)return;
      if(positionOnly)clearTimeout(writeTimer);
      writeTimer=setTimeout(()=>flush(),positionOnly?700:220);
    }
    function runIdle(){
      job=0;
      if(closed||!active())return;
      const first=tasks.entries().next().value;
      if(!first)return;
      const [key,row]=first;
      tasks.delete(key);
      const answer=row.answers.at(-1);
      if(answer&&!answer.closest('[data-talvt-turn-state="streaming"],[data-is-streaming="true"]')&&
        !answer.querySelector('[data-is-streaming="true"],.result-streaming')){
        const data=TRArchive.capture(row);
        if(data){
          captured.set(answer,row.rev||'');put(key,data);schedule();
          if(!row.user.isConnected)hooks.available(key);
        }
      }
      if(tasks.size)job=requestIdleCallback(runIdle,{timeout:600});
    }
    function capture(row,force=false){
      const tail=row?.answers?.at(-1);
      if(!tail||closed||stopped||!eligible(row))return;
      if(!force&&captured.get(tail)===(row.rev||'')&&has(row.key))return;
      if(!force&&tasks.get(row.key)?.answers?.at(-1)===tail)return;
      if(!row.chapter)row.chapter=chapter(row);
      tasks.set(row.key,row);
      // Never let detached web nodes form an unbounded second document.
      if(tasks.size>450)tasks.delete(tasks.keys().next().value);
      if(!job)job=requestIdleCallback(runIdle,{timeout:600});
    }
    async function enable(){
      if(!ready||blocked||token)return;
      stopped=false;
      await flush(true);
      if(!active())return;
      if(token){
        for(const row of hooks.current().rows)if(row.user)capture(row);
        hooks.notice('enabled');
      }
    }
    async function erase(){
      epoch++;stopped=true;clearTimeout(writeTimer);writeTimer=0;
      cancelIdleCallback(job);job=0;
      cache.clear();bytes=0;tasks.clear();pending.clear();known.clear();drop.clear();signature='';
      try{
        if(!blocked){await queue;await rpc('clear')}
        token='';
        if(active())hooks.cleared();
      }catch{if(active())hooks.notice('eraseFailed')}
    }
    function close(){
      if(closed)return;
      if(ready&&id&&!blocked&&!stopped)flush(false,true);
      closed=true;clearTimeout(writeTimer);cancelIdleCallback(job);
      tasks.clear();cache.clear();
    }
    return {cid,start,get,put,has,load,capture,schedule,invalidate,close,enable,erase,flush,
      state:()=>({ready,blocked,stopped,remembered:!!token})};
  }
  return {create,chatId,chapter,matchChapter};
})();
