// Explicit public allowlist. Never intercept authentication, Firebase, recovery or user data.
const CACHE = "gradeup-study-v1";
const assets = [
    "index.html", "config.js", "manifest.json", "correct-answer.mp3", "wrong-answer.mp3",
    "about.html","privacy.html","terms.html","cookies.html","consent.html","assets/legal.css",
    "assets/campus.css","assets/campus.js","assets/math.js","assets/review.js?v=3","assets/nct-ids.js?v=8",
    "questions.json?v=8","questions-history-nct.json?v=9",
    "assets/actors/actors-86810857b4fe.js?v=15",
    ...["fox-76a5caeca087","leopard-e639b829f188","monkey-7fa97ea67686","owl-bb27c8f98bc0","wolf-68462640c855"].map(id=>"assets/actors/"+id+".webp"),
    ...["icon-192","icon-512","favicon","logo","mascot_idle","mascot_creator","mascot_angry"].map(id=>"assets/"+id+".png"),
    ...["monkey","fox","wolf","leopard","owl"].map(id=>"assets/mascot_"+id+".png"),
    ...["idle","finish","correct","encourage"].map(id=>"assets/mascots-abu/"+id+".webp")
].map(path=>new URL(path,self.registration.scope).href);
const root = self.registration.scope;
const urls = new Set(assets);
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => {
    if (!e.ports[0] || !["status","download"].includes(e.data)) return;
    e.waitUntil((async()=>{
        try {
            const cache = await caches.open(CACHE);
            if (e.data === "download") {
                await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})));
                for (const name of await caches.keys()) {
                    if (name.startsWith("gradeup-study-") && name !== CACHE) await caches.delete(name);
                }
            }
            const saved = new Set((await cache.keys()).map(req=>req.url));
            e.ports[0].postMessage(assets.every(url=>saved.has(url)));
        } catch { e.ports[0].postMessage(false); }
    })());
});
self.addEventListener("fetch", e=>{
    const url = e.request.url === root ? assets[0] : e.request.url;
    if (e.request.method !== "GET" || !urls.has(url)) return;
    e.respondWith((async()=>{
        const cached = await caches.match(url,{cacheName:CACHE});
        if (!cached) return fetch(e.request);
        if (e.request.mode !== "navigate" && !url.endsWith(".js") && !url.endsWith(".css")) return cached;
        try {
            const response = await fetch(e.request);
            return response.ok ? response : cached;
        } catch { return cached; }
    })());
});
