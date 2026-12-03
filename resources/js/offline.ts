import { router } from '@inertiajs/react';
import { useSyncExternalStore } from 'react';

let unreachable = false;
const listeners = new Set<() => void>();

function setUnreachable(value: boolean) {
    if (unreachable !== value) {
        unreachable = value;
        listeners.forEach((listener) => listener());
    }
}

/**
 * Registers public/sw.js and tracks whether the server can be reached. See docs/specs/offline-pwa.md.
 */
export function setUpOffline() {
    if (typeof window === 'undefined') {
        return;
    }

    // navigator.onLine stays true on a weak or captive connection, so a failed visit counts as offline
    // too, until the next page arrives.
    router.on('networkError', () => setUnreachable(true));
    router.on('navigate', () => setUnreachable(false));

    if (!('serviceWorker' in navigator)) {
        return;
    }

    if (import.meta.env.DEV) {
        // A worker left over from a production build would serve stale pages over the dev server.
        void navigator.serviceWorker
            .getRegistrations()
            .then((registrations) => registrations.forEach((registration) => void registration.unregister()));
        return;
    }

    // Keyed by the Inertia asset version, so each deploy installs a new worker that precaches the new
    // build and drops the old one's caches.
    let registered: string | undefined;

    router.on('navigate', (event) => {
        const version = event.detail.page.version ?? '';
        if (version === registered) {
            return;
        }

        registered = version;
        void navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(version)}`, { updateViaCache: 'none' });
    });
}

function subscribe(onChange: () => void) {
    listeners.add(onChange);
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);

    return () => {
        listeners.delete(onChange);
        window.removeEventListener('online', onChange);
        window.removeEventListener('offline', onChange);
    };
}

export function useOffline() {
    return useSyncExternalStore(
        subscribe,
        () => !navigator.onLine || unreachable,
        () => false,
    );
}
