import { useCallback, useState } from 'react';

import { AdminForm, BackLink, DeleteButton, placeholder } from '@/components/admin';
import { MachineFields } from '@/components/adminFields';
import { solidButton } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';
import type { LocationMachine, Machine as MachineModel, Manufacturer } from '@/types';

interface Props {
    machine: MachineModel & { location_records: (LocationMachine & { location: { name: string } })[] };
    manufacturers: Manufacturer[];
    max_year: number;
}

export default function Machine({ machine, manufacturers, max_year: maxYear }: Props) {
    const [editing, setEditing] = useState(false);
    const stopEditing = useCallback(() => setEditing(false), []);

    return (
        <AdminLayout>
            <div className="space-y-6">
                <BackLink href="/admin?tab=machines" accent="yellow">
                    Back To Machines
                </BackLink>

                <section className="overflow-hidden rounded-2xl border border-neon-yellow/50 bg-surface">
                    <img
                        src={machine.image_url ?? placeholder('machine', machine.id, '1600/540')}
                        alt={machine.name}
                        className="h-56 w-full object-cover lg:h-72"
                    />
                    <div className="space-y-4 p-6">
                        <div className="flex items-center justify-between gap-3">
                            <h1 className="font-arcade text-xl">{machine.name}</h1>
                            <div className="flex gap-2">
                                {!editing && (
                                    <button
                                        type="button"
                                        onClick={() => setEditing(true)}
                                        className={solidButton('yellow')}
                                    >
                                        Edit
                                    </button>
                                )}
                                <DeleteButton
                                    href={`/admin/machines/${machine.id}`}
                                    confirm="Delete this machine? Its scores are deleted too."
                                    label="Delete"
                                />
                            </div>
                        </div>

                        {editing ? (
                            <AdminForm
                                action={`/admin/machines/${machine.id}`}
                                method="put"
                                accent="yellow"
                                submitLabel="Save Changes"
                                onSuccess={stopEditing}
                                onCancel={stopEditing}
                            >
                                <MachineFields machine={machine} manufacturers={manufacturers} maxYear={maxYear} />
                            </AdminForm>
                        ) : (
                            <div className="space-y-2 text-sm text-dim-white">
                                <p>{machine.game_title}</p>
                                <p className="text-neon-yellow">
                                    {machine.manufacturer?.name ?? 'No manufacturer'} •{' '}
                                    {machine.year_of_manufacture ?? 'N/A'}
                                </p>
                                <p>{machine.description ?? 'No description yet.'}</p>
                            </div>
                        )}
                    </div>
                </section>

                <section className="space-y-3 rounded-xl border border-neon-cyan/50 bg-surface p-5">
                    <h2 className="font-arcade text-sm tracking-[0.2em] text-neon-cyan uppercase">Location Mappings</h2>
                    {machine.location_records.map((mapping) => (
                        <article
                            key={mapping.id}
                            className="rounded-lg border border-slate-dark bg-void/70 px-4 py-3 text-xs text-dim-white"
                        >
                            <p className="text-sm font-semibold text-white">{mapping.location.name}</p>
                            <p>Status: {mapping.is_active ? 'Active' : 'Inactive'}</p>
                            {mapping.label && <p>Label: {mapping.label}</p>}
                            {mapping.notes && <p>Notes: {mapping.notes}</p>}
                        </article>
                    ))}
                    {machine.location_records.length === 0 && (
                        <p className="text-sm text-dim-white">This machine is not mapped to any location yet.</p>
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}
