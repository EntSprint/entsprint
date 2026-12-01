// Local graphics inspection and concept review. No production avatar replacement.
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const sharp=require('sharp');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'docs','avatar-review');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const source=process.argv[2];
  const concept=path.join(out,'abu-concept.png');
  if(source)fs.copyFileSync(source,concept);
  if(!fs.existsSync(concept))throw Error('Pass the generated concept PNG as the first argument');
  const assets=[];
  for(const animal of ['monkey','fox','wolf','leopard','owl']){
    const file=path.join(root,'assets',`mascot_${animal}.png`);
    const m=await sharp(file).metadata();
    assets.push({animal,file:`assets/mascot_${animal}.png`,format:m.format,width:m.width,height:m.height,alpha:m.hasAlpha,bytes:fs.statSync(file).size});
  }
  const m=await sharp(concept).metadata();
  const stats=await sharp(concept).stats();
  if(!m.hasAlpha||stats.channels[3].min!==0)throw Error('Concept must have real transparency');
  await sharp(concept).webp({lossless:true,effort:6}).toFile(path.join(out,'abu-concept.webp'));
  const report={assets,concept:{width:m.width,height:m.height,format:m.format,alpha:m.hasAlpha,bytes:fs.statSync(concept).size,losslessWebpBytes:fs.statSync(path.join(out,'abu-concept.webp')).size},status:'Flattened style concept only. Not installed in the game. Production needs 2048px layered masters and rig fitting.'};
  fs.writeFileSync(path.join(out,'graphics-analysis.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Абу - согласование стиля</title><style>
  *{box-sizing:border-box}body{margin:0;padding:24px;background:#0B0F19;color:#F8FAFC;font:16px/1.5 Inter,Arial,sans-serif}h1{font-size:24px}h2{font-size:18px}p{color:#AABAD2;max-width:80ch}section{margin:24px 0}.scales{display:flex;align-items:start;gap:24px;flex-wrap:wrap}.sample img{display:block;height:auto;max-width:100%}.sample{max-width:100%}.light{background:#F1F5F9;border-radius:12px;width:280px;padding:12px}.light img{width:256px;max-width:100%}a{color:#93C5FD}
  </style><h1>Абу - новый художественный вариант</h1><p>Концепт для согласования. Исходник ${m.width} x ${m.height}, настоящий alpha. Пока это цельное изображение, без подключения к сайту и без отдельных слоёв. Финальные ресурсы требуют 2048 px и адаптации рига.</p>
  <section class="scales">${[1,2,3].map(scale=>`<div class="sample"><h2>${scale*100}% - ${scale*256} CSS px</h2><img src="./abu-concept.webp" width="${scale*256}" height="${scale*256}" alt="Абу, масштаб ${scale*100}%"></div>`).join('')}</section>
  <section><h2>Проверка края на светлом фоне</h2><div class="light"><img src="./abu-concept.webp" width="256" height="256" alt="Прозрачность Абу на светлом фоне"></div></section><p>Масштаб отсчитывается от игрового отображения 256 CSS px при DPR 1. Это не проверка нативного растра при увеличении до 3762 px и не гарантия резкости при DPR 3.</p></html>`);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{const page=await browser.newPage({viewport:{width:1640,height:1100}});await page.goto(pathToFileURL(path.join(out,'index.html')).href);await page.screenshot({path:path.join(out,'abu-scale-review.png'),fullPage:true});}finally{await browser.close();}
  console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
