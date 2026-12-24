var GradeUpActors=(()=>{var K=Object.defineProperty;var ye=Object.getOwnPropertyDescriptor;var me=Object.getOwnPropertyNames;var we=Object.prototype.hasOwnProperty;var ue=(e,t)=>{for(var a in t)K(e,a,{get:t[a],enumerable:!0})},xe=(e,t,a,o)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of me(t))!we.call(e,i)&&i!==a&&K(e,i,{get:()=>t[i],enumerable:!(o=ye(t,i))||o.enumerable});return e};var be=e=>xe(K({},"__esModule",{value:!0}),e);var Le={};ue(Le,{actors:()=>he,pose:()=>Fe,catalog:()=>$,fit:()=>fe,inspectMotion:()=>le,mount:()=>Be,paint:()=>te,tracks:()=>Ce});var N={monkey:{id:"abu",name:"\u0410\u0431\u0443",species:"monkey",width:1024,height:1024,style:"hd",layers:[{id:"tail",src:"abu-tail.png",x:135,y:648,w:276,h:265,px:413,py:749,z:5,parent:"torso",left:737,top:0},{id:"leg-left",src:"abu-leg-left.png",x:387,y:644,w:137,h:243,px:464,py:675,z:10,parent:"torso",left:135,top:346},{id:"leg-right",src:"abu-leg-right.png",x:524,y:631,w:131,h:260,px:581,py:675,z:10,parent:"torso",left:0,top:346},{id:"foot-left",src:"abu-foot-left.png",x:343,y:851,w:150,h:103,px:435,py:855,z:12,parent:"leg-left",left:633,top:346},{id:"foot-right",src:"abu-foot-right.png",x:541,y:854,w:158,h:99,px:608,py:855,z:12,parent:"leg-right",left:787,top:346},{id:"torso",src:"abu-torso.png",x:373,y:371,w:292,h:300,px:519,py:651,z:20,parent:null,left:441,top:0},{id:"arm-left",src:"abu-arm-left.png",x:294,y:420,w:130,h:227,px:392,py:485,z:30,parent:"torso",left:403,top:346},{id:"arm-right",src:"abu-arm-right.png",x:622,y:451,w:123,h:234,px:656,py:485,z:30,parent:"torso",left:276,top:346},{id:"hand-left",src:"abu-hand-left.png",x:352,y:597,w:121,h:98,px:397,py:632,z:60,parent:"arm-left",left:0,top:610},{id:"hand-right",src:"abu-hand-right.png",x:654,y:661,w:92,h:113,px:699,py:663,z:60,parent:"arm-right",left:537,top:346},{id:"head",src:"abu-head.png",x:305,y:84,w:437,h:342,px:521,py:401,z:70,parent:"torso",left:0,top:0},{id:"face-blink",src:"abu-face-blink.png",x:439,y:220,w:205,h:75,px:521,py:401,z:71,parent:"head",left:125,top:610},{id:"face-smile",src:"abu-face-smile.png",x:435,y:298,w:214,h:20,px:521,py:401,z:71,parent:"head",left:334,top:610}],file:"monkey-7fa97ea67686.webp",edits:{},items:[]},fox:{id:"nick",name:"\u041D\u0438\u043A",species:"fox",width:1024,height:1024,style:"hd",layers:[{id:"tail",src:"nick-tail.png",x:133,y:568,w:273,h:312,px:409,py:749,z:5,parent:"torso",left:395,top:0},{id:"leg-left",src:"nick-leg-left.png",x:385,y:633,w:139,h:250,px:464,py:675,z:10,parent:"torso",left:279,top:367},{id:"leg-right",src:"nick-leg-right.png",x:524,y:620,w:127,h:267,px:581,py:675,z:10,parent:"torso",left:148,top:367},{id:"foot-left",src:"nick-foot-left.png",x:343,y:847,w:151,h:110,px:435,py:850,z:12,parent:"leg-left",left:549,top:367},{id:"foot-right",src:"nick-foot-right.png",x:536,y:849,w:165,h:107,px:608,py:850,z:12,parent:"leg-right",left:704,top:367},{id:"torso",src:"nick-torso.png",x:387,y:379,w:263,h:280,px:519,py:639,z:20,parent:null,left:672,top:0},{id:"arm-left",src:"nick-arm-left.png",x:280,y:431,w:144,h:270,px:392,py:485,z:30,parent:"torso",left:0,top:367},{id:"arm-right",src:"nick-arm-right.png",x:610,y:449,w:123,h:224,px:644,py:483,z:30,parent:"torso",left:422,top:367},{id:"hand-left",src:"nick-hand-left.png",x:356,y:597,w:117,h:101,px:394,py:632,z:60,parent:"arm-left",left:0,top:641},{id:"hand-right",src:"nick-hand-right.png",x:647,y:650,w:89,h:103,px:689,py:651,z:60,parent:"arm-right",left:873,top:367},{id:"head",src:"nick-head.png",x:320,y:64,w:391,h:363,px:521,py:401,z:70,parent:"torso",left:0,top:0},{id:"face-blink",src:"nick-face-blink.png",x:408,y:237,w:219,h:79,px:521,py:401,z:71,parent:"head",left:121,top:641},{id:"face-smile",src:"nick-face-smile.png",x:406,y:319,w:224,h:20,px:521,py:401,z:71,parent:"head",left:344,top:641}],file:"fox-76a5caeca087.webp",edits:{},items:[]},wolf:{id:"akela",name:"\u0410\u043A\u0435\u043B\u0430",species:"wolf",width:1024,height:1024,style:"hd",layers:[{id:"tail",src:"akela-tail.png",x:127,y:595,w:276,h:336,px:406,py:749,z:5,parent:"torso",left:408,top:0},{id:"leg-left",src:"akela-leg-left.png",x:377,y:656,w:147,h:240,px:464,py:675,z:10,parent:"torso",left:291,top:375},{id:"leg-right",src:"akela-leg-right.png",x:524,y:623,w:138,h:275,px:581,py:675,z:10,parent:"torso",left:0,top:375},{id:"foot-left",src:"akela-foot-left.png",x:337,y:858,w:163,h:105,px:435,py:862,z:12,parent:"leg-left",left:670,top:375},{id:"foot-right",src:"akela-foot-right.png",x:535,y:860,w:183,h:102,px:608,py:862,z:12,parent:"leg-right",left:837,top:375},{id:"torso",src:"akela-torso.png",x:346,y:360,w:329,h:326,px:519,py:665,z:20,parent:null,left:688,top:0},{id:"arm-left",src:"akela-arm-left.png",x:277,y:426,w:145,h:272,px:392,py:485,z:30,parent:"torso",left:142,top:375},{id:"arm-right",src:"akela-arm-right.png",x:629,y:451,w:125,h:239,px:663,py:485,z:30,parent:"torso",left:442,top:375},{id:"hand-left",src:"akela-hand-left.png",x:349,y:597,w:124,h:101,px:401,py:632,z:60,parent:"arm-left",left:0,top:654},{id:"hand-right",src:"akela-hand-right.png",x:659,y:667,w:95,h:107,px:706,py:668,z:60,parent:"arm-right",left:571,top:375},{id:"head",src:"akela-head.png",x:320,y:62,w:404,h:371,px:521,py:401,z:70,parent:"torso",left:0,top:0},{id:"face-blink",src:"akela-face-blink.png",x:420,y:237,w:205,h:75,px:521,py:401,z:71,parent:"head",left:128,top:654},{id:"face-smile",src:"akela-face-smile.png",x:415,y:315,w:215,h:20,px:521,py:401,z:71,parent:"head",left:337,top:654}],file:"wolf-68462640c855.webp",edits:{},items:[]},leopard:{id:"diego",name:"\u0414\u0438\u0435\u0433\u043E",species:"leopard",width:1024,height:1024,style:"hd",layers:[{id:"tail",src:"diego-tail.png",x:114,y:644,w:292,h:268,px:409,py:749,z:5,parent:"torso",left:0,top:349},{id:"leg-left",src:"diego-leg-left.png",x:379,y:656,w:145,h:241,px:464,py:675,z:10,parent:"torso",left:296,top:349},{id:"leg-right",src:"diego-leg-right.png",x:524,y:620,w:151,h:277,px:581,py:675,z:10,parent:"torso",left:694,top:0},{id:"foot-left",src:"diego-foot-left.png",x:342,y:858,w:160,h:98,px:435,py:862,z:12,parent:"leg-left",left:804,top:349},{id:"foot-right",src:"diego-foot-right.png",x:542,y:859,w:177,h:98,px:608,py:862,z:12,parent:"leg-right",left:0,top:621},{id:"torso",src:"diego-torso.png",x:384,y:375,w:292,h:311,px:519,py:665,z:20,parent:null,left:398,top:0},{id:"arm-left",src:"diego-arm-left.png",x:281,y:428,w:141,h:271,px:392,py:485,z:30,parent:"torso",left:849,top:0},{id:"arm-right",src:"diego-arm-right.png",x:631,y:451,w:128,h:239,px:665,py:485,z:30,parent:"torso",left:445,top:349},{id:"hand-left",src:"diego-hand-left.png",x:349,y:597,w:124,h:101,px:399,py:632,z:60,parent:"arm-left",left:676,top:349},{id:"hand-right",src:"diego-hand-right.png",x:665,y:663,w:95,h:108,px:711,py:668,z:60,parent:"arm-right",left:577,top:349},{id:"head",src:"diego-head.png",x:325,y:86,w:394,h:345,px:521,py:401,z:70,parent:"torso",left:0,top:0},{id:"face-blink",src:"diego-face-blink.png",x:403,y:224,w:222,h:71,px:521,py:401,z:71,parent:"head",left:181,top:621},{id:"face-smile",src:"diego-face-smile.png",x:396,y:298,w:236,h:20,px:521,py:401,z:71,parent:"head",left:407,top:621}],file:"leopard-e639b829f188.webp",edits:{},items:[]},owl:{id:"buklya",name:"\u0411\u0443\u043A\u043B\u044F",species:"owl",width:1024,height:1024,style:"hd",layers:[{id:"tail",src:"buklya-tail.png",x:280,y:686,w:123,h:248,px:406,py:749,z:5,parent:"torso",left:834,top:0},{id:"leg-left",src:"buklya-leg-left.png",x:391,y:644,w:133,h:220,px:464,py:675,z:10,parent:"torso",left:259,top:353},{id:"leg-right",src:"buklya-leg-right.png",x:524,y:629,w:127,h:239,px:581,py:675,z:10,parent:"torso",left:0,top:353},{id:"foot-left",src:"buklya-foot-left.png",x:331,y:828,w:160,h:125,px:435,py:831,z:12,parent:"leg-left",left:491,top:353},{id:"foot-right",src:"buklya-foot-right.png",x:534,y:831,w:163,h:122,px:608,py:831,z:12,parent:"leg-right",left:655,top:353},{id:"torso",src:"buklya-torso.png",x:367,y:366,w:290,h:305,px:519,py:651,z:20,parent:null,left:396,top:0},{id:"wing-left",src:"buklya-wing-left.png",x:280,y:427,w:140,h:274,px:392,py:485,z:30,parent:"torso",left:690,top:0},{id:"wing-right",src:"buklya-wing-right.png",x:615,y:454,w:124,h:224,px:649,py:488,z:30,parent:"torso",left:131,top:353},{id:"hand-left",src:"buklya-hand-left.png",x:349,y:597,w:124,h:101,px:389,py:632,z:60,parent:"wing-left",left:822,top:353},{id:"hand-right",src:"buklya-hand-right.png",x:647,y:653,w:91,h:128,px:689,py:656,z:60,parent:"wing-right",left:396,top:353},{id:"head",src:"buklya-head.png",x:314,y:75,w:392,h:349,px:521,py:401,z:70,parent:"torso",left:0,top:0},{id:"face-blink",src:"buklya-face-blink.png",x:403,y:223,w:248,h:93,px:521,py:401,z:71,parent:"head",left:0,top:596},{id:"face-smile",src:"buklya-face-smile.png",x:408,y:319,w:239,h:20,px:521,py:401,z:71,parent:"head",left:252,top:596}],file:"owl-bb27c8f98bc0.webp",edits:{},items:[]}};var J={animal:{monkey:{name:"\u0410\u0431\u0443",price:0},fox:{name:"\u041D\u0438\u043A",price:0},wolf:{name:"\u0410\u043A\u0435\u043B\u0430",price:100},leopard:{name:"\u0414\u0438\u0435\u0433\u043E",price:150},owl:{name:"\u0411\u0443\u043A\u043B\u044F",price:200}},outfit:{hoodie_blue:{name:"\u0421\u0438\u043D\u0435\u0435 \u0445\u0443\u0434\u0438",price:0},tshirt_white:{name:"\u0411\u0435\u043B\u0430\u044F \u0444\u0443\u0442\u0431\u043E\u043B\u043A\u0430",price:0,fabric:"#F1F5F9",trim:'<path d="M39 44q12 9 24 0" fill="none" stroke="#A8BEDA" stroke-width="1.5"/>'},sweatshirt_black:{name:"\u0427\u0451\u0440\u043D\u044B\u0439 \u0441\u0432\u0438\u0442\u0448\u043E\u0442",price:90,fabric:"#171D29",trim:'<path d="M39 44q12 9 24 0m-20 20q11 4 24 0" fill="none" stroke="#52617A" stroke-width="1.5"/>'},jacket_sport:{name:"\u0421\u043F\u043E\u0440\u0442\u0438\u0432\u043D\u0430\u044F \u043E\u043B\u0438\u043C\u043F\u0438\u0439\u043A\u0430",price:140,fabric:"#166A83",trim:'<path d="M51 43v25M35 48l5 5m27-5-5 5" fill="none" stroke="#A5F3FC" stroke-width="1.5"/>'},mantle_gold:{name:"\u0417\u043E\u043B\u043E\u0442\u0430\u044F \u043C\u0430\u043D\u0442\u0438\u044F",price:250,fabric:"#D89626",trim:'<path d="m38 44 13 10 13-10-5 22H45Z" fill="#FFE7A1"/><circle cx="51" cy="54" r="2.5" fill="#874510"/>'}},pants:{jeans_blue:{name:"\u0421\u0438\u043D\u0438\u0435 \u0434\u0436\u0438\u043D\u0441\u044B",price:0,fabric:"#324E80"},shorts_charcoal:{name:"\u0413\u0440\u0430\u0444\u0438\u0442\u043E\u0432\u044B\u0435 \u0448\u043E\u0440\u0442\u044B",price:40,fabric:"#354054"},cargo_olive:{name:"\u041A\u0430\u0440\u0433\u043E \u0445\u0430\u043A\u0438",price:85,fabric:"#545D3A"}},shoes:{sneakers_white:{name:"\u0411\u0435\u043B\u044B\u0435 \u043A\u0440\u043E\u0441\u0441\u043E\u0432\u043A\u0438",price:0,fabric:"#DDE8F5",trim:"#2563EB"},canvas_blue:{name:"\u0421\u0438\u043D\u0438\u0435 \u043A\u0435\u0434\u044B",price:45,fabric:"#2856A1",trim:"#F8FAFC"},boots_umber:{name:"\u041A\u043E\u0436\u0430\u043D\u044B\u0435 \u0431\u043E\u0442\u0438\u043D\u043A\u0438",price:90,fabric:"#654236",trim:"#E8B584"}},accessory:{none:{name:"\u041D\u0435\u0442",price:0},glasses:{name:"\u041E\u0447\u043A\u0438",price:60,overlay:'<g fill="#93C5FD" fill-opacity=".18" stroke="#182842" stroke-width="1.6"><rect x="39" y="19" width="12" height="10" rx="3"/><rect x="54" y="19" width="12" height="10" rx="3"/><path d="M51 23h3m-15 0-3-1m30 1 3-1"/></g>'},cap:{name:"\u041A\u0435\u043F\u043A\u0430",price:80,overlay:'<path d="M35 16Q39 4 53 4q12 0 16 12Z" fill="#2563EB" stroke="#0B0F19" stroke-width="1.2"/><path d="M46 16q11-4 22 0 12 4 7 5-8 1-29-5Z" fill="#163C8F"/>'},headphones:{name:"\u041D\u0430\u0443\u0448\u043D\u0438\u043A\u0438",price:120,overlay:'<path d="M33 25v-4a19 16 0 0 1 38 0v4" fill="none" stroke="#223A68" stroke-width="3"/><rect x="29" y="21" width="8" height="13" rx="3" fill="#2563EB"/><rect x="68" y="21" width="8" height="13" rx="3" fill="#2563EB"/>'},sunglasses:{name:"\u0421\u043E\u043B\u043D\u0435\u0447\u043D\u044B\u0435 \u043E\u0447\u043A\u0438",price:150,overlay:'<path d="M37 19h31l-2 8q-5 5-11 0l-2-4h-2l-2 4q-6 5-11 0Z" fill="#0B0F19"/><path d="m41 23 4-2m13 2 4-2" stroke="#91A8CD"/>'},crown:{name:"\u041A\u043E\u0440\u043E\u043D\u0430",price:300,overlay:'<path d="m40 16-3-11 8 4 7-8 7 8 8-4-3 11Z" fill="#FFD76C" stroke="#925815" stroke-width="1"/><circle cx="52" cy="11" r="1.7" fill="#2563EB"/>'}}};var V=["idle","correct","wrong","finish","wave","think","blink","dance","nod","jump"];function ze(e,t){if(!e?.frames?.length)return Number(e?.angle)||0;let a=[...e.frames].sort((n,x)=>n.t-x.t),o=a.findIndex(n=>n.t>t),i=a[o<1?a.length-1:o-1],y=a[o<0?0:o],c=(t-i.t+(o===0?4:0))/(y.t-i.t+(o<1?4:0)||1);return i.angle+(y.angle-i.angle)*c*c*(3-2*c)}var X=Math.PI/180;function P(e,t,a){let o=Math.max(0,Math.min(1,(e-t)/(a-t)));return o*o*(3-2*o)}function G(e,t,a,o){e.translate(t,a),e.rotate(o*X),e.translate(-t,-a)}function ve(e,t,{x:a,y:o,w:i,h:y},{px:c,py:n,angle:x,radius:I}){let F=(h,u)=>{let b=x*X*P(u,n-I,n+I);return{u:h,v:u,x:c+(h-c)*Math.cos(b)-(u-n)*Math.sin(b),y:n+(h-c)*Math.sin(b)+(u-n)*Math.cos(b)}};function m(h,u,b){e.save(),e.transform((u.x-h.x)/(u.u-h.u),(u.y-h.y)/(u.u-h.u),(b.x-h.x)/(b.v-h.v),(b.y-h.y)/(b.v-h.v),h.x,h.y);let l=u.u-h.u,f=b.v-h.v,k=Math.min(.24,2/Math.min(Math.abs(l),Math.abs(f)));e.beginPath(),e.moveTo(-l*k,-f*k),e.lineTo(l*(1+2*k),-f*k),e.lineTo(-l*k,f*(1+2*k)),e.clip(),e.drawImage(t,a-h.u,o-h.v,i,y),e.restore()}let w=[o];for(let h=-4;h<=4;h++){let u=n+I*h/4;u>o&&u<o+y&&w.push(u)}w.push(o+y);for(let h=1;h<w.length;h++){let u=w[h-1],b=w[h];for(let l=0;l<3;l++){let f=a+i*l/3,k=a+i*(l+1)/3,s=F(f,u),C=F(k,u),v=F(f,b),A=F(k,b);m(s,C,v),m(A,v,C)}}}var se=new WeakMap;function Ie(e,t,a,o){let{x:i,y,w:c,h:n}=a;if(!o||Math.abs(o.turn)<.025)return e.drawImage(t,i,y,c,n);let{ex:x,ey:I,axis:F,turn:m}=o,w=Math.abs(m),h=-Math.sign(m),u=Math.min(58,42/Math.tan(w/2)),b=u*Math.tan(w/2),l=Math.cos(F),f=Math.sin(F),k=Math.cos(w),s=Math.sin(w);e.save(),e.translate(x,I),e.rotate(F);let C=(d,g)=>{e.save(),e.rotate(g),e.beginPath(),e.rect(-2048,d,4096,2048),e.clip(),e.rotate(-F),e.drawImage(t,i-x,y-I,c,n),e.restore()};C(-2048-b,0),C(b,m);let v=se.get(t);if(!v){let d=(E,j)=>{let q=typeof OffscreenCanvas=="function"?new OffscreenCanvas(E,j):document.createElement("canvas");return q.width=E,q.height=j,q.getContext("2d",{willReadFrequently:!0})},g=d(c,n),_=d(192,192);g.drawImage(t,0,0,c,n),v={source:g.getImageData(0,0,c,n).data,target:_,frame:_.createImageData(192,192)},se.set(t,v)}let{source:A,target:D,frame:p}=v,r=p.data;r.fill(0);let M=-96,z=96;for(let d=Math.floor(-b)-2;d<z;d++)for(let g=M;g<z;g++){let _=g+.5,E=d+.5;if(E<-b-1.5||_*s+E*k>b+1.5)continue;let j=Math.atan2(E+b,u-_),q=h*(u-Math.hypot(u-_,E+b)),B=b*(2*j/w-1),Q=x-i+l*q-f*B-.5,S=I-y+f*q+l*B-.5;if(Q<0||S<0||Q>=c-1||S>=n-1)continue;let ae=Q|0,ne=S|0,W=Q-ae,oe=S-ne,H=(ne*c+ae)*4,re=H+c*4,ge=((d+96)*192+g+96)*4;for(let O=0;O<4;O++)r[ge+O]=(1-oe)*((1-W)*A[H+O]+W*A[H+4+O])+oe*((1-W)*A[re+O]+W*A[re+4+O])}D.putImageData(p,0,0),e.scale(h,1),e.drawImage(D.canvas,-96,-96),e.restore()}var ie={monkey:[80,77,17,3,1.12,2.93,"#ffca87"],fox:[74,73,13,3,1.03,2.48,"#f98731"],wolf:[78,79,12,2,.72,3.31,"#b4b1ae"],leopard:[81,71,15,3,1.2,2.14,"#f6f0e9"],owl:[74,77,13,2,.84,3.07,"#b07445"]};function drawPalm(ctx,hand,actor,open) {
    ctx.translate(hand.px,hand.py);
    ctx.rotate(-.23);
    ctx.scale(-open,-1);
    ctx.lineWidth=4;
    ctx.lineJoin="round";
    const palm=new Path2D("M-28 9Q-48 -9 -55 -35C-61 -57 -47 -61 -35 -46L-32 -42L-37 -68C-41 -92 -18 -94 -15 -72L-13 -62L-12 -86C-10 -107 11 -105 10 -84L10 -61L15 -77C20 -98 40 -88 35 -66L32 -48C44 -69 60 -57 51 -36Q43 -9 25 9Z");
    const color=ie[actor.species][6];
    const light=ctx.createLinearGradient(-40,-80,45,0);
    light.addColorStop(0,color);
    light.addColorStop(.62,color);
    light.addColorStop(1,coats[actor.species][2]);
    ctx.fillStyle=light;
    ctx.strokeStyle="#261c25";
    ctx.fill(palm);
    ctx.stroke(palm);
    ctx.fillStyle=actor.species==="monkey"?"#df8f54":"#6e4140";
    for(const [x,y,r] of [[0,-26,18],[-24,-66,6],[-1,-80,6],[23,-68,6],[40,-44,5]]){
      ctx.beginPath();
      ctx.ellipse(x,y,r,r*.86,0,0,Math.PI*2);
      ctx.fill();
    }
  }
  // The pelvis is centred on the inside seam at x=524. Align the upper
  // body to that axis before attaching the two articulated sleeve chains.
  const rigFit = {
    monkey:{shoulder:651, head:0, neck:4},
    leopard:{shoulder:653,head:2,neck:6},
    fox:  {shoulder:644, head:8, neck:10},
    wolf: {shoulder:660, head:2, neck:12},
    owl:  {shoulder:649, head:3, neck:10}
  };
  const mirrors = new WeakMap();
  function fitRig(actor, images) {
    const fit = rigFit[actor.species];
    const center = 524;
    const arm = actor.species==="owl" ? "wing" : "arm";
    const shoulder = actor.layers.find(l => l.id===arm+"-right");
    const layers = actor.layers.map(layer => {
      const id = layer.id;
      if (id==="torso") return {...layer, x:center-layer.w/2, px:center};
      if (id==="head" || id.startsWith("face-")) {
        return {...layer,x:layer.x+fit.head,y:layer.y+fit.neck,px:center,py:layer.py+fit.neck};
      }
      if (id==="tail") return {...layer, x:layer.x+18, px:layer.px+18};
      const limb = /^(arm|wing|hand)-/.test(id);
      const shoe = id==="foot-left" && actor.species==="owl";
      if (!limb && !shoe) return layer;
      const right=actor.layers.find(l=>l.id===id.replace("left","right"));
      const dx = shoe ? 0 : fit.shoulder-shoulder.px;
      const dy = shoe ? 0 : -9;
      if (id.endsWith("right")) return {...layer,x:right.x+dx,y:right.y+dy,px:right.px+dx,py:right.py+dy};
      const sprite=images[right.src];
      if (!mirrors.has(sprite)) {
        const ctx=ee(right.w,right.h);
        ctx.translate(right.w,0);
        ctx.scale(-1,1);
        ctx.drawImage(sprite,0,0);
        mirrors.set(sprite,ctx.canvas);
      }
      images[layer.src]=mirrors.get(sprite);
      return {...layer, x:2*center-right.x-dx-right.w, y:right.y+dy, w:right.w, h:right.h,
        px:2*center-right.px-dx, py:right.py+dy};
    });
    return {...actor,layers};
  }
  function cleanLayer(ctx,src,species) {
    const {width:w,height:h}=ctx.canvas;
    if (species==="monkey" && src.includes("-leg-")) {
      // The old blue hoodie hem is baked into the jeans.
      const strip=ctx.getImageData(0,0,w,60);
      const rgb=strip.data;
      for(let i=0;i<rgb.length;i+=4) {
        if(rgb[i+2]>130 && rgb[i+2]>rgb[i]+90) {
          rgb[i]=30; rgb[i+1]=49; rgb[i+2]=85;
        }
      }
      ctx.putImageData(strip,0,0);
    }
    if (src.endsWith("-leg-left.png")) {
      // Remove the cropped fingers at the pocket before recoloring the denim.
      ctx.save();
      ctx.scale(w/100,h/100);
      const inset = {fox:6, monkey:14, wolf:14, leopard:12, owl:10}[species];
      ctx.clearRect(0,0,inset+3,25);
      ctx.beginPath();
      ctx.moveTo(inset,0);
      ctx.lineTo(60,0);
      ctx.quadraticCurveTo(55,21,inset,23);
      ctx.closePath();
      ctx.fillStyle="#203762";
      ctx.fill();
      ctx.strokeStyle="#101828";
      ctx.lineWidth=1.8;
      ctx.stroke();
      ctx.restore();
    }
    if (species==="owl" && src.endsWith("-tail.png")) {
      // Tail feathers end at row 155. A piece of the old shoe at 198-247
      // must not rotate with the tail when the owl leans.
      ctx.clearRect(0,156,w,h-156);
    }
    if (species==="fox" && src.endsWith("-tail.png")) {
      // Restore the curve formerly hidden under the sleeve.
      ctx.save();
      ctx.fillStyle="#f3812b";
      ctx.strokeStyle="#421912";
      ctx.lineWidth=4;
      ctx.beginPath();
      ctx.moveTo(144,102);
      ctx.quadraticCurveTo(184,151,250,122);
      ctx.stroke();
      ctx.lineTo(230,142);
      ctx.lineTo(144,135);
      ctx.fill();
      ctx.fillStyle="#ffead5";
      ctx.fill(new Path2D("M137 100 Q150 110 166 122 L144 116 L137 114Z"));
      ctx.restore();
    }
    if (src.endsWith("-tail.png") && ["wolf","leopard"].includes(species)) {
      // A fragment of the old paw is still attached to the top of the tail.
      ctx.clearRect(w-39,0,39,species==="wolf"?110:71);
    }
    if (src.endsWith("-torso.png")) {
      ctx.save();
      ctx.translate(w,0);
      ctx.scale(-1,1);
      // Split on a whole pixel to avoid a transparent vertical line.
      const half=Math.floor(w/2);
      // Preserve the original drawstrings across the collar seam.
      const top=Math.floor(h*.17);
      if(species==="monkey"){
        ctx.beginPath();
        ctx.rect(w-83,top,83,122);
        ctx.rect(w-half,171,half,h-171);
        ctx.clip();
      }
      ctx.clearRect(w-half,top,half,h-top);
      ctx.drawImage(ctx.canvas,w-half,top,half,h-top,w-half,top,half,h-top);
      ctx.restore();
    }
    if (species==="monkey" && src.endsWith("-head.png")) {
      // The blue hood extends into the atlas below the jaw.
      ctx.save();
      ctx.globalCompositeOperation="destination-out";
      ctx.fill(new Path2D("M0 239 L101 301 Q132 319 169 326 L156 342 H0Z M437 245 L339 303 L304 321 L277 331 L295 342 H437Z"));
      ctx.restore();
    }
    if (species==="fox" && src.endsWith("-head.png")) {
      // The fox's head atlas includes two pieces of its navy collar.
      ctx.save();
      ctx.scale(w/240,h/240);
      ctx.globalCompositeOperation="destination-out";
      ctx.fill(new Path2D("M0 195 L53 211 L102 239 L104 245 H0Z M240 195 L187 210 L145 239 L145 245 H240Z"));
      ctx.restore();
    }
  }

  // Shoulder, elbow and wrist angles are local to the previous joint.
  const stances = {
    monkey:  [-1, 10,-8, -31, 22,  4,-3,  2,-1],
    fox:     [ 3, 11,-10,-20, 73,  0, 5, -1,-4],
    wolf:    [ 0,  9,-9, -17, 17, -3, 3,  3,-3],
    leopard: [ 2, 10, -7,-75, 17, -6, 1,  0,-3],
    owl:     [-2, 12,-12,-43, 43,  4,-3, -2, 2]
  };
  function rest(species, pose, bends, weight) {
    const [tilt,l,r,el,er,wl,wr,ll,lr] = stances[species];
    const arm = species==="owl"?"wing":"arm";
    // Keep the soles flat and planted through upper-body reactions.
    pose["leg-left"]=ll;
    pose["leg-right"]=lr;
    pose["foot-left"]=-ll;
    pose["foot-right"]=-lr;
    pose.head += tilt*weight;
    pose[arm+"-left"] = l*weight;
    pose[arm+"-right"] = r*weight;
    bends[arm+"-left"] = el*weight;
    bends[arm+"-right"] = er*weight;
    pose["hand-left"] = wl*weight;
    pose["hand-right"] = wr*weight;
  }

  const coats={
      monkey:["#462328","#854938","#613029","#371c21"],
      fox:["#a43516","#ff9d3e","#ed6516","#80301d"],
      wolf:["#545665","#babcc4","#969ba7","#43434d"],
      leopard:["#99929a","#fff9f5","#dfdde1","#928d99"],
      owl:["#66382c","#cf8e54","#975328","#643126"]
    };
  // All tracks loop over four seconds of source time. Scale the playback
  // to the reaction duration on the stage. Angles are in degrees.
  const gestures = {
    monkey(frame, beat, double, swing, mood) {
      frame.pose.tail += 9*swing;
      frame.pose.head += 4*swing;
      if (mood === "wrong") frame.pose.head += 4*beat;
      else frame.breath += .022*double;
    },
    fox(frame, beat, double, swing, mood) {
      const {pose,bends}=frame;
      pose.tail += 16*swing + 5*double;
      pose.head -= 6*beat;
      pose.torso += 4*swing;
      if (mood==="wave") return;
      if (mood==="wrong") {
        pose.tail -= 17*beat;
        pose.head += 3*swing;
        return;
      }
      frame.breath += .025*double;
      pose["arm-left"] += 4*double;
      pose["arm-right"] -= 2*double;
      bends["arm-left"] += 2*double;
    },
    wolf(frame, beat, double, swing, mood) {
      const {pose,bends}=frame;
      pose.tail += 10*swing;
      pose.head += mood === "wrong" ? -10*beat : 6*double;
      pose.torso -= 2*beat;
      if (mood === "wave") return;
      const pump = mood==="wrong" ? 4*beat : 10*double+6*beat;
      pose["arm-left"] += pump;
      pose["arm-right"] -= pump;
      bends["arm-left"] -= 14*double;
      bends["arm-right"] += 14*double;
      frame.breath += (mood==="wrong"?-.045:.045)*beat;
    },
    leopard(frame, beat, double, swing, mood) {
      frame.pose.torso += 4*swing;
      frame.pose.tail -= 8*swing;
      frame.pose.head -= 6*swing;
      if (mood !== "wrong") frame.breath += .026*beat;
      if (mood === "correct") {
        frame.pose.head += 4*double;
        frame.dy -= 26*beat**3;
        frame.bends["arm-left"]+=32*beat;
        frame.pose["arm-right"]-=8*double;
      }else if(mood==="wrong"){
        frame.bends["arm-left"]-=32*beat;
        frame.pose.head-=8*beat;
        frame.pose.tail-=12*beat;
      }
    },
    owl(frame, beat, double, swing, mood) {
      const {pose,bends}=frame;
      pose.head += 4*swing;
      if (mood === "wave") {
        pose["wing-left"] += 3*double;
        return;
      }
      // Two wing beats. The feather tips trail the shoulders.
      const flap = mood==="wrong" ? 9*beat : 24*double;
      pose["wing-left"] += flap;
      pose["wing-right"] -= flap*.82;
      bends["wing-left"] -= 9*double;
      bends["wing-right"] += 9*double;
      pose["hand-left"] += 14*swing;
      pose["hand-right"] -= 14*swing;
      if (mood!=="wrong") frame.breath += .024*double;
      else frame.breath -= .05*beat;
    }
  };

  function idleMotion(frame,species,phase) {
    const sway=Math.sin(phase);
    frame.pose.tail += (species==="fox"?10:5)*sway;
    frame.pose.head -= 3*sway;
    frame.pose.torso += .7*sway;
    frame.breath += .005*sway;
    const arm=species==="owl"?"wing":"arm";
    frame.pose[arm+"-left"] += 1.5*sway;
    frame.pose[arm+"-right"] += 1.2*sway;
    if(species==="wolf"){
      frame.breath+=.013*Math.sin(phase*2);
      frame.pose.tail+=6*Math.sin(phase*2);
    }else if(species==="leopard"){
      frame.pose.tail+=12*Math.sin(phase*2);
      frame.pose.head+=3*Math.sin(phase*2);
      frame.bends["arm-left"]-=6*sway;
    }else if(species==="owl"){
      const settle=1-Math.cos(phase*2);
      frame.pose["wing-left"]+=2*settle;
      frame.pose["wing-right"]-=2*settle;
      frame.pose.head-=3*sway;
      frame.gaze+=3*sway;
    }
  }

  // The hand inherits the forearm rotation, so wrist angles here are small local deviations.
  function Fe(actor, motion, time) {
    const phase = time*Math.PI/2;
    const beat = Math.sin(phase/2)**2;
    const swing = Math.sin(phase)*beat;
    const double = Math.sin(phase)**2;
    const species = actor.species;
    const [raise,fold,wrist,frequency,weight,blinkTime] = ie[species];
    const right = species==="owl" ? "wing-right" : "arm-right";
    const pose = {torso:0,head:1.6*Math.sin(phase),tail:3*weight*Math.sin(phase),
      "arm-left":0,"arm-right":0,"wing-left":0,"wing-right":0,
      "hand-left":0,"hand-right":0,"leg-left":0,"leg-right":0,"foot-left":0,"foot-right":0};
    const bends = {"arm-left":0,"arm-right":0,"wing-left":0,"wing-right":0};
    const blink = motion==="blink" ? Math.cos((time-.55)*Math.PI*2) : Math.cos(phase-blinkTime*Math.PI/2);
    const frame = {pose,bends,dy:0,open:0,happy:0,support:0,
      concern:motion==="wrong" ? P(beat,0,.68) : motion==="scared" ? P(time,0,.26) : motion==="think" ? .45*beat : 0,
      gaze:3*Math.sin(phase)**5,
      blink:P(blink,motion==="blink"?.54:.982,.999),
      breath:1+(motion==="breathe"?.021:.008)*weight*Math.sin(phase)};
    const reacting = ["correct","wrong","dance","finish","jump"].includes(motion);
    rest(species,pose,bends,reacting ? 1-.55*beat : 1);
    if (motion==="idle") {
      idleMotion(frame,species,phase);
    } else if (motion==="scared") {
      const left=species==="owl"?"wing-left":"arm-left";
      const sway=Math.sin(phase);
      // One intake of breath, then a guarded pose. Never replay the startle on a loop.
      const flinch = P(time,0,.29)*(1-P(time,.29,.78));
      pose.head = (species==="fox" || species==="leopard" ? 5 : -5)+1.5*sway-4*flinch;
      frame.dy = -11*flinch;
      frame.blink = Math.max(frame.blink, P(time,.22,.29)*(1-P(time,.29,.39)));
      pose.torso = 2;
      pose[left] = 8;
      pose[right] = species==="owl" ? -13 : -6;
      bends[left] = -62-5*flinch;
      bends[right] = (species==="leopard"?139:127)+2*sway+5*flinch;
      pose["hand-right"]=-10;
      frame.breath = .978 + .012*sway+.024*flinch;
    } else if (motion==="think") {
      pose.head -= 9*beat;
      pose.torso -= 2*beat;
      pose[right] += 7*beat;
      bends[right] += (118-bends[right])*beat;
    } else if (motion==="nod") {
      pose.head += 5*swing;
      frame.happy=.35*beat;
      pose.torso += 3*double;
      frame.breath -= .038*double;
    } else if (motion==="wave") {
      const lift = P(time,0,1.43)*(1-P(time,2.57,4));
      const wave = Math.sin(phase*Math.min(frequency,2))*lift;
      pose[right] += (-(raise-5)-pose[right])*lift;
      pose.torso -= 2.5*lift;
      pose.head += (species==="owl"?1:2)*lift;
      bends[right] = bends[right]*(1-lift) - (fold-(species==="wolf"?13:6))*lift + 5*wave;
      pose["hand-right"] = pose["hand-right"]*(1-lift)+wrist*wave;
      pose.head += 4*swing;
      frame.open = P(lift,.22,.9);
      frame.happy = .55*lift;
    } else if (motion==="wrong") {
      pose[species==="owl"?"wing-left":"arm-left"] += 7*beat;
      pose[right] -= 8*beat;
      pose.head += 3*swing;
      pose.torso += 3*beat;
      pose.head += 4*beat;
      frame.breath -= .035*beat;
    } else if (["correct","dance","finish","jump"].includes(motion)) {
      const dance = motion==="dance";
      const jump = motion==="jump" || motion==="finish";
      pose.torso += (dance?5:2)*swing;
      pose.head -= (dance?6:3)*swing;
      if (species!=="owl" && species!=="wolf") {
        pose["arm-left"] += (dance ? 12+8*Math.sin(phase*2) : species==="fox"?12:10)*beat;
        pose[right] -= (dance ? 10-8*Math.sin(phase*2) : jump?16:7)*beat;
        pose["hand-left"] += 16*swing;
        pose["hand-right"] -= 14*swing;
      }
      pose.head += (jump?3:5)*double;
      pose[right] -= (dance?6:3)*beat;
      bends[right] -= 3*beat;
      frame.dy = jump ? -40*beat**3 : 0;
      frame.breath -= (jump?.04:dance?.03:.014)*double;
      frame.happy = P(beat,.05,.65);
    }
    if (["correct","wrong","dance","finish","jump","wave"].includes(motion))
      gestures[species](frame,beat,double,swing,motion);
    return frame;
  }
  function drawWave(ctx,image,hand,actor,open) {
    if(actor.species==="owl"){
      ctx.drawImage(image,hand.x,hand.y,hand.w,hand.h);
      return;
    }
    if(open<1) {
      ctx.save();
      ctx.globalAlpha=1-open;
      ctx.drawImage(image,hand.x,hand.y,hand.w,hand.h);
      ctx.restore();
    }
    ctx.globalAlpha=open;
    drawPalm(ctx,hand,actor,.9+.1*open);
  }

  function validateActor(actor, atlas) {
    const {species, layers} = actor;
    const fail = message => { throw new Error(species + ": " + message); };
    if (!Object.hasOwn(gestures,species) || !stances[species] || !ie[species] ||
        !faces[species] || !coats[species]) fail("Incomplete motion or clothing profile");
    if (actor.width !== 1024 || actor.height !== 1024) fail("Expected 1024 x 1024 rig");
    const ids = new Map(layers.map(layer => [layer.id,layer]));
    if (ids.size !== layers.length || new Set(layers.map(layer => layer.src)).size !== layers.length)
      fail("Duplicate layer id or source");
    const limb = ids.has("wing-right") ? "wing" : "arm";
    const parents = {torso:null, head:"torso", tail:"torso", "face-blink":"head"};
    for (const side of ["left","right"]) {
      parents[limb+"-"+side] = parents["leg-"+side] = "torso";
      parents["hand-"+side] = limb+"-"+side;
      parents["foot-"+side] = "leg-"+side;
    }
    for (const [id,parent] of Object.entries(parents))
      if (ids.get(id)?.parent !== parent) fail("Missing or misparented " + id);
    for (const layer of layers) {
      const {id,x,y,px,py,left,top,w,h,z} = layer;
      if (![x,y,px,py,left,top,w,h,z].every(Number.isFinite) ||
          px<0 || py<0 || px>actor.width || py>actor.height ||
          w<=0 || h<=0 || left<0 || top<0 || left+w>atlas.naturalWidth ||
          top+h>atlas.naturalHeight) fail("Invalid atlas coordinates for " + id);
      let node = layer;
      for (let depth=0; node.parent; depth++) {
        node = ids.get(node.parent);
        if (!node || depth>=layers.length) fail("Invalid joint chain for " + id);
      }
    }
  }
  function shirt(ctx, bone, species) {
    const {w,h,id} = bone;
    ctx.scale(w/100,h/100);
    ctx.lineJoin=ctx.lineCap="round";
    function shade(...colors) {
      const gradient=ctx.createLinearGradient(0,20,98,45);
      colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
      return gradient;
    }
    const cotton=shade("#9aa6bb","#e5edf8","#fff","#f3f6ff","#b1bfd5");
    function shape(path,fill,stroke,width=1.6) {
      const line=new Path2D(path);
      if(fill) {ctx.fillStyle=fill;ctx.fill(line)}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(line)}
    }
    const ink="#221d2c";
    if(id==="torso") {
      shape("M6 34 Q7 20 32 14 L36 9 H65 L69 14 Q93 20 94 34 L91 57 Q89 64 93 71 L91 75 Q97 84 94 88 L95 95 Q54 103 5 95 L6 89 Q3 84 8 74 L6 71 Q11 60 4 34Z",cotton,ink);
      shape("M12 23 Q50 50 90 22 L70 14 H30Z","#7789a55c");
      shape("M28 15 C33 35 67 35 73 15 L66 12 Q51 31 34 12Z","#d9e2ef","#566479",1.2);
      shape("M32 15 Q50 36 69 15",null,"#fff",1.4);
      shape("M8 50 Q15 62 35 63 L13 65 L8 71 Q12 60 8 50 M91 55 L72 65 L90 61 L93 71Z","#8899b35c");
      shape("M7 88 Q27 90 51 79 Q34 91 15 92 Q62 97 93 85 L94 95 Q47 102 6 95Z","#889bb362");
      shape("M8 92 Q50 99 92 92 M91 75 L76 71 M7 75 L20 69",null,"#8996ac",.9);
      shape("M23 35 Q28 56 22 62 L19 49Z M77 76 Q72 89 47 89Z","#ffffffad");
      // Ribbed neck, twin sleeve piping and the small GradeUp crest.
      shape("M31 16 C36 32 65 32 70 16",null,"#2b4777",2);
      shape("M64 39 L77 39 L77 47 Q76 53 70.5 55 Q65 53 64 47Z","#244680","#152e59",.9);
      shape("M66 42 L75 42 L75 44 L69 44 L69 49 L72 49 L72 47 L71 47 L71 46 L75 46 L75 50 L71 52 L66 50Z","#e8f4ff");
      shape("M68 38 L71 33 L74 38Z","#488dff");
      return;
    }
    const coat=coats[species];
    shape("M17 37 Q26 50 30 63 Q31 81 38 92 C44 101 87 101 91 92 Q96 71 80 47 L72 33Z",shade(...coat),ink,2.6);
    shape("M23 48 Q46 46 82 47 L72 35Z","#23132055");
    shape("M34 51 Q46 65 46 78",null,"#ffffff55",2);
    if(species==="leopard") shape("M45 53 q11 -6 10 4 t-10 -4 M68 65 q14 -8 10 5 t-10 -5 M49 79 q12 -6 9 4 t-9 -4","#484353");
    if(species==="owl") shape("M38 58 Q63 83 58 55 Q80 76 80 54 M44 75 Q70 96 63 73 Q83 89 84 73",null,"#663625",2);
    shape("M9 5 Q35 -3 57 10 Q73 19 83 40 Q51 40 16 47 Q-5 23 9 5Z",cotton);
    shape("M13 4 Q58 -5 83 40 Q51 40 16 47 Q5 35 4 29",null,ink,2.5);
    shape("M6 29 Q21 40 38 35 L20 42 L80 34 L85 38 Q51 39 17 47Z","#8b9bb87a");
    shape("M16 44 Q50 35 81 35",null,"#2b4777",2);
    shape("M13 41 Q49 32 78 32",null,"#557ec4",.9);
  }

  // Eye centres and muzzle landmarks in the unrotated head sprite.
  const faces = {
    monkey:  {eyes:[176,297,174,32,32], mouth:[240,259,60,22,"#ffd397"], lid:"#ffdaa2", ears:[219,121,175]},
    fox:     {eyes:[130,262,211,36,28], mouth:[201,282,66,18,"#fbe7d6"], lid:"#f59840", ears:[195,151,158]},
    wolf:    {eyes:[137,265,210,33,24], mouth:[202,283,78,25,"#eee4d8"], lid:"#eee1d3", ears:[202,148,162]},
    leopard: {eyes:[118,260,175,33,24], mouth:[189,265,76,19,"#fbf9f6"], lid:"#ebe7e4", ears:[197,126,158]},
    owl:     {eyes:[143,287,192,46,43], lid:"#ffe6b9", ears:[196,159,164]}
  };
  function expression(ctx,head,frame,species) {
    const {eyes:[left,right,y,rx,ry],mouth,lid}=faces[species];
    const {happy,concern,blink,gaze}=frame;
    ctx.translate(head.x,head.y);
    ctx.lineCap=ctx.lineJoin="round";
    const ink="#281921";
    for (const x of [left,right]) {
      const side=x===left?-1:1;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(side,1);
      // Close both lids over the iris. The crease follows the moving edge.
      const close=Math.max(blink,concern*.34,happy*(mouth ? 0 : .35));
      if(close>.01) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-rx-11,-ry-8,rx*2+22,ry*2+16,ry*.86);
        ctx.clip();
        const top=(ry+9)*(close-1),bottom=-top;
        ctx.fillStyle=lid;
        ctx.strokeStyle=ink;
        ctx.lineWidth=5;
        ctx.beginPath();
        ctx.moveTo(-rx-12,top+concern*9);
        ctx.quadraticCurveTo(0,top-17*close,rx+12,top-concern*9);
        ctx.lineTo(rx+12,-ry-10);ctx.lineTo(-rx-12,-ry-10);
        ctx.fill();ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-rx-12,bottom);
        ctx.quadraticCurveTo(0,bottom-17*close,rx+12,bottom);
        ctx.lineTo(rx+12,ry+10);ctx.lineTo(-rx-12,ry+10);
        ctx.fill();
        if(blink>.05 || happy>.05)ctx.stroke();
        ctx.restore();
      }
      if(happy>.05) {
        ctx.save();
        ctx.translate(8,ry+19);ctx.scale(1,.43);
        const blush=ctx.createRadialGradient(0,0,1,0,0,31);
        blush.addColorStop(0,"#ef776690");blush.addColorStop(1,"#ef776600");
        ctx.globalAlpha=happy*.7;ctx.fillStyle=blush;ctx.fillRect(-31,-31,62,62);
        ctx.restore();
      }
      if(blink<.65) {
        ctx.fillStyle="#fff9e7";
        ctx.globalAlpha=(1-blink)*(.63+.37*happy);
        ctx.beginPath();
        ctx.arc(side*(rx*.28+gaze),ry*.35,2.8+happy*2,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
    if(!mouth) {
      ctx.translate(225,245);
      ctx.fillStyle="#2a1821";
      ctx.beginPath();
      ctx.moveTo(-32,-5);ctx.quadraticCurveTo(-23,25,6,42+happy*12);
      ctx.quadraticCurveTo(0,10,-32,-5);ctx.fill();
      return;
    }
    const [cx,cy,width,depth,fur]=mouth;
    ctx.translate(cx,cy);
    // Replace the baked grin, leaving the nose, whiskers and chin intact.
    const monkey=species==="monkey";
    ctx.fillStyle=fur;
    ctx.beginPath();
    ctx.moveTo(-width-4,0);
    ctx.quadraticCurveTo(-width,-10,-width+12,-6);
    ctx.quadraticCurveTo(0,monkey?-9:16,width-12,-6);
    ctx.quadraticCurveTo(width,-10,width+4,0);
    ctx.quadraticCurveTo(width+1,depth+11,0,depth+10);
    ctx.quadraticCurveTo(-width-1,depth+11,-width-4,0);
    ctx.fill();
    ctx.strokeStyle=ink;
    ctx.lineWidth=5;
    const span=width*(.68+.16*happy-.20*concern);
    const corner=depth*(.32-.35*happy+.65*concern);
    const center=depth*(.81-.31*concern);
    ctx.beginPath();
    if(!monkey){ctx.moveTo(0,1);ctx.lineTo(0,center)}
    ctx.moveTo(-span,corner);
    ctx.quadraticCurveTo(-span*.56,center+(monkey?0:5)*(1-concern),0,center);
    ctx.quadraticCurveTo(span*.56,center+(monkey?0:5)*(1-concern),span,corner);
    ctx.stroke();
    if(happy>.05) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-span,corner);
      ctx.quadraticCurveTo(0,center*2-corner+5,span,corner);
      ctx.quadraticCurveTo(0,center*2-corner+5+45*happy,-span,corner);
      ctx.clip();
      ctx.fillStyle="#471e29";ctx.fillRect(-span,-5,2*span,70);
      ctx.fillStyle="#ec8077";ctx.beginPath();ctx.ellipse(2,center+24,26,14,0,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }

  function headwear(ctx,species,id) {
    const {eyes:[left,right,y,rx,ry],ears:[cx,cy,dx]}=faces[species];
    const ink="#11172c";
    const [rim,half,top]={
      monkey:[84,154,-22],fox:[127,139,53],wolf:[118,146,27],
      leopard:[82,144,-16],owl:[111,157,25]
    }[species];
    ctx.lineJoin=ctx.lineCap="round";
    function shape(d,fill,stroke=ink,width=5) {
      const path=typeof d==="string"?new Path2D(d):d;
      if(fill){ctx.fillStyle=fill;ctx.fill(path);}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path);}
    }
    function sheen(size,...colors) {
      const g=ctx.createLinearGradient(-size,0,size,0);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function pad(x,y,w,h,r,fill,stroke,width) {
      const path=new Path2D();
      path.roundRect(x,y,w,h,r);
      shape(path,fill,stroke,width);
    }
    if(id==="cap"||id==="crown") {
      ctx.translate(cx,rim);
      if(id==="cap"){
        ctx.scale(half/150,(rim-top)/106);
        const fabric=sheen(150,"#0c225d","#2460c7","#428dff","#204db0","#101e52");
        pad(-14,-113,28,14,7,"#407ee3");
        shape("M-150 3C-148 -144 148 -144 150 3Q0 -22 -150 3Z",fabric,ink,7);
        shape("M-84 -8Q-78 -84 -8 -104M84 -8Q78 -84 8 -104",null,"#102c78",3);
        shape("M-80 -10Q-73 -84 -6 -102",null,"#8dc6ff",2);
        shape("M0 -83L32 -69L26 -39L0 -25L-26 -39L-32 -69Z","#123776","#a9d6ff",3);
        shape("M-14 -57L0 -68L14 -57M0 -67V-42",null,"#f0fbff",6);
        shape("M-150 2Q0 -32 150 2Q161 13 125 18Q0 0 -125 18Q-161 13 -150 2Z","#123278");
        shape("M-144 2Q0 -29 144 2Q0 -6 -144 2Z","#336ad7","#69b9ff",3);
      }else{
        ctx.translate(0,-16);
        ctx.scale(half/196,.92);
        const gold=sheen(120,"#ac5516","#ffce43","#fff9ae","#ffc137","#b55913");
        const edge="#65311c";
        shape("M-119 -77L-62 -44L0 -109L62 -44L119 -77L103 -3Q0 -24 -103 -3Z",gold,edge,6);
        shape("M-105 -60L-59 -32L0 -94L59 -32L105 -60",null,"#fff4a1",5);
        shape("M-105 -22Q0 -43 105 -22L101 5Q0 -10 -101 5Z",gold,edge);
        for(const x of [-119,0,119])pad(x-9,x?-89:-119,18,18,9,"#ffe587",edge,4);
        shape("M0 -79L24 -52L0 -23L-24 -52Z","#1651bc",edge,4);
        shape("M0 -75L18 -52L0 -59L-18 -52Z","#85ebff",null);
        for(const x of [-68,68])pad(x-7,-23,14,14,7,"#b9284a",edge,3);
      }
      return;
    }
    if(id==="headphones"){
      ctx.translate(cx,cy);
      const arch=new Path2D();
      arch.moveTo(-dx,0);
      arch.bezierCurveTo(-dx,(top-cy)*1.333,dx,(top-cy)*1.333,dx,0);
      shape(arch,null,ink,27);
      shape(arch,null,"#384565",17);
      ctx.translate(0,-4);
      shape(arch,null,"#9bacd5",4);
      ctx.translate(0,4);
      for(const side of [-1,1]){
        ctx.save();
        ctx.scale(side,1);
        ctx.translate(dx,5);
        ctx.rotate(-.12);
        pad(-43,-65,70,130,29,"#25304a",ink,7);
        pad(-25,-59,64,118,28,sheen(36,"#14285f","#388bff","#15348c"),ink,5);
        pad(-12,-44,41,88,20,"#163574","#4796f9",3);
        shape("M-13 -33Q-10 -48 6 -48",null,"#aff1ff",5);
        shape("M0 5V-5M9 14V-14M18 7V-7",null,"#6fe7ff",4);
        ctx.restore();
      }
      return;
    }
    const dark=id==="sunglasses",w=Math.min(rx+22,(right-left)/2-9),h=ry+(dark?16:13);
    ctx.translate(0,y);
    const bridge=new Path2D();
    bridge.moveTo(left+w,-5);
    bridge.quadraticCurveTo((left+right)/2,-17,right-w,-5);
    shape(bridge,null,ink,8);
    for(const x of [left,right]){
      ctx.save();
      ctx.translate(x,0);
      ctx.scale(x===left?-1:1,1);
      const arm=new Path2D();
      arm.moveTo(w,-12);arm.lineTo(Math.min(w+43,dx-(right-left)/2),-25);
      shape(arm,null,ink,8);
      const glass=ctx.createLinearGradient(0,-h,0,h);
      glass.addColorStop(0,dark?"#101735":"#b6eeff44");
      glass.addColorStop(1,dark?"#405979":"#b4e9ff08");
      pad(-w,-h,w*2,h*2,dark?[19,20,36,36]:h*.95,glass,ink,8);
      pad(w-6,-19,11,10,4,"#ffc55e",ink,2);
      const shine=new Path2D();
      shine.moveTo(-w+11,-h*.35);shine.quadraticCurveTo(-w+16,-h+9,-w*.21,-h+9);
      shape(shine,null,"#f5fdffb0",4);
      ctx.restore();
    }
  }
  function knit(ctx,bone,id) {
    const ink="#0b1426",sport=id==="jacket_sport",gold=id==="mantle_gold",black=id==="sweatshirt_black";
    const [shadow,base,light,trim]=sport?["#0a3044","#18677c","#2e92a1","#9ce7ef"]:
      gold?["#763e18","#d88625","#ffca52","#fff1a0"]:
      black?["#0b0f1b","#202737","#384153","#64748b"]:["#101933","#1e3058","#314e80","#129eff"];
    function fabric(x,y){
      const g=ctx.createLinearGradient(0,0,x,y);
      [shadow,base,light,base,shadow].forEach((color,i)=>g.addColorStop(i/4,color));
      return g;
    }
    function path(d,fill,stroke=ink,width=4){
      const shape=new Path2D(d);
      if(fill){ctx.fillStyle=fill;ctx.fill(shape);}
      if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(shape);}
    }
    ctx.lineCap=ctx.lineJoin="round";
    if(bone.id!=="torso"){
      ctx.scale(bone.w/123,bone.h/234);
      path("M6 49C-2 6 39 -15 67 22Q86 47 102 89C122 121 131 164 107 187L46 201Q15 182 27 145Q9 99 6 49Z",fabric(106,-29));
      path("M24 110Q31 134 68 151Q35 144 30 155M36 181Q63 154 114 167Q111 181 104 187L46 199Z",shadow,null);
      path("M39 193Q65 168 112 178L113 208Q72 202 49 222Z",fabric(112,0));
      for(let x=51;x<107;x+=10){
        const y=178+(109-x)**2/290;
        path("M"+x+" "+y+"l4 20",null,"#070e214d",3);
      }
      if(!black){
        path("M42 8Q69 12 98 91Q135 161 103 174",null,trim,5);
        path("M49 211Q72 194 109 199",null,trim,5);
      }
      return;
    }
    ctx.scale(bone.w/292,bone.h/300);
    path("M20 66Q9 29 57 16L235 16Q283 29 272 66L285 233Q291 274 262 287Q146 308 30 287Q1 274 7 233Z",fabric(292,0));
    path("M14 249Q146 280 278 249L270 284Q146 310 22 284Z",fabric(292,0));
    for(let x=32;x<268;x+=10){
      const y=268-(x-146)**2/900;
      path("M"+x+" "+y+"v21",null,"#09142c99",3);
    }
    if(black){
      path("M31 29Q146 117 261 29L250 14H42Z",shadow);
      path("M41 42Q146 113 251 42",null,trim,3);
      return;
    }
    path("M5 66Q7 13 40 5Q146 44 252 5Q285 13 287 66Q191 73 146 105Q101 73 5 66Z",fabric(292,0));
    path("M23 37Q146 103 269 37",null,trim,4);
    path("M77 166H215L248 226Q146 256 44 226Z",base);
    path("M77 171L55 210M215 171L237 210",null,trim,5);
    for(const x of [106,186]){
      ctx.beginPath();ctx.arc(x,87,9,0,Math.PI*2);
      ctx.fillStyle=trim;ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.stroke();
      path("M"+x+" 88v55",null,ink,13);
      path("M"+x+" 88v55",null,light,6);
      path("M"+x+" 138v11",null,trim,7);
    }
  }

  function shorts(ctx,bone,species) {
    const {id,y,w}=bone;
    const left=id==="leg-left";
    ctx.translate(left?w:0,620-y);
    ctx.scale((left?-1:1)*w/140,1);
    ctx.lineJoin="round";
    const gradient=(colors)=>{
      const g=ctx.createLinearGradient(0,0,133,0);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    };
    function path(d,fill,color="#151825",width=4){
      const p=new Path2D(d);
      if(fill){ctx.fillStyle=fill;ctx.fill(p)}
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(p);
    }
    path("M28 125Q34 183 42 252H126L119 125Z",gradient(coats[species]));
    if(species==="leopard")path("M44 188q13 -16 19 0t-19 0M102 199q-14 -15 6 -23l5 18Z","#433e4d");
    if(species==="owl")path("M33 172q20 26 30 3q13 25 28 2q18 20 26 -12",null,"#623320");
    path("M0 8L119 11Q132 67 132 108L137 147Q85 162 21 157L14 121L0 115Z",gradient(["#202536","#465066","#384257","#1c2233"]));
    path("M84 50Q95 79 125 84M12 73L24 141M125 87L128 137",null,"#929eb2",2.5);
    path("M19 144Q80 148 136 134L137 150Q84 165 21 159Z","#242b3b");
    path("M25 151Q78 156 132 142",null,"#8491aa",2);
  }

  function tailored(ctx,bone,gold) {
    ctx.scale(bone.w/100,bone.h/100);
    const fabric=ctx.createLinearGradient(0,0,100,10);
    (gold?["#754013","#db8a26","#ffcd5e","#edaa34","#713409"]:["#092b42","#17617a","#227a90","#145672","#06283a"])
      .forEach((color,i)=>fabric.addColorStop(i/4,color));
    const trim=gold?"#ffe498":"#98e2eb",ink=gold?"#4e2419":"#081a2b";
    ctx.lineJoin=ctx.lineCap="round";
    function shape(d,fill,color=ink,size=1.7) {
      const p=new Path2D(d);
      if(fill){ctx.fillStyle=fill;ctx.fill(p)}
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke(p);
    }
    shape("M4 24Q4 14 21 10L24 4H76L80 10Q96 14 96 24L93 63L98 94Q50 103 2 94L7 63Z",fabric);
    if(gold) {
      shape("M16 14Q50 32 84 14L69 48L83 95Q50 101 17 95L31 48Z","#4a2640");
      shape("M8 17Q50 34 92 17L75 43L53 55L50 46L47 55L25 43Z",fabric);
      shape("M12 23L27 42L47 52M88 23L73 42L53 52M32 49L21 93M68 49L79 93",null,trim,2.4);
      shape("M50 36L58 44L50 53L42 44Z",trim);
      shape("M50 40L54 44L50 49L46 44Z","#226574");
    }else{
      shape("M9 13Q50 41 91 13L83 4H17Z","#0b3c54");
      shape("M4 85Q50 91 96 85L97 94Q50 103 3 94Z","#0e334a");
      shape("M20 59L9 76M80 59L91 76M50 29V96",null,ink,3.5);
      shape("M20 59L9 76M80 59L91 76M50 29V96",null,trim,1.1);
      shape("M48 29H52V38H48Z",trim,ink,1);
      shape("M67 38L73 33L79 38L73 43Z",trim,ink,1);
    }
  }
  function cape(ctx) {
    const gold=ctx.createLinearGradient(335,0,709,0);
    ["#6e3212","#ffcc55","#884014","#491d24","#a85c16","#ffc84c","#783514"].forEach((c,i)=>gold.addColorStop(i/6,c));
    const cloth=new Path2D("M397 443Q524 374 651 443C715 517 660 651 729 788Q524 862 319 788C387 651 333 517 397 443Z");
    ctx.fillStyle=gold;ctx.strokeStyle="#371820";ctx.lineWidth=7;
    ctx.fill(cloth);ctx.stroke(cloth);
    ctx.strokeStyle="#ffda72";ctx.lineWidth=6;
    ctx.stroke(new Path2D("M328 774Q524 843 720 774"));
  }


function Y(e,t,a,o="idle",i=0,y=[],c={},n,x=!1){let{width:I,height:F}=e.canvas,m=Math.min(I/t.width,F/t.height);e.save(),e.setTransform(1,0,0,1,0,0),e.clearRect(0,0,I,F),e.translate((I-t.width*m)/2,(F-t.height*m)/2),e.scale(m,m),t.hat && !x && (e.translate(26,48),e.scale(.95,.95)),x&&(e.scale(2,2),e.translate(-265,-6)),i=o==="scared"?i:(i%4+4)%4;let w=Fe(t,o,i);if(n){let p=P(n.progress,0,1);for(let r of["pose","bends"])for(let M of Object.keys(w[r]))w[r][M]=n.from[r][M]*(1-p)+w[r][M]*p;for(let r of["open","dy","breath","happy","support","blink","concern","gaze"])w[r]=n.from[r]*(1-p)+w[r]*p}c.emotion==="smile"&&(w.happy=1),c.emotion==="calm"&&(w.happy=w.support=0),c.emotion==="eyes"&&(w.blink=1);let{pose:h,bends:u,dy:b,breath:l}=w;e.translate(0,b);let C=new Map(t.layers.map(p=>[p.id,p])),v=new Map;for(let[p,r]of Object.entries(u)){let M=C.get(p),z=C.get(p.replace(/arm|wing|leg/,p.startsWith("leg")?"foot":"hand"));if(!M||!z||z.parent!==p||Math.abs(r)<.1)continue;let d=z.px-M.px,g=z.py-M.py;if(g<=0)continue;let _=M.px+d*.53,E=M.py+g*.53;v.set(p,{px:_,py:E,radius:g*.44,angle:r,ex:_,ey:E,turn:r*X,axis:-Math.atan2(d,g)})}function A(p,r=0){let M=C.get(p);if(!M||r>12)return;if(M.parent && !p.startsWith("leg-")) A(M.parent,r+1);let z=c[p],d=z?.px??M.px,g=z?.py??M.py;e.translate(z?.dx||0,z?.dy||0),G(e,d,g,(h[p]||0)+ze(z,i)),p==="torso"&&(e.translate(d,g),e.scale(1,l),e.translate(-d,-g));let _=v.get(p);r&&_&&G(e,_.px,_.py,_.angle)}if(t.cape) {e.save();A("torso");cape(e);e.restore()}
    let D=t.layers.map(p=>({layer:p,bone:p.id,z:p.z}));for(let p of y)for(let r of p.layers||[])D.push({layer:r,bone:r.parent,z:r.z??(C.get(r.parent)?.z||20)+1});D.sort((p,r)=>p.z-r.z);for(let{layer:p,bone:r}of D){let{src:M,x:z,y:d,w:g,h:_,id:E}=p;if(E?.startsWith("face-"))continue;let j=a[M];if(j){
    // Overlap the upper seams behind both moving legs.
    if(E==="leg-left"){
      e.save();
      e.beginPath();
      e.moveTo(492,665);
      e.lineTo(556,665);
      e.lineTo(538,751);
      e.quadraticCurveTo(524,738,510,751);
      e.closePath();
      e.clip();
      e.drawImage(j,g*.65,34,g*.24,55,490,665,68,88);
      e.restore();
    }
    e.save();A(r);
    if(t.shortSleeves && r.startsWith("hand-")) e.translate(0,-9);
    if(c.clothing&&/^(torso|arm|leg|wing|foot)/.test(r)){let{dx:q,dy:B,angle:Q}=c.clothing;e.translate(q||0,B||0),G(e,p.px??512,p.py??512,Q||0)}E==="hand-right"&&w.open?drawWave(e,j,p,t,w.open):v.has(r)&&/^(arm|wing)-/.test(r)&&t.style!=="reference"?Ie(e,j,p,v.get(r)):v.has(r)?ve(e,j,p,v.get(r)):e.drawImage(j,z,d,g,_);
    if(E==="head") expression(e,p,w,t.species);
    e.restore()}}
    if(o==="scared") {
      e.save();
      A("head");
      const head=C.get("head");
      // A pair of alarm strokes follows the head as the character flinches.
      e.save();
      e.translate(head.x-38,head.y+head.h*.27);
      e.globalAlpha=P(i,.08,.22)*(1-P(i,.48,.86));
      e.scale(.74,.74);
      const marks=new Path2D("M0 0 L-55 -68 L-17 -85 Z M-12 33 L-92 16 L-84 -17 Z");
      e.lineWidth=9;
      e.lineJoin="round";
      e.strokeStyle="#452543";
      e.stroke(marks);
      e.fillStyle="#ffdc72";
      e.fill(marks);
      e.restore();
      e.globalAlpha=P(i,.24,.52);
      e.translate(head.x+head.w*.98,head.y+head.h*.48+7*Math.sin(i*Math.PI/2));
      e.scale(.76,.76);
      e.rotate(-.28);
      e.fillStyle="#69dcff";
      e.strokeStyle="#15325e";
      e.lineWidth=6;
      const drop=new Path2D("M0 -51 Q-46 4 -21 24 A30 30 0 0 0 21 24 Q46 4 0 -51Z");
      e.fill(drop);
      e.stroke(drop);
      e.fillStyle="white";
      e.beginPath();
      e.ellipse(-12,5,5,10,.2,0,2*Math.PI);
      e.fill();
      e.restore();
    }
    e.restore();return w}function le(e,t,a,o){let i=[[]];for(let l of t.items){let f=i.slice(1).find(k=>!k.some(s=>s.category===l.category));f||i.push(f=[]),f.push(l)}let y=0,c=0,n=0,x=0,I=0,F=0,m=new Uint8Array(256*256),w=new Uint32Array(m.length);function h(l,f){for(let s=0;s<m.length;s++)m[s]=l[4*s+3]>=80;let k=0;for(let s=0;s<m.length;s++){if(!m[s])continue;let C=1;w[0]=s,m[s]=0;for(let v=0;v<C;v++){let A=w[v];A%256&&m[A-1]&&(m[A-1]=0,w[C++]=A-1),A%256!==255&&m[A+1]&&(m[A+1]=0,w[C++]=A+1),m[A-256]&&(m[A-256]=0,w[C++]=A-256),m[A+256]&&(m[A+256]=0,w[C++]=A+256)}k=Math.max(k,C)}return f-k>Math.max(24,f*.008)}let u=new Set;function b(l,f){let k=0;for(let s=0;s<l.length;s+=16)(Math.abs(l[s+3]-f[s+3])>45||l[s+3]>128&&Math.abs(l[s]-f[s])+Math.abs(l[s+1]-f[s+1])+Math.abs(l[s+2]-f[s+2])>85)&&k++;return k}for(let l of o||i){let f,k=new Map;for(let s of V){if(s==="blink"&&!t.layers.some(r=>r.id==="face-blink")){u.add("\u043D\u0435\u0442 \u0441\u043B\u043E\u044F \u0432\u0435\u043A, \u043C\u043E\u0440\u0433\u0430\u043D\u0438\u0435 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E");continue}let C,v,A=0;I=0;let D=[];for(let r=0;r<80;r++){let M=r/20;Y(e,t,a,s,M,l,t.edits);let z=e.getImageData(0,0,256,256).data;v??=z,C&&(I=Math.max(I,b(C,z))),C=z,A=Math.max(A,b(v,z));let d=0;for(let g=3;g<z.length;g+=4){if(z[g]<80){z[g-4]>200&&z[g+4]>200&&z[g-1024]>200&&z[g+1024]>200&&n++;continue}d++,(g<1024||g>=z.length-1024||g%1024===3||g%1024===1023)&&c++}if(d<200||d>65e3)throw Error("\u041F\u0443\u0441\u0442\u043E\u0439 \u043A\u0430\u0434\u0440 \u0438\u043B\u0438 \u0441\u043F\u043B\u043E\u0448\u043D\u043E\u0439 \u0444\u043E\u043D - "+t.id);h(z,d)&&(F++,u.add("\u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u043E\u0431\u043B\u0430\u0441\u0442\u0438 - "+s)),f??=d,x=Math.max(x,Math.abs(1-d/f)),y++,D.push(d,b(v,z))}if(I=Math.max(I,b(C,v)),!A)throw Error("\u041D\u0435\u0442 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F - "+t.id+" / "+s);let p=D.join(",");if(k.has(p))throw Error("\u0421\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F - "+k.get(p)+" / "+s);k.set(p,s),s==="wave"&&A<f/100&&u.add("\u0441\u043B\u0430\u0431\u043E\u0435 \u043F\u0440\u0438\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u0435"),I>f/8&&u.add("\u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0440\u0435\u0437\u043A\u0438\u0435 \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u044B - "+s)}}return{total:y,edge:c,holes:n,drift:x,detached:F,warnings:[...u]}}var he=N,$=J,Ce=[...V,"breathe","scared"];var De=new URL(".",document.currentScript.src),Z=new Map,R=new Map,Ee={outfit:"hoodie_blue",pants:"jeans_blue",shoes:"sneakers_white",accessory:"none"};function ee(e,t){let a=document.createElement("canvas");return a.width=e,a.height=t,a.getContext("2d")}async function _e(e){let t=new Image;t.src=new URL(e.file,De),await t.decode();validateActor(e,t);let a={};for(let{src:o,w:i,h:y,left:c,top:n}of e.layers){let x=ee(i,y);x.drawImage(t,c,n,i,y,0,0,i,y);cleanLayer(x,o,e.species);a[o]=x.canvas}return a}async function pe(e,t){let a=new Image;a.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">'+t+"</svg>"),await a.decode(),e.drawImage(a,0,0)}async function fe(e,t={}){let a=he[e];Z.has(e)||Z.set(e,_e(a).catch(n=>{throw Z.delete(e),n}));let o={...await Z.get(e)};for(let n of a.layers){
    if(n.id==="hand-right" && e==="fox" && t.outfit==="tshirt_white") {
      // Keep the outer contour while joining the orange fur at the wrist.
      const key=n.src+":bare";
      if(!R.has(key)) {
        const paw=ee(n.w,n.h);
        paw.drawImage(o[n.src],0,0);
        const fur=paw.createLinearGradient(0,0,0,22);
        fur.addColorStop(0,"#ed701c");
        fur.addColorStop(1,"#f7802200");
        paw.fillStyle=fur;
        paw.fill(new Path2D("M16 0 H72 L69 22 H20Z"));
        R.set(key,paw.canvas);
      }
      o[n.src]=R.get(key);
    }
    if(/^(arm|wing)-left$/.test(n.id))continue;
    const top=t.outfit||"hoodie_blue";
    if(top!=="tshirt_white" && (/^(arm|wing)-right$/.test(n.id) ||
        (n.id==="torso" && (top==="sweatshirt_black" || (e==="monkey" && top==="hoodie_blue"))))){
      const key=n.src+":"+top;
      if(!R.has(key)){
        const ctx=ee(n.w,n.h);
        knit(ctx,n,top);
        R.set(key,ctx.canvas);
      }
      o[n.src]=R.get(key);
      continue;
    }
    let x=/^(arm|wing|torso)/.test(n.id)?"outfit":n.id.startsWith("leg")?"pants":n.id.startsWith("foot")?"shoes":null;if(!x||!t[x]||t[x]===Ee[x])continue;let I=n.src+":"+t[x];if(R.has(I)){o[n.src]=R.get(I);continue}let F=$[x][t[x]],m=ee(n.w,n.h);if(t[x]==="shorts_charcoal") {
      shorts(m,n,e);
      o[n.src]=m.canvas;R.set(I,m.canvas);continue;
    }
    if(n.id==="torso" && ["jacket_sport","mantle_gold"].includes(t[x])) {
      tailored(m,n,t[x]==="mantle_gold");
      o[n.src]=m.canvas;R.set(I,m.canvas);continue;
    }
    if(t[x]==="tshirt_white"){shirt(m,n,e);o[n.src]=m.canvas;R.set(I,m.canvas);continue}m.drawImage(o[n.src],0,0);let w=m.getImageData(0,0,n.w,n.h),h=w.data,u=F.fabric.slice(1).match(/../g).map(l=>parseInt(l,16)),b=x==="shoes"?205:58;for(let l=0;l<h.length;l+=4){if(!h[l+3]||h[l]>h[l+2]+12)continue;let f=.25*h[l]+.55*h[l+1]+.2*h[l+2];if(f<17)continue;let C=u;for(let v=0;v<3;v++)h[l+v]=f<b?C[v]*f/b:C[v]+(255-C[v])*(f-b)/(255-b)}m.putImageData(w,0,0),n.id==="torso"&&F.trim&&(m.globalCompositeOperation="source-atop",m.translate(-n.x,-n.y),m.translate(51,51),m.scale(.9,.9),await pe(m,F.trim)),o[n.src]=m.canvas,R.set(I,m.canvas)}
    const actor={...fitRig(a,o),hat:["cap","crown","headphones"].includes(t.accessory),shortSleeves:t.outfit==="tshirt_white",cape:t.outfit==="mantle_gold"};
    const items=[],id=t.accessory;
    if($.accessory[id]?.overlay) {
      const head=actor.layers.find(l=>l.id==="head");
      const key=e+":"+id;
      if(!R.has(key)){
        const ctx=ee(520,440);
        ctx.translate(44,70);
        headwear(ctx,e,id);
        R.set(key,ctx.canvas);
      }
      o.accessory=R.get(key);
      items.push({layers:[{src:"accessory",parent:"head",x:head.x-44,y:head.y-70,w:520,h:440,z:99}]});
    }
    return {actor,images:o,items};
  }
  function te(canvas,model,motion,time,edits=model.actor.edits,portrait=false,transition=null) {
    return Y(canvas.getContext("2d"),model.actor,model.images,motion,time,model.items,edits,transition,portrait);
  }
  var T=new WeakMap,Pe={hello:"wave","result-win":"finish","result-nod":"nod","result-encourage":"wave",tap:"nod",bounce:"jump"},L=new Set,U=0;  function de(now) {
    U=0;
    for(const t of L) {
      if(!t.stage.isConnected) { L.delete(t); continue; }
      const {action,mood,replay}=t.stage.dataset;
      const trigger = action && (replay!==t.replay || action!==t.action);
      const reset = !action && replay!==t.replay;
      const base = mood==="scared"?"scared":"idle";
      if(trigger || reset || (!action && t.base!==base)) {
        t.from=t.frame;
        t.elapsed=0;
        t.last=now;
        t.motion=trigger ? Pe[action] || (mood==="sad"?"wrong":"correct") : base;
        t.replay=replay;
        const duration=trigger && parseFloat(getComputedStyle(t.stage).getPropertyValue("--reaction-duration"));
        t.duration=trigger ? Math.max(500,duration||1450) : 0;
      }
      t.base=base;
      t.action=action;
      // Pause offscreen and limit pose changes after a missed frame.
      // A slow device plays a slightly longer gesture instead of skipping it.
      t.elapsed+=Math.max(0,Math.min(50,now-t.last));
      t.last=now;
      const elapsed=t.elapsed;
      const active=elapsed<t.duration;
      const motion=active?t.motion:base;
      if (!active && t.wasActive && t.duration) {
        t.from=t.frame;
        t.elapsed=t.duration;
      }
      const time=active?4*elapsed/t.duration:(t.elapsed-t.duration)/1000;
      t.wasActive=active;
      const blendTime = active ? 250 : 390;
      const progress = (active ? elapsed : t.elapsed-t.duration)/blendTime;
      if(progress>=1) t.from=null;
      const transition=t.from?{from:t.from,progress}:null;
      try {
        t.frame=te(t.canvas,t.model,motion,time,undefined,false,transition);
      } catch(error) {
        console.error("Avatar animation failed",error);
        t.canvas.remove();
        L.delete(t);
        t.stage.removeAttribute("data-animated");
      }
    }
    if(L.size) U=requestAnimationFrame(de);
  }
var ce=new IntersectionObserver(e=>{for(let{target:t,isIntersecting:a}of e){let o=T.get(t);o&&(a?(o.last=performance.now(),L.add(o)):L.delete(o))}!U&&L.size&&(U=requestAnimationFrame(de))});async function Be(e,t,a=!1){let o=T.get(e);L.delete(o),ce.unobserve(e),o?.canvas.remove(),e.removeAttribute("data-animated");if(!t){T.delete(e);return}let i=document.createElement("canvas"),y={stage:e,canvas:i,duration:0,last:performance.now(),elapsed:0,motion:"idle"};T.set(e,y);try{if(y.model=await fe(t.animal,t),T.get(e)!==y)return;let c=a||e.classList.contains("mascot-thumbnail-stage");i.width=i.height=a?192:c?512:Math.min(768,Math.max(320,Math.ceil((e.clientHeight||300)*Math.max(2,window.devicePixelRatio||1)))),i.className="actor-canvas",i.setAttribute("aria-hidden","true"),y.frame=te(i,y.model,"idle",0,void 0,a),(a?e:e.querySelector(".mascot-figure")).append(i),e.dataset.animated=t.animal,!c&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&ce.observe(e)}catch(error){console.error("Avatar unavailable",t.animal,error);i.remove()}}return be(Le);})();
