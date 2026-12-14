(() => {
  'use strict';
  const model=TRModel, content=TRContent, ui=TRView.create(), el=content.build;
  const old=document.getElementById('tr-reading-root');
  if (old) { old.dispatchEvent(new Event('tr-dispose'));old.remove(); }
  const life=new AbortController();
  const on=(x,event,fn,options={})=>x.addEventListener(event,fn,{...options,signal:life.signal});
  let scope=null, scrollBox=null, io=null, pageKey=location.pathname, routePending=false;
  let mode='chat', list=false, off=false, primary='', secondary='', current='', actual=null;
  let rows=[], map=new Map(), live=new Map(), owners=new WeakMap(), buttons=new Map();
  let topEdge=0,bottomEdge=0,frame=0,tick=0,lastHovered=null,paintTimer=0,scrollFrame=0;
  let observedActors=[],waitingForRoute=false;
  const rendered=new Map(),positions=new Map(),visible=new Map(),dirty=new Set();
  const anchors=new Map(),folded=new Set();
  let book=null,grouped=true,groups=[],lastTop=null,lastBottom=null,branchKey='';
  let pendingMove=null,locationTimer=0,streamTimer=0;
  const changedText=new Set();
  const shelf=()=>book?.state()||{blocked:true,ready:false};
  const available=key=>rendered.has(key)||!!book?.has(key);
  const norm=s=>s.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
  const costLimit=12000000;
  let cost=0;
  document.body.append(ui.host);

  function removeCache(key) {
    const c=rendered.get(key);
    if(c) {cost-=c.size;rendered.delete(key);}
  }
  function remember(row,data) {
    if(!data.ok)return;
    removeCache(row.key);
    const size=data.frag.textContent.length*2+data.frag.querySelectorAll('*').length*260;
    if (size>costLimit/2)return;
    rendered.set(row.key,{...data,title:row.title,rev:row.rev||'',size});
    cost+=size;
    while (cost>costLimit||rendered.size>72)removeCache(rendered.keys().next().value);
  }
  function release(pane){
    content.release(pane.tools);pane.key=null;pane.copy.hidden=true;pane.text=null;pane.ticket=null;pane.body.replaceChildren();
  }
  function clean(){
    save();book?.close();book=null;
    anchors.clear();folded.clear();groups=[];lastTop=lastBottom=null;branchKey='';
    clearTimeout(locationTimer);clearTimeout(streamTimer);changedText.clear();pendingMove=null;
    ui.search.value='';closeMenu();ui.empty.hidden=true;
    ui.slots.forEach(release);io?.disconnect();io=null;
    if(scrollBox)scrollBox.removeEventListener('scroll',onScroll);
    ro.disconnect();observedActors=[];scope=scrollBox=null;
    rows=[];map.clear();live.clear();owners=new WeakMap();buttons.clear();visible.clear();dirty.clear();
    cost=0;rendered.clear();positions.clear();current=primary=secondary='';mode='chat';
    ui.nav.replaceChildren();ui.app.hidden=true;ui.status.hidden=true;ui.hide();
    clearTimeout(paintTimer);paintTimer=0;
  }
  function dispose(){
    life.abort();mo.disconnect();clean();ui.host.remove();clearInterval(fallback);
    cancelAnimationFrame(frame);cancelAnimationFrame(scrollFrame);clearTimeout(tick);
  }
  function save(){
    if (mode==='chat')return;
    for (const p of ui.slots) if(p.key)positions.set(p.key,p.scroll.scrollTop);
    book?.schedule();
  }
  function rect(node){return node?.getBoundingClientRect();}
  function minmax(x,min,max){return Math.min(max,Math.max(min,x));}
  function layout(){
    frame=0;
    if(!scope?.isConnected||off||!rows.length)return;
    const doc=scrollBox===document.scrollingElement;
    const box=rect(scope), sc=doc?{left:0,right:innerWidth,top:0,bottom:innerHeight}:rect(scrollBox);
    let left=Math.max(0,box.left,sc.left),right=Math.min(innerWidth,box.right,sc.right);
    if(right-left<300 || (doc && scope===document.body)){
      left=0; right=innerWidth;
    }
    const header=document.querySelector('#page-header,header[data-testid*="header"],main header,[role=banner],header');
    const h=rect(header);
    let top=Math.max(0,box.top||0,sc.top||0);
    if(h && h.right>left && h.top<130 && h.bottom<145 && h.bottom>0) top=Math.max(top,h.bottom);
    else if(top<10)top=Math.min(58,innerHeight*.1);
    const prompt=document.querySelector('#prompt-textarea,[data-testid="composer-text-input"],main form [contenteditable=true]');
    let composer=prompt?.closest('#thread-bottom-container,[data-testid="composer"],form')||document.getElementById('thread-bottom-container')||prompt;
    let bottom=Math.min(sc.bottom||innerHeight,innerHeight);
    let foot=rect(composer);
    if (prompt && (!foot || foot.height<1 || foot.top<top+95 || foot.top>innerHeight)) {
      composer=prompt;
      foot=rect(prompt);
    }
    if(foot && foot.width>0 && foot.top>top+95 && foot.top<innerHeight && foot.bottom>0)
      bottom=Math.min(bottom,foot.top-(composer===prompt?18:3));
    if(bottom-top<115) bottom=innerHeight;
    topEdge=Math.round(top);bottomEdge=Math.round(bottom);
    const width=Math.round(right-left);
    Object.assign(ui.app.style,{left:Math.round(left)+'px',width:width+'px',top:topEdge+'px',height:Math.max(120,bottomEdge-topEdge)+'px'});
    const theme=document.documentElement;
    const bg=[scope,document.body,theme].map(n=>getComputedStyle(n).backgroundColor).find(x=>x.startsWith('rgb('));
    const rgb=bg?.match(/\d+/g)?.map(Number);
    const dark=theme.matches('.dark,[data-theme=dark]')||document.body.matches('.dark,[data-theme=dark]')||
      (!theme.matches('.light,[data-theme=light]')&& (rgb ? rgb[0]+rgb[1]+rgb[2]<375 : matchMedia('(prefers-color-scheme: dark)').matches));
    ui.app.classList.toggle('dark',dark);
    if (width<780 && !ui.app.classList.contains('small') && list) {
      ui.app.classList.add('small');
      setNav(false);
      return;
    }
    ui.app.classList.toggle('small',width<780);
    const vertical=width-(list&&width>=780?ui.aside.offsetWidth:54)<525;
    if(ui.app.classList.toggle('vertical',vertical)!==actual){actual=vertical;labels();}
    const available=Math.max(150,bottomEdge-topEdge-158);
    ui.app.style.setProperty('--step',minmax(Math.floor(available/rows.length),13,27)+'px');
    const actors=[scope,scrollBox,header,composer].filter(Boolean);
    if (actors.length!==observedActors.length || actors.some((v,i)=>v!==observedActors[i])){
      ro.disconnect();
      for(const a of actors)ro.observe(a);
      observedActors=actors;
    }
    if(mode==='chat')onScroll();
  }
  function resize(){if(!frame)frame=requestAnimationFrame(layout);}
  const ro=new ResizeObserver(resize);
  function reveal(key){
    const b=buttons.get(key);if(!b||ui.app.hidden||b.hidden||ui.search.value)return;
    const r=rect(b),box=rect(ui.nav);
    if(r.top<box.top)ui.nav.scrollTop+=r.top-box.top-4;
    else if(r.bottom>box.bottom)ui.nav.scrollTop+=r.bottom-box.bottom+4;
  }
  function updateActive(){
    scrollFrame=0;
    if(mode!=='chat'||off||!scope)return;
    const target=topEdge+(bottomEdge-topEdge)*.25;
    let best=null,distance=Infinity;
    for(const [node,key] of visible){
      if(!node.isConnected)continue;
      const r=rect(node);if(r.height<=0||r.top>=bottomEdge||r.bottom<=topEdge)continue;
      const d=Math.max(r.top-target,target-r.bottom,0);
      if(d<distance){distance=d;best=key;}
    }
    if(best&&current!==best){current=best;labels();reveal(current);}
  }
  function onScroll(){if(mode==='chat'&&!scrollFrame)scrollFrame=requestAnimationFrame(updateActive);}
  function observe(scopeRoot,box,next){
    const changed=scrollBox!==box||scope!==scopeRoot;
    if(changed){
      scrollBox?.removeEventListener('scroll',onScroll);
      scrollBox=box;scope=scopeRoot;
      scrollBox.addEventListener('scroll',onScroll,{passive:true});
      io?.disconnect();visible.clear();
      io=new IntersectionObserver(entries=>{
        for (const e of entries) {
          const key=owners.get(e.target);
          if(e.isIntersecting && key && e.target.isConnected)visible.set(e.target,key);
          else visible.delete(e.target);
        }
        onScroll();
      },{root:box===document.scrollingElement?null:box});
    }
    const now=new Map();
    for(const row of next){
      for (const node of [row.user,...row.answers]){
        now.set(node,row.key);owners.set(node,row.key);io.observe(node);
      }
    }
    for(const n of live.keys())if(!now.has(n)){io.unobserve(n);visible.delete(n);}
    live=now;
  }
  function setNav(next,persist=false){
    ui.hide();list=next;ui.app.classList.toggle('list',list);
    ui.toggle.replaceChildren(TRView.icon(list?'collapse':'expand'));
    ui.toggle.setAttribute('aria-label',list?'收起为短线':'展开问题列表');
    ui.toggle.setAttribute('aria-expanded',String(list));
    if(persist)chrome.storage.local.set({list}).catch(()=>{});
    closeMenu();filter();layout();reveal(mode==='chat'?current:mode==='pair'?secondary:primary);
  }
  function labels(){
    const selected=mode==='chat'?current:primary;
    for(const [key,b] of buttons){
      const on=key===selected||mode==='pair'&&key===secondary;
      const side=mode==='pair'&&on?(key===primary?(actual?'上':'左'):(actual?'下':'右')):
        b.classList.contains('unavailable')?(Number.isFinite(map.get(key)?.fromBottom)||document.getElementById(anchors.get(key)||'')?'定位':'仅标题'):'';
      if(b.getAttribute('aria-pressed')!==String(on))b.setAttribute('aria-pressed',String(on));
      if(b.lastChild.textContent!==side)b.lastChild.textContent=side;
    }
    ui.swap.setAttribute('aria-label',actual?'交换上下两条':'交换左右两栏');
  }
  function closeMenu(){
    ui.prefs.hidden=ui.confirm.hidden=ui.sheet.hidden=true;
    ui.fill.setAttribute('aria-expanded','false');ui.more.setAttribute('aria-expanded','false');
  }
  function controls(){
    const {ready,blocked,stopped,remembered}=shelf();
    ui.remember.setAttribute('aria-pressed',String(remembered));
    ui.remember.disabled=blocked||!ready;
    ui.remember.lastChild.textContent=remembered?'已在本机记住此对话':'在本机记住此对话';
    ui.remember.setAttribute('aria-label',remembered?'关闭本机记忆并清除缓存':'在本机记住此对话');
    ui.detail.textContent=blocked?'当前页面仅支持临时阅读。':remembered?'已将目录与可用的文字正文保存在本机。再次点按可关闭并清除。':
      stopped?'已清除。当前页面不再写入，刷新后恢复临时记忆。':'默认暂存于当前标签页。开启后，目录、文字正文和阅读位置会保留在本机，直到手动清除。';
    ui.chapters.setAttribute('aria-pressed',String(grouped));
    ui.earlier.disabled=!scrollBox;
    ui.importer.disabled=!book?.cid;
    const only=rows.filter(r=>!r.user&&!available(r.key)).length;
    ui.summary.textContent=only?only+' 条仅标题':remembered?'已在本机记住':blocked||stopped?'仅本页':'本次暂存';
    for(const row of rows)if(!row.user)buttons.get(row.key)?.classList.toggle('unavailable',!available(row.key));
    labels();
  }
  function filter(){
    const term=list?norm(ui.search.value):'';
    let found=0;
    for(const group of groups){
      const collapsed=list&&group.header&&!term&&folded.has(group.id);
      if(group.header){
        group.header.hidden=!list||!!term;
        group.header.setAttribute('aria-expanded',String(!collapsed));
      }
      for(const b of group.items){
        b.hidden=!!collapsed||!!term&&!b.searchText.includes(term);
        if(!b.hidden)found++;
      }
    }
    ui.count.textContent=term?found+' / '+rows.length:'已收录 '+rows.length+' 条';
    ui.empty.hidden=!term||!!found;
  }
  function mergeArchive(records){
    if(!records.length)return;
    const seen=new Set(),items=[];
    for(const r of records){
      if(!r.key?.startsWith('id:')||seen.has(r.key))continue;
      seen.add(r.key);
      const match=map.get(r.key);
      if(match&&(match.title!==r.title||(r.rev&&match.rev&&match.rev!==r.rev))&&!Object.hasOwn(r,'anchor'))
        book.invalidate(r.key);
      items.push(match||model.stub(r));
      if(r.anchor)anchors.set(r.key,r.anchor);
    }
    const liveRows=map;
    const joined=model.merge(rows,items,-1);
    rows=joined.map(r=>liveRows.get(r.key)||r);
    map=new Map(rows.map(r=>[r.key,r]));
  }
  function historyForPage(){
    if(book&&book.cid===TRHistory.chatId())return;
    book?.close();
    book=TRHistory.create({
      current:()=>({rows,positions}),notice:ui.say,change:controls,
      available(key){
        if(map.has(key)){
          controls();
          if(mode!=='chat'&&ui.slots.some(p=>p.key===mode+'|'+key&&p.body.querySelector('.absent'))) {dirty.add(key);draw()}
        }
      },
      restore(meta){
        mergeArchive(meta.rows);
        for(const [key,y] of meta.positions||[])if(!positions.has(key))positions.set(key,y);
        directory();draw();reveal(mode==='chat'?current:primary);
      },
      cleared(){
        mode='chat';anchors.clear();positions.clear();rendered.clear();cost=0;
        rows=rows.filter(r=>r.user?.isConnected);map=new Map(rows.map(r=>[r.key,r]));
        closeMenu();ui.search.value='';directory();draw();ui.say('已清除本对话缓存，原对话保持不变。');
      }
    });
    book.start();
  }
  function directory(){
    const order=new Map();
    let group,lastChapter='';
    groups=[];
    rows.forEach((row,i)=>{
      row.index=i;
      row.chapter=TRHistory.chapter(row);
      const name=grouped?(row.chapter||lastChapter):'';
      if(!group||name!==lastChapter){
        group={items:[],id:name+'|'+row.key};
        groups.push(group);
        if(name){
          const h=TRView.btn('chapter words','down',name);h.dataset.group=group.id;
          h.append(name,el('span','','total'));
          group.header=h;
        }
        lastChapter=name;
      }
      let b=buttons.get(row.key);
      if(!b){
        b=TRView.btn('entry',null,row.title);b.dataset.key=row.key;
        b.append(el('span','','dash'),el('span','','num words'),el('span','','label words'),el('span','','side words'));
      }
      const no=String(i+1).padStart(2,'0');
      if(b.children[1].textContent!==no)b.children[1].textContent=no;
      if(b.children[2].textContent!==row.title){
        b.children[2].textContent=row.title;b.setAttribute('aria-label',row.title);
      }
      b.searchText=norm(row.title+' '+name);
      b.classList.toggle('past',!row.user);
      b.classList.toggle('unavailable',!row.user&&!available(row.key));
      order.set(row.key,b);
      group.items.push(b);
    });
    const nodes=[];
    for(const g of groups){
      if(g.header){g.header.lastChild.textContent=g.items.length;nodes.push(g.header)}
      nodes.push(...g.items);
    }
    for(const h of ui.nav.querySelectorAll('.chapter'))h.remove();
    for(const [k,b] of buttons)if(!order.has(k))b.remove();
    nodes.forEach((node,i)=>{if(ui.nav.children[i]!==node)ui.nav.insertBefore(node,ui.nav.children[i]||null)});
    buttons=order;
    ui.count.title='已收录的问题数量，可能未包括全部历史';filter();controls();
  }
  function supplement(){
    const show=ui.sheet.hidden;
    closeMenu();ui.hide();
    if(!show)return;
    const start=rows.length;
    const found=model.navigation(scope);
    if(found.length){mergeArchive(found);directory();draw();book?.schedule()}
    const added=rows.length-start;
    if(added>0){ui.search.value='';filter();ui.nav.scrollTop=0}
    ui.info.textContent=(added>0?'从网页目录新增 '+added+' 条标题。':'网页目录没有更多可识别的标题。')+
      '可向前查看一段，或选择本机导出文件，只导入当前对话。';
    ui.sheet.hidden=false;ui.fill.setAttribute('aria-expanded','true');
  }
  function moveOriginal(top){
    const box=scrollBox;
    if(!box)return;
    box.scrollTo({top:Math.max(0,top),behavior:'instant'});later(110);
  }
  function earlier(){
    if(!scrollBox)return;
    const first=rows.find(r=>r.user?.isConnected),sc=scrollBox;
    const before=sc.scrollTop;
    if(!first)return;
    const pos=before+rect(first.user).top-topEdge;
    // One explicit user action, one jump. No background crawling or fetch.
    const target=Math.max(0,Math.min(pos,before)-Math.max(200,sc.clientHeight*.8));
    if(before<2){ui.say('已到当前网页顶部。若仍有缺口，可导入对话 JSON。');return}
    const start=rows.length;
    const keep=book;
    moveOriginal(target);
    ui.info.textContent='正在等待网页显示更早的问答…';
    clearTimeout(locationTimer);
    locationTimer=setTimeout(()=>{
      if(keep!==book)return;
      scan();
      const added=rows.length-start;
      ui.info.textContent=added>0?'已新增 '+added+' 条。可继续向前，或直接点选问题。':'这一段未发现新提问。可继续向前，或导入导出的 JSON 文件。';
    },900);
  }
  function locate(row,original=false){
    if(!scrollBox||!row)return;
    const anchor=anchors.get(row.key);
    const dest=anchor&&document.getElementById(anchor);
    if(dest&&scope.contains(dest))moveOriginal(scrollBox.scrollTop+rect(dest).top-topEdge-10);
    else if(Number.isFinite(row.fromBottom)){
      moveOriginal(scrollBox.scrollHeight-row.fromBottom-12);
    }else{
      if(!list)setNav(true);
      if(ui.sheet.hidden)supplement();
      ui.info.textContent='这条提问只有标题。可向前查看，或导入存档补充正文。';
      return;
    }
    pendingMove={key:row.key,original,mode};
    clearTimeout(locationTimer);locationTimer=setTimeout(()=>{
      if(!pendingMove)return;
      pendingMove=null;ui.say('未能定位这条原文，试试「补齐目录」。');
    },2300);
  }
  function backTo(key){
    const row=map.get(key);
    save(); mode='chat';draw();
    if(row?.user?.isConnected)jump(row);
    else locate(row,true);
  }
  function jump(row){
    if(!row.user?.isConnected) {
      if(available(row.key)){primary=row.key;mode='one';draw();}
      else locate(row,true);
      return;
    }
    if(list && ui.app.clientWidth < 1270)setNav(false);
    const sc=scrollBox;
    sc.scrollTop+=rect(row.user).top-topEdge-12;
    current=row.key;labels();reveal(current);
  }
  function drawPane(pane,row,replace=false){
    if(!row)return;
    const posKey=mode+'|'+row.key;
    const pinned=pane===ui.slots[0];
    const caption='第 '+(row.index+1)+' 轮';
    pane.index.replaceChildren();
    if(mode==='pair')pane.index.append(TRView.icon(pinned?'pin':'pair'));
    pane.index.append(caption+(mode==='pair'?(pinned?' · 已固定':' · 对照'):''));
    pane.scroll.setAttribute('aria-label',caption+' '+row.title);
    const liveNow=!!row.user?.isConnected;
    pane.home.disabled=!liveNow&&!Number.isFinite(row.fromBottom)&&!anchors.has(row.key);
    if(pane.key!==posKey||replace){
      const oldTop=pane.key===posKey?pane.scroll.scrollTop:positions.get(posKey)||0;
      const cached=rendered.get(row.key);
      let data=cached;
      pane.ticket=null;
      if(liveNow && (!cached||replace||cached.source)){
        const rebuilt=content.snapshot(row);
        if(rebuilt.ok||!cached||cached.title!==row.title){data=rebuilt;remember(row,data);}
      }
      if(!data?.ok&&book?.get(row.key)){
        data=TRArchive.revive(row,book.get(row.key));remember(row,data);
      }
      pane.text=data?.text||null;pane.copy.hidden=!pane.text;
      if(!data){
        pane.body.replaceChildren(el('div',row.title,'question'));
      }else pane.body.replaceChildren(data.frag.cloneNode(true));
      if(!data?.ok && book?.has(row.key)&&!book.get(row.key)){
        const pending=el('div','正在打开本机记录…','absent');pane.body.append(pending);
        const ticket=pane.ticket={};
        book.load(row).then(record=>{
          if(ticket!==pane.ticket||pane.key!==posKey||!map.has(row.key))return;
          if(record){pane.key=null;drawPane(pane,map.get(row.key))}
          else pending.textContent='正文未保留，请用「补齐目录」重新定位。';
        });
      }else if(!data?.ok) {
        const missing=el('div',liveNow?'正在等待这轮回答显示。':'仅有标题，可用「补齐目录」查找原文。','absent');
        const retry=el('button',row.user?'查看原文':'返回原对话加载历史');retry.type='button';retry.dataset.source='';
        missing.append(retry);pane.body.append(missing);
      }
      pane.key=posKey;
      pane.scroll.scrollTop=oldTop;
    }
    content.lend(row,pane.tools,()=>backTo(row.key));
    if(!liveNow){
      pane.index.append(rendered.get(row.key)?.source==='存档'?' · 存档':available(row.key)?' · 缓存':' · 仅标题');
      if(!pane.text&&book?.get(row.key))pane.text=book.get(row.key).text;
      pane.copy.hidden=!pane.text;
    }else pane.copy.hidden=true;
  }
  function draw(){
    ui.hide();ui.status.hidden=true;
    ui.app.hidden=off||!rows.length;
    if(ui.app.hidden)return;
    if(!map.has(primary))primary=map.has(current)?current:rows.at(-1).key;
    if(!map.has(secondary)||secondary===primary){
      const i=map.get(primary).index;
      const neighbor=[rows[i+1],rows[i-1]].find(r=>r&&(r.user||available(r.key)))||
        rows.find(r=>r.key!==primary&&(r.user||available(r.key)))||rows[i+1]||rows[i-1];
      secondary=neighbor?.key||'';
    }
    if(mode==='pair'&&!secondary)mode='one';
    ui.app.classList.toggle('reading',mode!=='chat');ui.app.classList.toggle('pair',mode==='pair');
    ui.stage.hidden=mode==='chat';ui.slots[1].root.hidden=ui.swap.hidden=mode!=='pair';
    for(const [name,b,label] of [['one',ui.one,'单条阅读'],['pair',ui.pair,'双栏对照']]){
      b.setAttribute('aria-pressed',String(mode===name));
      b.setAttribute('aria-label',mode===name?'关闭'+label+'，返回原对话':label);
    }
    if(rows.length<2)ui.pair.setAttribute('aria-label','双栏对照需要至少两轮问答');
    const selected=mode==='chat'?[]:mode==='one'?[primary]:[primary,secondary];
    // Release both sides before exchanging them, so neither can borrow a toolbar twice.
    ui.slots.forEach((p,i)=>{
      if(!selected[i])release(p);
      else if(p.key!==mode+'|'+selected[i])content.release(p.tools);
    });
    selected.forEach((k,i)=>drawPane(ui.slots[i],map.get(k),dirty.has(k)));
    dirty.clear();labels();resize();
  }
  function switchMode(next){
    if(!rows.length)return;
    closeMenu();pendingMove=null;
    if(next==='pair'&&rows.length<2){ui.say('双栏对照需要两轮问答，请先在原对话中加载更多内容。');return;}
    save();
    if(mode==='chat'){updateActive();primary=current||rows.at(-1).key;secondary='';}
    mode=mode===next?'chat':next;
    if(list&&ui.app.classList.contains('small'))setNav(false);
    draw();reveal(mode==='chat'?current:primary);
  }
  function choose(key){
    const row=map.get(key);if(!row)return;
    closeMenu();ui.hide();pendingMove=null;
    if(!row.user?.isConnected&&!available(key)){locate(row,mode==='chat');return;}
    if(mode==='chat')return jump(row);
    save();
    if(mode==='one')primary=key;
    else if(key!==primary)secondary=key;
    if(list&&ui.app.classList.contains('small'))setNav(false);
    draw();reveal(key);
  }
  function scan(){
    clearTimeout(tick);tick=0;
    if(!chrome.runtime?.id){dispose();return;}
    if(off)return;
    if(location.pathname!==pageKey){route();return;}
    if(!ui.host.isConnected)document.body.append(ui.host);
    const root=model.main();
    if(!root)return;
    const fresh=model.read(root,map);
    if(!fresh.length){
      // Preserve stable keys across the empty frames between virtual windows.
      if(scope&&!scope.isConnected){ui.app.hidden=true;ui.slots.forEach(p=>content.release(p.tools))}
      return;
    }
    if(waitingForRoute){
      if(fresh.every(x=>routePending.has(x.user)))return;
      waitingForRoute=false;routePending=false;
    }
    const scroller=model.scrollBox(fresh[0].user);
    const scrollTop=scroller.scrollTop, bottom=scroller.scrollHeight-scrollTop;
    const direction=(lastTop!=null&&scrollTop<lastTop-5)||(lastBottom!=null&&bottom>lastBottom+5)?-1:1;
    lastTop=scrollTop;lastBottom=bottom;
    if(branchKey){
      const split=rows.findIndex(r=>r.key===branchKey);
      const visible=fresh.some(r=>r.key===branchKey);
      if(split>=0&&(!visible||fresh.some(r=>r.key===branchKey&&!model.same(rows[split],r)))){
        for(const r of rows.slice(split)){
          book?.invalidate(r.key);removeCache(r.key);map.delete(r.key);
          positions.delete('pair|'+r.key);positions.delete('one|'+r.key);
        }
        rows=rows.slice(0,split);branchKey='';
      }
    }
    observe(root,scroller,fresh);
    const start=scrollBox===document.scrollingElement?0:rect(scrollBox).top;
    let changed=false;
    for(const row of fresh){
      const prev=map.get(row.key);
      if(row.key.startsWith('id:')&&(fresh.length<60||!prev?.user))row.fromBottom=bottom-(rect(row.user).top-start);
      else row.fromBottom=prev?.fromBottom;
      if(prev?.title===row.title&&row.rev===prev.rev)row.chapter=prev.chapter;
      if(!model.same(prev,row)){
        changed=true;
        if(prev&&(prev.title!==row.title||prev.rev&&row.rev&&prev.rev!==row.rev)){
          book?.invalidate(row.key);removeCache(row.key);
          positions.delete('one|'+row.key);positions.delete('pair|'+row.key);
        }
        if(row.answers.length)dirty.add(row.key);
      }
    }
    if(!book||book.cid!==TRHistory.chatId())changed=true;
    if(!changed && rows.filter(r=>r.user).length===fresh.length && !ui.app.hidden){
      if(mode!=='chat')refreshTools();
      return;
    }
    const next=model.merge(rows,fresh,direction);
    rows=next;
    const previous=map;
    map=new Map(rows.map(r=>[r.key,r]));
    historyForPage();
    for(const [key,row] of previous){
      if(!map.has(key)){
        removeCache(key);book.invalidate(key);positions.delete('one|'+key);positions.delete('pair|'+key);
      }else if(row.user&&!map.get(key).user&&!book.has(key)&&row.answers.length&&!row.user.isConnected){
        book.capture(row);
      }
    }
    for(const row of fresh)if(!model.same(previous.get(row.key),row))book.capture(row);
    book.schedule();
    for(const k of dirty)if(mode==='chat'||k!==primary&&k!==secondary)removeCache(k);
    const missingCurrent=!map.get(current)?.user;
    if(missingCurrent)current=fresh.at(-1).key;
    if(mode!=='chat'&&!map.has(primary)){mode='chat';primary=secondary='';}
    directory();draw();
    if(pendingMove&&map.get(pendingMove.key)?.user?.isConnected){
      const target=pendingMove;pendingMove=null;
      if(target.mode===mode)choose(target.key);
    }
    if(mode==='chat' && missingCurrent)requestAnimationFrame(()=>{if(mode==='chat')reveal(current)});
  }
  function refreshTools(){
    if(mode==='chat')return;
    const keys=mode==='pair'?[primary,secondary]:[primary];
    keys.forEach((key,i)=>content.lend(map.get(key),ui.slots[i].tools,()=>backTo(key)));
  }
  function later(ms=130){if(!tick&&!off)tick=setTimeout(scan,ms);}
  function route(){
    if(location.pathname===pageKey)return;
    const prior=pageKey;
    pageKey=location.pathname;
    if(!/\/c\//.test(prior)&&/\/c\//.test(pageKey)&&scope?.isConnected){later();return;}
    routePending=new Set(rows.flatMap(r=>r.user?[r.user]:[]));
    waitingForRoute=routePending.size>0;clean();later(75);
  }
  function textSettled(){
    streamTimer=0;
    if(!book||off)return;
    for(const key of changedText){
      const row=map.get(key);
      if(row?.user?.isConnected){
        row.chapter='';book.capture(row,true);
      }
    }
    changedText.clear();book.schedule();
  }
  function update(){
    paintTimer=0;
    if(off||mode==='chat')return;
    for(const [i,key] of [primary,secondary].entries()){
      if(i&&mode!=='pair')continue;
      if(dirty.has(key)&&map.get(key)?.user?.isConnected){
        const row=map.get(key);
        drawPane(ui.slots[i],row,true);
        dirty.delete(key);
      }
    }
  }
  function changed(records){
    if(!chrome.runtime?.id){dispose();return;}
    if(location.pathname!==pageKey)route();
    if(off)return;
    let toolChange=false,structure=false;
    for(const rec of records){
      const node=rec.target.nodeType===Node.ELEMENT_NODE?rec.target:rec.target.parentElement;
      if(!node||node===ui.host)continue;
      if(node===document.documentElement && rec.type==='attributes'){resize();continue;}
      if(rec.type==='attributes'&&['hidden','aria-hidden','inert'].includes(rec.attributeName)){
        if(live.has(node)||node.matches(model.markers+','+model.headings)||node.querySelector(model.markers+','+model.headings))structure=true;
        continue;
      }
      if(node.closest('[data-ab-tools]'))continue;
      if(node.closest('#thread-bottom-container,form,#prompt-textarea,header')){resize();continue;}
      if(!scope||!scope.isConnected||waitingForRoute){
        if(scope || rec.type==='attributes' || rec.type==='childList' && [...rec.addedNodes].some(n=>n.nodeType===1&&(n.matches(model.markers+','+model.headings)||n.querySelector(model.markers+','+model.headings))))structure=true;
        continue;
      }
      if(rec.type==='attributes')structure=true;
      let k;
      for(let parent=node;parent&&parent!==scope;parent=parent.parentElement){
        if(live.has(parent)){k=live.get(parent);break;}
      }
      const changes=rec.type==='childList'?[...rec.addedNodes,...rec.removedNodes]:[];
      if(changes.length&&changes.every(n=>n.nodeType===1&&n.matches('[data-ab-tools]'))){
        toolChange=true;continue;
      }
      if(k){
        const row=map.get(k);
        if(row?.user?.contains(node)){
          const title=model.title(row.user);
          if(row.title!==title){
            row.title=title;row.chapter='';book?.invalidate(k);removeCache(k);directory();
          }
        }
        changedText.add(k);
        clearTimeout(streamTimer);streamTimer=setTimeout(textSettled,650);
        if(mode!=='chat'&&(k===primary||mode==='pair'&&k===secondary)){
          dirty.add(k);
          if(!paintTimer)paintTimer=setTimeout(update,360);
        }else removeCache(k);
      }
      if(!k && changes.some(n=>n.nodeType===1 && (live.has(n)||n.matches(model.markers+','+model.headings)||n.querySelector(model.markers+','+model.headings)))){
        structure=true;
      }
    }
    if(structure)later();
    else if(toolChange)refreshTools();
  }
  const mo=new MutationObserver(changed);
  mo.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[
    'data-message-id','data-turn','data-turn-id','data-message-author-role','hidden','aria-hidden','inert',
    'data-turn-key','data-conversation-role','data-transcript-key','data-turn-response','data-accepted-prompt-id',
    'data-final-response','data-chatgpt-assistant-response','data-response-body','data-talvt-turn-state','data-is-streaming'
  ]});
  const themeObserver=new MutationObserver(resize);
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']});
  on(life.signal,'abort',()=>themeObserver.disconnect());
  function hintButton(btn){
    if(!btn)return;
    const row=map.get(btn.dataset.key);
    if(row){
      const label=btn.children[2];
      const message=!row.user?row.title+(available(row.key)?'（可从缓存阅读）':'（仅有标题，尝试定位原文）'):row.title;
      if(!list||label.scrollHeight>label.clientHeight+1||!row.user)ui.hint(btn,message,false);
      else ui.hide();
    }else if(btn.getAttribute('aria-label'))ui.hint(btn,btn.getAttribute('aria-label'),list||!ui.aside.contains(btn));
  }
  on(ui.app,'pointerover',e=>{
    const b=e.target.closest('button');
    if(e.pointerType==='mouse'&&b&&!b.contains(e.relatedTarget))hintButton(b);
  });
  on(ui.app,'pointerout',e=>{
    const b=e.target.closest('button');
    if(b&&!b.contains(e.relatedTarget)){ui.hide();lastHovered=null;}
  });
  on(ui.app,'focusin',e=>{if(e.target.matches('button:focus-visible'))hintButton(e.target)});
  on(ui.app,'focusout',ui.hide);on(ui.nav,'scroll',ui.hide,{passive:true});
  on(ui.nav,'click',e=>{
    const h=e.target.closest('.chapter');
    if(h){
      const id=h.dataset.group;
      if(folded.has(id))folded.delete(id);else folded.add(id);
      filter();return;
    }
    const b=e.target.closest('.entry');if(!b)return;
    if(!list&&e.pointerType==='touch'&&lastHovered!==b){hintButton(b);lastHovered=b;return;}
    lastHovered=null;choose(b.dataset.key);
  });
  on(ui.search,'input',()=>{ui.hide();closeMenu();filter();ui.nav.scrollTop=0});
  on(ui.search,'keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){
      e.preventDefault();
      if(ui.search.value){ui.search.value='';filter()}
      else ui.search.blur();
    }else if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      const first=[...buttons.values()].find(b=>!b.hidden);
      if(first)choose(first.dataset.key);
    }
  });
  on(ui.fill,'click',supplement);
  on(ui.earlier,'click',earlier);
  on(ui.more,'click',()=>{
    const show=ui.prefs.hidden;closeMenu();ui.hide();
    ui.prefs.hidden=!show;ui.more.setAttribute('aria-expanded',String(show));
  });
  function confirmClear(){closeMenu();ui.confirm.hidden=false;ui.cancel.focus()}
  on(ui.remember,'click',e=>{
    if(!e.isTrusted)return;
    if(shelf().remembered)confirmClear();
    else{closeMenu();book?.enable()}
  });
  on(ui.erase,'click',confirmClear);
  on(ui.cancel,'click',closeMenu);
  on(ui.remove,'click',e=>{if(e.isTrusted)book?.erase()});
  on(ui.chapters,'click',()=>{
    grouped=!grouped;folded.clear();directory();controls();
    chrome.storage.local.set({grouped}).catch(()=>{});
  });
  on(ui.importer,'click',e=>{
    if(!e.isTrusted||!book?.cid)return;
    const active=book;
    // Keep the file input detached so the page cannot read selected files.
    const input=el('input');input.type='file';input.accept='.json,application/json';input.multiple=true;
    input.addEventListener('change',async()=>{
      if(!input.files.length||book!==active)return;
      ui.info.textContent='正在本机查找当前对话…';
      try{
        const records=await TRArchive.importFiles(input.files,active.cid);
        if(book!==active||location.pathname!==pageKey)return;
        const connected=rows.filter(r=>r.user?.isConnected&&r.key.startsWith('id:'));
        const ids=new Set(records.map(r=>r.key));
        if(connected.length&&!connected.some(r=>ids.has(r.key)))
          throw new Error('存档和当前页面没有相同的提问 ID，无法安全合并分支。');
        const lastCommon=records.findLastIndex(r=>map.has(r.key));
        const collision=records.findIndex(r=>{
          const current=map.get(r.key);
          return current?.user&&current.rev&&r.rev&&current.rev!==r.rev&&current.rev.length>24;
        });
        const usable=collision>=0?records.slice(0,collision+1):records;
        if(!usable.length||lastCommon<0)throw new Error('当前分支与存档有差异，请用更新的存档。');
        const n=rows.length;
        const material=usable.map(r=>{
          const orig=map.get(r.key);
          return orig||{...model.stub(r),chapter:r.text.match(/^#{1,3}\s*(第[零〇一二三四五六七八九十百千万两0-9]+章)/m)?.[1]||''};
        });
        mergeArchive(material);
        let count=0;
        for(const r of usable){
          const row=map.get(r.key);
          if(!row||row.user||!r.text||r.text.length>TRArchive.max||!shelf().ready)continue;
          if(row.rev&&r.rev&&row.rev!==r.rev)continue;
          book.put(r.key,{...r,title:row.title});removeCache(r.key);dirty.add(r.key);count++;
        }
        ui.search.value='';closeMenu();directory();draw();book.schedule();
        ui.nav.scrollTop=0;
        ui.say('新增 '+(rows.length-n)+' 条提问，导入 '+count+' 条正文。'+(shelf().remembered?'':'可在目录设置中开启本机记忆。'));
      }catch(err){if(active===book)ui.info.textContent=err.message||'导入失败，请检查文件。'}
      finally{input.value=''}
    },{once:true});
    input.click();
  });
  on(ui.toggle,'click',()=>setNav(!list,true));
  on(ui.one,'click',()=>switchMode('one'));
  on(ui.pair,'click',()=>switchMode('pair'));
  on(ui.swap,'click',()=>{save();[primary,secondary]=[secondary,primary];draw();reveal(primary);});
  ui.slots.forEach((p,i)=>{
    const back=()=>backTo(i?secondary:primary);
    on(p.home,'click',back);
    on(p.scroll,'scroll',()=>{
      if(mode!=='chat'&&p.key){positions.set(p.key,p.scroll.scrollTop);book?.schedule(true)}
    },{passive:true});
    on(p.copy,'click',async e=>{
      if(!p.text||!e.isTrusted)return;
      try{await navigator.clipboard.writeText(p.text);ui.say('已复制正文 Markdown')}
      catch{ui.say('未能写入剪贴板，请手动选择正文。')}
    });
    on(p.body,'click',async e=>{
      const b=e.target.closest('button');
      if(!b||!e.isTrusted)return;
      if(b.hasAttribute('data-source'))back();
      else if(b.hasAttribute('data-code')){
        try {await navigator.clipboard.writeText(b.parentElement.querySelector('code').textContent);ui.say('已复制代码');}
        catch {ui.say('浏览器未允许写入剪贴板，请选中代码后复制。');}
      }
    });
  });
  on(document,'keydown',e=>{
    if(off||e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
    if(document.querySelector('dialog[open],[role=dialog][aria-modal=true]'))return;
    if(e.target.closest?.('input,textarea,[contenteditable=true]') && e.target!==ui.host)return;
    if(!ui.sheet.hidden||!ui.prefs.hidden||!ui.confirm.hidden){closeMenu();return}
    if(mode!=='chat')switchMode(mode);
    else if(list)setNav(false,true);
  });
  on(document,'pointerdown',e=>{
    if(e.target!==ui.host){ui.hide();closeMenu();if(list && ui.app.classList.contains('small'))setNav(false);}
  },{capture:true});
  on(document,'click',e=>{
    const button=e.target.closest?.('button');if(!button||!scope?.contains(button))return;
    const name=button.getAttribute('aria-label')||button.dataset.testid||'';
    if(!/previous (?:response|version)|next (?:response|version)|regenerate|retry|edit message|重新生成|编辑消息|上一个回复|下一个回复/i.test(name))return;
    const turn=button.closest('[data-turn-key],article,section,[data-turn]');
    const row=turn&&rows.find(r=>r.user&&(turn.contains(r.user)||r.answers.some(a=>turn.contains(a))));
    if(row){branchKey=row.key;setTimeout(()=>{if(branchKey===row.key)branchKey=''},15000)}
  },{capture:true});
  on(window,'resize',resize,{passive:true});
  on(window,'popstate',route);
  if(window.navigation)on(window.navigation,'currententrychange',route);
  on(window,'pagehide',()=>{clean();waitingForRoute=false;routePending=false;});
  on(window,'pageshow',()=>later(20));
  on(ui.host,'tr-dispose',dispose);
  chrome.runtime.onMessage.addListener((msg,s)=>{
    if(s.id!==chrome.runtime.id||msg.type!=='turn-reader-toggle')return;
    off=!off;
    if(off)clean();
    else{waitingForRoute=false;scan();}
  });
  const fallback=setInterval(()=>{
    if(!chrome.runtime?.id){dispose();return;}
    if(location.pathname!==pageKey)route();
    else if(!off && !document.hidden && scope && !scope.isConnected)later(30);
  },1250);
  chrome.storage.local.get(['list','grouped']).then(prefs=>{
    grouped=prefs.grouped!==false;
    if(rows.length)directory();
    if(prefs.list===true)setNav(true);
  }).catch(()=>{});
  scan();
})();
