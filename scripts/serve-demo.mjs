import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { createApi } from '../server-kz/server.mjs';
const require=createRequire(import.meta.url),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {documentStore}=require('../server-kz/store.cjs'),{freshUser,publicProfile}=require('../functions/domain.cjs');
const accounts = {
 free: { uid: 'synthetic-demo-student-1', name: 'Демо-ученик FREE', tier: 'free' },
 pro: { uid: 'synthetic-demo-student-2', name: 'Демо-ученик PRO', tier: 'pro' },
 ultra: { uid: 'synthetic-demo-student-3', name: 'Демо-ученик ULTRA', tier: 'ultra' },
 owner: { uid: 'synthetic-demo-owner', name: 'Демо-владелец', tier: 'free' }
};
const duration = 4 * 60 * 60 * 1000;

function makeQuestions(prefix, count, options) {
 return Array.from({ length: count }, (_, i) => {
  const correct = i % options.length;
  return { id: prefix + i, q: `Синтетическое задание ${i + 1}. Выберите «${options[correct]}».`, options, correct };
 });
}

export async function createDemo({ presentation = false, avatarPacks = [], factoryPreview = false } = {}){
 const studioReview = !presentation && avatarPacks.length ? require('./avatar-studio-review.cjs') : null;
 const studioPacks = studioReview ? avatarPacks.map(id => studioReview.readRuntimePack(id)) : [];
 const pg=new PGlite();await pg.exec(fs.readFileSync(path.join(root,'server-kz/schema.sql'),'utf8'));
 let tail=Promise.resolve();
 const pool={query:(...args)=>pg.query(...args),async connect(){const previous=tail;let release;tail=new Promise(resolve=>{release=resolve;});await previous;return{query:(...args)=>pg.query(...args),release};}};
 const db=documentStore(pool),now=Date.now();
 const history = makeQuestions('synthetic_demo_history_', 60, ['Круг', 'Квадрат', 'Треугольник', 'Ромб']);
 const math = makeQuestions('synthetic_demo_math_', 60, ['1', '2', '3', '4']);
 const program = makeQuestions('synthetic_demo_program_', 10, ['Красный', 'Синий', 'Жёлтый', 'Зелёный']);
 const bank = [...history, ...math];
 const paidBank = {
  pro: makeQuestions('paid_demo_pro_', 10, ['Север', 'Юг', 'Запад', 'Восток']),
  ultra: makeQuestions('paid_demo_ultra_', 10, ['Зима', 'Весна', 'Лето', 'Осень'])
 };
 await db.runTransaction(async tx=>{
  for (const [i, [key, account]] of Object.entries(accounts).entries()) {
   const user = freshUser(account.uid, now);
   user.profile.fullName = account.name;
   user.profile.branch = 'Синтетические данные';
   user.username = 'demo-' + key;
   user.wallet.coins = 250;
   user.progress.learned = history.slice(0, [5, 8, 9, 8][i]).map(question => question.id);
   user.progress.timeSeconds = 300 + i * 60;
   user.progress.bestScore = 70 + i * 5;
   user.publication = { leaderboard: true, alias: account.name };
   if (account.tier !== 'free') user.subscriptions = { paid: { tier: account.tier, expiresAt: null } };
   tx.create(db.doc('users/' + account.uid), user);
   tx.create(db.doc('publicProfiles/' + account.uid), { ...publicProfile(user, key === 'owner'), publication: user.publication });
  }
  tx.create(db.doc('reviews/synthetic-demo-student-1'),{key:'synthetic-demo-student-1',rating:5,text:'Это демонстрационный отзыв на синтетических данных.',date:new Date(now).toISOString(),moderation:'approved',publication:{review:true,alias:accounts.free.name}});
 });
 const sessions = new Map();
 const verify = async req => {
  const token = req.headers.authorization?.slice(7);
  const session = req.headers.authorization?.startsWith('Bearer ') && sessions.get(token);
  if (!session || session.expires <= Date.now()) throw Error('Demo identity required');
  return { token, role: session.role, decoded: session.claims };
 };
 const {prices:demoPrices}=require('./factory-prices.cjs');
 const api=createApi({pool,verify,demoPrices,ownerUid:accounts.owner.uid,readBank:()=>bank,paidBank,syntheticMode:true});
 const bundle=require('esbuild').buildSync({entryPoints:[path.join(root,'scripts/demo-client.js')],bundle:true,minify:true,write:false}).outputFiles[0].contents;
 const sri='sha384-'+crypto.createHash('sha384').update(bundle).digest('base64');
 const config='window.ENTSPRINT_CONFIG='+JSON.stringify({cloudEnabled:false,secureBackendEnabled:true,registrationEnabled:false,demoMode:true,presentationMode:presentation})+';';
 const configSri='sha384-'+crypto.createHash('sha384').update(config).digest('base64');
 // The demo substitutes local avatar prices in the inline catalog script.
 const catalogHash = document => {
  const script = [...document.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('const AVATAR_CATALOG ='));
  if (!script) throw Error('Missing avatar catalog script');
  return 'sha256-'+crypto.createHash('sha256').update(script[1].replace(/\r\n/g,'\n')).digest('base64');
 };
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
 let html=source.replace('<head>','<head><meta name="robots" content="noindex,nofollow">')
  .replace(/(<script src="\.\/config.js" integrity=")[^"]+/, '$1'+configSri)
  .replace(/(<script src="\.\/assets\/security-client.js" integrity=")[^"]+/, '$1'+sri)
  .replace(/^\s*<link [^>]*https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\r?$/gm, '')
  .replace('<body','<body data-demo="synthetic"')
  .replace('<div class="header-actions">','<div class="header-actions"><span class="demo-label">Beta · Демо</span>')
  .replace('<h2 id="welcomeTitle">Добро пожаловать!</h2>', '<h2 id="welcomeTitle">GradeUp Beta</h2>')
  .replace('class="history-track-title">Проходной балл', 'class="history-track-title">Тренировочная программа')
  .replace('Этот сайт создан, чтобы закреплять пройденный материал','Локальная демонстрация с тестовыми профилями и заданиями. Серверный прогресс сбрасывается после перезапуска.')
  .replace(/<h3 class="creator-author-name">[^<]*<\/h3>/, '<h3 class="creator-author-name">GradeUp Beta</h3>')
  .replace(/<span class="creator-badge">[^<]*<\/span>/, '')
  .replace(/<a [^>]*class="creator-telegram-btn-new"[^>]*>[\s\S]*?<\/a>/, '')
  .replace(/<select id="branchSelect">[\s\S]*?<\/select>/, '<select id="branchSelect"><option value="">Регистрация закрыта</option></select>');
 html=html.replace(/const AVATAR_CATALOG = \{[\s\S]*?\n        \};/,block=>
  block.replace(/(\w+)(: \{ name: "[^"]+", price: )\d+/g,(line,id,prefix)=>
   Object.hasOwn(demoPrices,id)?id+prefix+demoPrices[id]:line));
 html=html.replace(catalogHash(source), catalogHash(html));
 if (studioReview) html = studioReview.adaptRuntimeHtml(html, studioPacks);
 if (factoryPreview) html = html.replace('</body>', '<script type="module" src="/factory-preview.mjs"></script></body>');
 const server=http.createServer((req,res)=>{
  if(!/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host||''))return res.writeHead(403).end();
  const url=new URL(req.url,'http://127.0.0.1');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy', "connect-src 'self'; font-src 'self'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'");
  if (url.pathname.startsWith('/demo-session/')) {
   if (req.method !== 'POST' || req.headers.origin !== 'http://' + req.headers.host) return res.writeHead(403).end();
   const key = url.pathname.slice('/demo-session/'.length);
   if (key === 'logout') {
    if (req.headers.authorization?.startsWith('Bearer ')) sessions.delete(req.headers.authorization.slice(7));
    return res.writeHead(204).end();
   }
   if (!Object.hasOwn(accounts, key)) return res.writeHead(404).end();
   const at = Date.now();
   for (const [token, session] of sessions) if (session.expires <= at) sessions.delete(token);
   if (sessions.size >= 512) return res.writeHead(429).end();
   const token = crypto.randomBytes(32).toString('base64url');
   const uid = accounts[key].uid;
   sessions.set(token, {
    role: key === 'owner' ? 'owner' : 'student',
    claims: { uid, auth_time: Math.floor(at / 1000), email_verified: true, admin: key === 'owner' },
    expires: at + duration
   });
   return res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify({ token, uid }));
  }
  if(['/api','/publicProfiles','/reviews','/reactions','/health'].includes(url.pathname))return api.emit('request',req,res);
  if(['/questions.json','/questions-history-nct.json'].includes(url.pathname)){
    res.setHeader('Content-Type','application/json; charset=utf-8');
    const forLesson = (questions, subject) => questions.map((question, i) => ({
     ...question, subject, lesson: i < 30 ? 'Урок 1' : 'Урок 2', source: 'synthetic-demo-only'
    }));
    return res.end(JSON.stringify(url.pathname==='/questions-history-nct.json'?program.map(question=>({
     ...question, subject: 'История Казахстана', lesson: 'Тренировочная программа', nctLevel: 1, source: 'synthetic-demo-only'
    })):[
     ...forLesson(history, 'История Казахстана'), ...forLesson(math, 'Мат. грамотность')
    ]));
  }
  res.setHeader('Cache-Control','no-store');
  if(url.pathname==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end(config);}
  if(url.pathname==='/assets/security-client.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle);}
  const studio = /^\/studio-avatar\/([a-f0-9-]{36})\/(idle|correct|wrong|finish)\.webp$/.exec(url.pathname);
  if (studio) {
   const bytes = studioPacks.find(pack => pack.id === studio[1])?.files[studio[2]];
   if (!bytes) return res.writeHead(404).end();
   return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(bytes);
  }
  if(url.pathname==='/'||url.pathname==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
  if (presentation && /^\/assets\/[a-zA-Z0-9_./-]+\.(?:png|webp|avif|jpe?g|svg)$/.test(url.pathname)) {
   res.setHeader('Content-Type','image/svg+xml');
   return res.end(url.pathname === '/assets/logo.png'
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 56"><text x="80" y="38" text-anchor="middle" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="34" font-weight="700">GradeUp</text></svg>'
    : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="34" fill="#2563eb"/><path d="m50 25 7 18 19 7-19 7-7 18-7-18-19-7 19-7z" fill="#f8fafc"/></svg>');
  }
  if (presentation && url.pathname.endsWith('.mp3')) return res.writeHead(404).end();
  const relative=url.pathname.slice(1);
  if(!/^(assets\/[a-zA-Z0-9_./-]+\.(?:png|webp|avif|jpe?g|svg|css|woff2)|assets\/mascot-motion\.js|(?:privacy|terms|consent|cookies|about)\.html|manifest\.json|(?:correct|wrong)-answer\.mp3)$/.test(relative))return res.writeHead(404).end();
  const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.css':'text/css','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 return{server,close:async()=>{server.close();await pg.close();}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const demo=await createDemo({presentation:process.argv.includes('--presentation'),avatarPacks:process.argv.filter(arg=>arg.startsWith('--avatar-pack=')).map(arg=>arg.slice('--avatar-pack='.length))});demo.server.listen(4173,'127.0.0.1',()=>console.log('Synthetic demo: http://127.0.0.1:4173. Real services are not connected.'));}
