// Coordinates and absolute pivots are stored in the actor's native frame.
// FK chains keep accessories and cuffs attached through nested rotations.
export const motions = ['idle','correct','wrong','finish','wave','think','blink','dance','nod','jump'];
const loop = 4;
function sample(edit,t) {
    if (!edit?.frames?.length) return Number(edit?.angle)||0;
    const frames=[...edit.frames].sort((a,b)=>a.t-b.t);
    const next=frames.findIndex(f=>f.t>t);
    const a=frames[next<1 ? frames.length-1 : next-1], b=frames[next<0 ? 0 : next];
    const u=(t-a.t+(next===0 ? loop : 0))/(b.t-a.t+(next<1 ? loop : 0)||1);
    return a.angle+(b.angle-a.angle)*u*u*(3-2*u);
}

const radians = Math.PI/180;
function ramp(t,a,b) {
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
}
function rotate(ctx,x,y,angle) {
    ctx.translate(x,y);
    ctx.rotate(angle*radians);
    ctx.translate(-x,-y);
}

// Continuous rotation weights around an elbow or knee. Use the same grid
// for body and garments. Hands and shoes follow the rigid distal matrix.
function skin(ctx,img,{x,y,w,h},{px,py,angle,radius}) {
    const map=(u,v)=>{
        const a=angle*radians*ramp(v,py-radius,py+radius);
        return {u,v,x:px+(u-px)*Math.cos(a)-(v-py)*Math.sin(a),
            y:py+(u-px)*Math.sin(a)+(v-py)*Math.cos(a)};
    };
    // Each patch has a right angle in texture space. A small overdraw covers
    // rasterizer cracks without relying on browser-specific compositing.
    function triangle(a,b,c) {
        ctx.save();
        ctx.transform((b.x-a.x)/(b.u-a.u),(b.y-a.y)/(b.u-a.u),
            (c.x-a.x)/(c.v-a.v),(c.y-a.y)/(c.v-a.v),a.x,a.y);
        const dx=b.u-a.u,dy=c.v-a.v;
        const pad=Math.min(.24,2/Math.min(Math.abs(dx),Math.abs(dy)));
        ctx.beginPath();
        ctx.moveTo(-dx*pad,-dy*pad);
        ctx.lineTo(dx*(1+2*pad),-dy*pad);
        ctx.lineTo(-dx*pad,dy*(1+2*pad));
        ctx.clip();
        ctx.drawImage(img,x-a.u,y-a.v,w,h);
        ctx.restore();
    }
    const rows=[y];
    for(let i=-4;i<=4;i++) {
        const v=py+radius*i/4;
        if(v>y && v<y+h) rows.push(v);
    }
    rows.push(y+h);
    for(let i=1;i<rows.length;i++) {
        const top=rows[i-1],bottom=rows[i];
        for(let col=0;col<3;col++) {
            const left=x+w*col/3,right=x+w*(col+1)/3;
            const a=map(left,top),b=map(right,top),c=map(left,bottom),d=map(right,bottom);
            triangle(a,b,c);
            triangle(d,c,b);
        }
    }
}

export function choreography(actor,motion,t) {
    const phase=t*Math.PI/2, sway=Math.sin(phase), beat=Math.sin(phase*4);
    const hd=actor.style==='hd';
    const wave=motion==='wave', dance=motion==='dance', finish=motion==='finish';
    const support=motion==='wrong', think=motion==='think', correct=motion==='correct';
    const up=wave?ramp(t,.14,1.02)*(1-ramp(t,2.95,3.86)):0;
    const bend=wave?ramp(t,.35,1.17)*(1-ramp(t,2.87,3.64)):0;
    const flick=bend*Math.sin((t-1)*Math.PI*3);
    const cheer=(correct||finish)?ramp(t,.02,.58)*(1-ramp(t,2.9,3.93)):0;
    const rise=finish||motion==='jump'?Math.max(0,Math.sin(phase*(finish?4:2)))**2:0;
    const pulse=.5-.5*Math.cos(phase*2);
    const step=dance?Math.sin(phase*4):0;
    const tilt=think?-8*pulse:support?5+3*Math.sin(phase*2):motion==='nod'?8*beat:0;
    const right=-(hd?77:55)*up+flick*4-(hd?(finish?84:52+14*beat):63)*cheer-(support?24*pulse:0)
        -(dance?48+24*step:0)-(think?13*pulse:0)-rise*12;
    const pose={
        torso:dance?3*step:up*-1.5+tilt*.34,
        head:tilt+up*1.8+cheer*4*beat+sway*1.6-step*6,
        tail:(hd?3:8)*Math.sin(phase*2-.6)+(step+cheer*beat)*5,
        'arm-left':hd?0:61*cheer+(support?28*pulse:0)+(dance?50-step*32:0)+rise*19,
        'arm-right':right,
        'hand-right':-bend*11+flick*14-cheer*8-(support?22*pulse:0),
        'hand-left':hd?0:cheer*10+(support?15*pulse:0),
        'leg-left':rise*8+step*4,
        'leg-right':-rise*8+step*4,
        'foot-right':-rise*9-step*5,
        'foot-left':rise*9-step*5
    };
    pose['wing-left']=pose['arm-left']+cheer*3*beat;
    pose['wing-right']=right+up*beat*12;
    const bends={
        'arm-right':-(hd?76:69)*bend+flick*12-cheer*(52+8*beat)-(dance?32-14*step:0)-rise*12,
        'arm-left':hd?0:cheer*52+(dance?34+14*step:0),
        'wing-right':-42*bend+flick*12-cheer*33,
        'leg-right':rise*15-step*6,
        'leg-left':-rise*15-step*6
    };
    return {pose,bends,dy:-rise*39-Math.abs(step)*12+(motion==='nod'?6*beat:0),
        breath:1+.009*Math.sin(phase*2),happy:correct||finish||dance,support,
        blink:motion==='blink'?Math.cos(phase*4)>.85:Math.cos(phase-4.9)>.994};
}

export function draw(ctx,actor,images,motion='idle',t=0,items=[],edits={}) {
    const {width,height}=ctx.canvas;
    const scale=Math.min(width/actor.width,height/actor.height);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate((width-actor.width*scale)/2,(height-actor.height*scale)/2);
    ctx.scale(scale,scale);
    t=((t%loop)+loop)%loop;
    const {pose,bends,dy,breath,happy,support,blink}=choreography(actor,motion,t);
    ctx.translate(0,dy);
    const byId=new Map(actor.layers.map(l=>[l.id,l]));
    const joints=new Map();
    for(const [id,angle] of Object.entries(bends)) {
        const bone=byId.get(id);
        const tip=byId.get(id.replace(/arm|wing|leg/,id.startsWith('leg')?'foot':'hand'));
        if(!bone||!tip||tip.parent!==id||Math.abs(angle)<.1) continue;
        const dx=tip.px-bone.px,dy=tip.py-bone.py;
        if(dy<=0) continue;
        joints.set(id,{px:bone.px+dx*.53,py:bone.py+dy*.53,radius:dy*.44,angle});
    }
    function transform(id,depth=0) {
        const bone=byId.get(id);
        if (!bone || depth>12) return;
        if (bone.parent) transform(bone.parent,depth+1);
        const edit=edits[id];
        const x=edit?.px??bone.px, y=edit?.py??bone.py;
        rotate(ctx,x,y,(pose[id]||0)+sample(edit,t));
        if(id==='torso') {
            ctx.translate(x,y);
            ctx.scale(1,breath);
            ctx.translate(-x,-y);
        }
        const joint=joints.get(id);
        if(depth && joint) rotate(ctx,joint.px,joint.py,joint.angle);
    }
    const layers=actor.layers.map(layer=>({layer,bone:layer.id,z:layer.z}));
    for(const item of items) for(const layer of item.layers||[]) {
        layers.push({layer,bone:layer.parent,z:layer.z??((byId.get(layer.parent)?.z||20)+1)});
    }
    layers.sort((a,b)=>a.z-b.z);
    for(const {layer,bone} of layers) {
        const {src,x,y,w,h,id}=layer;
        if(id==='face-blink'&&!blink || id==='face-smile'&&!(support||happy) || id==='face-laugh'&&!happy) continue;
        const img=images[src];
        if(!img) continue;
        ctx.save();
        transform(bone);
        if(joints.has(bone)) skin(ctx,img,layer,joints.get(bone));
        else ctx.drawImage(img,x,y,w,h);
        ctx.restore();
    }
    ctx.restore();
}
