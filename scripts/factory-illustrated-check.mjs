import {draw,frameCount} from '../avatar-studio/factory-wild-motion.mjs';
import {motions,inspectMotion as inspectRig} from '../avatar-studio/rig.mjs';

// Illustrated eyelids are drawn directly from portrait measurements instead of a face-blink layer.
export function inspectMotion(ctx,actor,images) {
    if(actor.style!=='illustrated') return inspectRig(ctx,actor,images);
    const bone=id=>actor.layers.find(l=>l.id===id);
    const [left,right,y,rx,ry,dy]=actor.wild.eyes;
    const inside=x=>x>0 && x<120;
    if(bone('head')?.parent!=='torso' || !inside(left) || (right!==0 && !inside(right)) ||
        !inside(y) || !inside(y+dy) || !inside(rx) || !inside(ry))
        throw Error('Проверьте крепление головы и положение глаз - '+actor.name);
    for(const side of ['left','right']){
        const arm=bone('arm-'+side),hand=bone('hand-'+side);
        if(!arm || hand?.parent!==arm.id || !(hand.py>arm.py))
            throw Error('Проверьте крепление кисти и плеча - '+actor.name);
    }
    const sets=[[]];
    for(const item of actor.items){
        let outfit=sets.slice(1).find(s=>s.every(i=>i.category!==item.category));
        if(!outfit)sets.push(outfit=[]);
        outfit.push(item);
    }
    const {width:w,height:h}=ctx.canvas;
    let drift=0,total=0,edge=0,holes=0;
    for(const items of sets){
        const signatures=new Set();
        let base;
        for(const motion of motions){
            let signature=0;
            // Check every native frame of the base costume, and each change of clothes at key poses.
            const steps=items.length?12:frameCount;
            for(let i=0;i<steps;i++){
                draw(ctx,actor,images,motion,i*4/steps,items,actor.edits);
                const data=ctx.getImageData(0,0,w,h).data;
                let area=0;
                for(let k=3;k<data.length;k+=4){
                    if(data[k]<80){
                        if(data[k-4]>200 && data[k+4]>200 && data[k-4*w]>200 && data[k+4*w]>200)holes++;
                        continue;
                    }
                    area++;
                    if(k<4*w || k>=data.length-4*w || k%(4*w)===3 || k%(4*w)===4*w-1)edge++;
                    if(k%64===3)signature=Math.imul(signature^data[k-3]^k,16777619);
                }
                if(area<w*h*.05)throw Error('Пустой кадр - '+actor.name);
                base??=area;
                drift=Math.max(drift,Math.abs(area/base-1));
                total++;
            }
            if(signatures.has(signature))throw Error('Повтор движения - '+actor.name+' / '+motion);
            signatures.add(signature);
        }
    }
    return {total,drift,edge,holes,warnings:[]};
}
