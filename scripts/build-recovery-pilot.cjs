'use strict';
// Build an opt-in recovery entry point. The regular index/config stay unchanged.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const [sourceName,outName]=process.argv.slice(2);
if(!sourceName||!outName)throw Error('Usage: node scripts/build-recovery-pilot.cjs .private/staging-client-config.json .private/pilot-public');
const source=path.resolve(sourceName),out=path.resolve(outName),privateRoot=path.join(root,'.private')+path.sep;
if(!source.startsWith(privateRoot)||!out.startsWith(privateRoot))throw Error('Build inputs and output must stay private until reviewed');
const raw=JSON.parse(fs.readFileSync(source));
const config={cloudEnabled:false,secureBackendEnabled:true,firebase:Object.fromEntries(['projectId','appId','apiKey','authDomain','messagingSenderId'].map(key=>[key,raw.firebase[key]])),
 region:raw.region,backendUrl:raw.backendUrl,appCheckSiteKey:raw.appCheckSiteKey,emulator:false,registrationEnabled:false,usernameAuthEnabled:false};
if(config.firebase.projectId!=='entsprint-1ad47'||config.backendUrl!=='https://gradeup-api-staging.aslanihlasov244.workers.dev'||!config.appCheckSiteKey)throw Error('Approved staging identity is required');
fs.mkdirSync(path.join(out,'assets'),{recursive:true});
const configBytes=Buffer.from('window.ENTSPRINT_CONFIG = '+JSON.stringify(config)+';\n');
fs.writeFileSync(path.join(out,'recovery-config.js'),configBytes);
let bundle=fs.readFileSync(path.join(root,'assets/security-client.js'),'utf8').replaceAll('security-client.js.LEGAL.txt','security-pilot.js.LEGAL.txt');
fs.writeFileSync(path.join(out,'assets/security-pilot.js'),bundle);
fs.copyFileSync(path.join(root,'assets/security-client.js.LEGAL.txt'),path.join(out,'assets/security-pilot.js.LEGAL.txt'));
const sri=bytes=>'sha384-'+crypto.createHash('sha384').update(bytes).digest('base64');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8')
 .replace(/<title>[\s\S]*?<\/title>/,'<title>GradeUp - защищённый вход владельца</title>')
 .replace('<head>','<head>\n    <meta name="robots" content="noindex,nofollow">')
 .replace(/<script src="\.\/config.js"[^>]*><\/script>/,'<script src="./recovery-config.js" integrity="'+sri(configBytes)+'" crossorigin="anonymous"></script>')
 .replace(/<script src="\.\/assets\/security-client.js"[^>]*><\/script>/,'<script src="./assets/security-pilot.js" integrity="'+sri(Buffer.from(bundle))+'" crossorigin="anonymous"></script>');
if(!html.includes('src="./recovery-config.js"'))throw Error('Recovery configuration was not installed');
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(match[1]))new vm.Script(match[2]);
fs.writeFileSync(path.join(out,'recovery.html'),html);
console.log(JSON.stringify({recoveryPilotBuilt:true,registrationClosed:true,regularSiteChanged:false,files:4}));
