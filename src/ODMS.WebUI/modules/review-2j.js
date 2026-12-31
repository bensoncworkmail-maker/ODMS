// Used by Desktop and by the offline report. Imported observations have no authority over gates.
function readReview2J(data,version,build,length){
 const fail=()=>{throw Error('請使用同版本、同 Build 的完整 Phase 2J 紀錄。')};
 const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
 if(!keys(data,'build,format,items,manual,version')||data.format!=='ODMS-review-2J-v1'||data.manual!==true||
    data.version!==version||!/^[0-9a-f]{12}$/.test(build)||data.build!==build||
    !Array.isArray(data.items)||data.items.length!==length)fail();
 return data.items.map((v,i)=>{
    if(!keys(v,'id,note,result')||v.id!=='2J.'+(i+1)||!['REVIEW','PASS','FAIL','BLOCKED','SKIPPED'].includes(v.result)||
       typeof v.note!=='string'||v.note.length>500||/[\x00-\x1f\x7f]/.test(v.note)||
       (!['PASS','REVIEW'].includes(v.result)&&!v.note.trim()))fail();
    return {result:v.result,note:v.note}
 })
}
