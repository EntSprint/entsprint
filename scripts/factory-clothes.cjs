'use strict';
const sharp = require('sharp');
const {writeFile} = require('node:fs/promises');
const path = require('node:path');
const { categories } = require('../functions/catalog.cjs');
const catalog = require('./avatar-studio-catalog.cjs').readCatalog();

// Base prices follow existing comparable goods. Variants never change legacy prices.
const templates = {
  hoodie: ['outfit', 'Худи', /худи|толстовк/, 100, 'blue'],
  sweater: ['outfit', 'Свитер', /свитер|свитшот/, 90, 'navy'],
  jacket: ['outfit', 'Куртка', /куртк|олимпийк|пуховик/, 140, 'teal'],
  shirt: ['outfit', 'Футболка', /футболк/, 55, 'white'],
  jeans: ['pants', 'Джинсы', /джинс/, 60, 'blue'],
  trousers: ['pants', 'Брюки', /брюк|штан/, 75, 'navy'],
  sneakers: ['shoes', 'Кроссовки', /кроссов|кед[аыоу]/, 45, 'white'],
  boots: ['shoes', 'Ботинки', /ботин|сапог/, 90, 'brown'],
  glasses: ['accessory', 'Очки', /(?<![а-яё])очк[иао]/, 60, 'navy'],
  backpack: ['accessory', 'Рюкзак', /рюкзак/, 105, 'teal']
};
const colors = {
  blue: ['#2866ce','Сапфир',/син[иеяю]|голуб/], red: ['#cb3147','Вишня',/красн|бордов/],
  teal: ['#118782','Лагуна',/бирюз|зел[её]н/], violet: ['#8151cc','Ирис',/фиолет|сирен/],
  gold: ['#e69421','Янтарь',/золот|ж[её]лт|оранж/], white: ['#edf4fc','Снег',/бел[аыоу]/],
  navy: ['#21304b','Ночь',/ч[её]рн|т[её]мн/], brown: ['#98593f','Корица',/коричнев/],
  pink: ['#e66099','Пион',/розов/]
};
const collections = {
  winter: ['Зимняя коллекция', /зимн|снежн/, { jacket:'teal', jeans:'navy', boots:'brown' }],
  school: ['Школьная форма', /школьн|школу/, { sweater:'navy', trousers:'navy', sneakers:'white', glasses:'navy' }],
  sport: ['Спорт', /спортив/, { jacket:'blue', trousers:'blue', sneakers:'red' }],
  steppe: ['Степь', /казах|национальн|орнамент/, { jacket:'teal', trousers:'navy', boots:'brown' }],
  basic: ['База', /./, { hoodie:'blue', jeans:'blue', sneakers:'white' }]
};
function plan(prompt = '') {
  const s = prompt.toLowerCase().replace(/красн[а-я]+\s+панд[а-я]*/g, '');
  const theme = Object.keys(collections).find(key => collections[key][1].test(s)) || 'basic';
  const [collection,,set] = collections[theme];
  const count = Number(s.match(/([1-5])\s*(?:цвет|вариант|расцвет)/)?.[1]) ||
    (/пять/.test(s) ? 5 : /четыре/.test(s) ? 4 : /три\s/.test(s) ? 3 : /дв[ае]\s/.test(s) ? 2 : 1);
  const loose = /свободн|оверсайз/.test(s);
  const pattern = /полос/.test(s) ? 'stripe' : /ромб/.test(s) ? 'diamond' : 'plain';
  const requested = Object.keys(templates).filter(key => templates[key][2].test(s));
  const chosen = !requested.length || /коллекц|комплект|костюм|форм[ау]/.test(s)
    ? [...Object.keys(set).filter(k => !requested.some(q => templates[q][0] === templates[k][0])), ...requested] : requested;
  const items = [];
  for (const type of chosen) {
    const [category, title, regex, cost, fallback] = templates[type];
    const words = (s.search(regex) < 0 ? '' : s.slice(0,s.search(regex))).trim().split(/\s+/).pop();
    const base = Object.keys(colors).find(k => colors[k][2].test(words)) || set[type] || fallback;
    const palette = [base, ...Object.keys(colors).filter(c => c !== base)].slice(0,count);
    for (const [i, shade] of palette.entries()) {
      const [color, label] = colors[shade];
      const relaxed = loose && category === 'outfit';
      const motif = category === 'outfit' ? pattern : 'plain';
      const legacy = type==='glasses' && shade==='navy' ? 'glasses' :
        type==='shirt' && shade==='white' ? 'tshirt_white' : type+'_'+shade;
      // Shared shoes and accessories keep one entitlement across collections.
      const design = category === 'outfit' || (category==='pants' && theme==='sport') ? theme : 'basic';
      const known = design === 'basic' && !relaxed && motif === 'plain' && Object.hasOwn(categories[category],legacy);
      const id = known ? legacy : ['gf',design,type,shade,relaxed?'wide':'fit',motif].join('_');
      const premium = design === 'steppe' || motif !== 'plain';
      const price = known ? categories[category][id] : cost + (premium ? 25 : 0);
      items.push({ id, category, name:known ? catalog[category][id].name : title+' · '+label,
        price, color, collection, variant:i+1, type, theme,
        motif, relaxed, description:collection+' / '+title.toLowerCase()+(relaxed?' свободного кроя':'')+' / '+label,
        catalog:known?'existing':'draft', layers:[] });
    }
  }
  return items;
}

function tint(hex, light) {
  return '#'+hex.slice(1).match(/../g).map(p => {
    const c=parseInt(p,16);
    return Math.round(c+(light>0?255-c:c)*light).toString(16).padStart(2,'0');
  }).join('');
}
const line = (d,color,w=2) => '<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'" fill="none"/>';
function graphic(item,part,w,h,flip,overlay=false) {
  const {type,theme,motif}=item;
  const c=type==='jeans' && item.id==='jeans_blue'?'#34568e':item.color;
  const ink=tint(c,-.62), dark=tint(c,-.32), light=tint(c,.36), snow='#f6fbff';
  const accent=theme==='steppe'?'#ffcd61':snow;
  const shape=(d,fill='url(#g)',pen=2)=>'<path d="'+d+'" stroke="'+ink+'" stroke-width="'+pen+'" fill="'+fill+'"/>';
  let art='';
  if(part==='back') {
    art=shape('M7 89Q0 70 6 32Q8 12 34 13Q50 9 68 13Q96 14 95 31Q99 63 92 89Q51 100 7 89Z')+
      shape('M32 15Q31 1 50 1Q69 1 68 15L62 15Q61 8 50 8Q39 8 38 15Z',dark)+
      shape('M8 51Q51 43 92 51V87Q53 100 8 87Z',dark)+line('M9 55Q52 50 91 55',light,2);
  } else if(part==='straps') {
    art=line('M19 12Q31 47 21 82 M81 12Q69 47 79 82',ink,10)+
      line('M19 12Q31 47 21 82 M81 12Q69 47 79 82',c,7)+line('M25 53L24 60M75 53L76 60',snow,6);
  } else if (part==='head') {
    const lens='M5 20 Q23 6 44 23 C47 88 7 94 5 20Z M95 20 Q77 6 56 23 C53 88 93 94 95 20Z';
    art=shape(lens,'#62c4ff30',4)+line('M44 33Q50 25 56 33 M2 26H5 M95 26H98',ink,6)+line('M13 41L22 26 M63 41L72 26',snow,3);
  } else if(part==='torso') {
    if(!overlay) {
      art=shape('M10 16 Q7 7 32 6 Q54 12 68 6 Q93 8 90 16 L98 42 Q95 62 96 85 L93 95 Q50 101 7 95 L4 84 Q5 62 2 42Z')+
        shape('M6 85Q50 91 94 85L94 95Q50 102 6 95Z',dark,1)+
        line('M12 61L23 72L11 69 M88 66L79 74L89 72',dark,2)+line('M27 19Q49 30 73 19',light);
    }
    if(type==='hoodie') {
      art+=shape('M50 29Q9 23 5 6Q18 -2 36 7Q50 17 64 7Q82 -2 95 6Q91 23 50 29Z',dark)+
        line('M11 8Q19 17 47 25M89 8Q81 17 53 25',light,3)+
        shape('M32 57H68Q71 68 81 71L78 81Q50 84 22 81L19 71Q29 68 32 57Z','url(#g)',1)+
        line('M31 58Q27 68 20 70 M69 58Q73 68 80 70',light)+
        line('M41 25L39 44M59 25L61 41',snow,2.6)+line('M39 43V46M61 40V43',ink,3);
    }
    if(type==='jacket') art+=line('M50 17V91',ink,4)+line('M50 17V91',accent,1)+
      line('M19 73L30 64M81 73L70 64',accent,2)+line('M50 26V33',accent,4);
    if(theme==='school') art+=shape('M32 16L50 22L68 16L58 34L50 23L42 34Z',snow,1)+shape('M50 23L54 28L52 33L56 50L50 55L44 50L48 33L46 28Z','#b82d44',1);
    if(theme==='winter'||theme==='steppe'||motif==='diamond') {
      for(const x of [22,36,50,64,78]) art+=line('M'+x+' 40l6 6-6 6-6-6Z',accent,1.9);
      art+=line('M19 37H81M19 55H81',accent,1);
    } else if (motif==='stripe'||theme==='sport') art+=line('M19 49H81M19 55H81',accent,3);
    else art+=shape('M55 35L61 32L67 35L67 41L61 45L55 41Z',accent,1)+line('M58 38L60 40L64 36',dark,1.7);
  } else if(part==='arm') {
    art=shape('M76 3Q103 4 96 22Q93 42 68 60L35 96L4 84Q6 70 26 54L49 29Q61 6 76 3Z')+
      shape('M8 75L43 88L35 98L2 86Z',dark)+line('M17 69L34 76L24 67 M33 51L49 54',dark,2)+
      line('M16 70Q34 55 49 34L72 10',theme==='sport'?snow:light,3);
  } else if(part==='leg') {
    art=shape('M22 2H98Q101 22 76 47Q78 66 62 95L3 94Q8 73 10 54L15 39Z','url(#g)',1.5)+
      line('M29 6Q22 33 19 49L10 91',light,1)+line('M26 20Q44 18 55 8',light,1.3)+
      line('M22 48L55 43L36 48 M14 80L52 86L32 80',dark,2)+
      shape('M6 87L66 89L66 96L3 96Z',dark,1.4)+line('M9 89L61 91',light,1);
    if(theme==='sport') art+=line('M34 5L23 46L15 87',snow,3);
  } else if(part==='foot') {
    art=shape('M4 69Q4 48 30 40L41 12Q61 3 86 13L96 63L93 84L12 86Z')+
      shape('M4 65Q41 74 96 62L97 83Q48 100 4 85Z',snow,2)+
      line('M10 80Q52 88 91 76','#a2b4ce',3)+line('M62 55L72 35 M73 54L82 37',type==='boots'?dark:'#2856ba',5)+
      line('M32 38L54 43 M37 29L58 34 M42 20L62 25',ink,4)+
      line('M32 37L54 42 M37 28L58 33 M42 19L62 24',snow,2.5);
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 100 100" preserveAspectRatio="none">'+
    '<defs><linearGradient id="g" x2="90%" y2="45%"><stop stop-color="'+light+'"/><stop offset=".52" stop-color="'+c+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient></defs>'+
    '<g stroke-linejoin="round" stroke-linecap="round" transform="'+(flip?'translate(100 0) scale(-1 1)':'translate(0 0)')+'">'+art+'</g></svg>';
  return Buffer.from(svg);
}

// Fitted to the cropped Studio reference. Each piece follows the corresponding
// joint. Portraits already dressed in the legacy set use their own fabric masks.
function placement(actor,bone,item,part) {
  let {x,y,w,h,z}=bone;
  const right=bone.id.endsWith('right');
  if(part==='head') {
    const eyes=actor.layers.find(p => p.id==='face-blink') || bone;
    w=Math.round(eyes.w*(eyes===bone ? .7 : 1.17));
    h=Math.round(eyes===bone ? eyes.h*.31 : eyes.h*1.36);
    x=Math.round(eyes.x+(eyes.w-w)/2);
    y=Math.round(eyes.y+eyes.h*(eyes===bone ? .62 : .56)-h*.44);
    z=76;
  } else if(actor.style==='studio') {
    if(part==='torso') {
      const wide=item.relaxed?18:0;
      x-=52+wide; y-=3; w+=104+2*wide; h+=12; z=22;
    } else if(part==='arm') {
      x-=item.relaxed?25:16; y-=10; w+=item.relaxed?50:32; h+=21; z=65;
      if(item.type==='shirt') {
        if(!right) x+=Math.round(w*.46);
        w=Math.round(w*.54); h=Math.round(h*.54);
      }
    } else if(part==='leg') {
      x-=right?6:23; y-=10; w+=29; h+=17; z=21;
    } else if(part==='foot') {
      x-=22; y-=17; w+=44; h+=40; z=24;
    }
  } else {
    if(item.relaxed) {
      const delta=Math.min(x,actor.width-x-w, Math.round(w*.035));
      x-=delta; w+=delta*2;
    }
    z+=.25;
  }
  if(part==='back' || part==='straps') {
    const inset=Math.round(w*(part==='back' ? .36 : .04));
    x-=inset; w+=inset*2; z=part==='back' ? 8 : 25;
  }
  return {x,y,w,h,z};
}

async function fabric(file, item, part, w, h) {
  const raw={width:w,height:h,channels:4};
  const pixels=await sharp(file).resize(w,h,{fit:'fill'}).ensureAlpha().raw().toBuffer();
  const base=item.color.slice(1).match(/../g).map(channel => parseInt(channel,16));
  const mid=part==='foot'?205:58;
  for(let i=0; i<pixels.length; i+=4) {
    if(!pixels[i+3]) continue;
    const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
    // Exclude exposed paws, feather tips, ink and warm skin on cut edges.
    if(part==='arm' && r>b+12) {
      pixels[i+3]=0;
      continue;
    }
    if(Math.max(r,g,b)<18) continue;
    const lum=.25*r+.55*g+.2*b;
    for(let j=0;j<3;j++) {
      const v=base[j];
      pixels[i+j]=lum<mid ? v*lum/mid : v+(255-v)*(lum-mid)/(255-mid);
    }
  }
  const im=sharp(pixels,{raw});
  if(part==='torso') {
    const mask=await im.png().toBuffer();
    return sharp(mask).composite([{input:graphic(item,part,w,h,false,true)},{input:mask,blend:'dest-in'}]);
  }
  return im;
}

// Preserve coverage at the shoulder even when the wrist rotates away.
async function sleeveBacking(file, bone, x, y, color) {
  const alpha=await sharp(file).extractChannel('alpha').raw().toBuffer();
  const input=await sharp({create:{width:bone.w,height:bone.h,channels:3,background:tint(color,-.56)}})
    .joinChannel(alpha,{raw:{width:bone.w,height:bone.h,channels:1}}).png().toBuffer();
  return {input,left:bone.x-x,top:bone.y-y,blend:'dest-over'};
}

const bones = {outfit:/^(torso|(?:arm|wing)-(?:left|right))$/, pants:/^leg-(?:left|right)$/, shoes:/^foot-(?:left|right)$/, accessory:/^head$/};
async function buildItems({actor,prompt,dir}) {
  const items=[];
  if(/шапк|кепк|юбк|украшен|шорт|рубашк|наушник|шарф|плать|шуб|колгот|нос[ок]|жилет/i.test(prompt)) {
    actor.warnings.push('Часть описания вне библиотеки выкроек. Проверьте полученный набор.');
  }
  for(const item of plan(prompt)) {
    const backpack=item.type==='backpack';
    const parents=actor.layers.filter(l => backpack ? l.id==='torso' && actor.style!=='reference' : bones[item.category].test(l.id));
    if(parents.length!==({outfit:3,pants:2,shoes:2,accessory:1})[item.category]) {
      const warning='Для примерки «'+item.name+'» не хватает частей тела';
      if(!actor.warnings.includes(warning)) actor.warnings.push(warning);
      continue;
    }
    const composites=[];
    const parts=backpack ? ['back','straps'] : parents.map(l => l.id.split('-')[0].replace('wing','arm'));
    for(const [i,part] of parts.entries()) {
      const bone=parents[backpack?0:i];
      const {x,y,w,h,z}=placement(actor,bone,item,part);
      const src=item.id+'-'+(backpack?part:bone.id)+'.png';
      const vector=backpack || part==='head' || actor.style==='studio';
      const file=path.join(dir,path.basename(bone.src));
      const im=vector ? sharp(graphic(item,part,w,h,bone.id.endsWith('right')))
        : await fabric(file,item,part,w,h);
      if(vector && part==='arm' && item.type!=='shirt') {
        im.composite([await sleeveBacking(file,bone,x,y,item.color)]);
      }
      const input=await im.png().toBuffer();
      await writeFile(path.join(dir,src),input);
      composites.push({input,left:x,top:y});
      item.layers.push({src,parent:bone.id,x,y,w,h,z});
    }
    item.thumb=item.id+'-thumb.png';
    const canvas=await sharp({create:{width:actor.width,height:actor.height,channels:4,background:'#0000'}})
      .composite(composites).png().toBuffer();
    await sharp(canvas).trim({threshold:3}).resize(192,192,{fit:'contain',background:'#0000'})
      .extend({top:16,bottom:16,left:16,right:16,background:'#0000'}).png().toFile(path.join(dir,item.thumb));
    item.compatible=[actor.id];
    items.push(item);
  }
  return items;
}
module.exports={buildItems,plan};
