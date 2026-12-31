// Retire the old /study/ worker without touching account or progress storage.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
    const scope = self.registration.scope;
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('gu-study-')).map(key => caches.delete(key)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const home = new URL('../', scope).href;
    await Promise.allSettled(windows.filter(tab => tab.url.startsWith(scope)).map(tab => tab.navigate(home)));
})()));
