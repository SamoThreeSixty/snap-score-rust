import { Link, router, useForm, usePage } from '@inertiajs/react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { Field, field, fileField, InputError, PageTitle, PrimaryButton } from '@/components/ui';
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
    machines: { id: number; name: string }[];
    machine_id: number | null;
    leaderboard: {
        id: number;
        username: string;
        score: number;
        validated: boolean;
        proof_url: string | null;
        submitted_at: string;
    }[];
}

export default function Index({ machines, machine_id: machineId, leaderboard }: Props) {
    const { auth, active_location: location } = usePage<SharedProps>().props;
    const [fileInputKey, setFileInputKey] = useState(0);
    const [compressing, setCompressing] = useState(false);
    const [savedForLater, setSavedForLater] = useState(false);
    const selection = useRef(0);
    const form = useForm<{ machine_id: string; score: string; proof_image: File | null }>({
        machine_id: machineId?.toString() ?? '',
        score: '',
        proof_image: null,
    });
    const preview = usePreview(form.data.proof_image);

    function selectMachine(id: string) {
        form.setData('machine_id', id);

        if (id !== '') {
            router.get(
                '/scores',
                { machine: id },
                { only: ['machine_id', 'leaderboard'], preserveState: true, preserveScroll: true, replace: true },
            );
        }
    }

    async function selectImage(file: File | undefined) {
        const current = ++selection.current;
        form.setData('proof_image', null);

        if (!file) {
            return;
        }

        setCompressing(true);
        const image = await compressImage(file);

        // A newer pick replaced this one while it was compressing.
        if (current === selection.current) {
            setCompressing(false);
            form.setData('proof_image', image);
        }
    }

    function resetForm() {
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
        const { machine_id: id, score, proof_image: image } = form.data;
        const value = Number(score);
        const machine = machines.find((candidate) => candidate.id.toString() === id);
        const errors: Partial<Record<keyof typeof form.data, string>> = {};

        if (!machine) {
            errors.machine_id = 'Select a machine.';
        }
        if (score === '' || !Number.isInteger(value) || value < 0 || value > 999_999_999) {
            errors.score = 'Enter a whole number from 0 to 999,999,999.';
        }
        if (!image) {
            errors.proof_image = 'Add a photo of your score.';
        }

        form.clearErrors();
        if (!machine || !image || Object.keys(errors).length > 0) {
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
        <AppLayout>
            <div className="space-y-1 text-sm text-dim-white">
                <PageTitle>SUBMIT SCORE</PageTitle>
                <p>
                    Logged in as <span className="font-semibold text-neon-cyan">{auth.user?.username}</span>.
                </p>
                <p>
                    Current location: <span className="font-semibold text-neon-cyan">{location ?? 'Unknown'}</span>
                    <Link href="/locations/select" className="ml-2 text-neon-pink hover:text-white">
                        Change
                    </Link>
                </p>
            </div>

            <section className="rounded-lg border border-slate-dark bg-surface p-6">
                <form onSubmit={submit} className="grid items-start gap-4 md:grid-cols-4">
                    <div>
                        <label htmlFor="machine_id" className="mb-1 block text-sm font-medium text-dim-white">
                            Machine
                        </label>
                        <select
                            id="machine_id"
                            value={form.data.machine_id}
                            onChange={(event) => selectMachine(event.target.value)}
                            className={field}
                        >
                            <option value="">Select a machine</option>
                            {machines.map((machine) => (
                                <option key={machine.id} value={machine.id}>
                                    {machine.name}
                                </option>
                            ))}
                        </select>
                        <InputError message={form.errors.machine_id} />
                    </div>
                    <Field
                        label="Score"
                        name="score"
                        type="number"
                        min="0"
                        max="999999999"
                        step="1"
                        value={form.data.score}
                        onChange={(event) => form.setData('score', event.target.value)}
                        error={form.errors.score}
                    />
                    <div>
                        <label htmlFor="proof_image" className="mb-1 block text-sm font-medium text-dim-white">
                            Proof Image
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
                    <PrimaryButton className="w-full md:mt-6" disabled={form.processing || compressing}>
                        {compressing ? 'Preparing…' : 'Add Score'}
                    </PrimaryButton>
                </form>

                {savedForLater && (
                    <p role="status" className="mt-4 text-sm text-neon-yellow">
                        No signal, so your score is saved on this device. It will upload automatically once you're back
                        online.
                    </p>
                )}

                {preview && (
                    <figure className="mt-4 max-w-xs overflow-hidden rounded-lg border border-neon-cyan/50 bg-void/80">
                        <img src={preview} alt="Proof preview" className="h-40 w-full object-cover" />
                        <figcaption className="px-3 py-2 text-xs text-dim-white">
                            Proof preview · {formatBytes(form.data.proof_image?.size ?? 0)}
                        </figcaption>
                    </figure>
                )}
            </section>

            <QueuedScores />

            <section className="rounded-lg border border-slate-dark bg-surface p-6">
                <h2 className="mb-4 font-arcade text-base font-bold tracking-wider text-neon-cyan text-glow-cyan">
                    MACHINE LEADERBOARD
                </h2>
                {form.data.machine_id === '' ? (
                    <p className="text-sm text-dim-white">Select a machine to view scores.</p>
                ) : leaderboard.length === 0 ? (
                    <p className="text-sm text-dim-white">No scores submitted yet for this machine.</p>
                ) : (
                    <Leaderboard rows={leaderboard} />
                )}
            </section>
        </AppLayout>
    );
}

function QueuedScores() {
    const { scores, sending } = useScoreQueue();

    if (scores.length === 0) {
        return null;
    }

    return (
        <section className="rounded-lg border border-neon-yellow/50 bg-surface p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-arcade text-base font-bold tracking-wider text-neon-yellow">WAITING TO UPLOAD</h2>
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
        </section>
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

function Leaderboard({ rows }: { rows: Props['leaderboard'] }) {
    return (
        <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
                <thead>
                    <tr className="border-b border-slate-dark text-left text-dim-white">
                        <th className="py-2 pr-4">Rank</th>
                        <th className="py-2 pr-4">Tag</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2">Submitted</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, index) => (
                        <tr key={row.id} className="border-b border-slate-dark/70">
                            <td className="py-2 pr-4 font-semibold">#{index + 1}</td>
                            <td className="py-2 pr-4 font-mono">{row.username}</td>
                            <td className="py-2 pr-4 font-semibold text-neon-yellow">
                                {row.score.toLocaleString('en-US')}
                            </td>
                            <td className="py-2 pr-4 whitespace-nowrap">
                                <span
                                    className={`inline-flex rounded-full border px-2 py-1 text-xs ${
                                        row.validated
                                            ? 'border-neon-cyan/70 bg-neon-cyan/10 text-neon-cyan'
                                            : 'border-neon-yellow/70 bg-neon-yellow/10 text-neon-yellow'
                                    }`}
                                >
                                    {row.validated ? 'Validated' : 'Pending'}
                                </span>
                                {row.proof_url && (
                                    <a
                                        href={row.proof_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-2 inline-flex rounded-full border border-slate-dark px-2 py-1 text-xs text-dim-white hover:text-white"
                                    >
                                        Proof
                                    </a>
                                )}
                            </td>
                            <td className="py-2 whitespace-nowrap text-dim-white">{row.submitted_at}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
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
