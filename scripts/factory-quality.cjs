'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const catalog = require('./avatar-studio-catalog.cjs').readCatalog();
const rigPath = path.resolve(__dirname,'../avatar-studio/rig.mjs');
const digest = x=>createHash('sha256').update(Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const manifest = j=>({format:'gradeup-factory',version:1,id:j.id,rig:digest(fs.readFileSync(rigPath)),actors:j.actors});
const layers = a=>[...a.layers,...a.items.flatMap(x=>x.layers)];
function files(a) {
    const names = [...layers(a).map(l=>l.src),...a.items.map(i=>i.thumb)];
    if (names.some(n=>!(/^[\w-]+\.png$/.test(n)))) throw Error('Недопустимое имя слоя');
    return [...new Set(names)];
}
function check(ok,msg) { if (!ok) throw Error(msg); }
async function verify(j,root) {
    check(digest(manifest(j))===j.digest,'Изменена версия рига или паспорта. Повторите сборку');
    check(j.actors.length===j.targets.length && j.targets.every(id=>j.actors.some(a=>a.id===id)),'Не все персонажи собраны');
    const prices = new Map();
    for (const a of j.actors) {
        const bones = new Set(a.layers.map(l=>l.id));
        check(bones.size===a.layers.length && bones.size>0,'Проверьте кости '+a.id);
        check(new Set(a.items.map(i=>i.id)).size===a.items.length,'Повтор товара');
        for (const i of a.items) {
            const old = catalog[i.category]?.[i.id];
            check(Number.isSafeInteger(i.price) && i.price>=0 && i.layers.length && (!old || old.price===i.price),'Цена или слои '+i.id);
            const value = JSON.stringify([i.category,i.price,i.name]);
            check(!prices.has(i.id)||prices.get(i.id)===value,'Конфликт товаров '+i.id);
            prices.set(i.id,value);
            check(i.layers.every(l=>bones.has(l.parent)),'Нет крепления '+i.id);
        }
        for (const l of layers(a)) {
            check([l.x,l.y,l.w,l.h].every(Number.isFinite) && l.w>0 && l.h>0 &&
                l.x<a.width && l.y<a.height && l.x+l.w>0 && l.y+l.h>0,'Геометрия '+l.src);
            if(a.layers.includes(l)) check([l.px,l.py].every(Number.isFinite),'Ось '+l.src);
        }
        for (const f of files(a)) {
            const bytes = fs.readFileSync(path.join(root,a.id,f));
            check(digest(bytes)===a.hashes[f],'SHA-256 не совпадает - '+f);
            const input=sharp(bytes,{limitInputPixels:4194304});
            const m=await input.metadata();
            check(m.format==='png' && m.hasAlpha,'Нет альфа-канала - '+f);
            const alpha=await input.extractChannel('alpha').raw().toBuffer();
            check(alpha.some(x=>x>20),'Пустой слой - '+f);
        }
    }
}
async function browser() {
    const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
    const options=fs.existsSync(chrome)?{executablePath:chrome}:process.platform==='win32'?{channel:'msedge'}:!fs.existsSync(chromium.executablePath()) && fs.existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium'}:{};
    const env={...process.env};
    delete env.CLOUDFLARE_API_TOKEN;
    return chromium.launch({...options,env});
}
// Run the exact runtime with local bytes, without a page that could send data.
async function inspectFrames(j,root) {
    const b=await browser();
    const checks=['SHA-256, PNG, альфа-каналы, крепления и цены'];
    try {
        const page=await b.newPage();
        await page.route('**/*',route=>route.abort());
        await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[rigPath],bundle:true,format:'iife',globalName:'Rig',write:false}).outputFiles[0].text});
        for (const a of j.actors) {
            if (a.silhouetteIoU) checks.push(a.name+' - совпадение силуэтов '+(a.silhouetteIoU*100).toFixed(2)+'%');
            const data=Object.fromEntries(files(a).map(f=>[f,fs.readFileSync(path.join(root,a.id,f),'base64')]));
            const result=await page.evaluate(async ({actor,data})=>{
                const images={};
                for(const [key,bytes] of Object.entries(data)){
                    const im=images[key]=new Image();
                    im.src='data:image/png;base64,'+bytes;
                    await im.decode();
                }
                const c=document.createElement('canvas');
                c.width=c.height=256;
                const ctx=c.getContext('2d',{willReadFrequently:true});
                const sets=[[]];
                for(const item of actor.items) {
                    let outfit=sets.slice(1).find(arr=>!arr.some(i=>i.category===item.category));
                    if(!outfit) sets.push(outfit=[]);
                    outfit.push(item);
                }
                let total=0,edge=0,holes=0,drift=0,peak=0;
                const warnings=new Set();
                // Compare actual rendered pixels, including the seam at the end of each loop.
                function delta(a,b) {
                    let changed=0;
                    for(let i=0;i<a.length;i+=16) {
                        if(Math.abs(a[i+3]-b[i+3])>45 ||
                          (a[i+3]>128 && Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>85)) changed++;
                    }
                    return changed;
                }
                for(const items of sets) {
                    let base;
                    const seen=new Map();
                    for(const motion of Rig.motions) {
                        if(motion==='blink' && !actor.layers.some(l=>l.id==='face-blink')){
                            warnings.add('нет слоя век, моргание недоступно');
                            continue;
                        }
                        let previous,first,excursion=0;
                        const signature=[];
                        for(let index=0;index<80;index++) {
                            const t=index/20;
                            Rig.draw(ctx,actor,images,motion,t,items,actor.edits);
                            const pixels=ctx.getImageData(0,0,256,256).data;
                            first??=pixels;
                            if(previous) peak=Math.max(peak,delta(previous,pixels));
                            previous=pixels;
                            excursion=Math.max(excursion,delta(first,pixels));
                            let area=0;
                            for(let k=3;k<pixels.length;k+=4) {
                                if(pixels[k]<80) {
                                    if(pixels[k-4]>200 && pixels[k+4]>200 && pixels[k-1024]>200 && pixels[k+1024]>200) holes++;
                                    continue;
                                }
                                area++;
                                if(k<1024 || k>=pixels.length-1024 || k%1024===3 || k%1024===1023) edge++;
                            }
                            if(area<200 || area>65000) throw Error('Пустой кадр или сплошной фон - '+actor.id);
                            base??=area;
                            drift=Math.max(drift,Math.abs(1-area/base));
                            total++;
                            signature.push(area,delta(first,pixels));
                        }
                        peak=Math.max(peak,delta(previous,first));
                        if(!excursion) throw Error('Нет движения - '+actor.id+' / '+motion);
                        const key=signature.join(',');
                        if(seen.has(key)) throw Error('Совпадают движения - '+seen.get(key)+' / '+motion);
                        seen.set(key,motion);
                        if(motion==='wave' && excursion<base/100) warnings.add('слабое приветствие');
                        if(peak>base/8) warnings.add('проверьте резкие переходы');
                    }
                }
                return {total,edge,holes,drift,warnings:[...warnings]};
            },{actor:a,data});
            check(result.drift<0.42,'Резкое изменение площади силуэта - '+a.name);
            checks.push(a.name+' - '+result.total+' кадров, изменение площади до '+Math.ceil(result.drift*100)+'%'+
                result.warnings.map(w=>' - '+w).join('')+(result.edge?' - проверьте края':'')+(result.holes?' - проверьте мелкие просветы':''));
        }
        return checks;
    } finally { await b.close(); }
}
module.exports={verify,inspectFrames,manifest,files,digest,browser,rigPath};
