import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { Logo, StatusMessages } from '@/components/ui';

export default function GuestLayout({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
            <Link href="/" className="mb-8">
                <Logo className="text-4xl" />
            </Link>

            <main className="glow-pink w-full max-w-md rounded-lg border border-neon-pink bg-surface px-8 py-8">
                <h1 className="mb-6 text-center font-arcade text-xl font-bold tracking-widest text-neon-pink text-glow-pink">
                    {title}
                </h1>
                <StatusMessages />
                {children}
            </main>
        </div>
    );
}
