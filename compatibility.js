'use strict';

/* EPUB Studio v0.6.14 — 本機版面與平台檢查工具。
   所有資料在記憶體內處理，無上傳或網路請求。 */

function applyTCY(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n; (n = walker.nextNode());) nodes.push(n);
    for (const node of nodes) {
        if (node.parentElement?.closest('a,code,pre,ruby,rt,rp,.tcy,.upright-char,.scene-break,.scene-gap')) continue;
        const value = node.nodeValue;
        // Keep URLs, email addresses, ISBNs, decimals, dates, phone numbers, codes and 3+ digit numbers unchanged.
        const protectedRanges = [...value.matchAll(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s\u3000，。！？；、）]+|[\w.+-]+@[\w.-]+\.[A-Za-z]+|ISBN\s*[:：]?\s*[\dXx\- ]+|\b[A-Za-z0-9]+(?:[_.+\-/:%@][A-Za-z0-9]+)+/gi)].map(m => [m.index, m.index + m[0].length]);
        const frag = document.createDocumentFragment();
        let from = 0;
        for (const m of value.matchAll(/[A-Za-z0-9]+/g)) {
            const start = m.index, end = start + m[0].length, token=m[0];
            const left = value[start - 1] || '', right = value[end] || '';
            if (/[A-Za-z0-9_]/.test(left)||/[A-Za-z0-9_]/.test(right)) continue;
            if (protectedRanges.some(([a,b]) => start >= a && start < b)) continue;
            // Ignore numeric lists/decimal punctuation and mixed ranges (e.g. 1,200, 3.14, 12%, +2).
            if (/^\d+$/.test(token) && (/[＋+－\-/.:%％@]/.test(left)||/[＋+－\-/.:%％@]/.test(right)||(left===','&&/\d/.test(value[start-2]||''))||(right===','&&/\d/.test(value[end+1]||'')))) continue;
            if (/^[A-Za-z]$/.test(token) && (/[\w@/.-]/.test(left)||/[\w@/.-]/.test(right))) continue;
            const cls=/^[0-9]{2}$/.test(token)?'tcy':/^[A-Za-z0-9]$/.test(token)?'upright-char':'';
            if(!cls)continue;
            frag.append(value.slice(from,start));
            const span=document.createElement('span');span.className=cls;span.textContent=token;frag.append(span);
            from=end;
        }
        if(from){frag.append(value.slice(from));node.replaceWith(frag)}
    }
}

/* PNG/JPEG header inspection records encoded colour components (not a complete ICC verifier).
   Actual pixel dimensions come from image decoding. No resampling unless the user explicitly requests it. */
function encodedColour(type, bytes) {
    if (type === 'image/png' && bytes.length > 25) {
        const t = bytes[25];
        return [2, 3, 6].includes(t) ? 'RGB' : [0, 4].includes(t) ? '灰階' : '未知';
    }
    if (type === 'image/jpeg') {
        let i = 2;
        while (i + 3 < bytes.length) {
            if (bytes[i++] !== 0xff) break;
            while (bytes[i] === 0xff) i++;
            const marker = bytes[i++];
            if (marker === 0xda || marker === 0xd9) break;
            if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
            const len = (bytes[i] << 8) | bytes[i+1];
            if (len < 2 || i+len > bytes.length) break;
            if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
                const count = bytes[i+7];
                return count === 4 ? 'CMYK/YCCK' : count === 3 ? 'RGB' : count === 1 ? '灰階' : '未知';
            }
            i += len;
        }
    }
    return '未知';
}
async function imageDetails(data) {
    const parsed = decodeImage(data);
    const binary = atob(parsed.base64);
    const bytes = Uint8Array.from(binary, c=>c.charCodeAt(0));
    const dimensions = await new Promise((resolve,reject)=>{
        const im = new Image();
        im.onload=()=>im.naturalWidth&&im.naturalHeight?resolve([im.naturalWidth,im.naturalHeight]):reject(Error('圖片尺寸無效'));
        im.onerror=()=>reject(Error('圖片無法解碼'));
        im.src='data:'+parsed.type+';base64,'+parsed.base64;
    });
    return {type:parsed.type, size:bytes.length,width:dimensions[0],height:dimensions[1],colour:encodedColour(parsed.type,bytes)};
}
function imageLimitIssues(m, isCover) {
    const issues = [];
    if (isCover && Math.min(m.width,m.height) < 1400) issues.push(['error','封面短邊少於 1400 px']);
    if (m.width*m.height >= 4000000) issues.push(['error','圖片總像素須少於 400 萬']);
    if (m.size >= 3000000) issues.push(['error','單張圖片須小於 3 MB']);
    if (/CMYK/.test(m.colour)) issues.push(['error','圖片為 CMYK/YCCK，應重新匯出 RGB']);
    else if (m.colour !== 'RGB') issues.push(['warning','未能確認為 RGB（'+m.colour+'），請核對色彩模式']);
    if (!['image/png','image/jpeg'].includes(m.type)) issues.push(['warning','建議使用 JPG 或 PNG']);
    return issues;
}
/* Explicit, local adjustment of PNG/JPEG. Never enlarge, crop or flatten transparency.
   Output is measured again before replacing any project asset. */
let imageAdjustmentBusy=false;
async function optimizeImage(data,isCover){
 const original=await imageDetails(data);
 if(!['image/png','image/jpeg'].includes(original.type))throw Error('此功能支援 PNG／JPG；GIF 或 WebP 請先另存為靜態 PNG／JPG，避免遺失動畫。');
 if(isCover&&Math.min(original.width,original.height)<1400)throw Error('原圖短邊不足 1400 px，縮圖無法改善解析度；請換用較高解析度原圖。');
 const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('圖片無法解碼'));im.src=data});
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('瀏覽器無法處理圖片。');
 const {width:w,height:h}=original;
 const maxScale=Math.min(1,Math.sqrt(3999999/(w*h)));
 const dims=s=>[Math.max(1,Math.floor(w*s)),Math.max(1,Math.floor(h*s))];
 const minimum=isCover?1400/Math.min(w,h):0;
 if(isCover&&Math.min(...dims(maxScale))<1400)throw Error('維持此長寬比時，封面短邊至少 1400 px 與總像素少於 400 萬無法同時符合；請更換原圖。');
 const encode=(type,q)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('圖片重新編碼失敗')),type,q));
 async function confirmed(blob){if(blob.size>=3000000)return null;const result=await fileData(blob);const measured=await imageDetails(result);return imageLimitIssues(measured,isCover).length?null:result}
 for(let scale=maxScale,attempt=0;attempt<14;attempt++){
  const [dw,dh]=dims(scale);canvas.width=dw;canvas.height=dh;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,dw,dh);
  let transparent=false;
  if(original.type==='image/png'){
   const png=await encode('image/png');const result=await confirmed(png);if(result)return result;
   const px=ctx.getImageData(0,0,dw,dh).data;for(let i=3;i<px.length;i+=4){if(px[i]!==255){transparent=true;break}}
  }
  if(!transparent){
   for(const q of [.94,.90,.85,.80,.75,.68,.60]){
    const jpg=await encode('image/jpeg',q);const result=await confirmed(jpg);if(result)return result;
   }
  }
  const next=Math.max(minimum,scale*.85);
  if(next>=scale||dims(next).join(',')===dims(scale).join(','))break;
  scale=next;
 }
 throw Error('在保留圖片比例、透明背景及封面最低尺寸的情況下無法符合容量限制，請改用其他原圖。');
}
const imageMetricTokens = new Map();
async function showImageMetrics(id,data,isCover,target=null) {
 const el=document.getElementById(id);if(!el)return;
 const token=(imageMetricTokens.get(id)||0)+1;imageMetricTokens.set(id,token);
 el.replaceChildren();delete el.dataset.state;if(!data)return;
 try {
  const m=await imageDetails(data);if(imageMetricTokens.get(id)!==token)return;
  const issues=imageLimitIssues(m,isCover);
  if(id==='inlineMetrics'||id==='importedMetrics'){
   const thumb=document.createElement('img');thumb.className='adjustment-thumbnail';thumb.src=data;thumb.alt='目前圖片預覽';el.append(thumb);
  }
  const info=document.createElement('div');info.textContent=m.width+' × '+m.height+' px｜'+(m.size/1e6).toFixed(3)+' MB｜'+m.colour+'。'+(issues.length?'讀墨提醒：'+issues.map(i=>i[1]).join('；'):'符合讀墨圖片基本數值限制。');el.append(info);
  el.dataset.state=issues.length?'warning':'success';
  const previous=target?.original();if(!target||(!issues.length&&!previous))return;
  const actions=document.createElement('div');actions.className='asset-actions';const notice=document.createElement('p');notice.className='operation-outcome';notice.setAttribute('role','status');
  if(issues.length){
   const btn=document.createElement('button');btn.type='button';btn.className='primary';btn.textContent='一鍵調整圖片規格';btn.dataset.action='adjust-image';btn.disabled=imageAdjustmentBusy;
   btn.onclick=async()=>{
    if(imageAdjustmentBusy||buildBusy||target.get()!==data)return;
    imageAdjustmentBusy=true;btn.disabled=true;notice.dataset.state='info';notice.textContent='正在本機調整圖片…';refreshWizard();refreshExportStatus();
    try{
     const adjusted=await optimizeImage(data,isCover);
     if(target.get()!==data)throw Error('圖片或選取區塊已變更，未套用調整。請重新選取。');
     imageAdjustmentBusy=false;target.apply(adjusted,previous||data);$('checkReport').replaceChildren();
    }catch(e){if(imageMetricTokens.get(id)===token){notice.textContent=e.message;notice.dataset.state='error'}}
    finally{imageAdjustmentBusy=false;btn.disabled=false;refreshWizard();refreshExportStatus()}
   };actions.append(btn);
  }
  if(previous){
   const btn=document.createElement('button');btn.type='button';btn.textContent='復原原圖';btn.dataset.action='restore-image';btn.disabled=imageAdjustmentBusy;
   btn.onclick=()=>{if(imageAdjustmentBusy||buildBusy||target.get()!==data)return;target.apply(previous,null);$('checkReport').replaceChildren();refreshExportStatus()};actions.append(btn);
  }
  el.append(actions,notice);
 }catch(e){if(imageMetricTokens.get(id)===token){el.textContent='圖片檢查失敗：'+e.message;el.dataset.state='error'}}
}
function newCheckReport() {
    const sections=new Map();
    return {
        add(group,state,text) { if(!sections.has(group))sections.set(group,[]);sections.get(group).push({state,text}); },
        get errors(){return [...sections.values()].flat().filter(x=>x.state==='error')},
        get warnings(){return [...sections.values()].flat().filter(x=>x.state==='warning')},
        get platformWarnings(){return [...sections].filter(([group])=>group.startsWith('讀墨相容性')).flatMap(([,items])=>items.filter(x=>x.state==='warning'))},
        render(){
            const container=document.getElementById('checkReport');container.replaceChildren();
            for(const [group,items] of sections){
                const sec=document.createElement('section'),h=document.createElement('h3'),ul=document.createElement('ul');
                h.textContent=group;sec.append(h,ul);
                for(const i of items){const li=document.createElement('li');li.dataset.state=i.state;li.textContent=({ok:'✓ ',warning:'提醒：',error:'不符合：',info:''})[i.state]+i.text;ul.append(li)}
                container.append(sec);
            }
        }
    };
}
function pathFrom(base,ref) {
    const [raw,fragment='']=ref.split('#');
    let parts=raw?base.split('/').slice(0,-1):base.split('/');
    if(raw){
        for(const part of raw.split('/')) {
            const p=decodeURIComponent(part);
            if(p==='..'){if(!parts.length)throw Error('超出封包路徑');parts.pop()}
            else if(p&&p!=='.')parts.push(p);
        }
    }
    return {path:parts.join('/'),fragment:decodeURIComponent(fragment)};
}
function checkReferences(pages,zip,report) {
    let problems=0;
    for(const [path,doc] of pages){
        if(!path.endsWith('.xhtml'))continue;
        const ids=[...doc.querySelectorAll('[id]')].map(el=>el.getAttribute('id'));
        if(new Set(ids).size!==ids.length){report.add('內部連結','error',path+'：重複的段落 ID');problems++}
        for(const a of doc.getElementsByTagNameNS('*','a')){
            const h=a.getAttribute('href');if(!h||/^(https?:|mailto:)/i.test(h))continue;
            try{
                const target=pathFrom(path,h);
                const targetDoc=pages.get(target.path);
                if(!zip.file(target.path)||!targetDoc||(target.fragment&&![...targetDoc.querySelectorAll('[id]')].some(el=>el.getAttribute('id')===target.fragment)))throw Error('連結目標不存在');
            }catch(e){report.add('內部連結','error',path+' → '+h+'：'+e.message);problems++}
        }
    }
    if(!problems)report.add('內部連結','ok','正文及目錄的內部連結目標存在，沒有重複段落 ID。');
}
/* Repair chapter splitting references such as Mammoth footnotes; prefer same source and
   never guess when an anchor occurs more than once. Cross-file notes remain normal links. */
function relocateAnchors(documents) {
    const targets=new Map();
    for(const row of documents){
        for(const el of row.doc.body.querySelectorAll('[id]')){
            const id=el.id;if(!targets.has(id))targets.set(id,[]);targets.get(id).push({row,el});
        }
    }
    for(const row of documents){
        for(const a of row.doc.body.querySelectorAll('a[href^="#"]')){
            let id;try{id=decodeURIComponent(a.getAttribute('href').slice(1))}catch{continue}
            if(!id)continue;
            const candidates=targets.get(id)||[];
            const local=candidates.filter(x=>x.row===row);
            const origin=candidates.filter(x=>row.chapter.sourceId!==undefined&&x.row.chapter.sourceId===row.chapter.sourceId);
            const found=local.length===1?local[0]:local.length?null:origin.length===1?origin[0]:origin.length?null:candidates.length===1?candidates[0]:null;
            if(!found)continue;
            if(found.row!==row)a.setAttribute('href',found.row.name+'.xhtml#'+encodeURIComponent(id));
            if(/^footnote-\d+$/i.test(id)&&found.row===row){
                const refId=a.id;
                const hasReturn=refId&&[...found.el.querySelectorAll('a[href]')].some(link=>link.getAttribute('href')==='#'+refId);
                if(hasReturn){a.setAttribute('epub:type','noteref');found.el.setAttribute('epub:type','footnote')}
            }
        }
    }
}
function addPlatformReport(report, rows, assets, blob, navCount, htmlCount, cssText, selectedPlatform, hasCover, publisher) {
    const readmoo=selectedPlatform==='readmoo';
    if(!readmoo){report.add('出版平台','info','一般 EPUB 模式未套用讀墨專屬限制。可切換讀墨模式檢查。');return}
    const group='讀墨相容性（2024.07 版準則）';
    const rule=(ok,msg)=>report.add(group,ok?'ok':'warning',ok?msg:'不符合讀墨規格：'+msg);
    rule(!!publisher.trim(),publisher.trim()?'出版者已填寫。':'讀墨小說須填寫實際出版者（第 2 步）。');
    rule(hasCover,hasCover?'封面圖片已設定。':'讀墨模式需要 EPUB 封面圖片。');
    const total=rows.reduce((sum,row)=>sum+row.words,0);
    rule(total<1750000,'全書估算字數 '+total.toLocaleString()+'／須少於 175 萬。');
    rule(blob.size<500000000,'EPUB '+(blob.size/1e6).toFixed(3)+' MB／須小於 500 MB。');
    rule(navCount<1200,'目錄章節數 '+navCount+'／須少於 1200。');
    rule(htmlCount<1200,'XHTML 檔案數 '+htmlCount+'／須少於 1200（含 NAV）。');
    if(new Blob([cssText]).size>=1000000)report.add(group,'warning','CSS 建議小於 1 MB。');
    let imageProblems=0,chapterProblems=0;
    for(const [path,m] of assets){
        for(const [state,message] of imageLimitIssues(m,m.cover)){imageProblems++;report.add(group,'warning',(state==='error'?'不符合讀墨規格：':'')+path+'：'+message)}
    }
    if(!imageProblems)report.add(group,'ok','所有圖片尺寸、容量與可辨識色彩模式符合基本限制。');
    for(const row of rows){
        if(row.words>=80000){chapterProblems++;report.add(group,'warning','不符合讀墨規格：'+row.name+'：估算 '+row.words.toLocaleString()+' 字，須少於 80,000 字。')}
        else if(row.words>60000){chapterProblems++;report.add(group,'warning',row.name+'：估算 '+row.words.toLocaleString()+' 字，建議不超過 60,000 字。')}
        const count=row.images.length, sum=row.images.reduce((n,path)=>n+(assets.get(path)?.size||0),0);
        if(count>=20){chapterProblems++;report.add(group,'warning','不符合讀墨規格：'+row.name+'：'+count+' 張圖片，單章須少於 20 張。')}
        if(sum>=10000000){chapterProblems++;report.add(group,'warning','不符合讀墨規格：'+row.name+'：圖片合計 '+(sum/1e6).toFixed(3)+' MB，須小於 10 MB。')}
    }
    if(!chapterProblems)report.add(group,'ok','各章字數、圖片數量及圖片總大小符合檢查條件。');
    report.add(group,'info','以 1 MB = 1,000,000 bytes 保守估算；字數不含空白，平台實際算法可能不同。RGB 檢查依圖片標頭，不分析完整 ICC 設定檔。');
    report.add(group,'info','書名是否與封面一致、封面非立體書封、實際直排字型與閱讀效果，須自行確認。');
}
