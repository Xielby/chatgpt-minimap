'use strict';
const TRView = (() => {
  const css = `
:host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;z-index:10000!important;pointer-events:none!important}
*{box-sizing:border-box} [hidden]{display:none!important}
.app{--paper:#fff;--ink:#111;--dim:#646464;--sub:#909090;--line:#eaeaea;--edge:#ddd;--soft:#f3f3f3;--active:#ececec;--mark:#c5c5c5;--btn:#181818;--rev:white;--link:#1659a0;--rail:54px;--list:clamp(234px,15.5vw,290px);--fs:clamp(16px,.93vw,18px);--pad:clamp(20px,2.15vw,46px);font:400 15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);position:absolute;isolation:isolate;direction:ltr;text-align:left;color-scheme:light;pointer-events:none;-webkit-font-smoothing:antialiased;--rw:var(--rail)}
.app.dark{--paper:#212121;--ink:#f4f4f4;--dim:#bebebe;--sub:#ababab;--line:#393939;--edge:#4c4c4c;--soft:#303030;--active:#373737;--mark:#666;--btn:#f1f1f1;--rev:#151515;--link:#90c4fc;color-scheme:dark}
.app.list{--rw:var(--list)}
button{font:inherit;color:inherit;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:none;border:0;padding:0;cursor:pointer;flex-shrink:0;border-radius:9px;line-height:1.35}
button:hover{background:var(--soft)}button[disabled]{cursor:default;opacity:.5}button:focus-visible,a:focus-visible{outline:2px solid var(--dim);outline-offset:-1px}button svg{width:18px;height:18px;flex:none;stroke-width:1.75;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke:currentColor}
aside{position:absolute;top:0;right:0;max-height:100%;width:var(--rw);display:flex;flex-direction:column;align-items:center;pointer-events:auto;background:var(--paper);padding-bottom:10px;z-index:3}
.app:not(.list):not(.reading) aside{background:linear-gradient(to left,var(--paper) 76%,transparent)}
.list aside{height:100%;border-left:1px solid var(--line);padding:0 10px 12px}
.title{display:flex;align-items:center;gap:8px;height:46px;flex:none}.title strong{font-size:16px;font-weight:600}.count{font-size:13px;color:var(--sub);font-variant-numeric:tabular-nums}
.list .title{width:100%;padding-left:10px;justify-content:flex-start}
.icon,.mode{width:34px;height:34px;color:var(--dim)}.title .icon{margin-left:auto}
.modes{display:flex;flex-direction:column;align-items:center;gap:5px;flex:none;margin:1px 0 9px}
.app:not(.list) .modes:after{content:"";height:1px;width:23px;background:var(--line);margin-top:9px}
.mode[aria-pressed=true]{background:var(--active);color:var(--ink)}
.list .modes{width:100%;flex-direction:row;gap:7px;padding:6px 4px 9px}
.list .mode{flex:1;border-radius:25px;border:1px solid var(--edge);color:var(--ink);font-size:14px;white-space:nowrap;font-weight:500}
.list .mode svg{width:16px;height:16px}
.list .mode[aria-pressed=true]{color:var(--rev);background:var(--btn);border-color:var(--btn)}
.app:not(.list) .words,.list .dash{display:none}
nav{display:flex;flex-direction:column;align-items:center;width:100%;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain}
nav::-webkit-scrollbar{display:none}
.entry{display:flex;width:100%;height:var(--step,26px);min-height:12px;position:relative}
.app:not(.list) .entry{background:none}
.dash{height:3px;width:17px;background:var(--mark);border-radius:100px;transition:width .13s ease,background-color .13s ease}
.entry:hover .dash,.entry:focus-visible .dash{width:25px;background:var(--dim)}
.entry[aria-pressed=true] .dash{width:28px;background:var(--ink)}
.list .entry{height:auto;min-height:41px;padding:9px 9px;text-align:left;justify-content:flex-start;gap:9px;line-height:1.55;font-size:14px;margin-bottom:2px}
.list .entry[aria-pressed=true]{background:var(--active);font-weight:500}
.num{color:var(--sub);font-size:12.5px;font-variant-numeric:tabular-nums;min-width:17px}
.label{overflow-wrap:anywhere;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;flex:1}
.side{font-size:12px;color:var(--dim)}.side:empty{display:none}
.entry.past .num{font-style:italic}.entry.unavailable .label{color:var(--sub)}
.tip{position:absolute;z-index:8;pointer-events:none;width:max-content;max-width:min(355px,85%);color:var(--rev);background:var(--btn);font-size:14px;line-height:1.55;padding:8px 12px;border-radius:9px;box-shadow:0 2px 10px #0001;overflow-wrap:anywhere;white-space:pre-wrap}
.tip.left:after{content:"";position:absolute;width:8px;height:8px;right:-3px;top:calc(50% - 4px);background:inherit;transform:rotate(45deg);border-radius:1px}
.status{top:10px;max-width:85%;left:50%;transform:translateX(-50%);text-align:center}
.stage{pointer-events:auto;position:absolute;inset:0;display:flex;background:var(--paper);padding-right:var(--rw);overscroll-behavior:contain;overflow:hidden}
.panes{display:flex;width:100%;height:100%;position:relative;min-width:0}
.pane{display:flex;flex-direction:column;flex:1 1 0;min-width:0;min-height:0;container-type:inline-size}
.pair .pane+.pane{border-left:1px solid var(--line)}
.head{display:flex;align-items:center;gap:10px;padding:5px var(--pad);min-height:44px;flex-shrink:0;max-width:calc(845px + 2 * var(--pad));margin:0 auto;width:100%}
.pair .head{padding-inline: max(28px,var(--pad));max-width:none}
.index{display:flex;gap:6px;align-items:center;color:var(--dim);font-size:13px;white-space:nowrap}
.index svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.65}
.home{margin-left:auto;color:var(--dim);width:30px;height:30px;flex:none}
.home svg{width:16px;height:16px}
.swap{position:absolute;top:6px;left:50%;width:32px;height:32px;transform:translateX(-50%);background:var(--paper);border:1px solid var(--edge);border-radius:50%;z-index:2;box-shadow:0 1px 2px #0001}
.swap svg{width:16px;height:16px}
.scroll{flex:1;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--edge) transparent;overscroll-behavior:contain;overflow-anchor:none;padding:12px var(--pad) 48px;scroll-padding-top:12px;min-height:0;outline-offset:-2px}
.prose{margin:auto;max-width:845px;font-size:var(--fs);line-height:1.72;overflow-wrap:anywhere;color:var(--ink);user-select:text}
.question{max-width:85%;width:fit-content;margin:0 0 42px auto;padding:11px 17px;background:var(--soft);border-radius:25px;line-height:1.6;white-space:pre-wrap}
.pair .question{margin-bottom:33px}
.answer+.answer{margin-top:1.3em}
.prose p{margin:.75em 0 1.05em}
.prose h1,.prose h2,.prose h3,.prose h4,.prose h5,.prose h6{font-size:1em;font-weight:630;margin:1.45em 0 .68em;line-height:1.45}
.prose h1{font-size:1.35em}.prose h2{font-size:1.23em}.prose h3{font-size:1.1em}
.prose h1:first-child,.prose h2:first-child,.prose h3:first-child{margin-top:.6em}
.prose strong,.prose b{font-weight:620}
.prose a{color:var(--link);text-underline-offset:3px}
.prose img,.prose svg{max-width:100%;height:auto}
.prose img{border-radius:12px;display:block;margin:9px 0;max-height:65vh;object-fit:contain}
.prose ul,.prose ol{padding-inline-start:1.55em;margin:.75em 0 1em}
.prose li{padding-left:.15em;margin:.36em 0}
.prose li p{margin:.35em 0}
.prose blockquote{padding-left:1em;margin:1.1em 0;border-left:3px solid var(--edge)}
.prose hr{border:0;height:1px;background:var(--edge);margin:1.75em 0}
.prose .eq{font-size:1.15em}.eq.display{display:block;text-align:center;overflow-x:auto;padding:6px 0;margin:1em 0;scrollbar-width:thin}
.prose math{font-family:"STIX Two Math","Cambria Math",math}
.prose .tablebox{overflow:auto;max-width:100%;margin:1.15em 0;scrollbar-width:thin}
.prose table{border-collapse:collapse;min-width:100%;font-size:.91em;line-height:1.6;text-align:left}
.prose th,.prose td{padding:.55em 1.1em .55em 0;vertical-align:top;border-bottom:1px solid var(--line);min-width:5em;overflow-wrap:normal}
.prose tr:last-child td{border-bottom:0}
.prose code,.prose kbd{font: .88em/1.65 ui-monospace,SFMono-Regular,Consolas,monospace;border-radius:5px;padding:.16em .34em;background:var(--soft)}
.prose pre{position:relative;margin:1em 0;padding:42px 16px 14px;background:var(--soft);border-radius:15px;overflow:hidden}
.prose pre code{background:none;display:block;padding:0;overflow:auto;white-space:pre}
.prose .code-copy{position:absolute;right:10px;top:8px;font-size:13px;padding:5px 8px;color:var(--dim)}
.prose .code-copy:hover{background:var(--edge)}
.prose .prewrap{white-space:pre-wrap}
.widget,.absent button{display:flex;border:1px solid var(--edge);border-radius:12px;padding:.55em .9em;margin:1em 0;text-align:left;font-size:.93em}
.absent,.img-label{color:var(--dim);font-size:.93em;line-height:1.65}
.tools:empty{display:none}.tools{min-width:0}
.small.list aside{box-shadow:-7px 3px 22px #0001;width:min(295px,90%);z-index:6}
.small.list .stage{padding-right:var(--rail)}
.small.list .tip.left:after{display:none}
.vertical .panes{flex-direction:column}
.vertical .pane+.pane{border:0;border-top:1px solid var(--line)}
.vertical .swap{top:50%;left:auto;right:6px;transform:translateY(-50%) rotate(90deg)}
.app.small{--pad:14px;--rail:44px;--fs:15px}
@container (max-width:520px){.head,.pair .head{padding:6px 22px;gap:6px;flex-wrap:wrap}.index{font-size:12px}.tools{order:3;width:100%}.question{max-width:98%;margin-bottom:22px}.prose{font-size:15px}.scroll{padding:6px 17px 45px}}
@container (max-width:340px){.head,.pair .head{padding:3px 12px}.scroll{padding-inline:10px}.question{font-size:14px}}
@media(max-width:1280px){.list .mode{font-size:13px;gap:4px}.list .entry{font-size:13px;gap:7px;min-height:36px;padding:8px 6px}.list aside{padding-inline:7px}.num{font-size:12px}}
@media(prefers-reduced-motion:reduce){.dash{transition:none}}
.pair:not(.vertical) .pane:first-child .head{padding-right:max(24px,var(--pad))}
.pair:not(.vertical) .pane:last-of-type .head{padding-left:max(24px,var(--pad))}
.app.list:not(.small) .tip.status{left:calc((100% - var(--rw)) / 2);max-width:calc(95% - var(--rw))}
.app.small.list .tip.status{top:auto;bottom:22px}
.app.list{--list:clamp(253px,16vw,306px)}
.list .title{height:42px;padding-left:8px;gap:5px}
.title .language{margin-left:auto;min-width:32px;height:28px;padding:0 5px;font-size:12px;font-weight:550;color:var(--dim);border:1px solid var(--line);border-radius:8px}
.list .title .icon{margin-left:0}
.title strong{white-space:nowrap}
.title .count{overflow:hidden;text-overflow:ellipsis}
.app[lang=en] .catalog .summary{overflow-wrap:anywhere}
.app[lang=en] .mini{white-space:nowrap}
@media(max-width:380px){.list .title{gap:3px;padding-left:3px}.list .title strong{font-size:14px}}
.list .title .count{font-size:12px;color:var(--dim);white-space:nowrap}
.list .modes{margin:0;padding:3px 4px 12px}
.library{width:100%;padding:0 4px;min-height:0;flex:none}
.find{height:33px;background:var(--soft);border-radius:10px;display:flex;align-items:center;padding:0 10px;gap:7px;color:var(--dim)}
.find svg,.mini svg,.chapter svg,.settings svg,.sheet svg{width:15px;height:15px;stroke:currentColor;stroke-width:1.75;fill:none;stroke-linecap:round;stroke-linejoin:round;flex:none}
.find:focus-within{outline:1px solid var(--dim)}
.find input{font:inherit;color:var(--ink);border:0;background:transparent;outline:0;font-size:13.5px;min-width:0;width:100%;padding:0}
.find input::placeholder{color:var(--dim)}
.catalog{display:flex;align-items:center;gap:4px;padding:7px 0;border-bottom:1px solid var(--line);margin-bottom:6px}
.catalog .summary{font-size:12px;color:var(--dim);margin-right:auto;flex:1;line-height:1.25}
.mini{height:28px;color:var(--ink);font-size:12.5px;padding:0 6px;gap:4px}
.mini[aria-expanded=true],.settings[aria-expanded=true]{background:var(--active)}
.settings{width:28px;height:28px;color:var(--dim)}
.settings svg{width:18px;height:18px}
.sheet{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:5px;box-shadow:0 4px 16px #0000000b;margin:0 0 8px}
.sheet button{display:flex;align-items:center;justify-content:flex-start;text-align:left;padding:8px 9px;gap:8px;font-size:13px;width:100%}
.sheet .explain{font-size:12px;line-height:1.55;color:var(--dim);padding:6px 9px 8px}
.sheet button[aria-pressed=true]::after{content:'✓';margin-left:auto}
.sheet button.danger{color:#c44336}
.dark .sheet button.danger{color:#ff9185}
.sheet .confirm{display:flex;gap:4px}
.confirm button{justify-content:center;background:var(--soft)}
.sheet hr{border:none;border-top:1px solid var(--line);margin:3px 5px}
.app.list nav{min-height:0;flex:1}
.list .entry{padding:8px;min-height:38px;gap:8px}
.chapter{min-height:31px;width:100%;font-size:12px;color:var(--dim);justify-content:flex-start;padding-inline:7px;gap:5px}
.chapter svg{width:13px;height:13px}
.chapter[aria-expanded=false] svg{transform:rotate(-90deg)}
.chapter .total{margin-left:auto;font-variant-numeric:tabular-nums}
.entry .side{font-size:11.5px;display:flex;align-items:center;flex-shrink:0;white-space:nowrap}
.entry .side:empty{display:none}
.entry.past:not(.unavailable) .num{font-style:normal}
.entry.unavailable .side{color:var(--dim)}
.entry.unavailable .label{color:var(--dim)}
.entry .dash{flex:none}
.entry.unavailable:not([aria-pressed=true]) .dash{height:2px;opacity:.65}
.nomatch{font-size:13px;color:var(--dim);text-align:center;padding:22px 5px}
.tools-extra{font-size:12px;color:var(--dim);padding:5px 7px}
.tools-extra svg{width:14px;height:14px}
.reading .head{min-height:48px;flex-wrap:wrap;row-gap:4px}
.app.list .library:has(.sheet:not([hidden])){max-height:75%;overflow:auto;scrollbar-width:thin}
@media(max-height:490px){.list aside{overflow:auto}.app.list nav{min-height:125px}.list .title{height:35px}.list .modes{padding-bottom:6px}.app.list .library{max-height:none!important;overflow:visible!important}}
@media(pointer:coarse){.list .entry,.chapter,.sheet button,.mini,.settings{min-height:40px}.find input{font-size:16px}}
`;
  const paths = {
    search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
    more:'M4 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M18 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
    library:'M4 5h16M4 11h9M4 17h6M18 13v8M14 17h8',
    book:'M12 6C9 4 5 4 2 5v14q6-2 10 0 4-2 10 0V5c-3-1-7-1-10 1v13',
    memory:'M5 3h12l3 3v14H4V3h1 M8 3v6h8V3 M8 20v-7h8v7',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    up:'M5 4h14M6 14l6-6 6 6M12 8v13',
    down:'M6 9l6 6 6-6',
    import:'M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5M7 10l5 5 5-5M12 15V3',
    copy:'M9 9h11v12H9zM5 16H3V3h11v2',
    collapse:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2 M15 4v16 M8 9l3 3-3 3',
    expand:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2 M15 4v16 M10 9l-3 3 3 3',
    one:'M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M13 3v6h6 M8 13h7 M8 17h5',
    pair:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M12 3v18',
    swap:'M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4',
    pin:'M6 3h12M8 3v7l-4 5v1h16v-1l-4-5V3M12 16v6',
    back:'M9 5l-6 6 6 6M4 11h11c4 0 6 2 6 6v2'
  };
  const el=TRContent.build, {t}=TRI18n;
  function icon(name){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[name]);svg.append(path);return svg;
  }
  function btn(cls,name,label) {
    const b=el('button','',cls);b.type='button';b.setAttribute('aria-label',label);
    if(name)b.append(icon(name));return b;
  }
  function create() {
    const host=el('div');host.id='tr-reading-root';
    const shadow=host.attachShadow({mode:'open'});
    const app=el('div','','app'), aside=el('aside'), stage=el('div','','stage'), panes=el('div','','panes');
    // Keep controls in place so a language change preserves focus, search and scroll.
    const bindings=[];
    const bind=(node,key,attr)=>{
      bindings.push(()=>{if(attr)node.setAttribute(attr,t(key));else node.textContent=t(key)});
      return node;
    };
    const words=(key,tag='span',cls='words')=>bind(el(tag,'',cls),key);
    const control=(cls,ic,key)=>bind(btn(cls,ic,''),key,'aria-label');
    const title=el('div','','title'),count=el('span','','count words'),toggle=btn('icon','expand','');
    const language=control('language words',null,'switchLanguage');
    bind(language,'languageButton');
    title.append(words('questions','strong'),count,language,toggle);
    const modes=el('div','','modes'),one=control('mode','one','one'),pair=control('mode','pair','pair');
    one.append(words('one'));pair.append(words('pair'));modes.append(one,pair);
    const library=el('div','','library words'), find=el('label','','find'), search=el('input');
    search.type='search';search.autocomplete='off';search.spellcheck=false;
    bind(search,'search','placeholder');bind(search,'search','aria-label');find.append(icon('search'),search);
    const catalog=el('div','','catalog'),summary=el('span','','summary'),fill=control('mini','library','more'),more=control('settings','more','settings');
    fill.append(words('more'));catalog.append(summary,fill,more);summary.setAttribute('aria-live','polite');
    const sheet=el('div','','sheet'),prefs=el('div','','sheet'),confirm=el('div','','sheet');
    const choice=(ic,key)=>{const b=control('',ic,key);b.append(words(key));return b};
    const earlier=choice('up','earlier'),importer=choice('import','importer'),info=el('div','','explain');
    sheet.append(info,earlier,importer);
    const remember=choice('memory','remember'),chapters=choice('book','chapters'),erase=choice('clear','erase'),detail=el('div','','explain');
    erase.className='danger';prefs.append(remember,detail,chapters,el('hr'),erase);
    const cancel=choice(null,'cancel'),remove=choice(null,'confirm'),bar=el('div','','confirm');
    remove.className='danger';bar.append(cancel,remove);confirm.append(words('confirmDetail','div','explain'),bar);
    sheet.hidden=prefs.hidden=confirm.hidden=true;
    library.append(find,catalog,sheet,prefs,confirm);
    const empty=words('empty','div','nomatch words');empty.hidden=true;
    const nav=bind(el('nav'),'nav','aria-label');aside.append(title,modes,library,empty,nav);
    const swap=control('swap','swap','swap');
    const slots=[0,1].map(i=>{
      const root=el('section','','pane'),head=el('div','','head'),index=el('div','','index'),tools=el('div','','tools');
      const home=control('home','back','home'),scroll=el('div','','scroll'),body=el('div','','prose');
      scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.append(body);
      const copy=control('tools-extra','copy','copyMarkdown');copy.hidden=true;copy.append(words('copyText','span',''));
      head.append(index,tools,copy,home);root.append(head,scroll);panes.append(root);
      return {root,index,tools,copy,home,scroll,body,key:null};
    });
    panes.append(swap);stage.append(panes);stage.hidden=true;
    const tip=el('div','','tip'),status=el('div','','tip status');tip.hidden=status.hidden=true;
    tip.setAttribute('role','tooltip');status.setAttribute('role','status');
    app.append(stage,aside,tip,status);app.hidden=true;
    shadow.append(el('style',css),app);
    let toastTimer,notice,details;
    function localize(){
      app.lang=TRI18n.language==='zh'?'zh-CN':'en';
      language.lang=TRI18n.language==='zh'?'en':'zh-CN';
      for(const update of bindings)update();
      toggle.setAttribute('aria-label',t(app.classList.contains('list')?'collapse':'expand'));
      count.title=t('countHint');
      if(details)info.textContent=t(...details);
      if(notice&&!status.hidden)status.textContent=t(...notice);
      hide();
    }
    localize();
    function explain(...args){details=args;info.textContent=t(...args)}
    function say(...args){notice=args;status.hidden=false;status.textContent=t(...args);clearTimeout(toastTimer);toastTimer=setTimeout(()=>status.hidden=true,3000);}
    function hide(){tip.hidden=true;}
    function hint(b,text,below){
      if(!text){hide();return;}
      const a=app.getBoundingClientRect(),rect=b.getBoundingClientRect();
      tip.textContent=text.length>320?text.slice(0,320)+'…':text;
      tip.classList.toggle('left',!below);tip.hidden=false;
      const x=below?rect.left+(rect.width-tip.offsetWidth)/2:rect.left-tip.offsetWidth-6;
      const y=below?rect.bottom+8:rect.top+(rect.height-tip.offsetHeight)/2;
      tip.style.left=Math.max(4,Math.min(a.width-tip.offsetWidth-4,x-a.left))+'px';
      tip.style.top=Math.max(4,Math.min(a.height-tip.offsetHeight-4,y-a.top))+'px';
    }
    return {host,app,aside,language,localize,explain,shadow,stage,nav,count,one,pair,toggle,slots,swap,say,hint,hide,status,
      search,summary,fill,more,sheet,prefs,confirm,earlier,importer,info,remember,detail,chapters,erase,cancel,remove,empty};
  }
  return {create,icon,btn};
})();
