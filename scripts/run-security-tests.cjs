// Reproducible isolated runner. No Firebase login or real project ID is accepted.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const env={...process.env,NO_UPDATE_NOTIFIER:'1',FIREBASE_CLI_DISABLE_TELEMETRY:'1',CI:'true',GCLOUD_PROJECT:'demo-gradeup-security',FUNCTIONS_DISCOVERY_TIMEOUT:'60'};
env.GRADEUP_OWNER_UID = 'synthetic-browser-owner';
env.GRADEUP_EMULATOR_PAID_BANK = JSON.stringify({ultra:Array.from({length:12}, (_, index) => ({
  id:`paid_demo_${index}`, q:`Synthetic private exercise ${index}`, options:['A','B','C','D'], correct:index%4
}))});
const toolDir=path.join(root,'.tools');
env.XDG_CONFIG_HOME=path.join(toolDir,'config');
fs.mkdirSync(env.XDG_CONFIG_HOME,{recursive:true});
const javaRoot=path.join(toolDir,'java');
if(!env.JAVA_HOME&&fs.existsSync(javaRoot))env.JAVA_HOME=path.join(javaRoot,fs.readdirSync(javaRoot).find(name=>name.startsWith('jdk-'))||'');
const nodeRoot=path.join(toolDir,'node');
const nodeDir=fs.existsSync(nodeRoot)?path.join(nodeRoot,fs.readdirSync(nodeRoot).find(name=>name.startsWith('node-v22.'))||''):path.dirname(process.execPath);
env.PATH=[nodeDir,env.JAVA_HOME?path.join(env.JAVA_HOME,'bin'):'',env.PATH].filter(Boolean).join(path.delimiter);
const runtime=fs.existsSync(path.join(nodeDir,'node.exe'))?path.join(nodeDir,'node.exe'):process.execPath;
const privateBank=path.join(root,'functions/questions.private.json');
if(fs.existsSync(privateBank)){
  const existing=JSON.parse(fs.readFileSync(privateBank,'utf8'));
  if(!Array.isArray(existing)||existing.some(q=>!/^synthetic_\d+$/.test(q.id)))throw Error('Refusing to replace a non-test private bank');
}
fs.writeFileSync(privateBank,JSON.stringify(Array.from({length:120},(_,i)=>({id:'synthetic_'+i,q:'Synthetic question '+i,options:['A','B','C','D'],correct:i%4}))));
console.log('Test runtime: '+cp.execFileSync(runtime,['--version'],{encoding:'utf8'}).trim());
const result=cp.spawnSync(runtime,[path.join(root,'node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:exec','--project','demo-gradeup-security','--only','auth,firestore,functions','node --test tests/security.test.cjs'],{cwd:root,env,stdio:'inherit'});
process.exitCode=result.status??1;
