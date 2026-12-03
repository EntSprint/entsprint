'use strict';
// Prints classifications, never matching lines or secret values.
const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const rows=cp.execFileSync('git',['rev-list','--objects','--all'],{cwd:root,encoding:'utf8'}).split('\n').map(x=>x.split(/ (.*)/s)).filter(([,file])=>/\.(?:json|html|[cm]?js|md|ya?ml|pem|env)$/.test(file||''));
const findings=[],patterns=[['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],['server-token',/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{60,})\b/],['legacy-admin-marker',/ADMIN_PASSWORD_HASH|ADMIN_PASSWORD\s*=/],['account-dump',/"salt"\s*:[\s\S]{0,300}"hash"\s*:|"hash"\s*:[\s\S]{0,300}"salt"\s*:/]];
let scanned=0;for(const [oid,file]of rows){const bytes=cp.execFileSync('git',['cat-file','-p',oid],{cwd:root,maxBuffer:8*1024*1024});if(bytes.length>4*1024*1024)continue;scanned++;for(const [kind,re]of patterns)if(re.test(bytes.toString('utf8')))findings.push({file,kind,object:oid});}
const backupCommits=cp.execFileSync('git',['log','--all','--format=%H','--','backup.json'],{cwd:root,encoding:'utf8'}).trim().split('\n');
for(const commit of backupCommits){try{const bytes=cp.execFileSync('git',['show',commit+':backup.json'],{cwd:root,stdio:['ignore','pipe','ignore']});if(bytes.length)findings.push({file:'backup.json',kind:'historical-user-dump',object:commit});}catch{}}
const report={scanned,findings,rewrittenHistory:false,limitations:'Markers in auditing scripts are self-references, not evidence of a credential. Pattern scan is not proof that every secret or personal datum was found.'};
fs.mkdirSync(path.join(root,'.private/reports'),{recursive:true});fs.writeFileSync(path.join(root,'.private/reports/history-audit.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({scanned,findings:findings.length,files:[...new Set(findings.map(x=>x.file))],rewrittenHistory:false}));
