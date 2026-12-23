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

// The shared HD sleeve was cut along the chest seam. Rebuild its missing
// shoulder once per garment in source coordinates, before bending the elbow.
const shoulders=new WeakMap();
function fullSleeve(img,w,h){
    if(shoulders.has(img)) return shoulders.get(img);
    const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    g.drawImage(img,0,0,w,h);
    const color=(x,y)=>'rgb('+g.getImageData(x,y,1,1).data.slice(0,3).join(',')+')';
    const shade=g.createLinearGradient(6,56,62,30);
    shade.addColorStop(0,color(36,104));
    shade.addColorStop(.55,color(40,46));
    shade.addColorStop(1,color(53,48));
    g.clearRect(0,0,w,65);
    g.save();
    const fade=g.createLinearGradient(0,65,0,95);
    fade.addColorStop(0,'#000');
    fade.addColorStop(1,'transparent');
    g.globalCompositeOperation='destination-out';
    g.fillStyle=fade;
    g.fillRect(0,65,w,30);
    g.restore();
    g.globalCompositeOperation='destination-over';
    g.fillStyle=shade;
    g.beginPath();
    g.moveTo(23,99);
    g.bezierCurveTo(18,66,0,55,2,32);
    g.bezierCurveTo(3,-6,47,-10,60,27);
    g.quadraticCurveTo(77,70,99,97);
    g.strokeStyle='#10152c';
    g.lineWidth=4;
    g.stroke();
    g.fill();
    g.globalCompositeOperation='source-over';
    g.fillStyle='rgba(10,20,48,.34)';
    g.beginPath();
    g.moveTo(9,30);
    g.quadraticCurveTo(15,61,47,64);
    g.quadraticCurveTo(28,65,34,84);
    g.quadraticCurveTo(14,58,9,30);
    g.fill();
    shoulders.set(img,canvas);
    return canvas;
}

function hippoLids(ctx,actor,{x,y,w,h},blink){
    const shade=ctx.createLinearGradient(0,y,0,y+h);
    shade.addColorStop(0,actor.palette[3]);
    shade.addColorStop(.48,actor.palette[2]);
    shade.addColorStop(1,actor.palette[0]);
    const radius=w*.19;
    const lid=y+h*(.04+.55*blink);
    for(const cx of [x+radius,x+w-radius]){
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx-radius*1.08,y+h*.11);
        ctx.quadraticCurveTo(cx,y-h*.27,cx+radius*1.08,y+h*.11);
        ctx.bezierCurveTo(cx+radius,y+h*1.4,cx-radius,y+h*1.4,cx-radius*1.08,y+h*.11);
        ctx.clip();
        ctx.fillStyle=shade;
        ctx.beginPath();
        ctx.moveTo(cx-radius*1.1,y-6);
        ctx.lineTo(cx+radius*1.1,y-6);
        ctx.lineTo(cx+radius*1.1,lid);
        ctx.quadraticCurveTo(cx,lid+14,cx-radius*1.1,lid);
        ctx.fill();
        ctx.fillRect(cx-radius*1.1,y+h*(1.08-.5*blink),radius*2.2,h);
        ctx.strokeStyle='#251c30';
        ctx.lineWidth=5;
        ctx.beginPath();
        ctx.moveTo(cx-radius*.82,lid);
        ctx.quadraticCurveTo(cx,lid+14,cx+radius*.82,lid);
        ctx.stroke();
        ctx.restore();
    }
}

// Inverse skinning around a circular elbow. Both tangent lines meet at the
// same pivot as the hand, so the cuff cannot slide off when the angle changes.
const surfaces=new WeakMap();
function sleeve(ctx,img,layer,joint) {
    const {x,y,w,h}=layer;
    if(!joint || Math.abs(joint.turn)<.025) return ctx.drawImage(img,x,y,w,h);
    const {ex,ey,axis,turn}=joint;
    const q=Math.abs(turn), sign=-Math.sign(turn);
    const r=Math.min(58,42/Math.tan(q/2)), d=r*Math.tan(q/2);
    const a=Math.cos(axis),b=Math.sin(axis),c=Math.cos(q),s=Math.sin(q);
    // The far half of the sleeve is rigid. Only the bend needs resampling.
    ctx.save();
    ctx.translate(ex,ey);
    ctx.rotate(axis);
    const paint=(offset,angle)=>{
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.rect(-2048,offset,4096,2048);
        ctx.clip();
        ctx.rotate(-axis);
        ctx.drawImage(img,x-ex,y-ey,w,h);
        ctx.restore();
    };
    paint(-2048-d,0);
    paint(d,turn);
    let cache=surfaces.get(img);
    if(!cache){
        const create=(width,height)=>{
            const el=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):document.createElement('canvas');
            el.width=width;el.height=height;
            return el.getContext('2d',{willReadFrequently:true});
        };
        const source=create(w,h),target=create(192,192);
        source.drawImage(img,0,0,w,h);
        cache={source:source.getImageData(0,0,w,h).data,target,frame:target.createImageData(192,192)};
        surfaces.set(img,cache);
    }
    const {source,target,frame}=cache, dst=frame.data;
    dst.fill(0);
    const left=-96,right=96;
    for(let j=Math.floor(-d)-2;j<right;j++) for(let i=left;i<right;i++) {
        const u=i+.5,v=j+.5;
        if(v < -d-1.5 || u*s+v*c>d+1.5) continue;
        const beta=Math.atan2(v+d,r-u);
        const dx=sign*(r-Math.hypot(r-u,v+d)), dy=d*(2*beta/q-1);
        const sx=ex-x+a*dx-b*dy-.5,sy=ey-y+b*dx+a*dy-.5;
        if(sx<0||sy<0||sx>=w-1||sy>=h-1)continue;
        const ix=sx|0,iy=sy|0,fx=sx-ix,fy=sy-iy;
        const k=(iy*w+ix)*4,l=k+w*4,p=((j+96)*192+i+96)*4;
        for(let n=0;n<4;n++)dst[p+n]=(1-fy)*((1-fx)*source[k+n]+fx*source[k+4+n])
            +fy*((1-fx)*source[l+n]+fx*source[l+4+n]);
    }
    target.putImageData(frame,0,0);
    ctx.scale(sign,1);
    ctx.drawImage(target.canvas,-96,-96);
    ctx.restore();
}

// Shoulder, elbow, wrist swing, cycles, energy, blink time, palm colour.
const styles={
    monkey:[80,77,17,3,1.12,2.93,'#ffca87'],
    fox:[74,73,13,3,1.03,2.48,'#f98731'],
    wolf:[78,79,12,2,.72,3.31,'#b4b1ae'],
    leopard:[81,71,15,3,1.2,2.14,'#f6f0e9'],
    owl:[74,77,13,2,.84,3.07,'#b07445']
};

// The source paw is in profile. Rotate through its thin edge into an open
// palm, with the thumb towards the face. An owl fans its flight feathers.
function palm(ctx,bone,actor,amount) {
    ctx.translate(bone.px,bone.py);
    ctx.rotate(-.23);
    ctx.scale(-amount,-1);
    ctx.lineWidth=4;
    ctx.lineJoin='round';
    ctx.strokeStyle='#261c25';
    ctx.fillStyle=actor.palette?.[0] || styles[actor.species][6];
    const shape=new Path2D(actor.species==='owl'?
        'M-29 5 Q-49 -54 -34 -87 Q-22 -84 -14 -57 Q-12 -102 0 -109 Q16 -96 13 -56 Q27 -88 38 -88 Q48 -38 26 5Z':
        'M-27 6 Q-52 -13 -55 -41 Q-51 -55 -36 -43 L-31 -38 L-36 -72 C-36 -91 -18 -90 -16 -71 L-13 -57 L-12 -86 C-10 -103 9 -100 9 -86 L10 -59 L15 -79 C19 -94 36 -87 33 -69 L30 -49 C37 -66 52 -60 47 -43 Q43 -8 25 6Z');
    ctx.fill(shape);ctx.stroke(shape);
    if(actor.species!=='owl'){
        ctx.fillStyle=actor.palette?'#db8a87':actor.species==='monkey'?'#df8f54':'#6e4140';
        for(const [x,y,r] of [[0,-24,17],[-23,-62,5],[-2,-75,6],[22,-68,5],[37,-43,4]]){
            ctx.beginPath();ctx.ellipse(x,y,r,r*.84,0,0,Math.PI*2);ctx.fill();
        }
    }
}

const neutral=motion=>['idle','blink','breathe'].includes(motion);

export function choreography(actor,motion,t) {
    const phase=t*Math.PI/2, sway=Math.sin(phase), beat=Math.sin(phase*4);
    const hd=actor.style==='hd';
    const wave=motion==='wave', dance=motion==='dance', finish=motion==='finish';
    const support=motion==='wrong', think=motion==='think', correct=motion==='correct';
    const up=wave?ramp(t,.14,1.02)*(1-ramp(t,2.95,3.86)):0;
    const bend=wave?ramp(t,.35,1.17)*(1-ramp(t,2.87,3.64)):0;
    const hippo=actor.species==='hippo';
    const tempo=actor.tempo||1;
    const flick=bend*Math.sin((t-1)*Math.PI*(hippo?2:3)*tempo);
    const cheer=(correct||finish)?ramp(t,.02,.84)*(1-ramp(t,2.9,3.93)):0;
    const rise=finish||motion==='jump'?Math.max(0,Math.sin(phase*2))**2:0;
    const pulse=.5-.5*Math.cos(phase*2);
    const step=dance?Math.sin(phase*4):0;
    const tilt=think?-8*pulse:support?5+3*Math.sin(phase*2):motion==='nod'?8*beat:0;
    // Keep Abu's elbow outside the ear while the forearm swings upward.
    const studio=actor.style==='studio';
    const right=-(hd?70:studio?34:55)*up+flick*3-(hd?(finish?84:52+14*beat):63)*cheer-(support?24*pulse:0)
        -(dance?48+24*step:0)-(think?13*pulse:0)-rise*12;
    const pose={
        torso:dance?3*step:up*-1.5+tilt*.34,
        head:tilt+up*1.8+cheer*2.7*beat+sway*1.6-step*6,
        tail:(hd?3:8)*Math.sin(phase*2-.6)+(step+cheer*beat)*5,
        'arm-left':hd?0:61*cheer+(support?28*pulse:0)+(dance?50-step*32:0)+rise*19,
        'arm-right':right,
        'hand-right':bend*(studio?9:-8)+flick*14-cheer*8-(support?22*pulse:0),
        'hand-left':hd?0:cheer*10+(support?15*pulse:0),
        'leg-left':rise*8+step*4,
        'leg-right':-rise*8+step*4,
        'foot-right':-rise*9-step*5,
        'foot-left':rise*9-step*5
    };
    pose['wing-left']=pose['arm-left']+cheer*3*beat;
    pose['wing-right']=right+up*beat*12;
    const bends={
        'arm-right':-(hd?57:69)*bend+flick*7-cheer*(52+8*beat)-(dance?32-14*step:0)-rise*12,
        'arm-left':hd?0:cheer*52+(dance?34+14*step:0),
        'wing-right':-42*bend+flick*12-cheer*33,
        'leg-right':rise*15-step*6,
        'leg-left':-rise*15-step*6
    };
    // Ease in and out of the support and dance poses, including the tour.
    const ease=ramp(t,0,.36)*(1-ramp(t,3.58,4));
    if(dance||support){
        for(const id of Object.keys(pose)) if(id!=='tail')pose[id]*=ease;
        for(const id of Object.keys(bends)) bends[id]*=ease;
    }
    // A concept's arm can already point outwards in the rest pose.
    // Aim in canvas space so the paw clears the cheek at full extension.
    const arm=wave && (actor.palette || actor.style==='reference') && actor.layers?.find(l=>l.id==='arm-right');
    const hand=arm && actor.layers.find(l=>l.id==='hand-right' && l.parent===arm.id);
    if(hand && hand.py>arm.py){
        const rest=Math.atan2(hand.py-arm.py,hand.px-arm.px)/radians;
        pose['arm-right']=-(rest+8)*up+1.5*flick;
        bends['arm-right']=-47*bend+4*flick;
        pose['hand-right']=(rest-91)*bend+14*flick;
        pose.head-=5*bend;
    }
    let bounce=0;
    if(actor.tempo){
        const accent=Math.sin(phase*4*tempo)*ease;
        if(hippo){
            // Heavy double nod, ear flick and a short, grounded victory bounce.
            const flap=accent*(wave?19:finish?26:8);
            pose['ear-left']=flap;
            pose['ear-right']=-flap;
            pose.muzzle=(think?5:2)*accent;
            pose.head+=wave?4*accent:6*pulse;
            pose.torso+=dance?4*accent:1.5*accent;
            bounce=rise*16;
        } else if(actor.species==='rabbit'){
            bounce=-6*Math.abs(accent)*(wave||correct?1:0);
            pose.head+=3*accent;
        } else if(actor.species==='cat'){
            pose.tail+=12*accent;
            pose.head-=think?7*pulse:2*accent;
        } else if(actor.species==='bear'){
            pose.torso+=3*accent;
            bounce=rise*12;
        } else if(actor.species==='raccoon'){
            pose.tail-=10*accent;
            pose.head+=5*accent;
        } else pose.head+=2*accent;
    }
    const style=styles[actor.species];
    if(style && hd){
        const [shoulder,elbow,swing,cycles,energy]=style;
        const limb=actor.species==='owl'?'wing-right':'arm-right';
        const sweep=Math.sin((t-1)*Math.PI*cycles)*bend;
        if(wave){
            pose[limb]=-shoulder*up+1.5*sweep;
            bends[limb]=(11-elbow)*bend+4*sweep;
            pose['hand-right']=-16*bend+swing*sweep;
        }
        pose.head=pose.head*energy+energy*(think?-3:wave?-2:correct?3:0)*pulse;
        if(!wave){
            pose[limb]*=energy;
            bends[limb]*=energy;
        }
        pose.tail*=energy;
        pose.torso*=energy;
    }
    if(actor.id==='custom' && actor.palette && neutral(motion)){
        pose.head=pose.torso=0;
        if(hippo) pose.muzzle=0;
    }
    if(actor.id==='custom' && actor.palette && actor.variant){
        const [left,right]=[[-16,12],[19,9],[-9,-24],[8,-8],[33,15],[-13,-34],[23,-20],[-18,18]][actor.variant%8];
        const rest=1-ease*(neutral(motion)?0:1);
        pose['arm-left']+=left*rest+2*sway;
        pose['arm-right']+=right*rest-2*sway;
        if(hd && actor.layers?.find(l=>l.id==='hand-left')?.parent==='arm-left'){
            pose['arm-left']+=(finish?67:35)*cheer+22*rise+(dance?43-26*step:0)*ease+(support?17*pulse:0);
            bends['arm-left']+=35*cheer+(dance?24+12*step:0)*ease+(think?23*pulse:0);
            pose['hand-left']+=cheer*12+step*10;
        }
    }
    const blinkPeak=motion==='blink'?Math.cos((t-.55)*Math.PI*2):Math.cos(phase-(style?style[5]*Math.PI/2:4.9));
    return {pose,bends,open:wave&&((hd&&style)||(hand&&actor.palette))?ramp(bend,.36,.87):0,dy:bounce-rise*(finish?30:39)*(style?.[4]||1)-step*step*12*ease+(motion==='nod'?6*beat:0),
        breath:1+(motion==='breathe'?.021:.009)*(style?.[4]||1)*Math.sin(phase*2),happy:correct||finish||dance?ease:0,support:support?ease:0,
        blink:ramp(blinkPeak,motion==='blink'?.54:.982,.999)};
}

export function draw(ctx,actor,images,motion='idle',t=0,items=[],edits={},transition,portrait=false) {
    const {width,height}=ctx.canvas;
    const scale=Math.min(width/actor.width,height/actor.height);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate((width-actor.width*scale)/2,(height-actor.height*scale)/2);
    ctx.scale(scale,scale);
    if(actor.species==='hippo'){
        ctx.translate(512,950);
        ctx.scale(1.065,.94);
        ctx.translate(-512,-950);
    }
    if(portrait){ctx.scale(2,2);ctx.translate(-265,-6);}
    t=((t%loop)+loop)%loop;
    const frame=choreography(actor,motion,t);
    if(transition){
        const u=ramp(transition.progress,0,1);
        for(const group of ['pose','bends']) for(const key of Object.keys(frame[group]))
            frame[group][key]=transition.from[group][key]*(1-u)+frame[group][key]*u;
        for(const key of ['open','dy','breath','happy','support','blink'])
            frame[key]=transition.from[key]*(1-u)+frame[key]*u;
    }
    if(edits.emotion==='smile') frame.happy=1;
    if(edits.emotion==='calm') frame.happy=frame.support=0;
    if(edits.emotion==='eyes') frame.blink=1;
    const {pose,bends,dy,breath,happy,support,blink}=frame;
    ctx.translate(0,dy);
    const byId=new Map(actor.layers.map(l=>[l.id,l]));
    const torso=byId.get('torso'), head=byId.get('head');
    const generated=actor.id==='custom' && actor.palette;
    // The donor's neck pivot is left of the hoodie center. Keep saved layer coordinates intact.
    const center=l=>l.x+l.w/2;
    const offset=generated && torso && head ? center(torso)-center(head) : 0;
    const arm=byId.get('arm-right');
    const donorSleeve=generated && actor.style==='hd' && arm?.w===123 && arm.h===224;
    const joints=new Map();
    for(const [id,angle] of Object.entries(bends)) {
        const bone=byId.get(id);
        const tip=byId.get(id.replace(/arm|wing|leg/,id.startsWith('leg')?'foot':'hand'));
        if(!bone||!tip||tip.parent!==id||Math.abs(angle)<.1) continue;
        const dx=tip.px-bone.px,dy=tip.py-bone.py;
        if(dy<=0) continue;
        const px=bone.px+dx*.53, py=bone.py+dy*.53;
        joints.set(id,{px,py,radius:dy*.44,angle,ex:px,ey:py,turn:angle*radians,axis:-Math.atan2(dx,dy)});
    }
    function transform(id,depth=0) {
        const bone=byId.get(id);
        if (!bone || depth>12) return;
        if (bone.parent) transform(bone.parent,depth+1);
        const edit=edits[id];
        const x=edit?.px??bone.px, y=edit?.py??bone.py;
        if(id==='head') ctx.translate(offset,0);
        // Give the waving paw clearance without sliding the face off the collar.
        if(generated && id==='arm-right' && frame.open){
            ctx.translate(x,0);
            ctx.scale(1+.15*frame.open,1);
            ctx.translate(-x,0);
        }
        ctx.translate(edit?.dx||0,edit?.dy||0);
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
        let img=images[src];
        if(!img) continue;
        ctx.save();
        transform(bone);
        if(generated && neutral(motion) && (layer===head || layer===torso)){
            const m=ctx.getTransform();
            frame[id+'Center']=(m.a*center(layer)+m.c*head.py+m.e)/scale;
            if(layer===head) frame.headTilt=Math.atan2(m.b,m.a)/radians;
        }
        if(edits.clothing && /^(torso|arm|leg|wing|foot)/.test(bone)){const {dx,dy,angle}=edits.clothing;ctx.translate(dx||0,dy||0);rotate(ctx,layer.px??512,layer.py??512,angle||0);}
        if(donorSleeve){
            if(bone==='arm-right' && w===arm.w && h===arm.h) img=fullSleeve(img,w,h);
            if(bone==='torso'){
                // Remove the stationary shoulder disk on the donor torso and its outfits.
                ctx.beginPath();
                ctx.moveTo(0,0);
                ctx.lineTo(arm.px+12,0);
                ctx.lineTo(arm.px+12,arm.py-62);
                ctx.quadraticCurveTo(arm.px-23,arm.py-50,arm.px-5,arm.py-22);
                ctx.lineTo(arm.px,arm.py+44);
                ctx.lineTo(actor.width,arm.py+44);
                ctx.lineTo(actor.width,actor.height);
                ctx.lineTo(0,actor.height);
                ctx.clip();
            }
        }
        if(id==='face-blink'){
            if(generated){
                // Opaque lids sweep over the eyes. Alpha blending leaves a second pupil.
                if(actor.species==='hippo' && actor.style==='hd' && h<70){
                    hippoLids(ctx,actor,layer,blink);
                    ctx.restore();
                    continue;
                }
                ctx.beginPath();
                ctx.rect(x-1,y-1,w+2,(h+3)*blink*.65);
                ctx.rect(x-1,y+h+1-(h+3)*blink*.35,w+2,(h+3)*blink*.35);
                ctx.clip();
            } else ctx.globalAlpha=blink;
        }
        if(id==='face-smile') ctx.globalAlpha=Math.max(happy,support);
        if(id==='face-laugh') ctx.globalAlpha=happy;
        if(id==='hand-right' && frame.open){
            if(actor.palette){
                const turn=ramp(frame.open,.32,.68);
                if(turn<1){
                    ctx.save();
                    ctx.globalAlpha=1-turn;
                    ctx.translate(layer.px,0);ctx.scale(1-.72*frame.open,1);
                    ctx.drawImage(img,x-layer.px,y,w,h);
                    ctx.restore();
                }
                if(turn>0){
                    ctx.globalAlpha=turn;
                    palm(ctx,layer,actor,.28+.72*frame.open);
                }
            } else if(frame.open>.5) palm(ctx,layer,actor,.64+.36*(2*frame.open-1));
            else {
                ctx.translate(layer.px,0);ctx.scale(1-.72*frame.open,1);
                ctx.drawImage(img,x-layer.px,y,w,h);
            }
        } else if(joints.has(bone) && /^(arm|wing)-/.test(bone) && actor.style!=='reference') sleeve(ctx,img,layer,joints.get(bone));
        else if(joints.has(bone)) skin(ctx,img,layer,joints.get(bone));
        else ctx.drawImage(img,x,y,w,h);
        ctx.restore();
    }
    ctx.restore();
    if(actor.style==='hd' || actor.palette){
        // Repair enclosed pinholes only. Do not expand the outer contour,
        // where growing the alpha mask would also thicken fur and whiskers.
        const image=ctx.getImageData(0,0,width,height);
        const p=image.data,stride=width*4;
        let dirty=false;
        for(let k=stride+7;k<p.length-stride-4;k+=4){
            if(p[k]>=80||p[k-4]<=200||p[k+4]<=200||p[k-stride]<=200||p[k+stride]<=200)continue;
            for(let c=k-3;c<=k;c++)p[c]=(p[c-4]+p[c+4]+p[c-stride]+p[c+stride])/4;
            dirty=true;
        }
        if(dirty)ctx.putImageData(image,0,0);
    }
    return frame;
}

// Frame checks use the same native-size samples on every renderer.
export function inspectMotion(ctx,actor,images,outfits) {
    const sets=[[]];
    for(const item of actor.items) {
        let outfit=sets.slice(1).find(arr=>!arr.some(i=>i.category===item.category));
        if(!outfit) sets.push(outfit=[]);
        outfit.push(item);
    }
    let total=0,edge=0,holes=0,drift=0,peak=0,detached=0;
    const mask=new Uint8Array(256*256), queue=new Uint32Array(mask.length);
    function separate(pixels,area){
        for(let i=0;i<mask.length;i++) mask[i]=pixels[4*i+3]>=80;
        let max=0;
        for(let i=0;i<mask.length;i++){
            if(!mask[i])continue;
            let n=1;
            queue[0]=i; mask[i]=0;
            for(let j=0;j<n;j++){
                const k=queue[j];
                if(k%256 && mask[k-1]){mask[k-1]=0;queue[n++]=k-1;}
                if(k%256!==255 && mask[k+1]){mask[k+1]=0;queue[n++]=k+1;}
                if(mask[k-256]){mask[k-256]=0;queue[n++]=k-256;}
                if(mask[k+256]){mask[k+256]=0;queue[n++]=k+256;}
            }
            max=Math.max(max,n);
        }
        return area-max>Math.max(24,area*.008);
    }
    const warnings=new Set();
    const custom=actor.id==='custom' && actor.palette;
    if(custom){
        const head=actor.layers.find(l=>l.id==='head');
        const eyes=actor.layers.find(l=>l.id==='face-blink');
        if(head?.parent!=='torso' || eyes?.parent!=='head' || Math.abs(eyes.x+eyes.w/2-head.x-head.w/2)>2)
            throw Error('Проверьте центр лица и крепление головы - '+actor.name);
        const arm=actor.layers.find(l=>l.id==='arm-right');
        const hand=actor.layers.find(l=>l.id==='hand-right');
        if(!arm || hand?.parent!==arm.id || !(hand.py>arm.py))
            throw Error('Проверьте крепление кисти и плеча - '+actor.name);
    }
    // Compare actual rendered pixels, including the seam at the end of each loop.
    function delta(a,b) {
        let changed=0;
        for(let i=0;i<a.length;i+=16) {
            if(Math.abs(a[i+3]-b[i+3])>45 ||
              (a[i+3]>128 && Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>85)) changed++;
        }
        return changed;
    }
    for(const items of outfits||sets) {
        let base;
        const seen=new Map();
        for(const motion of motions) {
            if(motion==='blink' && !actor.layers.some(l=>l.id==='face-blink')){
                warnings.add('нет слоя век, моргание недоступно');
                continue;
            }
            let previous,first,excursion=0;
            peak=0;
            const signature=[];
            for(let index=0;index<80;index++) {
                const t=index/20;
                const frame=draw(ctx,actor,images,motion,t,items,actor.edits);
                if(custom && actor.style==='hd' && motion==='wave' && index===30){
                    const arm=actor.layers.find(l=>l.id==='arm-right');
                    if(arm.w===123 && arm.h===224){
                        const layer=items.flatMap(i=>i.layers).find(l=>l.parent===arm.id && l.w===arm.w && l.h===arm.h) || arm;
                        const sleeve=shoulders.get(images[layer.src]);
                        const row=sleeve?.getContext('2d').getImageData(0,65,arm.w,1).data;
                        if(!row || row.filter((v,k)=>k%4===3 && v>=128).length<60)
                            throw Error('Сужение рукава у плеча - '+actor.name);
                    }
                }
                if(custom && neutral(motion) && !(Math.abs(frame.headCenter-frame.torsoCenter)<=1 && Math.abs(frame.headTilt)<=.1)){
                    if(!actor.edits?.head && !actor.edits?.torso) throw Error('Голова смещена или наклонена в покое - '+actor.name);
                    warnings.add('проверьте положение головы после ручной правки');
                }
                if(custom && motion==='wave' && t>=1.2 && t<=2.8 && frame.open<.99)
                    throw Error('Ладонь не раскрывается - '+actor.name);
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
                if(separate(pixels,area)){
                    if(custom && motion==='wave' && !Object.keys(actor.edits||{}).length)
                        throw Error('Разрыв силуэта при приветствии - '+actor.name);
                    detached++;warnings.add('отдельные области - '+motion);
                }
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
            if(peak>base/8) warnings.add('проверьте резкие переходы - '+motion);
        }
    }
    return {total,edge,holes,drift,detached,warnings:[...warnings]};
}
