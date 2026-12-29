'use strict';
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const {createHash}=require('node:crypto');

// The local illustration pack contains isolated heads, measured eyes and separate pieces of clothing.
// Name, coat, characteristic feature, price tier and gesture family.
const roster=`Лев e99c39 lion 4 3
Тигр f08729 rings 3 2
Рысь c98e57 bob 2 1
Гепард edb852 spots 3 5
Ягуар d79138 spots 2 4
Летучая-мышь 756498 bat 4 6
Каракал c86d3c whip 2 5
Манул 97877a puff 1 0
Дракон 208c8e dragon 4 7
Тукан 33445d feathers 3 4
Панда f9f6ed bob 2 0
Коала 9caabe bob 1 5
Медведь 89533a bob 1 2
Мамонт 995639 tuft 4 0
Пчела f7c42a bee 3 1
Фенек eec487 puff 2 6
Единорог e4dafa plume 4 5
Богомол 80b64e bug 2 7
Змея 287b70 coil 3 3
Гиена b49863 tuft 1 6
Енот 8494a2 rings 2 1
Барсук 606575 bob 1 3
Скунс 423951 plume 2 5
Выдра 9e6746 whip 1 1
Краб f16642 crab 3 2
Бабочка 7343aa butterfly 4 4
Панголин 9b6550 scales 3 0
Сурикат d3aa75 whip 1 4
Муравьед a3918a puff 2 0
Крот 4a4260 claw 1 3
Жираф f7b64b tuft 3 6
Зебра f7f5f1 tuft 2 1
Лошадь b4633c plume 1 5
Осёл 918679 tuft 1 0
Верблюд dba755 hump 2 5
Лама e7caa3 bob 1 4
Йети b2dfee claw 3 7
Коза e5ccb1 bob 1 6
Баран d5b597 bob 2 0
Як 735146 plume 2 2
Бизон 875337 tuft 3 3
Трицератопс 689692 scales 4 2
Корова fcf5ef tuft 1 0
Стегозавр 558c82 spikes 3 5
Газель d9a258 bob 2 6
Сайгак e3bd84 bob 2 3
Олень af7048 bob 3 1
Лось 835039 bob 3 0
Феникс f46230 flame 4 7
Носорог 8995ab tuft 2 2
Слон 8098b6 tuft 3 0
Бегемот 9673a8 bob 1 2
Тапир 4c4a59 bob 2 5
Кабан 83584a tuft 2 3
Поросёнок f89eaa coil 1 1
Кролик efe4d2 bob 1 6
Божья-коровка 463858 lady 2 1
Улитка eaae6e shell 2 0
Мышь 8f92b4 whip 1 1
Скорпион 66448b sting 4 3
Хомяк f1b95f bob 1 4
Морская-свинка b77244 bob 1 5
Бобр 995b3c paddle 2 2
Белка d9662a puff 2 6
Бурундук d08746 rings 1 1
Павиан 635686 tuft 2 4
Шиншилла 97a0bd plume 1 3
Капибара b57a44 bob 1 0
Ёж b88e68 spikes 2 4
Дикобраз 5b5156 quills 2 3
Кенгуру c68954 whip 2 6
Утконос 916248 paddle 2 1
Лемур b9b5ba rings 3 6
Горилла 565566 claw 2 2
Орангутан c85e26 claw 2 0
Тюлень b8c8d3 fluke 1 5
Морж a76d53 fluke 2 0
Дельфин 549fc4 fluke 2 6
Акула 819cb3 fin 3 3
Косатка 26374c fluke 3 7
Пингвин 33415d feathers 1 0
Тупик 45485d feathers 2 6
Орёл f6f2de eagle 4 3
Сокол 818ba4 eagle 3 5
Попугай e75141 feathers 3 6
Какаду f6eee2 feathers 2 4
Утка 258b73 feathers 1 1
Фламинго ff8eac feathers 3 4
Павлин 158ea8 peacock 4 5
Петух f5e7cb feathers 2 2
Осьминог b879cb tentacles 4 1
Иглобрюх e4ad3c fin 2 2
Дятел 474757 feathers 2 7
Морской-конёк f7a945 coil 3 6
Страус c0a697 feathers 2 6
Черепаха 89ac52 shell 2 0
Лягушка 63bd55 web 1 6
Крокодил 579052 scales 3 2
Аксолотль f6abbc fin 3 4
Хамелеон 55b783 coil 4 5`.split('\n').map(line=>line.split(' '));
const art=path.resolve(__dirname,'../.private/wild-hd-art');
const tops=[[17,24],[19,26],[23,41],[18,25],[21,42],[22,40],[20,27]];
// Numbered by row on each transparent sheet. A costume replaces the fabric on the
// corresponding bones, so its old collar, shoulders and cuffs cannot show through.
const sleeves=[
    [41,26,25,42,26,42,40,40,25,24,40,25,27,26,25,41],
    [25,40,25,27,25,26,43,26,25,40,41,42,27,41,40,26,27,25,43,42,25,25,41,40,27],
    [27,42,25,25,26,41,40,27,41,24,40,41,40,42,25,41,26,40,40,26,41,27,43,24,41],
    [40,25,41,40,41,27,42,27,27,25,42,41,40,27,40,26,26,25,41,40,25,25,27,43,42],
    [24,42,25,25,26,27,25,41,40,24,41,26,41,25,27,42,26,40,26,26,25,40,26,42,41]
];
function costume(index){
    if(index===1 || index===9)return [0,index===1?1:4];
    if(index<=27)return [1,index<9?index-1:index-2];
    return [2+Math.floor((index-28)/25),1+(index-28)%25];
}
const coat=(sheet,slot)=>'coat-'+sheet+'-'+slot;
const source=n=>path.join(art,(typeof n==='number'?'part-'+n:n)+'.webp');
const wardrobe=[
    ['ranger','Лесной дозор',2],['stars','Звёздная мантия',3],['lab','Лаборатория',5],
    ['ocean','Матроска',6],['safari','Сафари',7],['watch','Часовщик',8],
    ['wave','Кимоно',9],['orbit','Скафандр',10],['school','Колледж',11],
    ['pilot','Авиатор',12],['race','Гонщик',13],['reef','Кораллы',14],
    ['gala','Смокинг',15],['sakura','Сакура',16],['knight','Лунный рыцарь',24,4],
    ['snow','Зимний свитер',25,4]
];
function collection(actor,basic){
    const designs=wardrobe.map(([key,name,slot,sheet=0])=>({
        id:'atelier_'+key,category:'outfit',name,description:'Верх и рукава',price:150,
        parts:{torso:coat(sheet,slot),arm:sleeves[sheet][slot-1]}
    }));
    const cargo=actor.wild.pants===32,boots=actor.wild.shoes===30;
    return [
        {...basic.find(i=>i.id==='hoodie_blue'),parts:{torso:17,arm:24}},
        ...designs,
        {...basic.find(i=>i.id==='jeans_blue'),parts:{leg:35}},
        {id:'atelier_coal',category:'pants',name:'Брюки графит',description:'Прямой крой',price:75,parts:{leg:34}},
        {id:cargo?'cargo_olive':'atelier_indigo',category:'pants',name:cargo?'Карго':'Индиго',description:'Брюки',price:110,parts:{leg:cargo?33:32}},
        {...basic.find(i=>i.id==='sneakers_white'),parts:{foot:29}},
        {id:boots?'boots_umber':'canvas_blue',category:'shoes',name:boots?'Тёмные кроссовки':'Синие кроссовки',description:'Обувь',price:boots?120:60,parts:{foot:boots?31:30}}
    ];
}
const textures=new Map();
async function texture(n,flip){
    const key=n+'-'+flip;
    if(!textures.has(key)){
        const image=sharp(source(n));
        if(flip)image.flop();
        textures.set(key,await image.png().toBuffer());
    }
    return textures.get(key);
}
async function dress(actor,dir,basic){
    const items=collection(actor,basic);
    for(const item of items){
        const {parts}=item;
        delete item.parts;
        item.layers=[];
        item.compatible=[actor.id];
        for(const bone of actor.layers){
            const part=bone.id.split('-')[0];
            if(!Object.hasOwn(parts,part))continue;
            const src=item.id+'-'+bone.id+'.png';
            const flip=bone.id.endsWith(part==='arm'?'-left':'-right');
            const pixels=await texture(parts[part],flip);
            await fs.promises.writeFile(path.join(dir,src),pixels);
            const {x,y,w,h,z}=bone;
            item.layers.push({src,parent:bone.id,x,y,w,h,z,replace:true});
        }
        item.thumb=(item.layers.find(l=>l.parent==='torso')||item.layers[0]).src;
    }
    return items;
}

const hands={paw:0,wing:4,hoof:6,pad:7,claw:8,scale:8,web:10,flipper:11,pincer:12,tentacle:13,bug:14,fin:15};
const tails={lion:44,stripe:45,rings:46,plume:47,brush:47,horse:47,cat:45,spots:57,
    switch:44,otter:57,ridge:54,dragon:54,newt:55,shark:52,fluke:52,fish:53,curl:56,paddle:58,
    bob:59,cotton:59,peacock:60};
const wings={butterfly:48,bee:49,lady:49,dragon:50,bat:51,octopus:61,crab:62};
const kinds={14:'pad',15:'bug',18:'bug',34:'hoof',36:'hoof',38:'hoof',40:'hoof',46:'hoof',49:'wing',
    53:'pad',54:'hoof',60:'pincer',89:'wing',93:'wing',94:'fin',95:'wing'};
const extraTails={4:'spots',6:'bat',8:'brush',9:'dragon',15:'bee',20:'switch',23:'brush',27:'ridge',
    29:'brush',34:'horse',36:'cotton',38:'bob',40:'horse',46:'switch',49:'plume',54:'curl',58:'curl',
    59:'curl',65:'rings',71:'otter',72:'paddle',73:'rings',89:'peacock',94:'newt'};
const available=()=>fs.existsSync(path.join(art,'profiles.json'));
async function build({actor,dir},row,index,variant){
    const [title,color,feature,level,movement]=row;
    const {eyes,chest=100,reach=100,kind=kinds[index]||'paw',tail=extraTails[index],fur=color}=require(path.join(art,'profiles.json'))[index];
    const tier=Number(level),style=Number(movement);
    Object.assign(actor,{style:'illustrated',name:title.replaceAll('-',' '),species:'wild'+index,variant,
        palette:['#271936','#fff0db','#'+fur,'#fff3de'],wild:{eyes,feature,tier,style,kind}});
    async function put(id,bytes,cx,y,px,py,z,parent='torso'){
        const {width:w,height:h}=await sharp(bytes).metadata();
        const src='custom-'+id+'.png';
        await fs.promises.writeFile(path.join(dir,src),bytes);
        actor.layers.push({id,src,x:Math.round(cx-w/2),y,w,h,px,py,z,parent,origin:'illustration',
            sha256:createHash('sha256').update(bytes).digest('hex')});
    }
    const head=await sharp(path.join(art,index+'.webp')).resize(438,365,{fit:'inside'}).png().toBuffer();
    await put('head',head,512,438-(await sharp(head).metadata()).height,512,410,70);
    async function part(n,w,h,mirror=false,tint=false){
        const image=sharp(source(n)).resize(w,h,{fit:'fill'});
        if(mirror)image.flop();
        if(!tint)return image.png().toBuffer();
        const pixels=await image.ensureAlpha().raw().toBuffer();
        const rgb=fur.match(/../g).map(c=>parseInt(c,16));
        const mid=n===4?108:n===2||n===8?134:165;
        for(let k=0;k<pixels.length;k+=4){
            const lum=(pixels[k]+2*pixels[k+1]+pixels[k+2])/4;
            if(!pixels[k+3]||lum<24||n===6&&lum<100)continue;
            for(let j=0;j<3;j++)pixels[k+j]=Math.round(lum<mid?rgb[j]*(lum-14)/(mid-14):rgb[j]+(255-rgb[j])*(lum-mid)/(255-mid));
        }
        return sharp(pixels,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
    }
    const suit=tier===4?[6,4,2,1,0][index%5]:(index*5+style)%6;
    const [sheet,slot]=costume(index);
    const tailored=fs.existsSync(source(coat(sheet,slot)));
    const [torso,sleeve]=tailored?[coat(sheet,slot),sleeves[sheet][slot-1]]:tops[suit];
    const width=2*Math.round(1.52*chest),span=Math.round(width*.39),wrist=477+Math.round(reach*1.78);
    const foot=tailored?30+style%2:[29,30,31][(style+index)%3];
    if(tailored)Object.assign(actor.wild,{costume:torso,pants:index%3?32:33,shoes:foot});
    const hand=hands[kind];
    if(tails[tail]){
        const fan=tail==='peacock',bob=['bob','cotton'].includes(tail);
        const bytes=await part(tails[tail],fan?740:bob?135:280,fan?635:bob?135:268,false,!fan&&![1,2,5,21,63,92].includes(index));
        await put('tail',bytes,fan?512:bob?366:301,fan?133:bob?605:550,fan?512:390,666,4);
    }
    await put('torso',await part(torso,width,296),512,381,512,639,20,null);
    for(const sign of [-1,1]){
        const side=sign<0?'left':'right',x=512+span*sign;
        if(wings[tail]){
            const low=['crab','octopus'].includes(tail);
            const pair=await part(wings[tail],298,low?229:296,sign<0);
            await put('wing-'+side,pair,512+sign*210,low?479:316,x,low?572:503,6);
        }
        const hip=512+sign*72,ankle=512+sign*85;
        await put('leg-'+side,await part(index%3?32:33,161,276,sign>0),hip,604,hip,648,10,null);
        await put('foot-'+side,await part(foot,177,129,sign>0),512+sign*99,829,ankle,858,13,'leg-'+side);
        await put('arm-'+side,await part(sleeve,Math.round(112+(chest-100)*.48),wrist-423,sign<0),x,441,x,477,19);
        const paw=await part(hand,kind==='hoof'?88:106,kind==='wing'?138:111,sign<0,hand<12);
        await put('hand-'+side,paw,x,wrist-13,x,wrist,34,'arm-'+side);
    }
}
function garment(item,part,bone,w,h){
    const index={hoodie_blue:{torso:17,arm:24},jeans_blue:{leg:32},sneakers_white:{foot:29}}[item.id]?.[part];
    if(index===undefined)return null;
    const image=sharp(path.join(art,'part-'+index+'.webp')).resize(w,h,{fit:'fill'});
    const mirror=part==='arm'?bone.id.endsWith('left'):bone.id.endsWith('right');
    return mirror?image.flop():image;
}
module.exports={build,available,garment,roster,dress,costume};
