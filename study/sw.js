const key='gu-study-practice-4164', files=[
  "assets/actors/actors-86810857b4fe.js",
  "assets/actors/fox-76a5caeca087.webp",
  "assets/actors/leopard-e639b829f188.webp",
  "assets/actors/monkey-7fa97ea67686.webp",
  "assets/actors/owl-bb27c8f98bc0.webp",
  "assets/actors/wolf-68462640c855.webp",
  "assets/favicon.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/logo.png",
  "assets/mascot_angry.png",
  "assets/mascot_creator.png",
  "assets/mascot_fox.png",
  "assets/mascot_happy.png",
  "assets/mascot_idle.png",
  "assets/mascot_leopard.png",
  "assets/mascot_monkey.png",
  "assets/mascot_owl.png",
  "assets/mascot_sad.png",
  "assets/mascot_wolf.png",
  "assets/mascots-abu/correct.webp",
  "assets/mascots-abu/encourage.webp",
  "assets/mascots-abu/finish.webp",
  "assets/mascots-abu/idle.webp",
  "assets/nct-ids.js",
  "assets/review.js",
  "assets/study.css",
  "assets/study.js",
  "config.js",
  "index.html",
  "manifest.json",
  "questions-history-nct.json",
  "questions.json"
];
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const other of await caches.keys())if(other.startsWith('gu-study-')&&other!==key)await caches.delete(other);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);u.search='';u.hash='';
 if(u.href===self.registration.scope)u.pathname+='index.html';
 if(!urls.has(u.href))return;
 e.respondWith(caches.open(key).then(async c=>(await c.match(u.href))||fetch(e.request)));
});
