// Circuit Breaker — Offline-First Service Worker
// Precaches the complete game engine, photorealistic robotics bay assets, icons, and portfolio entry
// so both /game and /main remain fully playable with zero internet connection.

const CACHE_VERSION = 'cb-offline-v12';

const PRECACHE_ASSETS = [
  '/game',
  '/game.html',
  '/main',
  '/index.html',
  '/index.js',
  '/festive.css',
  '/festive.js',
  '/festive-music.js',
  '/papers.json',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/pwa-192x192.png',
  '/icons/pwa-512x512.png',
  '/icons/pwa-maskable-512x512.png',
  '/icons/apple-touch-icon.png',
  '/vendor/three/three.module.js',
  '/vendor/three/three.core.js',
  '/vendor/three/addons/environments/RoomEnvironment.js',
  '/vendor/three/addons/geometries/RoundedBoxGeometry.js',
  '/vendor/three/addons/postprocessing/EffectComposer.js',
  '/vendor/three/addons/postprocessing/RenderPass.js',
  '/vendor/three/addons/postprocessing/UnrealBloomPass.js',
  '/vendor/three/addons/postprocessing/OutputPass.js',
  '/vendor/three/addons/postprocessing/Pass.js',
  '/vendor/three/addons/postprocessing/ShaderPass.js',
  '/vendor/three/addons/postprocessing/MaskPass.js',
  '/vendor/three/addons/shaders/CopyShader.js',
  '/vendor/three/addons/shaders/LuminosityHighPassShader.js',
  '/vendor/three/addons/shaders/OutputShader.js',
  '/game/game.css',
  '/game/nairobi-tasks.js',
  '/game/nairobi3d.js',
  '/game/engine.js',
  '/game/assets.js',
  '/game/beats.js',
  '/game/audio.js',
  '/game/coords3d.js',
  '/game/shaders3d.js',
  '/game/models3d.js',
  '/game/renderer.js',
  '/game/renderer3d.js',
  '/game/controller.js',
  '/game/joystick.js',
  '/game/offline.js',
  '/game/embed.js',
  '/game/standalone.js',
  '/src/assets/images/arena_robotics_floor_1796051191523.jpg',
  '/src/assets/images/rover_player_topdown_1796051191608.jpg',
  '/src/assets/images/drone_swarmer_topdown_1796051193704.jpg',
  '/src/assets/images/drone_sniper_topdown_1796051191913.jpg',
  '/src/assets/images/drone_charger_topdown_1796051196459.jpg',
  '/src/assets/images/drone_warden_topdown_1796051196735.jpg',
  '/src/assets/images/intro_mechanical_systems_1796063315104.jpg',
  '/src/assets/images/intro_software_architecture_1796063317011.jpg',
  '/src/assets/images/intro_ai_signals_1796063315532.jpg',
  '/src/assets/images/intro_nairobi_infrastructure_1796063318116.jpg',
  '/src/assets/images/intro_engineering_backdrop_1796063319484.jpg',
  '/src/assets/images/festive_santa_sleigh_1796195607422.jpg',
  '/src/assets/images/circuit_breaker_logo_1796195607460.jpg',
  '/images/Edrean.o%20logo.png',
  '/images/Edrean%20image.png',
  '/images/Ai%20signals.jpg',
  '/images/Cs50%20cybersecurity.jpeg',
  '/images/mechanical-systems.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
              console.warn('[SW] Precache skipped for:', url, err);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only handle same-origin requests; never cache API routes or intercept PDFs/range requests
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.toLowerCase().endsWith('.pdf')) return;

  // Network-first for papers.json so newly published papers appear immediately
  if (url.pathname === '/papers.json') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('/papers.json', copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          return (
            (await cache.match('/papers.json', { ignoreVary: true })) ||
            new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
          );
        })
    );
    return;
  }

  // Navigation requests (e.g. /game, /game?autostart=1, /main, /):
  // Try network first with quick fallback to cached route so offline reloads always work.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(url.pathname, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          const exact = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
          if (exact) return exact;
          const byPath = await cache.match(url.pathname, { ignoreVary: true });
          if (byPath) return byPath;
          if (url.pathname.startsWith('/game')) {
            return (
              (await cache.match('/game', { ignoreVary: true })) ||
              (await cache.match('/game.html', { ignoreVary: true }))
            );
          }
          return (
            (await cache.match('/main', { ignoreVary: true })) ||
            (await cache.match('/index.html', { ignoreVary: true })) ||
            (await cache.match('/game', { ignoreVary: true }))
          );
        })
    );
    return;
  }

  // Static game scripts, stylesheets, icons, and photorealistic sprites:
  // Cache-first with background refresh so offline loading is instantaneous.
  // ignoreVary: true is required because ES module <script type="module"> sends CORS Origin headers
  // while Express cors() responds with Vary: Origin.
  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cached =
        (await cache.match(request, { ignoreSearch: true, ignoreVary: true })) ||
        (await cache.match(url.pathname, { ignoreVary: true }));
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(url.pathname, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      const fresh = await networkFetch;
      if (fresh) return fresh;

      return new Response('Offline resource unavailable', {
        status: 503,
        statusText: 'Offline',
      });
    })
  );
});
