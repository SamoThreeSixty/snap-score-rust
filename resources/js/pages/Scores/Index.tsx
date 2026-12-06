import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { ScoreLeaderboard, type ScoreEntry } from '@/components/scoreLeaderboard';
import { MachinePhoto, MachinePicker, type ScoreMachine } from '@/components/scoreMachine';
import { Field, fileField, InputError, PrimaryButton } from '@/components/ui';
import { compressImage, formatBytes } from '@/images';
import AppLayout from '@/layouts/AppLayout';
import {
    discardQueuedScore,
    flushScoreQueue,
    type QueuedScore,
    queueScore,
    retryQueuedScore,
    useScoreQueue,
} from '@/scoreQueue';
import type { SharedProps } from '@/types';

interface Props {
    machines: ScoreMachine[];
    machine_id: number | null;
    leaderboard: ScoreEntry[] | null;
}

export default function Index({ machines, machine_id: machineId, leaderboard }: Props) {
    const {
        props: { active_location: location },
        url,
    } = usePage<SharedProps>();
    const machine = machines.find((candidate) => candidate.id === machineId);
    const query = new URLSearchParams(url.split('?')[1]?.split('#')[0]);
    const showDetails = machine != null && query.get('machine') === String(machine.id);
    const [submissionMachine, setSubmissionMachine] = useState<number | null>(null);
    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        if (leaderboard !== null) return;

        const refresh = () => router.reload({ only: ['leaderboard'] });
        window.addEventListener('online', refresh);
        return () => window.removeEventListener('online', refresh);
    }, [leaderboard]);

    function focusMachine() {
        if (!window.matchMedia('(min-width: 64rem)').matches) {
            window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
        }
    }

    function focusPicker() {
        window.requestAnimationFrame(() => document.getElementById('machine-search')?.focus({ preventScroll: true }));
    }

    function openOffline(machine: ScoreMachine) {
        router.push<Props & SharedProps>({
            url: `/scores?machine=${machine.id}`,
            props: (current) => ({
                ...current,
                machine_id: machine.id,
                // Scores from the previously selected machine cannot stand in for this cabinet.
                leaderboard: current.machine_id === machine.id ? current.leaderboard : null,
            }),
            preserveState: true,
            onSuccess: focusMachine,
        });
    }

    return (
        <AppLayout compact>
            <Head title={showDetails ? `${machine.name} scores` : 'Scores'} />
            <h1 className="sr-only">Scores</h1>
            <QueuedScores />
            <div className="grid min-w-0 gap-7 lg:grid-cols-[minmax(18rem,23rem)_minmax(0,1fr)] lg:items-start xl:gap-10">
                <aside className={`min-w-0 lg:sticky lg:top-6 ${showDetails ? 'hidden lg:block' : ''}`}>
                    <MachinePicker
                        machines={machines}
                        selectedId={machineId}
                        location={location}
                        onSelect={focusMachine}
                        onUnavailable={openOffline}
                    />
                </aside>

                {machine && (
                    <div className={`min-w-0 space-y-4 sm:space-y-5 ${showDetails ? '' : 'hidden lg:block'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link
                                href="/scores"
                                preserveState
                                onSuccess={focusPicker}
                                onNetworkError={() => {
                                    router.push({ url: '/scores', preserveState: true, onSuccess: focusPicker });
                                    return false;
                                }}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-white hover:text-neon-cyan focus-visible:outline-2 focus-visible:outline-neon-cyan lg:hidden"
                            >
                                <svg
                                    aria-hidden
                                    className="size-4"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.75"
                                >
                                    <path d="m10 3-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                Machines
                            </Link>
                            <button
                                type="button"
                                aria-controls="submit-score"
                                aria-expanded={submissionMachine === machine.id}
                                onClick={() =>
                                    setSubmissionMachine(submissionMachine === machine.id ? null : machine.id)
                                }
                                className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-neon-pink px-3.5 text-sm font-bold text-void transition-colors hover:bg-pink-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-pink"
                            >
                                <span aria-hidden>+</span> Add score
                            </button>
                        </div>

                        <section className="grid min-h-32 grid-cols-[minmax(0,1fr)_5.5rem] items-stretch gap-2 rounded-2xl border border-amber-200/25 bg-[linear-gradient(115deg,#2a231b,#141624_70%)] p-2.5 min-[360px]:grid-cols-[minmax(0,1fr)_7rem] sm:min-h-44 sm:grid-cols-[minmax(0,1fr)_11rem] sm:gap-4 sm:p-3.5 xl:grid-cols-[minmax(0,1fr)_14rem]">
                            <div className="min-w-0 self-center px-1.5 py-1 sm:px-3">
                                {location && (
                                    <p className="text-xs font-semibold wrap-break-word text-amber-200 sm:text-sm">
                                        {location}
                                    </p>
                                )}
                                <h2
                                    tabIndex={-1}
                                    ref={heading}
                                    className="mt-1 font-score-display text-[2.6rem] leading-[0.95] font-bold wrap-break-word text-white outline-none min-[360px]:text-5xl sm:text-6xl"
                                >
                                    {machine.name}
                                </h2>
                                <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">All-time leaderboard</p>
                            </div>
                            <MachinePhoto machine={machine} eager className="max-h-48 min-h-26 rounded-xl" />
                        </section>

                        <ScoreSubmission key={machine.id} machine={machine} open={submissionMachine === machine.id} />
                        {leaderboard === null ? (
                            <section
                                className="rounded-2xl border border-slate-dark bg-surface p-5"
                                aria-labelledby="offline-leaderboard"
                            >
                                <h3
                                    id="offline-leaderboard"
                                    className="font-score-display text-3xl leading-none font-bold"
                                >
                                    Leaderboard
                                </h3>
                                <p className="mt-2 text-sm text-slate-300">
                                    Connect to load these scores. You can still add a score to upload later.
                                </p>
                            </section>
                        ) : (
                            <ScoreLeaderboard rows={leaderboard} />
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

function ScoreSubmission({ machine, open }: { machine: ScoreMachine; open: boolean }) {
    const { auth, active_location: location } = usePage<SharedProps>().props;
    const [fileInputKey, setFileInputKey] = useState(0);
    const [compressing, setCompressing] = useState(false);
    const [savedForLater, setSavedForLater] = useState(false);
    const selection = useRef(0);
    const form = useForm<{ machine_id: string; score: string; proof_image: File | null }>({
        machine_id: String(machine.id),
        score: '',
        proof_image: null,
    });
    const preview = usePreview(form.data.proof_image);

    useEffect(() => {
        if (open) document.getElementById('score')?.focus();
    }, [open]);

    async function selectImage(file: File | undefined) {
        const current = ++selection.current;
        form.setData('proof_image', null);

        setCompressing(Boolean(file));
        if (!file) return;

        const image = await compressImage(file);

        // A newer pick replaced this one while it was compressing.
        if (current === selection.current) {
            setCompressing(false);
            form.setData('proof_image', image);
        }
    }

    function resetForm() {
        selection.current += 1;
        setCompressing(false);
        form.setData((data) => ({ ...data, score: '', proof_image: null }));
        setFileInputKey((key) => key + 1);
    }

    function submit(event: SubmitEvent) {
        event.preventDefault();
        setSavedForLater(false);

        if (!navigator.onLine) {
            void saveForLater();
            return;
        }

        form.post('/scores', {
            preserveScroll: true,
            onSuccess: resetForm,
            onNetworkError: () => {
                void saveForLater();
                return false;
            },
        });
    }

    // The server can't check the form while there's no connection, so catch what we can here.
    async function saveForLater() {
        const { score, proof_image: image } = form.data;
        const value = Number(score);
        const errors: Partial<Record<keyof typeof form.data, string>> = {};

        if (score === '' || !Number.isInteger(value) || value < 0 || value > 999_999_999) {
            errors.score = 'Enter a whole number from 0 to 999,999,999.';
        }
        if (!image) {
            errors.proof_image = 'Add a photo of your score.';
        }

        form.clearErrors();
        if (!image || Object.keys(errors).length > 0) {
            form.setError(errors);
            return;
        }

        await queueScore({
            username: auth.user?.username ?? '',
            location,
            machineId: machine.id,
            machineName: machine.name,
            score: value,
            image,
            imageName: image.name,
        });
        resetForm();
        setSavedForLater(true);
    }

    return (
        <section
            hidden={!open}
            id="submit-score"
            aria-labelledby="submit-score-heading"
            className="space-y-3 rounded-xl border border-slate-dark bg-surface p-4"
        >
            <h3 id="submit-score-heading" className="font-score-display text-3xl leading-none font-bold">
                Submit score
            </h3>
            <form onSubmit={submit} className="grid items-start gap-3 sm:grid-cols-2">
                <Field
                    label="Score"
                    name="score"
                    type="number"
                    min="0"
                    max="999999999"
                    step="1"
                    inputMode="numeric"
                    required
                    value={form.data.score}
                    onChange={(event) => form.setData('score', event.target.value)}
                    error={form.errors.score}
                />
                <div>
                    <label htmlFor="proof_image" className="mb-1 block text-sm font-medium text-slate-300">
                        Proof image
                    </label>
                    <input
                        key={fileInputKey}
                        id="proof_image"
                        type="file"
                        accept="image/*"
                        onChange={(event) => void selectImage(event.target.files?.[0])}
                        className={fileField}
                    />
                    <InputError message={form.errors.proof_image} />
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <PrimaryButton disabled={form.processing || compressing}>
                        {compressing ? 'Preparing…' : 'Submit score'}
                    </PrimaryButton>
                    <InputError message={form.errors.machine_id} />
                </div>
            </form>

            {savedForLater && (
                <p role="status" className="text-sm text-neon-yellow">
                    No signal, so your score is saved on this device. It will upload automatically once you're back
                    online.
                </p>
            )}

            {preview && (
                <figure className="max-w-xs overflow-hidden rounded-lg border border-neon-cyan/50 bg-void/80">
                    <img src={preview} alt="Proof preview" className="h-40 w-full object-cover" />
                    <figcaption className="px-3 py-2 text-xs text-slate-300">
                        Proof preview · {formatBytes(form.data.proof_image?.size ?? 0)}
                    </figcaption>
                </figure>
            )}
        </section>
    );
}

function QueuedScores() {
    const { scores, sending } = useScoreQueue();

    if (scores.length === 0) {
        return null;
    }

    return (
        <details className="rounded-xl border border-neon-yellow/50 bg-surface p-3.5">
            <summary className="cursor-pointer text-sm font-semibold text-neon-yellow">
                {scores.length === 1 ? '1 score waiting to upload' : `${scores.length} scores waiting to upload`}
            </summary>
            <div className="my-3 flex justify-end">
                <button
                    type="button"
                    onClick={() => void flushScoreQueue()}
                    disabled={sending}
                    className="rounded-full border border-neon-cyan/70 px-3 py-1 text-xs text-neon-cyan hover:text-white disabled:opacity-50"
                >
                    {sending ? 'Sending…' : 'Send now'}
                </button>
            </div>
            <ul className="space-y-3">
                {scores.map((score) => (
                    <QueuedScoreRow key={score.id} score={score} />
                ))}
            </ul>
        </details>
    );
}

function QueuedScoreRow({ score }: { score: QueuedScore }) {
    const preview = usePreview(score.image);
    const action = 'rounded-full border px-3 py-1 text-xs hover:text-white';

    return (
        <li className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-dark p-3 text-sm">
            {preview && <img src={preview} alt="" className="h-12 w-12 rounded object-cover" />}
            <div className="min-w-0 flex-1">
                <p>
                    <span className="font-semibold text-neon-yellow">{score.score.toLocaleString('en-US')}</span> on{' '}
                    {score.machineName}
                </p>
                <p className={score.error ? 'text-hot-red' : 'text-dim-white'}>
                    {score.error ?? `Saved ${new Date(score.queuedAt).toLocaleString()} · waiting for signal`}
                </p>
            </div>
            <div className="flex gap-2">
                {score.error && (
                    <button
                        type="button"
                        onClick={() => void retryQueuedScore(score)}
                        className={`${action} border-neon-cyan/70 text-neon-cyan`}
                    >
                        Retry
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => {
                        if (window.confirm('Discard this score? It hasn’t been uploaded.')) {
                            void discardQueuedScore(score);
                        }
                    }}
                    className={`${action} border-slate-dark text-dim-white`}
                >
                    Discard
                </button>
            </div>
        </li>
    );
}

function usePreview(file: Blob | null) {
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!file) {
            setPreview(null);
            return undefined;
        }

        const url = URL.createObjectURL(file);
        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    return preview;
}
