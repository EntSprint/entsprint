'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const source = path.join(root, '.private/avatar-studio/sources/monkey/all/base');
const names = {abu:['Абу','monkey'], nick:['Ник','fox'], akela:['Акела','wolf'], diego:['Диего','leopard'], buklya:['Букля','owl']};
const size = 1024;
const raw = {width:size, height:size, channels:4};
const hash = data => createHash('sha256').update(data).digest('hex');
const svg = (body,transform) => Buffer.from(`<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg"><g transform="${transform}">${body}</g></svg>`);
const frame = 'translate(51 51) scale(2.4)';
const abuScale = 1024 / 1458;
const abuFrame = `translate(${329*abuScale} ${30*abuScale}) scale(${abuScale/.75})`;
const abuPoint = (x,y) => [(329+x/.75)*abuScale,(30+y/.75)*abuScale];
const point = (x,y) => [51+x*2.4,51+y*2.4];
const render = data => sharp(data).ensureAlpha().raw().toBuffer();

function bounds(data) {
    let x=size, y=size, r=-1, b=-1;
    for (let i=3; i<data.length; i+=4) {
        if (data[i]<8) continue;
        const col=(i>>2)%size, row=(i>>12);
        x=Math.min(x,col); y=Math.min(y,row); r=Math.max(r,col); b=Math.max(b,row);
    }
    if (r<x || b<y) throw Error('Пустой слой. Проверьте прозрачность и размер исходника.');
    return {x,y,w:r-x+1,h:b-y+1};
}

async function add(state,id,pixels,pivot,z,parent='torso',origin='source') {
    const {actor,dir} = state;
    const {x,y,w,h}=bounds(pixels);
    const src = actor.id+'-'+id+'.png';
    const file = await sharp(pixels,{raw}).extract({left:x,top:y,width:w,height:h}).png().toBuffer();
    await fs.writeFile(path.join(dir,src),file);
    actor.layers.push({id,src,x,y,w,h,px:Math.round(pivot[0]),py:Math.round(pivot[1]),z,parent,origin,sha256:hash(file)});
}

// Coordinates in a 600 px wide working crop of the approved 2048 master.
// Underpaint is confined to derivatives, always behind original pixels.
const joints = {
    tail: [385,618,5,`<defs><linearGradient id="t" x1="0" y1="0" x2=".42" y2=".58">
        <stop stop-color="#8c4020"/><stop offset=".74" stop-color="#8d4122"/><stop offset="1" stop-color="#6f321b"/></linearGradient></defs>
        <path d="M441 579 Q482 554 503 529 L529 555 Q495 585 463 604Z" fill="url(#t)" stroke="#662a15" stroke-width="2"/>`],
    torso: [300,580,20,`<path fill="#8d4020" d="M263 338 H337 V386 H263Z M212 398 Q239 371 264 386 L272 447 L230 466Z M388 398 Q361 371 336 386 L328 447 L370 466Z M218 555 H382 L376 621 H224Z"/>`],
    head: [300,346,70,'']
};
for (const [side,sign] of [['left',-1],['right',1]]) {
    const x = dx => 300 + sign*dx;
    const disk = (dx,y,r,color) => `<circle cx="${x(dx)}" cy="${y}" r="${r}" fill="${color}"/>`;
    joints['arm-'+side]=[x(92),421,30,disk(89,425,24,'#9c4925')+disk(197,577,20,'#954521')];
    joints['hand-'+side]=[x(199),579,60,'','arm-'+side];
    joints['leg-'+side]=[x(57),608,10,disk(56,608,39,'#8c4021')];
    joints['foot-'+side]=[x(85),892,12,'','leg-'+side];
}

function lids(eyes) {
    return eyes.map(([x,y,r,h,color]) => `<g transform="translate(${x} ${y}) scale(${r/40} ${h/39})">
        <ellipse rx="40" ry="39" fill="${color}"/>
        <path d="M-31 6Q0 -18 31 6" fill="none" stroke="#3d211d" stroke-width="6" stroke-linecap="round"/>
    </g>`).join('');
}
async function face(state,parts,transform,pivot) {
    for(const [id,part] of Object.entries(parts)) {
        await add(state,'face-'+id,await render(svg(part,transform)),pivot,71,'head','expression');
    }
}
async function abu(state) {
    const {actor}=state;
    const master = await fs.readFile(path.join(source,'body-reference.png'));
    actor.sources.master=hash(master);
    actor.style='studio';
    actor.repairs=['Хвост за запястьем, шея и суставы дополнены под исходными пикселями по геометрии мастера.'];
    const registered = input=>input.extract({left:295,top:590,width:1458,height:1458}).resize(size).ensureAlpha().raw().toBuffer();
    const baseline=await registered(sharp(master));
    const coverage=Buffer.alloc(size*size);
    for(const [id,[x,y,z,under,parent]] of Object.entries(joints)) {
        const data = await fs.readFile(path.join(source,id+'.png'));
        actor.sources[id]=hash(data);
        const im=sharp(data);
        const {width,height,hasAlpha}=await im.metadata();
        if(width!==2048 || height!==2048 || !hasAlpha) throw Error('Неверный размер или прозрачность слоя Абу - '+id);
        const original=await registered(im);
        const pixels=under ? await sharp(original,{raw}).composite([{input:svg(under,abuFrame),blend:'dest-over'}]).raw().toBuffer() : original;
        for(let k=0;k<coverage.length;k++) {
            const a=pixels[k*4+3];
            coverage[k]=a+Math.round((255-a)*coverage[k]/255);
        }
        await add(state,id,pixels,abuPoint(x,y),id.startsWith('foot')?9:z,id==='torso'?null:parent,under?'source+underpaint':'source');
    }
    let overlap=0,union=0;
    for(let k=0;k<coverage.length;k++) {
        const a=baseline[k*4+3]>128, b=coverage[k]>128;
        if(a||b) union++;
        if(a&&b) overlap++;
    }
    actor.silhouetteIoU=overlap/union;
    if(!(actor.silhouetteIoU>=.98)) throw Error('Сборка Абу не совпадает с силуэтом мастера. Проверьте регистрацию слоёв.');
    await face(state,{
        blink:lids([[247,237,36,38,'#f9be86'],[360,237,36,38,'#f9be86']]),
        laugh:`<path d="M252 297 Q303 334 355 297 C344 345 265 345 252 297" fill="#542315" stroke="#682c17" stroke-width="3"/>
        <path d="M278 326Q302 313 328 326Q304 338 278 326" fill="#f58076"/>`,
        smile:[227,378].map(x=>`<ellipse cx="${x}" cy="293" rx="21" ry="10" fill="#ff7571" opacity=".41"/>`).join('')
    },abuFrame,abuPoint(300,346));
}

async function buildActor({id,prompt='',image,dir,publicOnly=false,variant=0}) {
    if(id!=='custom' && !Object.hasOwn(names,id)) throw Error('Неизвестный персонаж');
    await fs.mkdir(dir,{recursive:true});
    const actor={id,name:names[id]?.[0]||'Новый персонаж',species:names[id]?.[1]||'custom',width:size,height:size,layers:[],warnings:[],sources:{},motions:['idle','correct','wrong','finish','wave','blink','think','dance','nod','jump']};
    const state={actor,dir};
    if(!publicOnly && id==='abu' && await fs.access(path.join(source,'body-reference.png')).then(()=>true,()=>false)) await abu(state);
    else if(id==='custom' && image) await reference(state,image);
    else if(id==='custom') await concept(state,prompt,variant);
    else await legacy(state);
    if(id==='custom' && actor.style==='hd' && actor.palette){
        // GradeUp masters have 385-404 px heads on a 1024 px canvas, excluding separate ears.
        const head=actor.layers.find(l=>l.id==='head');
        const lids=actor.layers.find(l=>l.id==='face-blink');
        if(head.w<360 || head.w>415 || head.h>390 || lids.w>head.w*.62 || lids.h>80)
            throw Error('Пропорции головы или глаз выходят за пределы стиля GradeUp');
    }
    actor.layers.sort((a,b)=>a.z-b.z);
    actor.anatomy={
        version:2,
        method:['studio','illustrated'].includes(actor.style)?'registered-layers':actor.style==='hd'?'registered-contours':
            actor.style==='reference'?(actor.layers.length>1?'silhouette-gaps':'single'):'vector',
        chains:actor.layers.filter(l=>/^(hand|foot)-/.test(l.id)).map(l=>['torso',l.parent,l.id]),
        bakedClothes:actor.style==='reference'?null:['hd','illustrated'].includes(actor.style)||actor.style.startsWith('vector'),
        masks:Object.fromEntries(actor.layers.map(l=>[l.id,l.sha256]))
    };
    return actor;
}

// Hand registered cut lines on the five existing GradeUp HD illustrations.
// Each cut is expressed at 384 px, then rasterized against the actual source.
const cuts = {
    nick: [154,249,144,245,333,143, [167,222,94,18,'#ed8c38'], 'M98 123 L130 137 Q195 178 260 134 L300 121'],
    akela: [152,250,143,256,338,146, [171,222,93,17,'#f0e7da'], 'M97 121 L147 141 Q199 178 250 139 L299 122'],
    diego: [152,253,144,256,338,145, [163,223,87,16,'#f6f1e9'], 'M97 121 L144 143 Q194 174 247 143 L299 121'],
    buklya: [149,246,143,250,325,141, [168,229,91,21,'#ffe5bd'], 'M96 131 L142 143 Q195 167 247 144 L290 133'],
    abu: [154,248,146,250,335,144, [179,230,86,17,'#ffd599'], 'M99 119 L138 138 Q201 175 257 137 L300 115']
};

// Independent shoulder, armpit and curved wrist seams for the five HD
// masters. The old horizontal hand mask carried a strip of cuff up the arm.
const sleeves={
    monkey:[252,181,270,255,'M248 163 Q247 176 243 189 Q245 217 250 229 Q251 237 247 241 L252 246','M254 261 Q267 251 288 256'],
    fox:[247,180,266,250,'M246 164 Q246 173 241 186 L242 215 Q251 228 245 236 L249 245','M249 256 Q262 246 282 252'],
    wolf:[255,181,273,257,'M257 164 Q254 178 248 189 L247 219 Q259 236 251 246 L257 251','M254 265 Q269 252 291 259'],
    leopard:[256,181,275,257,'M257 165 Q253 180 250 188 L250 219 Q261 239 256 246 L259 251','M257 263 Q273 251 294 257'],
    owl:[249,182,266,252,'M250 164 Q244 178 242 191 L248 226 Q253 236 249 241 L250 246','M249 260 Q267 248 287 252']
};

async function legacy(state,provided,bodyOnly=false) {
    const {actor}=state;
    const species=bodyOnly?'fox':actor.species;
    actor.style='hd';
    actor.warnings.push('Исходная одежда вписана в рисунок. Проверьте манжеты и пояс в движении.');
    if(species==='monkey') actor.warnings.push('Мастер Studio отсутствует. Использована версия из каталога GradeUp.');
    const input=provided || await fs.readFile(path.join(root,'assets/mascots-hd',species+'.png'));
    actor.sources.master=hash(input);
    const pixels=await sharp(input).resize(922,922).ensureAlpha().extend({top:51,left:51,right:51,bottom:51,background:'#0000'}).raw().toBuffer();
    const [left,right,hip,cuff,ankle,wrist,[lx,rx,ey,r,c],neck]=cuts[species==='monkey'?'abu':Object.keys(names).find(k=>names[k][1]===species)];
    const limb=species==='owl'?'wing':'arm';
    const edge={fox:247,wolf:252,leopard:255,owl:249,monkey:249}[species];
    const [sx,sy,wx,wy,sleeve,hem]=sleeves[species];
    actor.repairs=['Скрытые участки плеча, запястья и боковой шов восстановлены на производных слоях.'];
    const pieces=[
        ['head',196,146,70,neck+' V0 H80Z'],
        ['hand-left',wrist,242,60,'M124 252 Q138 220 158 230 L176 237 L176 247 L164 247 Q159 263 143 270Z',limb+'-left'],
        ['hand-right',wx,wy,60,hem+(species==='leopard'?' H320 V311 H256 V272Z':' H320 V311 H247Z'),limb+'-right'],
        [limb+'-left',142,181,30,`M92 145 L136 154 Q169 185 ${left-8} 206 L${left+2} 231 L134 271 H96Z`],
        [limb+'-right',sx,sy,30,sleeve+' V267 H320 V163Z'],
        ['tail',hip+5,291,5,`M0 193 L95 210 L103 258 L${hip+4} 260 L${hip+3} 310 L${hip-3} 328 L119 368 H0Z`],
        ['torso',195,cuff,20,`M110 121 H288 L249 ${cuff} Q196 ${cuff+17} 130 ${cuff} Z`,null],
        ['foot-left',160,ankle,12,`M80 ${ankle-3} Q148 ${ankle-5} 196 ${ankle+8} V384 H80Z`,'leg-left'],
        ['foot-right',232,ankle,12,`M196 ${ankle+8} Q245 ${ankle-4} 335 ${ankle-4} V384 H196Z`,'leg-right'],
        ['leg-left',172,260,10,'M0 0 H197 V384 H0Z'],
        ['leg-right',221,260,10,'M0 0 H384 V384 H0Z']
    ];
    const mask=await render(svg(pieces.map(([, , , ,d],i)=>`<path shape-rendering="crispEdges" fill="rgb(${16*(i+1)},0,0)" d="${d}"/>`).reverse().join(''),frame));
    // Keep one extracted 4 MiB plane at a time on the developer laptop.
    const layer=Buffer.alloc(pixels.length);
    for(const [i,[id,x,y,z,,parent]] of pieces.entries()) {
        if(bodyOnly && (id==='head'||id==='tail')) continue;
        layer.fill(0);
        for(let k=0;k<pixels.length;k+=4) {
            if(pixels[k+3] && mask[k]===16*(i+1)) pixels.copy(layer,k,k,k+4);
        }
        // The fox tail crosses the left sleeve mask below the cuff.
        if(bodyOnly && id==='arm-left') layer.fill(0,655*size*4);
        if(bodyOnly && id.startsWith('hand-')){
            // Retain the original shading and outlines under the custom fur.
            const rgb=actor.palette[0].slice(1).match(/../g).map(v=>parseInt(v,16));
            for(let k=0;k<layer.length;k+=4) if(layer[k+3] && layer[k]>layer[k+2]+12){
                const light=layer[k]/212;
                for(let j=0;j<3;j++) layer[k+j]=Math.round(rgb[j]*light);
            }
        }
        // Remove isolated fragments caused by mask antialiasing.
        for(let k=4;k<layer.length-4;k+=4) {
            if(layer[k+3] && !(layer[k-1] || layer[k+7])) layer[k+3]=0;
        }
        // The lower hand and waist can overlap a leg's bounding rectangle.
        // Retain its main connected component, not detached cuff fragments.
        if(id==='leg-right' && ['wolf','leopard'].includes(species)) {
            for(let v=0;v<51+2.4*308;v++)
                layer.fill(0,4*(v*size+Math.round(51+2.4*252)),4*(v+1)*size);
        }
        if(id==='leg-right' || id==='hand-right' || id===limb+'-right') {
            const queue=new Uint32Array(size*size);
            const visited=new Uint8Array(size*size);
            let start=0,end=0,best=0,count=0;
            function visit(i) {
                if(!visited[i] && layer[i*4+3]>=8) {
                    visited[i]=1;
                    queue[end++]=i;
                }
            }
            for(let i=0;i<visited.length;i++) {
                const from=end;
                visit(i);
                while(start<end) {
                    const p=queue[start++];
                    visit(p-1); visit(p+1); visit(p-size); visit(p+size);
                }
                if(end-from>count) { count=end-from; best=from; }
            }
            for(let k=0;k<end;k++) if(k<best || k>=best+count) layer[queue[k]*4+3]=0;
        }
        if(id===limb+'-right') {
            // Round the socket behind the original linework, never paint
            // over the hand or elongate the striped cuff by edge extrusion.
            // Avoid a pointed seam when the shoulder swings out of the torso.
            for(let k=3;k<layer.length;k+=4) {
                if(!layer[k]) continue;
                const x=((k>>2)%size-51)/2.4, y=((k>>12)-51)/2.4;
                if((y<sy && Math.hypot(x-sx,y-sy)>14) || y>wy+7) layer[k]=0;
            }
            const backing=`<circle cx="${sx}" cy="${sy}" r="14" fill="#21345b"/>
                <circle cx="${wx}" cy="${wy-1}" r="10" fill="#111c37"/>`;
            const rounded=await sharp(layer,{raw}).composite([{input:svg(backing,frame),blend:'dest-over'}]).raw().toBuffer();
            await add(state,id,rounded,point(x,y),z,parent,'mask+underpaint');
        } else if(id==='torso' || id.startsWith('leg')) {
            const back=Buffer.from(layer);
            for(let k=0;k<layer.length;k+=4) {
                if(!layer[k+3]) continue;
                for(const step of [-4096,4096]) {
                    if(layer[k+step+3]) continue;
                    for(let j=1;j<=22;j++) {
                        const n=k+step*j;
                        if(!pixels[n+3] || layer[n+3] || pieces[Math.round(mask[n]/16)-1][3]<=z) break;
                        if(id.startsWith('leg') && (n>>2)%size>51+2.4*edge) break;
                        if(id==='torso' && step>0) break;
                        layer.copy(back,n,k,k+4);
                    }
                }
            }
            if(id==='torso') {
                const seam=`${bodyOnly?'<circle cx="246" cy="177" r="16" fill="#21345b"/>':''}<path d="M${sx-16} 163 Q${sx+3} 165 ${sx} 184 L${sx-3} 227 Q${sx-4} 236 ${sx-13} 238 Z" fill="#162544" stroke="#0b1324" stroke-width="2"/>`;
                const closed=await sharp(back,{raw}).composite([{input:svg(seam,frame),blend:'dest-over'}]).raw().toBuffer();
                await add(state,id,closed,point(x,y),z,parent,'mask+extension+underpaint');
            } else await add(state,id,back,point(x,y),z,parent,'mask+extension');
        } else await add(state,id,layer,point(x,y),z,parent,'mask');
    }
    if(bodyOnly) return;
    await face(state,{blink:lids([[lx,ey,r,r*.91,c],[rx,ey,r,r*.91,c]]),
        smile:[lx-9,rx+9].map(x=>`<ellipse cx="${x}" cy="${ey+r+4}" rx="10" ry="4" fill="#fb8270" opacity=".48"/>`).join('')},frame,point(196,146));
}

// A border flood removes only a contiguous matte. Deliberately do not
// classify matching patches inside the character as background.
function matte(pixels) {
    const n=size*size;
    // One noisy or occluded corner must not disable a uniform matte.
    const corners=[0,size-1,n-1,n-size].filter(i=>pixels[4*i+3]>=245);
    const close=(i,j)=>Math.max(...[0,1,2].map(k=>Math.abs(pixels[4*i+k]-pixels[4*j+k])))<23;
    const background=corners.find(i=>corners.filter(j=>close(i,j)).length>=3);
    if(background===undefined)return false;
    const same=i=>close(i,background);
    const queue=new Uint32Array(n), seen=new Uint8Array(n);
    let a=0,b=0;
    function visit(i) {
        if(seen[i] || !same(i)) return;
        seen[i]=1;
        queue[b++]=i;
        pixels[4*i+3]=0;
    }
    for(let j=0;j<size;j++) {
        visit(j); visit(n-1-j); visit(j*size); visit(j*size+size-1);
    }
    while(a<b) {
        const i=queue[a++];
        if(i%size) visit(i-1);
        if(i%size<size-1) visit(i+1);
        if(i>=size) visit(i-size);
        if(i<n-size) visit(i+size);
    }
    return true;
}

async function reference(state,image) {
    const {actor}=state;
    const input=await fs.readFile(image);
    actor.sources.reference=hash(input);
    const im=sharp(input,{limitInputPixels:16777216});
    const meta=await im.metadata();
    if(!['png','jpeg','webp'].includes(meta.format) || meta.pages>1) throw Error('Нужен один растровый кадр.');
    // Re-use registered masks only for exact decoded pixel matches.
    const decoded=async data=>hash(await sharp(data).ensureAlpha().raw().toBuffer());
    if(meta.width===meta.height && meta.width===1254) {
        const fingerprint=await decoded(input);
        for(const [name,species] of Object.values(names)) {
            const file=path.join(root,'assets/mascots-hd',species+'.png');
            if(fingerprint!==await decoded(file)) continue;
            Object.assign(actor,{name,species});
            return legacy(state,input);
        }
    }
    if(meta.width===2048 && meta.height===2048) {
        const master=path.join(source,'body-reference.png');
        if(await fs.access(master).then(()=>true,()=>false) && await decoded(input)===await decoded(master)) {
            Object.assign(actor,{name:'Абу',species:'monkey'});
            return abu(state);
        }
    }
    const pixels=await im.resize(size,size,{fit:'fill'}).toColourspace('srgb').ensureAlpha().raw().toBuffer();
    const removed=matte(pixels);
    const {x,y,w,h}=bounds(pixels);
    if(!pixels.some((v,i)=>i%4===3 && v===0)) throw Error('Не удалось выделить силуэт. Загрузите PNG с прозрачностью или однотонным фоном.');
    const ratio=w*meta.width/(h*meta.height);
    const width=Math.max(1,Math.round(900*Math.min(1,ratio))),height=Math.max(1,Math.round(900*Math.min(1,1/ratio)));
    const imageData=await sharp(pixels,{raw}).extract({left:x,top:y,width:w,height:h})
        .resize(width,height,{fit:'fill'}).png().toBuffer();
    const result=await sharp({create:{...raw,background:'#0000'}})
        .composite([{input:imageData}]).raw().toBuffer();
    actor.name='По референсу';
    actor.style='reference';
    if(removed) actor.repairs=['Однотонный фон удалён от края изображения. Проверьте контур.'];
    const split=require('./factory-silhouette.cjs').segment(result,bounds(result));
    if(split) {
        actor.warnings.push('Суставы оценены по просветам силуэта. Проверьте шею, кисти и стопы в движении.');
        actor.repairs??=[];
        actor.repairs.push('Скрытые части суставов восстановлены цветом соседних пикселей.');
        for(const {id,pivot,z,parent,pixels} of split()) {
            await add(state,id,pixels,pivot,z,parent,'silhouette+underpaint');
            if(id==='head'){
                const eyes=require('./factory-silhouette.cjs').findEyes(pixels,bounds(pixels));
                if(eyes) await face(state,{blink:lids(eyes)},'translate(0 0)',pivot);
                else actor.warnings.push('Нет уверенной пары глаз для моргания');
            }
        }
        return;
    }
    actor.warnings.push('Незнакомый силуэт. Доступно движение целого рисунка. Для жестов и одежды нужны отдельные слои в Studio.');
    await add(state,'torso',result,[512,700],20,null,removed?'matte':'source');
}

const speciesList=[
    ['hippo','Бегемот',/бегемот|гиппопотам|hippo/i,'#7369ab','#c4b6f2','#423454'],
    ['bear','Медвежонок',/медве|мишк|bear/i,'#7c432f','#e49d64','#482432'],
    ['rabbit','Зайчонок',/заяц|зайч|кролик|зайк|rabbit|bunny/i,'#a68db5','#f7e1ff','#482432'],
    ['raccoon','Енот',/енот|raccoon/i,'#738ea4','#d1e5ee','#283140'],
    ['cat','Котёнок',/кошк|кот[аёик]|кот$|cat\b|kitten/i,'#c66b31','#ffc775','#482432'],
    ['red-panda','Красная панда',/панд|panda/i,'#cc4f27','#ffb242','#482432']
];
const illustrated=require('./factory-illustrated.cjs');
const {rows,drawWild}=require('./factory-wild.cjs');
function wildlife(prompt){
    const match=([name])=>prompt==='Фауна - '+name.replaceAll('-',' ');
    return (illustrated.available() && illustrated.roster.find(match)) || rows.find(match);
}
function speciesFor(prompt){return wildlife(prompt)?'wild': speciesList.find(row=>row[2].test(prompt))?.[0];}

async function concept(state,prompt,variant) {
    const {actor}=state;
    const flat=/плоск|вектор|flat|стикер/i.test(prompt);
    const wild=wildlife(prompt);
    if(wild && illustrated.roster.includes(wild)){
        return illustrated.build(state,wild,illustrated.roster.indexOf(wild)+1,variant);
    }
    const spec=wild?['wild'+(rows.indexOf(wild)+1),wild[0],null,'#'+wild[1],'#fff0d2','#30243b']:speciesList.find(row=>row[2].test(prompt));
    if(!spec) throw Error('Нет такого вида в конструкторе. Выберите другой вид, добавьте референс или выберите генератор изображений.');
    const [species,name,,base,highlight,dark]=spec;
    const hippo=species==='hippo',bear=species==='bear',rabbit=species==='rabbit',cat=species==='cat';
    const cream='#fff1d0';
    let [coat,light]=/фиолет|лилов/i.test(prompt)?['#8142a5','#f3afdc']:/синяя|голубой|голубая/i.test(prompt)?['#287cb3','#98f3ff']:[base,highlight];
    if(hippo && coat===base) [coat,light]=[
        [base,highlight],['#6258a2','#b5afff'],['#347482','#8ed9d7'],['#955581','#ffc2d9'],['#526b9a','#accfff']
    ][variant%5];
    const seed=Buffer.from(hash(species+'-'+variant),'hex');
    const tint=variant ? (variant%2?1:-1)*(11+seed[0]%21) : 0;
    const fur='#'+coat.slice(1).match(/../g).map((v,i)=>Math.max(0,Math.min(255,parseInt(v,16)+tint*(i===2?-1:1))).toString(16).padStart(2,'0')).join('');
    const iris=['#a55226','#368687','#5471c2','#8e4b97','#b07826'][variant%5];
    actor.name=name;
    actor.species=species;
    actor.variant=variant;
    actor.tempo=.94+seed[1]/2100;
    actor.palette=[dark,cream,fur,light];
    actor.style=flat?'vector-flat':'vector';
    const crest=[
        '',
        '<path fill="#ffda75" d="M192 30l5 9 11 1-8 8 2 10-10-5-10 5 2-10-8-8 11-1Z"/>',
        `<path fill="${cream}" d="M178 34 Q160 17 184 23 L174 11 Q208 6 209 35 Q198 48 183 52 L190 39Z"/>`,
        '<path fill="#fff1d0" d="M192 57 Q165 41 182 35 Q190 33 192 41 Q198 28 207 38 Q211 45 192 57Z"/>'
    ][variant%4];
    const spots=crest + Array.from({length:3+seed[2]%4},(_,i)=>
        `<circle cx="${crest?122+i*5:174+i*7}" cy="${(crest?61:47)+seed[i+3]%10}" r="${1+seed[i+10]%(crest?2:4)}" fill="${cream}" stroke="none" opacity=".78"/>`).join('');
    const jacket=['#506ca1','#279986','#cc5251','#8558bb','#e59a35','#428aca','#bb537e','#528958','#516078','#1499b6'][Math.floor(variant/2)%10];
    const badge=['M192 177l6 10 11 1-8 8 2 10-11-5-11 5 2-10-8-8 11-1Z','M177 185l15 9 15-9v8l-15 9-15-9Z','M194 176l-14 17h10l-3 13 17-20h-11Z','M177 183l15 4 15-4v14l-15 4-15-4Z'][Math.floor(variant/5)%4];
    const definitions=`<defs>
        <radialGradient id="muzzle" cy=".32" r=".75"><stop stop-color="#fffdf3"/><stop offset=".74" stop-color="#fff0d2"/><stop offset="1" stop-color="#dfae82"/></radialGradient>
        <radialGradient id="iris" cy=".24" r=".8"><stop stop-color="#170f20"/><stop offset=".72" stop-color="#351b2a"/><stop offset="1" stop-color="${iris}"/></radialGradient>
        <linearGradient id="coat" x2="0" y2="1"><stop stop-color="${flat?fur:light}"/><stop offset=".8" stop-color="${fur}"/></linearGradient>
        <linearGradient id="sweater" x2=".4" y2="1"><stop stop-color="${flat?'#384975':jacket}"/><stop offset=".62" stop-color="${flat?'#384975':jacket}"/><stop offset="1" stop-color="${flat?'#384975':'#172448'}"/></linearGradient>
        <linearGradient id="denim" x2="0" y2="1"><stop stop-color="#192d54"/><stop offset="1" stop-color="#375489"/></linearGradient>
    </defs>`;
    const layer=(id,part,pivot,z,parent)=>add(state,id,
        // Resolve all generated vectors locally. No prompt text enters XML.
        part,pivot,z,parent,'procedural');
    const raster=(body,transform=frame)=>render(svg(definitions+`<g stroke="${dark}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g>`,transform));
    const reflect=(s,body)=>`<g transform="${s===1?'translate(384 0) scale(-1 1)':'translate(0 0)'}">${body}</g>`;
    const both=body=>reflect(-1,body)+reflect(1,body);
    if(flat || variant || wild){
        for(const [side,sign] of [['left',-1],['right',1]]) {
            const drawPart=(name,body,x,y,z,parent)=>raster(reflect(sign,body)).then(data=>
                layer(name+'-'+side,data,point(sign<0?x:384-x,y),z,parent));
            await drawPart('leg','<path fill="url(#denim)" d="M133 231 L194 228 L183 338 L135 338Z"/><path fill="#59799f" d="M131 324 H184 V338 H132Z"/>',162,247,10);
            await drawPart('foot','<path fill="#fffaf0" d="M134 334 Q155 343 182 334 L182 366 H110 Q104 343 134 334Z"/><path fill="none" stroke="#586590" d="M118 359 H177 M138 344 L148 348 M129 350 L139 354"/>',155,336,12,'leg-'+side);
            await drawPart('arm','<path fill="url(#sweater)" d="M162 171 Q145 143 125 165 Q96 193 86 230 L117 248 L155 201Z"/><path fill="#182544" d="M87 221 L122 235 L117 250 L82 235Z"/>',139,180,30);
            await drawPart('hand',`<path fill="${dark}" d="M87 235 C50 266 106 287 106 257 Q121 259 112 247Z"/><path d="M79 248 L85 243" stroke="#946978"/>`,98,242,32,'arm-'+side);
        }
        await layer('torso',await raster(`<path fill="url(#sweater)" d="M131 162 Q192 130 253 162 L249 216 L256 249 Q192 269 128 249 L135 216Z"/>
            <path fill="#24335d" d="M153 201 Q192 211 231 201 Q228 219 238 226 Q191 238 146 226 Q158 214 153 201"/>
            <path fill="#223959" d="M135 139 Q192 168 249 139 L254 161 Q192 195 130 161Z"/>
            ${variant?'<path fill="#ffe9af" stroke-width="1.6" d="'+badge+'"/>':''}
            ${both('<path stroke="#f2e3bb" d="M166 170 L164 196"/>')}`),point(192,235),20,null);
    } else await legacy(state,null,true);
    if(wild){
        const {name,coat,head,blink,smile,laugh}=drawWild(wild);
        actor.name=name;
        actor.palette[2]=coat;
        const transform='translate(512 83) scale(2.15)';
        const wrap=part=>`<g stroke="#30243b" stroke-linecap="round" stroke-linejoin="round">${part}</g>`;
        await layer('head',await render(svg(wrap(head),transform)),point(192,149),70);
        await face(state,{blink:wrap(blink),smile:wrap(smile),laugh:wrap(laugh)},transform,point(192,149));
        return;
    }
    if(!flat){
        actor.style='hd';
        const ink='#201925', ivory='#fff5df';
        const width=hippo?2.02+seed[18]%9/100:1.83+seed[18]%9/100;
        const torso=actor.layers.find(l=>l.id==='torso');
        const axis=variant?534:Math.round(torso.x+torso.w/2);
        const neck=[axis,409], headFrame=`translate(${axis} 409) scale(${width} 2.26) translate(-192 -151)`;
        const defs=`<defs>
          <radialGradient id="pelt" cx=".36" cy=".24" r=".8"><stop stop-color="${light}"/><stop offset=".56" stop-color="${fur}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
          <linearGradient id="ivory" x2=".15" y2="1"><stop stop-color="#fffdf2"/><stop offset=".7" stop-color="#f4e4cd"/><stop offset="1" stop-color="#b9a092"/></linearGradient>
          <linearGradient id="nose" x2=".1" y2="1"><stop stop-color="#716675"/><stop offset=".46" stop-color="#302535"/><stop offset="1" stop-color="#130f19"/></linearGradient>
          <radialGradient id="skin" cx=".4" cy=".22" r=".79"><stop stop-color="#dbb6b4"/><stop offset=".64" stop-color="#b48086"/><stop offset="1" stop-color="#694953"/></radialGradient>
          <linearGradient id="gem" x2="0" y2="1"><stop stop-color="#14111b"/><stop offset=".7" stop-color="${iris}"/><stop offset="1" stop-color="#f0d196"/></linearGradient>
        </defs>`;
        const paint=(body,transform=headFrame)=>raster(defs+`<g stroke="${ink}" stroke-width="2" stroke-linejoin="round">${body}</g>`,transform);
        const tail=hippo?`<path fill="url(#pelt)" d="M163 276 Q115 297 108 255 L99 260 L102 251 L95 251 Q100 235 117 244 Q122 273 161 262Z"/>`
            :rabbit||bear?`<circle cx="135" cy="278" r="31" fill="url(#${rabbit?'ivory':'pelt'})"/>`
            :`<path fill="url(#pelt)" d="M165 266 Q87 302 91 236 Q92 218 65 206 L69 197 Q38 200 26 244 L21 234 Q4 359 161 302Z"/>
            <g stroke="none"><path fill="${dark}" opacity=".8" d="M22 268 Q48 232 91 234 L91 248 Q55 249 32 291Z M49 308 Q62 274 100 272 L111 280 Q81 285 71 318Z M97 318 Q99 299 122 283 L138 281 Q119 307 123 314Z"/>
            <path fill="url(#ivory)" d="M25 257 Q28 210 66 200 L61 207 Q77 213 85 226 Q63 218 48 235 L53 226Z"/>
            <path fill="#231428" opacity=".32" d="M22 251 Q41 323 151 290 L154 303 Q27 353 22 251"/>
            <path fill="none" stroke="#ffeac3" stroke-width="1.5" opacity=".7" d="M29 254 Q36 234 43 231 M40 272 L51 261 M54 296 Q59 288 69 283 M88 310 L95 303"/></g>`;
        await layer('tail',await paint(tail,frame),point(158,284),5);
        const eyeY=hippo?73:94, eyeX=hippo?160:155;
        const eyePair=body=>both(`<g transform="translate(${eyeX} ${eyeY})">${body}</g>`);
        const eyes=eyePair(`${variant?`<circle cx="-21" cy="15" r="${2+seed[13]%3}" fill="${cream}" stroke="none" opacity=".75"/>`:''}<path fill="${dark}" opacity=".38" stroke="none" d="M-21 -6 Q-17 -24 12 -12 L17 5 Q6 23 -13 12Z"/>
          <path fill="#fffdf8" stroke-width="1.5" d="M-17 -6 Q-4 -16 15 -3 Q13 12 0 12 Q-14 12 -17 -6Z"/>
          <ellipse cx="2" cy="1" rx="10.6" ry="10.2" fill="url(#gem)" stroke-width="1.5"/>
          <ellipse cx="3" cy="0" rx="6.5" ry="7.5" fill="#110e17" stroke="none"/>
          <path fill="${ink}" stroke="none" d="M-22 -9 Q-4 -16 15 -4 L16 0 Q-4 -11 -16 -4Z"/>
          <g fill="white" stroke="none"><circle cx="-2" cy="-3" r="2.8"/><circle cx="7" cy="4" r="1.35"/></g>
          <path fill="${dark}" stroke-width="1.2" d="M-19 -15 Q-8 ${-30-seed[12]%5} 13 -20 Q19 -14 11 -15 Q-7 -22 -19 -15Z"/>`);
        const blink=eyePair(`<path fill="${hippo?fur:dark}" d="M-23 -10 Q-3 -14 16 -6 Q21 16 -2 14 Q-17 14 -18 -4Z"/><path fill="none" stroke="${hippo?ink:ivory}" stroke-linecap="round" stroke-width="2.6" d="M-15 0 Q0 -9 14 1"/>`);
        const smile=both('<path fill="#f37d78" opacity=".45" d="M119 111 Q125 103 143 111 Q142 119 119 111"/>');
        if(hippo){
            for(const [side,sign] of [['left',-1],['right',1]]){
                const ear=reflect(sign,`<path fill="url(#pelt)" d="M146 63 Q94 54 106 24 Q132 2 146 63Z"/>
                  <path fill="url(#skin)" d="M134 52 Q106 44 112 29 Q125 19 134 52Z"/>
                  <path fill="${dark}" stroke="none" d="M132 50 Q115 41 118 33 Q124 32 132 50"/>`);
                await layer('ear-'+side,await paint(ear),[axis+sign*56*width,192],66,'head');
            }
            await layer('head',await paint(`<path fill="url(#pelt)" d="M102 112 Q102 77 119 55 Q132 29 166 32 Q191 23 218 32 Q252 29 265 55 Q282 77 282 112 Q288 162 192 161 Q96 162 102 112Z"/>
                ${both(`<path stroke="none" fill="${dark}" opacity=".44" d="M110 102 Q117 66 139 49 Q122 85 177 88 L186 108Z"/>
                <path stroke="none" fill="${light}" d="M123 61 Q136 30 166 36 Q139 41 123 61"/>`)}
                <path fill="${fur}" d="M169 33 Q181 22 202 20 L196 26 Q210 21 221 31" stroke-width="1.6"/>
                ${eyes}`),neck,70);
            await layer('muzzle',await paint(`<path fill="url(#pelt)" d="M117 119 Q192 128 267 119 Q254 162 192 162 Q130 162 117 119Z"/>
                <path fill="#381c29" d="M129 124 Q192 139 255 124 Q192 175 129 124Z"/>
                ${both('<path fill="url(#ivory)" d="M154 130 L169 133 L168 146 Q154 150 154 140Z"/>')}
                <path fill="url(#skin)" d="M105 111 Q108 80 147 86 Q192 95 237 86 Q276 80 279 111 Q286 142 192 138 Q98 142 105 111Z"/>
                ${both(`<path fill="#805661" stroke="none" d="M109 112 Q114 128 160 134 Q109 134 109 112"/>
                <path fill="#ffe1ca" stroke="none" opacity=".67" d="M116 104 Q123 87 147 90 Q128 92 116 104"/>
                <path fill="url(#nose)" stroke-width="1.4" d="M145 102 Q144 94 154 99 Q164 104 161 112 Q149 110 145 102Z"/>
                <path d="M146 105 Q150 112 160 114" stroke="#f5c8ba" stroke-width="1.3" fill="none"/>
                <path d="M123 119 Q128 113 133 116" stroke-width="1.4" fill="none"/>
                <g stroke="none" fill="#865864"><circle cx="139" cy="117" r="1.4"/><circle cx="146" cy="121" r="1.1"/><circle cx="138" cy="125" r=".9"/></g>`)}`),[axis,312],71,'head');
            await face(state,{blink,smile},headFrame,neck);
            return;
        }
        const ear=rabbit?'M126 76 C54 -12 116 -15 158 49Z':bear?'M114 85 A34 34 0 1 1 162 46Z':cat?'M105 81 L108 1 L176 46Z':'M108 84 Q77 -39 162 40Z';
        const mask=!cat&&!rabbit&&!bear;
        const fringe=seed[15]%9;
        await layer('head',await paint(`${both(`<path fill="url(#ivory)" d="${ear}"/>
            <path fill="url(#nose)" d="${rabbit?'M126 60 Q79 -9 148 51Z':bear?'M117 63 A20 20 0 1 1 145 42Z':'M116 68 Q95 -15 154 48Z'}"/>
            <path fill="#e4ae98" stroke="none" d="M119 56 Q109 15 139 44 L124 38 L132 53 L118 45Z"/>`)}
            <path fill="url(#pelt)" d="M192 30 Q124 24 102 90 L90 99 L99 98 L86 113 L102 114 L95 121 Q121 124 149 145 Q192 177 235 145 Q263 124 289 121 L282 114 L298 113 L285 98 L294 99 L282 90 Q260 24 192 30Z"/>
            ${both(`<path fill="${dark}" stroke="none" opacity=".54" d="M101 99 L118 84 L108 98 L131 89 L148 116 L110 116 L97 110 L113 103Z"/>
            <path fill="url(#ivory)" stroke="none" d="M93 111 L119 99 L112 106 Q137 94 163 110 L192 121 L192 158 Q164 156 140 135 L104 120 L117 118Z"/>
            <path fill="#69504b" stroke="none" opacity=".42" d="M103 111 L131 116 L119 118 Q137 119 156 135 L148 125 Q166 145 192 149 L192 158 Q163 154 145 138 L110 121 L119 117Z"/>
            ${mask?`<path fill="url(#nose)" stroke="none" d="M113 91 Q137 71 162 80 L178 93 Q161 111 131 125 L144 108 L129 113 L135 106Z"/>`:''}
            <path fill="${ivory}" stroke="none" d="M122 78 Q133 50 164 60 L155 61 Q168 63 173 76 Q148 61 122 78Z"/>
            <path stroke="#ffecd5" opacity=".58" stroke-width="1.3" fill="none" d="M111 80 Q117 60 138 49 M115 76 L121 68 M130 58 L142 50 M104 111 L120 109 M126 119 L142 126 M157 58 L165 61"/>
            <path stroke="${dark}" opacity=".45" fill="none" stroke-width="1.1" d="M117 92 L129 86 M135 56 L146 52 M153 48 L160 46 M169 74 L177 82 M109 86 L104 95"/>`)}
            <path fill="${fur}" stroke-width="1.7" d="M158 37 Q169 26 187 24 L179 ${14+fringe} Q198 16 207 29 Q219 23 232 31 L224 33 L236 40"/>
            <path fill="${light}" stroke="none" d="M163 37 L189 28 L186 22 L205 36 L196 33 L202 42 Q185 30 163 37"/>
            ${eyes}
            <path fill="url(#ivory)" stroke="none" d="M150 128 Q156 109 178 111 L192 116 L206 111 Q228 109 234 128 Q192 169 150 128Z"/>
            <path fill="url(#nose)" d="M177 115 Q192 109 207 115 Q207 124 192 128 Q177 124 177 115Z"/>
            <path d="M182 116 Q187 114 193 115" stroke="#eadbe3" stroke-width="1.5" fill="none"/>
            <path fill="none" d="M192 127 L192 131 Q174 142 160 125 M192 131 Q210 142 224 125 M157 127 L163 124 M221 124 L227 127 M182 143 Q192 147 202 143"/>
            ${both('<g fill="#85685c" stroke="none"><circle cx="164" cy="118" r="1.2"/><circle cx="170" cy="121" r="1.1"/><circle cx="173" cy="116" r=".9"/></g>')}`),neck,70);
        await face(state,{blink,smile,laugh:'<path fill="#421d28" d="M171 133 Q192 135 213 133 Q192 161 171 133"/><path fill="#c46470" d="M184 142 Q192 137 200 142 Q192 149 184 142"/>'},headFrame,neck);
        return;
    }
    await layer('tail',await raster(hippo?`<path fill="url(#coat)" d="M161 274 Q110 297 108 251 Q96 258 99 245 Q113 233 117 248 Q117 274 160 264Z"/>`:rabbit||bear?`<circle cx="135" cy="278" r="31" fill="${rabbit?cream:fur}"/>`:`<path fill="url(#coat)" d="M165 270 Q94 300 90 240 C84 159 12 205 31 280 Q55 359 158 302Z"/>
        <path fill="${dark}" stroke="none" opacity=".73" d="M34 286 Q54 249 90 246 L96 262 Q57 271 51 306Z M72 318 Q82 289 108 274 L124 280 Q97 307 100 320Z"/>
        <path fill="${cream}" stroke="none" d="M30 261 Q31 237 85 223 Q70 187 45 210 Q28 224 30 261"/>`),point(158,284),5);
    const headFrame=frame, neck=point(192,149);
    if(hippo){
        for(const [side,sign] of [['left',-1],['right',1]]){
            const earScale=.84+(variant%4)*.09;
            const ear=reflect(sign,`<g transform="translate(137 58) scale(${earScale}) translate(-137 -58)"><path fill="url(#coat)" d="M143 68 C92 64 94 13 119 14 Q144 15 143 68Z"/><ellipse cx="122" cy="36" rx="10" ry="14" fill="#ef9baf" transform="rotate(-26 122 36)"/></g>`);
            await layer('ear-'+side,await raster(ear,headFrame),[neck[0]+sign*55*2.4,195],66,'head');
        }
        const eyes=both(`<ellipse cx="150" cy="77" rx="13" ry="16" fill="url(#iris)"/>
            <circle cx="146" cy="70" r="5" fill="white" stroke="none"/>
            <path d="M135 55 Q145 ${40+seed[17]%9} 160 53" stroke-width="5" fill="none"/>`);
        await layer('head',await raster(`<path fill="url(#coat)" d="M102 109 Q103 21 154 31 Q192 21 230 31 Q281 21 282 109 Q290 166 192 167 Q94 166 102 109Z"/>${spots}${eyes}`,headFrame),neck,70);
        await layer('muzzle',await raster(`<path fill="#77435f" d="M120 122 Q192 119 264 122 Q247 168 192 168 Q137 168 120 122Z"/>
            <path fill="#f18e9d" d="M159 158 Q192 140 225 158 Q192 172 159 158Z"/>
            ${both('<path fill="#fff6db" d="M143 132 H162 V151 Q151 160 143 151Z"/>')}
            <path fill="#dca3bc" d="M105 108 Q111 79 151 85 Q192 92 233 85 Q273 79 279 108 Q300 152 192 145 Q84 152 105 108Z"/>
            ${both('<path fill="none" stroke="#fbd2dc" stroke-width="4" d="M116 108 Q122 91 142 94"/><ellipse cx="154" cy="109" rx="9" ry="6" fill="#603750" transform="rotate(28 154 109)"/><circle cx="134" cy="119" r="2" fill="#a86b83" stroke="none"/>')}`,headFrame),[neck[0],312],71,'head');
        await face(state,{
            blink:both(`<ellipse cx="150" cy="77" rx="16" ry="19" fill="${fur}"/><path d="M138 78 Q150 69 162 78" stroke="${dark}" fill="none" stroke-width="4"/>`),
            smile:both('<ellipse cx="120" cy="91" rx="12" ry="5" fill="#fd849c" opacity=".85"/>')
        },headFrame,neck);
        return;
    }
    const ear=rabbit?'M128 74 C61 0 102 -23 159 51Z':bear?'M109 91 A39 39 0 1 1 165 43Z':cat?'M102 83 L107 11 L170 48Z':'M106 89 Q73 -14 138 20 L178 53Z';
    await layer('head',await raster(`${both(`<path fill="${cream}" d="${ear}"/><path stroke="none" fill="${dark}" d="${rabbit?'M128 60Q74 -9 148 51Z':bear?'M118 66A21 21 0 1 1 146 44Z':'M117 72 Q95 2 153 53Z'}"/>`)}
        <path fill="url(#coat)" d="M99 98 C112 0 272 0 285 98 L297 110 L287 109 L294 120 L280 116 Q247 167 192 166 Q137 167 104 116 L90 120 L97 109 L87 110Z"/>
        ${spots}
        ${both(`<path stroke="none" fill="url(#muzzle)" d="M96 112 Q116 98 134 103 L130 99 Q150 104 161 113 L192 128 L192 164 Q137 165 104 113Z"/>
            ${cat||rabbit||bear?'':`<path stroke="none" fill="${dark}" opacity=".86" d="M109 93 Q144 66 180 90 Q179 124 139 130 L151 113Z"/>`}
            <path stroke="${light}" stroke-width="2" opacity=".6" fill="none" d="M111 83 Q119 59 139 51 M113 70 L116 62 M166 46 L177 42"/>
            <ellipse cx="153" cy="99" rx="15" ry="18" fill="url(#iris)"/>
            <circle stroke="none" fill="white" cx="148" cy="92" r="6"/>
            <circle stroke="none" fill="#fb9f56" cx="161" cy="106" r="3"/>
            <path stroke="${cream}" stroke-width="9" d="M139 73 Q150 62 161 68"/>
            <path fill="none" d="M192 130 Q180 141 171 131"/>`)}
        <ellipse cx="192" cy="129" rx="22" ry="15" stroke="none" fill="${cream}"/>
        <path fill="${dark}" d="M180 116 Q192 110 204 116 Q192 138 180 116"/>
        <path fill="none" d="M192 125 V130 Q182 141 172 131 M192 130 Q202 141 212 131"/>`,headFrame),neck,70);
    await face(state,{
        blink:both(`<ellipse fill="${dark}" cx="153" cy="99" rx="17" ry="20"/><path d="M143 99 Q153 89 163 99" fill="none" stroke="${cream}" stroke-width="4" stroke-linecap="round"/>`),
        smile:both('<ellipse cx="139" cy="123" rx="11" ry="5" fill="#fb7480" opacity=".8"/>'),
        laugh:`<path fill="${dark}" d="M175 134 Q192 137 209 134 Q192 170 175 134"/><ellipse cx="192" cy="146" rx="7" ry="4" fill="#ff8590"/>`
    },headFrame,neck);
}
module.exports={buildActor,speciesFor};
