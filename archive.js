'use strict';
// Cache text and portable Markdown only. No raw HTML, image URLs, form values or live controls.
const TRArchive=(()=>{
  const el=TRContent.build, max=600000;
  const skip='[hidden],[aria-hidden="true"],[inert],[data-ab-tools],.sr-only,.hidden,[data-is-reasoning=true],script,style,button,nav,footer,form,textarea,input,select,template,[data-markdown-copy="exclude"],[role=toolbar],[data-testid*="thoughts"],[data-message-author-role=tool],[data-message-author-role=system]';
  function textOf(n,d=0){
    if(d>65)return '';
    // HTML indentation between blocks is collapsible whitespace. Four spaces
    // would otherwise start an indented Markdown code block on restore.
    if(n.nodeType===3)return /^[ \t\r\n]+$/.test(n.data)&&/[\r\n]/.test(n.data)?' ':n.data;
    if(n.nodeType!==1||n.matches(skip))return '';
    const name=n.localName;
    if(n.matches('.katex-display,.katex,math,[data-math-source],[data-tex],[data-latex],mjx-container')){
      const tex=n.dataset.mathSource||n.dataset.tex||n.dataset.latex||n.querySelector('annotation[encoding="application/x-tex" i]')?.textContent||n.getAttribute('alttext');
      if(!tex)return n.querySelector('math')?.textContent||n.textContent;
      const block=n.matches('.katex-display,[data-math-type=block],[display=block],[data-math-display=true]');
      const src=tex.trim().replace(/^(?:\\\(|\\\[|\$\$)|(?:\\\)|\\\]|\$\$)$/g,'');
      return block?'\n\n\\['+src+'\\]\n\n':'\\('+src+'\\)';
    }
    if(name==='pre'){
      const code=n.querySelector('code')?.textContent||n.textContent;
      const fence='`'.repeat(Math.max(3,(code.match(/`+/g)||[]).reduce((m,s)=>Math.max(s.length+1,m),0)));
      return '\n\n'+fence+'\n'+code+'\n'+fence+'\n\n';
    }
    if(name==='code')return '`'+n.textContent+'`';
    if(name==='br')return '  \n';
    if(name==='hr')return '\n\n---\n\n';
    // Store media as language-neutral Markdown, without the original URL.
    if(name==='img')return '!['+(n.alt||'').replace(/[\\[\]]/g,'\\$&').replace(/\s+/g,' ')+']()';
    if(n.matches('canvas,svg,video,iframe,audio,[data-widget],[data-artifact-id]'))return '![](#minimap-graphic)';
    if(name==='table'){
      const rows=[...n.rows].slice(0,1200).map(tr=>[...tr.cells].map(c=>textOf(c,d+1).trim().replace(/\n/g,' ').replace(/\|/g,'\\|')));
      if(!rows.length)return '';
      rows.splice(1,0,rows[0].map(()=>'---'));
      return '\n\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n')+'\n\n';
    }
    const body=Array.from(n.childNodes,c=>textOf(c,d+1)).join('');
    if(!body)return '';
    if(/^h[1-6]$/.test(name))return '\n\n'+'#'.repeat(Number(name[1]))+' '+body.trim()+'\n\n';
    if(name==='li')return '\n'+(n.parentElement?.localName==='ol'?'1. ':'- ')+body.trim()+'\n';
    if(name==='blockquote')return '\n\n> '+body.trim().replace(/\n/g,'\n> ')+'\n\n';
    if(name==='p'||name==='section'||name==='article'||name==='div'||name==='ol'||name==='ul')return '\n\n'+body+'\n\n';
    if(name==='b'||name==='strong')return '**'+body+'**';
    if(name==='i'||name==='em')return '*'+body+'*';
    return body;
  }
  function capture(row){
    if(!row?.answers?.length)return null;
    const parts=[];
    for(const answer of row.answers){
      const root=answer.querySelector('[data-response-body]')||answer;
      const s=textOf(root).trim().replace(/\n{3,}/g,'\n\n');
      if(s)parts.push(s);
    }
    const text=parts.join('\n\n');
    return text&&text.length<=max?{text,rev:row.rev||'',title:row.title}:null;
  }
  let md;
  function parser(){
    if(md)return md;
    md=markdownit({html:false,linkify:false,typographer:false,breaks:true,maxNesting:30});
    md.inline.ruler.before('escape','turn_formula',(s,silent)=>{
      const start=s.pos, token=s.src.slice(start,start+2);
      const end={'\\(':'\\)','\\[':'\\]','$$':'$$'}[token];
      if(!end)return false;
      const pos=s.src.indexOf(end,start+2);
      if(pos<0||pos+2>s.posMax||pos-start>8000)return false;
      if(!silent){
        const math=s.push('turn_formula','span',0);math.content=s.src.slice(start+2,pos);math.block=token!=='\\(';
      }
      s.pos=pos+2;return true;
    });
    return md;
  }
  function formula(token){
    const a=el('span','','eq'+(token.block?' display':''));
    a.dataset.mathSource=token.content;
    if(token.block)a.dataset.mathType='block';
    try{katex.render(token.content,a,{output:'mathml',displayMode:token.block,throwOnError:true,trust:false,strict:'ignore',maxExpand:500,maxSize:50})}
    catch{a.textContent=token.content}
    return a;
  }
  // Import paths never use innerHTML. Render only inert formatting tokens.
  function markdown(text,box){
    const safe=/^(?:p|h[1-6]|b|strong|s|em|blockquote|ul|ol|li|table|thead|tbody|tr|td|th|a)$/;
    const stack=[box];
    function tokens(list){
      for(const t of list){
        const parent=stack.at(-1);
        if(t.type==='inline'){tokens(t.children||[]);continue}
        if(t.type==='turn_formula'){parent.append(formula(t));continue}
        if(t.type==='fence'||t.type==='code_block'){
          const block=el('pre'),b=TRI18n.label(el('button','','code-copy'),'copyCode');
          b.type='button';b.dataset.code='';block.append(b,el('code',t.content));parent.append(block);continue;
        }
        if(t.type==='code_inline'){parent.append(el('code',t.content));continue}
        if(t.type==='image'){
          const graphic=t.attrGet('src')==='#minimap-graphic'&&!t.content;
          parent.append(TRI18n.label(el('span'),graphic?'graphicNote':'imageNote',t.content));continue;
        }
        if(t.type==='hardbreak'||t.type==='softbreak'){parent.append(el('br'));continue}
        if(t.type==='hr'){parent.append(el('hr'));continue}
        if(t.nesting===-1){if(stack.length>1)stack.pop();continue}
        if(t.nesting===1){
          const node=el(safe.test(t.tag)?t.tag:'span');
          if(t.tag==='ol'&&t.attrGet('start'))node.start=Number(t.attrGet('start'));
          if(t.tag==='a'){
            const href=t.attrGet('href')||'';
            if(/^https?:\/\//i.test(href)){node.href=href;node.rel='noreferrer noopener';node.target='_blank'}
          }
          if(t.tag==='table'){const wrap=el('div','','tablebox');wrap.append(node);parent.append(wrap)}
          else parent.append(node);
          stack.push(node);continue;
        }
        if(t.content)parent.append(document.createTextNode(t.content));
      }
    }
    try{tokens(parser().parse(text,{}))}
    catch{box.replaceChildren(el('div',text,'prewrap'))}
  }
  function revive(row,record){
    const frag=document.createDocumentFragment(),a=el('div','','answer');
    a.dataset.turn='assistant';markdown(record.text,a);
    const question=el('div',record.question||row.title,'question');
    if(!question.textContent)TRI18n.label(question,row.imageOnly?'imagePrompt':'attachmentPrompt');
    frag.append(question,a);
    return {ok:true,frag,source:record.imported?'archived':'cached',text:record.text};
  }
  function messageText(m){
    if(!m||m.metadata?.is_visually_hidden_from_conversation||m.metadata?.is_user_system_message)return '';
    if(m.content?.content_type&&!['text','multimodal_text'].includes(m.content.content_type))return '';
    const parts=m.content?.parts;
    if(!Array.isArray(parts))return typeof m.content?.text==='string'?m.content.text.trim():'';
    return parts.map(p=>typeof p==='string'?p:typeof p?.text==='string'?p.text:p?.content_type==='image_asset_pointer'&&m.author?.role==='assistant'?'![]()':'').filter(Boolean).join('\n').trim();
  }
  class ImportError extends Error {}
  function branch(chat){
    const chain=[],seen=new Set(),map=chat.mapping;
    let id=chat.current_node;
    if(!id||!map)throw new ImportError('noBranch');
    while(id){
      if(!Object.hasOwn(map,id)||seen.has(id)||seen.size>50000)throw new ImportError('incomplete');
      seen.add(id);const node=map[id];chain.push(node);id=node.parent;
    }
    const result=[];
    let row;
    for(const node of chain.reverse()){
      const m=node.message;if(!m)continue;
      const role=m.author?.role;
      if(role==='user'){
        if(m.metadata?.is_visually_hidden_from_conversation||m.metadata?.is_user_system_message)continue;
        const question=messageText(m),id=m.id||node.id;
        const imageOnly=!question&&Array.isArray(m.content?.parts)&&m.content.parts.some(p=>p?.content_type==='image_asset_pointer');
        row=null;if((!question&&!imageOnly)||!id||typeof id!=='string')continue;
        row={key:'id:'+id,imageOnly,title:question.replace(/\s+/g,' ').slice(0,1600),question:question.slice(0,60000),text:'',imported:true};
        result.push(row);
      }else if(role==='assistant'&&row&&(!m.recipient||m.recipient==='all')&&(!m.channel||m.channel==='final')&&m.status!=='in_progress'){
        const text=messageText(m);if(!text)continue;
        row.text+=(row.text?'\n\n':'')+text;row.rev=m.id||node.id||'';
      }
    }
    if(!result.length)throw new ImportError('noQuestions');
    return result;
  }
  async function importFiles(files,cid){
    if(!cid)throw new ImportError('needChat');
    for(const f of files){
      if(f.size>100*1024*1024)throw new ImportError('tooLarge');
      if(!/\.json$/i.test(f.name))throw new ImportError('unzip');
      let input;
      try{input=JSON.parse(await f.text())}catch{throw new ImportError('unreadable')}
      const chats=Array.isArray(input)?input:input?.conversations||[input];
      if(!Array.isArray(chats))continue;
      const match=chats.find(c=>c&&(c.conversation_id===cid||c.id===cid));
      if(match)return branch(match);
    }
    throw new ImportError('noMatch');
  }
  return {capture,revive,importFiles,ImportError,max};
})();
