'use strict';
// Only read the currently displayed branch; never enumerate conversations or trigger history loads.
const TRModel = (() => {
  const turns = '[data-turn="user"],[data-turn="assistant"],[data-testid^="conversation-turn-"]';
  const messages = '[data-message-author-role="user"],[data-message-author-role="assistant"]';
  // In a virtualized transcript the question and final response share a turn.
  // Match the two leaves, never the entire wrapper (it also contains recaps).
  const prompt = '[data-transcript-key^="user-message-"],[data-accepted-prompt-id]';
  const answer = '[data-turn-response="answer"],[data-final-response][data-chatgpt-assistant-response]';
  const markers = [turns,messages,prompt,answer].join(',');
  const headings = ':is(h1,h2,h3,h4,h5,h6,[role="heading"]):is(.sr-only,[data-conversation-role])';
  const skip = 'aside,nav,form,[hidden],[inert],[aria-hidden=true],[data-ab-tools],[data-is-reasoning=true],[data-history-section^="recap:"],dialog';
  const ids = new WeakMap();
  let uid = 0;
  function keyFor(x) {
    if (!ids.has(x)) ids.set(x, 'el:' + (++uid));
    return ids.get(x);
  }
  function headingRole(n) {
    const declared = n.getAttribute('data-conversation-role');
    if (declared) return /^(user|assistant)$/.test(declared) ? declared : '';
    // Visible and print-only strings can coexist ("You said:" + "You").
    // Do not force a layout with innerText on every scroll.
    const copy = n.cloneNode(true);
    copy.querySelectorAll('[hidden],[aria-hidden=true],.hidden').forEach(e=>e.remove());
    const label = (n.getAttribute('aria-label') || copy.textContent).replace(/[\s：:\u200B-\u200F]/g,'');
    if (/^(You(said)?|你(说|說|问|提问)?|您(说|說)?|用户|我)$/i.test(label)) return 'user';
    if (/^(ChatGPT|GPT|Assistant|助手|AI)(said|说|說|回复|回答|说了)?$/i.test(label)) return 'assistant';
    return '';
  }
  function title(el) {
    const scope = el.querySelector('[data-message-author-role="user"]') || el;
    const chosen = scope.querySelector('.whitespace-pre-wrap,.user-message-bubble-color,[data-testid=user-message]') || scope;
    const it = document.createTreeWalker(chosen, NodeFilter.SHOW_TEXT);
    let total = '', text;
    while ((text = it.nextNode()) && total.length < 1600) {
      if (!text.parentElement.closest('button,svg,style,script,.sr-only,[hidden],[aria-hidden=true],[data-ab-tools],.katex-html')) total += text.nodeValue;
    }
    const label = total.replace(/\s+/g,' ').trim();
    const title=label.slice(0,1600) || scope.querySelector('img[alt]')?.alt || '';
    return {title, imageOnly:!title&&!!scope.querySelector('img')};
  }
  function displayTitle(row) {
    return row.title || TRI18n.t(row.imageOnly?'imagePrompt':'attachmentPrompt');
  }
  function main() {
    const candidate = document.querySelector('main :is(' + markers + ')') || document.querySelector(markers);
    return candidate?.closest('main,[role="main"]') || document.querySelector('main,[role="main"],#thread') || (candidate ? document.body : null);
  }
  function number(x) {
    const id = x.closest('[data-testid^="conversation-turn-"]')?.getAttribute('data-testid') || '';
    const n = id.match(/^conversation-turn-(\d+)$/);
    return n ? Number(n[1]) : null;
  }
  function parts(root) {
    const result = [];
    const visited = new Set();
    for (const node of root.querySelectorAll(markers+','+headings)) {
      if (node.closest(skip)) continue;
      let element = node, role = node.dataset.messageAuthorRole || node.dataset.turn;
      if (node.matches(headings)) {
        role = headingRole(node);
        if (!role || node.closest(messages+',.markdown') || node.closest(turns)?.querySelector(messages)) continue;
        element = node.closest(turns) || node.parentElement;
        if (element===root || element.querySelector(messages)) continue;
        if (element.querySelectorAll(headings).length > 1) {
          const sib = node.nextElementSibling;
          if (!sib || sib.matches(headings)) continue;
          element = sib;
        }
      } else if (node.matches(prompt)) role = 'user';
      else if (node.matches(answer)) role = 'assistant';
      else if (node.matches(turns)) {
        const first = node.querySelector(messages);
        if (!/^(user|assistant)$/.test(role)) role = first?.dataset.messageAuthorRole;
        if (!role || node.querySelector('[data-message-author-role="'+(role==='user'?'assistant':'user')+'"]')) continue;
      } else if (node.parentElement.closest(messages)) continue;
      // Multiple generations of markers may be nested in the same message.
      let ancestor=element;
      while (ancestor && ancestor!==root && !visited.has(ancestor)) ancestor=ancestor.parentElement;
      if (visited.has(ancestor)) continue;
      visited.add(element);
      result.push({role, element});
    }
    return result;
  }
  function read(root, previous) {
    const rows = [];
    let row;
    for (const {role,element} of parts(root)) {
      if (role==='user') {
        const msg = element.matches(messages) ? element : element.querySelector(messages);
        const serial = number(element);
        const id = msg?.dataset.messageId || element.dataset.acceptedPromptId ||
          element.querySelector('[data-accepted-prompt-id]')?.dataset.acceptedPromptId ||
          element.dataset.turnId || element.getAttribute('data-turn-uuid') || element.closest('[data-turn-key]')?.dataset.turnKey;
        const key = id ? 'id:'+id : serial != null ? 'n:'+serial : keyFor(element);
        const old = previous.get(key);
        const placeholder=element.closest('[data-virtualized-turn]');
        const index=placeholder?.getAttribute('data-index')??placeholder?.getAttribute('aria-posinset');
        row = {key, serial, user:element, answers:[], ...(old?.user===element ? {title:old.title,imageOnly:old.imageOnly} : title(element)),
          rank:index!=null&&/^\d+$/.test(index)?Number(index):null, rev:''};
        rows.push(row);
      } else if (role==='assistant' && row) {
        const group=element.closest('[data-turn-key]');
        if (group && !group.contains(row.user)) continue;
        const n = number(element);
        // A missing user turn must not cause an unrelated answer to be attached.
        if (n != null && row.serial!=null && n > row.serial+1 && !row.answers.length) { row=null; continue; }
        row.answers.push(element);
        const source=element.matches('[data-response-body],[data-message-id]')?element:
          element.querySelector('[data-response-body],[data-message-author-role="assistant"][data-message-id]');
        row.rev=source?.dataset.messageId||source?.dataset.responseBody||'';
      }
    }
    return Array.from(new Map(rows.map(r=>[r.key,r])).values());
  }
  function scrollBox(start) {
    for (let el=start?.parentElement; el && el!==document.body; el=el.parentElement) {
      if (/(scroll|auto|overlay)/.test(getComputedStyle(el).overflowY) && el.clientHeight > 80) return el;
    }
    return document.scrollingElement;
  }
  function same(a,b) {
    return a?.user===b.user && a.title===b.title && a.imageOnly===b.imageOnly && a.rev===b.rev && a.answers.length===b.answers.length && b.answers.every((node,i)=>a.answers[i]===node);
  }
  function stub({key,title,imageOnly,serial,rank,rev,chapter,fromBottom}) {return {key,title,imageOnly,serial,rank,rev,chapter,fromBottom,user:null,answers:[]};}

  // An absent node usually means virtualization. Merge around shared IDs,
  // retaining the other window even after jumps larger than one viewport.
  function merge(old,fresh,direction=1) {
    if(!old.length)return fresh;
    if(!fresh.length)return old.filter(r=>!r.key.startsWith('el:')).map(stub);
    const incoming=new Map(fresh.map(r=>[r.key,r]));
    if(fresh.every(r=>r.key.startsWith('el:')))return fresh;
    const numbered=new Map(fresh.filter(r=>r.serial!=null).map(r=>[r.serial,r.key]));
    const split=old.findIndex(r=>numbered.has(r.serial)&&numbered.get(r.serial)!==r.key);
    const keep=(split<0?old:old.slice(0,split)).filter(r=>!r.key.startsWith('el:')||incoming.has(r.key));
    const present=new Set(keep.map(r=>r.key));
    const out=keep.map(r=>incoming.get(r.key)||stub(r));
    const added=fresh.filter(r=>!present.has(r.key));
    const all=out.concat(added);
    if(all.every(r=>r.serial!=null))return all.sort((a,b)=>a.serial-b.serial);
    if(all.every(r=>r.rank!=null)&&new Set(all.map(r=>r.rank)).size===all.length)
      return all.sort((a,b)=>a.rank-b.rank);
    if(added.length===fresh.length){
      // A later jump can land inside a previous gap. Insert relative to the
      // last mounted window, not underneath the entire retained history.
      const first=keep.findIndex(r=>r.user),last=keep.findLastIndex(r=>r.user);
      const position=first<0?(direction<0?0:out.length):(direction<0?first:last+1);
      return [...out.slice(0,position),...added,...out.slice(position)];
    }
    // Insert runs of new rows on either side of known anchors. When scrolling
    // back across a previous gap, the current window gives the true order.
    const shared=out.filter(r=>incoming.has(r.key));
    const ordered=fresh.filter(r=>present.has(r.key));
    if(shared.some((r,i)=>r.key!==ordered[i].key)){
      let j=0;
      for(let i=0;i<out.length;i++)if(incoming.has(out[i].key))out[i]=ordered[j++];
    }
    let next=0;
    const result=[];
    for(const entry of out){
      if(!incoming.has(entry.key)){result.push(entry);continue;}
      while(next<fresh.length&&fresh[next].key!==entry.key)result.push(fresh[next++]);
      result.push(entry);next++;
      if(entry.key===ordered.at(-1).key)result.push(...fresh.slice(next));
    }
    return result;
  }
  // Only trust a same-page target in a navigation surface. Never activate a
  // website button or infer a question from arbitrary links inside answers.
  function navigation(root){
    const found=new Map();
    const navs='[data-thread-user-message-navigation],[data-testid*="conversation-navigation"],[data-testid*="table-of-contents"],nav[aria-label*="conversation" i],nav[aria-label*="目录"],[aria-label*="table of contents" i]';
    for(const container of document.querySelectorAll(navs)){
      if(container.closest('.markdown,[inert],[hidden],[aria-hidden=true]'))continue;
      for(const node of container.querySelectorAll('a[href*="#"],[data-target-message-id],[data-target-turn-key]')){
        if(node.closest('.markdown,form,[hidden],[inert],[aria-hidden=true]'))continue;
        let id=node.dataset.targetMessageId||node.dataset.targetTurnKey,anchor='';
        if(node.hasAttribute('href')){
          let url;
          try{url=new URL(node.getAttribute('href'),location.href);anchor=decodeURIComponent(url.hash.slice(1))}catch{continue}
          if(url.origin!==location.origin||url.pathname!==location.pathname||!anchor)continue;
          id=id||anchor.replace(/^(?:message-|msg-|turn-)/,'');
        }
        if(!id||!/^[\w-]{1,145}$/.test(id))continue;
        const dest=anchor&&document.getElementById(anchor);
        if(dest&&(!root.contains(dest)||dest.closest('[data-turn=assistant],[data-turn-response=answer],.markdown')))continue;
        if(!dest&&!node.dataset.targetMessageId&&!node.dataset.targetTurnKey&&
           !/^(?:message-|msg-|turn-)|^[a-f\d-]{32,}$/i.test(anchor))continue;
        const label=(node.textContent.trim()||node.getAttribute('title')||node.getAttribute('aria-label')||'').replace(/\s+/g,' ').slice(0,1600);
        if(!label||/^\d+$/.test(label))continue;
        const key='id:'+id;
        found.set(key,{...stub({key,title:label}),anchor});
      }
    }
    return [...found.values()];
  }
  return {main,read,title,displayTitle,markers,headings,skip,scrollBox,same,merge,stub,navigation};
})();
