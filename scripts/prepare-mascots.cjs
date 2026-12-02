// Encode newly illustrated alpha masters. No upscaling or backdrop removal.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
(async()=>{
 const report=[];
 for(const animal of ['monkey','fox','wolf','leopard','owl']) {
  const source=path.join(root,'assets','mascots-hd',`${animal}.png`);
  const target=path.join(root,'assets','mascots-hd',`${animal}.webp`);
  const m=await sharp(source).metadata();const stats=await sharp(source).stats();
  if(!m.hasAlpha||stats.channels[3].min!==0)throw Error(`${animal}: missing true transparency`);
  await sharp(source).webp({quality:95,alphaQuality:100,effort:6,smartSubsample:true}).toFile(target);
  report.push({animal,width:m.width,height:m.height,hasAlpha:true,sourceBytes:fs.statSync(source).size,runtimeBytes:fs.statSync(target).size,source:`assets/mascots-hd/${animal}.png`,runtime:`assets/mascots-hd/${animal}.webp`});
 }
 fs.mkdirSync(path.join(root,'docs','design-review'),{recursive:true});
 fs.writeFileSync(path.join(root,'docs','design-review','graphics.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
