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
    actor.layers.sort((a,b)=>a.z-b.z);
    actor.anatomy={
        version:2,
        method:actor.style==='studio'?'registered-layers':actor.style==='hd'?'registered-contours':
            actor.style==='reference'?(actor.layers.length>1?'silhouette-gaps':'single'):'vector',
        chains:actor.layers.filter(l=>/^(hand|foot)-/.test(l.id)).map(l=>['torso',l.parent,l.id]),
        bakedClothes:actor.style==='reference'?null:actor.style==='hd'||actor.style.startsWith('vector'),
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
function speciesFor(prompt){return speciesList.find(row=>row[2].test(prompt))?.[0];}

async function concept(state,prompt,variant) {
    const {actor}=state;
    const flat=/плоск|вектор|flat|стикер/i.test(prompt);
    const spec=speciesList.find(row=>row[2].test(prompt));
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
    const definitions=`<defs>
        <radialGradient id="muzzle" cy=".32" r=".75"><stop stop-color="#fffdf3"/><stop offset=".74" stop-color="#fff0d2"/><stop offset="1" stop-color="#dfae82"/></radialGradient>
        <radialGradient id="iris" cy=".24" r=".8"><stop stop-color="#170f20"/><stop offset=".72" stop-color="#351b2a"/><stop offset="1" stop-color="${iris}"/></radialGradient>
        <linearGradient id="coat" x2="0" y2="1"><stop stop-color="${flat?fur:light}"/><stop offset=".8" stop-color="${fur}"/></linearGradient>
        <linearGradient id="sweater" x2=".4" y2="1"><stop stop-color="${flat?'#384975':'#506ca1'}"/><stop offset="1" stop-color="${flat?'#384975':'#172448'}"/></linearGradient>
        <linearGradient id="denim" x2="0" y2="1"><stop stop-color="#192d54"/><stop offset="1" stop-color="#375489"/></linearGradient>
    </defs>`;
    const layer=(id,part,pivot,z,parent)=>add(state,id,
        // Resolve all generated vectors locally. No prompt text enters XML.
        part,pivot,z,parent,'procedural');
    const raster=(body,transform=frame)=>render(svg(definitions+`<g stroke="${dark}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g>`,transform));
    const reflect=(s,body)=>`<g transform="${s===1?'translate(384 0) scale(-1 1)':'translate(0 0)'}">${body}</g>`;
    const both=body=>reflect(-1,body)+reflect(1,body);
    await layer('tail',await raster(hippo?`<path fill="url(#coat)" d="M161 274 Q110 297 108 251 Q96 258 99 245 Q113 233 117 248 Q117 274 160 264Z"/>`:rabbit||bear?`<circle cx="135" cy="278" r="31" fill="${rabbit?cream:fur}"/>`:`<path fill="url(#coat)" d="M165 270 Q94 300 90 240 C84 159 12 205 31 280 Q55 359 158 302Z"/>
        <path fill="${dark}" stroke="none" opacity=".73" d="M34 286 Q54 249 90 246 L96 262 Q57 271 51 306Z M72 318 Q82 289 108 274 L124 280 Q97 307 100 320Z"/>
        <path fill="${cream}" stroke="none" d="M30 261 Q31 237 85 223 Q70 187 45 210 Q28 224 30 261"/>`),point(158,284),5);
    if(!flat) await legacy(state,null,true);
    else {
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
            ${both('<path stroke="#f2e3bb" d="M166 170 L164 196"/>')}`),point(192,235),20,null);
    }
    // Register the head and all expressions together at the hoodie collar.
    const faceWidth=2.02+seed[18]%18/100;
    const headFrame=flat?frame:`translate(517 409) scale(${faceWidth} 2.4) translate(-192 -147)`;
    const neck=flat?point(192,149):[517,409];
    if(hippo){
        for(const [side,sign] of [['left',-1],['right',1]]){
            const earScale=.84+(variant%4)*.09;
            const ear=reflect(sign,`<g transform="translate(137 58) scale(${earScale}) translate(-137 -58)"><path fill="url(#coat)" d="M143 68 C92 64 94 13 119 14 Q144 15 143 68Z"/><ellipse cx="122" cy="36" rx="10" ry="14" fill="#ef9baf" transform="rotate(-26 122 36)"/></g>`);
            await layer('ear-'+side,await raster(ear,headFrame),[neck[0]+sign*55*(flat?2.4:faceWidth),195],66,'head');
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
