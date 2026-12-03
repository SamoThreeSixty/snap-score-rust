import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import Header from '@/components/Header';
import { OfflineBanner, StatusMessages } from '@/components/ui';
import type { SharedProps } from '@/types';

const adminMenu = [
    { href: '/admin', label: 'Admin Panel' },
    { href: '/admin/scores', label: 'Score Approvals' },
];

export default function AppLayout({ children }: { children: ReactNode }) {
    const { auth, active_location: location } = usePage<SharedProps>().props;

    return (
        <div className="min-h-screen">
            <Header
                nav={[
                    { href: '/dashboard', label: 'Dashboard' },
                    { href: '/scores', label: 'Scores' },
                ]}
                menu={[...(auth.user?.is_admin ? adminMenu : []), { href: '/profile', label: 'Profile' }]}
                aside={
                    location && (
                        <Link
                            href="/locations/select"
                            className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/70 bg-neon-cyan/10 px-3 py-1 text-xs text-neon-cyan hover:text-white"
                        >
                            {location} <span className="text-dim-white">Change</span>
                        </Link>
                    )
                }
            />
            <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
                <OfflineBanner />
                <StatusMessages />
                {children}
            </main>
        </div>
    );
}
