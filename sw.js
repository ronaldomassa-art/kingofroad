/* Guarda o jogo no aparelho para abrir sem internet. Ao mudar qualquer arquivo, suba o número da versão. */
const VERSAO = 'sem-placa-1.0.1';
const ARQUIVOS = ['./', 'jogo.js', 'three.min.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('sem-placa-') && n !== VERSAO).map(n => caches.delete(n)))).then(() => self.clients.claim())));
/* rede primeiro, cópia guardada quando não houver internet */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
