// Read-only RC26 historical fixtures. All user notes are text, never executable markup.
function createReview17(go,completed,review,simulator,dirty){
let root
const $=(s,p=root)=>p.querySelector(s),all=(s,p=root)=>Array.from(p.querySelectorAll(s))
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),fill='<i class="flex17"></i>'
const status={PASS:'✓ 通過',FAIL:'× 失敗',SKIP:'– 未執行',UNKNOWN:'? 未知',REVIEW:'○ 待驗'},tag=(k,t)=>'<span class="tag15 '+k+'">'+esc(t||status[k])+'</span>',options=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join(''),btn=(id,t,c='')=>'<button id="'+id+'" class="'+c+'">'+t+'</button>'
const download=(name,data)=>{if(confirm('確認已審閱意見且有權匯出？'))downloadText(name,data,'application/json')}
function modal(title,html){let d=document.createElement('dialog');d.className='new17';d.innerHTML='<div class="r15 sticky15"><h2>'+title+'</h2>'+fill+btn('max15','最大化')+btn('close15','關閉 ×')+'</div>'+html;document.body.append(d);d.onclose=()=>d.remove();$('#close15',d).onclick=()=>d.close();$('#max15',d).onclick=e=>e.target.textContent=d.classList.toggle('full15')?'還原':'最大化';d.showModal();return d}
const {checks,sizes,photo,drift,basePics,captures,env}=rc26Reference, labels=['工作首頁','參數映射','窄版視窗','重開視窗','範本庫','物件瀏覽','SQL Generator','貼上資料映射'],titles=['結果分析','參數映射','執行策略','工作首頁','SQL Generator','比較與快照']
let book=[],limit=3
const card=(x,y,z,n)=>'<button class="metric" data-to="'+n+'"><span>'+x+'</span><strong>'+y+'</strong><small>'+z+'　↗</small></button>'
function links(p){all('[data-to]',p).forEach(b=>b.onclick=()=>go(+b.dataset.to))}
function grid(h,rows){return '<div class="scroll15"><table><thead><tr>'+h.split('|').map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}

function dashboard(p,n){
p.innerHTML='<div class="metrics">'+card('Windows 本機','36 <em>/ 40</em>','4 項未執行',102)+card('GitHub Actions','37 <em>/ 40</em>','Push 與 PR 均成功',110)+card('版面檢查','32 <em>/ 32</em>','無溢位警示',109)+card('人工走查',completed()+' <em>/ 200</em>','繼續走查',145)+'</div><div class="split17"><section class="box15"><div class="r15"><h3>視覺覆核</h3>'+fill+tag('SKIP','3 項超過 3%')+'</div><div class="muted15">RC26 瀏覽器格點偏差　·　點選工作區進入比較</div>'+drift.map((v,i)=>'<button class="chart17" data-to="'+[105,106,107,104,104,104][i]+'"><span>'+titles[i]+'</span><span class="axis"><i></i></span><b>'+v.toFixed(2)+'%</b></button>').join('')+'</section><section class="box15"><h3>待處理項目</h3>'+[['剪貼簿已有內容','本機略過，CI 通過',103],['原生視覺基準','4 個環境差異 · 4 個缺少基準',111],['實機與發佈驗收','Oracle 19c · DPI · Stable',200]].map(([a,b,k])=>'<button class="ticket17" data-to="'+k+'"><b>'+a+'</b><br><small>'+b+'</small></button>').join('')+'<div class="panel16">RC26　·　c20093693c79<br>本機與兩輪 CI 均為 REVIEW</div></section></div><div id="run17"></div>'
all('.axis i',p).forEach((bar,i)=>{bar.style.width=drift[i]*2.5+'%';bar.style.background=drift[i]>3?'#d29441':'#15988a'})
links(p);all('.chart17',p).forEach((b,i)=>{if(i>=3)b.onclick=()=>visual(root.querySelector('#body17'),104,i)})
runs($('#run17'),101)
}
function runs(p,n){
p.innerHTML='<section class="box15"><div class="r15"><h3>檢查明細</h3><select id="runFilter">'+options(['全部檢查','未執行','只看差異','兩邊通過'])+'</select><input type="search" id="rk" placeholder="搜尋測項">'+fill+btn('summary17','總覽')+'</div><div id="res17"></div></section>'
let sel=$('#runFilter'),q=$('#rk');sel.selectedIndex=n===102?1:n===103?2:0
function draw(){let rows=checks.filter(([x,a,b])=>x.toLowerCase().includes(q.value.toLowerCase())&&[true,a!=='PASS'||b!=='PASS',a!==b,a===b&&a==='PASS'][sel.selectedIndex])
$('#res17').innerHTML=rows.length?grid('檢查項目|本機|Push|PR|說明',rows.map(([x,a,b,c,d])=>[esc(x),...[a,b,c].map(v=>tag(v==='PASS'?'PASS':'SKIP',v)),esc(d)])):'沒有相符項目'}
q.oninput=sel.onchange=draw;$('#summary17').onclick=()=>go(101);draw()
}
function measurements(p){
p.innerHTML='<div class="box15"><div class="r15"><h3>視窗與縮放</h3><select id="scale17">'+options(['全部比例',...new Set(sizes.map(x=>x[2]+'%'))])+'</select><b id="num17"></b></div><div id="sizes17"></div></div>'
let s=$('#scale17');s.onchange=()=>{let a=sizes.filter(x=>!s.selectedIndex||s.value===x[2]+'%');$('#num17').textContent=a.length+' 組';$('#sizes17').innerHTML=grid('視窗|縮放|畫面|版面量測',a.map(([x,y,z,k,d])=>[x+' × '+y,z+'%',({s0:'匯入',s1:'參數映射',s2:'執行策略',generator:'SQL Generator'})[k],tag(d.length?'SKIP':'PASS',d.length?'待覆核':'無警示')]))};s.onchange()
}
function visual(p,n,idx){
let native=n>=111, index=idx??(native?({112:1,113:3,114:3,115:4,116:5,117:6,118:7,119:1}[n]??0):({106:1,107:2}[n]??0))
let names=native?labels:titles
p.innerHTML='<section class="box15"><div class="r15"><h3>'+(native?'原生基準對照':'瀏覽器視覺覆核')+'</h3>'+fill+btn('swap17',native?'瀏覽器格點':'原生畫面')+btn('history17','審閱紀錄')+'</div><div class="r15" id="choose17"></div><div class="r15"><select id="mode17">'+options(['並排檢視','拖曳比較','差異圖','單張檢視'])+'</select><select id="env17">'+options(native?['CI 對本機','本機窄版對重開','本機對 CI','CI 窄版對重開']:['舊基準對 RC26'])+'</select><span id="status17"></span>'+fill+btn('big17','放大')+'</div><div id="board17"></div><div class="r15" id="sl17"><input type="range" id="range17" class="flex17" aria-label="調整比較"><span id="ratio17"></span></div><div id="legend17"></div><div class="r15 decide17"><select id="decision17">'+options(['待審','接受候選','要求修正','待同環境重測'])+'</select><input id="why17" maxlength="400" class="flex17" placeholder="填寫審閱原因，僅本次工作階段">'+btn('note17','記錄意見','primary15')+'</div><small id="ack17">不會替換核准基準或變更正式放行狀態。</small></section>'
let mode=$('#mode17'),e=$('#env17'),board=$('#board17'),range=$('#range17'),ratio=$('#ratio17'),why=$('#why17'),choice=$('#decision17')
mode.selectedIndex=n===113?1:[105,114].includes(n)?2:n===111?3:0;e.selectedIndex=[113,114].includes(n)?1:0
$('#swap17').onclick=()=>go(native?104:111);$('#history17').onclick=()=>go(120)
function render(){
let m=mode.selectedIndex,envIndex=e.selectedIndex,paired=envIndex%2===1,reverse=envIndex===2
if(paired)index=3
let a=native?(paired?photo[envIndex===1?0:1][2]:photo[reverse?0:1][index]):basePics[index],b=native?photo[envIndex===3||reverse?1:0][index]:captures[index][0]
let left=native?(paired?'窄版':reverse?'本機':'CI'):'既有基準',right=native?(paired?'重開':reverse?'CI':'本機'):'RC26 實測'
$('#choose17').innerHTML=names.map((t,i)=>btn('view17'+i,t,i===index?'active15':'')).join('')
all('button',$('#choose17')).forEach((x,i)=>x.onclick=()=>{index=i;e.selectedIndex=paired?0:envIndex;render()})
let v=drift[index]
$('#status17').innerHTML=native?tag('SKIP',index<4?'環境不同':'缺少核准基準'):tag(v>limit?'SKIP':'PASS',v.toFixed(2)+'% · '+(v>limit?'需覆核':'範圍內'))
const shot=(src,l)=>'<figure><figcaption>'+l+'</figcaption><img alt="'+l+'" src="'+src+'"></figure>'
board.className=m===0?'pair17':''
board.innerHTML=m===0?shot(a,left)+shot(b,right):m===1?'<div class="slide17"><img src="'+a+'"><img src="'+b+'"></div>':m===2?(native?'<canvas></canvas>':shot(captures[index][1],'既有基準與實測差異')):shot(b,right)
$('#sl17').hidden=m!==1&&native&&m!==2
range.max=m===1?'100':native?'255':'40';range.step=m===1||native?1:0.1;range.value=m===1?50:native?38:limit
const label=(id,k)=>env[id][k].slice(0,3).join(' · ')+'×　'+env[id][k].slice(3,5).join(' × ')
$('#legend17').innerHTML=native?'本機　'+label(0,index)+'<br>CI　　 '+label(1,index)+(paired?'<br>目前比較同一環境的窄版與重開畫面。':'<br>執行環境不同，僅作目視比較。'):'RC26 · 本機與 CI 偏差一致。門檻試算只影響此頁，正式門檻為 3%。'
range.oninput=()=>{if(m===1){board.querySelector('img:last-child').style.clipPath='inset(0 '+(100-range.value)+'% 0 0)';ratio.textContent=left+' ／ '+right+'　'+range.value+'%'}else if(!native){limit=+range.value;ratio.textContent='門檻 '+limit+'%　'+drift.filter(x=>x>limit).length+' 項待審';$('#status17').innerHTML=tag(v>limit?'SKIP':'PASS',v.toFixed(2)+'% · '+(v>limit?'需覆核':'範圍內'))}}
range.oninput()
if(m===2&&native){let x=new Image,y=new Image,c=$('canvas',board);x.src=a;y.src=b;ratio.textContent='計算中…'
Promise.all([x.decode(),y.decode()]).then(()=>{if(!c.isConnected)return
if(x.width!==y.width||x.height!==y.height){board.innerHTML=shot(a,left)+shot(b,right);board.className='pair17';ratio.textContent='尺寸不同，已停用像素計算';range.disabled=true;return}
let w=c.width=x.width,h=c.height=x.height,ctx=c.getContext('2d',{willReadFrequently:true}),pixels=i=>{ctx.drawImage(i,0,0);return ctx.getImageData(0,0,w,h)},u=pixels(x).data,r=pixels(y)
range.oninput=()=>{let count=0,z=ctx.createImageData(w,h)
for(let i=0;i<u.length;i+=4){let diff=Math.max(Math.abs(u[i]-r.data[i]),Math.abs(u[i+1]-r.data[i+1]),Math.abs(u[i+2]-r.data[i+2]))>+range.value;if(diff)count++;for(let j=0;j<3;j++)z.data[i+j]=diff?[225,55,88][j]:175+r.data[i+j]*.3;z.data[i+3]=255}
ctx.putImageData(z,0,0);ratio.textContent='RGB 容許值 '+range.value+'　差異 '+(count*100/(w*h)).toFixed(3)+'%'};range.oninput()}).catch(()=>{if(c.isConnected)ratio.textContent='無法解碼影像'})}
range.disabled=false
$('#big17').onclick=()=>modal(names[index],$('canvas',board)?'<img src="'+$('canvas',board).toDataURL()+'">':'<div class="'+board.className+'">'+board.innerHTML+'</div>')
let scope=(native?'原生':'瀏覽器')+' · '+names[index]+' · '+e.value,old=book.findLast(t=>t.scope===scope)
choice.selectedIndex=old?.state||0;why.value=old?.note||'';$('#ack17').textContent='僅供走查，正式基準維持唯讀。'
$('#note17').onclick=()=>{if(!choice.selectedIndex||!why.value.trim())return $('#ack17').textContent='請選擇決定並填寫原因。';if(book.length>=500)return $("#ack17").textContent="已達 500 項上限，請匯出紀錄。";dirty();book.push({scope,environment:native?env[envIndex===2||envIndex===3?1:0][index]:null,state:choice.selectedIndex,result:choice.value,note:why.value.trim(),time:new Date().toLocaleString('zh-Hant')});$('#ack17').textContent='已記錄於本次工作階段 · 共 '+book.length+' 項，尚未變更正式基準。'}
}
mode.onchange=e.onchange=render;render()
}


function history17(p){
p.innerHTML='<div class="box15"><div class="r15"><h3>審閱歷史 · 本次工作階段</h3>'+fill+btn('return17','原生對照')+btn('export17','匯出 JSON','primary15')+'</div>'+(book.length?grid('時間|範圍|意見|原因',book.slice().reverse().map(x=>[x.time,x.scope,x.result,esc(x.note)])):'尚無記錄。請在原生或瀏覽器畫面選擇決定並填寫原因。')+'</div>'
$('#return17').onclick=()=>go(119);$('#export17').onclick=()=>download('RC26_1_visual_review.json',JSON.stringify({schema:'ODMS.visual.v17',revision:'c20093693c79',book},null,2))
}
function gate17(p,n){
p.innerHTML='<section class="box15"><div class="r15"><h3>RC26　·　實測證據</h3>'+fill+tag('SKIP','REVIEW')+tag('FAIL','Stable · BLOCKED')+'</div>'+grid('來源|提交|通過|未執行',[['Windows 本機','c20093693c79','36','4'],['Push · 51498051004','c20093693c79','37','3'],['PR · 51498059134','077c891bd4a6','37','3']])+'<p>v3.1.0-rc.26　·　工作目錄乾淨　·　D01–D200 全部通過　·　未合併至 main</p><div class="panel16">另需授權 Oracle 19c、實體跨螢幕 DPI、簽章與乾淨 VM 安裝及回復。Direct Execution 和 Commit 維持停用。</div>'+grid('下一步|狀態|操作',[['人工走查',200-completed()+' 項待完成','<button data-to="144">繼續走查</button>'],['原生畫面','4 項環境差異、4 項缺少基準','<button data-to="111">檢查畫面</button>'],['DDL 剪貼簿','保留本機剪貼簿，CI 已通過','<button data-to="196">本機演練</button>'],['審閱意見',book.length+' 項','<button data-to="120">查看紀錄</button>']])+'</section>';links(p)
}
function compare17(p){
 const names=['SQL 編輯器','結果分析','資料映射','人工走查','Windows 演練']
 p.innerHTML='<div class="box15"><div class="r15"><h3>v16 原型與 RC26 實作</h3>'+fill+btn('zoom17','放大')+'</div><div id="tabs17" class="r15"></div><div id="pair17" class="pair17"></div><p class="panel16">左側為核准原型，右側為 Windows CI 的 Chromium 畫面。資料、視窗高度與操作狀態可能不同，這組畫面僅供人工核對。</p><div class="r15">'+btn('to17','操作對應情境','primary15')+'</div></div>'
 function show(i){
 $('#tabs17').innerHTML=names.map((x,j)=>btn('cmp'+j,x,i===j?'active15':'')).join('')
 all('button',$('#tabs17')).forEach((b,j)=>b.onclick=()=>show(j))
 $('#pair17').innerHTML=rc26Reference.comparison[i].map((src,j)=>'<figure><figcaption>'+(j?'RC26 · Windows CI':'v16 · 互動原型')+'</figcaption><img src="'+src+'"></figure>').join('')
 $('#zoom17').onclick=()=>modal(names[i],$('#pair17').innerHTML)
 all('img',$('#pair17')).forEach(im=>{im.style.cursor='zoom-in';im.onclick=()=>modal(names[i],im.outerHTML)})
 $('#to17').onclick=()=>go([151,121,159,141,199][i])
 }
 show(0)
}

return function mount(stage,tab){
const pane=root=document.createElement('div');pane.className='new17';stage.replaceChildren(pane)
pane.innerHTML='<div class="r15 seg16">'+['驗收總覽','視覺覆核','原生基準','人工走查','審閱歷史','Windows 演練','放行條件'].map((t,i)=>'<button class="'+(i===(tab===120?4:tab===200||[80,100].includes(tab)?6:tab>=192||tab>=92&&tab<100?5:tab>=141||tab>=71&&tab<=78?3:tab>=111||tab>=81&&tab<=89?2:tab>=104&&tab<=108?1:0)?'active15':'')+'" data-to="'+[101,104,111,141,120,192,200][i]+'">'+t+'</button>').join('')+btn('cmp17','v16 對照')+fill+btn('original17','RC26 工具')+'</div><div id="body17"></div>'
links(pane);$('#cmp17').onclick=()=>{all('.seg16 .active15',pane).forEach(b=>b.classList.remove('active15'));$('#cmp17').classList.add('active15');compare17($('#body17'))};$('#original17').onclick=()=>{go(0)}
pane.prepend(Object.assign(document.createElement('small'),{textContent:'RC26 歷史證據 · 唯讀　／　走查與演練不改變正式驗收結果'}));let p=$('#body17')
if(tab===101||tab===79)dashboard(p,tab)
else if(tab===102||tab===103)runs(p,tab)
else if(tab===109)measurements(p)
else if(tab===120||tab===89)history17(p)
else if([110,200,80,100].includes(tab))gate17(p,tab)
else if(tab>=141&&tab<=150||tab>=71&&tab<=78)review(p,tab)
else if(tab>=192||tab>=92&&tab<=99)simulator(p,tab>100?tab-100:tab)
else visual(p,tab<100?[111,113,112,115,106,105,111,114][tab-81]:tab)
}

}
