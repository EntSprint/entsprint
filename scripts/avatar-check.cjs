const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {browser,digest}=require('./factory-quality.cjs');
async function check(site,script,live=false){
    const b=await browser(),errors=[];
    try{
        const page=await b.newPage();
        page.on('pageerror',e=>errors.push(e.message));
        page.on('response',r=>{
            if(r.status()<400)return;
            const file=new URL(r.url()).pathname;
            // Question images belong to the separately maintained ENT bank.
            if(file.startsWith('/assets/questions/'))console.warn(r.status(),file);
            else errors.push(file);
        });
        const downloaded=[];
        page.on('response',r=>{
            const match=new URL(r.url()).pathname.match(/^\/assets\/actors\/[a-z]+-([a-f0-9]{12})\.(?:js|webp)$/);
            if(match)downloaded.push(r.body().then(bytes=>digest(bytes).startsWith(match[1])).catch(()=>false));
        });
        const origin=live?'https://gradeup-ent.me':'http://127.0.0.1:8818';
        await page.route('**/*',async r=>{
            const u=new URL(r.request().url());
            if(u.origin!==origin||r.request().method()!=='GET')return r.fulfill({body:''});
            if(live)return r.continue();
            const file=path.resolve(site,'.'+(u.pathname==='/'?'/index.html':u.pathname));
            if(!file.startsWith(path.resolve(site)+path.sep)||!fs.existsSync(file))return r.fulfill({status:404});
            return r.fulfill({path:file});
        });
        const response=await page.goto(origin+'/?actors='+Date.now(),{waitUntil:'domcontentloaded',timeout:30000});
        assert(response.ok());
        if(!script){
            assert(!await page.locator('script[src*="/assets/actors/"]').count());
            assert(await page.evaluate(()=>typeof renderMascotScene==='function'));
            return;
        }
        assert(await page.locator('script[src$="'+script+'"]').count());
        const result=await page.evaluate(async live=>{
            const {actors,fit,paint,tracks,catalog,inspectMotion}=GradeUpActors;
            const stats=[];
            const c=document.createElement('canvas');c.width=c.height=256;
            const ctx=c.getContext('2d',{willReadFrequently:true});
            for(const animal of Object.keys(actors)){
                const model=await fit(animal);
                if(!live){
                    const report=inspectMotion(ctx,model.actor,model.images,[[]]);
                    stats.push({animal,...report});
                    const keys=Object.keys;

                    for(const outfit of keys(catalog.outfit))for(const pants of keys(catalog.pants))
                    for(const shoes of keys(catalog.shoes))for(const accessory of keys(catalog.accessory)){
                        const dressed=await fit(animal,{outfit,pants,shoes,accessory});
                        for(const track of tracks){
                            paint(c,dressed,track,1.4);
                            if(!ctx.getImageData(128,128,1,1).data[3])throw Error('Пустой кадр');
                        }
                    }
                }
            }
            return stats;
        },live);
        console.log(result);
        for(const row of result) assert(!row.edge&&!row.holes&&!row.detached&&row.drift<.42,JSON.stringify(row));
        for(const width of live?[390]:[320,360,390,430,768,1024,1440]){
            await page.setViewportSize({width,height:850});
            const {a,l}=await page.evaluate(async()=>{
                const stage=document.querySelector('.mascot-preview-stage');
                document.body.append(stage);
                stage.style.cssText='display:block!important;position:fixed;top:0;left:0;z-index:999999';
                for(const animal of Object.keys(GradeUpActors.actors)){
                    renderMascotScene(stage,{animal});
                    for(let i=0;i<100&&stage.dataset.animated!==animal;i++)await new Promise(requestAnimationFrame);
                    if(stage.dataset.animated!==animal)throw Error('Нет модели '+animal);
                }
                restartMascotAnimation(stage,'idle',true,'hello');
                // Measure while the phrase is mounted, independently of screenshot latency.
                return {a:stage.querySelector('canvas').getBoundingClientRect().toJSON(),
                    l:stage.querySelector('.mascot-reaction-line').getBoundingClientRect().toJSON()};
            });
            const c=page.locator('.mascot-preview-stage .actor-canvas');
            const start=await c.evaluate(el=>el.toDataURL());
            await page.waitForTimeout(820);
            assert.notEqual(start,await c.evaluate(el=>el.toDataURL()));

            assert(l&&a&&l.y+l.height<=a.y+1&&a.x>=0&&a.x+a.width<=width+1,JSON.stringify({a,l,width}));
        }
        assert(downloaded.length>=6 && (await Promise.all(downloaded)).every(Boolean),'Несовпадение ресурсов');
        assert.deepEqual(errors,[]);
    }finally{await b.close();}
}
module.exports={check};
