// Snap Score service worker: lets the app open and show the last-seen data with no signal.
// See docs/specs/offline-pwa.md for the design. The page registers this as /sw.js?v=<Inertia
// asset version>, so every deploy installs a fresh worker and drops caches from the old build.

const VERSION = new URL(self.location.href).searchParams.get('v') ?? 'dev';
const ASSETS = `assets-${VERSION}`;
// HTML documents and Inertia's JSON share URLs, so they live in separate caches.
const DOCUMENTS = `documents-${VERSION}`;
const PAGE_DATA = `page-data-${VERSION}`;
const IMAGES = 'images';
const FONTS = 'fonts';
const OFFLINE_URL = '/offline.html';
const NETWORK_TIMEOUT_MS = 5000;
const MAX_IMAGES = 80;

// Paths whose responses must never be stored: one-time tokens in the URL, or flows that only make
// sense online.
const NEVER_CACHE = [/^\/verify-email\//, /^\/reset-password\//, /^\/confirm-password/, /^\/auth\//, /^\/up$/];
// Requests that change who is signed in, after which every cached page belongs to someone else.
const SESSION_CHANGES = ['/login', '/logout', '/register'];
// Social login signs the user in on a GET, when the provider sends them back.
const SOCIAL_CALLBACK = /^\/auth\/[^/]+\/callback$/;

self.addEventListener('install', (event) => {
    event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => !keep(key)).map((key) => caches.delete(key))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    if (url.origin === self.location.origin) {
        const changesSession =
            request.method === 'GET' ? SOCIAL_CALLBACK.test(url.pathname) : SESSION_CHANGES.includes(url.pathname);

        if (changesSession) {
            event.waitUntil(Promise.all([caches.delete(DOCUMENTS), caches.delete(PAGE_DATA)]));
        }
    }

    if (request.method !== 'GET') {
        return;
    }

    if (url.origin === 'https://fonts.bunny.net') {
        event.respondWith(cacheFirst(request, FONTS));
        return;
    }

    if (url.origin !== self.location.origin || NEVER_CACHE.some((pattern) => pattern.test(url.pathname))) {
        return;
    }

    if (url.pathname.startsWith('/build/')) {
        event.respondWith(cacheFirst(request, ASSETS));
    } else if (request.mode === 'navigate') {
        event.respondWith(page(event, DOCUMENTS, savedDocument, () => caches.match(OFFLINE_URL)));
    } else if (request.headers.get('X-Inertia') === 'true') {
        // Partial reloads ask for a subset of props, so their responses can't stand in for a full page.
        if (request.headers.has('X-Inertia-Partial-Component')) {
            return;
        }
        event.respondWith(page(event, PAGE_DATA, savedPageData, () => Response.error()));
    } else if (request.destination === 'image') {
        event.respondWith(cacheFirst(request, IMAGES, MAX_IMAGES));
    }
});

function keep(key) {
    return [ASSETS, DOCUMENTS, PAGE_DATA, IMAGES, FONTS].includes(key);
}

async function precache() {
    const cache = await caches.open(ASSETS);
    const files = new Set([OFFLINE_URL, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']);

    try {
        const manifest = await (await fetch('/build/manifest.json', { cache: 'no-store' })).json();
        for (const chunk of Object.values(manifest)) {
            for (const file of [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]) {
                files.add(`/build/${file}`);
            }
        }
    } catch {
        // No production build (the Vite dev server is serving assets): precache the basics only.
    }

    await cache.addAll([...files]);
}

// Network first, so pages are fresh whenever there's signal. A slow connection falls back to the
// saved copy after a few seconds, and the network response still updates the cache when it lands.
async function page(event, name, saved, fallback) {
    const cache = await caches.open(name);
    const key = event.request.url;
    const network = fetch(event.request).then(async (response) => {
        if (cacheable(response)) {
            await cache.put(key, response.clone());
        }
        return response;
    });
    event.waitUntil(network.catch(() => {}));

    const cached = await saved(key);
    if (!cached) {
        return network.catch(fallback);
    }

    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
    return Promise.race([network.catch(() => cached), timeout]);
}

// A page opened by a full load is saved as HTML, and one reached through an Inertia link as JSON.
// Each can be rebuilt from the other, so either way of visiting a page makes it work offline.
const PAGE_JSON = /(<script data-page="app" type="application\/json">)([\s\S]*?)(<\/script>)/;

async function savedDocument(url) {
    const documents = await caches.open(DOCUMENTS);
    const document = await documents.match(url, { ignoreVary: true });
    if (document) {
        return document;
    }

    const data = await (await caches.open(PAGE_DATA)).match(url, { ignoreVary: true });
    const [shell] = await documents.keys();
    if (!data || !shell) {
        return undefined;
    }

    // Any saved document is the same app shell, so swap in this page's data.
    const html = await (await documents.match(shell)).text();
    const json = JSON.stringify(await data.json()).replace(/</g, '\\u003c');
    return new Response(
        html.replace(PAGE_JSON, (_, open, __, close) => open + json + close),
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
}

async function savedPageData(url) {
    const data = await (await caches.open(PAGE_DATA)).match(url, { ignoreVary: true });
    if (data) {
        return data;
    }

    const document = await (await caches.open(DOCUMENTS)).match(url, { ignoreVary: true });
    const json = document && (await document.text()).match(PAGE_JSON)?.[2];
    return json
        ? new Response(json, {
              headers: { 'Content-Type': 'application/json', 'X-Inertia': 'true', Vary: 'X-Inertia' },
          })
        : undefined;
}

// Only keep complete, final pages: a redirect (to the login page after the session expires, say)
// would otherwise be saved under the URL that was asked for.
function cacheable(response) {
    return response.ok && !response.redirected && !/no-store/.test(response.headers.get('Cache-Control') ?? '');
}

async function cacheFirst(request, name, limit) {
    const cache = await caches.open(name);
    const cached = await caches.match(request);
    if (cached) {
        return cached;
    }

    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
        await cache.put(request, response.clone());
        if (limit) {
            await trim(cache, limit);
        }
    }
    return response;
}

async function trim(cache, limit) {
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map((key) => cache.delete(key)));
}
