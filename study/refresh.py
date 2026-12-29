from pathlib import Path
import json,hashlib
p=Path('www')
files=sorted([f.relative_to(p).as_posix() for f in p.rglob('*') if f.is_file() and f.name!='sw.js'])
key=hashlib.sha256(b''.join((p/f).read_bytes() for f in files)).hexdigest()[:14]
(p/'sw.js').write_text("const key='gu-study-"+key+"', files="+json.dumps(files,indent=2)+""";
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll([...urls]))));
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
""")
