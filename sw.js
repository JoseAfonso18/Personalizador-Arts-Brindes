// O endereço raiz era o app antigo do Provador, que se instalava no celular com este service worker.
// Agora aqui é o site da loja: este arquivo limpa o cache antigo e se desliga, para o site novo abrir sempre atualizado.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
    })(),
  );
});
