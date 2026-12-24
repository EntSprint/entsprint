import {draw as drawRig} from './rig.mjs';

function ramp(value,start,end) {
    const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
    return t*t*(3-2*t);
}

// The vector collection shares the 2.15 scale and facial anchors in factory-art.cjs.
const wildVector=actor=>actor.style==='vector' && /^wild\d+$/.test(actor.species);
// Left and right shoulder and elbow angles. Legs stay planted while the chest turns.
const stances=[
    [-18,18,-16,16],[-13,21,-39,9],[-14,14,-18,18],[-9,12,-49,38],
    [-19,10,-10,61],[-10,19,-58,14],[-17,12,-16,41],[-9,9,-31,30]
];
const winged=new Set(['bat','eagle','dragon','flame','bee','butterfly','lady','feathers']);
export function wildPose(actor,motion,t) {
    const i=Number(actor.species.slice(4))||actor.variant;
    const {style=i%8,tier=1,feature}=actor.wild||{};
    const phase=t*Math.PI/2, sway=Math.sin(phase), pulse=sway*sway;
    const beat=Math.sin(phase/2)**2, swing=sway*beat;
    const wave=motion==='wave', dance=motion==='dance', thinking=motion==='think';
    const win=motion==='finish', jump=win||motion==='jump', correct=motion==='correct';
    const concern=motion==='wrong'?beat:0;
    const lift=wave?ramp(t,0,1.38)*(1-ramp(t,2.62,4)):0;
    const greet=lift*Math.sin(phase*(2+i%3)), joy=win||correct||dance?beat:0;
    const side=i%2?1:-1, step=dance?sway*beat:0;
    const [l,r,el,er]=stances[style];
    const accent=Math.sin(phase*2+i*.71), signature=(i*37%101)/100;
    const energy=.6+.15*tier, rest=tier>1?signature*6-3:0;
    const upL=joy*(win?44:side>0?20:7),upR=joy*(win?44:side<0?20:7);
    const pose={
        torso:.65*sway+step*6-1.5*lift+side*1.6*concern,
        head:(signature-.5)*7-(1.1+signature*1.6)*sway+3*greet-side*5*concern+5*step
            +(thinking?side*8*beat:motion==='nod'?7*sway*beat:correct?3*pulse:0),
        tail:winged.has(feature)?0:energy*(3*sway+1.6*accent+4*joy-4*concern),
        'wing-left':0,'wing-right':0,
        'arm-left':l+rest+sway+upL+step*12+4*lift,
        'arm-right':(r+rest-sway-upR+step*12)*(1-lift)-48*lift,
        'hand-left':-3+7*step, 'hand-right':4+17*greet,
        'leg-left':-rest,'leg-right':rest,'foot-left':rest,'foot-right':-rest
    };
    const bends={
        'leg-left':0,'leg-right':0,'wing-right':0,
        'arm-left':el*(1-joy)+upL*.78+2*sway-14*concern,
        'arm-right':(er*(1-joy)-upR*.8-2*sway+26*concern)*(1-lift)-65*lift+4*greet
    };
    if(thinking) bends['arm-right']+=(108-er)*beat;
    const peak=Math.cos(phase-(1.2+signature*4));
    const frame={pose,bends,open:ramp(lift,.32,.94),dy:jump?-39*beat**3:0,
        breath:1+(.006+signature*.007)*sway-.024*concern-(jump ? .04 : motion==='nod' ? .028 : 0)*pulse,
        happy:Math.max(joy,.52*lift),support:concern,
        blink:motion==='blink'?ramp(Math.cos((t-.55)*Math.PI*2),.54,.999):ramp(peak,.98,.999)};
    if(wave||correct||win)frame.blink*=1-Math.max(joy,lift);
    // Two independent flight feathers pivot at the shoulder blades.
    if(winged.has(feature)){
        const flutter=Math.sin(phase*(feature==='bee'?6:3)+i);
        pose['wing-left']=flutter*(2+joy*4)+4*joy-4*concern;
        pose['wing-right']=-pose['wing-left'];
    }
    const yes=correct?beat*energy:0, no=concern*energy;
    const flourish=accent*(yes+no);
    switch(style){
        case 0: // Deliberate nod, lower the head and breathe out.
            frame.breath+=.028*(yes-no);
            pose.head+=5*yes-3*no;
            break;
        case 1: // Clap, then draw one paw to the heart.
            bends['arm-left']-=88*yes+29*no;
            bends['arm-right']+=88*yes;
            pose.head+=4*flourish;
            break;
        case 2: // Double fist pump, shoulders drop on a miss.
            pose['arm-left']+=13*yes-6*no;
            pose['arm-right']-=13*yes-6*no;
            bends['arm-left']-=15*flourish;
            bends['arm-right']+=15*flourish;
            break;
        case 3: // Proud salute, slow head shake.
            pose['arm-right']-=23*yes;
            bends['arm-right']-=41*yes;
            pose.head+=no*8*sway;
            break;
        case 4: // Sway and fan out both arms.
            pose.torso+=5*flourish;
            pose['arm-left']+=12*yes;
            pose['arm-right']-=12*yes;
            pose.head-=5*no;
            break;
        case 5: // Bow, then pause with one paw raised.
            frame.breath-=.05*yes;
            pose.head+=5*yes+6*no;
            bends['arm-right']+=49*no;
            break;
        case 6: // Two small hops, curious tilt.
            frame.dy-=yes*(15+10*pulse);
            pose.torso+=4*no;
            pose.head-=7*no;
            break;
        case 7: // Spring upward, fold both paws in.
            frame.dy-=30*yes**3;
            pose['arm-left']+=15*yes;
            pose['arm-right']-=15*yes;
            bends['arm-left']-=34*no;
            bends['arm-right']+=22*no;
    }
    if(tier>=2){
        pose.head+=energy*accent+2*flourish;
        pose['hand-left']+=side*(4+signature*9)*(yes-no);
        pose['hand-right']-=side*flourish*9;
    }
    if(tier>=3){
        const turn=Math.sin(phase*(2+i%3)+signature*Math.PI);
        pose.torso+=turn*(.7+yes*2-no);
        pose.tail+=turn*(1+3*yes);
        bends['arm-left']+=turn*(2+yes*6-no*8);
        frame.blink=Math.max(frame.blink,no*ramp(t,1,1.5)*(1-ramp(t,1.5,1.8))*.8);
    }
    if(tier===4){
        // Anticipation and follow-through belong to the specific animal.
        const windup=(correct||motion==='wrong')?pulse:0;
        const reply=correct?swing:motion==='wrong'?-swing:0;
        switch(feature){
            case 'lion': pose.head+=8*reply; frame.breath+=.04*windup; break;
            case 'bat': pose['wing-left']+=6*reply; pose['wing-right']-=6*reply; break;
            case 'dragon': pose.head-=7*reply; frame.breath+=.042*reply; break;
            case 'tuft': pose.torso+=4*reply; pose.head-=7*windup; break;
            case 'plume': pose.tail+=5*reply; pose.head+=5*windup; break;
            case 'butterfly': frame.dy-=18*windup; pose.head+=6*reply; break;
            case 'scales': pose.torso-=5*reply; frame.breath-=.045*windup; break;
            case 'flame': pose['arm-left']+=16*windup; pose['arm-right']-=16*windup; break;
            case 'sting': pose.tail-=6*reply; pose['hand-left']+=20*windup; break;
            case 'eagle': frame.dy-=24*windup; pose['hand-right']-=22*reply; break;
            case 'peacock': pose.tail+=6*reply; pose.head-=6*reply; break;
            case 'tentacles': pose.tail+=7*reply; pose.torso-=4*reply; break;
            case 'coil': pose.head+=8*reply; pose.tail-=6*reply; break;
        }
    }
    if(actor.style==='illustrated'){
        // Illustrated sleeves point straight down. Vector arms start angled away from the torso.
        pose['arm-left']+=33;
        pose['arm-right']-=33;
        if(tier>=2){
            pose['arm-left']+=4*rest*(1-beat);
            pose['arm-right']+=3*rest*(1-beat);
        }
        frame.open=0;
        if(motion==='blink')frame.blink=ramp(Math.cos((t-.55)*Math.PI*2),.45,.999);
    }
    return frame;
}


function wildFace(ctx,actor,{happy,support,blink},t) {
    ctx.save();
    ctx.translate(512,83);
    ctx.scale(2.15,2.15);
    ctx.lineCap='round';
    ctx.strokeStyle=actor.palette[0];
    const glance=2.6*Math.sin(t*Math.PI/2)**5;
    for(const side of [-1,1]){
        ctx.save();
        ctx.translate(side*34,85);
        ctx.scale(side,1);
        const lift=happy*3+support*5;
        ctx.lineWidth=3.2;
        ctx.beginPath();
        ctx.moveTo(-12,-26-lift);
        ctx.quadraticCurveTo(0,-30-lift,11,-25+support*3);
        ctx.stroke();
        ctx.fillStyle='white';
        ctx.globalAlpha=(1-blink)*(.62+happy*.38);
        ctx.beginPath();
        ctx.arc(-3+side*glance,7,1.9+happy,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
    // Beaks and trunks have a cheek layer instead of an open mouth.
    const mouth=actor.layers.find(l=>l.id==='face-laugh');
    if(mouth?.y===364 && ![56,57,58,63,64,65,66,67,79,98].includes(actor.variant)){
        ctx.fillStyle=actor.palette[3];
        ctx.beginPath();
        ctx.ellipse(0,137,25,8,0,0,Math.PI*2);
        ctx.fill();
        ctx.lineWidth=3;
        ctx.beginPath();
        const y=134+support*6-happy*2;
        ctx.moveTo(-16-happy*3,y);
        ctx.quadraticCurveTo(0,142-support*10+happy*3,16+happy*3,y);
        ctx.stroke();
    }
    ctx.restore();
}


// Eyelid anchors are measured on each portrait, including asymmetric and profile views.
function portraitFace(ctx,actor,frame,t){
    const {happy,support,blink}=frame;
    const [left,right,y,rx,ry,dy]=actor.wild.eyes;
    const {width,height}=ctx.canvas;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.scale(width/120,height/120);
    ctx.lineCap='round';
    for(const x of [left,right]){
        if(!x)continue;
        ctx.save();
        ctx.translate(x,y+(x===right?dy:0));
        const side=x===left?-1:1;
        if(happy>.02){
            ctx.fillStyle='#f78777';
            ctx.globalAlpha=.33*happy;
            ctx.beginPath();
            ctx.ellipse(side*rx*.7,ry*1.33,rx*.94,ry*.34,0,0,2*Math.PI);
            ctx.fill();
        }
        if(support>.02){
            ctx.strokeStyle='#302132';
            ctx.lineWidth=1.8;
            ctx.globalAlpha=support*.94;
            ctx.beginPath();
            ctx.moveTo(-side*rx*.89,-ry-4);
            ctx.quadraticCurveTo(0,-ry-2,side*rx,-ry+1);
            ctx.stroke();
        }
        ctx.scale(rx*1.16,ry*1.12);
        const close=Math.max(blink,support*.27);
        if(close>.02){
            ctx.globalAlpha=1;
            ctx.beginPath();
            ctx.arc(0,0,1,0,Math.PI*2);
            ctx.clip();
            const shade=ctx.createLinearGradient(0,-1,0,1);
            shade.addColorStop(0,actor.palette[2]);
            shade.addColorStop(1,actor.palette[0]);
            ctx.fillStyle=shade;
            const line=close-1;
            ctx.beginPath();
            ctx.moveTo(-1,-1);ctx.lineTo(1,-1);ctx.lineTo(1,line);
            ctx.quadraticCurveTo(0,line+.23,-1,line);
            ctx.closePath();
            ctx.moveTo(-1,1);ctx.lineTo(1,1);ctx.lineTo(1,-line);
            ctx.quadraticCurveTo(0,-line+.21,-1,-line);
            ctx.fill();
            ctx.lineWidth=.15;
            ctx.strokeStyle='#251427';
            ctx.beginPath();ctx.moveTo(-1,line);ctx.quadraticCurveTo(0,line+.23,1,line);ctx.stroke();
        }else if(happy>.05){
            ctx.globalAlpha=happy;
            ctx.translate(-.19,-.26);
            const size=.42+.13*Math.sin(t*9);
            ctx.scale(size,size);
            ctx.fillStyle='#ffffff';
            ctx.fill(new Path2D('M0 -1Q0 0 1 0Q0 0 0 1Q0 0 -1 0Q0 0 0 -1'));
        }
        ctx.restore();
    }
    ctx.restore();
}


// Existing review manifests pin rig.mjs. Supply a complete pose through its transition API.
const previews=new WeakMap();
export function draw(ctx,actor,images,motion,t,items,edits,transition,portrait) {
    const illustrated=actor.style==='illustrated';
    if(!illustrated && !wildVector(actor)) return drawRig(...arguments);
    let preview=previews.get(actor);
    if(!preview && illustrated){
        const head=actor.layers.find(l=>l.id==='head');
        const canvas=document.createElement('canvas');
        canvas.width=head.w;
        canvas.height=head.h;
        const expression={...head,id:'expression',src:'expression',parent:'head',z:71};
        preview={canvas,model:{...actor,layers:[...actor.layers,expression]}};
        previews.set(actor,preview);
    }
    if(!preview){
        const canvas=document.createElement('canvas');
        canvas.width=260;
        canvas.height=240;
        const layers=actor.layers.filter(l=>l.id!=='face-smile')
            .map(l=>l.id.startsWith('leg-')?{...l,parent:null}:l);
        layers.push({id:'expression',src:'expression',parent:'head',x:382,y:170,w:260,h:240,z:70.5});
        preview={model:{...actor,layers},canvas};
        previews.set(actor,preview);
    }
    const frame=wildPose(actor,motion,t);
    if(transition){
        const u=ramp(transition.progress,0,1);
        for(const group of ['pose','bends']) for(const k in frame[group])
            frame[group][k]=transition.from[group][k]*(1-u)+frame[group][k]*u;
        for(const k of ['open','dy','breath','happy','support','blink'])
            frame[k]=transition.from[k]*(1-u)+frame[k]*u;
    }
    if(edits?.emotion==='smile') frame.happy=1;
    if(edits?.emotion==='calm') frame.happy=frame.support=0;
    if(edits?.emotion==='eyes') frame.blink=1;
    const face=preview.canvas.getContext('2d');
    if(illustrated){
        portraitFace(face,actor,frame,t);
        return drawRig(ctx,preview.model,{...images,expression:preview.canvas},motion,t,items,edits,{from:frame,progress:0},portrait);
    }
    face.clearRect(0,0,260,240);
    face.save();
    face.translate(-382,-170);
    wildFace(face,actor,frame,t);
    face.restore();
    return drawRig(ctx,preview.model,{...images,expression:preview.canvas},motion,t,items,edits,{from:frame,progress:0},portrait);
}
