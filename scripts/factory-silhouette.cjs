'use strict';
// Conservative front-facing pose detector. Require sustained negative space
// between the arms and torso, and separately between the legs.
function segment(data,{x,y,w,h}) {
    if(w/h>1.12 || w/h<.3) return;
    const row=t=>y+Math.round(t*h), center=x+w/2;
    const alpha=(u,v)=>data[4*(1024*v+u)+3]||0;
    const mid=([a,b])=>Math.round((a+b)/2);
    const rows=[];
    for(let v=y;v<y+h;v++){
        const spans=rows[v]=[];
        let start;
        for(let u=x;u<=x+w;u++) {
            if(alpha(u,v)>100) start??=u;
            else if(start!==undefined) {
                if(u-start>w*.035) spans.push([start,u]);
                start=undefined;
            }
        }
    }
    const arms=[],legs=[];
    for(let v=row(.37);v<row(.78);v++){
        const s=rows[v];
        if(s.length===3 && s[1][0]<center && s[1][1]>center && s[1][1]-s[1][0]>.19*w) arms.push(v);
    }
    for(let v=row(.72);v<row(.97);v++){
        const s=rows[v];
        if(s.length===2 && s[0][1]<=center+.06*w && s[1][0]>=center-.06*w) legs.push(v);
    }
    if(arms.length<h*.07 || legs.length<h*.09 || arms.at(-1)>=legs.at(-1)-.15*h) return;
    const armpit=arms[0], waist=arms.at(-1), hip=legs[0], ankle=row(.90);
    const measure=v=>rows[v].length===1?rows[v][0][1]-rows[v][0][0]:Infinity;
    let neck=row(.2);
    for(let v=neck;v<armpit-.04*h;v++) if(measure(v)<measure(neck)) neck=v;
    if(measure(neck)>.69*w || waist>=ankle || armpit-neck>.34*h) return;
    const shoulder=Math.round((neck+armpit)/2);
    const wrist=Math.round(waist-.056*h);
    const [left,chest,right]=rows[armpit];
    const lo=mid([left[1],chest[0]]), hi=mid([right[0],chest[1]]);
    const split=mid([rows[hip][0][1],rows[hip][1][0]]);
    const definitions=[['head',[center,neck],70,'torso'],['torso',[center,hip],20,null]];
    for(const [i,side] of ['left','right'].entries()) {
        const ax=i?hi:lo;
        const hand=mid(rows[arms[Math.floor(.8*arms.length)]][2*i]);
        const leg=mid(rows[hip][i]);
        const foot=mid(rows[legs[Math.floor(.75*legs.length)]][i]);
        definitions.push(['arm-'+side,[ax,shoulder],30,'torso'],['hand-'+side,[hand,wrist],60,'arm-'+side],
            ['leg-'+side,[leg,hip],10,'torso'],['foot-'+side,[foot,ankle],12,'leg-'+side]);
    }
    // A narrowing fingertip may fall below the span threshold before
    // the rest of the hand. Continue the last observed gaps briefly.
    let a=lo,b=hi;
    const handEnd=Math.min(hip,waist+.05*h);
    const labels=new Uint8Array(1024*1024), counts=new Uint32Array(10);
    for(let v=y;v<y+h;v++){
        const s=rows[v];
        if(v>=armpit && v<=waist && s.length===3 && s[1][0]<center && s[1][1]>center){
            a=mid([s[0][1],s[1][0]]);
            b=mid([s[1][1],s[2][0]]);
        }
        for(let u=x;u<x+w;u++) {
            if(!alpha(u,v)) continue;
            const id=v<neck?0:v<shoulder?1:v<handEnd && (u<a||u>=b)?(u<a?2:6)+(v>=wrist):
                v<hip?1:(u<split?4:8)+(v>=ankle);
            labels[1024*v+u]=id+1;
            counts[id]++;
        }
    }
    if(counts.some(n=>n<400)) return;
    return function* layers() {
        for(const [index,[id,pivot,z,parent]] of definitions.entries()){
            const pixels=Buffer.alloc(data.length);
            for(let i=0;i<labels.length;i++) if(labels[i]===index+1) pixels.writeUInt32LE(data.readUInt32LE(i*4),i*4);
            // The trousers sit behind the waistband. Extend the top of
            // each leg under the torso to avoid a translucent filter seam.
            if(id.startsWith('leg-')){
                for(let u=x;u<x+w;u++){
                    const at=hip*1024+u;
                    if(labels[at]!==index+1) continue;
                    for(let j=1;j<=8 && labels[at-j*1024]===2;j++)
                        pixels.writeUInt32LE(data.readUInt32LE(at*4),(at-j*1024)*4);
                }
            }
            // Continue joint colours beneath higher-z neighbours only.
            for(const [child,[cx,cy],depth,owner] of definitions) {
                if(owner!==id || depth<=z) continue;
                const r=Math.round(w*(child==='head'?.09:.045));
                for(let u=Math.round(cx)-r;u<=cx+r;u++){
                    const sign=child==='head'?1:-1;
                    let v=cy;
                    while(Math.abs(v-cy)<r && labels[1024*v+u]!==index+1) v+=sign;
                    if(Math.abs(v-cy)>=r) continue;
                    const sample=data.readUInt32LE(4*(1024*v+u));
                    for(let j=1;j<r;j++){
                        const p=1024*(v-j*sign)+u;
                        if(labels[p]!==definitions.findIndex(d=>d[0]===child)+1) break;
                        pixels.writeUInt32LE(sample,p*4);
                    }
                }
            }
            yield {id,pivot,z,parent,pixels};
        }
    };
}
// Find a matched pair of dark pupils on a front-facing head. Reject
// contours, asymmetric marks, narrow brows and low contrast artwork.
function findEyes(data,box) {
    const {x,y,w,h}=box;
    const mask=new Uint8Array(1024*1024);
    for(let v=y;v<y+h;v++) for(let u=x;u<x+w;u++){
        const i=v*1024+u,k=i*4;
        if(data[k+3]>180 && data[k]+data[k+1]+data[k+2]<155) mask[i]=1;
    }
    const candidates=[];
    for(let i=mask.indexOf(1);i!==-1;i=mask.indexOf(1,i+1)){
        const q=[i];
        mask[i]=0;
        let l=1024,r=0,t=1024,b=0;
        for(let j=0;j<q.length;j++){
            const p=q[j],u=p%1024,v=p>>10;
            l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
            for(const n of [p-1,p+1,p-1024,p+1024]) if(mask[n]) {mask[n]=0;q.push(n);}
        }
        const cx=(l+r)/2,cy=(t+b)/2,dx=r-l+1,dy=b-t+1;
        if(dx<w*.07||dx>w*.27||dy<dx*.68||dy>dx*1.6||q.length<.33*dx*dy||
           cy<y+h*.43||cy>y+h*.8||Math.abs(cx-x-w/2)>w*.29) continue;
        candidates.push({cx,cy,dx,dy});
    }
    for(const a of candidates) for(const b of candidates) {
        if(b.cx-a.cx<w*.24 || Math.abs(a.cy-b.cy)>h*.04 ||
           Math.abs(a.cx+b.cx-2*x-w)>w*.09 || Math.abs(a.dx-b.dx)>w*.04) continue;
        return [a,b].map(({cx,cy,dx,dy})=>{
            const rx=Math.min((b.cx-a.cx)*.48,Math.max(.11*w,dx*.79));
            const ry=Math.min(h*.19,Math.max(.12*h,dy*.78));
            const k=4*(Math.round(cy+.85*ry)*1024+Math.round(cx+Math.sign(cx-x-w/2)*rx*.84));
            return [cx,cy,rx,ry,'#'+data.subarray(k,k+3).toString('hex')];
        });
    }
}
module.exports={segment,findEyes};
