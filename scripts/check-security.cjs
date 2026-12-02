const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for(const script of scripts.filter(m=>! /\bsrc\s*=/.test(m[1]))){
 cp.execFileSync(process.execPath,['--check'],{input:script[2]});
 const hash=crypto.createHash('sha256').update(script[2]).digest('base64');assert.ok(html.includes("'sha256-"+hash+"'"),'CSP hash must match exact script bytes');
}
for(const file of ['functions/index.cjs','functions/service.cjs','functions/domain.cjs','functions/catalog.cjs','functions/paid-bank.cjs','scripts/security-client.js','scripts/migrate-worker-account.cjs','worker/index.js','worker/identity.js','worker/migration.js','worker/store.js','config.js'])cp.execFileSync(process.execPath,['--check',file],{cwd:root});
assert.ok(!/ADMIN_PASSWORD_HASH|cloudAccountsUrl|firebasejs\/10|method:\s*"PATCH"|\/accounts_v2\?/.test(html),'Legacy cloud mutation and admin secret are removed');
assert.ok(!fs.existsSync(path.join(root,'backup.json')),'Public account dump removed after backup');
const configContext={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'config.js'),'utf8'),configContext);assert.equal(configContext.window.ENTSPRINT_CONFIG.secureBackendEnabled,false);
const integrity=/src="\.\/assets\/security-client\.js" integrity="(sha384-[^"]+)"/.exec(html)?.[1];
assert.equal(integrity,'sha384-'+crypto.createHash('sha384').update(fs.readFileSync(path.join(root,'assets/security-client.js'))).digest('base64'));
const motionIntegrity=/src="\.\/assets\/mascot-motion\.js" integrity="(sha384-[^"]+)"/.exec(html)?.[1];
assert.equal(motionIntegrity,'sha384-'+crypto.createHash('sha384').update(fs.readFileSync(path.join(root,'assets/mascot-motion.js'))).digest('base64'));
cp.execFileSync(process.execPath,['--check',path.join(root,'assets/mascot-motion.js')]);
const extract=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const context=vm.createContext({URL});vm.runInContext(extract('function safeSocialUrl(','function getProfile()'),context);
for(const value of ['javascript:alert(1)','https://instagram.com.evil.test/a','http://instagram.com/a','https://instagram.com@evil.test/a','https://instagram.com:4430/a']){context.value=value;assert.equal(vm.runInContext('safeSocialUrl(value,"instagram")',context),'');}
context.value='@gradeup';assert.equal(vm.runInContext('safeSocialUrl(value,"instagram")',context),'https://instagram.com/gradeup');
vm.runInContext(extract('function safeReview(','async function loadFeedback()'),context);
for(const rating of [-1,1e100,NaN,{},'5']){context.value=rating;assert.equal(vm.runInContext('safeReview({rating:value}).rating',context),0);}
// Validate all author-added text. Third-party legal notices retain their licensing text.
const diff=cp.execFileSync('git',['diff','--unified=0','--','index.html','config.js','scripts','functions','firestore.rules'],{cwd:root,encoding:'utf8',maxBuffer:8e6}).split('\n').filter(line=>line.startsWith('+')&&!line.startsWith('+++')).join('\n');
assert.ok(!/[\u2013\u2014]/u.test(diff),'Use short hyphens');
const declarations=extract('const AVATAR_CATALOG =','const MASCOT_GARMENT_PATHS =');
const catalogContext=vm.createContext({});vm.runInContext(declarations+';globalThis.catalog=AVATAR_CATALOG;',catalogContext);
assert.deepEqual(JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(catalogContext.catalog).map(([category,items])=>[category,Object.fromEntries(Object.entries(items).map(([item,meta])=>[item,meta.price]))])))),require('../functions/catalog.cjs').categories,'Server prices and identifiers must match visuals');
console.log(JSON.stringify({inlineSyntax:true,cspHashes:true,localSdkIntegrity:true,legacyCloudDisabled:true,publicDumpRemoved:true,serverCatalogMatches:true,socialLinksAndRatings:true}));
