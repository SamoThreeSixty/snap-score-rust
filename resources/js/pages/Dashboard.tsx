import { usePage } from '@inertiajs/react';

import { PageTitle } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export default function Dashboard() {
    const { active_location: location } = usePage<SharedProps>().props;

    return (
        <AppLayout>
            <PageTitle>Dashboard</PageTitle>
            <section className="space-y-2 rounded-lg border border-slate-dark bg-surface p-6 text-dim-white">
                <p>You&apos;re logged in!</p>
                <p>
                    Playing at: <span className="font-semibold text-neon-cyan">{location ?? 'Unknown'}</span>
                </p>
            </section>
        </AppLayout>
    );
}
