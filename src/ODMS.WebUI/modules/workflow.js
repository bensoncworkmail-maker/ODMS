'use strict';
// In-memory tools only. SQL and metadata always enter the DOM as text.
const workflow=(()=>{
 const node=(tag,cls,...children)=>{const d=el(tag,undefined,cls);d.append(...children);return d};
 const box=(cls,...children)=>node('div',cls,...children);
 const row=(...children)=>box('wfRow',...children);
 const btn=(name,fn,cls='')=>{const b=el('button',name,cls);b.type='button';b.onclick=fn;return b};
 const check=(title,on,fn)=>{
    const c=el('input');c.type='checkbox';c.checked=on;c.onchange=()=>fn(c.checked);
    return node('label','wfCheck',c,title)
 };
 const gap=()=>box('spacer');
 const refs=new Map();
 let wrap=false, observer, selectedRef=null;
 let sideWidth=304, collapsed=false;
 try{
    const prefs=JSON.parse(localStorage.getItem('odms.editor.panel.v1'));
    if(Number.isInteger(prefs?.width)&&prefs.width>=224&&prefs.width<=520)sideWidth=prefs.width;
    collapsed=prefs?.collapsed===true
 }catch{}
 function rememberPanel(){
    try{localStorage.setItem('odms.editor.panel.v1',JSON.stringify({width:sideWidth,collapsed}))}catch{}
 }
 // Preserve the selection boundaries. Never reformat the surrounding statement.
 function spliceSQL(text,start,end,token,field=true){
    let before=text.slice(0,start),after=text.slice(end),left='',right='';
    const caret=start===end;
    const head=caret&&field&&!before&&/^(select\s+(?:(?:distinct|all)\s+)?)/i.exec(after);
    if(head){
        before=head[0];after=after.slice(before.length)
    }
    if(/[\w$#")]$/.test(before)&&/^[\w"']/.test(token))left=' ';
    if(/[\w$#)"]$/.test(token)&&/^[\w"']/.test(after))right=' ';
    if(caret&&field){
        const prefix=before.slice(-8192),last=prefix.trimEnd();
        if(/\bSELECT\s*$/i.test(prefix)||/\bSELECT\s+(?:DISTINCT|ALL)\s*$/i.test(prefix)){
            if(/^[\w"']/.test(after)&&!/^FROM\b/i.test(after))right=', '
        }else if(/\bSELECT\b(?:(?!\bFROM\b|;)[\s\S])*$/i.test(prefix)&&/[\w")]$/.test(last)&&!/\b(AS|CASE|WHEN|THEN|ELSE|AND|OR|BY|IN|IS|NOT)$/i.test(last)&&!last.split('\n').pop().includes('--')){
            left=', '
        }
    }
    const inserted=before+left+token+right;
    return [inserted+after,inserted.length]
 }
 function reference(name,cols){
    if(!refs.has(name)&&refs.size>=20)refs.delete(refs.keys().next().value);
    refs.set(name,cols.slice(0,200).map(x=>String(x[0])))
 }
 function reset(){
    refs.clear();selectedRef=null;
    const add=document.getElementById('wfInsert');
    if(add){add.disabled=true;add.textContent='選取欄位後插入'}
    document.getElementById('wfRefs')?.replaceChildren(el('p','連線已變更，請重新載入物件。'));
    document.getElementById('wfCompare')?.close()
 }
 // Preserve quoted tokens, comments and Oracle alternative literals.
 const keyword=/^(?:SELECT|FROM|WHERE|AND|OR|ORDER|GROUP|BY|JOIN|LEFT|RIGHT|ON|AS|BEGIN|DECLARE|EXCEPTION|END|IF|THEN|ELSE|LOOP|RETURN|CREATE|REPLACE|PROCEDURE|FUNCTION|PACKAGE|IN|OUT|TABLE|NUMBER|VARCHAR2|DATE|INSERT|INTO|VALUES|UPDATE|DELETE|MERGE|SET|NULL|DISTINCT|COUNT|CASE|WHEN|DUAL|IS|LIKE|HAVING|UNION|ALL|FETCH|FIRST|ROWS|ONLY)$/i;
 function scan(text,emit){
    const parts=/--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|\b(?:n?q)'(.)|n?'(?:''|[^'])*(?:'|$)|"(?:""|[^"])*(?:"|$)"|[:\w$#]+|[^:'"\w$#\/-]+|[\s\S]/gi;
    let m;
    while((m=parts.exec(text))){
        let s=m[0];
        if(m[1]){
            const end=text.indexOf(({'[':']','{':'}','(':')','<':'>'}[m[1]]||m[1])+"'",parts.lastIndex);
            parts.lastIndex=end===-1?text.length:end+2;s=text.slice(m.index,parts.lastIndex)
        }
        emit(s,keyword.test(s)?'kw':/^(-{2}|\/\*)/.test(s)?'cm':/['"]/.test(s)?'str':/^\d+$/.test(s)?'num':'')
    }
 }
 function format(text){
    let out='';
    scan(text,(s,k)=>{
        if(k==='kw'){
            if(/^(from|where|join|having|union|values)$/i.test(s)&&/[ \t]$/.test(out)&&!/(?:^|\n)[ \t]*$/.test(out))out=out.replace(/[ \t]+$/,'\n');
            s=s.toUpperCase()
        }
        out+=s
    });return out
 }
 function editor(stage,d,tabs,tools,a,library,mark){
    observer?.disconnect();
    d.base??='';d.undo??=[];d.redo??=[];
    const objects=d.demo?new Map([['DEMO.T_SAMPLE',['PERSON_ID','NAME','DEPARTMENT_ID','HIRE_DATE']],
        ['HR_SCHEMA.F_HRSCTL',['ORGAN_ID','KEY_TYPE','ITEM_KEY','ITEM_VALUE']]]):refs;
    const nums=box('wfNums'),ink=el('pre',undefined,'wfInk'),pos=el('small'),saveState=el('small');
    const paper=box('wfPaper',ink,a),surface=box('wfSurface',nums,paper);
    ink.setAttribute('aria-hidden','true');nums.setAttribute('aria-hidden','true');
    const search=el('input'),replace=el('input'),count=el('small');
    search.placeholder='尋找';replace.placeholder='取代為';
    const find=row(search,replace,btn('下一筆',()=>seek()),btn('取代',()=>seek(1)),btn('全部取代',()=>seek(2)),count,btn('×',()=>{find.hidden=true;a.focus()}));
    find.hidden=true;
    const active=tabs.querySelector('[aria-selected=true]');
    const selected=()=>a.value.slice(a.selectionStart,a.selectionEnd);
    function position(){
        d.cursor=a.selectionStart;d.end=a.selectionEnd;
        const start=a.value.slice(0,d.cursor);
        pos.textContent='行 '+(start.split('\n').length)+'，欄 '+(start.length-start.lastIndexOf('\n'));
    }
    function scroll(){nums.scrollTop=ink.scrollTop=a.scrollTop;ink.scrollLeft=a.scrollLeft}
    function paint(){
        const text=d.text,large=text.length>150000||text.split('\n',5001).length>5000;
        const changed=text!==d.base;
        active?.classList.toggle('wfDirty',changed);
        saveState.textContent=(changed?'未儲存':'已暫存')+(large?' · 大型文件純文字模式':'');
        surface.classList.toggle('wfPlain',large);surface.classList.toggle('wfWrap',wrap);
        ink.replaceChildren();nums.replaceChildren();
        if(!large){
            let plain='';
            function flush(){if(plain){ink.append(plain);plain=''}}
            let line=0;
            function newline(){
                const n=el('div',String(++line));n.dataset.line=line;nums.append(n);
                ink.append(el('span',undefined,'wfAnchor'))
            }
            newline();
            scan(text,(s,k)=>{
                s.split('\n').forEach((part,i)=>{
                    if(i){flush();ink.append('\n');newline()}
                    if(!k)plain+=part;else{flush();ink.append(el('span',part,'wf'+k))}
                })
            });flush();ink.append('\n');
            ink.style.width=a.clientWidth+'px';
            if(wrap){
                const anchors=[...ink.querySelectorAll('.wfAnchor')].map(x=>x.offsetTop);
                for(let i=0;i<anchors.length-1;i++)nums.children[i].style.height=(anchors[i+1]-anchors[i])+'px'
            }
        }
        scroll();position()
    }
    function commit(text,p,remember=true){
        if(text!==d.text){
            if(remember){d.undo.push(d.text);d.redo=[]}
            while(d.undo.length>60||d.undo.reduce((s,t)=>s+t.length,0)>3000000)d.undo.shift();
            d.text=text;mark()
        }
        if(a.value!==text)a.value=text;
        if(p!==undefined){a.focus();a.setSelectionRange(p,p)}
        paint()
    }
    function revert(back){
        const from=back?d.undo:d.redo;if(!from.length)return;
        (back?d.redo:d.undo).push(d.text);commit(from.pop(),a.selectionStart,false)
    }
    function insert(s){
        const i=a.selectionStart;
        commit(a.value.slice(0,i)+s+a.value.slice(a.selectionEnd),i+s.length)
    }
    function seek(mode){
        const s=search.value;if(!s)return;
        if(mode===2){
            const total=d.text.split(s).length-1;
            if(total*(replace.value.length-s.length)+d.text.length>2000000)return alert('取代結果過大');
            commit(d.text.replaceAll(s,()=>replace.value),0);count.textContent=total+' 筆';return
        }
        if(mode===1&&selected()===s)insert(replace.value);
        let i=d.text.indexOf(s,a.selectionEnd);if(i<0)i=d.text.indexOf(s);
        count.textContent=i<0?'無符合文字':'';
        if(i>=0){a.focus();a.setSelectionRange(i,i+s.length);reveal(d.text.slice(0,i).split('\n').length)}
    }
    function reveal(i){a.scrollTop=(nums.children[i-1]?.offsetTop??(i-1)*24)-48}
    function line(i){
        const lines=d.text.split('\n');
        if(!Number.isInteger(i)||i<1||i>lines.length)return alert('行號超出範圍');
        const start=i===1?0:lines.slice(0,i-1).join('\n').length+1;
        a.focus();a.setSelectionRange(start,start+lines[i-1].length);reveal(i);position()
    }
    function change(op){
        let l=a.selectionStart,r=a.selectionEnd;
        if(op!=='block'||l===r){
            l=l?d.text.lastIndexOf('\n',l-1)+1:0;
            r=d.text.indexOf('\n',Math.max(a.selectionStart,r-1));if(r<0)r=d.text.length
        }
        const raw=d.text.slice(l,r),lines=raw.split('\n'),remove=lines.every(x=>x.startsWith('-- '));
        const result=op==='block'?(raw.startsWith('/*')&&raw.endsWith('*/')?raw.slice(2,-2):'/*'+raw+'*/'):
            lines.map(x=>op==='in'?'  '+x:op==='out'?x.replace(/^(  ?|\t)/,''):remove?x.slice(3):'-- '+x).join('\n');
        a.setSelectionRange(l,r);insert(result);a.setSelectionRange(l,l+result.length)
    }
    const toggle=()=>{find.hidden=!find.hidden;if(!find.hidden){search.value=selected()||search.value;search.select()}else a.focus()};
    const jump=()=>{const value=prompt('跳至行','1');if(value)line(Number(value))};
    const save=()=>{d.base=d.text;paint()};
    const actions=row(btn('↶ 復原',()=>revert(true)),btn('↷ 重做',()=>revert(false)),btn('尋找 / 取代',toggle),
        btn('跳至行',jump),check('換行',wrap,v=>{wrap=v;paint()}),btn('格式化',()=>commit(format(d.text),a.selectionStart)),
        btn('--',()=>change('comment')),btn('/* */',()=>change('block')),btn('⇥',()=>change('in')),btn('⇤',()=>change('out')));
    a.oninput=()=>commit(a.value);a.onscroll=scroll;a.onselect=a.onkeyup=a.onclick=position;
    nums.onclick=e=>{if(e.target.dataset.line)line(+e.target.dataset.line)};
    search.onkeydown=e=>{if(e.key==='Enter')seek()};
    a.onkeydown=e=>{
        if(e.isComposing||e.altKey)return;
        const fn=e.ctrlKey||e.metaKey?{s:save,f:toggle,g:jump,z:()=>revert(!e.shiftKey),y:()=>revert(false),'/':()=>change('comment')}[e.key.toLowerCase()]:
            e.key==='Tab'&&!e.ctrlKey?()=>change(e.shiftKey?'out':'in'):null;
        if(fn){e.preventDefault();e.stopPropagation();fn()}
    };
    const list=box('wfList');list.id='wfRefs';
    function putToken(token,field){
        const [text,pos]=spliceSQL(a.value,a.selectionStart,a.selectionEnd,token,field);
        if(text.length>2000000)return alert('插入結果過大');
        commit(text,pos)
    }
    const add=btn('選取欄位後插入',()=>{
        if(selectedRef&&objects.has(selectedRef.name))putToken(selectedRef.token,selectedRef.field)
    },'go');
    add.id='wfInsert';
    function clearChoice(){selectedRef=null;add.disabled=true;add.textContent='選取欄位後插入'}
    function referenceButton(name,token,field){
        const b=btn(token,()=>{
            for(const item of list.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===b));
            selectedRef={name,token,field};add.disabled=false;add.textContent='插入 '+token
        });
        b.setAttribute('aria-label',token);b.title='雙擊或按 Enter 插入 '+token;
        b.ondblclick=()=>add.click();
        b.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();b.click();add.click()}};
        return b
    }
    function references(){
        query.value="";
        clearChoice();
        list.replaceChildren();
        if(!objects.size)list.append(el('p','在 Explorer 開啟 Columns 後即可插入物件及欄位。'));
        for(const [name,cols] of objects){
            const group=el('details');group.open=true;
            group.append(el('summary',name),referenceButton(name,name,false),...cols.map(x=>referenceButton(name,x,true)));list.append(group)
        }
    }
    const query=el('input');
    query.id='refSearch16';query.type='search';query.placeholder='篩選物件、欄位或範本';
    query.oninput=()=>{
        const needle=query.value.trim().toLowerCase();
        for(const item of list.querySelectorAll('button')){
            item.hidden=!item.textContent.toLowerCase().includes(needle);
            if(item.hidden&&item.getAttribute('aria-pressed')==='true'){item.setAttribute('aria-pressed','false');clearChoice()}
        }
        for(const group of list.querySelectorAll('details')){
            group.hidden=!group.querySelector('button:not([hidden])');
            if(needle)group.open=true
        }
    };
    references();
    const side=box('wfSide',el('h3','插入內容'),row(btn('物件參照',references),btn('範本庫',()=>{
        query.value="";clearChoice();list.replaceChildren(...library.map(x=>btn(x.name,()=>putToken(x.sql,false))))
    })),el('small','單擊選取，雙擊插入。拖曳左邊界調整寬度。'),query,list,add,
        el('small','僅編輯，不執行 SQL。Ctrl+S 暫存於本次工作階段。Ctrl+F 尋找，Ctrl+G 跳行，Ctrl+/ 註解。'));
    const root=box('wfEditor',box('devPane',tabs,actions,find,surface,row(el('b','Oracle · PL/SQL'),pos,saveState,gap(),
        btn('比較原稿',()=>compare(d.base,d.text,d.name)),btn('儲存草稿',save,'go')),tools),side);
    const panelToggle=btn('',()=>{collapsed=!collapsed;rememberPanel();layout()});
    actions.append(panelToggle);
    const bar=el('div',undefined,'wfGrip');
    bar.tabIndex=0;bar.setAttribute('role','separator');bar.setAttribute('aria-orientation','vertical');
    bar.setAttribute('aria-label','參照區寬度');bar.setAttribute('aria-valuemin','224');bar.setAttribute('aria-valuemax','520');
    side.prepend(bar);
    function layout(){
        side.hidden=collapsed;root.classList.toggle('wfCollapsed',collapsed);
        root.style.setProperty('--wfWidth',sideWidth+'px');bar.setAttribute('aria-valuenow',sideWidth);
        panelToggle.textContent=collapsed?'顯示參照':'收合參照';panelToggle.setAttribute('aria-expanded',String(!collapsed))
    }
    function resize(w){sideWidth=Math.round(Math.max(224,Math.min(520,w)));layout()}
    bar.onpointerdown=e=>bar.setPointerCapture(e.pointerId);
    bar.onpointermove=e=>{if(bar.hasPointerCapture(e.pointerId))resize(root.getBoundingClientRect().right-e.clientX)};
    bar.onlostpointercapture=rememberPanel;
    bar.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();resize(sideWidth+(e.key==='ArrowLeft'?16:-16));rememberPanel()
        }
    };
    actions.querySelectorAll('button').forEach((b,i)=>b.title=['復原 Ctrl+Z','重做 Ctrl+Y','尋找 Ctrl+F','跳至行 Ctrl+G','格式化 SQL','切換行註解 Ctrl+/','區塊註解','增加縮排','減少縮排','顯示或隱藏參照區'][i]);
    const toolsList=actions.querySelectorAll('button');
    for(const [i,text] of [[0,'↶'],[1,'↷'],[3,'跳行'],[5,'--'],[6,'/* */'],[7,'⇥'],[8,'⇤']]){
        const b=toolsList[i];b.setAttribute('aria-label',b.textContent);b.textContent=text;
        if(i!==3)b.classList.add('icon16')
    }
    // Temporary focus never writes the user's density or panel preferences.
    const focus=btn('專注',()=>{
        const on=root.classList.toggle('wfFocusMode');
        focus.textContent=on?'還原':'專注';focus.setAttribute('aria-pressed',String(on));
        side.hidden=on||collapsed;panelToggle.disabled=on;a.focus()
    });
    focus.title='暫時隱藏導覽與參照';actions.append(focus);
    layout();
    stage.replaceChildren(root);a.setSelectionRange(d.cursor||0,d.end??d.cursor??0);
    observer=new ResizeObserver(()=>{if(a.isConnected)paint();else observer.disconnect()});
    observer.observe(a);paint()
 }


 // Bounded alignment: trim equal runs, then LCS inside a limited edit window.
 function align(a,b,spaces,fold){
    const norm=s=>{if(spaces)s=s.replace(/\s+/g,'');return fold?s.toUpperCase():s};
    const A=a.map(norm),B=b.map(norm),rows=[];
    let x=0,y=0;
    while(x<A.length||y<B.length){
        if(x<A.length&&A[x]===B[y]){rows.push([x++,y++,'same']);continue}
        const l=Math.min(A.length-x,64),r=Math.min(B.length-y,64);
        const dp=Array.from({length:l+1},()=>new Uint8Array(r+1));
        for(let i=l-1;i>=0;i--)for(let j=r-1;j>=0;j--)
            dp[i][j]=A[x+i]===B[y+j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
        let i=0,j=0;
        if(!dp[0][0]){i=l;j=r}
        else while(i<l&&j<r&&A[x+i]!==B[y+j]){
            if(dp[i+1][j]>=dp[i][j+1])i++;else j++
        }
        for(let k=0;k<Math.max(i,j);k++)rows.push([k<i?x++:null,k<j?y++:null,k<i&&k<j?'change':k<i?'minus':'plus'])
    }
    return rows
 }
 function compare(before,after,name){
    if([before,after].some(x=>x.length>2000000||x.split('\n').length>10000))return alert('並排比較上限為每側 10,000 行及 200 萬字元');
    const dialog=el('dialog',undefined,'wfModal');dialog.id='wfCompare';
    const pair=box('wfPair'),summary=el('b'),counter=el('small'),details=el('details');
    const a=before.split('\n'),b=after.split('\n');
    let sync=true,space=false,fold=false,changes=[],index=0,rows=[];
    const sides=[box('wfDiff'),box('wfDiff')];
    sides.forEach((p,i)=>{
        pair.append(box('wfPart',el('h3',i?'目前內容 · A':'原始內容 · B'),p));
        p.onscroll=()=>{if(sync){sides[1-i].scrollTop=p.scrollTop;sides[1-i].scrollLeft=p.scrollLeft}}
    });
    function seek(step){
        index=changes.length?(index+changes.length+step)%changes.length:0;
        counter.textContent=(changes.length?index+1:0)+' / '+changes.length;
        for(const p of sides){
            p.querySelector('.wfFocus')?.classList.remove('wfFocus');
            const target=p.children[changes[index]];if(!target)continue;
            target.classList.add('wfFocus');p.scrollTop=target.offsetTop-80
        }
    }
    function draw(){
        rows=align(a,b,space,fold);changes=[];index=0;
        const counts={plus:0,minus:0,change:0},labels={plus:'＋',minus:'−',change:'~',same:''};
        sides.forEach(p=>p.replaceChildren());details.replaceChildren(el('summary','結構差異摘要 · 行級比較，最多列出前 100 項'));
        rows.forEach(([x,y,state],i)=>{
            if(state!=='same'){
                counts[state]++;changes.push(i);
                if(changes.length<=100)details.append(el('p',(a[x]??'∅')+' → '+(b[y]??'∅')))
            }
            sides.forEach((p,k)=>{
                const n=k?y:x;
                p.append(box('wf'+state,el('span',n===null?'':(n+1)+' '+labels[state]),(k?b:a)[n]??''))
            })
        });
        summary.textContent='＋ 新增 '+counts.plus+'　− 刪除 '+counts.minus+'　~ 修改 '+counts.change;seek(0)
    }
    function exportDiff(){
        if(!confirm('請確認有權匯出差異內容，且已審閱敏感資料。'))return;
        downloadText('ODMS-diff.json',JSON.stringify({name,space,fold,changes:changes.map(i=>{
            const [x,y,type]=rows[i];return {type,before:x===null?null:[x+1,a[x]],after:y===null?null:[y+1,b[y]]}
        })},null,2),'application/json')
    }
    dialog.append(row(el('h2',name),gap(),btn('匯出差異報告',exportDiff),btn('關閉',()=>dialog.close())),
        row(summary,gap(),check('同步捲動',sync,v=>sync=v),check('忽略空白',space,v=>{space=v;draw()}),check('忽略大小寫',fold,v=>{fold=v;draw()}),
        btn('↑ 上一處',()=>seek(-1)),counter,btn('↓ 下一處',()=>seek(1))),pair,details,
        el('small','依 64 行視窗對齊。忽略選項也會影響字串常值，請人工核對原文。'));
    document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();draw()
 }
 return {referenceList:()=>[...refs].map(([k,v])=>[k,v.slice()]),spliceSQL,editor,reference,reset,compare,align,format,row,box,btn,check,gap,node}
})();

