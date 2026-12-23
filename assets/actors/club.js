(() => {
  const names = [
    'Лев Арыстан','Тигр','Ягуар','Рысь','Каракал',
    'Белый медведь','Малая панда','Енот','Барибал','Коала',
    'Серый волк','Фенек','Хаски','Корги','Далматин',
    'Рыжик','Сиам','Фрак','Перс','Калико',
    'Кролик','Шиншилла','Хомяк','Белка','Ёж',
    'Зебра','Жираф','Слон','Бегемот','Носорог',
    'Газель','Бизон','Буйвол','Антилопа','Верблюд',
    'Мустанг','Ослик','Бурёнка','Козлёнок','Архар',
    'Альпака','Поросёнок','Ягнёнок','Оленёнок','Лось',
    'Выдра','Бобр','Капибара','Сурикат','Барсук',
    'Орлан','Сокол','Тупик','Пингвин','Тукан',
    'Ара','Волнистик','Какаду','Павлин','Фламинго',
    'Цыплёнок','Петушок','Селезень','Гусь','Зимородок',
    'Ворон','Полярная сова','Сойка','Зарянка','Колибри',
    'Тюлень','Косатка','Дельфин','Акула','Морж',
    'Дракон','Единорог','Феникс','Йети','Огненный змей',
    'Лягушонок','Аксолотль','Хамелеон','Геккон','Крокодил',
    'Тираннозавр','Трицератопс','Стегозавр','Черепаха','Кобра',
    'Пчела','Божья коровка','Бабочка','Мотылёк','Кузнечик',
    'Рыба-клоун','Иглобрюх','Осьминог','Краб','Кит'
  ];
  // Fur, eye line measured from the top (%), and four beats of the signature dance.
  // L/R lift one paw, U raises both, J jumps, A/B lean, N bows, D dips.
  const scores = `
d78a34:48:LUJN e67a29:50:RJLJ c99340:50:ABLU b98760:58:JLBN c88b56:61:RJUA
efe3ce:45:UNDA b54a23:53:LBRJ 70625c:52:ALRU 513a34:47:DNUL 92919d:48:BNLA
827872:54:AJRU f1bc7d:68:JULR 747783:53:RLJU db8633:53:JRJL f5e7d4:48:LRBN
ed9944:50:ALNB 9a674d:51:NLUR 36303a:51:RANL 91858b:46:DBNU efaf64:47:BLJA
d09264:63:JJUL 908692:55:BRNL e9a655:44:DLJR b66327:61:JAJB 926041:56:NDRU
e4d6cc:57:ARBL e49a37:50:UNBR 9592a7:47:ADBU ae7e8c:34:DRNL 827774:51:NULA
d39950:64:JBLU 784529:48:DUNA 543e39:46:NBUD d99759:66:AJLB b87738:45:RALN
b26534:49:LRJU 978273:51:BLUR f2d5bc:43:URND e2be92:52:ALJB c89359:51:RUBA
efdbc5:50:BNRU e78c81:45:JDLR f8e8d7:54:NLJA b46937:62:JBRA 955736:57:UDNB
a87552:39:LABR 955328:41:RBLU b87548:34:NDLA b69269:41:ULRJ 645659:46:DBAL
f6eade:43:UABJ 876045:45:AJUB 353040:41:RJLB 383443:44:LRLR 393140:39:BRJU
db3328:32:UJRA 70ace3:42:LJBR f9dfbf:51:BULJ 207899:64:UAUB e97983:41:ANBR
f9c543:50:JJLR c63526:51:RLUN 267759:45:ABJN fbf0d4:38:NBRL 347eba:50:JRUB
403a55:41:RNBJ f9ede1:50:UNLR 5275ae:50:LUAR d95821:38:JBUL 678a46:38:JURU
ad9b89:41:ABLJ 383242:50:UDJR 728eaa:40:JAUB 7897b8:40:RJAN 92604b:39:DNBR
85b238:56:ULJB b479e6:52:BJNU f78422:52:UJUL 73bdea:50:DJRU c53c2a:52:RUJA
8fbe38:34:JJNU f685a1:61:BLRJ 85b741:51:RABJ e5a03e:33:JLAR 669037:37:NRDU
df5826:38:DRUJ 8188a1:57:UDLA 91ba39:58:LAJR 65b391:53:ANLU da963e:42:BARL
f4b736:58:UJBR de3136:61:JRLA b953be:55:ULUR c8996c:56:AUBU 91b538:56:JLJU
ef6426:40:RBJL f6ac36:47:DNJU e94e9b:40:LRUJ da4225:30:ULUL 368bd8:39:ABUN`.trim().split(/\s+/);
  const root = new URL('.',document.currentScript.src);
  const cache = new Map();
  async function image(src) {
    if (!cache.has(src)) {
      const img = new Image();
      img.src = src;
      cache.set(src,img.decode().then(()=>img).catch(error=>{ cache.delete(src); throw error; }));
    }
    return cache.get(src);
  }
  names.forEach((name,i)=>{
    const species = i ? 'club'+(i+1) : 'wild1';
    const [fur,eyes,steps] = scores[i].split(':');
    window.wildActors[species] = {species,name,portrait:'club/'+(i+1)+'.webp',fur:'#'+fur,eyes:+eyes,steps,i};
  });

  async function fit(actor,config) {
    const head = await image(new URL(actor.portrait,root).href);
    const {outfit='hoodie_blue',pants='jeans_blue',shoes='sneakers_white',accessory='none'} = config;
    const overlay = AVATAR_CATALOG.accessory[accessory]?.overlay;
    const hat = overlay && await image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="320" viewBox="27 0 52 42">'+overlay+'</svg>'));
    return {actor,head,hat,accessory,outfit,top:AVATAR_CATALOG.outfit[outfit],
      pants:AVATAR_CATALOG.pants[pants],shoe:AVATAR_CATALOG.shoes[shoes]};
  }

  function pose({i,steps},motion,t) {
    const phase = t*Math.PI/2;
    const pulse = Math.sin(phase+i*0.73);
    const beat = Math.sin(Math.PI*(t%1))**2;
    const swell = Math.sin(phase/2)**2;
    let lean = 2*pulse, nod = 3*Math.cos(phase+i), lift = 0;
    let left = 17+4*pulse, right = 17-4*pulse;
    if (motion==='dance' || motion==='finish') {
      const step = steps[Math.floor(t)%4];
      if ('LU'.includes(step)) left+=48*beat;
      if ('RU'.includes(step)) right+=48*beat;
      if (step==='J') lift=5*beat;
      if (step==='D') lift=-3*beat;
      if (step==='N') nod+=12*beat;
      lean+=beat*(step==='A'?-10:step==='B'?10:0);
      if (motion==='finish') { left+=22*swell; right+=22*swell; }
    } else if (motion==='wave') {
      right+=(83+14*Math.sin(phase*4))*swell;
      lean=-6*swell;
    } else if (motion==='correct' || motion==='jump') {
      lift=5*Math.sin(phase)**2;
      left+=(steps.includes('L')?76:48)*swell;
      right+=(steps.includes('R')?76:48)*swell;
    } else if (motion==='wrong') {
      lean+=6*Math.sin(phase*3)*swell;
      lift=-3*swell;
      nod-=10*swell;
    } else if (motion==='think') {
      nod+=12*swell;
      left+=35*swell;
    } else if (motion==='nod') nod+=10*Math.sin(phase*3)*swell;
    return {pose:{torso:lean,head:nod,'arm-left':left,'arm-right':-right},bends:{'arm-left':0,'arm-right':0},lift,pulse};
  }
  function weave(stitch) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=12;
    const ctx=tile.getContext('2d');
    ctx.lineWidth=1.6;
    ctx.strokeStyle='#ffffff35';
    ctx.stroke(new Path2D(stitch));
    ctx.translate(0,2);
    ctx.strokeStyle='#11132e29';
    ctx.stroke(new Path2D(stitch));
    const pattern=ctx.createPattern(tile,'repeat');
    pattern.setTransform(new DOMMatrix().scale(.14));
    return pattern;
  }
  const knit=weave('M0 1L6 5L12 1M0 7L6 11L12 7');
  const denim=weave('M-1 7L7 -1M-1 13L13 -1M5 13L13 5');
  function paint(canvas,model,motion,t,edits,portrait) {
    const {actor,head,hat,accessory,outfit,top,pants,shoe} = model;
    const {pose:p,lift,pulse} = pose(actor,motion,t);
    const c = canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save();
    c.scale(canvas.width/100,canvas.height/100);
    if (portrait) { c.translate(-35,0); c.scale(1.7,1.7); }
    c.lineJoin=c.lineCap='round';
    function path(d,fill,stroke='#211932',width=.55) {
      const shape=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(shape);}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(shape);}
    }
    function shade(d,x,w,color) {
      path(d,color);
      const g=c.createLinearGradient(x,0,x+w,0);
      for (const [n,v] of [[0,'#130c3666'],[.24,'#ffffff38'],[.52,'#ffffff00'],[1,'#100a3466']]) g.addColorStop(n,v);
      path(d,g,null);
      if (canvas.width>=320 && !portrait) {
        if (color===pants.fabric) path(d,denim,null);
        if (color===fabric && !top.shortSleeves && outfit!=='jacket_sport') path(d,knit,null);
      }
    }
    const fabric=top.fabric||'#2355b6';
    const gold='#ffce57', white='#f2f6ff';
    const headwear = accessory==='cap' || accessory==='crown';
    if (headwear && !portrait) {
      c.translate(3,6);
      c.scale(.94,.94);
    }
    c.translate(50,-lift);
    for(const side of [-1,1]){
      c.save();
      c.scale(side,1);
      c.translate(0,Math.min(0,lift));
      if(pants.short) shade('M2 74H13V91H3Z',2,11,actor.fur);
      c.save();
      c.translate(0,-Math.min(0,lift));
      const y=(pants.short?79:89)+Math.min(0,lift);
      shade(`M0 62H14L13 ${y}H2Z`,0,14,pants.fabric);
      path(`M2 ${y-2}H13M12 69V${y-2}`,null,pants.seam,.38);
      if(pants.cargo) path('M7 71H14V77L10 78L7 77ZM7 73H14',pants.fabric,pants.seam,.45);
      c.restore();
      const rim=shoe.high?84:88;
      shade(`M2 ${rim}Q8 ${rim+2} 13 ${rim}L14 90Q20 91 19 96H2Z`,2,17,shoe.fabric);
      path('M2 94Q11 95 19 94L19 96Q18 98 2 97Z',shoe.sole);
      path('M4 96H17',null,'#19163066',.35);
      path('M4 90Q7 93 11 91L8 93H4Z',shoe.trim,null);
      path('M11 90L13 92M13 90L15 92M15 91L16 92',null,shoe.trim,.65);
      if(shoe.high) path('M10 86H13M10 87.5H13M10 89H13',null,shoe.trim,.6);
      c.restore();
    }
    c.translate(0,65);
    c.rotate(p.torso*Math.PI/180);
    c.translate(0,-65+.55*pulse);
    if(outfit==='mantle_gold') shade('M-13 46L-21 75Q0 81 21 75L13 46Z',-21,42,'#9a3524');
    for(const side of [-1,1]){
      c.save();
      c.translate(side*12,49);
      c.scale(side,1);
      c.rotate(p[side<0?'arm-left':'arm-right']*side*Math.PI/180);
      shade('M-4 6H4V19Q7 25 2 27Q-4 29 -4 23Q-7 19 -4 18Z',-5,10,actor.fur);
      path('M-1 27V25M2 26.5V25',null,'#27142c88',.4);
      const end=top.shortSleeves?10:20;
      shade(`M-6 0Q0 -10 6 0L5 ${end}Q0 ${end+2} -5 ${end}Z`,-6,12,fabric);
      path(`M-5 ${end-2}Q0 ${end} 5 ${end-2}`,null,'#14204377');
      if(outfit==='jacket_sport')path('M4 0L3 17M2 0L1 17',null,white,.8);
      c.restore();
    }
    shade('M-16 47Q0 36 16 47L15 56L16 68Q0 72 -16 68L-15 56Z',-16,32,fabric);
    path('M-15 65Q0 69 15 65M-14 55L-10 57M14 61L10 62',null,'#17143355');
    c.setLineDash([.7,.6]);
    path('M-15 67Q0 71 15 67M-14 51L-13 63M14 51L13 63',null,'#ffffff66',.35);
    c.setLineDash([]);
    if(outfit==='hoodie_blue'){
      path('M-11 65L-7 59H7L11 65Q0 67 -11 65Z','#173b8044','#abcfff');
      path('M-6 48L-7 56M6 48L7 55',null,white,.75);
    } else if(outfit==='jacket_sport'){
      path('M-15 51L0 59L15 51M0 45V69',null,white,1.3);
    } else if(outfit==='mantle_gold'){
      path('M-12 45L0 58L12 45L5 69H-5Z','#823235',gold,1.4);
    } else if(top.shortSleeves){
      path('M-12 48Q0 56 12 48',null,'#274586',1.6);
    } else path('M-15 58H15M-15 60H15',null,'#64789f',.8);
    // Embroidered rosette with a different combination of thread and petals per character.
    c.save();
    c.translate(outfit==='jacket_sport'?8:0,top.shortSleeves?58:55);
    const petals=4+actor.i%10;
    c.fillStyle='hsl('+Math.floor(actor.i/10)*36+' 85% 60%)';
    for(let k=0;k<petals;k++){
      c.rotate(2*Math.PI/petals);
      c.beginPath();c.ellipse(0,2,.85,1.55,0,0,Math.PI*2);c.fill();
    }
    path('M-1 0L0 -1.5L1 0L0 1.5Z',gold,white,.4);
    c.restore();
    c.translate(0,32);
    c.rotate(p.head*Math.PI/180);
    const scale=Math.min(51/head.width,42/head.height);
    const w=head.width*scale,h=head.height*scale;
    c.shadowColor='#15072577';c.shadowBlur=canvas.width*.018;c.shadowOffsetY=canvas.width*.012;
    c.drawImage(head,-w/2,17-h,w,h);
    c.shadowColor='transparent';
    if(hat){
      const glasses=accessory.includes('glasses');
      const ratio=glasses?w/48:headwear?Math.min(w/44,h*actor.eyes/1500,.95):w/44;
      const eyeLine = 17-h+h*actor.eyes/100;
      const brim = accessory==='cap' ? 20 : 16;
      const y=glasses ? eyeLine-24*ratio : headwear
        ? Math.min(17-h-2,eyeLine-4-brim*ratio) : 17-h-2;
      c.drawImage(hat,-26*ratio,y,52*ratio,42*ratio);
    }
    c.restore();
  }
  window.GradeUpClub={fit,pose,paint};
})();
