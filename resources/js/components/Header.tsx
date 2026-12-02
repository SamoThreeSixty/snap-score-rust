import { Link, usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Logo } from '@/components/ui';
import type { SharedProps } from '@/types';

export interface NavItem {
    href: string;
    label: string;
}

interface Props {
    tagline?: string;
    nav?: NavItem[];
    menu: NavItem[];
    aside?: ReactNode;
}

/** The top bar shared by every signed-in layout: links on the left, the user's menu on the right. */
export default function Header({ tagline, nav = [], menu, aside }: Props) {
    const { props, url } = usePage<SharedProps>();
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const user = props.auth.user;
    const path = url.split('?')[0];

    useEffect(() => {
        const closeOutside = (event: MouseEvent) => {
            if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', closeOutside);

        return () => document.removeEventListener('mousedown', closeOutside);
    }, []);

    const item = 'block w-full px-4 py-2 text-start text-sm text-dim-white hover:bg-slate-dark hover:text-white';

    const menuItems = (
        <>
            {menu.map(({ href, label }) => (
                <Link key={href} href={href} className={item}>
                    {label}
                </Link>
            ))}
            <Link href="/logout" method="post" as="button" className={item}>
                Log Out
            </Link>
        </>
    );

    const taglineText = tagline && (
        <p className="font-arcade text-[0.65rem] tracking-[0.35em] text-neon-cyan text-glow-cyan">{tagline}</p>
    );

    return (
        <header className="relative z-20 border-b border-slate-dark bg-surface/95 backdrop-blur">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between">
                    <div className="flex h-full items-center gap-6">
                        <Link href="/dashboard">
                            <Logo />
                        </Link>
                        <div className="hidden sm:block">{taglineText}</div>
                        <nav className="hidden h-full gap-6 sm:flex">
                            {nav.map(({ href, label }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    className={`inline-flex items-center border-b-2 px-1 pt-1 text-sm font-medium ${
                                        path === href
                                            ? 'border-neon-cyan text-white'
                                            : 'border-transparent text-dim-white hover:border-slate-dark hover:text-white'
                                    }`}
                                >
                                    {label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    <div className="hidden items-center gap-4 sm:flex">
                        {aside}
                        <div ref={menuRef} className="relative">
                            <button
                                type="button"
                                aria-expanded={menuOpen}
                                onClick={() => setMenuOpen(!menuOpen)}
                                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-dim-white hover:text-white"
                            >
                                {user?.name}
                                <svg className="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                                    <path
                                        fillRule="evenodd"
                                        clipRule="evenodd"
                                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                    />
                                </svg>
                            </button>
                            {menuOpen && (
                                <div className="absolute right-0 mt-2 w-48 rounded-md border border-slate-dark bg-surface py-1 shadow-lg">
                                    {menuItems}
                                </div>
                            )}
                        </div>
                    </div>

                    <button
                        type="button"
                        aria-label="Menu"
                        aria-expanded={mobileOpen}
                        onClick={() => setMobileOpen(!mobileOpen)}
                        className="p-2 text-dim-white hover:text-white sm:hidden"
                    >
                        <svg className="size-6" stroke="currentColor" fill="none" viewBox="0 0 24 24" aria-hidden>
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d={mobileOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
                            />
                        </svg>
                    </button>
                </div>
            </div>

            {mobileOpen && (
                <div className="border-t border-slate-dark pb-3 sm:hidden">
                    <div className="space-y-2 px-4 py-3">
                        <p className="text-sm font-medium">{user?.name}</p>
                        <p className="text-xs text-dim-white">{user?.email}</p>
                        {taglineText}
                        {aside}
                    </div>
                    {nav.map(({ href, label }) => (
                        <Link key={href} href={href} className={item}>
                            {label}
                        </Link>
                    ))}
                    {menuItems}
                </div>
            )}
        </header>
    );
}
