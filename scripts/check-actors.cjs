// Offline review of the real shop renderer. Optional argument: output PNG.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const page = await browser.newPage({ viewport: { width:390, height:840 }, deviceScaleFactor:2 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost') return route.fulfill({body:''});
      if (url.pathname === '/config.js') return route.fulfill({
        contentType:'text/javascript',body:'window.ENTSPRINT_CONFIG={cloudEnabled:false};'
      });
      const file = path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto('http://localhost/');
    const result = await page.evaluate(async () => {
      const api = GradeUpActors;
      const animals = Object.keys(AVATAR_CATALOG.animal);
      if (animals.join(',')!=='monkey,fox,wolf,leopard,owl' ||
          Object.keys(api.actors).sort().join(',')!=='fox,leopard,monkey,owl,wolf')
        throw Error('Unexpected public avatar roster');
      for (const animal of ['wild1','club100']) {
        if (normalizeAvatar({animal}).animal!=='monkey') throw Error('Invalid fallback');
      }
      for (const {lines=[]} of Object.values(MASCOT_REACTIONS)) {
        if (lines.some(line=>line.length>22 || /[!?]/.test(line))) throw Error('Check reaction copy');
      }
      const sheet = document.createElement('canvas');
      const samples = ['idle','scared','wave','correct','wrong','dance','finish'];
      sheet.width = samples.length*220;
      sheet.height = animals.length*220;
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#613955';
      ctx.fillRect(0,0,sheet.width,sheet.height);
      const stances=new Set();
      let count = 0;
      for (const [row,animal] of animals.entries()) {
        if (!api.actors[animal] || !MASCOT_FITS[animal] || !MASCOT_GARMENT_PATHS[animal])
          throw Error(animal+' missing from renderer or fallback');
        const card = document.createElement('div');
        card.className='mascot-stage mascot-room mascot-thumbnail-stage';
        card.innerHTML='<div class="mascot-figure"></div>';
        document.body.append(card);
        await api.mount(card,{animal,outfit:'tshirt_white'});
        const canvas = card.querySelector('canvas');
        if (!canvas || canvas.width<512) throw Error(animal+' thumbnail missing or low resolution');
        card.remove();
        canvas.width=canvas.height=256;
        const pixels = canvas.getContext('2d');
        const variants = ['outfit','pants','shoes','accessory'].map(k=>[k,Object.keys(AVATAR_CATALOG[k])]);
        for (let n=0;n<Math.max(...variants.map(([,list])=>list.length));n++) {
          const model = await api.fit(animal,Object.fromEntries(variants.map(([key,list])=>[key,list[n%list.length]])));
          api.paint(canvas,model,'idle',0);
        }
        const model = await api.fit(animal,{outfit:'tshirt_white'});
        const success=api.pose(model.actor,'correct',2);
        const mistake=api.pose(model.actor,'wrong',2);
        if(success.happy<.9 || success.concern || mistake.concern<.9 || mistake.happy)
          throw Error(animal+' wrong facial expression');
        for (const accessory of ['headphones','glasses','cap','crown']) {
          const dressed=await api.fit(animal,{outfit:'mantle_gold',pants:'shorts_charcoal',accessory});
          if(!dressed.actor.cape || dressed.items[0].layers[0].parent!=='head')
            throw Error(animal+' missing cape or detached accessory');
          for (const motion of ['idle','finish','wave','wrong']) {
            for (const time of [0,1,2,3]) {
              api.paint(canvas,dressed,motion,time);
              if (pixels.getImageData(0,0,256,1).data.some((v,i)=>i%4===3 && v>100))
                throw Error([animal,accessory,motion,time,'headwear clipped'].join(' '));
            }
          }
        }
        {
          const pose=api.pose(model.actor,'idle',0).pose;
          const arm=animal==='owl'?'wing':'arm';
          if (pose[arm+'-left']<7 || pose[arm+'-right']>-5) throw Error(animal+' paws hidden by torso');
          stances.add([pose[arm+'-left'],pose[arm+'-right']].join());
        }
        if (animal==='owl') {
          const tail=model.actor.layers.find(layer=>layer.id==='tail');
          const alpha=model.images[tail.src].getContext('2d').getImageData(0,156,tail.w,tail.h-156).data;
          if (alpha.some((value,index)=>index%4===3 && value)) throw Error('Shoe pixels in owl tail');
        }
        if (['fox','wolf','owl'].includes(animal)) {
          const frameAt = time => api.pose(model.actor,'idle',time).pose;
          const part = {owl:'wing-left',fox:'tail',wolf:'arm-right'}[animal];
          const angles = Array.from({length:32},(_,i)=>frameAt(i/8)[part]);
          if (Math.max(...angles)-Math.min(...angles)<(part==='tail'?7:2))
            throw Error(animal+' idle has no visible '+part+' movement');
          for (const part of ['hand', animal==='owl'?'wing':'arm']) {
            const joint = side=>model.actor.layers.find(l=>l.id===part+'-'+side);
            if (joint('left').px+joint('right').px!==1048 || joint('left').py!==joint('right').py)
              throw Error(animal+' asymmetric '+part);
          }
        }
        for (const motion of api.tracks) {
          // Check the actual joint angles over the entire loop including the wrap.
          const rest=api.pose(model.actor,'idle',0);
          let previous;
          for(let step=0;step<=96;step++) {
            const frame=api.pose(model.actor,motion,step/24);
            const {pose,bends}=frame;
            if (motion==='idle' && Math.abs(pose.head+pose.torso)>10)
              throw Error(animal+' excessive resting tilt');
            if (animal==='owl' && motion==='idle' &&
                Math.max(Math.abs(pose['wing-left']),Math.abs(pose['wing-right']))>18)
              throw Error('Owl wings extended at rest');
            if (animal==='leopard' && ['idle','wave'].includes(motion) && pose['arm-left']>12)
              throw Error('Leopard paw away from hip');
            if (motion==='wave' && step===48) {
              const right=animal==='owl'?'wing-right':'arm-right';
              if(pose[right]+bends[right]>-114) throw Error(animal+' incomplete wave');
            }
            for(const key of ['pose','bends']) {
              for(const [id,angle] of Object.entries(frame[key])) {
                if(!Number.isFinite(angle) || (previous && Math.abs(previous[key][id]-angle)>8))
                  throw Error([animal,motion,id,step,'abrupt joint rotation'].join(' '));
              }
            }
            // Both "cheer" and "bounce" can be picked on a correct answer.
            if(['correct','jump','finish','wrong','dance'].includes(motion)) {
              for(const joint of ['arm-left','arm-right','wing-left','wing-right']) {
                const angle=frame.pose.torso+frame.pose[joint]+frame.bends[joint];
                // Folded arms point inward. Limit any outward swing beyond the resting angle.
                const restingAngle=rest.pose[joint]+rest.bends[joint];
                if(angle>Math.max(32,restingAngle+5) || angle<Math.min(-32,restingAngle-5)) throw Error([animal,motion,joint,'extended sideways'].join(' '));
              }
            }
            previous=frame;
          }
          if (motion==='scared') {
            const arm=animal==='owl'?'wing-right':'arm-right';
            if(api.pose(model.actor,motion,.3).dy>=-8) throw Error('Missing startle');
            for(let i=24;i<=192;i++) {
              const a=api.pose(model.actor,motion,i/24);
              const b=api.pose(model.actor,motion,(i+1)/24);
              if(a.dy!==0 || a.bends[arm]<110 || Math.abs(a.pose.head-b.pose.head)>.15)
                throw Error(animal+' unstable exam pose');
            }
          }
          const frames = new Set();
          for (let step=0;step<24;step++) {
            api.paint(canvas,model,motion,step/6);
            const data=pixels.getImageData(0,0,256,256).data;
            let area=0, hash=0;
            for(let i=0;i<65536;i++) {
              if(data[i*4+3]<100) continue;
              if(i<256 || i>=65280 || i%256===0 || i%256===255)
                throw Error([animal,motion,step,'clipped'].join(' '));
              area++;
              hash=(Math.imul(hash,31)+i+data[i*4])|0;
            }
            if(area<4000) throw Error(animal+' empty frame');
            frames.add(hash);
            if(step===9 && samples.includes(motion))
              ctx.drawImage(canvas,220*samples.indexOf(motion),220*row,220,220);
            count++;
          }
          if(frames.size<3) throw Error(animal+' frozen '+motion);
        }
      }
      if (stances.size!==5) throw Error('Repeated standing pose');
      // Replay the same emotion twice, interrupt it and return to idle.
      openAvatarEditor();
      const preview = document.querySelector('.mascot-preview-stage');
      const firstCard = document.querySelector('#avatarItems .avatar-item');
      for(const animal of animals) {
        avatarDraft.animal=animal;
        renderMascotScene(preview,avatarDraft);
        for(const mood of ['tap','happy','happy','sad','scared','idle']) {
          const last=preview.dataset.replay;
          if(mood==='tap') preview.click();
          else document.querySelector('#avatarMoods [data-mood="'+mood+'"]').click();
          if(last===preview.dataset.replay || !firstCard.isConnected ||
             (mood==='tap' ? preview.dataset.action!=='tap' : preview.dataset.mood!==mood))
            throw Error(animal+' failed to play '+mood+' without rebuilding the shop');
        }
      }
      openAvatarEditor();
      avatarDraft.outfit = 'tshirt_white';
      renderAvatarEditor();
      const original = avatarDraft.animal;
      const switchTo = id => document.querySelector('[data-item="'+id+'"] [data-shop-action="wear"]').click();
      switchTo('fox');
      if (avatarDraft.outfit !== DEFAULT_AVATAR.outfit) throw Error('Copied outfit to another animal');
      switchTo(original);
      if (avatarDraft.outfit !== 'tshirt_white') throw Error('Lost personal outfit');
      const draft = JSON.stringify(avatarDraft);
      const wallet = JSON.stringify(getCurrentAccount());
      for(const animal of animals.filter(id=>AVATAR_CATALOG.animal[id].price)) {
        document.querySelector('[data-item="'+animal+'"] [data-shop-action="preview"]').click();
        if (lookForAnimal(animal,gradeWallet()).outfit !== DEFAULT_AVATAR.outfit ||
            !document.getElementById('saveAvatarBtn').disabled) throw Error('Preview should be isolated');
        for(const mood of ['happy','sad']) {
          document.querySelector('#avatarMoods [data-mood="'+mood+'"]').click();
          const key=mood==='happy'?'correctAction':'wrongAction';
          if(preview.dataset.animal!==animal || preview.dataset.action!==AVATAR_CATALOG.animal[animal][key])
            throw Error('Wrong preview reaction for '+animal);
        }
        document.getElementById('endAnimalPreview').click();
        if(JSON.stringify(avatarDraft)!==draft || preview.dataset.animal!==avatarDraft.animal ||
           JSON.stringify(getCurrentAccount())!==wallet) throw Error('Preview changed saved state');
      }
      const profile = {fullName:'Wardrobe Test', branch:'Offline'};
      saveJson(PROFILE_STORAGE_KEY, profile);
      saveJson(ACCOUNTS_STORAGE_KEY, [{...profile, avatarGrants:['cap'], coinPurchases:{}}]);
      openAvatarEditor();
      const saveLook = () => document.getElementById('saveAvatarBtn').click();
      const category = name => document.querySelector('#avatarCategories [data-category="'+name+'"]').click();
      category('accessory');
      switchTo('cap');
      saveLook();
      category('animal');
      switchTo('fox');
      if(avatarDraft.accessory !== 'none') throw Error('Copied paid accessory');
      category('outfit');
      switchTo('tshirt_white');
      saveLook();
      openAvatarEditor();
      if(avatarDraft.animal!=='fox' || avatarDraft.outfit!=='tshirt_white') throw Error('Active outfit lost');
      switchTo('monkey');
      if(avatarDraft.accessory!=='cap' || avatarDraft.outfit!=='hoodie_blue') throw Error('Saved cap lost');
      const local = getCurrentAccount();
      local.avatarGrants=[];
      saveJson(ACCOUNTS_STORAGE_KEY,[local]);
      openAvatarEditor();
      switchTo('monkey');
      if(avatarDraft.accessory!=='none' || getCurrentAccount().coins!==50) throw Error('Outfit cache granted a paid item');
      localStorage.removeItem(PROFILE_STORAGE_KEY);
      localStorage.removeItem(ACCOUNTS_STORAGE_KEY);
      return {count,png:sheet.toDataURL().split(',')[1]};
    });
    // Check real animation playback in the visible editor, including the idle loop.
    await page.evaluate(async () => {
      document.getElementById('welcomeOverlay').classList.remove('visible');
      await startMode('avatar');
    });
    for (const animal of ['owl','wolf','fox','monkey','leopard']) {
      await page.evaluate(animal=>{
        avatarDraft.animal=animal;
        renderAvatarEditor();
        document.querySelector('.mascot-preview-stage').scrollIntoView({block:'center',behavior:'instant'});
      },animal);
      const canvas = page.locator('.mascot-preview-stage[data-animated="'+animal+'"] canvas');
      await canvas.waitFor({state:'visible',timeout:5000});
      for (const mood of ['idle','happy','sad','scared']) {
        await page.click('#avatarMoods [data-mood="'+mood+'"]');
        await canvas.evaluate(async c=>{
          const first=c.toDataURL();
          for(let i=0;i<12;i++){
            await new Promise(resolve=>setTimeout(resolve,80));
            if(first!==c.toDataURL()) return;
          }
          throw Error('Frozen animation '+c.parentElement.closest('[data-animated]').dataset.animated);
        });
      }
    }
    for(const animal of await page.evaluate(()=>Object.keys(GradeUpActors.actors).slice(0,6))){
      await page.evaluate(id=>{avatarDraft.animal=id;renderAvatarEditor()},animal);
      const canvas=page.locator('.mascot-preview-stage[data-animated="'+animal+'"] canvas');
      await canvas.waitFor({state:'visible',timeout:5000});
      for (const action of ['tap','hello','cheer','shock','result-win','result-nod','bounce']){
        const before=await canvas.evaluate(c=>c.toDataURL());
        const replay=await page.evaluate(action=>{
          const stage=document.querySelector('.mascot-preview-stage');
          const old=stage.dataset.replay;
          if(action==='tap')stage.click();
          else restartMascotAnimation(stage,action==='shock'?'sad':'happy',true,action);
          return old!==stage.dataset.replay && stage.dataset.action===action;
        },action);
        await page.waitForTimeout(420);
        if(!replay || before===await canvas.evaluate(c=>c.toDataURL()))throw Error(animal+' inactive '+action);
      }
    }
    if (errors.length) throw Error(errors.join('\n'));
    if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(result.png,'base64'));
    console.log(result.count,'frames checked');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
