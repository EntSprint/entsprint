// Coordinates and absolute pivots are stored in the actor's native frame.
// FK chains keep accessories and cuffs attached through nested rotations.
export const motions = ['idle','correct','wrong','finish','wave','think','blink','dance'];
const loop = 4;
function sample(edit,t) {
    if (!edit?.frames?.length) return Number(edit?.angle)||0;
    const frames=[...edit.frames].sort((a,b)=>a.t-b.t);
    const next=frames.findIndex(f=>f.t>t);
    const a=frames[next<1 ? frames.length-1 : next-1], b=frames[next<0 ? 0 : next];
    const u=(t-a.t+(next===0 ? loop : 0))/(b.t-a.t+(next<1 ? loop : 0)||1);
    return a.angle+(b.angle-a.angle)*u*u*(3-2*u);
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
    const phase=t*Math.PI/2;
    const cycle=Math.sin(phase), beat=Math.sin(phase*4);
    const jump=motion==='finish' || motion==='dance';
    const happy=motion==='correct'||jump;
    const blink=motion==='blink'? Math.cos(phase*4)>.85 : Math.cos(phase-4.9)>.994;
    const wave=motion==='wave';
    const support=motion==='wrong';
    const compact=actor.style==='hd';
    const rise=jump?Math.max(0,Math.sin(phase*2))**2:0;
    const studio=actor.style==='studio';
    const lift=wave || happy ? .8+.17*beat : 0;
    const cheer=motion==='correct'?95+6*beat:104+8*beat;
    const pose={
        torso: motion==='dance'?cycle*2:0,
        head:support?6+beat*2.3:motion==='think'?-6+cycle:happy?3*beat:cycle*1.7,
        tail:(compact?2:6)*Math.sin(phase*2-.6),
        'arm-left':compact?0:happy?(studio?cheer:lift*51):support?22+cycle*4:cycle*2,
        'arm-right':studio ? (wave?-110+beat*6:happy?-cheer:support?-35-cycle*5:cycle*1.5)
            :(compact?-22:-64)*lift+(support?-10:cycle*1.5),
        'hand-right':studio ? (wave?-24+Math.cos(phase*4)*22:support?-47:happy?-10:0) : wave?beat*14:0,
        'hand-left':studio ? (support?46:happy?10:0):0,
        'leg-left':rise*(compact?1:5),
        'leg-right':rise*(compact?-1:-5),
        'foot-right':-rise*5,
        'foot-left':rise*5
    };
    pose['wing-left']=pose['arm-left'];
    pose['wing-right']=pose['arm-right'];
    ctx.translate(0,-rise*40);
    const byId=new Map(actor.layers.map(l=>[l.id,l]));
    function transform(id,depth=0) {
        const bone=byId.get(id);
        if (!bone || depth>12) return;
        if (bone.parent) transform(bone.parent,depth+1);
        const edit=edits[id];
        const x=edit?.px??bone.px, y=edit?.py??bone.py;
        ctx.translate(x,y);
        ctx.rotate(((pose[id]||0)+sample(edit,t))*Math.PI/180);
        if(id==='torso') ctx.scale(1,1+.007*Math.sin(phase*2));
        ctx.translate(-x,-y);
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
        ctx.drawImage(img,x,y,w,h);
        ctx.restore();
    }
    ctx.restore();
}
