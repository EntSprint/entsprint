'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),sharp=require('sharp');
const characters=['monkey','fox','wolf','leopard','owl'];
async function validate(manifestFile){
 const manifestPath=path.resolve(manifestFile),dir=path.dirname(manifestPath),m=JSON.parse(fs.readFileSync(manifestPath));
 if(fs.lstatSync(dir).isSymbolicLink())throw Error('Manifest directory cannot be a symbolic link');
 if(m.schema!==1||!characters.includes(m.character)||m.canvas?.width!==2048||m.canvas?.height!==2048||m.floor!==1920)throw Error('2048px registered master and floor 1920 required');
 const model=m.studio===1?await import('../avatar-studio/model.mjs'):null;
 if(model){
  const catalog=require('./avatar-studio-catalog.cjs').readCatalog();
  if(!Object.hasOwn(model.POSES,m.state)||!['outfit','pants','shoes','accessory'].every(group=>Object.hasOwn(catalog[group],m.wardrobe?.[group])))throw Error('Catalog wardrobe and reaction required');
 }
 const required=model?model.requiredLayerIds(m.character,m.wardrobe):['tail','torso','head','leg-left','leg-right','foot-left','foot-right','top','pants','shoe-left','shoe-right',...(m.character==='owl'?['wing-left','wing-right']:['arm-left','arm-right','hand-left','hand-right','sleeve-left','sleeve-right'])];
 if(!Array.isArray(m.layers)||new Set(m.layers.map(l=>l.id)).size!==m.layers.length||required.some(id=>!m.layers.some(l=>l.id===id)))throw Error('Independent anatomical and garment layers required');
 if(!['idle','correct','wrong','finish'].every(p=>m.poses?.[p]?.length))throw Error('Four individual pose definitions required');
 if(model&&m.poses[m.state].join('|')!==m.layers.map(l=>l.id).join('|'))throw Error('Reaction must match the reviewed layer stack');
 const hashes=[],checkedFiles=new Map();
 for(const l of m.layers){
  if(!Array.isArray(l.pivot)||l.pivot.length!==2||l.pivot.some(n=>!Number.isFinite(n)||n<0||n>2048)||!Number.isInteger(l.z))throw Error('Individual pivot and z-order required');
  if(l.parent&&!m.layers.some(p=>p.id===l.parent))throw Error('Unknown parent joint');
  if(l.parent===l.id)throw Error('Self parenting');
  const ancestors=new Set([l.id]);let current=l;
  while(current.parent){if(ancestors.has(current.parent))throw Error('Cyclic layer parenting');ancestors.add(current.parent);current=m.layers.find(p=>p.id===current.parent);}
  const file=path.resolve(dir,l.file||'');if(!file.startsWith(dir+path.sep))throw Error('Layer must stay in the reviewed asset directory');
  let pathCurrent=dir;
  for(const part of path.relative(dir,file).split(path.sep)){pathCurrent=path.join(pathCurrent,part);if(!fs.existsSync(pathCurrent)||fs.lstatSync(pathCurrent).isSymbolicLink())throw Error('Layer must stay in the reviewed asset directory');}
  const realDir=fs.realpathSync(dir),realFile=fs.realpathSync(file);if(!realFile.startsWith(realDir+path.sep))throw Error('Layer must stay in the reviewed asset directory');
  if(!checkedFiles.has(realFile)){
   const bytes=fs.readFileSync(file),meta=await sharp(bytes).metadata(),stats=await sharp(bytes).stats();
   if(meta.width!==2048||meta.height!==2048||!meta.hasAlpha||stats.channels[3]?.min!==0||stats.channels[3]?.max!==255)throw Error('Matching registered RGBA masters with clean alpha required');
   checkedFiles.set(realFile,createHash('sha256').update(bytes).digest('hex'));
  }
  hashes.push({id:l.id,sha256:checkedFiles.get(realFile)});
 }
 const {qa,...description}=m;
 const compositeSha256=qa?.reviewedCompositeSha256;
 if(!/^[a-f0-9]{64}$/.test(compositeSha256||''))throw Error('Reviewed transparent composite hash required');
 const digest=createHash('sha256').update(JSON.stringify({description,hashes,compositeSha256})).digest('hex');
 if(qa?.approved!==true||qa.reviewedDigest!==digest||!qa.light200||!qa.dark200||!qa.joinReview||!qa.originalityReview)throw Error('Current visual review on light/dark backgrounds, joins and originality is required');
 return{character:m.character,technicalChecks:true,visualApprovalRecorded:true,digest,layers:m.layers.length};
}
if(require.main===module)validate(process.argv[2]).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={validate};
