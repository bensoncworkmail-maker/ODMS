'use strict';
// Desktop only. Never request clipboard access at startup or via the native bridge.
async function readClipboardText(){
    const text=await navigator.clipboard.readText();
    if(!text)throw Error('EMPTY');
    return text
}
function clipboardMatrix(text,delimiter){
    if(text.length>LIMIT.file||new Blob([text]).size>LIMIT.file)throw Error('貼上資料超過 20 MB');
    if(!text.trim())throw Error('請先貼上資料');
    if(text.includes('\0'))throw Error('含有不支援的空字元');
    // Prefer actual spreadsheet separators over commas in numeric or address cells.
    if(delimiter==='auto'){
        let quoted=false,comma=false,other=false;
        for(let i=0;i<text.length;i++){
            const c=text[i];
            if(c==='"'){quoted=!quoted;continue}
            if(quoted)continue;
            if(c==='\t'){delimiter='tab';break}
            if(c===',')comma=true;
            if(c===';'||c==='|')other=true;
            if(c==='\n'||c==='\r')break
        }
        if(delimiter==='auto'&&comma&&!other)delimiter=','
    }
    const matrix=parseDelimited(text,delimiter);
    const first=matrix.find(row=>row.some(v=>v.trim()));
    if(!first)throw Error('沒有有效資料');
    const rows=[];
    matrix.forEach((r,i)=>{
        if(!r.some(v=>v.trim()))return;
        if(r.length!==first.length)throw Error('第 '+(i+1)+' 列有 '+r.length+' 欄，預期 '+first.length+' 欄。請核對分隔符號。');
        rows.push(r)
    });
    return rows
}

function installBatchPaste(ready){
    const drop=$('drop'),details=$('pasteDetails'),input=$('paste');
    const bar=el('div',undefined,'batchPasteBar'),first=el('input'),label=el('label');
    const button=(id,text,fn)=>{
        const b=el('button',text,'small');b.id=id;b.type='button';b.onclick=fn;return b
    };
    first.type='checkbox';first.id='batchHeader';first.checked=true;
    label.append(first,' 首列為欄位名稱');
    details.querySelector('summary').textContent='手動貼上及修正文字';
    drop.querySelector('strong').textContent='拖放 Excel / CSV 檔案，或按 Ctrl + V 貼上資料';
    const read=button('batchPaste','貼上資料',async()=>{
        const token=++revision,rows=S.rows,epoch=S.importEpoch;
        let text;
        try{text=await readClipboardText()}catch{}
        if(token!==revision||!ready()||rows!==S.rows||epoch!==S.importEpoch||S.pending)return;
        if(text)prepare(text);
        else{
            details.open=true;input.focus();
            setNotice('importNote','請在文字區按 Ctrl + V，再按「匯入貼上資料」。','neutral')
        }
    });
    drop.append(read);
    const undo=button('pasteUndo','復原貼上',()=>swap(true));
    const redo=button('pasteRedo','重做貼上',()=>swap(false));
    bar.append(label,undo,redo);details.before(bar);
    const chooser=el('dialog',undefined,'pasteChoice'),info=el('p'),warning=el('p');
    const cancel=button('pasteCancel','取消',()=>chooser.close());
    const replace=button('pasteReplace','取代',()=>commit(false));
    const append=button('pasteAppend','附加',()=>commit(true));
    const actions=el('div',undefined,'actions');
    actions.append(cancel,replace,append);chooser.append(el('h2','已有批次資料'),info,warning,actions);
    chooser.setAttribute('aria-label','已有批次資料');document.body.append(chooser);
    let staged=null,history=null,revision=0;
    chooser.onclose=()=>{staged=null;revision++};
    function sync(){
        if(history&&(history.current!==S.rows||S.pending))history=null;
        undo.disabled=!history?.applied;redo.disabled=!history||history.applied;
        read.disabled=$('pasteBtn').disabled=S.pending
    }
    // Keep one reversible paste in memory. File/sample replacement or cell edits retire it.
    document.addEventListener('odms-mapping-changed',sync);
    $('preview').addEventListener('input',()=>{history=null;sync()});
    new MutationObserver(sync).observe($('genBtn'),{attributes:true,attributeFilter:['disabled']});
    input.addEventListener('input',()=>revision++);
    first.onchange=()=>revision++;
    sync();
    function snapshot(){
        return {importFailed:S.importFailed,rows:S.rows,headers:S.headers,source:S.source,book:S.book,notes:S.notes,
            selected:new Set(S.selected),page:S.page,only:$('onlySelected').checked,
            start:$('rangeStart').value,end:$('rangeEnd').value,key:$('keyCol').value,
            mapping:S.params.map(p=>[p,p.column,p.columnName])}
    }
    function swap(back){
        if(!history||history.applied!==back||S.pending||history.current!==S.rows)return;
        const current=snapshot(),target=history.other;
        // Preserve newer mapping edits by matching header names instead of stale indices.
        for(const p of S.params){
            const name=p.column!==''?S.headers[Number(p.column)]:p.columnName;
            const saved=target.mapping.find(x=>x[0]===p);
            if(saved&&history.mapping.some(x=>x[0]===p&&p.column===x[1]&&p.columnName===x[2])){
                p.column=saved[1];p.columnName=saved[2]
            }else{
                const idx=target.headers.indexOf(name);
                p.column=idx<0?'':String(idx);p.columnName=name||''
            }
        }
        for(const k of ['rows','headers','source','book','notes','selected','page','importFailed'])S[k]=target[k];
        $('sheetWrap').hidden=!S.book;$('onlySelected').checked=target.only;
        $('rangeStart').value=target.start;$('rangeEnd').value=target.end;
        refreshKey('');$('keyCol').value=target.key;
        history={current:S.rows,other:current,applied:!back,mapping:snapshot().mapping};
        revision++;renderData();renderMap();invalidate();sync();
        if(S.importFailed)return setNotice('importNote','已復原至匯入失敗狀態，請重新匯入。','error');
        setNotice('importNote',back?'已復原貼上。':'已重做貼上。','ok')
    }
    function prepare(text){
        if(S.pending||chooser.open)return;
        revision++;
        try{
            const matrix=clipboardMatrix(text,$('delimiter').value),hasHeader=first.checked;
            const names=hasHeader?matrix.shift().map(v=>v.trim()):matrix[0].map((_,i)=>'COL_'+(i+1));
            if(!matrix.length)throw Error('只有標題。若第一列是資料，請取消勾選「首列為欄位名稱」。');
            if(matrix.length>LIMIT.rows)throw Error('超過 10,000 筆資料');
            const fits=names.length===S.headers.length&&(!hasHeader||names.every((v,i)=>v===S.headers[i]));
            staged={matrix,names,hasHeader,rows:S.rows,text};
            if(!S.rows.length){commit(false);return}
            info.textContent='目前 '+S.rows.length+' 筆，貼上 '+matrix.length+' 筆 × '+names.length+' 欄。取代會重新比對映射。';
            append.disabled=S.importFailed||!fits||matrix.length+S.rows.length>LIMIT.rows;
            warning.textContent=S.importFailed?'上次匯入失敗，請取代資料。':!fits?'欄數、欄名或順序不同，無法附加。':append.disabled?'附加後會超過 10,000 筆。':
                hasHeader?'附加會保留原有勾選，並選取新資料。':'沒有標題，附加時會依現有欄位順序配對。';
            chooser.showModal();cancel.focus()
        }catch(e){
            staged=null;
            setNotice('importNote','未匯入 · '+e.message+'。原有資料不變。','error')
        }
    }
    function commit(add){
        if(!staged||S.pending||staged.rows!==S.rows||(add&&append.disabled))return;
        const before=snapshot(),{matrix,names,hasHeader,text}=staged;
        if(add){
            const line=S.rows.at(-1).line,offset=S.rows.length;
            S.rows=S.rows.concat(matrix.map((values,i)=>({values,line:line+i+1})));
            matrix.forEach((_,i)=>S.selected.add(offset+i));
            S.source+=' + 貼上資料';S.importFailed=false;
            $('rangeEnd').value=String(Math.min(LIMIT.batch,S.rows.length));
            renderData();invalidate()
        }else{
            setDataset([names,...matrix],'貼上資料');
            if(!hasHeader){S.rows.forEach((r,i)=>r.line=i+1);renderData()}
        }
        S.book=null;$('sheetWrap').hidden=true;
        if(input.value===text){input.value='';details.open=false}
        history={current:S.rows,other:before,applied:true,mapping:snapshot().mapping};
        staged=null;if(chooser.open)chooser.close();sync();
        setNotice('importNote','已'+(add?'附加':'匯入')+matrix.length+' 筆，共 '+S.rows.length+' 筆。請核對欄位及映射。'+S.notes.slice(0,5).join('；'),'ok')
    }
    $('pasteBtn').onclick=()=>prepare(input.value);
    document.addEventListener('paste',e=>{
        if(e.defaultPrevented||!ready()||S.pending||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
        const text=e.clipboardData?.getData('text/plain');
        if(text){e.preventDefault();prepare(text)}
    })
}
