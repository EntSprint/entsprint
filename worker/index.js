import { DurableObject } from 'cloudflare:workers';
import createService from '../functions/service.cjs';
import { documentStore } from './store.js';
import { identity } from './identity.js';
import questionBank from 'gradeup:bank';

const statuses = {'invalid-argument':400,'unauthenticated':401,'permission-denied':403,'not-found':404,'already-exists':409,'resource-exhausted':429,'failed-precondition':412,'deadline-exceeded':408};
const response = (value,status=200,headers={}) => Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
export class GradeUpStore extends DurableObject {
    constructor(ctx,env) {
        super(ctx,env); this.db=documentStore(ctx.storage);
        ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS attestations (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    }
    async fetch(request) {
        return this.ctx.blockConcurrencyWhile(async()=>{
            const input=await request.json();
            if (input.kind==='public') {
                const excluded=String(this.env.EXCLUDED_PUBLIC_UIDS||'').split(',').filter(Boolean);
                return response({result:this.db.publicRows(input.projection).filter(row=>!excluded.includes(row.uid||row.userKey||row.key))});
            }
            const {token,decoded,account,app}=input.identity;
            const now=Date.now(),sql=this.ctx.storage.sql;
            sql.exec('DELETE FROM attestations WHERE expires < ?',now);
            if ([...sql.exec('SELECT hash FROM attestations WHERE hash = ?',app.tokenHash)].length) return response({error:{code:'permission-denied',message:'App token already consumed'}},403);
            sql.exec('INSERT INTO attestations(hash,expires) VALUES (?,?)',app.tokenHash,app.expiresAt);
            const admins=String(this.env.ADMIN_UIDS||'').split(',').filter(Boolean);
            const auth={
                async verifyIdToken(value){if(value!==token)throw Error('Token mismatch');return decoded;},
                async getUser(uid){if(uid!==decoded.uid)throw Error('Only current identity');let current={};try{current=JSON.parse(account.customAttributes||'{}');}catch{}return {customClaims:{admin:admins.includes(uid)&&current.admin===true}};}
            };
            const handler=createService({db:this.db,auth,ownerUid:this.env.GRADEUP_OWNER_UID,listUsers:this.db.listUsers,readBank:()=>questionBank});
            try{return response({result:await handler({auth:{uid:decoded.uid},app:{alreadyConsumed:false},rawRequest:{headers:{authorization:'Bearer '+token}},data:input.data})});}
            catch(error){const code=statuses[error.code]?error.code:'internal';return response({error:{code,message:code==='internal'?'Server operation failed':error.message}},statuses[code]||500);}
        });
    }
}
export default {
    async fetch(request,env) {
        const origin=request.headers.get('Origin'),allowed=String(env.ALLOWED_ORIGINS||'').split(',');
        const headers={'Access-Control-Allow-Origin':origin&&allowed.includes(origin)?origin:'https://gradeup-ent.me','Vary':'Origin'};
        if(origin&&!allowed.includes(origin))return response({error:{code:'permission-denied',message:'Origin not allowed'}},403);
        if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,X-Firebase-AppCheck','Access-Control-Max-Age':'600'}});
        const url=new URL(request.url),store=env.GRADEUP_STORE.get(env.GRADEUP_STORE.idFromName('gradeup-v1'));
        if(request.method==='GET'&&url.pathname==='/health')return response({status:'staging',identityConfigured:!!(env.FIREBASE_API_KEY&&env.FIREBASE_APP_ID),verifiedContentReady:questionBank.length>=10,migrationReady:false},200,headers);
        let input;
        if(request.method==='GET'&&['/publicProfiles','/reviews','/reactions'].includes(url.pathname))input={kind:'public',projection:url.pathname.slice(1)};
        else if(request.method==='POST'&&url.pathname==='/api'){
            if (!env.FIREBASE_API_KEY||!env.FIREBASE_APP_ID) return response({error:{code:'failed-precondition',message:'Identity configuration unavailable'}},503,headers);
            if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return response({error:{code:'invalid-argument',message:'JSON required'}},400,headers);
            let verified;try{verified=await identity(request,env);}catch{return response({error:{code:'unauthenticated',message:'Valid identity and app verification required'}},401,headers);}
            let data;try{const text=await request.text();if(text.length>32768)throw Error();data=JSON.parse(text);}catch{return response({error:{code:'invalid-argument',message:'Invalid request'}},400,headers);}
            input={kind:'api',identity:verified,data};
        }else return response({error:{code:'not-found',message:'Route not found'}},404,headers);
        try{const result=await store.fetch('https://internal/',{method:'POST',body:JSON.stringify(input)});return new Response(result.body,{status:result.status,headers:{...Object.fromEntries(result.headers),...headers}});}
        catch{return response({error:{code:'unavailable',message:'Server confirmation unavailable'}},503,headers);}
    }
};
