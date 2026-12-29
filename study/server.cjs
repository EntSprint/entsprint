'use strict';
const http=require('node:http'),fs=require('node:fs'),{DatabaseSync}=require('node:sqlite');
const {randomBytes,createHash}=require('node:crypto');
const token=()=>randomBytes(24).toString('hex'),digest=s=>createHash('sha256').update(s).digest('hex');
const admin=token(), port=Number(process.env.PORT||8791),host='127.0.0.1:'+port;
const db=new DatabaseSync(process.env.GU_TEST?':memory:':__dirname+'/classroom.sqlite');
db.exec(`
CREATE TABLE IF NOT EXISTS people(id INTEGER PRIMARY KEY, code TEXT UNIQUE, blocked INTEGER DEFAULT 0, tier TEXT DEFAULT 'FREE', until INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(id INTEGER, secret TEXT PRIMARY KEY, expires INTEGER);
CREATE TABLE IF NOT EXISTS answer(id INTEGER, task TEXT, correct INTEGER, stamp INTEGER, PRIMARY KEY(id,task));
CREATE TABLE IF NOT EXISTS journal(id INTEGER, stamp INTEGER, event TEXT, value TEXT);
CREATE TABLE IF NOT EXISTS purchases(id INTEGER, sku TEXT, cost INTEGER, PRIMARY KEY(id,sku));
CREATE TABLE IF NOT EXISTS orders(ref TEXT PRIMARY KEY, id INTEGER, tier TEXT, receipt TEXT UNIQUE, created INTEGER);
`);
const sql=(s,...p)=>db.prepare(s).run(...p),one=(s,...p)=>db.prepare(s).get(...p);
const bank=new Map([...require('./www/questions.json'),...require('./www/questions-history-nct.json')].map(q=>[q.id,q.correct]));
const day=86400000,offset=18000000;
function monday(now){let d=Math.floor((now+offset)/day);return (d-(d+3)%7)*day-offset}
const stats=id=>{
 const row=one('select id,blocked,tier,until from people where id=?',id);
 if(!row)throw Error();
 const correct=one('select coalesce(sum(correct),0) n from answer where id=?',id).n;
 const cost=one('select coalesce(sum(cost),0) n from purchases where id=?',id).n;
 return {...row,tier:row.until>Date.now()?row.tier:'FREE',xp:10*correct,coins:5*correct-cost,items:db.prepare('select sku from purchases where id=?').all(id).map(x=>x.sku)};
};
const log=(id,event,value='')=>sql('insert into journal values (?,?,?,?)',id,Date.now(),event,value);
let windowAt=0,count=0;
function api(data,key){
 const {action,id}=data,now=Date.now();
 if(key===admin){
  if(action==='issue'){
   const code=token();
   const uid=Number(sql('insert into people(code) values (?)',digest(code)).lastInsertRowid);
   log(uid,'invite');return {uid,code};
  }
  if(action==='renew'){
   if(stats(id).blocked)throw Error();
   const code=token();sql('update people set code=? where id=?',digest(code),id);
   sql('delete from sessions where id=?',id);log(id,'renew');return {id,code};
  }
  if(action==='list')return {users:db.prepare('select id from people limit 200').all().map(x=>stats(x.id)),orders:db.prepare('select ref,id,tier,created from orders where receipt is null').all(),log:db.prepare('select * from journal order by stamp desc limit 30').all()};
  if(action==='block'||action==='unblock'||action==='logoutAll'){
   stats(id);
   if(action!=='logoutAll')sql('update people set blocked=? where id=?',Number(action==='block'),id);
   sql('delete from sessions where id=?',id);log(id,action);return {ok:true}
  }
  if(action==='confirm'){
   const row=one('select * from orders where ref=? and receipt is null',data.ref);
   if(!row||!/^[a-zA-Z0-9-]{6,64}$/.test(data.receipt||''))throw Error();
   const u=stats(row.id);if(u.blocked||u.tier!=='FREE'&&u.tier!==row.tier)throw Error();
   const end=new Date(Math.max(now,u.until)),d=end.getUTCDate();end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+1);
   const last=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();end.setUTCDate(Math.min(last,d));
   sql('update orders set receipt=? where ref=?',data.receipt,row.ref);
   sql('update people set tier=?,until=? where id=?',row.tier,+end,row.id);log(row.id,'monthly',row.tier);return stats(row.id);
  }
  throw Error()
 }
 if(action==='login'){
  if(now-windowAt>60000){windowAt=now;count=0}if(++count>12)throw Error();
  const result=one('select id from people where code=? and blocked=0',digest(data.code||''));
  if(!result)throw Error();
  const session=token();sql('insert into sessions values(?,?,?)',result.id,digest(session),now+8*3600000);
  sql('update people set code=NULL where id=?',result.id);log(result.id,'login');return {session}
 }
 const login=one('select id from sessions where secret=? and expires>?',digest(key),now);
 if(!login)throw Error();
 const uid=login.id;if(stats(uid).blocked)throw Error();
 if(action==='logout'){sql('delete from sessions where secret=?',digest(key));return {ok:true}}
 if(action==='answer'){
  const {task,choice}=data;
  if(!bank.has(task)||!Number.isInteger(choice)||choice<0||choice>3)throw Error();
  const result=sql('insert into answer values(?,?,?,?) on conflict(id,task) do update set correct=1,stamp=excluded.stamp where answer.correct=0 and excluded.correct=1',uid,task,Number(bank.get(task)===choice),now);
  if(result.changes)log(uid,'attempt',String(task));
 }else if(action==='buy'){
  const cost=new Map([['canvas_blue',45],['boots_umber',90]]).get(data.sku);
  if(!cost||stats(uid).coins<cost)throw Error();
  sql('insert into purchases values(?,?,?)',uid,data.sku,cost);log(uid,'purchase',data.sku)
 }else if(action==='order'){
  if(!['PRO','ULTRA'].includes(data.tier))throw Error();
  const prev=one('select ref from orders where id=? and tier=? and receipt is null',uid,data.tier);if(prev)return prev;
  const ref=token().slice(0,16);sql('insert into orders values(?,?,?,NULL,?)',ref,uid,data.tier,now);log(uid,'order',data.tier);return {ref}
 }else if(action==='rating')return db.prepare('select people.id, sum(correct)*10 as xp from people join answer using(id) where blocked=0 and stamp>=? group by people.id order by xp desc, people.id limit 10').all(monday(now));
 else if(action!=='me')throw Error();
 return stats(uid)
}
const files=new Map(fs.readdirSync(__dirname+'/www',{recursive:true}).filter(f=>/^[a-z0-9_./\\-]+\.(html|js|css|webp|png|json)$/i.test(f)).map(f=>['/'+f.replaceAll('\\','/'),'www/'+f]));
files.set('/','www/index.html');files.set('/admin','admin.html');
http.createServer(async(req,res)=>{
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 if(req.headers.host!==host)return send(403,{});
 const path=req.url.split('?')[0];
 if(req.method==='GET'&&files.has(path)){
  const f=files.get(path);
  const mime={json:'application/json',css:'text/css',webmanifest:'application/manifest+json',html:'text/html',webp:'image/webp',js:'text/javascript',png:'image/png'}[f.split('.').pop()];
  res.writeHead(200,{'Content-Type':mime,'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
  return res.end(fs.readFileSync(__dirname+'/'+f))
 }
 if(req.url!=='/api'||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(403,{});
 try{
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2048)throw Error()}
  db.exec('BEGIN IMMEDIATE');const body=api(JSON.parse(raw),req.headers['x-session']||'');db.exec('COMMIT');send(200,body)
 }catch{if(db.isTransaction)db.exec('ROLLBACK');send(400,{error:'Действие недоступно'})}
}).listen(port,'127.0.0.1',()=>console.log('GradeUp http://'+host+'/admin\nOwner '+admin));
