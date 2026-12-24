// Review copies only. No access to the release gate, native bridge or approved files.
const acceptanceDesk=(()=>{
 const {row,box,btn,check,gap,node}=workflow;
 const keys=['home','mapping','narrow','reopen','explorer','generator','paste','templates'];
 const labels=['工作首頁','參數映射','窄視窗','重新開啟','物件瀏覽器','SQL Generator','貼上映射','範本庫'];
 const statuses=['REVIEW','PASS','FAIL','SKIPPED','BLOCKED'];
 const runs=[],history=[],approved=new Map();
 let stage,screen,which=0,reference=0,shot=0,mode=0,view=0,manual={},photo='',generation=0,changed=false;
 const version=()=>$('aboutDialog').dataset.version;
 const build=()=>($('aboutDialog').dataset.sqlBuild||'').replace(/^Build /,'');
 const compatible=r=>r&&r.version===version()&&/^[a-f0-9]{12}$/.test(build())&&r.revision.slice(0,12)===build()&&!r.dirty&&r.mode!=='retry';
 const tag=s=>el('b',s,'wfTag '+(s==='PASS'?'wfPass':s==='FAIL'?'wfFail':s==='UNKNOWN'?'wfUnknown':'wfSkip'));
 const section=(name,...body)=>box('wfCard',el('h3',name),...body);
 const save=(name,data)=>downloadText(name,JSON.stringify(data,null,2),'application/json');
 const input=(s,p)=>{const x=el('input');x.placeholder=p;x.value=s;x.maxLength=400;return x};
 function select(names,i,fn){
    const sel=el('select');names.forEach(x=>sel.add(new Option(x)));sel.selectedIndex=i;
    sel.onchange=()=>fn(sel.selectedIndex);return sel
 }
 function grid(head,rows){
    const t=el('table'),h=t.createTHead().insertRow(),b=t.createTBody();
    for(const s of head)h.append(el('th',s));
    for(const r of rows){const tr=b.insertRow();for(const item of r)tr.insertCell().append(StringOrNode(item))}
    return box('wfScroll',t)
 }
 function StringOrNode(v){return v instanceof Node?v:String(v)}
 function read(accept,multiple,fn){
    const f=el('input');f.type='file';f.accept=accept;f.multiple=multiple;
    f.onchange=async()=>{
        try{
            const files=[...f.files];
            if(files.length>9||files.reduce((n,x)=>n+x.size,0)>24000000)throw Error();
            await fn(files);changed=true;draw()
        }catch{alert('未載入。請檢查格式、版本、影像尺寸及總大小（最多 24 MB）。')}
    };f.click()
 }
 async function image(file){
    if(!file||file.size>3000000)throw Error();
    const bytes=new Uint8Array(await file.arrayBuffer()),data=new DataView(bytes.buffer);
    if(data.getUint32(0)!==0x89504e47||data.getUint32(4)!==0x0d0a1a0a||data.getUint32(16)>4096||data.getUint32(20)>4096)throw Error();
    const img=new Image();img.src=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(file)});
    await img.decode();return img
 }
 async function load(files){
    const json=files.filter(f=>f.name.endsWith('.json'));
    if(json.length!==1||json[0].size>4000000||runs.length>=8)throw Error();
    const data=JSON.parse(await json[0].text());
    const {version,revision,mode,dirty,checks,native,utc}=data;
    if(typeof version!=='string'||!/^[a-f0-9]{40}$/.test(revision)||!['local','retry','ci'].includes(mode)||typeof dirty!=='boolean'||
        !Array.isArray(checks)||!checks.length||checks.length>200||!checks.every(x=>typeof x.name==='string'&&typeof x.status==='string')||typeof utc!=='string')throw Error();
    const record={version,revision,mode,dirty,utc,checks,frames:{},clipboard:String(data.nativeDiagnostics?.clipboard||'NOT RUN')};
    for(const key of keys){
        const frame=native?.[key],env=frame?.environment;
        if(!Array.isArray(env)||env.length!==8||!env.slice(1).every(Number.isFinite)||typeof env[0]!=='string')continue;
        const f=files.find(x=>x.name===key+'.png'),img=f?await image(f):null;
        if(img&&(img.width!==env[3]||img.height!==env[4]))throw Error();
        record.frames[key]={env:JSON.stringify(env),label:env.slice(0,5).join(' / '),img,status:String(frame.decision||'REVIEW')}
    }
    record.drift=[];
    for(const key of ['home','compare','generator','map','strategy','results']){
        const value=data.visual?.[key]?.drift;
        if(Number.isFinite(value)&&value>=0&&value<=100)record.drift.push([key,value])
    }
    runs.push(record);which=runs.length-1
 }
 function visual(root,run){
    const key=keys[shot],candidate=run?.frames[key],base=runs[reference]?.frames[key];
    const actual=candidate?.img,ref=base?.img,match=candidate&&base&&candidate.env===base.env;
    const rail=section('原生畫面 · '+keys.filter(x=>run?.frames[x]?.img).length+' / 8',...keys.map((k,i)=>{
        const f=run?.frames[k],b=approved.get(k+f?.env);
        return btn(labels[i]+'　'+(!f?.img?'缺圖':b?.run===which?'已核准副本':f.status),()=>{shot=i;draw()},i===shot?'active':'')
    }));
    const pane=section(labels[shot],row('參照',selector(reference,i=>{reference=i;draw()}),gap(),...['並排檢視','拖曳比較','差異標示'].map((s,i)=>btn(s,()=>{mode=i;draw()},mode===i?'active':''))));
    pane.append(el('p','參照與候選依次為 Runtime / DPI / Zoom / 寬 / 高。'+(match?'環境相符':'環境不同或資料不足，禁止直接替換。')),
        el('small','參照　'+(base?.label||'—')),el('small','候選　'+(candidate?.label||'—')));
    if(actual&&ref){
        const a=ref.cloneNode(),b=actual.cloneNode(),frame=box(mode?'wfOverlay':'wfImages',a,b);
        pane.append(frame);
        if(mode===1){
            const range=el('input');range.type='range';range.setAttribute('aria-label','拖曳對照');
            range.oninput=()=>b.style.clipPath='inset(0 0 0 '+range.value+'%)';range.oninput();pane.append(range)
        }
        if(mode===2){
            const c=el('canvas'),w=c.width=actual.width,h=c.height=actual.height,k=c.getContext('2d',{willReadFrequently:true});
            const pixels=img=>{k.drawImage(img,0,0,w,h);return k.getImageData(0,0,w,h).data};
            const x=pixels(ref),y=pixels(actual),z=k.createImageData(w,h);let count=0;
            for(let i=0;i<x.length;i+=4)if(Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))>38){
                z.data[i]=230;z.data[i+3]=175;count++
            }
            k.putImageData(z,0,0);frame.append(c);
            pane.append(el('p','差異 '+(100*count/(w*h)).toFixed(2)+'% · RGB 單通道差 > 38。'+(match?'':'縮放後僅供目視。')))
        }
    }else pane.append(el('p','請同時選取同一次驗收的 acceptance.json 和八張原生 PNG。缺圖時不作核准。'));
    function decide(ok){
        if(!actual||!compatible(run)||!keys.every(k=>run.frames[k]?.img)||!run.checks.some(c=>c.name==='WPF / WebView2'&&c.status==='PASS')||run.checks.some(c=>c.status==='FAIL'))return alert('BLOCKED · 請先核對完整版本、非重試結果及影像。');
        if(history.length>=200)return alert('本次審查紀錄已達 200 筆');
        const reason=prompt('僅供本機審查。請填寫影像與環境核對意見。')?.trim();
        if(!reason)return;
        const v={run:which,key,env:candidate.env,reason:reason.slice(0,400),ok,time:new Date().toISOString(),revision:run.revision};
        history.push(v);if(ok)approved.set(key+v.env,v);changed=true;draw()
    }
    pane.append(row(btn('拒絕',()=>decide(false)),btn('核准此環境副本',()=>decide(true),'go')));
    root.append(box('wfReview',rail,pane),section('基準歷史 · 只管理本次工作階段的審查副本',
        grid(['時間','畫面','環境','紀錄','操作'],history.map(v=>[v.time,v.key,v.env,v.reason,!v.ok?'已拒絕':btn(approved.get(v.key+v.env)===v?'目前版本':'回復此版本',()=>{
            if(!confirm('僅回復同環境已核准的副本？'))return;
            approved.set(v.key+v.env,v);reference=v.run;shot=keys.indexOf(v.key);changed=true;draw()
        })])),btn('匯出審查歷史',()=>save('baseline-review.json',{history,current:[...approved.values()]}))))
 }
 const selector=(index,fn)=>!runs.length?el('small','尚未載入紀錄'):select(runs.map((v,i)=>'#'+(i+1)+' '+v.mode+' · '+v.revision.slice(0,12)+' · '+v.utc),index,fn);
 const ranges=[[100,'RC25 全部'],[120,'SQL 編輯器'],[140,'結果分析'],[160,'驗收中心'],[175,'SQL Generator'],[190,'共用工作區'],[200,'視覺與安全']];
 const filters={query:'',area:0,state:0,pending:false,position:-1};
 const storageKey=()=>'odms.review.v2.'+version()+'.'+build();
 let persist=false,savePhotos=false,loaded='',storageMessage='';
 function payload(includePhotos){
    return {format:'ODMS-review-v2',version:version(),build:build(),position:filters.position,
        manual:Object.fromEntries(Object.entries(manual).map(([key,x])=>[key,{state:x.state,note:x.note,...(includePhotos&&x.img?{img:x.img}:{})}])),
        photo:includePhotos?photo:''}
 }
 function persistReview(){
    if(!persist)return;
    try{
        localStorage.setItem(storageKey(),JSON.stringify({...payload(savePhotos),savePhotos}));
        storageMessage=savePhotos?'已儲存紀錄及截圖':'已儲存紀錄，截圖僅保留於本次工作階段'
    }catch{storageMessage='本機儲存失敗，請匯出走查。'}
 }
 async function validatePhoto(src){
    if(!src)return '';
    if(typeof src!=='string'||!/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(src))throw Error();
    await image(new Blob([Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}));
    return src
 }
 async function validated(v){
    if(!['ODMS-review-v1','ODMS-review-v2'].includes(v.format)||v.version!==version()||v.build!==build()||
        !v.manual||typeof v.manual!=='object'||Array.isArray(v.manual))throw Error();
    const clean={};
    for(const [k,x] of Object.entries(v.manual)){
        if(!/^(0|[1-9]\d{0,2})$/.test(k)||!phase2g[k]||!Number.isInteger(x.state)||!statuses[x.state]||
            typeof x.note!=='string'||x.note.length>400)throw Error();
        clean[k]={state:x.state,note:x.note,img:await validatePhoto(x.img)}
    }
    return {clean,attachment:await validatePhoto(v.photo)}
 }
 async function restore(v,ask){
    const {clean,attachment}=await validated(v);
    if(ask&&!confirm('僅取代人工走查紀錄，匯入結果不改變自動驗收。'))return;
    manual=clean;photo=attachment;
    filters.position=Number.isInteger(v.position)&&phase2g[v.position]?v.position:-1;
    if(!ask){persist=true;savePhotos=v.savePhotos===true;storageMessage='已恢復本機走查紀錄'}
    else persistReview()
 }
 async function importManual([f]){await restore(JSON.parse(await f.text()),true)}
 function manualPanel(){
    const key=storageKey();
    if(loaded!==key){
        loaded=key;
        try{
            const data=localStorage.getItem(key);
            if(data&&!Object.keys(manual).length){
                const waiting=section('正在檢查本機走查紀錄');
                Promise.resolve().then(()=>restore(JSON.parse(data),false)).catch(()=>storageMessage='無法恢復，原檔未覆寫。').finally(()=>{if(waiting.isConnected)draw()});
                return waiting
            }
        }catch{storageMessage='無法存取本機儲存空間'}
    }
    const saved=el('small',storageMessage||'預設僅本次工作階段'),count=el('b'),progress=el('progress'),summary=el('small');
    const root=section('Phase 2G · 人工走查'),query=input(filters.query,'編號、關鍵字或備註');
    const table=grid(['編號','情境及操作','結果','紀錄','截圖'],[]),body=table.querySelector('tbody');
    table.classList.add('wfManual');progress.max=phase2g.length;
    const done=x=>x&&(x.state===1||([2,3].includes(x.state)&&x.note.trim()));
    function counts(){
        const values=Object.values(manual);
        progress.value=values.filter(done).length;count.textContent=progress.value+' / '+progress.max+' 已走查';
        summary.textContent=statuses.map((s,i)=>s+' '+(i?values.filter(x=>x.state===i).length:phase2g.length-values.filter(x=>x.state).length)).join('　')+' · 失敗及未執行須記錄原因'
    }
    function update(){changed=true;persistReview();saved.textContent=storageMessage;counts()}
    function attach(rec,i){
        if(rec.img){
            const d=el('dialog',undefined,'wfModal'),img=new Image();img.src=rec.img;img.alt='2G.'+(i+1);
            d.append(row(el('b',img.alt),gap(),btn('移除截圖',()=>{delete rec.img;update();d.close();refresh()}),btn('關閉',()=>d.close())),img);
            document.body.append(d);d.onclose=()=>d.remove();d.showModal();return
        }
        if(confirm('確認截圖已審閱且不含個人、連線或敏感資料？'))read('.png',false,async ([f])=>{
            const src=(await image(f)).src;
            if(JSON.stringify(payload(true)).length+src.length>23000000)throw Error();
            rec.img=src;manual[i]=rec;filters.position=i;update()
        })
    }
    function refresh(){
        body.replaceChildren();counts();
        const needle=filters.query.trim().toLowerCase(),id=/^2g[.]([0-9]+)$/.exec(needle);
        phase2g.forEach(([name,hint],i)=>{
            const area=ranges.findIndex(([end])=>i<end),rec=manual[i]||{state:0,note:''};
            if((filters.area&&filters.area!==area+1)||(filters.state&&filters.state!==rec.state+1)||
                (filters.pending&&done(rec))||(id?Number(id[1])!==i+1:!('2G.'+(i+1)+' '+name+hint+rec.note).toLowerCase().includes(needle)))return;
            const tr=body.insertRow(),memo=input(rec.note,'觀察或原因');
            tr.dataset.index=i;tr.insertCell().textContent='2G.'+(i+1);
            const detail=node('details','',el('summary',name),hint);
            if(i>=100){
                const target=['','editor','results','evidence','generator','start','visual'][area];
                const shared=['start','batch','batch','templates','connection','connection','explore','browse','ai','view','settings','start','dev','settings','about'];
                const dest=area===5?shared[i-175]:i>=196?'lab':target;
                detail.append(btn('前往工作區',()=>{filters.position=i;persistReview();document.dispatchEvent(new CustomEvent('odms-route',{detail:dest}))}))
            }
            tr.insertCell().append(detail);
            const choice=select(statuses,rec.state,j=>{
                rec.state=j;manual[i]=rec;filters.position=i;update();paint();
                if(filters.state||filters.pending&&done(rec))refresh()
            });
            function paint(){choice.className=['wfNeutral','wfPass','wfFail','wfSkip','wfUnknown'][rec.state]}
            paint();choice.setAttribute('aria-label','2G.'+(i+1)+' 結果');
            memo.oninput=()=>{rec.note=memo.value;manual[i]=rec;filters.position=i;update()};
            memo.onchange=()=>{if(filters.pending&&done(rec))refresh()};
            tr.insertCell().append(choice);tr.insertCell().append(memo);tr.insertCell().append(btn(rec.img?'檢視':'＋',()=>attach(rec,i)))
        });
        if(!body.rows.length){const cell=body.insertRow().insertCell();cell.colSpan=5;cell.textContent='沒有符合的情境。'}
    }
    function locate(next){
        const rows=[...body.rows].filter(x=>x.dataset.index!==undefined&&(!next||!done(manual[x.dataset.index])));
        const r=rows.find(x=>next?+x.dataset.index>filters.position:+x.dataset.index===filters.position)||rows[0];
        if(!r){saved.textContent='未找到待驗項目';return}
        filters.position=+r.dataset.index;persistReview();
        for(const t of body.rows)t.classList.toggle('wfCurrent',r===t);
        r.querySelector('select').focus();r.scrollIntoView({block:'center'})
    }
    query.oninput=()=>{filters.query=query.value;refresh()};
    const pictures=check('儲存截圖',savePhotos,v=>{
        savePhotos=v&&confirm('允許在此裝置保存已審閱的截圖？');
        pictures.firstChild.checked=savePhotos;update()
    });
    pictures.firstChild.disabled=!persist;
    const keep=check('本機自動儲存',persist,v=>{
        if(!confirm(v?'確認紀錄不含敏感資訊，並允許在此裝置保存？':'移除此版本本機副本？工作階段內容將保留。')){keep.firstChild.checked=persist;return}
        if(!v){
            try{localStorage.removeItem(key)}catch{keep.firstChild.checked=true;saved.textContent='移除失敗';return}
            savePhotos=pictures.firstChild.checked=false;storageMessage='僅本次工作階段'
        }
        persist=v;pictures.firstChild.disabled=!v;update()
    });
    root.append(row(count,progress,btn('繼續走查',()=>locate(false)),btn('下一個待驗',()=>locate(true),'go')),summary,
        row(select(['所有工作區',...ranges.map(x=>x[1])],filters.area,j=>{filters.area=j;refresh()}),query,
            select(['所有結果',...statuses],filters.state,j=>{filters.state=j;refresh()}),
            check('只看未完成',filters.pending,v=>{filters.pending=v;refresh()}),
            btn('重設篩選',()=>{Object.assign(filters,{area:0,state:0,pending:false,query:''});draw()})),
        row(btn('匯入走查',()=>read('.json',false,importManual)),
            btn(photo?'移除截圖':'附加審閱過的 PNG',()=>{
                if(photo){photo='';update();draw()}else if(confirm('已確認不含個人、連線或敏感資料？'))read('.png',false,async ([f])=>{
                    const src=(await image(f)).src;if(JSON.stringify(payload(true)).length+src.length>23000000)throw Error();photo=src;update()
                })
            }),btn('匯出走查',()=>{if(confirm('確認已審閱備註和所有截圖，並有權匯出？'))save('ODMS-manual.json',payload(true))},'go'),
            keep,pictures,saved));
    if(photo){const img=new Image();img.src=photo;img.alt='人工審閱附件';root.append(img)}
    refresh();root.append(table);return root
 }

 function evidence(root,run){
    root.append(row(...['自動驗收','人工走查','放行與下一步'].map((s,i)=>btn(s,()=>{view=i;draw()},view===i?'active':''))));
    if(view===1){root.append(manualPanel());return}
    if(!run){root.append(tag('Stable · BLOCKED'),el('p','請載入 acceptance.json，或前往人工走查。'));return}
    const all=new Set(runs.flatMap(x=>x.checks.map(c=>c.name)));
    const advice=name=>/Clipboard/.test(name)?'保留已有剪貼簿，於獨立空白工作階段重試':/Oracle/.test(name)?'等待授權的隔離環境':/DPI/.test(name)?'跨螢幕實測後重開':/Stable/.test(name)?'待簽章、安裝及回復驗收':'檢視診斷並執行完整驗收';
    root.append(row(tag(compatible(run)?'版本相符':'BLOCKED · 版本不同、工作樹或重試'),tag('Stable · BLOCKED'),el('small',run.version+' · '+run.revision)),
        el('p','Windows Clipboard · '+(['CHANGED','OCCUPIED'].includes(run.clipboard)?'SKIPPED · ':'')+run.clipboard));
    if(run.drift.length)root.append(section('瀏覽器視覺差異 · 3% 審查門檻',
        row(...run.drift.map(([name,v])=>el('span',name+' '+v+'%','wfTag '+(v>3?'wfFail':'wfPass'))))));
    if(view===2){
        root.append(grid(['待完成','狀態','下一步'],run.checks.filter(c=>c.status!=='PASS').map(c=>[c.name,c.status,advice(c.name)]).concat(keys.filter(k=>run.frames[k]?.status!=='MATCH').map(k=>[k,run.frames[k]?.status||'MISSING','於視覺基準核對環境及畫面']))));return
    }
    root.append(grid(['項目',...runs.map((r,i)=>'#'+(i+1)+' '+r.mode),'判定'],[...all].map(name=>{
        const values=runs.map(r=>r.checks.find(c=>c.name===name)?.status||'MISSING');
        return [name,...values.map(tag),runs.some(r=>r.revision!==run.revision)?'版本不同':new Set(values).size>1?'結果不同':'一致']
    })))
 }
 function lab(root){
    const output=el('pre','尚未量測'),id=++generation;
    root.append(section('工作區自測 · 不更改正式驗收',btn('執行自測',()=>{
        const cases=[
            ['select 1',0,0,'ID','select ID, 1'],
            ['SELECT A FROM T',8,8,'B','SELECT A, B FROM T'],
            ['t.',2,2,'ID','t.ID'],
            ['SELECT OLD FROM T',7,10,'ID','SELECT ID FROM T'],
            ['COUNT()',6,6,'ID','COUNT(ID)']
        ];
        output.textContent=cases.map(([sql,l,r,x,expected])=>
            (workflow.spliceSQL(sql,l,r,x)[0]===expected?'PASS':'FAIL')+' · '+expected
        ).concat((phase2g.length===200?'PASS':'FAIL')+' · '+phase2g.length+' 項人工情境').join('\n')
    })),section('本機量測 · 與 CI、Windows 實機分開記錄',row(btn('量測 50,000 列',()=>{
        const start=performance.now(),rows=Array.from({length:50000},(_,i)=>'ROW'+i);
        output.textContent=rows.filter(x=>x.endsWith('7')).length+' 筆符合，生成及篩選 '+(performance.now()-start).toFixed(2)+' ms'
    }),btn('分頁及草稿',()=>output.textContent=JSON.stringify(window.odmsDocumentStats(),null,2)),
    btn('視窗與縮放',()=>output.textContent=innerWidth+' × '+innerHeight+' · DPR '+devicePixelRatio+' · 螢幕 '+screenInfo()),
    btn('工作階段',()=>output.textContent='本頁運行 '+Math.floor(performance.now()/1000)+' 秒 · '+$('signal').title),
    btn('開啟走查',()=>{if(id===generation){view=1;document.dispatchEvent(new CustomEvent('odms-route',{detail:'evidence'}))}})),output,
    ...phase2g.slice(90,100).map(([title,hint],i)=>el('p','2G.'+(i+91)+'　'+title+'　·　'+hint))));
    function screenInfo(){return window.screen.width+' × '+window.screen.height}
 }
 function draw(){
    if(!stage?.isConnected)return;
    stage.replaceChildren();
    if(screen==='lab')return lab(stage);
    const run=runs[which];
    stage.append(row(btn('載入驗收紀錄與原生 PNG',()=>read('.json,.png',true,load),'go'),selector(which,i=>{which=i;draw()}),gap(),btn('清除匯入紀錄',()=>{
        if(confirm('清除本次匯入的驗收及視覺紀錄？')){runs.length=history.length=0;approved.clear();which=reference=0;draw()}
    })),el('small','匯入內容僅供對照，未驗證來源。最多八組，須自行確認檔案來自同一輪。正式基準與發佈狀態維持唯讀。'));
    if(screen==='visual')visual(stage,run);else evidence(stage,run)
 }
 return {mount(host,key){screen=key;stage=box('wfDesk');host.append(stage);draw()},get dirty(){return changed}}
})();

