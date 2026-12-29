import {draw as drawRig, motions} from './rig.mjs';

function ramp(value,start,end) {
    const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
    return t*t*(3-2*t);
}

// The vector collection shares the 2.15 scale and facial anchors in factory-art.cjs.
const wildVector=actor=>actor.style==='vector' && /^wild\d+$/.test(actor.species);
// Left and right shoulder and elbow angles. Legs stay planted while the chest turns.
const stances=[
    [-18,18,-16,16],[-13,21,-39,9],[-14,14,-18,18],[-9,12,-49,38],
    [-19,10,-10,61],[-10,19,-58,14],[-17,12,-16,41],[-9,9,-31,30]
];
const winged=new Set(['bat','eagle','dragon','flame','bee','butterfly','lady','feathers']);
export function wildPose(actor,motion,t) {
    const i=Number(actor.species.slice(4))||actor.variant;
    const {style=i%8,tier=1,feature}=actor.wild||{};
    const phase=t*Math.PI/2, sway=Math.sin(phase), pulse=sway*sway;
    const beat=Math.sin(phase/2)**2, swing=sway*beat;
    const wave=motion==='wave', dance=motion==='dance', thinking=motion==='think';
    const win=motion==='finish', jump=win||motion==='jump', correct=motion==='correct';
    const concern=motion==='wrong'?beat:0;
    const lift=wave?ramp(t,0,1.38)*(1-ramp(t,2.62,4)):0;
    const greet=lift*Math.sin(phase*(2+i%3)), joy=win||correct||dance?beat:0;
    const side=i%2?1:-1, step=dance?sway*beat:0;
    const [l,r,el,er]=stances[style];
    const accent=Math.sin(phase*2+i*.71), signature=(i*37%101)/100;
    const energy=.6+.15*tier, rest=tier>1?signature*6-3:0;
    const upL=joy*(win?44:side>0?20:7),upR=joy*(win?44:side<0?20:7);
    const pose={
        torso:.65*sway+step*6-1.5*lift+side*1.6*concern,
        head:(signature-.5)*7-(1.1+signature*1.6)*sway+3*greet-side*5*concern+5*step
            +(thinking?side*8*beat:motion==='nod'?7*sway*beat:correct?3*pulse:0),
        tail:winged.has(feature)?0:energy*(3*sway+1.6*accent+4*joy-4*concern),
        'wing-left':0,'wing-right':0,
        'arm-left':l+rest+sway+upL+step*12+4*lift,
        'arm-right':(r+rest-sway-upR+step*12)*(1-lift)-48*lift,
        'hand-left':-3+7*step, 'hand-right':4+17*greet,
        'leg-left':-rest,'leg-right':rest,'foot-left':rest,'foot-right':-rest
    };
    const bends={
        'leg-left':0,'leg-right':0,'wing-right':0,
        'arm-left':el*(1-joy)+upL*.78+2*sway-14*concern,
        'arm-right':(er*(1-joy)-upR*.8-2*sway+26*concern)*(1-lift)-65*lift+4*greet
    };
    if(thinking) bends['arm-right']+=(108-er)*beat;
    const peak=Math.cos(phase-(1.2+signature*4));
    const frame={pose,bends,open:ramp(lift,.32,.94),dy:jump?-39*beat**3:0,
        breath:1+(.006+signature*.007)*sway-.024*concern-(jump ? .04 : motion==='nod' ? .028 : 0)*pulse,
        happy:Math.max(joy,.52*lift),support:concern,
        blink:motion==='blink'?ramp(Math.cos((t-.55)*Math.PI*2),.54,.999):ramp(peak,.98,.999)};
    if(wave||correct||win)frame.blink*=1-Math.max(joy,lift);
    // Two independent flight feathers pivot at the shoulder blades.
    if(winged.has(feature)){
        const flutter=Math.sin(phase*(feature==='bee'?6:3)+i);
        pose['wing-left']=flutter*(2+joy*4)+4*joy-4*concern;
        pose['wing-right']=-pose['wing-left'];
    }
    const yes=correct?beat*energy:0, no=concern*energy;
    const flourish=accent*(yes+no);
    switch(style){
        case 0: // Deliberate nod, lower the head and breathe out.
            frame.breath+=.028*(yes-no);
            pose.head+=5*yes-3*no;
            break;
        case 1: // Clap, then draw one paw to the heart.
            bends['arm-left']-=88*yes+29*no;
            bends['arm-right']+=88*yes;
            pose.head+=4*flourish;
            break;
        case 2: // Double fist pump, shoulders drop on a miss.
            pose['arm-left']+=13*yes-6*no;
            pose['arm-right']-=13*yes-6*no;
            bends['arm-left']-=15*flourish;
            bends['arm-right']+=15*flourish;
            break;
        case 3: // Proud salute, slow head shake.
            pose['arm-right']-=23*yes;
            bends['arm-right']-=41*yes;
            pose.head+=no*8*sway;
            break;
        case 4: // Sway and fan out both arms.
            pose.torso+=5*flourish;
            pose['arm-left']+=12*yes;
            pose['arm-right']-=12*yes;
            pose.head-=5*no;
            break;
        case 5: // Bow, then pause with one paw raised.
            frame.breath-=.05*yes;
            pose.head+=5*yes+6*no;
            bends['arm-right']+=49*no;
            break;
        case 6: // Two small hops, curious tilt.
            frame.dy-=yes*(15+10*pulse);
            pose.torso+=4*no;
            pose.head-=7*no;
            break;
        case 7: // Spring upward, fold both paws in.
            frame.dy-=30*yes**3;
            pose['arm-left']+=15*yes;
            pose['arm-right']-=15*yes;
            bends['arm-left']-=34*no;
            bends['arm-right']+=22*no;
    }
    if(tier>=2){
        pose.head+=energy*accent+2*flourish;
        pose['hand-left']+=side*(4+signature*9)*(yes-no);
        pose['hand-right']-=side*flourish*9;
    }
    if(tier>=3){
        const turn=Math.sin(phase*(2+i%3)+signature*Math.PI);
        pose.torso+=turn*(.7+yes*2-no);
        pose.tail+=turn*(1+3*yes);
        bends['arm-left']+=turn*(2+yes*6-no*8);
        frame.blink=Math.max(frame.blink,no*ramp(t,1,1.5)*(1-ramp(t,1.5,1.8))*.8);
    }
    if(tier===4){
        // Anticipation and follow-through belong to the specific animal.
        const windup=(correct||motion==='wrong')?pulse:0;
        const reply=correct?swing:motion==='wrong'?-swing:0;
        switch(feature){
            case 'lion': pose.head+=8*reply; frame.breath+=.04*windup; break;
            case 'bat': pose['wing-left']+=6*reply; pose['wing-right']-=6*reply; break;
            case 'dragon': pose.head-=7*reply; frame.breath+=.042*reply; break;
            case 'tuft': pose.torso+=4*reply; pose.head-=7*windup; break;
            case 'plume': pose.tail+=5*reply; pose.head+=5*windup; break;
            case 'butterfly': frame.dy-=18*windup; pose.head+=6*reply; break;
            case 'scales': pose.torso-=5*reply; frame.breath-=.045*windup; break;
            case 'flame': pose['arm-left']+=16*windup; pose['arm-right']-=16*windup; break;
            case 'sting': pose.tail-=6*reply; pose['hand-left']+=20*windup; break;
            case 'eagle': frame.dy-=24*windup; pose['hand-right']-=22*reply; break;
            case 'peacock': pose.tail+=6*reply; pose.head-=6*reply; break;
            case 'tentacles': pose.tail+=7*reply; pose.torso-=4*reply; break;
            case 'coil': pose.head+=8*reply; pose.tail-=6*reply; break;
        }
    }
    if(actor.style==='illustrated'){
        // Illustrated sleeves point straight down. Vector arms start angled away from the torso.
        pose['arm-left']+=33;
        pose['arm-right']-=33;
        if(tier>=2){
            pose['arm-left']+=4*rest*(1-beat);
            pose['arm-right']+=3*rest*(1-beat);
        }
        frame.open=0;
        if(motion==='blink')frame.blink=ramp(Math.cos((t-.55)*Math.PI*2),.45,.999);
    }
    return frame;
}


function wildFace(ctx,actor,{happy,support,blink},t) {
    ctx.save();
    ctx.translate(512,83);
    ctx.scale(2.15,2.15);
    ctx.lineCap='round';
    ctx.strokeStyle=actor.palette[0];
    const glance=2.6*Math.sin(t*Math.PI/2)**5;
    for(const side of [-1,1]){
        ctx.save();
        ctx.translate(side*34,85);
        ctx.scale(side,1);
        const lift=happy*3+support*5;
        ctx.lineWidth=3.2;
        ctx.beginPath();
        ctx.moveTo(-12,-26-lift);
        ctx.quadraticCurveTo(0,-30-lift,11,-25+support*3);
        ctx.stroke();
        ctx.fillStyle='white';
        ctx.globalAlpha=(1-blink)*(.62+happy*.38);
        ctx.beginPath();
        ctx.arc(-3+side*glance,7,1.9+happy,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
    // Beaks and trunks have a cheek layer instead of an open mouth.
    const mouth=actor.layers.find(l=>l.id==='face-laugh');
    if(mouth?.y===364 && ![56,57,58,63,64,65,66,67,79,98].includes(actor.variant)){
        ctx.fillStyle=actor.palette[3];
        ctx.beginPath();
        ctx.ellipse(0,137,25,8,0,0,Math.PI*2);
        ctx.fill();
        ctx.lineWidth=3;
        ctx.beginPath();
        const y=134+support*6-happy*2;
        ctx.moveTo(-16-happy*3,y);
        ctx.quadraticCurveTo(0,142-support*10+happy*3,16+happy*3,y);
        ctx.stroke();
    }
    ctx.restore();
}


// Eyelid anchors are measured on each portrait, including asymmetric and profile views.
function portraitFace(ctx,actor,frame,t){
    const {happy,support,blink}=frame;
    const [left,right,y,rx,ry,dy]=actor.wild.eyes;
    const {width,height}=ctx.canvas;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.scale(width/120,height/120);
    ctx.lineCap='round';
    for(const x of [left,right]){
        if(!x)continue;
        ctx.save();
        ctx.translate(x,y+(x===right?dy:0));
        const side=x===left?-1:1;
        if(happy>.02){
            ctx.fillStyle='#f78777';
            ctx.globalAlpha=.33*happy;
            ctx.beginPath();
            ctx.ellipse(side*rx*.7,ry*1.33,rx*.94,ry*.34,0,0,2*Math.PI);
            ctx.fill();
        }
        if(support>.02){
            ctx.strokeStyle='#302132';
            ctx.lineWidth=1.8;
            ctx.globalAlpha=support*.94;
            ctx.beginPath();
            ctx.moveTo(-side*rx*.89,-ry-4);
            ctx.quadraticCurveTo(0,-ry-2,side*rx,-ry+1);
            ctx.stroke();
        }
        ctx.scale(rx*1.16,ry*1.12);
        const close=Math.max(blink,support*.27);
        if(close>.02){
            ctx.globalAlpha=1;
            ctx.beginPath();
            ctx.arc(0,0,1,0,Math.PI*2);
            ctx.clip();
            const shade=ctx.createLinearGradient(0,-1,0,1);
            shade.addColorStop(0,actor.palette[2]);
            shade.addColorStop(1,actor.palette[0]);
            ctx.fillStyle=shade;
            const line=close-1;
            ctx.beginPath();
            ctx.moveTo(-1,-1);ctx.lineTo(1,-1);ctx.lineTo(1,line);
            ctx.quadraticCurveTo(0,line+.23,-1,line);
            ctx.closePath();
            ctx.moveTo(-1,1);ctx.lineTo(1,1);ctx.lineTo(1,-line);
            ctx.quadraticCurveTo(0,-line+.21,-1,-line);
            ctx.fill();
            ctx.lineWidth=.15;
            ctx.strokeStyle='#251427';
            ctx.beginPath();ctx.moveTo(-1,line);ctx.quadraticCurveTo(0,line+.23,1,line);ctx.stroke();
        }else if(happy>.05){
            ctx.globalAlpha=happy;
            ctx.translate(-.19,-.26);
            const size=.42+.13*Math.sin(t*9);
            ctx.scale(size,size);
            ctx.fillStyle='#ffffff';
            ctx.fill(new Path2D('M0 -1Q0 0 1 0Q0 0 0 1Q0 0 -1 0Q0 0 0 -1'));
        }
        ctx.restore();
    }
    ctx.restore();
}


// Each pair is the left and right arm at a key pose. The columns are stance,
// anticipation and peak of success, surprise and recovery after a miss,
// thought, dance and victory. Rows follow the numbered illustrated roster.
const scores=`
Лев 12 22 16 33 20 17 46 55
Тигр 41 44 58 88 10 27 85 64
Рысь 01 21 63 38 02 71 54 65
Гепард 14 48 85 63 42 47 38 56
Ягуар 10 42 54 83 01 72 63 66
Летучая-мышь 22 88 33 66 22 27 36 88
Каракал 13 24 61 30 72 70 86 35
Манул 00 10 41 13 00 02 43 53
Дракон 40 24 86 33 22 47 58 55
Тукан 31 12 38 43 12 71 83 64
Панда 02 20 44 33 21 07 16 65
Коала 21 11 34 03 20 72 41 36
Медведь 11 24 53 38 01 17 54 66
Мамонт 03 21 68 44 10 70 63 88
Пчела 22 33 65 88 02 27 36 56
Фенек 10 01 56 23 21 72 85 45
Единорог 12 21 36 83 27 17 64 58
Богомол 44 22 64 66 42 74 58 55
Змея 20 30 82 03 12 70 26 68
Гиена 04 14 51 43 01 27 62 65
Енот 21 32 46 83 20 71 85 56
Барсук 10 21 43 03 10 17 38 54
Скунс 12 02 35 63 21 27 48 66
Выдра 02 12 63 38 22 72 56 85
Краб 44 66 88 33 40 47 68 55
Бабочка 21 22 83 88 20 27 63 86
Панголин 01 12 48 34 22 71 35 56
Сурикат 13 22 45 38 21 07 54 86
Муравьед 10 01 61 43 12 17 38 55
Крот 20 02 34 33 00 70 45 46
Жираф 31 24 56 83 10 27 68 58
Зебра 02 42 84 63 12 71 53 66
Лошадь 10 11 36 30 02 17 54 64
Осёл 00 02 14 38 20 07 43 35
Верблюд 12 24 62 33 21 27 48 65
Лама 01 10 43 13 00 71 64 38
Йети 33 44 55 88 22 72 86 66
Коза 21 01 35 33 12 70 84 56
Баран 11 21 46 38 02 17 35 54
Як 30 12 54 43 00 27 63 85
Бизон 41 22 58 38 10 74 63 55
Трицератопс 14 44 84 88 01 47 68 56
Корова 02 01 32 30 21 07 45 63
Стегозавр 12 42 53 63 10 71 85 66
Газель 01 12 65 38 20 17 36 58
Сайгак 03 21 64 43 12 72 48 56
Олень 21 22 86 83 02 70 53 65
Лось 10 44 38 66 01 27 85 88
Феникс 23 22 88 63 21 72 68 55
Носорог 11 24 51 33 20 17 54 46
Слон 32 12 68 88 10 71 36 86
Бегемот 00 11 44 30 01 07 53 65
Тапир 20 01 63 38 02 17 48 56
Кабан 14 21 85 43 10 47 64 55
Поросёнок 02 20 34 33 22 70 45 63
Кролик 22 11 56 83 12 27 64 85
Божья-коровка 12 02 46 68 21 72 38 65
Улитка 01 22 31 43 20 17 54 36
Мышь 21 10 35 38 02 71 46 64
Скорпион 44 24 65 86 41 47 58 68
Хомяк 20 12 43 30 02 70 36 54
Морская-свинка 02 11 41 33 10 27 64 35
Бобр 10 24 54 83 12 71 85 66
Белка 13 22 56 63 20 17 48 85
Бурундук 21 01 34 38 10 72 53 64
Павиан 41 22 68 43 21 74 36 55
Шиншилла 12 20 45 38 01 07 54 63
Капибара 00 01 13 30 20 70 43 34
Ёж 02 22 64 33 21 17 53 86
Дикобраз 30 12 48 83 10 71 64 55
Кенгуру 42 24 85 44 12 47 58 65
Утконос 10 21 36 33 02 72 46 84
Лемур 23 44 56 88 21 27 85 66
Горилла 14 42 58 63 10 74 68 55
Орангутан 03 22 64 83 12 70 86 58
Тюлень 01 11 33 38 20 07 53 63
Морж 10 24 43 30 02 71 36 54
Дельфин 31 12 65 83 10 17 48 86
Акула 41 22 84 63 21 47 56 68
Косатка 13 24 58 38 02 72 86 55
Пингвин 00 12 31 33 20 07 43 63
Тупик 12 21 53 83 01 27 64 85
Орёл 11 42 88 66 20 17 58 56
Сокол 03 22 86 83 12 71 65 88
Попугай 23 12 54 38 21 27 86 65
Какаду 20 11 63 43 10 72 38 54
Утка 01 02 34 33 21 17 45 36
Фламинго 32 22 38 68 02 70 56 85
Павлин 12 21 83 88 20 27 63 86
Петух 11 24 45 33 10 71 54 66
Осьминог 22 44 68 86 21 72 58 88
Иглобрюх 03 21 84 88 02 07 64 55
Дятел 10 22 46 38 12 17 53 65
Морской-конёк 21 12 35 43 20 70 86 58
Страус 31 01 64 83 10 27 38 56
Черепаха 00 21 43 33 22 71 54 36
Лягушка 22 11 56 38 01 17 85 64
Крокодил 14 42 85 63 12 47 58 66
Аксолотль 12 22 36 88 21 27 63 86
Хамелеон 21 24 62 83 20 72 48 55
`.trim().split('\n').map(row=>row.split(' '));

// Shoulder, elbow and wrist angles measured outward from the hanging arm.
const arms=[[6,-6,0],[24,-63,4],[13,-83,-12],[44,-10,8],[28,31,8],
    [83,56,6],[64,48,13],[18,-108,5],[76,7,0]];
export const fps=24,frameCount=96;
const clips=new WeakMap();
export function clipFor(actor,motion){
    motion=({greeting:'wave',incorrect:'wrong',testFinish:'finish',electric:'shock'})[motion]||motion;
    let tracks=clips.get(actor);
    if(!tracks)clips.set(actor,tracks=new Map());
    if(!tracks.has(motion)){
        const id=Number(actor.species.slice(4)),{tier,feature}=actor.wild;
        const [,rest,prepare,yes,surprise,no,think,dance,win]=scores[id-1];
        const lead=(id*37%101)/100,side=id%2?1:-1;
        const reverse=pair=>pair[1]+pair[0];
        const greet=side>0?rest[0]+'6':'6'+rest[1];
        const swing=side>0?rest[0]+'5':'5'+rest[1];
        const path={
            streak:[yes,prepare,win,reverse(yes)], reward:[think,prepare,win,yes],
            shock:[rest,surprise,reverse(surprise),rest],
            super:[dance,win,reverse(dance),yes],
            correct:[prepare,yes,tier>=3?win:yes,yes],
            wrong:[surprise,no,no,tier>=3?think:no],
            idle:[rest,rest,rest,rest],blink:[rest,rest,rest,rest],
            finish:[prepare,win,win,yes],wave:[greet,swing,greet,swing],
            think:[no,think,think,no],dance:[dance,reverse(dance),dance,reverse(dance)],
            nod:[rest,prepare,prepare,rest],jump:[prepare,win,yes,rest]
        }[motion]||[rest,rest,rest,rest];
        const quiet=motion==='idle'||motion==='blink';
        const times=[0,16+Math.round(lead*9),36+id%7,55+id%5,73+Math.round(lead*6),96];
        const keys=[rest,...path,rest];
        const frames=[];
        for(let k=0;k<frameCount;k++){
            const t=k/fps;
            const frame=wildPose(actor,motion,t);
            const {pose,bends}=frame;
            const beat=Math.sin(k*Math.PI/frameCount)**2;
            const turn=Math.sin(k*Math.PI/48)*beat;
            const cycle=Math.sin(k*Math.PI/48+lead*6);
            const j=times.findIndex(n=>n>k);
            for(const [i,hand] of ['left','right'].entries()){
                const sign=i?-1:1;
                const a=arms[keys[j-1][i]],b=arms[keys[j][i]];
                const u=ramp(k,times[j-1]+(side===sign?0:2),times[j]);
                const angle=p=>sign*(a[p]+(b[p]-a[p])*u);
                const bone='arm-'+hand;
                pose[bone]=angle(0)+(lead-.5)*8+cycle*1.9+turn*sign*tier;
                bends[bone]=angle(1)+sign*(lead*8-4)+cycle*2;
                pose['hand-'+hand]=angle(2)+cycle*2+(motion==='wave'&&side!==sign?26*Math.sin(t*8)*beat:0);
                if(motion==='jump'||motion==='finish'){
                    const lift=beat**3;
                    pose['leg-'+hand]+=sign*(3+tier+lead*4)*lift;
                    bends['leg-'+hand]-=sign*(10+lead*7)*lift;
                }
                if(feature==='tentacles'||feature==='crab'){
                    pose['wing-'+hand]=sign*(cycle*3+turn*15+beat*(motion==='correct'?9:motion==='wrong'?-6:0));
                }
            }
            if(!quiet){
                pose.torso+=turn*side*(1+lead*3);
                pose.head+=side*(motion==='wrong'?6:3)*turn;
                if(tier>=3)pose.tail+=side*turn*6;
            }
            if(motion==='blink'){
                const at=18+Math.round(lead*46);
                frame.blink=1-ramp(Math.abs(k-at),.5,5);
                // Use the ordinary resting face at the seam of every loop.
                const base=wildPose(actor,'idle',t).blink;
                frame.blink=Math.max(base,frame.blink);
            }
            // Anchor feet. Let the upper body anticipate, accent and settle.
            const accent = Math.sin(Math.PI*k/frameCount)**4;
            const character = (id*29%103)/103;
            const swing = Math.sin(2*Math.PI*k/frameCount*(2+id%3));
            const signature = side*(1.5+character*3);
            pose.head += signature + .75*cycle;
            pose.torso -= signature*.32;
            if(motion==='streak' || motion==='super'){
                const power=motion==='super'?1.45:1;
                pose.head+=power*signature*swing*beat;
                pose.torso+=side*power*beat*(4+2*character)*swing;
                frame.happy=beat;
            } else if(motion==='reward'){
                pose.head+=beat*7-accent*14;
                frame.happy=accent;
                frame.breath+=accent*.035;
            } else if(motion==='shock'){
                const tremor=accent*Math.sin(k*Math.PI/4);
                pose.head+=5*tremor;
                pose.torso-=3*tremor;
                frame.blink=Math.max(frame.blink||0,accent);
            }
            frames.push(frame);
        }
        tracks.set(motion,frames);
    }
    return tracks.get(motion);
}


// Absolute bone poses before optional manual edits. Runtime and ZIP use the same clips.
export function frameSheet(actor){
    return {fps,frameCount,motions:Object.fromEntries([...new Set([...motions,'streak','reward','shock','super'])].map(key=>[key,clipFor(actor,key)]))};
}

// Existing review manifests pin rig.mjs. Supply a complete pose through its transition API.
const previews=new WeakMap();
export function draw(ctx,actor,images,motion,t,items,edits,transition,portrait) {
    const illustrated=actor.style==='illustrated';
    if(!illustrated && !wildVector(actor)) return drawRig(...arguments);
    let preview=previews.get(actor);
    if(!preview && illustrated){
        const head=actor.layers.find(l=>l.id==='head');
        const canvas=document.createElement('canvas');
        canvas.width=head.w;
        canvas.height=head.h;
        const expression={...head,id:'expression',src:'expression',parent:'head',z:71};
        preview={canvas,model:{...actor,layers:[...actor.layers,expression]}};
        previews.set(actor,preview);
    }
    if(!preview){
        const canvas=document.createElement('canvas');
        canvas.width=260;
        canvas.height=240;
        const layers=actor.layers.filter(l=>l.id!=='face-smile')
            .map(l=>l.id.startsWith('leg-')?{...l,parent:null}:l);
        layers.push({id:'expression',src:'expression',parent:'head',x:382,y:170,w:260,h:240,z:70.5});
        preview={model:{...actor,layers},canvas};
        previews.set(actor,preview);
    }
    const index=((Math.floor(t*fps+1e-7)%frameCount)+frameCount)%frameCount;
    if(illustrated)t=index/fps;
    const raw=illustrated?clipFor(actor,motion)[index]:wildPose(actor,motion,t);
    const frame=transition?{...raw,pose:{...raw.pose},bends:{...raw.bends}}:{...raw};
    if(transition){
        const u=ramp(transition.progress,0,1);
        for(const group of ['pose','bends']) for(const k in frame[group])
            frame[group][k]=transition.from[group][k]*(1-u)+frame[group][k]*u;
        for(const k of ['open','dy','breath','happy','support','blink'])
            frame[k]=transition.from[k]*(1-u)+frame[k]*u;
    }
    if(edits?.emotion==='smile') frame.happy=1;
    if(edits?.emotion==='calm') frame.happy=frame.support=0;
    if(edits?.emotion==='eyes') frame.blink=1;
    const face=preview.canvas.getContext('2d');
    if(illustrated){
        portraitFace(face,actor,frame,t);
        const skin={...images,expression:preview.canvas};
        const overlays=[];
        for(const item of items||[]){
            if(!item.layers[0]?.replace){overlays.push(item);continue;}
            for(const layer of item.layers){
                const bone=actor.layers.find(l=>l.id===layer.parent);
                skin[bone.src]=images[layer.src];
            }
        }
        return drawRig(ctx,preview.model,skin,motion,t,overlays,edits,{from:frame,progress:0},portrait);
    }
    face.clearRect(0,0,260,240);
    face.save();
    face.translate(-382,-170);
    wildFace(face,actor,frame,t);
    face.restore();
    return drawRig(ctx,preview.model,{...images,expression:preview.canvas},motion,t,items,edits,{from:frame,progress:0},portrait);
}
