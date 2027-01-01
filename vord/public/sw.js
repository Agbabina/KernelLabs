const CACHE = 'vord-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const key = request.mode === 'navigate' ? '/' : request
    const saved = await cache.match(key)
    if (saved && url.pathname.startsWith('/assets/')) return saved
    try {
      const fresh = await fetch(request)
      if (fresh.ok) await cache.put(key, fresh.clone())
      return fresh
    } catch (error) {
      if (saved) return saved
      throw error
    }
  })())
})
