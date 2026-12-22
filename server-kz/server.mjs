import http from 'node:http';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createIdentity } from './identity.mjs';
import { createKeycloakAdmin } from './keycloak-admin.mjs';
const require=createRequire(import.meta.url);
const { Pool }=require('pg');
const { documentStore }=require('./store.cjs');
const createService=require('../functions/service.cjs');
const { publicRanking, publicReview }=require('./publication.cjs');
const { dataAction }=require('./subject-data.cjs');
const { publicationAction }=require('./publication-controls.cjs');
const { renameLogin }=require('./identity-admin.cjs');
export function createApi({ pool, verify, ownerUid='', readBank=()=>[], paidBank={}, syntheticMode=false, demoPrices, keycloakAdmin=null }) {
  const db=documentStore(pool), buckets=new Map();
  return http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
    if(req.method==='GET'&&req.url==='/health')return send(200,{status:'local-prototype',productionReady:false});
    if(req.method==='GET'&&['/publicProfiles','/reviews','/reactions'].includes(req.url)){
      try { const kind=req.url.slice(1); const rows=await db.publicRows(kind);
        return send(200,{result:rows.map(row=>kind==='publicProfiles'?publicRanking(row):publicReview(row)).filter(Boolean)});
      }catch{return send(503,{error:{code:'unavailable'}});}
    }
    if(req.url!=='/api'||req.method!=='POST')return send(404,{error:{code:'not-found'}});
    // Same origin deployment: cross-origin requests, even from another site, fail closed.
    const origin=req.headers.origin;
    if(origin&&origin!==`http://${req.headers.host}`&&origin!==process.env.GRADEUP_PUBLIC_ORIGIN)return send(403,{error:{code:'permission-denied'}});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(400,{error:{code:'invalid-argument'}});
    try {
      let bytes=0,parts=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>32768)return send(413,{error:{code:'invalid-argument'}});parts.push(chunk);}
      const data=JSON.parse(Buffer.concat(parts));
      let identity;try { identity=await verify(req); }catch{return send(401,{error:{code:'unauthenticated'}});}
      const {decoded,token,role}=identity;
      const now=Date.now(), bucket=buckets.get(decoded.uid)||{at:now,count:0};
      if(now-bucket.at>60000){bucket.at=now;bucket.count=0;}
      if(++bucket.count>120)return send(429,{error:{code:'resource-exhausted'}});
      buckets.set(decoded.uid,bucket);
      if(buckets.size>5000)for(const [key,b]of buckets)if(now-b.at>60000)buckets.delete(key);
      if(data.action==='admin'&&role==='manager'&&!['list','inspect','subscription','audit'].includes(data.payload?.command))return send(403,{error:{code:'permission-denied'}});
      const auth={verifyIdToken:async value=>{if(value!==token)throw Error('Token mismatch');return decoded;},getUser:async uid=>{if(uid!==decoded.uid)throw Error('Identity mismatch');return{customClaims:{admin:decoded.admin===true}};}};
      const privileged=(await pool.query("SELECT uid FROM gradeup_identities WHERE role <> 'student'")).rows.map(row=>row.uid);
      const service=createService({db,auth,prices:syntheticMode?demoPrices:undefined,ownerUid,adminUids:privileged,listUsers:db.listUsers,searchUsers:db.searchUsers,listAudit:db.listAudit,readBank,paidBank,privacyMode:true});
      if(data.action==='identityAdmin'){
        if(!['owner','admin'].includes(role))return send(403,{error:{code:'permission-denied'}});
        const access=await service({auth:{uid:decoded.uid},rawRequest:{headers:{authorization:'Bearer '+token}},data:{action:'adminAccess',payload:{}}});
        if(!access.enabled||!access.recent)return send(403,{error:{code:'permission-denied'}});
        return send(200,{result:await renameLogin({pool,keycloakAdmin,issuer:decoded.iss,actorUid:decoded.uid,actorRole:role,actorSubject:decoded.sub,authTime:decoded.auth_time,payload:data.payload})});
      }
      if(['setPublication','moderateReview','deleteReview'].includes(data.action)){
        if(data.action==='moderateReview'&&!['owner','admin'].includes(role))return send(403,{error:{code:'permission-denied'}});
        await service({auth:{uid:decoded.uid},rawRequest:{headers:{authorization:'Bearer '+token}},data:{action:'getState',payload:{}}});
        return send(200,{result:await publicationAction(db,{...decoded,owner:decoded.uid===ownerUid},data.action,data.payload,{syntheticMode})});
      }
      // Data rights also require an active account and a non-revoked application session.
      if(['consent','exportData','requestDeletion','withdrawConsent'].includes(data.action)) {
        await service({auth:{uid:decoded.uid},rawRequest:{headers:{authorization:'Bearer '+token}},data:{action:'getState',payload:{}}});
        return send(200,{result:await dataAction(db,decoded,data.action,data.payload)});
      }
      const result=await service({auth:{uid:decoded.uid},rawRequest:{headers:{authorization:'Bearer '+token}},data});
      send(200,{result});
    }catch(error){const codes={'invalid-argument':400,'permission-denied':403,'unauthenticated':401,'not-found':404,'already-exists':409,'failed-precondition':412,'resource-exhausted':429};send(codes[error.code]||500,{error:{code:codes[error.code]?error.code:'internal'}});}
  });
}
if(process.argv[1]===new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1').replaceAll('/',process.platform==='win32'?'\\':'/')){
  if(!process.env.GRADEUP_KZ_DATABASE_URL||!process.env.GRADEUP_KZ_ISSUER||!process.env.GRADEUP_KZ_CLIENT_SECRET)throw Error('Private local configuration required');
  const pool=new Pool({connectionString:process.env.GRADEUP_KZ_DATABASE_URL});
  await pool.query(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const verify=createIdentity({issuer:process.env.GRADEUP_KZ_ISSUER,clientId:'gradeup-api',clientSecret:process.env.GRADEUP_KZ_CLIENT_SECRET,pool});
  const operatorClientId=process.env.GRADEUP_KZ_ADMIN_CLIENT_ID,operatorClientSecret=process.env.GRADEUP_KZ_ADMIN_CLIENT_SECRET;
  if(Boolean(operatorClientId)!==Boolean(operatorClientSecret))throw Error('Both Keycloak operator client variables are required');
  const keycloakAdmin=operatorClientId?createKeycloakAdmin({issuer:process.env.GRADEUP_KZ_ISSUER,clientId:operatorClientId,clientSecret:operatorClientSecret}):null;
  const api=createApi({pool,verify,ownerUid:process.env.GRADEUP_KZ_OWNER_UID||'',keycloakAdmin});
  api.listen(4180,'127.0.0.1',()=>console.log('Local API listening on 127.0.0.1:4180; no production cutover'));
}
