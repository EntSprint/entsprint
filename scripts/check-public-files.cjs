// Inspect proposed Git inputs without staging, printing secrets or reading history values.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(process.argv[2] || path.join(__dirname,'..'));
const files=[...new Set(cp.execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean))];
const findings=[];
const patterns=[['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],['GitHub-token',/\bgh[pousr]_[A-Za-z0-9]{30,}\b/],['GitHub-fine-grained-token',/github_pat_[A-Za-z0-9_]{60,}/],['service-account-key',/"private_key"\s*:\s*"[^"\n]+/],['legacy-admin-password',/ADMIN_(?:PASSWORD|SECRET)\s*=\s*["'][^"'\n]{4,}["']/]];
let scanned=0;
for(const name of files){
 const file=path.join(root,name);if(!fs.existsSync(file)||!fs.statSync(file).isFile())continue;
 if(/(^|\/)(\.private|\.tools|node_modules|\.secrets)(\/|$)|(^|\/)\.env(?:\.|$)|(^|\/)backup\.json$|\.(pem|p12)$/.test(name))findings.push({file:name,kind:'private-file-path'});
 if(!/\.(?:html|js|cjs|mjs|jsonc?|md|ya?ml|rules|txt|css|sql|ps1)$/.test(name))continue;
 const content=fs.readFileSync(file,'utf8');scanned++;
 for(const [kind,pattern]of patterns)if(pattern.test(content))findings.push({file:name,kind});
 if(name.endsWith('.json')){try{const json=JSON.parse(content);if(Array.isArray(json)&&json.some(x=>x&&typeof x==='object'&&x.fullName&&(x.hash||x.salt)))findings.push({file:name,kind:'account-dump'});}catch{}}
}
console.log(JSON.stringify({scannedFiles:scanned,findings}));
if(findings.length)process.exitCode=1;
