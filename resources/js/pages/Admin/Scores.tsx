import { Link } from '@inertiajs/react';

import { outlineButton, PageTitle } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';

interface Props {
    scores: {
        id: number;
        username: string;
        location: string | null;
        machine: string;
        score: number;
        proof_url: string | null;
        submitted_at: string;
    }[];
}

export default function Scores({ scores }: Props) {
    return (
        <AdminLayout tab="scores">
            <div className="space-y-6">
                <div>
                    <PageTitle>ADMIN SCORE APPROVALS</PageTitle>
                    <p className="mt-2 text-sm text-dim-white">
                        Approve new score submissions that are currently pending validation.
                    </p>
                </div>

                <section className="rounded-xl border border-slate-dark bg-surface p-5">
                    <h2 className="mb-4 font-arcade text-sm tracking-[0.2em] uppercase">
                        Pending Scores ({scores.length})
                    </h2>
                    {scores.length === 0 ? (
                        <p className="text-sm text-dim-white">No scores are waiting for approval.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead>
                                    <tr className="border-b border-slate-dark text-left text-dim-white">
                                        <th className="py-2 pr-4">Tag</th>
                                        <th className="py-2 pr-4">Location</th>
                                        <th className="py-2 pr-4">Machine</th>
                                        <th className="py-2 pr-4">Score</th>
                                        <th className="py-2 pr-4">Proof</th>
                                        <th className="py-2 pr-4">Submitted</th>
                                        <th className="py-2">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {scores.map((score) => (
                                        <tr key={score.id} className="border-b border-slate-dark/70">
                                            <td className="py-2 pr-4 font-mono">{score.username}</td>
                                            <td className="py-2 pr-4">{score.location ?? 'Unknown Location'}</td>
                                            <td className="py-2 pr-4">{score.machine}</td>
                                            <td className="py-2 pr-4 font-semibold text-neon-yellow">
                                                {score.score.toLocaleString('en-US')}
                                            </td>
                                            <td className="py-2 pr-4">
                                                {score.proof_url ? (
                                                    <a
                                                        href={score.proof_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-neon-cyan hover:underline"
                                                    >
                                                        View
                                                    </a>
                                                ) : (
                                                    <span className="text-xs text-hot-red">Missing</span>
                                                )}
                                            </td>
                                            <td className="py-2 pr-4 whitespace-nowrap text-dim-white">
                                                {score.submitted_at}
                                            </td>
                                            <td className="py-2">
                                                <Link
                                                    href={`/admin/scores/${score.id}/approval`}
                                                    method="post"
                                                    as="button"
                                                    preserveScroll
                                                    className={outlineButton('cyan')}
                                                >
                                                    Approve
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}
