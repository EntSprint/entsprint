// Build an explicit Pages artifact. Never upload the repository root as the site.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
fs.mkdirSync(out,{recursive:true});
// Refuse a reused output directory containing unexpected files rather than deleting it.
const allowed=['index.html','config.js','CNAME','manifest.json','questions.json','questions-history-nct.json','correct-answer.mp3','wrong-answer.mp3','assets','artifact-manifest.json',
...['privacy.html','terms.html','consent.html','cookies.html','about.html','404.html','robots.txt','sitemap.xml'].filter(file=>fs.existsSync(path.join(root,file))),
...['recovery.html','recovery-config.js'].filter(file=>fs.existsSync(path.join(root,file)))];
for(const name of fs.readdirSync(out))if(!allowed.includes(name))throw Error('Unexpected dist file: '+name);
for(const name of allowed.filter(n=>n!=='artifact-manifest.json'))fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
const manifest={};
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isSymbolicLink())throw Error('Symlink in artifact');if(item.isDirectory())walk(file);else if(item.name!=='artifact-manifest.json'){const relative=path.relative(out,file).replaceAll('\\','/');if(/backup|\.private|\.rules|\.cjs|\.env|service.account|firebase-adminsdk|\.(?:pem|p12|key)$/i.test(relative))throw Error('Private file in artifact');if(relative.startsWith('assets/')&&!/\.(?:png|webp|avif|jpg|jpeg|svg|js|txt|css|woff2|mp3)$/i.test(relative))throw Error('Unapproved asset type');manifest[relative]=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}}
walk(out);fs.writeFileSync(path.join(out,'artifact-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Local artifact prepared: '+Object.keys(manifest).length+' files. No deployment performed.');
