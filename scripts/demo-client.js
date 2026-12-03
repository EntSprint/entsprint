// Synthetic identity bridge for the loopback-only demo server. Never built into Pages.
let state=null;
const user={uid:'synthetic-demo-owner',email:'owner@example.invalid',emailVerified:true};
const changed=()=>window.dispatchEvent(new Event('gradeup-auth-changed'));
async function request(action,payload={}){const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer synthetic-demo-only'},body:JSON.stringify({action,payload})});const body=await r.json();if(!r.ok)throw Object.assign(Error('Demo operation failed'),{code:'functions/'+body.error?.code});return body.result;}
async function refresh(){state=await request('getState');changed();return state;}
const ready=refresh();
window.GradeUpSecurity={enabled:true,user,get state(){return state;},ready:()=>ready,refresh,request,operationId:()=>crypto.randomUUID(),errorMessage:()=> 'Демонстрационная операция не подтверждена.',mayOpenAdmin:async()=>true,
 async mutate(action,payload,operationId=crypto.randomUUID()){const result=await request(action,{operationId,...payload});await refresh();return result;},
 publicProfiles:()=>fetch('/publicProfiles').then(r=>r.json()).then(x=>x.result),reviews:()=>fetch('/reviews').then(r=>r.json()).then(x=>x.result),reactions:async()=>[],
 login:async()=>{},logout:async()=>{},reset:async()=>{},endOwnSessions:async()=>{throw Error('Use isolated session test');}};
