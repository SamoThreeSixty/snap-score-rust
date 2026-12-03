import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { setUpOffline } from '@/offline';
import { setUpScoreQueue } from '@/scoreQueue';

setUpOffline();
setUpScoreQueue();

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#00F5FF',
    },
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
