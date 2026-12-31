'use strict';
// Desktop only. No arbitrary URL, SQL, credential, or host object access.
const nativeCommands=new Set(['profiles','test','diagnostics','search','arguments','read','objects','columns','catalog','structure']);
const nativePending=new Map(),ddlDownloads=new Map();
let nativeDdlOutput=false,ddlFocusEpoch=0;
const nativeHost=ODMS_EDITION==='desktop'&&location.origin==='https://odms.local'?window.chrome?.webview:null;
if(nativeHost)nativeHost.addEventListener('message',event=>{
  const reply=event.data,p=nativePending.get(reply?.id);
  if(reply?.ddlFocusLost===true)ddlFocusEpoch++;
  if(reply?.ddlOutput===true)nativeDdlOutput=true;
  if(ddlDownloads.has(reply?.downloadUri))ddlDownloads.get(reply.downloadUri)(reply.downloadState);
  if(!p||!Number.isInteger(reply.status)||reply.status<200||reply.status>599)return;
  if(reply.status===200&&reply.data?.ddlStatus==='collected'&&typeof reply.ticket==='string')reply.data.ddlTicket=reply.ticket;
  if(reply.status===200&&typeof reply.metadataTicket==='string'&&reply.data)reply.data.metadataTicket=reply.metadataTicket;
  p.finish(null,{ok:reply.status===200,status:reply.status,json:async()=>reply.data});
});
function odmsNativeRequest(command,payload,signal){
  if(!nativeHost||!nativeCommands.has(command))return Promise.resolve({ok:false,status:403,json:async()=>({error:'COMMAND_NOT_ALLOWED'})});
  return sendNativeMessage(command,payload,signal);
}
function copyNativeDefinitions(tickets,controller=new AbortController()){
  const timer=setTimeout(()=>controller.abort(),8000);
  return sendNativeMessage('copyDdl',{tickets},controller.signal).finally(()=>clearTimeout(timer))
}
function sendNativeMessage(command,payload,signal){
  if(!nativeCommands.has(command)&&command!=='copyDdl'&&command!=='workspace')return Promise.reject(Error('COMMAND_NOT_ALLOWED'));
  if(signal?.aborted)return Promise.reject(new Error('TIMEOUT_OR_CANCELLED'));
  if(nativePending.size)return Promise.resolve({ok:false,status:429,json:async()=>({error:'BUSY'})});
  return new Promise((resolve,reject)=>{
    const id=crypto.randomUUID();
    const abort=()=>{try{nativeHost.postMessage({id,command:'cancel',payload:{}});}catch{}finish(new Error('TIMEOUT_OR_CANCELLED'));};
    const finish=(err,value)=>{nativePending.delete(id);signal?.removeEventListener('abort',abort);err?reject(err):resolve(value);};
    nativePending.set(id,{finish});signal?.addEventListener('abort',abort,{once:true});
    try{const msg={id,command,payload};if(new TextEncoder().encode(JSON.stringify(msg)).length>65536)throw Error('REQUEST_TOO_LARGE');nativeHost.postMessage(msg);}catch(err){finish(err);}
  });
}

// Host-only credential disposal. No secret or profile is sent to the renderer.
function odmsNativeDisconnect(){if(nativeHost)try{nativeHost.postMessage({id:crypto.randomUUID(),command:'disconnect',payload:{}});}catch{}}
