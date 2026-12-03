'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const files=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(n=>/^assets\//.test(n)||/^questions.*\.json$|\.(?:mp3|pptx|docx|pdf)$/i.test(n));
const materials=files.map(file=>({file,sha256:createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),provenanceStatus:/security.*LEGAL/.test(file)?'bundled-license-notice':/mascot|favicon|logo|icon-|og-preview/.test(file)?'project-asset-rights-review-required':'source-and-permission-review-required',permissionEvidence:null}));
fs.writeFileSync(path.join(root,'docs/materials-inventory.json'),JSON.stringify({generatedAt:'2026-12-03',materials},null,2)+'\n');
const packages=[];for(const file of ['package-lock.json','functions/package-lock.json']){const lock=JSON.parse(fs.readFileSync(path.join(root,file)));for(const [location,record]of Object.entries(lock.packages||{})){if(!location)continue;packages.push({name:record.name||location.split('node_modules/').at(-1),version:record.version,license:record.license||'UNSPECIFIED',scope:file});}}
fs.writeFileSync(path.join(root,'docs/dependency-licenses.json'),JSON.stringify({generatedAt:'2026-12-03',packages},null,2)+'\n');
console.log(JSON.stringify({materials:materials.length,packages:packages.length,unspecifiedLicenses:packages.filter(p=>p.license==='UNSPECIFIED').length,rightsConfirmed:false}));
