import {draw as drawRig} from './rig.mjs';

function ramp(value,start,end) {
    const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
    return t*t*(3-2*t);
}

// The vector collection shares the 2.15 scale and facial anchors in factory-art.cjs.
const wildVector=actor=>actor.style==='vector' && /^wild\d+$/.test(actor.species);
export function wildPose(actor,motion,t) {
    const i=actor.variant || Number(actor.species.slice(4)), phase=t*Math.PI/2, sway=Math.sin(phase);
    const beat=Math.sin(phase/2)**2, pulse=Math.sin(phase)**2;
    const wave=motion==='wave', dance=motion==='dance', thinking=motion==='think';
    const win=motion==='finish', jump=win||motion==='jump', correct=motion==='correct';
    const concern=motion==='wrong'?beat:0;
    const lift=wave?ramp(t,0,1.38)*(1-ramp(t,2.62,4)):0;
    const greet=lift*Math.sin(phase*3), joy=win||correct||dance?beat:0;
    const side=i%2?1:-1, step=dance?sway*beat:0;
    const [l,r,el,er]=[[-15,17,-23,12],[-6,19,-74,11],[-18,6,-10,68],
        [-12,20,-20,21],[-6,12,-64,41],[-19,14,-15,36]][i%6];
    const upL=joy*(win?55:side>0?26:7),upR=joy*(win?52:side<0?26:7);
    const pose={
        torso:.65*sway+step*6-1.5*lift+side*1.6*concern,
        head:(i%7-3)*.78-1.8*sway+3*greet-side*5*concern+5*step
            +(thinking?side*8*beat:motion==='nod'?7*sway*beat:correct?3*pulse:0),
        tail:0,'wing-left':0,'wing-right':0,
        'arm-left':l+sway+upL+step*15+4*lift,
        'arm-right':(r-sway-upR+step*15)*(1-lift)-48*lift,
        'hand-left':-3+7*step, 'hand-right':4+17*greet,
        'leg-left':0,'leg-right':0,'foot-left':0,'foot-right':0
    };
    const bends={
        'leg-left':0,'leg-right':0,'wing-right':0,
        'arm-left':el*(1-joy)+upL*.98+3*sway-16*concern,
        'arm-right':(er*(1-joy)-upR*.94-3*sway+34*concern)*(1-lift)-65*lift+4*greet
    };
    if(thinking) bends['arm-right']+=(108-er)*beat;
    const peak=Math.cos(phase-(1.5+i%13*.3));
    return {pose,bends,open:ramp(lift,.32,.94),dy:jump?-39*beat**3:0,
        breath:1+.009*sway-.024*concern-(jump ? .04 : motion==='nod' ? .028 : 0)*pulse,
        happy:Math.max(joy,.52*lift),support:concern,
        blink:motion==='blink'?ramp(Math.cos((t-.55)*Math.PI*2),.54,.999):ramp(peak,.98,.999)};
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


// Existing review manifests pin rig.mjs. Supply a complete pose through its transition API.
const previews=new WeakMap();
export function draw(ctx,actor,images,motion,t,items,edits,transition,portrait) {
    if(!wildVector(actor)) return drawRig(...arguments);
    let preview=previews.get(actor);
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
    face.clearRect(0,0,260,240);
    face.save();
    face.translate(-382,-170);
    wildFace(face,actor,frame,t);
    face.restore();
    return drawRig(ctx,preview.model,{...images,expression:preview.canvas},motion,t,items,edits,{from:frame,progress:0},portrait);
}
