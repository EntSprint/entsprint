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
  // Coordinates use a 120 x 120 reference portrait. Each row follows the name list.
  // left eye x, right eye x (0 for profile), y, radii, ear base x/y, chest %, arm %, anatomy, tail, accent.
  const profiles = [
    [47,78,55,7,7,0,0,110,103,'paw','lion','83341d'],
    [41,81,54,8,8,19,23,106,106,'paw','stripe','2a1b1a'],
    [39,83,60,9,9,19,22,98,105,'paw','spots','462820'],
    [43,79,68,8,8,27,31,97,101,'paw','bob','332122'],
    [42,83,77,9,7,27,43,91,107,'paw','cat','41211c'],
    [44,83,48,7,9,18,24,118,100,'paw','bob','d7c6b2'],
    [46,80,65,7,8,20,28,103,95,'paw','rings','5f251b'],
    [43,78,68,7,8,21,26,100,97,'paw','rings','26232b'],
    [41,82,55,7,9,21,24,116,106,'paw','bob','b27a47'],
    [42,81,67,7,10,18,33,112,91,'paw','none','edbfb4'],
    [45,78,60,7,7,28,33,104,107,'paw','brush','e5d4b8'],
    [46,78,82,7,8,28,54,87,92,'paw','brush','714530'],
    [44,78,62,8,7,27,31,102,103,'paw','brush','f7f5ee'],
    [44,79,62,7,8,25,38,105,86,'paw','bob','fff0cd'],
    [43,81,50,7,11,0,0,96,107,'paw','spots','2e2321'],
    [42,81,64,9,10,24,31,94,98,'paw','stripe','a14514'],
    [40,81,71,10,10,25,37,88,106,'paw','cat','432522'],
    [40,83,67,10,10,25,33,96,101,'paw','cat','f7ead8'],
    [45,79,57,9,9,23,22,108,93,'paw','brush','e3dace'],
    [40,81,69,10,10,26,35,95,96,'paw','rings','3c2825'],
    [35,86,71,8,10,32,47,92,92,'paw','cotton','fff2d9'],
    [42,83,66,7,10,22,41,108,92,'paw','brush','c7c2c6'],
    [42,84,51,8,10,25,26,114,85,'paw','bob','ffedcd'],
    [34,89,66,9,10,27,37,89,93,'paw','plume','ffb958'],
    [42,81,68,7,9,0,0,107,87,'paw','spikes','543227'],
    [39,84,68,8,9,20,32,95,108,'hoof','switch','25232c'],
    [40,82,62,8,10,18,44,85,109,'hoof','switch','804427'],
    [43,79,58,7,10,0,0,120,103,'pad','switch','dbb5ae'],
    [34,87,41,8,10,19,21,122,91,'pad','bob','683f48'],
    [31,90,66,8,10,18,28,117,99,'pad','switch','514241'],
    [41,83,76,8,9,17,55,84,104,'hoof','bob','fff6e2'],
    [42,85,57,7,8,0,0,121,104,'hoof','switch','38211b'],
    [43,79,55,6,9,0,0,119,102,'hoof','switch','30242a'],
    [40,80,72,7,8,17,54,87,107,'hoof','bob','f9ddbc'],
    [35,86,48,8,8,0,0,103,108,'hoof','switch','764223'],
    [45,90,59,7,9,36,21,92,109,'hoof','horse','63291c'],
    [38,84,68,7,8,27,40,94,103,'hoof','switch','443437'],
    [43,82,56,7,10,0,0,111,99,'hoof','switch','6f3523'],
    [40,82,57,7,9,0,0,92,102,'hoof','bob','f4ddba'],
    [42,82,53,7,9,0,0,112,98,'hoof','cotton','a56734'],
    [35,90,63,9,8,27,24,100,99,'hoof','cotton','fff4dd'],
    [43,84,64,7,10,20,35,113,91,'hoof','curl','a94759'],
    [43,79,67,7,11,0,0,107,94,'hoof','cotton','ffedd9'],
    [44,83,75,8,10,19,52,89,103,'hoof','bob','ffecd0'],
    [47,80,62,5,7,0,0,109,110,'hoof','bob','492927'],
    [34,87,41,7,9,0,0,96,95,'paw','otter','e8c697'],
    [35,84,39,7,8,0,0,111,96,'paw','paddle','552a1c'],
    [30,89,37,6,8,16,20,115,89,'paw','none','68402c'],
    [41,82,44,9,12,0,0,82,98,'paw','cat','382420'],
    [40,83,54,7,10,21,26,108,97,'paw','bob','eee8da'],
    [39,82,49,9,8,0,0,111,110,'wing','fan','593824'],
    [35,85,51,10,10,0,0,96,109,'wing','fan','392c31'],
    [32,88,51,9,11,0,0,105,90,'wing','none','f98c26'],
    [32,88,57,10,11,0,0,116,91,'flipper','none','f5eee0'],
    [34,0,46,10,11,0,0,98,99,'wing','fan','f79524'],
    [46,96,43,8,9,0,0,97,108,'wing','fan','2675c1'],
    [38,93,47,8,9,0,0,94,92,'wing','fan','3947a2'],
    [46,94,63,8,8,0,0,101,105,'wing','fan','f6b32e'],
    [40,80,67,7,9,0,0,91,102,'wing','peacock','47c09a'],
    [19,68,50,8,9,0,0,83,109,'wing','fan','aa2947',-11],
    [38,88,61,8,10,0,0,113,84,'wing','bob','ed8a23'],
    [49,92,55,6,7,0,0,102,96,'wing','plume','247670'],
    [35,86,45,8,9,0,0,104,95,'wing','fan','64452b'],
    [34,89,37,6,9,0,0,100,106,'wing','fan','ffb23b'],
    [32,84,56,7,9,0,0,93,101,'wing','fan','ec8834'],
    [39,92,40,8,9,0,0,95,110,'wing','fan','8f8bca'],
    [39,85,51,10,11,0,0,115,101,'wing','fan','968477'],
    [40,90,58,8,8,0,0,99,100,'wing','fan','243157'],
    [35,85,49,7,9,0,0,108,89,'wing','fan','583729'],
    [33,89,44,7,9,0,0,84,92,'wing','fan','d8317d'],
    [34,88,43,10,10,0,0,114,93,'flipper','fluke','ece6d9'],
    [28,94,61,6,7,0,0,113,103,'flipper','fluke','faf6e5'],
    [20,100,49,5,8,0,0,95,105,'flipper','fluke','cfecfa'],
    [23,99,50,5,6,0,0,110,107,'flipper','shark','e3eef5'],
    [32,87,28,5,6,0,0,122,96,'flipper','fluke','e6bc80'],
    [48,89,70,7,11,0,0,104,104,'claw','dragon','f0cd46'],
    [51,93,70,9,11,28,35,89,101,'hoof','horse','ef94df'],
    [40,83,69,9,10,0,0,96,110,'wing','plume','ffce3e'],
    [43,80,54,9,9,0,0,120,107,'paw','none','f6ffff'],
    [38,85,65,9,10,0,0,110,105,'claw','dragon','ff9a33'],
    [31,90,38,12,18,0,0,110,91,'web','none','f4dc71'],
    [42,83,69,7,11,0,0,97,89,'web','newt','e03480'],
    [33,91,64,10,11,0,0,89,97,'web','curl','f9b734'],
    [33,92,42,11,18,0,0,93,96,'web','newt','ffc537'],
    [36,85,31,7,11,0,0,112,106,'claw','ridge','dbcd66'],
    [35,96,31,8,10,0,0,108,83,'claw','ridge','ffbc4b'],
    [42,82,73,6,8,0,0,119,95,'claw','ridge','eac980'],
    [37,86,74,8,10,0,0,109,94,'claw','ridge','f1812d'],
    [30,90,58,8,13,0,0,105,92,'flipper','shell','af983b'],
    [38,84,35,7,11,0,0,86,105,'scale','curl','f5cb61'],
    [46,87,71,9,12,0,0,106,86,'bug','bee','342235'],
    [40,90,78,10,12,0,0,110,87,'bug','lady','232032'],
    [46,78,74,7,12,0,0,86,90,'bug','butterfly','ec91ec'],
    [40,80,71,9,12,0,0,102,91,'bug','moth','f4deb8'],
    [32,88,70,10,12,0,0,84,108,'bug','hopper','e1e746'],
    [52,89,67,8,13,0,0,99,89,'fin','fish','fff6dc'],
    [36,84,56,9,13,0,0,118,87,'fin','fish','f9e9bc'],
    [39,83,65,10,13,0,0,107,102,'tentacle','octopus','ffb2c0'],
    [40,82,22,7,13,0,0,116,94,'pincer','crab','ffbd64'],
    [24,98,63,7,9,0,0,121,98,'flipper','fluke','a6e8ff']
  ];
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
    const [fur,,steps] = scores[i].split(':');
    const [lx,rx,ey,ex,ry,earX,earY,chest,reach,kind,tail,accent,dy=0]=profiles[i];
    window.wildActors[species] = {species,name,portrait:'club/'+(i+1)+'.webp',fur:'#'+fur,eyes:ey/1.2,steps,i,
      lx,rx,ey,ex,ry,earX,earY,chest,reach,kind,tail,accent:"#"+accent,dy};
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

  function pose({i,steps,kind,chest,reach},motion,t) {
    const phase = t*Math.PI/2;
    const pulse = Math.sin(phase+i*0.73);
    const flying=kind==='wing'||kind==='bug';
    const swimming=['fin','flipper','tentacle'].includes(kind);
    const happy=['jump','correct','dance','finish'].includes(motion);
    const beat = Math.sin(Math.PI*(t%1))**2;
    const swell = Math.sin(phase/2)**2;
    let lean = 2*pulse, nod = 3*Math.cos(phase+i), lift = 0;
    let left = 17+4*pulse, right = 17-4*pulse;
    if (motion==='dance' || motion==='finish') {
      const step = steps[Math.floor(t)%4];
      if ('LU'.includes(step)) left+=42*beat;
      if ('RU'.includes(step)) right+=42*beat;
      if (step==='J') lift=5*beat;
      if (step==='D') lift=-3*beat;
      if (step==='N') nod+=12*beat;
      lean+=beat*(step==='A'?-10:step==='B'?10:0);
      if (motion==='finish') { left+=22*swell; right+=22*swell; }
    } else if (motion==='wave') {
      right+=(83+14*Math.sin(phase*4))*swell;
      lean=-6*swell;
    } else if (motion==='correct' || motion==='jump') {
      lift=4*Math.sin(phase)**2;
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
    const drive=happy?swell:0;
    const shy=motion==='wrong'?swell:0;
    const rhythm=Math.sin(phase*(flying?4:2)+i*.63);
    const flap=(8+drive*19)*rhythm;
    if(flying){
      left+=12+flap*.25;
      right+=10+flap*.25;
      lift+=drive*.6;
    } else if(swimming){
      lean+=rhythm*(2+drive*3);
      left+=flap*.38;right-=flap*.38;
    }
    const lead=steps[0]==='L'||steps[0]==='A'?-1:1;
    nod+=lead*(drive*(reach-94)*.36+shy*(chest-94)*.25);
    left+=shy*(lead<0?28:4);
    right+=shy*(lead>0?28:4);
    const tail=(6+drive*7)*Math.sin(phase*2+i*.4)-shy*11;
    const ear=2*pulse+drive*rhythm*6+shy*6;
    const blink=motion==='blink'?2:1.1+(i%11)*.19;
    const lid=Math.max(0,1-Math.abs(t%4-blink)/.145,shy*.43,motion==='think'?swell*.23:0);
    const spark=drive*(.7+.3*rhythm);
    return {pose:{torso:lean,head:nod,tail,ear,flap,lid,spark,'arm-left':left,'arm-right':-right},bends:{'arm-left':0,'arm-right':0},lift,pulse};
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
  function behind(c,actor,p,path,shade) {
    const {tail,fur,accent}=actor;
    const swing=p.tail*Math.PI/180;
    c.save();
    c.translate(-7,67);
    c.rotate(swing);
    if (['lion','stripe','spots','rings','cat','switch','brush','plume','horse','otter','newt','ridge','dragon'].includes(tail)) {
      const bushy=['brush','plume','horse','rings'].includes(tail);
      const reptile=['ridge','dragon','newt','otter'].includes(tail);
      if (bushy) {
        shade('M0 4C-27 16 -34 -10 -25 -25Q-24 -20 -20 -19L-21 -24C-9 -17 -20 -6 0 -3Z',-29,29,fur);
        path('M-28 -11Q-29 -19 -25 -25Q-24 -20 -20 -19L-21 -24Q-15 -20 -17 -13L-22 -15L-22 -11Z',accent);
        if(tail==='rings') path('M-27 -6L-16 -9M-22 1L-13 -5M-14 6L-9 -2',null,accent,3);
      } else if(reptile) {
        if(tail!=='otter')path('M-8 -3L-14 -11L-17 -5L-23 -13L-24 -7L-31 -12L-25 0Z',accent);
        shade('M0 -8Q-25 0 -32 -15Q-30 8 0 6Z',-32,32,fur);
        path('M-28 -6Q-21 5 -4 3',null,accent,1.5);
      } else {
        const curve='M0 1C-26 9 -19 -15 -28 -14';
        path(curve,null,'#25192b',5);
        path(curve,null,fur,3.8);
        if(tail==='switch'||tail==='lion')shade('M-26 -12Q-36 -9 -33 -21Q-31 -18 -28 -18Q-24 -17 -26 -12Z',-34,10,accent);
        else {
          c.setLineDash(tail==='spots'?[1,4]:[2,3]);
          path(curve,null,accent,tail==='cat'?1:2.9);
          c.setLineDash([]);
        }
      }
    } else if (tail==='curl'||tail==='octopus') {
      const d='M0 0C-32 15 -32 -15 -20 -10C-14 -7 -20 -1 -22 -4';
      path(d,null,'#24152a',6);path(d,null,fur,5);path(d,null,accent,1);
    } else if (tail==='paddle') {
      shade('M1 3C-38 25 -36 -11 -14 -5L0 -3Z',-29,30,accent);
      path('M-22 -4L-14 9M-27 0L-20 9M-13 -5L-22 9M-7 -3L-14 8',null,'#eaa76888');
    } else if(['fish','shark','fluke'].includes(tail)) {
      shade('M0 7Q-19 10 -25 -4Q-34 -3 -36 -12Q-27 -14 -24 -10Q-24 -18 -16 -21Q-13 -10 -20 -6Q-13 1 0 -6Z',-36,36,fur);
      path('M-32 -10Q-25 -9 -22 -5Q-21 -12 -17 -16',null,accent,1);
    } else if(['bob','cotton'].includes(tail)) {
      c.translate(-10,2);
      shade('M-6 1Q-9 -6 -3 -6Q0 -10 4 -6Q10 -5 7 2Q9 8 0 7Q-7 8 -6 1Z',-7,15,tail==='cotton'?accent:fur);
    }
    c.restore();
    if(tail==='shell'||tail==='spikes'||tail==='lady'){
      shade('M-21 59Q-20 34 0 36Q20 34 21 59Q21 79 0 79Q-21 79 -21 59Z',-21,42,tail==='lady'?fur:accent);
    }
    for(const side of [-1,1]){
      c.save();
      c.scale(side,1);
      c.translate(9,55);
      if(['butterfly','bee','moth','dragon','hopper','lady'].includes(tail)){
        c.rotate(p.flap*.006);
        if(tail==='dragon') {
          shade('M0 1Q8 -20 27 -26Q20 -17 28 -6Q19 -9 18 1Q9 -4 7 7Z',0,28,accent);
          path('M0 1Q7 -16 27 -26M11 -15L18 1M13 -16L28 -6',null,fur,2);
        } else {
          const glass=tail==='bee'||tail==='hopper';
          shade('M0 2C4 -23 33 -33 26 -12Q24 -4 16 -2C33 1 23 22 12 14Z',0,28,glass?'#bef2ffcf':accent);
          path('M2 1Q18 -5 24 -17M2 1L20 8M3 0L14 -15',null,'#35294a99',.9);
          if(!glass)path('M17 -14a4 4 0 1 0 .1 0M15 4a3 3 0 1 0 .1 0',fur);
        }
      } else if(tail==='fan'||tail==='peacock'){
        c.translate(-8,11);
        for(let k=0;k<3;k++){
          c.rotate((tail==='peacock'?.6:.32)+swing*.3);
          shade('M0 0Q-9 27 0 27Q9 27 0 0Z',-5,10,k%2?fur:accent);
          if(tail==='peacock')path('M0 17a3 4 0 1 0 .1 0','#244291','#efbf58',1);
        }
      } else if(tail==='octopus'||tail==='crab'){
        for(let k=0;k<2;k++){
          c.translate(0,7);
          c.rotate(swing);
          const d=tail==='crab'?'M0 0L12 -4L19 3':'M0 0Q15 15 21 1';
          path(d,null,'#391f31',5);path(d,null,fur,4);path(d,null,accent,1);
        }
      } else if(tail==='spikes'){
        path('M10 -9L16 -11L11 -3L18 -2L12 4L17 7L9 9Z',accent);
      }
      c.restore();
    }
  }

  function hand(c,{kind,fur,accent},p,path,shade) {
    shade('M-4 6H4V22H-4Z',-4,8,fur);
    if (kind==='wing') {
      for(let j=-1;j<=1;j++){
        c.save();
        c.translate(j*2,18);
        c.rotate(-j*(.24+p.flap*.002));
        shade('M-3 0Q-4 9 0 14Q5 10 3 0Z',-3,7,j?accent:fur);
        path('M0 4V11',null,'#ffffff77');
        c.restore();
      }
    } else if(kind==='hoof'||kind==='pad'){
      shade('M-4 20H4L6 27Q0 30 -6 27Z',-6,12,kind==='hoof'?'#43303a':fur);
      path('M0 24V28',null,'#211932',1);
    } else if(kind==='flipper'||kind==='fin'){
      shade('M-4 18Q-8 32 5 32L4 18Z',-6,11,fur);
      path('M-3 22L2 30M0 22L3 28',null,accent,.85);
    } else if(kind==='tentacle'||kind==='scale') {
      const d='M0 20Q-2 32 6 28';
      path(d,null,'#301830',7);path(d,null,fur,6);
      path('M-1 23L0 26L3 28',null,accent,1.6);
    } else if(kind==='pincer'){
      shade('M-4 19Q-12 27 -3 32L0 25L3 32Q12 27 4 19Z',-8,16,fur);
      path('M-5 23L-5 27M5 23L5 27',null,accent,1.3);
    } else {
      shade('M-4 18Q-8 20 -5 24Q-5 29 0 29Q7 29 4 18Z',-5,10,kind==='bug'?accent:fur);
      for(let j=-1;j<=1;j++){
        c.save();c.translate(j*3,27-Math.abs(j));
        if(kind==='claw')path('M-1 0L1 0L0 4Z','#ffe6bd');
        else if(kind==='web')path('M0 0V3',null,accent,2.6);
        else path('M0 0V1.4',null,'#28152777');
        c.restore();
      }
    }
  }
  function face(c,head,actor,p,w,h,path,accessory) {
    const {lx,rx,ey,ex,ry,earX,earY,dy,fur}=actor;
    c.save();
    c.translate(-w/2,17-h);
    c.scale(w/120,h/120);
    const twitch=earY && !['cap','headphones','crown'].includes(accessory);
    const earWidth=Math.min(earX+5,earY*.7);
    function ear(side,inset=0) {
      const x=side===1?120-earX:earX;
      const edge=side===1?120:0;
      const y=earY-inset;
      return new Path2D(`M${edge} 0H${x-side*(earWidth-inset)}L${x-side*(earWidth*.55-inset)} ${y*.62}L${x+side*inset} ${y}H${edge}Z`);
    }
    if(twitch) {
      c.save();
      const mask=new Path2D();
      mask.rect(0,0,120,120);
      for(const side of [-1,1])mask.addPath(ear(side,Math.min(9,earY*.25)));
      c.clip(mask,'evenodd');
      c.drawImage(head,0,0,120,120);
      c.restore();
      c.shadowColor='transparent';
      for(const side of [-1,1]){
        c.save();
        const x=side===1?120-earX:earX;
        c.translate(x,earY);
        c.rotate(side*(side===1?p.ear:p.ear*.7)*Math.PI/180);
        c.translate(-x,-earY);
        const clip=ear(side);
        c.clip(clip);
        c.drawImage(head,0,0,120,120);
        c.restore();
      }
    } else c.drawImage(head,0,0,120,120);
    c.shadowColor='transparent';
    for(const x of [lx,rx]){
      if(!x)continue;
      c.save();
      c.translate(x,ey+(x===rx?dy:0));
      c.scale(ex*1.13,ry*1.12);
      if(p.lid>.01){
        const y=2*p.lid-1;
        c.beginPath();c.ellipse(0,0,1,1,0,0,Math.PI*2);c.clip();
        const lid=c.createLinearGradient(0,-1,0,1);
        lid.addColorStop(0,fur);lid.addColorStop(1,actor.accent);
        path(`M-1 -1H1V${y}Q0 ${y+.24} -1 ${y}Z`,lid,null);
        path(`M-1 ${y}Q0 ${y+.24} 1 ${y}`,null,'#201324',.16);
        if(y>.5)path('M-.8 0Q0 .54 .8 0',null,'#241327',.19);
      } else if(p.spark>.05) {
        c.globalAlpha=p.spark;
        path('M-.3 -.98L-.2 -.54L.16 -.42L-.2 -.32L-.3 .14L-.4 -.32L-.78 -.42L-.4 -.54Z','#fff',null);
      }
      c.restore();
    }
    c.restore();
    c.shadowColor='transparent';
  }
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
    if(!portrait) behind(c,actor,p,path,shade);
    c.save();
    c.scale(1+(actor.chest-100)*.006,1);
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
    c.restore();
    c.translate(0,65);
    c.rotate(p.torso*Math.PI/180);
    c.translate(0,-65+.55*pulse);
    c.save();
    c.scale(actor.chest/100,1);
    if(outfit==='mantle_gold') shade('M-13 46L-21 75Q0 81 21 75L13 46Z',-21,42,'#9a3524');
    for(const side of [-1,1]){
      c.save();
      c.translate(side*12,49);
      c.scale(side*100/actor.chest,1);
      c.rotate(p[side<0?'arm-left':'arm-right']*side*Math.PI/180);
      c.scale(1,actor.reach/100);
      hand(c,actor,p,path,shade);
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
    c.restore();
    path('M-7 46Q0 53 7 46L5 40H-5Z',actor.fur);
    c.translate(0,32);
    c.rotate(p.head*Math.PI/180);
    const scale=Math.min(51/head.width,42/head.height);
    const w=head.width*scale,h=head.height*scale;
    if(actor.kind==='pincer') c.translate(0,4);
    c.shadowColor='#15072577';c.shadowBlur=canvas.width*.018;c.shadowOffsetY=canvas.width*.012;
    face(c,head,actor,p,w,h,path,accessory);
    c.shadowColor='transparent';
    if(hat){
      const glasses=accessory.includes('glasses');
      const ratio=glasses?Math.min(1.22,Math.max(.68,w*(actor.rx-actor.lx)/1800)):headwear?Math.min(w/44,h*actor.eyes/1500,.95):w/44;
      const eyeLine = 17-h+h*actor.eyes/100;
      const brim = accessory==='cap' ? 20 : 16;
      const y=glasses ? eyeLine-24*ratio : headwear
        ? Math.min(17-h-2,eyeLine-4-brim*ratio) : 17-h-2;
      if(glasses && actor.rx){
        c.translate(w*((actor.lx+actor.rx)/240-.5),0);
        c.rotate(Math.atan2(actor.dy*h,(actor.rx-actor.lx)*w));
      }
      c.drawImage(hat,-26*ratio,y,52*ratio,42*ratio);
    }
    c.restore();
  }
  window.GradeUpClub={fit,pose,paint};
})();
