// Read-only audit. No network, Firebase SDK, or application startup.
const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const between = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const context = vm.createContext({ Intl, console });
vm.runInContext([
  between('const AVATAR_CATALOG =', 'const MASCOT_GARMENT_PATHS ='),
  between('const ITEM_PRICES =', 'function allowedAvatar('),
  between('function normalizeAvatar(', 'function renderMascotPortrait('),
  between('function allowedAvatar(', 'function walletStamp('),
  between('function escapeHtml(', 'function createAnswerSound('),
  between('function studyHTML(', 'function renderHistoryTracks('),
  between('function formatQuestionHTML(', 'function renderQuestion(')
].join('\n'), context);
const run = code => vm.runInContext(code, context);
const findings = [];
const check = (name, code) => { assert.ok(run(code), name); findings.push(name); };
check('Forged daily claims increase coins without completing questions', `gradeWallet({coinClaims:{'dailyLearn:2026-12-01':1,'dailyLearn:2026-12-02':2}}).coins === 90`);
check('Client grants unlock a paid character without spending coins', `gradeWallet({coinPurchases:{},avatarGrants:['wolf']}).ownedItems.includes('wolf') && gradeWallet({coinPurchases:{},avatarGrants:['wolf']}).coins === 50`);
check('Legacy avatar migration trusts a paid selected character', `gradeWallet({avatarConfig:{animal:'owl'}}).ownedItems.includes('owl')`);
check('Changing coins alone is rejected by wallet reconstruction', `gradeWallet({coins:999999}).coins === 50`);
check('Name and review HTML payloads are escaped', `!escapeHtml('<img src=x onerror=alert(1)>"').includes('<')`);
check('Question formatter escapes HTML payloads', `!formatQuestionHTML('<svg onload=alert(1)>').includes('<svg')`);
// Only inspect reachable Git objects. Report paths and categories, never values.
const git = args => cp.execFileSync('git', args, {cwd:root,maxBuffer:512*1024*1024});
const objects = git(['rev-list','--objects','--all']).toString().trim().split('\n')
  .map(line => { const i=line.indexOf(' '); return {oid:line.slice(0,i), file:line.slice(i+1)}; })
  .filter(x => /^[a-f0-9]{40}$/.test(x.oid) && /(?:\.(?:html?|[cm]?js|json|ya?ml|toml|ini|txt|md|pem|key)|(?:^|\/)\.env(?:\..*)?)$/i.test(x.file));
const unique = [...new Map(objects.map(x=>[x.oid,x])).values()];
const input = unique.map(x=>x.oid).join('\n')+'\n';
const blobs = cp.execFileSync('git',['cat-file','--batch'],{cwd:root,input,maxBuffer:512*1024*1024});
const patterns = {
  privateKey: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  githubToken: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/,
  awsAccessKey: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  googleServiceAccount: /"type"\s*:\s*"service_account"/,
  adminCredentialInComment: /ADMIN_PASSWORD_HASH[^\n]*SHA-256\(/,
  accountCredentialDump: /(?:\\?"salt\\?"[\s\S]{0,200}\\?"hash\\?")/
};
const matches = {};
let offset=0;
for (const object of unique) {
  const end = blobs.indexOf(10, offset);
  const header = blobs.subarray(offset,end).toString().split(' ');
  const size = Number(header[2]);
  const data = blobs.subarray(end+1,end+1+size).toString('utf8');
  offset=end+1+size+1;
  if (header[1] !== 'blob') continue;
  for (const [category,pattern] of Object.entries(patterns)) if(pattern.test(data)) {
    const item = matches[category] ||= {blobs:0,paths:new Set()};
    item.blobs++; item.paths.add(object.file);
  }
}
const summary = {commitCount:Number(git(['rev-list','--all','--count']).toString()),textBlobsScanned:unique.length,
  historyScope:'All commits reachable from local refs; excludes unreachable objects, remote-only refs, LFS content and provider secrets.',
  checks:findings,historyMatches:Object.fromEntries(Object.entries(matches).map(([k,v])=>[k,{blobs:v.blobs,paths:[...v.paths]}]))};
console.log(JSON.stringify(summary,null,2));
