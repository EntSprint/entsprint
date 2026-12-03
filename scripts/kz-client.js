import Keycloak from 'keycloak-js';
// Isolated local build only. Tokens remain in memory, never localStorage.
const config=window.ENTSPRINT_CONFIG;
const keycloak=new Keycloak({url:config.keycloakUrl,realm:config.keycloakRealm,clientId:'gradeup-web'});
let state=null;
const changed=()=>window.dispatchEvent(new Event('gradeup-auth-changed'));
async function request(action,payload={}){
 if(!keycloak.authenticated)throw Error('Authentication required');
 await keycloak.updateToken(30);
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+keycloak.token},body:JSON.stringify({action,payload})});
 const body=await r.json();if(!r.ok)throw Object.assign(Error('Server confirmation failed'),{code:'functions/'+body.error?.code});return body.result;
}
async function refresh(){state=await request('getState');changed();return state;}
const ready=keycloak.init({checkLoginIframe:false,pkceMethod:'S256',flow:'standard',responseMode:'fragment'}).then(async authenticated=>{
 if(authenticated){state=await request('bootstrap');await refresh();}
});
window.GradeUpSecurity={enabled:true,get user(){return state?{uid:state.uid,email:keycloak.tokenParsed?.email,emailVerified:keycloak.tokenParsed?.email_verified===true}:null;},get state(){return state;},ready:()=>ready,refresh,request,
 errorMessage:()=> 'Операция не подтверждена. Проверьте вход и повторите.',operationId:()=>crypto.randomUUID(),
 login:()=>keycloak.login({redirectUri:location.origin+location.pathname}),
 register:()=>{throw Error('Registration remains closed');},
 reset:()=>keycloak.login({action:'UPDATE_PASSWORD'}),
 logout:()=>{state=null;changed();return keycloak.logout({redirectUri:location.origin+location.pathname});},
 async endOwnSessions(){await request('endOwnSessions',{operationId:crypto.randomUUID()});state=null;changed();await keycloak.logout({redirectUri:location.origin+location.pathname});},
 async mutate(action,payload,operationId=crypto.randomUUID()){const result=await request(action,{operationId,...payload});await refresh();return result;},
 async mayOpenAdmin(){return(await request('adminAccess')).enabled;},
 publicProfiles:()=>fetch('/publicProfiles').then(r=>r.json()).then(v=>v.result),
 reviews:()=>fetch('/reviews').then(r=>r.json()).then(v=>v.result),reactions:async()=>[]};
