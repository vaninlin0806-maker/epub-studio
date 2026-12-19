'use strict';
const $=id=>document.getElementById(id), fields=['title','authors','publisher','isbn','date','lang','direction','mapping','css','mode','indent','gaps','lineHeight','paragraphSpace','fontChoice','indentSize','ornament','outputMode','outputCustom'];let chapters=[],selected=-1,cover='',backCover='',drag=-1;
const defaultCSS=String.raw`@charset "UTF-8";
@namespace epub "http://www.idpf.org/2007/ops";
/* Editorial Edition — 繁體中文流式電子書 */
html, body { margin: 0; padding: 0; }
body { font-family: serif; font-size: 1em; line-height: 1.7; text-align: justify; widows: 2; orphans: 2; }
div { margin: 0; padding: 0; }
a { color: inherit; text-decoration: underline; }
img, svg { max-width: 100%; height: auto; }
p img, p svg { display: inline; }
p { margin: 0 0 0.9em; margin-block: 0 0.9em; margin-inline: 0; }
p.bodytext, p.BOLD { text-indent: 2em; }
p.BOLD, strong, b, span.em-bold { font-weight: 700; }
em, i { font-style: italic; }
h1, h2.headtext_1b, p.headtext_1b { font-size: 1.2em; font-weight: normal; line-height: 1.4; text-align: center; text-indent: 0; margin: 1.5em 0 1em; margin-block: 1.5em 1em; margin-inline: 0; page-break-after: avoid; break-after: avoid; }
h1.headtext_1a, p.headtext_1a, h1.hidden-title { display: none !important; }
h2, h3, h4, h5, h6 { font-weight: 700; margin: 1.2em 0 0.6em; margin-block: 1.2em 0.6em; margin-inline: 0; text-align: start; text-indent: 0; }
.chapter-cover, .front { text-align: center; text-indent: 0; margin: 0; padding: 0; page-break-inside: avoid; break-inside: avoid; page-break-after: always; break-after: page; }
.chapter-cover img, img.chapter-cover, .chapter-cover svg, svg.chapter-cover, .front img { display: block; width: auto; height: auto; max-width: 100%; max-height: 90vh; margin: 0 auto; }
p.linechat, p.line-chat { font-family: "BiauKai", "DFKai-SB", "KaiTi", "Kaiti TC", "STKaiti", serif; font-style: italic; font-weight: normal; text-indent: 0; text-align: start; line-height: 1.6; margin: 0.3em 0 0.6em; margin-block: 0.3em 0.6em; margin-inline: 0; }
p.scene-break { display: block; text-align: center; text-indent: 0 !important; margin: 1.5em 0; margin-block: 1.5em; margin-inline: 0; line-height: 1.5; page-break-inside: avoid; break-inside: avoid; }
p.scene-break:empty::before { content: "\2720"; font-size: 1.2em; }
p.scene-gap { display: block; text-indent: 0 !important; margin: 0; line-height: 2em; page-break-inside: avoid; break-inside: avoid; }
p.scene-gap:empty::after { content: "\00A0"; }
p.author-name { text-align: end; text-indent: 0; margin: 3em 0 0; margin-block: 3em 0; margin-inline: 0; break-inside: avoid; }
p.byline { text-align: center; text-indent: 0; }
blockquote { margin: 1em 0; padding-inline: 1em; }
blockquote p { text-indent: 2em; }
ul, ol { margin: 0.6em 0 0.9em 2em; padding: 0; }
li { margin: 0.3em 0; }
hr { border: none; margin: 1.2em 0; }
div[epub|type="pagebreak"], span[epub|type="pagebreak"], div[role="doc-pagebreak"], span[role="doc-pagebreak"] { display: none; }
table { border-collapse: collapse; margin: 1em 0; max-width: 100%; }
th, td { padding: 0.4em 0.6em; vertical-align: top; }
code, pre { font-family: monospace; font-size: 0.95em; }
pre { white-space: pre-wrap; margin: 1em 0; }
.small, .caption, figcaption { font-size: 0.9em; line-height: 1.6; }
html.vertical .headtext_1b { text-align: start; }
`;
$('css').value=defaultCSS;const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));const msg=s=>$('status').textContent=s;const fileData=f=>new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});const safeName=s=>s.replace(/[^a-zA-Z0-9_-]/g,'-');
function clean(s){if(!window.DOMPurify)throw Error('清理函式庫未載入，請確認 vendor 資料夾完整');return DOMPurify.sanitize(s,{ALLOWED_TAGS:['p','h1','h2','h3','h4','strong','em','b','i','u','s','a','img','br','hr','blockquote','ul','ol','li','table','thead','tbody','tr','td','th','div','span','sup','sub','ruby','rt','rp'],ALLOWED_ATTR:['class','id','href','src','alt','title','colspan','rowspan'],ALLOW_DATA_ATTR:false});}
function add(title,html='',group='',author=''){chapters.push({title,html,group,author,filename:'',heading:'',hide:false,titleMode:'text',front:''});}
let deletedChapters=[];
function deleteChapter(index){
 const c=chapters[index];if(!c)return;
 if(!confirm('確定刪除「'+(c.title||'未命名章節')+'」？正文及圖片會一併移除，可在本次工作階段復原。'))return;
 const active=chapters[selected];deletedChapters.push({index,chapter:chapters.splice(index,1)[0]});
 const next=active!==c&&chapters.includes(active)?chapters.indexOf(active):Math.min(index,chapters.length-1);
 choose(next);msg('已刪除「'+(c.title||'未命名章節')+'」，可按復原刪除取回。'+(!chapters.length?' 目前沒有章節，請新增或復原後再輸出。':''))
}

function render(){$('undoDelete').disabled=!deletedChapters.length;$('remove').disabled=!chapters[selected];let list=$('chapters');list.replaceChildren();chapters.forEach((c,i)=>{let row=document.createElement('div');row.className='chapter'+(i===selected?' active':'');row.draggable=true;row.ondragstart=()=>drag=i;row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();if(drag<0)return;let [x]=chapters.splice(drag,1);chapters.splice(i,0,x);drag=-1;choose(i)};let b=document.createElement('button');b.textContent=`${i+1}. ${$('mode').value==='anthology'&&c.group?c.group+' / ':''}${c.title||'（未命名章節）'}`;b.onclick=()=>choose(i);row.append(b);for(let d of [-1,1]){let m=document.createElement('button');m.style.flex='0';m.textContent=d<0?'↑':'↓';m.disabled=i+d<0||i+d>=chapters.length;m.setAttribute('aria-label',d<0?'上移 '+c.title:'下移 '+c.title);m.onclick=()=>{[chapters[i],chapters[i+d]]=[chapters[i+d],chapters[i]];choose(i+d)};row.append(m)}let remove=document.createElement('button');remove.type='button';remove.className='chapter-delete';remove.textContent='刪除';remove.setAttribute('aria-label','刪除章節：'+c.title);remove.onclick=()=>deleteChapter(i);row.append(remove);list.append(row)});refreshWizard();}
const bindings={ctitle:'title',heading:'heading',group:'group',cauthor:'author',filename:'filename',source:'html'};function choose(i){selected=i;let c=chapters[i];$('editor').hidden=!c;if(c){if(isAuthorPage(c))c.authorPage=true;for(let [id,k] of Object.entries(bindings))$(id).value=c[k]||'';c.titleMode=titleMode(c);$('titleMode').value=c.titleMode;$('front').value='';showFront()}render();preview();refreshTools()}
for(let [id,k] of Object.entries(bindings))$(id).oninput=()=>{if(chapters[selected]){chapters[selected][k]=$(id).value;render();preview();refreshTools()}};$('titleMode').onchange=()=>{let c=chapters[selected];if(!c)return;c.titleMode=$('titleMode').value;c.hide=['image','hidden'].includes(c.titleMode);showFront();preview()};$('css').oninput=$('direction').onchange=$('indent').onchange=preview;$('resetCSS').onclick=()=>{$('css').value=defaultCSS;for(let [k,v] of Object.entries({lineHeight:'1.7',paragraphSpace:'0.3',fontChoice:'serif',indentSize:'2',ornament:'✠'}))$(k).value=v;preview()};
function css(){return $('css').value+imageCSS+`\nbody{font-family:${$('fontChoice').value};line-height:${$('lineHeight').value}}\np.bodytext,p.BOLD{margin-bottom:${$('paragraphSpace').value}em;margin-block-end:${$('paragraphSpace').value}em}\np.bodytext,p.BOLD{text-indent:${$('indent').value==='auto'?$('indentSize').value:0}em}\np.scene-break:empty::before{content:${JSON.stringify($('ornament').value)}}`+($('direction').value==='vertical'?'\nhtml{writing-mode:vertical-rl;-epub-writing-mode:vertical-rl}':$('direction').value==='horizontal'?'\nhtml{writing-mode:horizontal-tb}':'')}
function normalize(html){let d=document.createElement('div');d.innerHTML=clean(html);for(let p of [...d.querySelectorAll('p')]){let t=p.textContent.trim();if(!p.className&&!p.closest('li,td,th,blockquote')&&!p.querySelector('img')){if(!t){if($('gaps').value==='remove'){p.remove();continue}p.className='scene-gap';p.replaceChildren();}else if(/^(?:[＊*✠◆◇※❖✦✧•·]\s*)+$/u.test(t)){p.className='scene-break';}else p.className='bodytext';}if(p.matches('.scene-gap')&&$('gaps').value==='merge'&&p.previousElementSibling?.matches('.scene-gap')){p.remove();continue}if(!p.matches('.bodytext,.BOLD')||$('indent').value==='original')continue;let w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),n;while(n=w.nextNode()){n.nodeValue=n.nodeValue.replace(/^[\s\u3000]+/u,'');if(n.nodeValue)break}}return d.innerHTML}
function titleClean(t){return t.trim().replace(/^[#＃]+\s*/u,'').trim()}
function asciiStem(input,fallback='book-001'){
 let t=String(input??'').trim().replace(/\.epub$/i,'');
 if(window.pinyinPro?.pinyin)t=window.pinyinPro.pinyin(t,{toneType:'none',type:'array',nonZh:'consecutive'}).join('-');
 t=t.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/-+/g,'-').replace(/^[-_]+|[-_]+$/g,'').slice(0,80).replace(/[-_]+$/g,'');
 if(!t||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(t))return fallback;return t
}
function decodeImage(data){
 const m=/^data:[^;,]*;base64,([A-Za-z0-9+/=\s]+)$/i.exec(data);if(!m)throw Error('圖片資料格式不正確');
 const b64=m[1].replace(/\s/g,'');let bytes;try{bytes=atob(b64.slice(0,24))}catch{throw Error('圖片 Base64 資料無效')}
 const code=i=>bytes.charCodeAt(i);let type;
 if([137,80,78,71,13,10,26,10].every((v,i)=>code(i)===v))type='image/png';
 else if(code(0)===255&&code(1)===216&&code(2)===255)type='image/jpeg';
 else if(bytes.startsWith('GIF87a')||bytes.startsWith('GIF89a'))type='image/gif';
 else if(bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP')type='image/webp';
 else throw Error('不支援或無效圖片格式：請使用 PNG/JPG/GIF/WebP');
 return {type,base64:b64,ext:type.split('/')[1].replace('jpeg','jpg')}
}
function outputFilename(){const mode=$('outputMode').value;let stem=mode==='number'?'book-001':asciiStem(mode==='custom'?$('outputCustom').value:$('title').value);return stem+'.epub'}
function chapterNames(){const used=new Set(['cover','back-cover']);return chapters.map((c,i)=>{const base='chapter-'+String(i+1).padStart(2,'0');let stem=c.contentWarningPage?'content-warning':c.copyrightPage?'copyright':c.filename?asciiStem(c.filename.replace(/\.xhtml$/i,''),base):base;let name=stem,n=2;while(used.has(name.toLowerCase()))name=stem+'-'+n++;used.add(name.toLowerCase());return name})}
function titleMode(c){return ['text','image','both','hidden'].includes(c.titleMode)?c.titleMode:c.front?(c.hide?'image':'both'):(c.hide?'hidden':'text')}
function showFront(){let c=chapters[selected];if(!c)return;let active=['image','both'].includes(titleMode(c));$('frontControls').hidden=!active;$('frontPreview').hidden=!c.front;$('frontPreview').src=c.front||'';$('frontStatus').textContent=c.front?'已上傳圖片': '尚未上傳圖片（輸出前必須上傳）'}
function body(c){let mode=titleMode(c),hide=['image','hidden'].includes(mode),heading=c.heading||c.title;return (['image','both'].includes(mode)&&c.front?`<div class="chapter-cover"><img src="${esc(c.front)}" alt="${esc(heading)}"/></div>`:'')+`<${hide?'h1':'h2'} class="${hide?'headtext_1a':'headtext_1b'}">${esc(heading)}</${hide?'h1':'h2'}>` +($('mode').value==='anthology'&&c.author?`<p class="byline">${esc(c.author)}</p>`:'')+normalize(c.html)}
function preview(){let c=chapters[selected];try{$('preview').srcdoc=`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>${css().replace(/<\/style/gi,'')}</style>${c?body(c):''}`;let d=document.createElement('div');d.innerHTML=c?clean(c.html):'';$('count').textContent=`字元數（不含空白）：${(d.textContent||'').replace(/\s/g,'').length}`}catch(e){msg(e.message)}}
$('add').onclick=()=>{add('新章節');choose(chapters.length-1)};$('remove').onclick=()=>deleteChapter(selected);$('undoDelete').onclick=()=>{let item=deletedChapters.pop();if(!item)return;let index=Math.min(item.index,chapters.length);chapters.splice(index,0,item.chapter);choose(index);msg('已復原章節及正文。')};$('copyright').onclick=()=>{add('版權頁',`<p>${esc($('title').value)}</p><p>作者：${esc($('authors').value)}</p><p>版權所有，未經授權不得重製。</p>`);choose(chapters.length-1)};$('authorPage').onclick=()=>{add('作者介紹');chapters.at(-1).authorPage=true;choose(chapters.length-1);$('authorText').focus();$('authorEditor').scrollIntoView({block:'center',behavior:'auto'});msg('已新增作者介紹，可直接輸入文字。')};
let coverPending=false,coverError='',coverToken=0;
async function readCover(f){
 const bytes=new Uint8Array(await f.arrayBuffer());
 const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)throw Error('封面不是有效的 PNG 或 JPEG 檔案');
 const data=await fileData(new Blob([bytes],{type:png?'image/png':'image/jpeg'}));
 await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>im.naturalWidth&&im.naturalHeight?resolve():reject(Error('圖片尺寸無效'));im.onerror=()=>reject(Error('圖片無法解碼，請重新匯出 PNG 或 JPG'));im.src=data});
 return data;
}
$('cover').onchange=async()=>{const f=$('cover').files[0];if(!f)return;const token=++coverToken;coverPending=true;coverError='';$('coverStatus').textContent='正在讀取封面…';try{const data=await readCover(f);if(token!==coverToken)return;cover=data;showCover();$('coverStatus').textContent='封面已載入：'+f.name;msg('封面已載入')}catch(e){if(token!==coverToken)return;coverError=e.message;$('coverStatus').textContent='封面讀取失敗：'+coverError;msg(coverError)}finally{if(token===coverToken){coverPending=false;$('cover').value=''}}};
function showCover(){const im=$('coverPreview');im.hidden=!cover;if(cover)im.src=cover;else im.removeAttribute('src');}
$('clearCover').onclick=()=>{++coverToken;coverPending=false;coverError='';cover='';$('cover').value='';showCover();$('coverStatus').textContent='未設定封面'};
$('front').onchange=async()=>{let c=chapters[selected],f=$('front').files[0];if(c&&f){try{const data=await fileData(f);const checked=decodeImage(data);const validated='data:'+checked.type+';base64,'+checked.base64;await new Promise((resolve,reject)=>{let im=new Image();im.onload=resolve;im.onerror=()=>reject(Error('扉頁圖片無法解碼'));im.src=validated});if(!chapters.includes(c))return;c.front=validated;if(chapters[selected]===c){showFront();preview()}msg('扉頁已載入')}catch(e){msg('扉頁讀取失敗：'+e.message)}finally{$('front').value=''}}};$('clearFront').onclick=()=>{chapters[selected].front='';$('front').value='';showFront();preview()};
let importSources=[],sourceSeq=0,importBusy=false,splitMode='';
function splitSource(source){
 const d=document.createElement('div');d.innerHTML=source.html;
 let result=[],title='未命名章節',parts=[],hasTitle=false;
 const commit=()=>{result.push({title,html:parts.join(''),group:'',author:'',filename:'',heading:'',hide:false,titleMode:'text',front:'',sourceId:source.id});parts=[]};
 for(const n of [...d.childNodes]){
  if(isSplitMarker(n)){if(parts.some(x=>x.trim())||hasTitle)commit();title=titleClean(n.textContent)||'未命名章節';hasTitle=true}
  else if(n.nodeType===1||n.textContent.trim())parts.push(n.nodeType===1?n.outerHTML:esc(n.textContent))
 }
 if(parts.length||hasTitle||!result.length)commit();
 return result
}
async function importFiles(files){
 if(importBusy||!splitMode)return;
 importBusy=true;refreshWizard();let warnings=[],successful=0,first=chapters.length;
 for(const f of files){
  try{let html;
   if(/\.pages$/i.test(f.name)){let text=await pagesPlainText(await f.arrayBuffer());html=text.split(/\r\n|\r|\n/).map(t=>'<p>'+esc(t)+'</p>').join('');warnings.push(f.name+'：Pages 測試版僅匯入文字與段落，請核對正文；原始樣式及圖片不保留。')}
   else if(/\.docx$/i.test(f.name)){if(!window.mammoth)throw Error('Mammoth 未載入');let result=await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()},{styleMap:$('mapping').value.split('\n').filter(Boolean)});html=result.value;warnings.push(...result.messages.map(m=>m.message))}
   else if(/\.txt$/i.test(f.name)){html=(await f.text()).split(/\r\n|\r|\n/).map(t=>'<p>'+esc(t)+'</p>').join('')}
   else throw Error('僅支援 Pages、DOCX、TXT');
   const source={id:++sourceSeq,name:f.name,html:clean(html)};let made=splitSource(source);source.count=made.length;source.mode=splitDescription();importSources.push(source);chapters.push(...made);successful++;
  }catch(err){warnings.push(f.name+'：'+err.message)}
 }
 importBusy=false;$('import').value='';choose(successful?first:selected);msg((successful?'匯入完成，共 '+successful+' 份。':'沒有成功匯入的檔案。')+(warnings.length?'\n'+warnings.join('\n'):''));refreshWizard()
}
$('import').onchange=e=>importFiles([...e.target.files]);

function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}$('save').onclick=()=>download(new Blob([JSON.stringify({version:1,metadata:Object.fromEntries(fields.map(k=>[k,$(k).value])),chapters,cover,backCover,splitOptions:Object.fromEntries(splitIds.map(id=>[id,$(id).checked]))},null,2)],{type:'application/json'}),'epub-project.json');$('load').onchange=async()=>{try{let p=JSON.parse(await $('load').files[0].text());if(p.version!==1||!Array.isArray(p.chapters))throw Error('不支援的專案格式');for(let k of fields)if(typeof p.metadata?.[k]==='string')$(k).value=p.metadata[k];$('outputMode').value=p.metadata?.outputMode||'pinyin';$('outputCustom').value=p.metadata?.outputCustom||'';importSources=[];sourceSeq=0;chapters=p.chapters.map(({sourceId,...c})=>{if(c.contentWarningPage)c.html=warningHTML(c);return c});deletedChapters=[];splitHistory=[];for(const id of splitIds)$(id).checked=p.splitOptions?.[id]??true;setSplitMode('custom',true);$('inlineImage').value='';imageStatus('');backToken++;backPending=false;backError='';backCover=p.backCover||'';showBack();++coverToken;coverPending=false;coverError='';cover=p.cover||'';showCover();$('coverStatus').textContent=cover?'已載入專案封面':'未設定封面';choose(chapters.length?0:-1);showStep(2);msg('專案已載入；已儲存的章節可手動編輯。重新分割僅適用於本次匯入的原稿。')}catch(e){msg(e.message)}};
function validate(){let errors=[];if(importBusy)errors.push('原稿仍在讀取，請稍候');if(backPending)errors.push('封底仍在讀取');if(backError)errors.push('封底讀取失敗：'+backError);if(inlinePending)errors.push('插圖仍在讀取');else if(hasUninsertedImage())errors.push('已選擇圖片但尚未插入，請回第 3 步點擊「插入圖片」，或取消選擇圖片。');if(coverPending)errors.push("封面仍在讀取，請稍候");if(coverError)errors.push("封面讀取失敗，請重新上傳或移除封面："+coverError);if(!$('title').value.trim())errors.push('缺少書名');if(!$('authors').value.trim())errors.push('缺少作者');if(!chapters.length)errors.push('沒有章節');for(let [i,c] of chapters.entries()){if(['image','both'].includes(titleMode(c))&&!c.front)errors.push('第 '+(i+1)+' 章：圖片模式尚未上傳扉頁');if(!c.title.trim())errors.push('章節缺少名稱');if(c.contentWarningPage&&!hasContentWarnings(c))errors.push('第 '+(i+1)+' 章：請選擇或填寫內容警告，或刪除該頁');if(isAuthorPage(c)&&!authorPlain(c).trim()&&!fragment(c).querySelector('img'))errors.push('第 '+(i+1)+' 章：作者介紹尚未填寫，請編輯或刪除該章節');}return errors}$('check').onclick=()=>{let e=validate();msg(e.length?e.join('\n'):'基本欄位與檔名檢查通過。仍需 EPUBCheck 驗證。')};
const xml='<?xml version="1.0" encoding="UTF-8"?>\n';const doctype='<!DOCTYPE html>\n';function page(title,content,isCover=false){return xml+doctype+`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${esc($('lang').value)}" xml:lang="${esc($('lang').value)}">\n<head>\n    <title>${esc(title)}</title>\n    <link rel="stylesheet" type="text/css" href="../Styles/book.css"/>\n</head>\n<body${isCover?' epub:type="cover"':''}>\n${content}\n</body>\n</html>`}
let buildBusy=false;
function exportStatus(text,state='neutral'){const el=$('exportStatus');el.textContent=text;el.dataset.state=state;}
function refreshExportStatus(){if(buildBusy)return;const errors=validate();exportStatus(errors.length?'無法輸出：'+errors.join('；'):'基本欄位齊全，可輸出 EPUB',errors.length?'error':'ready');}
async function build(checkOnly=false){if(buildBusy)return;buildBusy=true;$('export').disabled=true;$('check').disabled=true;exportStatus(checkOnly?'正在檢查結構…':'正在準備 EPUB…');try{let errors=validate();if(errors.length)throw Error(errors.join('\n'));if(!window.JSZip)throw Error('JSZip 未載入');let zip=new JSZip(),manifest=[],spine=[],nav=[],images=0,illustrations=0,warnings=[],names=chapterNames(),assetPaths=new Set();zip.file('mimetype','application/epub+zip',{compression:'STORE'});zip.file('META-INF/container.xml',xml+'<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');function put(path,data,id,type,props=''){if(assetPaths.has(path.toLowerCase()))throw Error('重複資源：'+path);assetPaths.add(path.toLowerCase());zip.file('EPUB/'+path,data);manifest.push(`<item id="${id}" href="${esc(path)}" media-type="${type}"${props?' properties="'+props+'"':''}/>`)}function img(data,isCover=false,stem=''){let m=decodeImage(data);let id='img'+(++images),ext=m.ext,base=isCover?'cover':stem||'illustration-'+String(++illustrations).padStart(3,'0'),path='Images/'+base+'.'+ext,n=2;while(assetPaths.has(path.toLowerCase()))path='Images/'+base+'-'+n+++'.'+ext;assetPaths.add(path.toLowerCase());zip.file('EPUB/'+path,m.base64,{base64:true});manifest.push(`<item id="${id}" href="${path}" media-type="${m.type}"${isCover?' properties="cover-image"':''}/>`);return '../'+path}put('Styles/book.css',css(),'css','text/css');if(cover){let path=img(cover,true);put('Text/cover.xhtml',page('封面',`    <div class="front">\n        <img src="${path}" alt="封面"/>\n    </div>`,true),'cover','application/xhtml+xml');spine.push('<itemref idref="cover"/>')}
for(let [i,c] of chapters.entries()){let doc=document.implementation.createDocument('http://www.w3.org/1999/xhtml','div');let parsed=new DOMParser().parseFromString(body(c),'text/html');for(let im of [...parsed.body.querySelectorAll('img')]){let src=im.getAttribute('src')||'';if(src.startsWith('data:'))im.setAttribute('src',img(src,false,im.closest('.chapter-cover')?names[i]+'-cover':''));else{warnings.push('移除未封裝圖片：'+src);im.remove()}}for(let a of parsed.body.querySelectorAll('a')){let h=a.getAttribute('href')||'';if(h&&!/^(https?:|mailto:|#)/i.test(h)){a.removeAttribute('href');warnings.push('移除未解析連結：'+h)}}function serialize(n,depth=0,inline=false){if(n.nodeType===3)return esc(n.nodeValue);if(n.nodeType!==1)return '';let tag=n.localName,attrs=[...n.attributes].filter(a=>a.name!=='xmlns').map(a=>' '+a.name+'="'+esc(a.value)+'"').join(''),pad=inline?'':'    '.repeat(depth);if(['img','br','hr'].includes(tag))return pad+'<'+tag+attrs+'/>';let block=['div','blockquote','ul','ol','table','thead','tbody','tr'].includes(tag)&&[...n.childNodes].every(x=>x.nodeType===1||!x.textContent.trim());let inner=block?[...n.children].map(x=>serialize(x,depth+1)).join('\n'):[...n.childNodes].map(x=>serialize(x,0,true)).join('');return pad+'<'+tag+attrs+'>'+(block&&inner?'\n'+inner+'\n'+pad:inner)+'</'+tag+'>'}let content=[...parsed.body.childNodes].filter(n=>n.nodeType===1||n.textContent.trim()).map(n=>serialize(n,1)).join('\n');let path='Text/'+names[i]+'.xhtml',id='ch'+i;put(path,page(c.title,content),id,'application/xhtml+xml');spine.push(`<itemref idref="${id}"/>`);nav.push({title:c.title,path,group:$('mode').value==='anthology'?c.group:''})}
if(backCover){let path=img(backCover,false,'back-cover');put('Text/back-cover.xhtml',page('封底',`    <div class="front">\n        <img src="${path}" alt="封底"/>\n    </div>`),'backcover','application/xhtml+xml');spine.push('<itemref idref="backcover"/>')}
let groups=[];for(let n of nav){let last=groups.at(-1);if(n.group&&last?.group===n.group)last.items.push(n);else groups.push({group:n.group,items:[n]})}let link=n=>`<li><a href="${esc(n.path)}">${esc(n.title)}</a></li>`;let toc=groups.map(g=>g.group?`<li><span>${esc(g.group)}</span><ol>${g.items.map(link).join('')}</ol></li>`:g.items.map(link).join('')).join('');put('nav.xhtml',xml+doctype+`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${esc($('lang').value)}" xml:lang="${esc($('lang').value)}">\n<head><title>目錄</title></head>\n<body>\n<nav epub:type="toc" id="toc"><h1>目錄</h1><ol>${toc}</ol></nav>\n</body>\n</html>`,'nav','application/xhtml+xml','nav');let uid=$('isbn').value.trim()?'urn:isbn:'+$('isbn').value.trim():'urn:uuid:'+(crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''));let ncx=nav.map((n,i)=>`<navPoint id="n${i}" playOrder="${i+1}"><navLabel><text>${esc(n.title)}</text></navLabel><content src="${esc(n.path)}"/></navPoint>`).join('');put('toc.ncx',xml+`<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${esc(uid)}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${esc($('title').value)}</text></docTitle><navMap>${ncx}</navMap></ncx>`,'ncx','application/x-dtbncx+xml');zip.file('EPUB/content.opf',xml+`<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${esc(uid)}</dc:identifier><dc:title>${esc($('title').value)}</dc:title><dc:language>${esc($('lang').value)}</dc:language>${$('authors').value.split('\n').filter(x=>x.trim()).map(x=>`<dc:creator>${esc(x.trim())}</dc:creator>`).join('')}${$('publisher').value?`<dc:publisher>${esc($('publisher').value)}</dc:publisher>`:''}${$('date').value?`<dc:date>${esc($('date').value)}</dc:date>`:''}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/,'Z')}</meta></metadata><manifest>${manifest.join('')}</manifest><spine toc="ncx"${$('direction').value==='vertical'?' page-progression-direction="rtl"':$('direction').value==='horizontal'?' page-progression-direction="ltr"':''}>${spine.join('')}</spine></package>`);let allPaths=Object.keys(zip.files).filter(path=>!zip.files[path].dir),pathKeys=new Set();for(const path of allPaths){if(!/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?(?:\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?)*$/.test(path)||pathKeys.has(path.toLowerCase()))throw Error('檔名相容性檢查失敗：'+path);pathKeys.add(path.toLowerCase())}let parsedFiles=new Map();for(let path of Object.keys(zip.files)){if(!/\.(xhtml|opf|ncx|xml)$/.test(path))continue;let raw=await zip.file(path).async('string');let d=new DOMParser().parseFromString(raw,'application/xml');if(d.querySelector('parsererror'))throw Error('XML 格式錯誤：'+path);if(path.endsWith('.xhtml')&&(!raw.includes('<!DOCTYPE html>')||d.documentElement.localName!=='html'||!d.getElementsByTagNameNS('http://www.w3.org/1999/xhtml','head').length||!d.getElementsByTagNameNS('http://www.w3.org/1999/xhtml','body').length))throw Error('XHTML 結構不完整：'+path);parsedFiles.set(path,d)}let opf=parsedFiles.get('EPUB/content.opf'),items=new Map([...opf.getElementsByTagNameNS('*','item')].map(n=>[n.getAttribute('id'),n.getAttribute('href')]));for(let href of items.values())if(!zip.file('EPUB/'+href))throw Error('資源不存在：'+href);if(new Set([...items.values()].map(x=>x.toLowerCase())).size!==items.size)throw Error('資源清單有重複檔名');if(cover){let ci=[...opf.getElementsByTagNameNS('*','item')].filter(n=>n.getAttribute('properties')==='cover-image');let cd=parsedFiles.get('EPUB/Text/cover.xhtml');let src=cd?.getElementsByTagNameNS('*','img')[0]?.getAttribute('src');if(ci.length!==1||src!=='../'+ci[0].getAttribute('href')||!zip.file('EPUB/'+ci[0].getAttribute('href')))throw Error('封面資源或 OPF 連結錯誤');}let order=[...opf.getElementsByTagNameNS('*','itemref')].map(n=>items.get(n.getAttribute('idref')));if(order.some(x=>!x)||order.join('|')!==[...(cover?['Text/cover.xhtml']:[]),...nav.map(n=>n.path),...(backCover?['Text/back-cover.xhtml']:[])].join('|'))throw Error('閱讀順序錯誤');let nd=parsedFiles.get('EPUB/nav.xhtml');let links=[...nd.getElementsByTagNameNS('*','a')].map(n=>n.getAttribute('href'));let nc=parsedFiles.get('EPUB/toc.ncx');let nl=[...nc.getElementsByTagNameNS('*','content')].map(n=>n.getAttribute('src'));if([links,nl].some(a=>a.join('|')!==nav.map(n=>n.path).join('|')||a.some(x=>!zip.file('EPUB/'+x))))throw Error('目錄連結或順序錯誤');for(const [path,d] of parsedFiles){if(!path.endsWith('.xhtml'))continue;for(const im of d.getElementsByTagNameNS('*','img')){let src=im.getAttribute('src');let resolved=src?.startsWith('../')?'EPUB/'+src.slice(3):'';if(!resolved||!zip.file(resolved)||![...items.values()].some(h=>'EPUB/'+h===resolved))throw Error('圖片資源連結錯誤：'+path);}}for(const [path,d] of parsedFiles){if(!path.endsWith('.xhtml'))continue;for(const el of d.getElementsByTagNameNS('*','link')){const href=el.getAttribute('href');if(href!=='../Styles/book.css'||!zip.file('EPUB/Styles/book.css'))throw Error('樣式連結錯誤：'+path)}}let report='結構檢查通過：英文檔名（無重複）、XHTML、XML、資源清單、NAV / NCX 及閱讀順序。\n'+warnings.join('\n');msg(report);if(checkOnly){exportStatus('結構檢查通過，可輸出 EPUB','ready');return;}if(!confirm(report+'\n是否輸出 EPUB？')){exportStatus('已取消輸出');return;}exportStatus('正在產生 EPUB…');let blob=await zip.generateAsync({type:'blob',mimeType:'application/epub+zip',compression:'DEFLATE'});download(blob,outputFilename());msg('已生成 EPUB。\n'+report+'\n仍需 EPUBCheck 及閱讀器驗證。');exportStatus('EPUB 已產生，已啟動下載','ready')}catch(e){msg(e.message);exportStatus('無法'+(checkOnly?'完成檢查':'輸出')+'：'+e.message.replace(/\n/g,'；'),'error')}finally{buildBusy=false;$('export').disabled=false;$('check').disabled=false}};

for(let id of ['gaps','lineHeight','paragraphSpace','fontChoice','indentSize','ornament'])$(id).oninput=preview;
function editableParagraphs(d){return [...d.querySelectorAll('p')].filter(n=>!n.querySelector('img'))}
function paragraphPreview(n){return n.textContent.trim().replace(/\s+/g,' ')||'（空白段落）'}
function updateParagraphSelection(){
 const c=chapters[selected],d=c?fragment(c):null,ps=d?editableParagraphs(d):[],n=ps[Number($('paragraphPicker').value)],blocked=!c||c.copyrightPage||c.contentWarningPage||!n;
 $('paragraphSample').textContent=n?paragraphPreview(n):'尚無可選擇的文字段落';
 $('paragraphClass').disabled=blocked;$('applyClass').disabled=blocked;
 if(n){const matched=[...$('paragraphClass').options].find(o=>n.classList.contains(o.value));$('paragraphClass').value=matched?.value||'bodytext'}
}
function refreshParagraphPicker(){
 const c=chapters[selected],picker=$('paragraphPicker'),previous=picker.value;picker.replaceChildren();$('paragraphStyles').hidden=!c||!!c.copyrightPage||!!c.contentWarningPage;
 if(c&&!c.copyrightPage&&!c.contentWarningPage){editableParagraphs(fragment(c)).forEach((n,i)=>{const option=document.createElement('option');option.value=i;option.textContent=(i+1)+'. '+paragraphPreview(n).slice(0,110);picker.append(option)});if([...picker.options].some(o=>o.value===previous))picker.value=previous}
 updateParagraphSelection()
}
$('paragraphPicker').onchange=updateParagraphSelection;
$('applyClass').onclick=()=>{let c=chapters[selected];if(!c||c.copyrightPage||c.contentWarningPage)return;let d=fragment(c),ps=editableParagraphs(d),index=Number($('paragraphPicker').value),n=ps[index];if(!n){msg('請先選擇文字段落');return}const classes=[...$('paragraphClass').options].map(o=>o.value);n.classList.remove(...classes);n.classList.add($('paragraphClass').value);c.html=d.innerHTML;$('source').value=c.html;preview();refreshTools();msg('已套用所選段落樣式')};
$('export').onclick=()=>build(false);$('check').onclick=()=>build(true);

// v0.6: all editing state lives in memory; only explicit project downloads persist it.
const splitIds=['splitH1','splitH2','splitHash'];
function isSplitMarker(n){return !!n.textContent.trim()&&((n.nodeName==='H1'&&$('splitH1').checked)||(n.nodeName==='H2'&&$('splitH2').checked)||(n.nodeName==='P'&&$('splitHash').checked&&/^\s*[#＃]+\s*[^#＃\s]/u.test(n.textContent)))}
const imageCSS=`
.illustration{margin:1em 0;text-indent:0;break-inside:avoid;page-break-inside:avoid;text-align:center}
.illustration img{display:inline-block;height:auto;max-width:100%;max-height:90vh}
.illustration.w100 img{width:100%}.illustration.w75 img{width:75%}.illustration.w50 img{width:50%}
.illustration.align-left{text-align:left}.illustration.align-right{text-align:right}.illustration.align-center{text-align:center}
.illustration.full-page{break-before:page;break-after:page;page-break-before:always;page-break-after:always}
p.copyright-line,p.author-intro-line{text-indent:0;margin:0 0 .6em;white-space:pre-wrap}
`;
let splitHistory=[],backToken=0,backPending=false,backError='',inlinePending=false;
function fragment(c){let d=document.createElement('div');d.innerHTML=clean(c.html);return d}
function blocks(d){return [...d.children]}
function picked(d){return blocks(d)[Number($('blockPicker').value)]}
function refreshTools(index,preserveAuthor=false){
 const c=chapters[selected];const picker=$('blockPicker');const previous=index??Number(picker.value);
 picker.replaceChildren();
 const copyright=!!c?.copyrightPage,warning=!!c?.contentWarningPage;
 $('copyrightEditor').hidden=!copyright;$('visualEditor').hidden=copyright||warning;
 $('contentWarningEditor').hidden=!warning;if(warning)refreshContentWarnings(c);
 $('anthologyFields').hidden=$('mode').value!=='anthology'||!c||copyright||warning;
 $('source').disabled=!c||warning;$('filename').disabled=!c||warning;if(!c){$('source').value='';$('filename').value=''}
 $('technicalHint').textContent=warning?'內容警告請回第 3 步使用專用欄位編輯。':!c?'請先選擇欲編輯的章節。':'目前章節：'+c.title;
 refreshParagraphPicker();
 if(copyright)$('copyrightText').value=copyrightPlain(c);
 const author=isAuthorPage(c);$('authorEditor').hidden=!author;
 if(author){const complex=!authorCanLive(c);$('authorText').disabled=complex;$('authorRichNotice').hidden=!complex;if(!preserveAuthor)$('authorText').value=authorPlain(c)}

 if(c){const nodes=blocks(fragment(c));nodes.forEach((n,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+'. '+(n.matches('.illustration')?'[插圖] '+(n.querySelector('img')?.alt||'未填描述'):('['+n.tagName+'] '+(n.textContent.trim().replace(/\s+/g,' ').slice(0,75)||'（空白）')));picker.append(o)});if(nodes.length)picker.value=String(Math.max(0,Math.min(Number.isFinite(previous)?previous:0,nodes.length-1)))}
 updateButtons();
 $('undoSplit').disabled=!splitHistory.length;
}
function updateButtons(){
 const c=chapters[selected],n=c?picked(fragment(c)):null;const isText=!!n&&/^(P|H1|H2|H3|H4)$/.test(n.tagName)&&!n.querySelector('img')&&!!n.textContent.trim();
 for(const id of ['markH1','markH2','markP'])$(id).disabled=!isText;
 $('splitHere').disabled=!isText||!/^H[12]$/.test(n?.tagName||'');
 const isImg=!!n?.matches('.illustration')&&!!n.querySelector('img');
 $('updateImage').disabled=!isImg;$('removeImage').disabled=!isImg;
 if(isImg){$('imageWidth').value=(n.className.match(/\bw(100|75|50)\b/)||[])[1]||'100';$('imageAlign').value=(n.className.match(/\balign-(left|right|center)\b/)||[])[1]||'center';$('imagePage').checked=n.matches('.full-page');$('imageAlt').value=n.querySelector('img').alt}
}
$('blockPicker').onchange=updateButtons;
function commitFragment(c,d,i){c.html=d.innerHTML;$('source').value=c.html;preview();refreshTools(i)}
function mark(tag){const c=chapters[selected];if(!c)return;const d=fragment(c),n=picked(d);if(!n||! /^(P|H1|H2|H3|H4)$/.test(n.tagName)||n.querySelector('img'))return;const next=document.createElement(tag);next.innerHTML=n.innerHTML;if(tag==='p')next.className='bodytext';n.replaceWith(next);commitFragment(c,d);msg('已設定為 '+tag.toUpperCase()+'，尚未分割。')}
$('markH1').onclick=()=>mark('h1');$('markH2').onclick=()=>mark('h2');$('markP').onclick=()=>mark('p');
$('splitHere').onclick=()=>{
 const c=chapters[selected];if(!c)return;const d=fragment(c),n=picked(d);if(!n||!/^H[12]$/.test(n.tagName))return;const title=titleClean(n.textContent);if(!title){msg('標題不可空白');return}
 const original=JSON.stringify(c),left=d.cloneNode(false),right=d.cloneNode(false);let seen=false;for(const child of [...d.childNodes]){if(child===n){seen=true;continue}(seen?right:left).append(child.cloneNode(true))}
 const index=selected;let created=null;if(!left.textContent.trim()&&!left.querySelector('img,hr')&&!left.children.length){c.title=title;c.heading='';c.html=right.innerHTML;}
 else{c.html=left.innerHTML;created={title,html:right.innerHTML,group:c.group,author:c.author,filename:'',heading:'',hide:false,titleMode:'text',front:'',sourceId:c.sourceId};chapters.splice(index+1,0,created)}
 splitHistory.push({c,created,original,after:JSON.stringify(c),createdAfter:created?JSON.stringify(created):null});choose(created?index+1:index);msg('已從標題分割。可立即復原，分割後若有其他修改請先保留內容。')
};
$('undoSplit').onclick=()=>{
 const h=splitHistory.at(-1);if(!h)return;const i=chapters.indexOf(h.c),j=h.created?chapters.indexOf(h.created):-1;
 if(i<0||JSON.stringify(h.c)!==h.after||(h.created&&(j!==i+1||JSON.stringify(h.created)!==h.createdAfter))){msg('分割後的章節已修改、移動或刪除，為避免覆蓋修改，無法復原此分割。');return}
 if(h.created)chapters.splice(j,1);Object.assign(h.c,JSON.parse(h.original));splitHistory.pop();choose(i);msg('已復原分割，原本正文與標題均保留。')
};
function hasUninsertedImage(){return !!$('inlineImage').files.length}
function imageStatus(text,state='neutral'){const el=$('imageStatus');el.textContent=text;el.dataset.state=state}
function refreshInlineControls(){const chosen=hasUninsertedImage();$('insertImage').disabled=inlinePending||!chosen||!chapters[selected]||!!chapters[selected].copyrightPage||!!chapters[selected].contentWarningPage;$('inlineImage').disabled=inlinePending;$('cancelInlineImage').hidden=!chosen;$('cancelInlineImage').disabled=inlinePending;$('cancelPendingExport').hidden=!chosen;$('cancelPendingExport').disabled=inlinePending;}
function cancelInlineSelection(){if(inlinePending)return;$('inlineImage').value='';imageStatus('已取消選擇，未變更已插入的圖片。');refreshInlineControls();refreshWizard();refreshExportStatus()}
$('inlineImage').onchange=()=>{imageStatus(hasUninsertedImage()?'已選擇圖片，尚未插入。請確認位置與排版後點擊「插入圖片」。':'尚未選擇圖片。',hasUninsertedImage()?'error':'neutral');refreshInlineControls();refreshWizard();refreshExportStatus()};
$('cancelInlineImage').onclick=$('cancelPendingExport').onclick=cancelInlineSelection;
function illustrationClass(){return 'illustration w'+$('imageWidth').value+' align-'+$('imageAlign').value+($('imagePage').checked?' full-page':'')}
$('insertImage').onclick=async()=>{
 if(inlinePending)return;const c=chapters[selected],f=$('inlineImage').files[0];if(!c||!f||c.copyrightPage||c.contentWarningPage){imageStatus('請先選擇圖片與一般章節。','error');return}
 const original=c.html,position=$('imagePosition').value,i=Number($('blockPicker').value),cls=illustrationClass(),alt=$('imageAlt').value;
 inlinePending=true;refreshInlineControls();imageStatus('正在讀取圖片…');refreshWizard();refreshExportStatus();
 try{const data=await readCover(f);if(!chapters.includes(c)||c.html!==original||chapters[selected]!==c)throw Error('讀取時章節已變更，請重新選取圖片。');const d=fragment(c),target=blocks(d)[i],div=document.createElement('div'),im=document.createElement('img');div.className=cls;im.src=data;im.alt=alt;div.append(im);if(position==='start')d.prepend(div);else if(position==='end'||!target)d.append(div);else if(position==='before')target.before(div);else target.after(div);const index=blocks(d).indexOf(div);commitFragment(c,d,index);$('inlineImage').value='';imageStatus('圖片已成功插入。','success')}catch(e){imageStatus('圖片未插入：'+e.message,'error')}finally{inlinePending=false;refreshInlineControls();refreshWizard();refreshExportStatus()}
};
$('updateImage').onclick=()=>{const c=chapters[selected];if(!c)return;const d=fragment(c),n=picked(d);if(!n?.matches('.illustration'))return;n.className=illustrationClass();n.querySelector('img').alt=$('imageAlt').value;commitFragment(c,d);imageStatus(hasUninsertedImage()?'已更新插圖排版；另有新圖片尚未插入。':'已更新插圖排版。',hasUninsertedImage()?'error':'success');};
$('removeImage').onclick=()=>{const c=chapters[selected];if(!c)return;const d=fragment(c),n=picked(d);if(!n?.matches('.illustration'))return;n.remove();commitFragment(c,d);imageStatus(hasUninsertedImage()?'已移除插圖；另有新圖片尚未插入。':'已移除插圖。',hasUninsertedImage()?'error':'success');};
function showBack(){const im=$('backCoverPreview');im.hidden=!backCover;if(backCover)im.src=backCover;else im.removeAttribute('src');$('backCoverStatus').textContent=backCover?'已設定封底':'未設定封底'}
$('backCover').onchange=async()=>{const f=$('backCover').files[0];if(!f)return;const token=++backToken;backPending=true;backError='';$('backCoverStatus').textContent='正在讀取封底…';try{const data=await readCover(f);if(token!==backToken)return;backCover=data;showBack()}catch(e){if(token===backToken){backError=e.message;$('backCoverStatus').textContent=backError}}finally{if(token===backToken){backPending=false;$('backCover').value=''}}};
$('clearBackCover').onclick=()=>{backToken++;backPending=false;backError='';backCover='';$('backCover').value='';showBack()};
const rightsText='※本服務所提供之內容，未經合法授權不得擅自變更、發行、公開播送、重製、改作、散布、轉讓、公開展示、公開傳輸或以任何方式提供他人使用。';
const copyrightWarnings={fiction:'本作品為虛構創作，人物、地點及情節如有雷同，純屬巧合。',rights:rightsText};
const contentWarningTypes=[
 ['adult','成人或露骨性描寫','成人或露骨性描寫'],
 ['violence','暴力與血腥','暴力與血腥：如謀殺、虐待、戰爭、嚴重傷害或屍體描寫。'],
 ['mental','自我傷害與心理健康','自我傷害與心理健康：如自殺、自殘、飲食失調、憂鬱或恐慌。'],
 ['sexual','性暴力與騷擾','性暴力與騷擾：如性侵害、性騷擾、家庭暴力或非自願親密接觸。'],
 ['discrimination','歧視與仇恨言論','歧視與仇恨言論：如種族歧視、性別歧視、恐同或霸凌。']
];
function warningData(c){
 if(!c.contentWarningData||typeof c.contentWarningData!=='object')c.contentWarningData={items:{},custom:''};
 let data=c.contentWarningData;if(!data.items||typeof data.items!=='object')data.items={};
 for(const [id,label,defaultText] of contentWarningTypes){if(!data.items[id]||typeof data.items[id]!=='object')data.items[id]={enabled:false,text:label};if(typeof data.items[id].text!=='string')data.items[id].text=label;data.items[id].enabled=!!data.items[id].enabled}
 if(typeof data.custom!=='string')data.custom='';return data
}
function warningLines(c){const data=warningData(c);return [...contentWarningTypes.filter(([id])=>data.items[id].enabled).map(([id,label])=>data.items[id].text.trim()||label),...data.custom.split(/\r\n|\r|\n/).map(x=>x.trim()).filter(Boolean)]}
function hasContentWarnings(c){return warningLines(c).length>0}
function warningHTML(c){const lines=warningLines(c);return lines.length?'<p class="copyright-line">本作品涉及以下情節，請讀者依自身狀況斟酌閱讀。</p>'+lines.map(line=>'<p class="copyright-line">'+esc(line)+'</p>').join('')+'<p class="copyright-line">若相關內容可能引起您的不適，建議審慎評估是否繼續閱讀。</p>':''}
function updateContentWarning(c){c.html=warningHTML(c);$('source').value=c.html;preview();refreshWizard()}
function refreshContentWarnings(c){
 const data=warningData(c);const list=$('warningOptions');list.replaceChildren();
 for(const [id,label,example] of contentWarningTypes){
  const item=data.items[id],row=document.createElement('div'),checkLabel=document.createElement('label'),check=document.createElement('input'),editor=document.createElement('textarea'),hint=document.createElement('small');
  row.className='warning-option';check.type='checkbox';check.checked=item.enabled;check.id='warning-'+id;checkLabel.append(check,document.createTextNode(' '+label));
  editor.id='warning-text-'+id;editor.rows=2;editor.value=item.text;editor.hidden=!item.enabled;editor.setAttribute('aria-label',label+'警告文字');
  check.onchange=()=>{item.enabled=check.checked;editor.hidden=!item.enabled;updateContentWarning(c)};
  editor.oninput=()=>{item.text=editor.value;updateContentWarning(c)};hint.textContent=example;row.append(checkLabel,hint,editor);list.append(row)
 }
 $('warningCustom').value=data.custom;
}
$('warningCustom').oninput=()=>{const c=chapters[selected];if(!c?.contentWarningPage)return;warningData(c).custom=$('warningCustom').value;updateContentWarning(c)};
$('contentWarningPage').onclick=()=>{
 let i=chapters.findIndex(c=>c.contentWarningPage);if(i<0){add('內容警告');let c=chapters.pop();c.contentWarningPage=true;warningData(c);chapters.unshift(c);i=0}
 choose(i);$('contentWarningEditor').scrollIntoView({block:'center',behavior:'auto'});msg('內容警告頁已開啟，請依作品實際情節選擇或輸入說明。')
};

function copyrightHTML(t){return t.split(/\r?\n/).map(line=>'<p class="copyright-line">'+(line?esc(line):'&#160;')+'</p>').join('')}
const authorPlaceholder='請輸入作者介紹及社群連結。';
function isAuthorPage(c){return !!c&&!c.copyrightPage&&!c.contentWarningPage&&(c.authorPage===true||String(c.title||'').trim()==='作者介紹'||String(c.html||'').trim()==='<p>'+authorPlaceholder+'</p>')}
function authorPlain(c){
 const d=fragment(c);if(d.textContent.trim()===authorPlaceholder&&d.children.length===1)return '';
 for(const a of d.querySelectorAll('a')){const href=a.getAttribute('href')||'';if(/^https?:\/\//i.test(href)&&a.textContent!==href)a.append(' ('+href+')')}
 return [...d.childNodes].filter(n=>n.nodeType===1||n.textContent.trim()).map(n=>(n.textContent||'').replace(/\u00a0/g,' ').trimEnd()).join('\n')
}
function authorCanLive(c){
 const d=fragment(c);return [...d.childNodes].every(n=>n.nodeType===3?!n.textContent.trim():n.nodeType===1&&n.tagName==='P'&&[...n.attributes].every(a=>a.name==='class'&&['author-intro-line','bodytext','scene-gap'].includes(a.value))&&[...n.childNodes].every(k=>k.nodeType===3||k.nodeType===1&&k.tagName==='A'&&k.children.length===0&&k.textContent===k.getAttribute('href')&&/^https?:\/\//i.test(k.textContent)&&k.attributes.length===1))
}
function authorHTML(text){
 const linkify=line=>{let out='',pos=0;for(const m of line.matchAll(/https?:\/\/[^\s<>"'，。；、！？（）]+/giu)){const url=m[0].replace(/[.,;!?]+$/u,'');out+=esc(line.slice(pos,m.index));if(url){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw Error();out+='<a href="'+esc(url)+'">'+esc(url)+'</a>'+esc(m[0].slice(url.length))}catch{out+=esc(m[0])}}else out+=esc(m[0]);pos=m.index+m[0].length}return out+esc(line.slice(pos))};
 return text.split(/\r\n|\r|\n/).map(line=>'<p class="author-intro-line">'+(line?linkify(line):'&#160;')+'</p>').join('')
}
function writeAuthor(c,text){c.authorPage=true;c.html=authorHTML(text);$('source').value=c.html;preview();refreshTools(undefined,true)}
$('authorText').oninput=()=>{const c=chapters[selected];if(!isAuthorPage(c)||$('authorText').disabled)return;writeAuthor(c,$('authorText').value)};
$('authorConvert').onclick=()=>{const c=chapters[selected];if(!isAuthorPage(c)||!confirm('轉為純文字會移除這個作者介紹中的圖片、進階格式及部分連結樣式。確定轉換？取消則保留原內容。'))return;writeAuthor(c,$('authorText').value);$('authorText').focus()};
function copyrightPlain(c){return blocks(fragment(c)).map(n=>n.textContent==='\u00a0'?'':n.textContent).join('\n')}
$('copyright').onclick=()=>{const existing=chapters.findIndex(c=>c.copyrightPage);if(existing>=0){choose(existing);$('copyrightText').focus();$('copyrightEditor').scrollIntoView({block:'center',behavior:'auto'});return}const t=[$('title').value,'作者：'+$('authors').value.trim().replace(/\n/g,'、'),'出版者：'+$('publisher').value,'出版日期：'+$('date').value,'ISBN：'+$('isbn').value,'','Copyright © '+( $('date').value.slice(0,4)||new Date().getFullYear())+' '+$('authors').value.trim().replace(/\n/g,'、'),rightsText].join('\n');add('版權頁',copyrightHTML(t));let c=chapters.at(-1);c.copyrightPage=true;c.titleMode='hidden';choose(chapters.length-1);$('copyrightText').value=t;$('copyrightText').focus();$('copyrightEditor').scrollIntoView({block:'center',behavior:'auto'});msg('已加入版權頁範本，請確認並編輯資訊。')};
$('copyrightText').oninput=()=>{const c=chapters[selected];if(!c?.copyrightPage)return;c.html=copyrightHTML($('copyrightText').value);$('source').value=c.html;preview()};
$('appendWarning').onclick=()=>{const w=copyrightWarnings[$('warningChoice').value],t=$('copyrightText');if(!t.value.includes(w)){t.value+=(t.value?'\n\n':'')+w;t.dispatchEvent(new Event('input'))}};
// Keep the selection controls in sync with the selected chapter, including project loads.

// Wizard navigation and naming. Raw source snapshots are session-only, never auto-saved.
let currentStep=1;
const splitRadios=[...document.querySelectorAll('input[name="splitMode"]')];
function splitDescription(){return [['splitH1','H1'],['splitH2','H2'],['splitHash','#／＃']].filter(([id])=>$(id).checked).map(([,label])=>label).join('、')||'不自動分割'}
function setSplitMode(mode,keep=false){
 splitMode=mode;for(const radio of splitRadios)radio.checked=radio.value===mode;
 if(!keep&&mode!=='custom'){for(const [id,v] of [['splitH1','h1'],['splitH2','h2'],['splitHash','hash']])$(id).checked=mode===v}
 $('customSplit').hidden=mode!=='custom';refreshWizard()
}
for(const radio of splitRadios)radio.onchange=()=>setSplitMode(radio.value);
function refreshWizard(){
 const busy=importBusy,allowed=!!splitMode&&!busy;$('load').disabled=busy||inlinePending;$('save').disabled=busy;refreshInlineControls();
 $('pickImport').disabled=!allowed;$('import').disabled=!allowed;$('dropArea').dataset.disabled=String(!allowed);
 for(const radio of splitRadios)radio.disabled=busy;for(const id of splitIds)$(id).disabled=busy;
 $('importHint').textContent=busy?'正在讀取原稿…':splitMode?'目前條件：'+splitDescription():'請先選擇章節分割方式。';
 $('resplit').disabled=!allowed||!importSources.length;
 $('importResult').hidden=!importSources.length;
 $('importSummary').textContent=importSources.length+' 份原稿・辨識 '+importSources.reduce((n,s)=>n+s.count,0)+' 章（目前專案共 '+chapters.length+' 章）';
 const results=$('sourceResults');results.replaceChildren();for(const s of importSources){let li=document.createElement('li');li.textContent=s.name+'：'+s.count+' 章 · '+s.mode;results.append(li)}
 const picker=$('previewChapter');picker.replaceChildren();for(const [i,c] of chapters.entries()){let o=document.createElement('option');o.value=i;o.textContent=(i+1)+'. '+c.title;picker.append(o)}if(selected>=0)picker.value=String(selected);
 $('customOutputLabel').hidden=$('outputMode').value!=='custom';$('outputName').textContent=outputFilename();
 $('finalSummary').textContent=($('title').value||'（未填書名）')+' · '+chapters.length+' 章 · '+outputFilename();
 const issues=$('issues');issues.replaceChildren();for(const err of validate()){let li=document.createElement('li');li.textContent=err;issues.append(li)}
 $('prevStep').disabled=currentStep===1;$('nextStep').hidden=currentStep===5;
 $('nextStep').disabled=busy||(currentStep===1&&!chapters.length);
 $('nextStep').textContent=['','下一步：書籍資訊','下一步：章節與圖片','下一步：排版與預覽','下一步：檢查與輸出',''][currentStep];
 $('stepHint').textContent=currentStep===1&&!chapters.length?'請先匯入原稿。若要手動新增章節，可直接前往第 3 步。':'';
}
function showStep(step,scroll=true){
 currentStep=Math.max(1,Math.min(5,step));for(let i=1;i<=5;i++)$('step'+i).hidden=i!==currentStep;
 for(const b of document.querySelectorAll('.step-nav button')){if(+b.dataset.step===currentStep)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')}
 $('stepCount').textContent='第 '+currentStep+' 步，共 5 步';$('stepProgress').style.width=currentStep*20+'%';
 const withPreview=[3,4].includes(currentStep);$('previewPane').hidden=!withPreview;$('wizardContent').classList.toggle('with-preview',withPreview);
 refreshWizard();refreshTools();if(scroll)window.scrollTo({top:0,behavior:'auto'});
}
$('mode').onchange=()=>{render();preview();refreshTools()};
for(const b of document.querySelectorAll('.step-nav button'))b.onclick=()=>showStep(+b.dataset.step);
$('prevStep').onclick=()=>showStep(currentStep-1);
$('nextStep').onclick=()=>{if(currentStep===2&&(!$('title').value.trim()||!$('authors').value.trim())){ $('stepHint').textContent='請先填寫書名及作者。';(!$('title').value.trim()?$('title'):$('authors')).focus();return}showStep(currentStep+1)};
$('pickImport').onclick=()=>$('import').click();
const drop=$('dropArea');drop.ondragover=e=>{e.preventDefault();if(!importBusy&&splitMode)drop.classList.add('dragging')};drop.ondragleave=()=>drop.classList.remove('dragging');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');if(!splitMode){msg('請先選擇章節分割方式，再匯入原稿。');return}importFiles([...e.dataTransfer.files])};
$('previewChapter').onchange=()=>choose(Number($('previewChapter').value));
$('resplit').onclick=()=>{
 if(importBusy||!splitMode||!importSources.length)return;
 if(!confirm('重新分割會取代本次匯入原稿所產生的章節（包含已編輯的文字、插圖、扉頁、目錄名稱和排序），可能恢復已刪除的匯入章節。手動新增及舊專案章節會保留。建議先儲存專案備份。確定重新分割？'))return;
 const ids=new Set(importSources.map(s=>s.id)),first=chapters.findIndex(c=>ids.has(c.sourceId));const retained=chapters.filter(c=>!ids.has(c.sourceId)),rebuilt=[];
 for(const source of importSources){const made=splitSource(source);source.count=made.length;source.mode=splitDescription();rebuilt.push(...made)}
 const at=first<0?retained.length:Math.min(first,retained.length);retained.splice(at,0,...rebuilt);chapters=retained;deletedChapters=[];splitHistory=[];choose(at);msg('已使用 '+splitDescription()+' 重新分割，共 '+rebuilt.length+' 章。');refreshWizard()
};
document.addEventListener('input',e=>{if(['title','authors','outputMode','outputCustom'].includes(e.target.id)||splitIds.includes(e.target.id))refreshWizard()});
document.addEventListener('change',e=>{if(['outputMode','outputCustom'].includes(e.target.id)||splitIds.includes(e.target.id))refreshWizard()});
showStep(1,false);

// Refresh after user edits and asynchronous import/cover/section changes.
document.addEventListener('input',refreshExportStatus);document.addEventListener('change',refreshExportStatus);
let lastValidation=JSON.stringify(validate());setInterval(()=>{const next=JSON.stringify(validate());if(next!==lastValidation&&!buildBusy){lastValidation=next;refreshExportStatus();refreshWizard();}},250);refreshExportStatus();
