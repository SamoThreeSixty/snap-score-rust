import { Link, usePage } from '@inertiajs/react';

import Header from '@/components/Header';
import { PageTitle, StatusMessages } from '@/components/ui';
import type { SharedProps } from '@/types';

interface Props {
    locations: {
        id: number;
        name: string;
        address: string | null;
        image_url: string | null;
        machines_count: number;
    }[];
}

export default function Select({ locations }: Props) {
    const { auth } = usePage<SharedProps>().props;

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(0,245,255,0.16),transparent_40%),radial-gradient(circle_at_bottom,rgba(255,45,120,0.16),transparent_45%)]">
            <Header
                tagline="SESSION CHECKPOINT"
                menu={auth.user?.is_admin ? [{ href: '/admin', label: 'Admin Panel' }] : []}
            />
            <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 sm:p-6 lg:p-8">
                <section className="w-full max-w-6xl rounded-2xl border border-neon-cyan/60 bg-surface/95 p-6 shadow-[0_0_45px_rgba(0,245,255,0.25)] md:p-8">
                    <StatusMessages />
                    <PageTitle>CHOOSE YOUR LOCATION</PageTitle>
                    <p className="mt-2 mb-6 text-sm text-dim-white">
                        Pick where you are playing right now. This will set your in-session leaderboard and score
                        context.
                    </p>

                    {locations.length === 0 ? (
                        <p className="rounded-lg border border-neon-yellow/60 bg-neon-yellow/10 p-4 text-sm text-neon-yellow">
                            No locations are registered yet. Add a location before continuing.
                        </p>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {locations.map((location) => (
                                <Link
                                    key={location.id}
                                    href={`/locations/select/${location.id}`}
                                    method="post"
                                    as="button"
                                    className="group overflow-hidden rounded-xl border border-slate-dark bg-void text-left transition duration-200 hover:border-neon-cyan/80 hover:shadow-[0_0_28px_rgba(0,245,255,0.25)] focus:ring-2 focus:ring-neon-cyan/70 focus:outline-none"
                                >
                                    {location.image_url ? (
                                        <img
                                            src={location.image_url}
                                            alt={location.name}
                                            className="h-44 w-full object-cover"
                                        />
                                    ) : (
                                        <span className="flex h-44 w-full items-center justify-center bg-slate-dark font-arcade text-sm tracking-[0.2em] text-neon-cyan text-glow-cyan">
                                            {location.name.slice(0, 3).toUpperCase()}
                                        </span>
                                    )}
                                    <span className="block space-y-2 p-4">
                                        <span className="flex items-start justify-between gap-3">
                                            <span>
                                                <span className="block font-arcade text-sm tracking-wider">
                                                    {location.name}
                                                </span>
                                                <span className="mt-1 block text-xs text-dim-white">
                                                    {location.address ?? 'Address not set'}
                                                </span>
                                            </span>
                                            <span className="font-arcade text-xs tracking-[0.18em] text-neon-cyan group-hover:text-white">
                                                ENTER
                                            </span>
                                        </span>
                                        <span className="inline-flex rounded-full border border-neon-pink/60 bg-neon-pink/10 px-2 py-1 text-xs text-neon-pink">
                                            {location.machines_count}{' '}
                                            {location.machines_count === 1 ? 'machine' : 'machines'}
                                        </span>
                                    </span>
                                </Link>
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
