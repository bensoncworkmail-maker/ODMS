// Build-time placeholders insert trusted application modules, never imported review data.
window.createReview19=function(host){
 'use strict'
 const hostWindow=window, root=document.createElement('div')
 host.append(root)
 root.className='reviewShell'
 const shadow=root.attachShadow({mode:'open'})
 return createShell(shadow)
 function createShell(root){
   root.innerHTML='<link rel="stylesheet" href="review19.css">'+/* SHELL */''
   const D=phase2i,$=id=>root.getElementById(id),main=root.querySelector('main')
   let R=D.map((_,i)=>({id:i+1,status:'待驗',note:''})), old,now,compare=false,auto19=false,current19=101
   const context={get current19(){return current19},jump,openList,progressHTML,visible:()=>host.open}
   const frame=id=>{
     const surface=document.createElement('div')
     surface.className='surface'
     $(id).append(surface)
     return createSurface(surface,context)
   }
   $('list').onclick=e=>{const b=e.target.closest('[data-number]');if(b)jump(Number(b.dataset.number))}
   for(const button of root.querySelectorAll('[data-dismiss]'))button.onclick=()=>button.closest('dialog').close()
   $('leave').onclick=()=>host.close()
   root.addEventListener('keydown',e=>e.stopPropagation())
   root.addEventListener('click',e=>e.stopPropagation())
   root.addEventListener('change',e=>e.stopPropagation())
   /* CONTROLLER */
   return ()=>jump(current19)
 }
 function createSurface(surface,parent){
   const tree=surface.attachShadow({mode:'open'})
   const body=hostWindow.document.createElement('body')
   body.className='desktop'
   body.innerHTML=/* BODY */''
   tree.innerHTML='<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="surface19.css">'
   tree.append(body)
   const document={
     body, get activeElement(){return tree.activeElement},
     getElementById:id=>tree.getElementById(id),
     querySelector:s=>tree.querySelector(s),
     querySelectorAll:s=>tree.querySelectorAll(s),
     createElement:t=>hostWindow.document.createElement(t),
     createTextNode:t=>hostWindow.document.createTextNode(t),
     addEventListener:(...args)=>tree.addEventListener(...args),
     dispatchEvent:e=>tree.dispatchEvent(e),
     hasFocus:()=>!!tree.activeElement,execCommand:()=>false
   }
   const store19=new Map(),localStorage={
     getItem:key=>store19.get(key)??null,setItem:(k,v)=>store19.set(k,String(v)),
     removeItem:k=>store19.delete(k),clear:()=>store19.clear()
   }
   let clipboard19='',errorHandler
   const navigator={clipboard:{readText:async()=>clipboard19,writeText:async t=>{clipboard19=t}}}
   function observeErrors(fn){
     if(errorHandler)hostWindow.removeEventListener('error',errorHandler)
     errorHandler=fn
     if(fn)hostWindow.addEventListener('error',fn)
   }
   const window=new EventTarget()
   window.screen=hostWindow.screen
   window.scrollTo=(x,y)=>body.scrollTo(x,y)
   window.getSelection=()=>tree.getSelection?.()
   window.rc261Images=hostWindow.rc261Images
   const location={origin:'review.invalid',hash:''}
   let innerWidth=surface.clientWidth,innerHeight=surface.clientHeight
   const observer19=new ResizeObserver(()=>{
     innerWidth=surface.clientWidth
     innerHeight=surface.clientHeight
     window.dispatchEvent(new Event('resize'))
   })
   observer19.observe(surface)
   const messages=[],profile19={id:'DEV_READ',environment:'DEV',label:'DEV · 模擬唯讀',owners:['HR_SCHEMA'],transport:'TCPS',views:[],metadataScope:'ExplicitAllowlist',bookmarkScope:'A'.repeat(64)}
   const identity19={dbUniqueName:'DEV',container:'PDB',service:'svc',sessionUser:'ODMS_READ',protocol:'tcps'}
   window.responses={profiles:[profile19],test:{identity:identity19,environment:'DEV',mode:'READ_ONLY',owners:['HR_SCHEMA'],ownersTruncated:false},catalog:{identity:identity19,owner:'HR_SCHEMA',offset:0,rows:[['F_STAFF','TABLE','VALID','123',null,'2026-01-01','2026-01-02']],hasMore:false,limitReached:false}}
   window.chrome={webview:{
     addEventListener:(type,fn)=>{if(type==='message')messages.push(fn)},
     emitExpiry:()=>messages.forEach(fn=>fn({data:{sessionState:'disconnected'}})),
     postMessage:m=>{
       if(['disconnect','cancel'].includes(m.command))return
       const data=Object.hasOwn(window.responses,m.command)?structuredClone(window.responses[m.command]):null
       queueMicrotask(()=>messages.forEach(fn=>fn({data:{id:m.id,status:data?200:403,data:data||{error:'此操作僅供離線走查'}}})))
     }
   }}
   /* MODULES */
   return window
 }
}
