// Service Worker for Costa Rica Tree Atlas
// Provides offline support for field use

const STATIC_CACHE = "cr-tree-atlas-static-v4";
const DYNAMIC_CACHE = "cr-tree-atlas-dynamic-v4";

const LOCALES = ["en", "es"];

// Pages to save on install, for each language the visitor has open.
// Note: Don't cache "/" as it redirects to locale paths.
//
// Only the open language is saved: both together are about 800 KB, and a
// visitor on mobile data should not pay for pages in a language they do not
// read. Pages in the other language are saved when they are visited. The
// 808 KB /images/cr-tree-atlas-logo.png was left out for the same reason.
const INSTALL_PATHS = [
  "",
  "/trees",
  "/identify",
  "/compare",
  "/manifest.webmanifest",
];

async function getInstallAssets() {
  const open = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  const paths = open.map((client) => new URL(client.url).pathname);
  const visited = LOCALES.filter((locale) =>
    paths.some((path) => path === `/${locale}` || path.startsWith(`/${locale}/`))
  );
  const assets = (visited.length > 0 ? visited : LOCALES).flatMap((locale) =>
    INSTALL_PATHS.map((path) => `/${locale}${path}`)
  );
  // The page that started this worker loaded before it, so it has to be saved
  // here too. Otherwise the first page a visitor opens would be the one page
  // missing without a connection.
  const openPages = paths.filter(
    (path) => /^\/(en|es)(\/|$)/.test(path) && !isPrivate(path)
  );
  return [...new Set([...assets, ...openPages])];
}

// Admin pages and personal API answers must never be kept on the device. Only
// the public tree and species data is useful without a connection.
function isPrivate(pathname) {
  if (/^\/(en|es)\/admin(\/|$)/.test(pathname)) return true;
  return (
    pathname.startsWith("/api/") && !/^\/api\/(trees|species)(\/|$)/.test(pathname)
  );
}

// Tree covers whose file was replaced under the same name because the old photo
// showed the wrong thing or had no known photographer. Images are served cache
// first and never refreshed, so without this a returning visitor would keep the
// old photo beside the new photographer's name. Add a path here when a photo is
// replaced without changing its file name.
const REPLACED_PHOTOS = new Set([
  "/images/trees/achotillo/featured.jpg",
  "/images/trees/bambu-gigante/featured.jpg",
  "/images/trees/camibar.jpg",
  "/images/trees/cedro-dulce/featured.jpg",
  "/images/trees/cedro-macho.jpg",
  "/images/trees/contra/featured.jpg",
  "/images/trees/flamboyan.jpg",
  "/images/trees/pochote.jpg",
  "/images/trees/pochote-de-agua.jpg",
  "/images/trees/quina/featured.jpg",
  "/images/trees/sota.jpg",
  "/images/trees/zorrillo/featured.jpg",
]);

// Removes the saved copies of those photos, both the file itself and the resized
// copies from /_next/image, and anything private that an earlier version of this
// worker kept. Everything else stays available offline.
async function dropUnwantedCopies() {
  const cache = await caches.open(DYNAMIC_CACHE);
  const requests = await cache.keys();
  await Promise.all(
    requests
      .filter((request) => {
        const url = new URL(request.url);
        const source =
          url.pathname === "/_next/image"
            ? url.searchParams.get("url")
            : url.pathname;
        return REPLACED_PHOTOS.has(source) || isPrivate(url.pathname);
      })
      .map((request) => cache.delete(request))
  );
}

// Install event - cache static assets.
//
// Each asset is cached individually. `cache.addAll()` is atomic: a single 404
// among these URLs rejects the whole promise, `waitUntil` fails, and the worker
// never installs — silently, with no offline support and nothing in the UI to
// say so. One unreachable URL should cost that one URL, not the entire feature.
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker...");
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const assets = await getInstallAssets();
      const results = await Promise.allSettled(
        assets.map((asset) => cache.add(asset))
      );

      results.forEach((result, index) => {
        if (result.status === "rejected") {
          console.warn(
            `[SW] Skipped pre-caching ${assets[index]}:`,
            result.reason
          );
        }
      });
    })
  );
  // Activate immediately
  self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener("activate", (event) => {
  console.log("[SW] Activating service worker...");
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
            .map((key) => {
              console.log("[SW] Deleting old cache:", key);
              return caches.delete(key);
            })
        );
      }),
      dropUnwantedCopies(),
    ])
  );
  // Claim all clients immediately
  self.clients.claim();
});

async function saveCopy(request, response) {
  // Only cache successful responses
  if (!response.ok) return;
  const cache = await caches.open(DYNAMIC_CACHE);
  await cache.put(request, response);
}

// The newest saved copy. DYNAMIC_CACHE is refreshed on every visit, while
// STATIC_CACHE holds the copy from the day the worker was installed. A plain
// `caches.match()` looks in STATIC_CACHE first, because it was created first,
// and so brought back the old page.
async function findSaved(request) {
  for (const name of [DYNAMIC_CACHE, STATIC_CACHE]) {
    const cache = await caches.open(name);
    const saved = await cache.match(request);
    if (saved) return saved;
  }
  return undefined;
}

const OFFLINE_TEXT = {
  en: {
    title: "You're offline",
    body: "This page is not saved on this device. Pages you have already opened still work.",
    retry: "Try again",
    trees: "Tree directory",
    home: "Home",
  },
  es: {
    title: "Sin conexión",
    body: "Esta página no está guardada en este dispositivo. Las páginas que ya abriste siguen funcionando.",
    retry: "Intentar de nuevo",
    trees: "Directorio de árboles",
    home: "Inicio",
  },
};

function offlinePage(pathname) {
  const locale = pathname.match(/^\/(en|es)(\/|$)/)?.[1] ?? "en";
  const text = locale === "es" ? OFFLINE_TEXT.es : OFFLINE_TEXT.en;
  return new Response(
    `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${text.title}</title><style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f5f5f5;color:#1a1a1a;text-align:center;padding:1rem;box-sizing:border-box}h1{color:#2d5a27}a{color:#2d5a27;display:inline-block;padding:.75rem}</style></head><body><main><span style="font-size:4rem" aria-hidden="true">🌲</span><h1>${text.title}</h1><p>${text.body}</p><p><a href="">${text.retry}</a><a href="/${locale}/trees">${text.trees}</a><a href="/${locale}">${text.home}</a></p></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

// Fetch event. Anything that can change goes to the network first, and the
// saved copy is used only when there is no connection.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // Let the browser handle private pages and data, and save nothing
  if (isPrivate(url.pathname)) {
    return;
  }

  // For HTML pages - network first, cache fallback
  if (request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          event.waitUntil(saveCopy(request, response.clone()));
          return response;
        })
        .catch(
          async () =>
            (await findSaved(request)) ||
            // The same page without its filters or search words
            (await findSaved(url.origin + url.pathname)) ||
            offlinePage(url.pathname)
        )
    );
    return;
  }

  // For images - cache first, network fallback
  if (
    request.destination === "image" ||
    url.pathname.startsWith("/images/")
  ) {
    event.respondWith(
      findSaved(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request)
          .then((response) => {
            event.waitUntil(saveCopy(request, response.clone()));
            return response;
          })
          .catch(() => {
            // Return placeholder for failed image loads
            return new Response("", { status: 404 });
          });
      })
    );
    return;
  }

  // For build files - cache first. Their names change whenever their content
  // does, so a saved copy is never out of date.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      findSaved(request).then((saved) => {
        if (saved) {
          return saved;
        }
        return fetch(request)
          .then((response) => {
            event.waitUntil(saveCopy(request, response.clone()));
            return response;
          })
          .catch(() => new Response("", { status: 404 }));
      })
    );
    return;
  }

  // For everything else (page data for link clicks, public API answers, the
  // manifest) - network first, cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        event.waitUntil(saveCopy(request, response.clone()));
        return response;
      })
      .catch(
        async () =>
          (await findSaved(request)) || new Response("", { status: 404 })
      )
  );
});

// Handle messages from the app
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
