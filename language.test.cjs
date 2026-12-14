'use strict';
// Synthetic pages only. Do not require a ChatGPT account or an actual export.
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {chromium} = require('playwright');
const root = resolve(process.env.TURN_READER || __dirname);
const questions = ['Chapter 3: Compare two examples', '复制代码', '<img>', '', '第五章 示例'];
const fixture = `<!doctype html><meta charset="utf-8">
<style>body{margin:0}main{height:100vh}header{height:52px}#thread{overflow:auto;height:calc(100vh - 120px)}</style>
<main><header>Sample chat</header><div id="thread">${questions.map((q,i) => `
<article data-turn="user"><div data-message-author-role="user" data-message-id="u${i}">${q}</div></article>
<article data-turn="assistant"><div data-message-author-role="assistant" data-message-id="a${i}">
<div class="markdown"><p>Compare 复制代码 ${i}</p><pre><code>const label = "复制代码";</code></pre>
<div data-widget></div>${'<p>Scrolling sample.</p>'.repeat(55)}</div></div></article>`).join('')}</div>
<form id="thread-bottom-container"><div id="prompt-textarea" contenteditable="true">DRAFT</div></form></main>`;

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel:'chromium', headless:true, locale:'en-US', viewport:{width:1400,height:850},
    args:['--disable-extensions-except='+root, '--load-extension='+root, '--disable-background-networking','--disable-sync']
  });
  ctx.setDefaultTimeout(5500);
  const errors = [];
  ctx.on('page', page=>page.on('pageerror', e=>errors.push(e.message)));
  await ctx.route('**/*', route=>{
    const url = new URL(route.request().url());
    if(url.hostname==='chatgpt.com' && route.request().resourceType()==='document')
      return route.fulfill({contentType:'text/html;charset=utf-8', body:fixture});
    return route.abort();
  });
  const ui = (page,s) => page.locator('#tr-reading-root '+s);
  const open = async name => {
    const page = await ctx.newPage();
    await page.goto('https://chatgpt.com/c/'+name);
    await ui(page,'.app').waitFor();
    if (!await ui(page,'.app.list').count()) await ui(page,'.title .icon').click();
    return page;
  };
  try {
    const a=await open('first'), b=await open('second');
    const $=s=>ui(a,s);
    const mode=()=>$('.pane .index').allTextContents();
    const scroll=()=>$('.pane .scroll').evaluateAll(xs=>xs.map(el=>el.scrollTop));
    assert.equal(await $('.app').getAttribute('lang'),'en');
    assert.equal(await $('.language').innerText(),'中文');
    assert.equal(await $('.entry').nth(2).getAttribute('aria-label'),'Image question');
    assert.equal(await $('.entry').nth(3).getAttribute('aria-label'),'Attachment or voice question');
    assert.deepEqual(await $('.chapter').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Chapter 3','第五章']);
    await $('.mode').first().click();
    await $('.entry').first().click();
    await $('.mode').last().click();
    await $('.entry').nth(1).click();
    await $('.find input').fill('Chapter 3');
    await $('.pane .scroll').evaluateAll(xs=>xs.forEach((el,i)=>el.scrollTop=145+i*230));
    assert.deepEqual(await scroll(),[145,375]);
    const original=await $('.answer p:first-child').allTextContents();
    await $('.language').press('Enter');
    await ui(b,'.app[lang=zh-CN]').waitFor();
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
    const title = () => worker.evaluate(() => chrome.action.getTitle({}));
    assert.equal(await title(),'ChatGPT Minimap · 显示或隐藏问答目录');
    assert.equal(await $('.language').innerText(),'EN');
    assert.equal(await $('.find input').inputValue(),'Chapter 3');
    assert.deepEqual(await mode(),['第 1 轮 · 已固定','第 2 轮 · 对照']);
    assert.deepEqual(await scroll(),[145,375]);
    assert.deepEqual(await $('.answer p:first-child').allTextContents(),original);
    assert.deepEqual(await $('.code-copy').allTextContents(),['复制代码','复制代码']);
    assert.equal(await $('.entry').nth(2).getAttribute('aria-label'),'图片提问');
    assert.equal(await $('.entry').nth(3).getAttribute('aria-label'),'附件或语音提问');
    assert.equal(await $('.swap').getAttribute('aria-label'),'交换左右两栏');
    await $('.settings').click();
    await ui(b,'.language').click();
    await $('.app[lang=en]').waitFor();
    assert.equal(await title(),'ChatGPT Minimap · Show or hide the question list');
    assert.deepEqual(await mode(),['Turn 1 · Pinned','Turn 2 · Compare']);
    assert.deepEqual(await scroll(),[145,375]);
    assert.deepEqual(await $('.code-copy').allTextContents(),['Copy code','Copy code']);
    assert.equal(await $('.widget').first().innerText(),'Interactive content · View in chat');
    assert.equal(await $('.entry').nth(1).getAttribute('aria-label'),'复制代码');
    assert.equal(await $('.sheet [aria-label="Group by chapter"]').isVisible(),true);
    await $('.danger:visible').click();
    assert.match(await $('.sheet:visible .explain').innerText(),/original chat/);
    await $('.language').click();
    assert.match(await $('.sheet:visible .explain').innerText(),/原对话/);
    await $('.confirm button').first().click();
    await a.reload();
    await $('.app[lang=zh-CN]').waitFor();
    assert.equal(await $('.find input').getAttribute('placeholder'),'搜索本对话的问题');
    await $('.language').click();
    await $('.mini').click();
    const chooser=a.waitForEvent('filechooser');
    await $('[aria-label="Import chat JSON"]').click();
    await (await chooser).setFiles({name:'export.json',mimeType:'application/json',buffer:Buffer.from('[]')});
    await $('.sheet:visible .explain').filter({hasText:/not found/}).waitFor();
    await $('.language').click();
    assert.match(await $('.sheet:visible .explain').innerText(),/没有当前对话/);
    await $('.language').click();
    await $('.mini').click();
    await $('.find input').fill('not in the outline');
    assert.equal(await $('.nomatch').innerText(),'No matching questions');
    await a.setViewportSize({width:370,height:704});
    await $('.app.small:not(.list)').waitFor();
    await $('.title .icon').click();
    await $('.language').click();
    assert.equal(await $('.nomatch').innerText(),'未找到匹配的问题');
    assert.equal(await $('.title').evaluate(n=>n.scrollWidth<=n.clientWidth),true);
    assert.equal(await a.locator('#prompt-textarea').textContent(),'DRAFT');
    assert.deepEqual(errors,[]);
    console.log('PASS language: defaults, UI labels, two tabs, refresh, comparison, search, errors, small screens, user content');
  } finally { await ctx.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
