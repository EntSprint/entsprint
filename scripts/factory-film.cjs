'use strict';
// Offline proof sheet or motion loop. No queue writes or approvals.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {browser,rigPath,files}=require('./factory-quality.cjs');
const {buildActor}=require('./factory-art.cjs');
const {buildItems}=require('./factory-clothes.cjs');
const sharp=require('sharp');
async function film(out,ids='abu',motions='wave',prompt='',reference) {
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gradeup-film-'));
  const b=await browser();
  try {
    const page=await b.newPage();
    await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[rigPath],bundle:true,format:'iife',globalName:'Rig',write:false}).outputFiles[0].text});
    for(const id of ids.split(',')){
      const dir=path.join(tmp,id);
      const actor=await buildActor({id,dir,prompt,image:reference});
      actor.items=prompt?await buildItems({actor,prompt,dir}):[];
      const data=Object.fromEntries(files(actor).map(f=>[f,fs.readFileSync(path.join(dir,f),'base64')]));
      await page.evaluate(async ({actor,data})=>{
        const images={};
        for(const [key,bytes] of Object.entries(data)){
          const im=images[key]=new Image();
          im.src='data:image/png;base64,'+bytes;
          await im.decode();
        }
        (window.cast??=[]).push({actor,images});
      },{actor,data});
    }
    const frames=[];
    for(let i=0;i<80;i++){
      const png=await page.evaluate(({i,motions})=>{
        const size=cast.length===1?400:256;
        const c=document.createElement('canvas'), tile=document.createElement('canvas');
        tile.width=tile.height=size;
        c.width=size*cast.length;c.height=size*motions.length;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#eff4ff';ctx.fillRect(0,0,c.width,c.height);
        motions.forEach((motion,y)=>cast.forEach(({actor,images},x)=>{
          Rig.draw(tile.getContext('2d'),actor,images,motion,i/20,actor.items);
          ctx.drawImage(tile,x*size,y*size);
        }));
        return c.toDataURL().split(',')[1];
      },{i,motions:motions.split(',')});
      frames.push(Buffer.from(png,'base64'));
    }
    await sharp(frames,{join:{animated:true}}).gif({delay:frames.map(()=>50),loop:0,effort:3}).toFile(out);
  } finally {await b.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
film(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
