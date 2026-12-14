'use strict';
// A read-only projection. Do not clone event handlers, embeds, form controls or ChatGPT identifiers.
const TRContent = (() => {
  const omit = 'style,script,link,noscript,template,form,input,select,textarea,option,object,embed,nav,footer,.sr-only,[hidden],[data-ab-tools],[data-is-reasoning=true],[data-testid*="thoughts"],[data-testid*="thinking"],[data-testid*="-action-button"],[data-testid*="copy-"],[role=toolbar],[data-message-author-role="system"],[data-message-author-role="tool"]';
  const mathSelector = '.katex-display,.katex,math,mjx-container,[data-math-source],[data-tex],[data-latex]';
  const tags = new Set('p h1 h2 h3 h4 h5 h6 b strong i em s del u mark br hr sub sup a span div ol ul li dl dt dd blockquote figure figcaption pre code kbd samp table caption thead tr th td tbody tfoot details summary small cite section article wbr'.split(' '));
  const svgTags = new Set('svg g line circle rect path polygon polyline ellipse text tspan title desc'.split(' '));
  const mathTags = new Set('math mrow mi mn mo mtext ms mfrac msqrt mroot msub msup msubsup munder mover munderover mfenced mtable mtr mtd mspace mstyle mpadded mmultiscripts mprescripts menclose semantics annotation'.split(' '));
  const mathNS='http://www.w3.org/1998/Math/MathML';
  function build(tag,text,cls) {
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    if (text) el.textContent=text;
    return el;
  }
  function math(node) {
    const src=node.matches('math')?node:node.querySelector('math');
    const display=node.matches('.katex-display,[data-math-type=block],[display=block],[data-math-display=true]')||src?.getAttribute('display')==='block';
    const tex=(node.dataset.mathSource || node.dataset.tex || node.dataset.latex ||
      node.querySelector('annotation[encoding="application/x-tex" i]')?.textContent || src?.getAttribute('alttext') || '').trim().replace(/^(?:\\\(|\\\[|\$\$)|(?:\\\)|\\\]|\$\$)$/g,'');
    const el=build('span','','eq'+(display?' display':''));
    if(tex) {
      el.dataset.mathSource=tex;
      if (display) el.dataset.mathType='block';
      try {
        katex.render(tex,el,{output:'mathml',displayMode:display,throwOnError:true,trust:false,strict:'ignore',maxSize:50,maxExpand:500});
        return el;
      } catch {el.textContent=tex;return el;}
    }
    function safeMath(n) {
      if(n.nodeType===3)return document.createTextNode(n.data);
      if(!mathTags.has(n.localName))return '';
      const m=document.createElementNS(mathNS,n.localName);
      for(const attr of ['display','mathvariant','stretchy','linethickness','accent','encoding']){
        if(n.hasAttribute(attr))m.setAttribute(attr,n.getAttribute(attr));
      }
      for(const child of n.childNodes)m.append(safeMath(child));
      return m;
    }
    if(src)el.append(safeMath(src));
    else el.textContent=node.textContent;
    return el;
  }
  function graphic(n) {
    if (n.nodeType===3)return document.createTextNode(n.data);
    if (!svgTags.has(n.localName))return '';
    const out=document.createElementNS('http://www.w3.org/2000/svg',n.localName);
    for(const a of n.attributes){
      if (/^(viewBox|width|height|fill|stroke|stroke-width|stroke-linecap|d|points|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|opacity|transform|font-size|text-anchor)$/.test(a.name)&&!/(?:url|var|[\\:])/i.test(a.value)) out.setAttribute(a.name,a.value);
    }
    for(const child of n.childNodes)out.append(graphic(child));
    return out;
  }
  function reference(n) {
    const btn=TRI18n.label(build('button','','widget'),'widget',(n.title||n.getAttribute('aria-label')||'').slice(0,70));
    btn.type='button';btn.dataset.source='';return btn;
  }
  function project(n,depth=0) {
    if(n.nodeType===Node.TEXT_NODE)return document.createTextNode(n.data);
    if(n.nodeType!==Node.ELEMENT_NODE || depth>72 || n.matches(omit))return '';
    if(n.matches(mathSelector))return math(n);
    if(n.matches('iframe,canvas,video,audio,[data-artifact-id],[data-widget]'))return reference(n);
    if(n.matches('[aria-hidden=true]:not(svg),button:not(:has(img)),[role=button]:not(:has(img)):not(:has(a))'))return '';
    if(n.localName==='svg')return n.closest('button')||n.matches('[aria-hidden=true]')?'':graphic(n);
    if(n.localName==='img'){
      const url = n.currentSrc||n.src||'';
      if(!n.complete || !n.naturalWidth || !/^(blob:|data:image\/|https:)/i.test(url))return n.alt?build('span',n.alt,'img-label'):TRI18n.label(build('span','','img-label'),'imageOriginal');
      const img=build('img');
      img.alt=n.alt||'';img.referrerPolicy='no-referrer';img.loading='lazy';img.decoding='async';img.src=url;
      return img;
    }
    if(n.localName==='pre'){
      const el=build('pre'), src=n.querySelector('code');
      const code=build('code',src?.textContent||Array.from(n.childNodes).filter(x=>!x.matches?.('button')).map(x=>x.textContent).join(''));
      const btn=TRI18n.label(build('button','','code-copy'),'copyCode');btn.type='button';btn.dataset.code='';
      el.append(btn,code);return el;
    }
    const el=build(tags.has(n.localName)?n.localName:'div');
    if(n.localName==='a'){
      try{const url=new URL(n.getAttribute('href'),document.baseURI);
        if(n.getAttribute('href')&&/^https?:$/.test(url.protocol)){
          el.href=url.href;el.rel='noopener noreferrer';el.target='_blank';
        }
      }catch{}
    }
    if(n.localName==='details')el.open=n.open;
    if(n.localName==='ol')el.start=n.start;
    if(n.matches('th,td')){el.colSpan=n.colSpan;el.rowSpan=n.rowSpan;}
    if(n.matches('.whitespace-pre-wrap,[class*=whitespace-pre-wrap]'))el.className='prewrap';
    for(const child of n.childNodes){
      const result=project(child,depth+1);
      if(result)el.append(result);
    }
    if(n.localName==='table'){const wrap=build('div','','tablebox');wrap.append(el);return wrap;}
    return el;
  }
  function snapshot(row){
    const frag=document.createDocumentFragment();
    const question=build('div','','question');
    const src=row.user.querySelector('[data-message-author-role=user]')||row.user;
    question.append(project(src));
    if(!question.textContent.trim()&&!question.querySelector('img')){
      if(row.title)question.textContent=row.title;
      else TRI18n.label(question,row.imageOnly?'imagePrompt':'attachmentPrompt');
    }
    frag.append(question);
    let ok=false;
    for(const answer of row.answers){
      const el=build('div','','answer');
      el.setAttribute('data-turn','assistant');
      const select='[data-response-body],.markdown,.prose,[data-message-author-role="assistant"],[data-widget],figure,iframe,[data-artifact-id],[data-d-component="image"]';
      const items=answer.matches(select)?[answer]:[...answer.querySelectorAll(select)].filter(n=>{
        if(n.closest(omit+',[aria-hidden=true]')) return false;
        const parent=n.parentElement.closest(select);return !parent||!answer.contains(parent);
      });
      for(const item of items.length?items:[answer]) el.append(project(item));
      if(el.textContent.trim() || el.querySelector('img,svg,math,hr')){ok=true;frag.append(el);}
    }
    return {frag,ok};
  }

  // Lend the original interactive row from Answer Bridge. The host remains connected in its
  // original answer, so the original scanner still sees it and the handlers keep their target.
  const loans=new Map();
  function bridgeHost(answer) {
    const host=answer.querySelector('[data-ab-tools][aria-label="单篇阅读"]');
    if(host)return host;
    if(answer.nextElementSibling?.matches('[data-ab-tools][aria-label="单篇阅读"]'))return answer.nextElementSibling;
    // The live page places Answer Bridge after the action row outside the
    // transcript. Never borrow controls from another turn or a hidden branch.
    const group=answer.closest('[data-turn-key]');
    if(group){
      const bars=[...group.querySelectorAll('[data-ab-tools][aria-label="单篇阅读"]')].filter(n=>
        n.closest('[data-turn-key]')===group && !n.closest('[hidden],[inert],[aria-hidden=true]'));
      return bars.length===1 ? bars[0] : null;
    }
    if(answer.closest('section,article')?.querySelectorAll('[data-message-author-role=assistant]').length<=1)
      return answer.closest('section,article')?.querySelector('[data-ab-tools][aria-label="单篇阅读"]');
    return null;
  }
  function release(slot) {
    const loan=loans.get(slot);if(!loan)return;
    const {bar,home,spacer,record,listener}=loan;
    record?.removeEventListener('click',listener);
    if(spacer.parentNode===home) spacer.replaceWith(bar);
    else if(!home.querySelector('.ab'))home.append(bar);
    slot.replaceChildren();loans.delete(slot);
  }
  function lend(row,slot,back) {
    const target=row?.answers.filter(n=>n.isConnected).at(-1);
    const host=target&&bridgeHost(target);
    const loan=loans.get(slot);
    if(loan && loan.host===host && loan.bar.isConnected)return;
    release(slot);
    const home=host?.shadowRoot, bar=home?.querySelector('.ab');
    if(!bar||bar.querySelectorAll('button').length<2)return;
    const spacer=build('div');
    spacer.style.height=bar.getBoundingClientRect().height+'px';spacer.setAttribute('aria-hidden','true');
    const mount=build('div','','loan');
    const dock=mount.attachShadow({mode:'open'});
    const style=build('style',':host{color:inherit;display:block}.ab{display:flex;flex-wrap:wrap;gap:5px}button{font:12px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;display:inline-flex;align-items:center;cursor:pointer;padding:4px 9px;border:1px solid color-mix(in srgb,currentColor 17%,transparent);border-radius:30px;gap:5px;color:inherit;background:transparent}button:hover,button[aria-pressed=true]{background:color-mix(in srgb,currentColor 7%,transparent)}button:disabled{opacity:.5}svg{fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}');
    const record=bar.querySelectorAll('button')[2];
    const listener=e=>{if(e.isTrusted) setTimeout(()=>{if(record.getAttribute('aria-pressed')==='true'&&loans.get(slot)?.bar===bar)back()},0)};
    record?.addEventListener('click',listener);
    loans.set(slot,{host,home,bar,spacer,record,listener});
    try {slot.append(mount);bar.replaceWith(spacer);dock.append(style,bar);}
    catch {release(slot);}
  }
  return {build,snapshot,lend,release};
})();
