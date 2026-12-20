const VERSION = "5463a656";
const PRECACHE = ["./","./manifest.webmanifest","./favicon.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./assets/EditProfilePage-ioWdiixD.js","./assets/ExerciseFormVideosPage-CDsu5hn2.js","./assets/ExerciseLibraryPage-CqkAXF_V.js","./assets/LeaderboardPage-CYm_RJEs.js","./assets/MigrationPage-Bs2sc7wq.js","./assets/MonthlyStatisticsPage-XcUumVeQ.js","./assets/ProfileOverviewPage-CHR4W7Il.js","./assets/SharedExercisePage-BAgWdViX.js","./assets/SharedTimerPage-h8bnFOkL.js","./assets/SplitEditor-3lkFB7Ph.js","./assets/TodayLogPage-DVwnhYV0.js","./assets/WeightDataPage-Ba1Ckv_h.js","./assets/exercise-library-BRocG4hg.js","./assets/icons-DzWaXJaQ.js","./assets/index-CxWU05F2.js","./assets/index-DZllFnqj.css","./assets/react-C58kSzQO.js","./assets/supabase-D5xPhma_.js"];
const SHELL_CACHE = `gymtrack-shell-${VERSION}`;
const RUNTIME_CACHE = 'gymtrack-runtime-v1';
const RUNTIME_MAX_ENTRIES = 120;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('gymtrack-shell-') && key !== SHELL_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function trimRuntimeCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  for (let index = 0; index < keys.length - RUNTIME_MAX_ENTRIES; index += 1) await cache.delete(keys[index]);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase, fonts, exercise images: browser handles them
  if (url.pathname.endsWith('/sw.js')) return;

  // Page loads: fresh when online, the cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put('./', copy));
          }
          return response;
        })
        .catch(() => caches.match('./', { cacheName: SHELL_CACHE }).then((cached) => cached || caches.match(request))),
    );
    return;
  }

  // Built files and other same-origin files: cache first, then network (and remember it).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          void caches
            .open(RUNTIME_CACHE)
            .then((cache) => cache.put(request, copy))
            .then(trimRuntimeCache);
        }
        return response;
      });
    }),
  );
});
