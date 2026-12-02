import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import Header from '@/components/Header';
import { type Accent, accents, StatusMessages } from '@/components/ui';

export type AdminTab = 'overview' | 'locations' | 'machines' | 'scores' | 'manufacturers';

const tabs: { id: AdminTab; label: string; href: string; accent: Accent }[] = [
    { id: 'overview', label: 'Overview', href: '/admin', accent: 'pink' },
    { id: 'locations', label: 'Locations', href: '/admin?tab=locations', accent: 'cyan' },
    { id: 'machines', label: 'Machines', href: '/admin?tab=machines', accent: 'yellow' },
    { id: 'scores', label: 'Score Approvals', href: '/admin/scores', accent: 'yellow' },
    { id: 'manufacturers', label: 'Manufacturers', href: '/admin/manufacturers', accent: 'pink' },
];

export default function AdminLayout({ tab, children }: { tab?: AdminTab; children: ReactNode }) {
    const links = tabs.map(({ id, label, href, accent }) => (
        <Link
            key={id}
            href={href}
            aria-current={id === tab ? 'page' : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${
                id === tab ? accents[accent].solid : 'bg-void text-dim-white'
            }`}
        >
            {label}
        </Link>
    ));

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(255,45,120,0.12),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(0,245,255,0.1),transparent_30%)]">
            <Header tagline="AUTHORIZED DATA CONTROL" menu={[{ href: '/dashboard', label: 'User App' }]} />

            <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:pb-8 lg:px-8">
                <StatusMessages />
                {tab && (
                    <nav className="mb-6 hidden gap-2 overflow-x-auto rounded-xl border border-slate-dark bg-surface p-2 sm:flex">
                        {links}
                    </nav>
                )}
                {children}
            </main>

            {tab && (
                <nav className="fixed inset-x-0 bottom-0 z-30 flex gap-2 overflow-x-auto border-t border-slate-dark bg-surface/95 p-2 backdrop-blur sm:hidden">
                    {links}
                </nav>
            )}
        </div>
    );
}
