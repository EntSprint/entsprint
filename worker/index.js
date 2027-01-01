import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { createHash } from 'node:crypto';
import createService from '../functions/service.cjs';
import { documentStore } from './store.js';
import { identity, appIdentity } from './identity.js';
import { exchangeUsernameSession } from './username-auth.js';
import questionBank from 'gradeup:bank';
import paidBank from 'gradeup:paid-bank';
import { migrateAccount } from './migration.js';
import { exportStore, restoreStore } from './backup.js';

const statuses = {'invalid-argument':400,'unauthenticated':401,'permission-denied':403,'not-found':404,'already-exists':409,'resource-exhausted':429,'failed-precondition':412,'deadline-exceeded':408};
const response = (value,status=200,headers={}) => Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const apiBodyLimit = 32768;
async function readApiBody(request) {
    if (!request.body || Number(request.headers.get('Content-Length')) > apiBodyLimit) throw Error('Invalid body length');
    const reader = request.body.getReader();
    const decoder = new TextDecoder('utf-8', {fatal:true});
    let size = 0, text = '';
    try {
        for (;;) {
            const {done,value} = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > apiBodyLimit) throw Error('Invalid body length');
            text += decoder.decode(value,{stream:true});
        }
        return JSON.parse(text + decoder.decode());
    } finally {
        void reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}
export class GradeUpStore extends DurableObject {
    constructor(ctx,env) {
        super(ctx,env); this.db=documentStore(ctx.storage);
        this.budgets=new Map();
        ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS attestations (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    }
    async migrate(binding, mode) {
        const permit = createHash('sha256').update(JSON.stringify(binding)).digest('hex');
        if (permit !== this.env.MIGRATION_APPROVED_BINDING) throw Error('Migration binding is disabled');
        const outcome = await this.ctx.blockConcurrencyWhile(() => migrateAccount({ db: this.db, binding, mode,
            ownerUid: this.env.GRADEUP_OWNER_UID }).then(result => ({result}), error => ({error})));
        if (outcome.error) throw outcome.error;
        return outcome.result;
    }
    async backup(mode, archive) {
        if (this.env.BACKUP_OPERATOR_ENABLED !== 'true') throw Error('Backup operator is disabled');
        const outcome = await this.ctx.blockConcurrencyWhile(async () => {
            try {
                if (mode === 'export') return { result: exportStore(this.ctx.storage) };
                if (mode === 'restore') return { result: restoreStore(this.ctx.storage, archive, this.env.RESTORE_APPROVED_SNAPSHOT) };
                throw Error('Unknown backup operation');
            } catch (error) { return { error }; }
        });
        if (outcome.error) throw outcome.error;
        return outcome.result;
    }
    async fetch(request) {
        return this.ctx.blockConcurrencyWhile(async()=>{
            const input=await request.json();
            if (input.kind==='public') {
                const excluded=String(this.env.EXCLUDED_PUBLIC_UIDS||'').split(',').filter(Boolean);
                const rows=this.db.publicRows(input.projection).filter(row=>!excluded.includes(row.uid||row.userKey||row.key));
                return response({result:input.projection==='publicProfiles'?rows.map(row=>({...row,owner:row.uid===this.env.GRADEUP_OWNER_UID})):rows});
            }
            const {app}=input.identity;
            const now=Date.now(),sql=this.ctx.storage.sql;
            // Additional per-session traffic budget for students sharing a school IP.
            // The authoritative mutation limits remain in persistent account state.
            if (input.kind==='api') {
                const key=input.identity.decoded.uid;
                const previous=this.budgets.get(key);
                const budget=previous && previous.until>now ? previous : {until:now+60000,used:0};
                if (++budget.used>120) return response({error:{code:'resource-exhausted',message:'Slow down'}},429);
                if (this.budgets.size>=4096 && !previous) this.budgets.delete(this.budgets.keys().next().value);
                this.budgets.set(key,budget);
            }
            sql.exec('DELETE FROM attestations WHERE expires < ?',now);
            if ([...sql.exec('SELECT hash FROM attestations WHERE hash = ?',app.tokenHash)].length) return response({error:{code:'permission-denied',message:'App token already consumed'}},403);
            sql.exec('INSERT INTO attestations(hash,expires) VALUES (?,?)',app.tokenHash,app.expiresAt);
            if (input.kind === 'username') {
                try { return response({result:await exchangeUsernameSession(input.sessionToken,this.env)}); }
                catch { return response({error:{code:'unauthenticated',message:'Username session unavailable'}},401); }
            }
            const {token,decoded,account}=input.identity;
            const admins=String(this.env.ADMIN_UIDS||'').split(',').map(uid=>uid.trim()).filter(Boolean);
            const auth={
                async verifyIdToken(value){if(value!==token)throw Error('Token mismatch');return decoded;},
                async getUser(uid){if(uid!==decoded.uid)throw Error('Only current identity');let current={};try{current=JSON.parse(account.customAttributes||'{}');}catch{}return {customClaims:{admin:admins.includes(uid)&&current.admin===true}};}
            };
            const handler=createService({db:this.db,auth,paidBank,ownerUid:this.env.GRADEUP_OWNER_UID,adminUids:admins,
                arenaUids:String(this.env.ARENA_UIDS||'').split(',').map(s=>s.trim()).filter(Boolean),
                reservedMigrationUids:String(this.env.RESERVED_MIGRATION_UIDS||'').split(',').filter(Boolean),
                listUsers:this.db.listUsers,listAudit:this.db.listAudit,readBank:()=>questionBank});
            try{return response({result:await handler({auth:{uid:decoded.uid},app:{alreadyConsumed:false},rawRequest:{headers:{authorization:'Bearer '+token}},data:input.data})});}
            catch(error){const code=statuses[error.code]?error.code:'internal';return response({error:{code,message:code==='internal'?'Server operation failed':error.message}},statuses[code]||500);}
        });
    }
}
export class MigrationOperator extends WorkerEntrypoint {
    async backup(mode, archive) {
        const namespace = this.env.GRADEUP_STORE;
        return namespace.get(namespace.idFromName('gradeup-v1')).backup(mode, archive);
    }
    async migrate(binding, mode) {
        const namespace = this.env.GRADEUP_STORE;
        return namespace.get(namespace.idFromName('gradeup-v1')).migrate(binding, mode);
    }
}
export default {
    async fetch(request,env) {
        const origin=request.headers.get('Origin'),allowed=String(env.ALLOWED_ORIGINS||'').split(',');
        const headers={'Access-Control-Allow-Origin':origin&&allowed.includes(origin)?origin:'https://gradeup-ent.me','Vary':'Origin'};
        if(origin&&!allowed.includes(origin))return response({error:{code:'permission-denied',message:'Origin not allowed'}},403);
        if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,X-Firebase-AppCheck','Access-Control-Max-Age':'600'}});
        const url=new URL(request.url),store=env.GRADEUP_STORE.get(env.GRADEUP_STORE.idFromName('gradeup-v1'));
        if(request.method==='GET'&&url.pathname==='/health')return response({status:'staging',identityConfigured:!!(env.FIREBASE_API_KEY&&env.FIREBASE_APP_ID),verifiedContentReady:questionBank.length>=10,migrationSupported:true,migrationReady:!!env.MIGRATION_APPROVED_BINDING,backupSupported:true,paidTiers:Object.keys(paidBank)},200,headers);
        // Apply the edge budget before verification calls or Durable Object traffic.
        if (env.EDGE_LIMIT) {
            const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
            const {success} = await env.EDGE_LIMIT.limit({key:ip});
            if (!success) return response({error:{code:'resource-exhausted',message:'Please retry later'}},429,{...headers,'Retry-After':'60'});
        }
        let input;
        if(request.method==='GET'&&['/publicProfiles','/reviews','/reactions'].includes(url.pathname))input={kind:'public',projection:url.pathname.slice(1)};
        else if(request.method==='POST'&&['/api','/auth/username'].includes(url.pathname)){
            if (!env.FIREBASE_API_KEY||!env.FIREBASE_APP_ID) return response({error:{code:'failed-precondition',message:'Identity configuration unavailable'}},503,headers);
            if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return response({error:{code:'invalid-argument',message:'JSON required'}},400,headers);
            let data;try{data=await readApiBody(request);}catch{return response({error:{code:'invalid-argument',message:'Invalid request'}},400,headers);}
            if (url.pathname === '/auth/username') {
                if (env.USERNAME_AUTH_ENABLED !== 'true') return response({error:{code:'failed-precondition',message:'Username pilot is not configured'}},503,headers);
                if (!data || Object.keys(data).length !== 1 || typeof data.sessionToken !== 'string') return response({error:{code:'invalid-argument',message:'Provider proof required'}},400,headers);
                let app;try { app=await appIdentity(request,env); } catch { return response({error:{code:'unauthenticated',message:'App verification required'}},401,headers); }
                input={kind:'username',identity:{app},sessionToken:data.sessionToken};
            } else {
            let verified;try{verified=await identity(request,env);}catch{return response({error:{code:'unauthenticated',message:'Valid identity and app verification required'}},401,headers);}
            input={kind:'api',identity:verified,data};
            }
        }else return response({error:{code:'not-found',message:'Route not found'}},404,headers);
        try{const result=await store.fetch('https://internal/',{method:'POST',body:JSON.stringify(input)});return new Response(result.body,{status:result.status,headers:{...Object.fromEntries(result.headers),...headers}});}
        catch{return response({error:{code:'unavailable',message:'Server confirmation unavailable'}},503,headers);}
    }
};
