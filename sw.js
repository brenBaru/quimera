// Service worker: guarda la app en el celular para que abra rápido y funcione sin conexión
// (el modo demo y las partidas guardadas andan offline; el Oráculo con IA necesita internet).

const VERSION = 'quimera-v1';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/storage.js',
  'js/ui/icons.js',
  'js/engine/dice.js',
  'js/engine/rules.js',
  'js/engine/themes.js',
  'js/engine/campaign.js',
  'js/oracle/oracle.js',
  'js/oracle/providers.js',
  'js/oracle/prompts.js',
  'js/oracle/demo.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // los llamados a la IA (POST) nunca pasan por la caché
  const url = new URL(req.url);

  // Tipografías de Google: se guardan la primera vez que se usan.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Archivos de la app: primero la red (para recibir actualizaciones), si no hay, la caché.
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html'))),
  );
});
