'use strict';
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const {buildActor}=require('./factory-art.cjs');
const {digest}=require('./factory-quality.cjs');
const ids=['abu','nick','akela','diego','buklya'];
const groups=['outfit','pants','shoes','accessory'];
const catalog=require('./avatar-studio-catalog.cjs').readCatalog();
function validate(edits){
    const object=v=>v&&Object.getPrototypeOf(v)===Object.prototype;
    if(!object(edits))throw Error("Формат");
    for(const [id,parts] of Object.entries(edits)){
        if(!object(parts)||!ids.includes(id)) throw Error('ID');
        for(const [key,part] of Object.entries(parts)){
            if(key==='emotion' && ['auto','smile','calm','eyes'].includes(part))continue;
            if(!object(part)||!/^(head|torso|tail|clothing|(?:arm|wing|hand|leg|foot)-(?:left|right))$/.test(key))throw Error('Слой');
            for(const [axis,v] of Object.entries(part)){
                if(!['dx','dy','angle'].includes(axis)||!Number.isFinite(v)||Math.abs(v)>8)throw Error('Смещение');
            }
        }
    }
}
async function atlas(stage,species,layers){
    const inputs=[];
    let left=0,top=0,row=0;
    for(const l of [...layers].sort((a,b)=>b.h-a.h)){
        if(left+l.w>1024){top+=row+4;left=row=0;}
        inputs.push({input:path.join(stage,l.src),left,top});
        l.left=left;l.top=top;left+=l.w+4;row=Math.max(row,l.h);
        delete l.sha256;delete l.origin;
    }
    const sheet=await sharp({create:{width:1024,height:top+row,channels:4,background:'#0000'}})
        .composite(inputs).webp({quality:94,alphaQuality:100}).toBuffer();
    const file=species+'-'+digest(sheet).slice(0,12)+'.webp';
    return {file,sheet};
}
async function assemble(root,edits={}){
    validate(edits);
    fs.mkdirSync(root,{recursive:true});
    const stage=fs.mkdtempSync(path.join(root,'source-'));
    const actors={},files={};
    try{
        for(const id of ids){
            const {name,species,width,height,style,layers}=await buildActor({id,dir:stage,publicOnly:true});
            const {file,sheet}=await atlas(stage,species,layers);
            files[file]=sheet;
            actors[species]={id,name,species,width,height,style,layers,file,edits:edits[id]||{},items:[]};
        }
        const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
        const entries=html.split('const AVATAR_CATALOG = {')[1].split('const DEFAULT_AVATAR')[0];
        const wardrobe=structuredClone(catalog);
        for(const group of groups)for(const [key,item] of Object.entries(wardrobe[group])){
            const line=entries.split('\n').find(l=>l.trim().startsWith(key+': {'));
            for(const [,field,value] of line.matchAll(/(fabric|trim|overlay): ["'](#[\da-fA-F]{6}|<[^']+>)["']/g))item[field]=value;
        }
        const js=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'../avatar-studio/runtime.mjs')],bundle:true,write:false,
            format:'iife',globalName:'GradeUpActors',define:{ACTORS:JSON.stringify(actors),WARDROBE:JSON.stringify(wardrobe)},minify:true}).outputFiles[0].contents;
        const script='actors-'+digest(Buffer.from(js)).slice(0,12)+'.js';
        files[script]=Buffer.from(js);
        return {script,files};
    }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
module.exports={atlas,assemble,validate,ids,catalog};
