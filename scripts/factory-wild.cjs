'use strict';
// Species, coat, ears or crest, muzzle, markings. These are drawing instructions only.
const rows=`Лев e99c39 round cat mane
Тигр f08729 round cat stripe
Рысь c98e57 tuft cat dot
Гепард edb852 round cat tear
Ягуар d79138 round cat spot
Пума cd915d round cat brow
Каракал c86d3c tuft cat tear
Манул 97877a side cat stripe
Сервал e9aa46 tall cat spot
Оцелот c08642 point cat dot
Панда f9f6ed black bear mask
Коала 9caabe fluff oval brow
Бурый-медведь 89533a round bear plain
Белый-медведь e9f5ff round oval plain
Малайский-медведь 544046 round bear brow
Фенек eec487 huge dog brow
Песец d5eafa point dog plain
Шакал b98b48 tall dog blaze
Койот 908177 point dog brow
Гиена b49863 round dog spot
Енот 8494a2 point dog mask
Барсук 606575 side dog blaze
Скунс 423951 round dog blaze
Выдра 9e6746 side bear cheek
Хорёк 976242 round dog mask
Куница a57347 tall bear brow
Росомаха 6a4941 round bear mask
Сурикат d3aa75 side dog mask
Мангуст c09b78 side dog brow
Бинтуронг 48475a tuft cat cheek
Жираф f7b64b knobs horse spot
Зебра f7f5f1 horse horse stripe
Лошадь b4633c horse horse blaze
Осёл 918679 long horse brow
Верблюд dba755 side horse tuft
Лама e7caa3 tall sheep tuft
Альпака f5ede0 point sheep wool
Коза e5ccb1 horn sheep blaze
Баран d5b597 curl sheep wool
Як 735146 wide cow tuft
Бизон 875337 wide cow mane
Бык ad6947 horn cow brow
Корова fcf5ef short cow patch
Буйвол 64647a wide cow blaze
Антилопа d9a258 spike sheep tear
Сайгак e3bd84 spike oval brow
Олень af7048 antler sheep dot
Лось 835039 palm horse brow
Косуля d78c50 short sheep cheek
Носорог 8995ab side rhino plain
Слон 8098b6 fan trunk brow
Бегемот 9673a8 small cow cheek
Тапир 4c4a59 round trunk blaze
Кабан 83584a point pig tusk
Поросёнок f89eaa flop pig cheek
Кролик efe4d2 long bunny brow
Заяц a89379 long bunny blaze
Пищуха cb9669 round bunny cheek
Мышь 8f92b4 big tiny cheek
Крыса a7a7b4 round tiny brow
Хомяк f1b95f small tiny blaze
Морская-свинка b77244 flop tiny patch
Бобр 995b3c small tooth brow
Белка d9662a tuft tooth blaze
Бурундук d08746 small tooth stripe
Сурок b48253 side tooth cheek
Шиншилла 97a0bd big bunny brow
Капибара b57a44 small horse plain
Ёж b88e68 small dog spikes
Дикобраз 5b5156 round tiny spikes
Кенгуру c68954 tall dog plain
Вомбат 957869 small oval brow
Лемур b9b5ba fluff cat mask
Горилла 565566 side ape brow
Орангутан c85e26 side ape mane
Тюлень b8c8d3 none bear dot
Морж a76d53 none bear tusk
Дельфин 549fc4 fin smile blaze
Акула 819cb3 fin teeth brow
Косатка 26374c fin smile patch
Пингвин 33415d none beak heart
Тупик 45485d none parrot heart
Орёл f6f2de none hook brow
Сокол 818ba4 none hook tear
Попугай e75141 crest parrot heart
Какаду f6eee2 crest hook cheek
Утка 258b73 none bill plain
Фламинго ff8eac plume parrot brow
Павлин 158ea8 crown beak tear
Петух f5e7cb comb beak cheek
Синица 33405e none beak cheek
Снегирь 3b3949 none bill red
Дятел 474757 redcrest beak blaze
Удод e9a35e crest beak stripe
Страус c0a697 plume bill brow
Черепаха 89ac52 none smile spot
Лягушка 63bd55 bumps smile cheek
Крокодил 579052 bumps teeth dot
Аксолотль f6abbc gills smile cheek
Хамелеон 55b783 crest smile stripe`.split('\n').map(line=>line.split(' '));
function drawWild([title,hex,ear,nose,mark]){
 const coat='#'+hex, cream='#fff0d2', ink='#30243b', rose='#ed928f';
 const bird=['beak','parrot','hook','bill'].includes(nose);
 const wide=['cow','horse','pig','rhino','teeth'].includes(nose);
 const r=wide?76:bird?79:ear==='fan'?74:85;
 const e=(x,y,a,b,c,stroke=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke-width="${stroke}"/>`;
 const p=(d,c,w=2)=>`<path d="${d}" fill="${c}" stroke-width="${w}"/>`;
 const pair=s=>s+'<g transform="scale(-1 1)">'+s+'</g>';
 const ears={
  tuft:'M37 60L79 3 82 22 76 84Z',point:'M28 52Q94 -28 77 82Z',tall:'M28 60Q76 -51 72 72Z',
  huge:'M26 65Q123 -51 89 39L75 90Z',long:'M22 55C26 -37 93 -21 57 64Z',
  horse:'M24 57Q20 -11 44 9L61 63Z',flop:'M37 51Q110 0 79 88Z',
  fan:'M38 58C133 -31 147 148 54 132Z',side:'M40 53Q125 20 76 81Z',
  gills:'M55 67L119 36 98 68 128 80 95 93 116 122 56 103Z',
  fin:'M-29 50Q-20 1 8 -5L19 50Z'
 };
 const horns={antler:'M37 57L37 13M37 40L59 27 63 4M37 28L22 16',palm:'M34 54L76 37 91 9 67 23 66 1 49 24 35 12Z',
  wide:'M45 46Q94 58 101 10Q81 34 44 26Z',spike:'M25 52Q22 17 46 -10L40 51Z',
  horn:'M23 46L46 -1 42 51Z',short:'M31 45L52 14 50 53Z',knobs:'M26 49L29 11'};
 const round={small:15,round:24,fluff:35,big:37,black:27,bumps:24,curl:34}[ear];
 let out=pair(round?e(ear==='bumps'?39:63,ear==='bumps'?52:44,round,round,ear==='black'?ink:coat,3)+e(63,44,round*.6,round*.59,ear==='curl'?'#ae7547':ear==='bumps'?coat:rose):ears[ear]?p(ears[ear],coat,3):'');
 if(horns[ear])out+=pair(p(ears.side,coat)+p(horns[ear],ear==='antler'?'none':'#f3c589',ear==='antler'||ear==='knobs'?8:3)+(ear==='knobs'?e(29,11,9,9,coat,2):''));
 if(['mane','spikes'].includes(mark))out+=Array.from({length:16},(_,i)=>`<g transform="translate(0 88) rotate(${22.5*i})">${mark==='mane'?e(0,-72,29,23,'#8b402b',2):p('M-28 -59L0 -97 28 -59Z','#633c38')}</g>`).join('');
 if(['crest','plume','redcrest','comb','crown'].includes(ear))out+=pair(p('M0 61L-9 6Q20 -9 15 29Q55 -3 32 53Z',ear==='crest'?'#f8cc42':ear==='crown'?'#2ad1ba':ear==='plume'?coat:'#ef4745'));
 out+=e(0,91,r,68,'url(#pelt)',3);
 const masks={stripe:p('M4 24L12 55 19 27M65 57L45 64 75 69M78 86L60 98 81 96',ink,0),
 mask:e(37,86,35,29,ink),tear:p('M24 77Q29 117 59 122L38 78Z',ink,0),
 blaze:p('M0 24Q13 29 10 55L24 117H0Z',cream,0),patch:e(39,79,36,39,ink),
 cheek:e(57,110,16,8,bird?cream:rose),red:e(24,120,38,27,'#ee5844'),
 heart:e(30,96,40,48,cream),wool:e(17,34,24,20,cream)+e(43,44,19,16,cream),
 tuft:p('M0 52L-12 11 16 25 39 15 21 51Z',ink,0),brow:e(34,58,13,5,cream),
 dot:e(57,57,6,5,cream)+e(49,42,4,4,cream)+e(23,39,5,5,cream),
 spot:e(59,57,8,7,'#71412c')+e(43,43,8,5,ink)+e(19,34,6,7,ink)+e(68,106,6,8,ink)};
 out+=pair(masks[mark]||'');
 const eyes=pair(e(34,85,18,21,'#fffdfa',2)+e(32,87,14,17,ink)+e(32,92,10,9,'#875230')+e(31,85,9,12,'#19182f')+e(27,79,5,5,'white')+e(37,92,2,2,'white'));
 out+=eyes;
 if(bird)out+=nose==='bill'?e(0,118,37,15,'#ffb037',3):p(nose==='beak'?'M-22 114Q0 97 22 114L0 138Z':'M-28 119Q-8 88 25 110Q33 136 3 147L-7 122Z','#ffac32',3);
 else if(nose==='trunk')out+=p('M-18 111Q-15 181 9 174Q37 169 23 147L13 150 17 110',coat,3)+p('M-12 125H6M-8 136H8','none');
 else if(['smile','teeth'].includes(nose))out+=e(0,127,61,26,cream)+(nose==='teeth'?pair(p('M9 132L16 144 22 131Z','white')):'');
 else {
  out+=e(0,128,wide?57:43,26,cream);
  if(['pig','cow','horse','ape','rhino'].includes(nose))out+=e(0,120,wide?36:26,15,nose==='pig'?rose:coat,2)+pair(e(15,120,4,6,ink));
  else out+=nose==='oval'?e(0,110,15,24,ink):p(nose==='tiny'||nose==='bunny'?'M-9 111Q0 105 9 111L0 120Z':'M-17 111Q0 103 17 111Q0 137 -17 111Z',nose==='bunny'||nose==='tiny'?rose:ink);
  if(nose==='rhino')out+=p('M-15 115L0 69 15 115Z',cream);
  if(nose==='tooth'||nose==='bunny')out+=pair(p('M0 131H9V144H0Z','white'));
  if(nose==='cat')out+=pair(p('M33 119L73 113M33 126L73 134','none'));
  if(mark==='tusk')out+=pair(p('M20 124L33 162 38 122Z',cream));
 }
 if(!bird&&nose!=='trunk')out+=p('M-19 132Q0 145 19 132','none',3);
 const blink=pair(e(34,85,20,23,coat)+p('M19 87Q34 78 49 87','none',4));
 return {name:title.replaceAll('-',' '),coat,head:`<defs><radialGradient id="pelt" cx=".4" cy=".3" r=".76"><stop stop-color="${coat}"/><stop offset=".5" stop-color="${coat}"/><stop offset="1" stop-color="${ink}"/></radialGradient></defs>`+out,
 blink,smile:pair(p('M20 61Q34 51 47 58','none',4)),laugh:bird||nose==='trunk'?pair(e(60,104,12,5,rose)):p('M-16 132Q0 136 16 132Q0 161 -16 132',ink)+e(0,141,7,3,rose)};
}
module.exports={rows,drawWild};
