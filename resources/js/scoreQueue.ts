import { router, usePage } from '@inertiajs/react';
import { useSyncExternalStore } from 'react';

import type { SharedProps } from '@/types';

/** A score saved on this device because it couldn't be sent. See docs/specs/offline-score-queue.md. */
export interface QueuedScore {
    /** Sent as `client_uuid`, so the server can recognise a retry of a submission it already stored. */
    id: string;
    username: string;
    location: string | null;
    machineId: number;
    machineName: string;
    score: number;
    image: Blob;
    imageName: string;
    queuedAt: number;
    /** Why the server refused it. Retrying won't help until the player does something about it. */
    error?: string;
}

interface QueueState {
    scores: QueuedScore[];
    sending: boolean;
}

const DATABASE = 'snap-score';
const STORE = 'score-queue';
const RETRY_INTERVAL_MS = 30_000;

let state: QueueState = { scores: [], sending: false };
let username: string | null = null;
let flushing: Promise<void> | null = null;
const listeners = new Set<() => void>();

function update(changes: Partial<QueueState>) {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
}

function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
    const database = await openDatabase();

    try {
        return await new Promise<T>((resolve, reject) => {
            const request = action(database.transaction(STORE, mode).objectStore(STORE));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        database.close();
    }
}

async function reload() {
    const scores = await transact<QueuedScore[]>('readonly', (store) => store.getAll());
    update({ scores: scores.sort((a, b) => a.queuedAt - b.queuedAt) });
}

async function save(score: QueuedScore) {
    await transact('readwrite', (store) => store.put(score));
    await reload();
}

async function remove(id: string) {
    await transact('readwrite', (store) => store.delete(id));
    await reload();
}

/** Loads the queue and sends it whenever there's a chance the connection is back. */
export function setUpScoreQueue() {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
        return;
    }

    router.on('navigate', (event) => {
        username = (event.detail.page.props as Partial<SharedProps>).auth?.user?.username ?? null;
        void flushScoreQueue();
    });
    window.addEventListener('online', () => void flushScoreQueue());
    // navigator.onLine stays true on a weak connection, so keep trying while anything is waiting.
    setInterval(() => {
        if (state.scores.some(waiting)) {
            void flushScoreQueue();
        }
    }, RETRY_INTERVAL_MS);

    void reload().then(flushScoreQueue);
}

export async function queueScore(score: Omit<QueuedScore, 'id' | 'queuedAt'>) {
    await save({ ...score, id: crypto.randomUUID(), queuedAt: Date.now() });
}

export async function retryQueuedScore(score: QueuedScore) {
    await save({ ...score, error: undefined });
    await flushScoreQueue();
}

export async function discardQueuedScore(score: QueuedScore) {
    await remove(score.id);
}

function waiting(score: QueuedScore) {
    return score.username === username && !score.error;
}

/** Sends waiting scores oldest first, stopping at the first one that can't get through. */
export function flushScoreQueue(): Promise<void> {
    // Cleared in `finally` on the promise rather than inside sendWaiting, which can finish before
    // this assignment when nothing is waiting.
    flushing ??= sendWaiting().finally(() => {
        flushing = null;
    });

    return flushing;
}

async function sendWaiting() {
    const scores = state.scores.filter(waiting);
    if (scores.length === 0) {
        return;
    }

    let sent = 0;
    update({ sending: true });

    try {
        for (const score of scores) {
            const outcome = await send(score);

            if (outcome === 'unreachable') {
                break;
            }

            if (outcome === 'sent') {
                await remove(score.id);
                sent++;
            } else {
                await save({ ...score, error: outcome.error });
            }
        }
    } finally {
        update({ sending: false });
    }

    if (sent > 0 && window.location.pathname === '/scores') {
        router.reload({ only: ['leaderboard', 'status'] });
    }
}

type Outcome = 'sent' | 'unreachable' | { error: string };

async function send(score: QueuedScore): Promise<Outcome> {
    const body = new FormData();
    body.append('machine_id', score.machineId.toString());
    body.append('score', score.score.toString());
    body.append('client_uuid', score.id);
    body.append('proof_image', score.image, score.imageName);

    let response: Response;
    try {
        response = await fetch('/scores', {
            method: 'POST',
            body,
            credentials: 'same-origin',
            // A successful submission redirects back to the scores page, which there's no need to download.
            redirect: 'manual',
            headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrfToken() },
        });
    } catch {
        return 'unreachable';
    }

    if (response.type === 'opaqueredirect' || response.ok) {
        return 'sent';
    }

    switch (response.status) {
        case 422:
            return { error: await validationMessage(response) };
        case 404:
            return {
                error: `${score.machineName} isn't at your current location. Switch back to ${score.location ?? 'where you played'} to send it.`,
            };
        case 403:
            return { error: 'Verify your email address to send this score.' };
        default:
            // Signed out (401), an expired CSRF token (419) or a server error: worth trying again later.
            return 'unreachable';
    }
}

async function validationMessage(response: Response) {
    try {
        const { message } = (await response.json()) as { message?: string };
        return message ?? 'The server rejected this score.';
    } catch {
        return 'The server rejected this score.';
    }
}

function xsrfToken() {
    const cookie = document.cookie.split('; ').find((entry) => entry.startsWith('XSRF-TOKEN='));
    return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : '';
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

const empty: QueueState = { scores: [], sending: false };

/** The signed-in player's queued scores. */
export function useScoreQueue() {
    const current = useSyncExternalStore(
        subscribe,
        () => state,
        () => empty,
    );
    const player = usePage<SharedProps>().props.auth.user?.username;

    return { ...current, scores: current.scores.filter((score) => score.username === player) };
}
