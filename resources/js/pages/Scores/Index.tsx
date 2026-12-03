import { Link, router, useForm, usePage } from '@inertiajs/react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { Field, field, fileField, InputError, PageTitle, PrimaryButton } from '@/components/ui';
import { compressImage, formatBytes } from '@/images';
import AppLayout from '@/layouts/AppLayout';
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

    function submit(event: SubmitEvent) {
        event.preventDefault();

        form.post('/scores', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData((data) => ({ ...data, score: '', proof_image: null }));
                setFileInputKey((key) => key + 1);
            },
        });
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

                {preview && (
                    <figure className="mt-4 max-w-xs overflow-hidden rounded-lg border border-neon-cyan/50 bg-void/80">
                        <img src={preview} alt="Proof preview" className="h-40 w-full object-cover" />
                        <figcaption className="px-3 py-2 text-xs text-dim-white">
                            Proof preview · {formatBytes(form.data.proof_image?.size ?? 0)}
                        </figcaption>
                    </figure>
                )}
            </section>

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

function usePreview(file: File | null) {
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
