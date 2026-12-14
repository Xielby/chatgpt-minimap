const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'),{resolve}=require('node:path');
const temp=fs.mkdtempSync(resolve(require('node:os').tmpdir(),'tr-history-'));
const actual=resolve(process.env.TURN_READER||__dirname);
console.log('History fixtures',temp);
const wait=n=>new Promise(r=>setTimeout(r,n));
function turn(i){
 const question=(i<=4?'第三章':i<=7?'第四章':'第五章')+' 例题 '+i;
 return `<div data-virtualized-turn><div data-turn-key="grp${i}"><div data-talvt-turn-state="complete">
   <div data-turn-transcript="live">
    <div data-transcript-key="user-message-${i}"><h4 class="sr-only" data-conversation-role="user">You said:</h4><div data-accepted-prompt-id="q${i}">${question}</div></div>
    <div data-turn-response="answer"><div data-final-response data-chatgpt-assistant-response><h4 class="sr-only" data-conversation-role="assistant">ChatGPT said:</h4>
    <div data-response-body="a${i}"><div class="markdown"><h2>答案 ${i}</h2>
    <p>READ-${i}-ONLY</p><span data-math-source="z^{${i}}">eq</span><pre><code>line${i}</code></pre>
    <table><tr><th>名称</th><th>序号</th></tr><tr><td>例题</td><td>${i}</td></tr></table>
    <div data-widget></div><p aria-hidden="true">SKIP-ME</p>${'<p>等式两侧作相同变换。</p>'.repeat(30)}</div></div></div></div>
   </div>
  </div></div></div>`;
}
const template=ids=>ids.map(turn).join('');
const pageHtml=(ids)=>`<!doctype html><meta charset="UTF-8"><style>*{box-sizing:border-box}html,body{margin:0} main{height:100vh}header{height:48px}#thread{height:calc(100vh - 120px);overflow:auto;overflow-anchor:none}#history{padding-top:6000px}.sr-only{display:none}#prompt-textarea{padding:8px}</style>
<main><header id="page-header">课堂</header><div id="thread"><div id="history">${template(ids)}</div>
<nav aria-label="Conversation navigation"><a href="#message-q6">第四章 例题 6</a><a href="#message-q7">第四章 例题 7</a><a href="#message-q8">第五章 例题 8</a><a href="https://unrelated.invalid/#message-wrong">Ignore</a></nav>
</div><form id="thread-bottom-container"><div contenteditable="true" id="prompt-textarea">DRAFT</div></form></main>
<script>document.querySelector('#thread').scrollTop=5200</script>`;
function archiveDoc(){
 const mapping={root:{id:'root',parent:null,message:null}};
 let p='root';
 for(let i=1;i<=10;i++){
   const q='q'+i,a='a'+i;
   mapping[q]={id:q,parent:p,message:{author:{role:'user'},id:q,content:{parts:['练习 '+i]}}};
   mapping[a]={id:a,parent:q,message:{author:{role:'assistant'},channel:'final',id:a,content:{parts:['## 导入的解答 '+i+'\n\nLOCAL-'+i+' '+`\\(x^2\\)`+'\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n<script>alert(1)</script> ![photo](https://unrelated.invalid/image)']}}};
   p=a;
 }
 mapping.branch={id:'branch',parent:'q2',message:{author:{role:'assistant'},content:{parts:['OTHER BRANCH']}}};
 return [{id:'other',current_node:'none',mapping:{none:{message:{author:{role:'user'},content:{parts:['PRIVATE OTHER']}}}}},{conversation_id:'alpha',current_node:p,mapping}];
}
(async()=>{
const ctx=await chromium.launchPersistentContext('',{locale:'zh-CN',channel:'chromium',headless:true,viewport:{width:1540,height:904},args:['--disable-extensions-except='+actual,'--load-extension='+actual,'--disable-background-networking','--disable-sync']});
const errors=[],requests=[];
ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
await ctx.route(/^https?:/,r=>{
 const u=new URL(r.request().url());
 if(u.hostname!=='chatgpt.com'){requests.push(u.origin);return r.abort()}
 return r.fulfill({contentType:'text/html',body:pageHtml(u.pathname.endsWith('/other')?[85]:[8,9,10])});
});
let p=await ctx.newPage();
const scope=s=>p.locator('#tr-reading-root '+s);
const click=s=>scope(s).first().click({timeout:4000});
const index=()=>scope('.entry').evaluateAll(els=>els.map(e=>e.dataset.key));
const keys=items=>items.map(n=>'id:q'+n);
const count=async n=>{
 for(let i=0;i<25;i++){if((await index()).length===n)return;await wait(100)}
 assert.equal((await index()).length,n)
};
const select=i=>click('[data-key="id:q'+i+'"]');
const snap=async name=>{await p.mouse.move(400,50);await wait(130);await p.screenshot({path:resolve(temp,name+'.png')})};
const show=async(ids,scroll)=>{
 await p.evaluate(({html,scroll})=>{document.querySelector('#history').innerHTML=html;document.querySelector('#thread').scrollTop=scroll},{html:template(ids),scroll});
 await wait(690);
};
const open=async()=>{await p.goto('https://chatgpt.com/g/myproject/c/alpha');await wait(800);if(!await scope('.app.list').count())await click('.title .icon')};
try{
 await open();assert.equal(await scope('.summary').textContent(),'本次暂存');await count(3);
 await show([6,7,8],4300);await count(5);
 await p.evaluate(()=>document.querySelector('#history').replaceChildren());await wait(250);
 await show([1,2,3],600);await count(8);
 assert.deepEqual(await index(),keys([1,2,3,6,7,8,9,10]));
 await show([4,5],2300);await count(10);assert.deepEqual(await index(),keys([1,2,3,4,5,6,7,8,9,10]));
 await show([3,4,5,6],3000);await count(10);assert.deepEqual(await index(),keys([1,2,3,4,5,6,7,8,9,10]));
 await show([8,9,10],5200);await count(10);
 console.log('3 → 5 → disjoint 8 → gap filled 10, stable order');
 await p.reload();await count(10);await wait(450);assert.deepEqual(await index(),keys([1,2,3,4,5,6,7,8,9,10]));
 await scope('input[type=search]').fill('第三章 例题 2');assert.equal(await scope('.entry:visible').count(),1);
 await scope('input[type=search]').press('Enter');
 await scope('.pane .answer').getByText('READ-2-ONLY').first().waitFor({timeout:2000});
 assert.equal(await scope('.pane math').count(),1);assert.equal(await scope('.pane .answer table').count(),1);
 assert(!(await scope('.pane .answer').first().textContent()).includes('SKIP-ME'));
 await scope('.pane .scroll').first().evaluate(n=>n.scrollTop=166);await wait(910);
 await p.reload();await count(10);await wait(280);await select(2);
 await scope('.pane .answer').getByText('READ-2-ONLY').first().waitFor({timeout:2000});
 assert.equal(await scope('.pane .scroll').first().evaluate(n=>n.scrollTop),166);
 await scope('input[type=search]').fill('');await click('.chapter');assert.equal(await scope('.entry:visible').count(),6);await click('.chapter');
 await click('.mode:last-child');await select(9);
 assert((await scope('.pane').first().textContent()).includes('READ-2-ONLY'));
 assert((await scope('.pane').last().textContent()).includes('READ-9-ONLY'));
 await click('.language');
 assert.match(await scope('.pane .index').first().textContent(),/Pinned · Cached/);
 assert.equal(await scope('.pane .code-copy').first().textContent(),'Copy code');
 assert.match(await scope('.pane .answer').first().textContent(),/View graphic or interactive content in chat/);
 assert.equal(await scope('.tools-extra:visible').first().textContent(),'Copy text');
 await click('.language');
 assert.equal(await scope('.pane .code-copy').first().textContent(),'复制代码');
 await snap('history-pair');
 await click('.mode:last-child');
 await click('.settings');await snap('memory');await click('.sheet button[aria-label="在本机记住此对话"]');
 await wait(700);assert.equal(await scope('.summary').textContent(),'已在本机记住');
 const tab=p;p=await ctx.newPage();await tab.close();await open();await count(10);
 await select(1);await scope('.answer').getByText('READ-1-ONLY').first().waitFor({timeout:2300});
 console.log('refresh, search, chapters, original math/table/code, disk reopen passed');
 await click('.settings');await click('.sheet button[aria-label="清除本对话缓存"]');await click('.confirm .danger');await count(3);
 await p.reload();await wait(750);await count(3);
 await click('button[aria-label="补齐目录"]');await count(5);
 assert.deepEqual(await index(),keys([6,7,8,9,10]));
 await snap('supplement');
 await click('button[aria-label="查看更早一段"]');
 assert(await p.locator('#thread').evaluate(d=>d.scrollTop<5200));
 const selectFile=async obj=>{
   const pending=p.waitForEvent('filechooser',{timeout:3000});await click('[aria-label="导入本对话的 JSON"]');
   const dialog=await pending;await dialog.setFiles({name:'conversations-000.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
   await wait(330);
 };
 await selectFile([{id:'not-alpha'}]);assert((await scope('.sheet .explain').first().textContent()).includes('没有当前对话'));
 await selectFile(archiveDoc());await count(10);await select(1);
 await wait(400);assert((await scope('.pane .answer').first().textContent()).includes('LOCAL-1'));
 assert.equal(await scope('.pane math').count(),1);assert.equal(await scope('.pane table').count(),1);
 assert.equal(await scope('.pane img,.pane script,.pane iframe').count(),0);
 assert(!(await scope('nav').textContent()).includes('PRIVATE OTHER'));
 await click('.mode:last-child');await select(2);
 assert(!(await scope('.stage').textContent()).includes('OTHER BRANCH'));
 await click('.language');
 assert.match(await scope('.pane .index').first().textContent(),/Pinned · Imported/);
 assert.match(await scope('.pane .answer').first().textContent(),/photo · View in chat/);
 await click('.language');
 await snap('imported');
 assert.equal(await p.locator('#prompt-textarea').textContent(),'DRAFT');
 await p.reload();await count(10);await select(1);await scope('.answer').getByText(/LOCAL-1/).first().waitFor({timeout:2200});
 await p.evaluate(()=>{history.pushState({},'','/c/other');document.querySelector('#history').replaceChildren()});
 await show([85],5200);await count(1);
 assert(!(await scope('.stage').isVisible()));
 assert.deepEqual(await index(),keys([85]));
 await wait(420);await open();await count(10);
 await select(1);await scope('.answer').getByText(/LOCAL-1/).first().waitFor({timeout:2000});
 const before=p;p=await ctx.newPage();await before.close();
 await open();await count(3);assert(!(await scope('nav').textContent()).includes('练习 1'));
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 console.log('clear, native index, manual jump, file isolation, active branch, inert rendering, tab reload and route change passed');
 console.log('PASS history');
}catch(e){console.error(e,await index(),errors);await snap('error');process.exitCode=1}
finally{await ctx.close()}
})()
