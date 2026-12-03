import { usePage } from '@inertiajs/react';
import { type ComponentProps, type ReactNode, useEffect } from 'react';

import { useOffline } from '@/offline';
import type { SharedProps } from '@/types';

const button =
    'inline-flex items-center justify-center rounded-md border px-6 py-2 text-sm font-semibold tracking-widest uppercase transition-all duration-150 focus:ring-2 focus:ring-offset-2 focus:ring-offset-surface focus:outline-none disabled:opacity-50';

export const field =
    'w-full rounded-md border border-slate-dark bg-void px-3 py-2 text-white placeholder-dim-white transition-colors duration-150 focus:border-neon-cyan focus:ring-1 focus:ring-neon-cyan focus:outline-none';

export const fileField =
    'block w-full rounded-md border border-slate-dark bg-void px-3 py-2 text-sm text-white file:mr-3 file:rounded file:border-0 file:bg-neon-cyan file:px-3 file:py-2 file:text-xs file:font-semibold file:text-void';

export function PrimaryButton({ className = '', ...props }: ComponentProps<'button'>) {
    return (
        <button
            type="submit"
            className={`${button} glow-pink border-neon-pink bg-neon-pink text-white hover:glow-pink-strong hover:bg-transparent hover:text-neon-pink focus:ring-neon-pink ${className}`}
            {...props}
        />
    );
}

export function SecondaryButton({ className = '', ...props }: ComponentProps<'button'>) {
    return (
        <button
            type="button"
            className={`${button} border-slate-dark bg-transparent text-dim-white hover:border-dim-white hover:text-white focus:ring-slate-dark ${className}`}
            {...props}
        />
    );
}

export function DangerButton({ className = '', ...props }: ComponentProps<'button'>) {
    return (
        <button
            type="submit"
            className={`${button} border-hot-red bg-hot-red text-white hover:bg-transparent hover:text-hot-red focus:ring-hot-red ${className}`}
            {...props}
        />
    );
}

interface FieldProps extends ComponentProps<'input'> {
    label: string;
    name: string;
    error?: string;
}

export function Field({ label, error, id, ...props }: FieldProps) {
    const inputId = id ?? props.name;

    return (
        <div>
            <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-dim-white">
                {label}
            </label>
            <input id={inputId} className={field} {...props} />
            <InputError message={error} />
        </div>
    );
}

export function InputError({ message }: { message?: string }) {
    return message ? (
        <p role="alert" className="mt-1 text-sm text-hot-red">
            {message}
        </p>
    ) : null;
}

export function ErrorSummary({ errors }: { errors: Record<string, string> }) {
    const messages = Object.entries(errors);

    if (messages.length === 0) {
        return null;
    }

    return (
        <div role="alert" className="rounded-lg border border-hot-red/60 bg-hot-red/10 p-4 text-sm text-hot-red">
            <p className="mb-2 font-semibold">Please fix the following:</p>
            <ul className="list-disc space-y-1 ps-5">
                {messages.map(([name, message]) => (
                    <li key={name}>{message}</li>
                ))}
            </ul>
        </div>
    );
}

export function StatusMessages() {
    const { status, error_status: error } = usePage<SharedProps>().props;

    return (
        <>
            {status && (
                <div
                    role="status"
                    className="mb-4 rounded-lg border border-neon-green/60 bg-neon-green/10 px-4 py-3 text-sm text-neon-green"
                >
                    {status}
                </div>
            )}
            {error && (
                <div
                    role="alert"
                    className="mb-4 rounded-lg border border-hot-red/60 bg-hot-red/10 px-4 py-3 text-sm text-hot-red"
                >
                    {error}
                </div>
            )}
        </>
    );
}

export function OfflineBanner() {
    if (!useOffline()) {
        return null;
    }

    return (
        <div
            role="status"
            className="rounded-lg border border-neon-yellow/60 bg-neon-yellow/10 px-4 py-3 text-sm text-neon-yellow"
        >
            You're offline. Showing what was last saved on this device; pages you haven't opened before need a
            connection.
        </div>
    );
}

export function Logo({ className = 'text-lg' }: { className?: string }) {
    return (
        <span className={`font-arcade font-bold tracking-widest select-none ${className}`}>
            <span className="text-neon-pink text-glow-pink">SNAP</span>
            <span className="text-neon-cyan text-glow-cyan">SCORE</span>
        </span>
    );
}

export function PageTitle({ children }: { children: ReactNode }) {
    return <h1 className="font-arcade text-lg font-bold tracking-widest text-neon-pink text-glow-pink">{children}</h1>;
}

interface ModalProps {
    title: string;
    accent: Accent;
    onClose: () => void;
    children: ReactNode;
}

export function Modal({ title, accent, onClose, children }: ModalProps) {
    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();

        window.addEventListener('keydown', closeOnEscape);

        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`max-h-full w-full max-w-lg overflow-y-auto rounded-xl border bg-surface p-5 ${accents[accent].border}`}
            >
                <div className="mb-4 flex items-center justify-between">
                    <h3 className={`font-arcade text-sm tracking-[0.2em] uppercase ${accents[accent].text}`}>
                        {title}
                    </h3>
                    <button type="button" onClick={onClose} className="text-dim-white hover:text-white">
                        Close
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export type Accent = 'pink' | 'cyan' | 'yellow' | 'red';

export const accents: Record<Accent, { text: string; border: string; solid: string; outline: string }> = {
    pink: {
        text: 'text-neon-pink',
        border: 'border-neon-pink/60',
        solid: 'bg-neon-pink text-void',
        outline: 'border-neon-pink text-neon-pink hover:bg-neon-pink/10',
    },
    cyan: {
        text: 'text-neon-cyan',
        border: 'border-neon-cyan/60',
        solid: 'bg-neon-cyan text-void',
        outline: 'border-neon-cyan text-neon-cyan hover:bg-neon-cyan/10',
    },
    yellow: {
        text: 'text-neon-yellow',
        border: 'border-neon-yellow/60',
        solid: 'bg-neon-yellow text-void',
        outline: 'border-neon-yellow text-neon-yellow hover:bg-neon-yellow/10',
    },
    red: {
        text: 'text-hot-red',
        border: 'border-hot-red/60',
        solid: 'bg-hot-red text-white',
        outline: 'border-hot-red text-hot-red hover:bg-hot-red/10',
    },
};

export function solidButton(accent: Accent) {
    return `rounded-md px-4 py-2 text-sm font-semibold transition hover:brightness-110 disabled:opacity-50 ${accents[accent].solid}`;
}

export function outlineButton(accent: Accent) {
    return `inline-flex rounded border px-3 py-1 text-xs font-semibold ${accents[accent].outline}`;
}
