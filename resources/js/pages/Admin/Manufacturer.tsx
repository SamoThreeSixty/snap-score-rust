import { useCallback, useState } from 'react';

import { AdminForm, BackLink, DeleteButton, MachineCard, machineGrid } from '@/components/admin';
import { ManufacturerFields } from '@/components/adminFields';
import { solidButton } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';
import type { Machine, Manufacturer as ManufacturerModel } from '@/types';

interface Props {
    manufacturer: ManufacturerModel & { machines: Machine[] };
    max_year: number;
}

export default function Manufacturer({ manufacturer, max_year: maxYear }: Props) {
    const [editing, setEditing] = useState(false);
    const stopEditing = useCallback(() => setEditing(false), []);

    return (
        <AdminLayout>
            <div className="space-y-6">
                <BackLink href="/admin/manufacturers" accent="pink">
                    Back To Manufacturers
                </BackLink>

                <section className="space-y-4 rounded-2xl border border-neon-pink/50 bg-surface p-6">
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="font-arcade text-xl">{manufacturer.name}</h1>
                        <div className="flex gap-2">
                            {!editing && (
                                <button type="button" onClick={() => setEditing(true)} className={solidButton('pink')}>
                                    Edit
                                </button>
                            )}
                            <DeleteButton
                                href={`/admin/manufacturers/${manufacturer.id}`}
                                confirm="Delete this manufacturer?"
                                label="Delete"
                            />
                        </div>
                    </div>

                    {editing ? (
                        <AdminForm
                            action={`/admin/manufacturers/${manufacturer.id}`}
                            method="put"
                            accent="pink"
                            submitLabel="Save Changes"
                            onSuccess={stopEditing}
                            onCancel={stopEditing}
                        >
                            <ManufacturerFields manufacturer={manufacturer} maxYear={maxYear} />
                        </AdminForm>
                    ) : (
                        <div className="space-y-2 text-sm text-dim-white">
                            <p>
                                Active: {manufacturer.active_year_start} - {manufacturer.active_year_end ?? 'Present'}
                            </p>
                            {manufacturer.website_url && (
                                <a
                                    href={manufacturer.website_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block break-all text-neon-cyan hover:underline"
                                >
                                    {manufacturer.website_url}
                                </a>
                            )}
                            <p>{manufacturer.description ?? 'No description yet.'}</p>
                        </div>
                    )}
                </section>

                <section className="space-y-4 rounded-xl border border-neon-yellow/50 bg-surface p-5">
                    <h2 className="font-arcade text-sm tracking-[0.2em] text-neon-yellow uppercase">
                        Machines Using This Manufacturer
                    </h2>
                    <div className={machineGrid}>
                        {manufacturer.machines.map((machine) => (
                            <MachineCard
                                key={machine.id}
                                machine={machine}
                                detail={
                                    <span className="text-neon-yellow">{machine.year_of_manufacture ?? 'N/A'}</span>
                                }
                            />
                        ))}
                    </div>
                    {manufacturer.machines.length === 0 && (
                        <p className="text-sm text-dim-white">No machines linked to this manufacturer yet.</p>
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}
