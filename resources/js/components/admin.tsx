import { Form, Link, router } from '@inertiajs/react';
import { type ReactNode, useState } from 'react';

import { type Accent, ErrorSummary, outlineButton, solidButton } from '@/components/ui';
import type { Machine, Manufacturer } from '@/types';

interface AdminFormProps {
    action: string;
    method: 'post' | 'put';
    accent: Accent;
    submitLabel: string;
    onSuccess: () => void;
    onCancel?: () => void;
    children: ReactNode;
}

/** A create or edit form. With `onCancel`, it confirms before discarding unsaved changes. */
export function AdminForm({ action, method, accent, submitLabel, onSuccess, onCancel, children }: AdminFormProps) {
    return (
        <Form
            action={action}
            method={method}
            onSuccess={onSuccess}
            options={{ preserveScroll: true }}
            className="space-y-3"
        >
            {({ errors, processing, isDirty }) => (
                <>
                    <ErrorSummary errors={errors} />
                    <div className="grid gap-3 sm:grid-cols-2">{children}</div>
                    <div className="flex gap-3">
                        <button type="submit" disabled={processing} className={`flex-1 ${solidButton(accent)}`}>
                            {submitLabel}
                        </button>
                        {onCancel && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (!isDirty || window.confirm('You have unsaved changes. Discard them?')) {
                                        onCancel();
                                    }
                                }}
                                className={`items-center px-4 ${outlineButton('red')}`}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </>
            )}
        </Form>
    );
}

export function DeleteButton({ href, confirm, label }: { href: string; confirm: string; label: string }) {
    const [deleting, setDeleting] = useState(false);

    return (
        <button
            type="button"
            disabled={deleting}
            onClick={() => {
                if (window.confirm(confirm)) {
                    router.delete(href, {
                        preserveScroll: true,
                        onStart: () => setDeleting(true),
                        onFinish: () => setDeleting(false),
                    });
                }
            }}
            className={`items-center ${outlineButton('red')}`}
        >
            {label}
        </button>
    );
}

export function BackLink({ href, accent, children }: { href: string; accent: Accent; children: ReactNode }) {
    return (
        <Link href={href} className={outlineButton(accent)}>
            {children}
        </Link>
    );
}

interface ManufacturerFilterProps {
    manufacturers: Manufacturer[];
    selected: number | null;
    onSelect: (id: number | null) => void;
}

export function ManufacturerFilter({ manufacturers, selected, onSelect }: ManufacturerFilterProps) {
    const choices = [{ id: null, name: 'All' }, ...manufacturers];

    return (
        <div className="flex gap-2 overflow-x-auto pb-1">
            {choices.map(({ id, name }) => (
                <button
                    key={id ?? 'all'}
                    type="button"
                    aria-pressed={selected === id}
                    onClick={() => onSelect(id)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                        selected === id ? 'bg-neon-cyan text-void' : 'bg-void text-dim-white'
                    }`}
                >
                    {name}
                </button>
            ))}
        </div>
    );
}

export const machineGrid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5';

interface MachineCardProps {
    machine: Machine;
    detail: ReactNode;
    actions?: ReactNode;
}

export function MachineCard({ machine, detail, actions }: MachineCardProps) {
    return (
        <article className="overflow-hidden rounded-lg border border-slate-dark bg-void/70">
            <img
                src={machine.image_url ?? placeholder('machine', machine.id, '640/420')}
                alt={machine.name}
                className="h-36 w-full object-cover"
            />
            <div className="space-y-1 p-3 text-xs text-dim-white">
                <p className="text-sm font-semibold text-white">{machine.name}</p>
                <p>{machine.game_title}</p>
                <p>{detail}</p>
                <p className="line-clamp-3 pt-1">{machine.description ?? 'No description available yet.'}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                    <Link href={`/admin/machines/${machine.id}`} className={outlineButton('yellow')}>
                        Open
                    </Link>
                    {actions}
                </div>
            </div>
        </article>
    );
}

export function placeholder(kind: 'location' | 'machine', id: number, size: string) {
    return `https://picsum.photos/seed/${kind}-${id}/${size}`;
}
