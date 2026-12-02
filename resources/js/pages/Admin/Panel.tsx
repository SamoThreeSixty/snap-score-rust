import { Link } from '@inertiajs/react';
import { type ReactNode, useCallback, useState } from 'react';

import { AdminForm, MachineCard, machineGrid, ManufacturerFilter, placeholder } from '@/components/admin';
import { LocationFields, MachineFields, ManufacturerFields } from '@/components/adminFields';
import { type Accent, accents, Modal, outlineButton, solidButton } from '@/components/ui';
import AdminLayout, { type AdminTab } from '@/layouts/AdminLayout';
import type { Machine, Manufacturer } from '@/types';

interface Props {
    tab: Exclude<AdminTab, 'scores'>;
    locations: {
        id: number;
        name: string;
        description: string | null;
        image_url: string | null;
        machines_count: number;
    }[];
    machines: Machine[];
    manufacturers: Manufacturer[];
    metrics: { locations: number; machines: number; manufacturers: number; active_mappings: number };
    popular: {
        location_id: number;
        location_name: string;
        machine_name: string | null;
        game_title: string | null;
    }[];
    recent_scores: { id: number; machine: string; username: string; score: number; submitted_at: string }[];
    max_year: number;
}

export default function Panel(props: Props) {
    return (
        <AdminLayout tab={props.tab}>
            {props.tab === 'overview' && <Overview {...props} />}
            {props.tab === 'locations' && <Locations {...props} />}
            {props.tab === 'machines' && <Machines {...props} />}
            {props.tab === 'manufacturers' && <Manufacturers {...props} />}
        </AdminLayout>
    );
}

function Overview({ metrics, popular, recent_scores: recentScores }: Props) {
    return (
        <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Metric label="Locations" value={metrics.locations} color="border-neon-pink/60 text-neon-pink" />
                <Metric label="Machines" value={metrics.machines} color="border-neon-cyan/60 text-neon-cyan" />
                <Metric
                    label="Manufacturers"
                    value={metrics.manufacturers}
                    color="border-neon-yellow/60 text-neon-yellow"
                />
                <Metric
                    label="Active Mappings"
                    value={metrics.active_mappings}
                    color="border-neon-green/60 text-neon-green"
                />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Summary title="Most Popular Machine Per Location" empty="No locations available.">
                    {popular.map((item) => (
                        <SummaryRow key={item.location_id} title={item.location_name}>
                            {item.machine_name ? `${item.machine_name} (${item.game_title})` : 'No machine mapped yet.'}
                        </SummaryRow>
                    ))}
                </Summary>
                <Summary title="Most Recent Scores" empty="No scores submitted yet.">
                    {recentScores.map((score) => (
                        <SummaryRow key={score.id} title={`${score.machine}: ${score.score.toLocaleString('en-US')}`}>
                            {score.username}, {score.submitted_at}
                        </SummaryRow>
                    ))}
                </Summary>
            </div>
        </div>
    );
}

function Metric({ label, value, color }: { label: string; value: number; color: string }) {
    return (
        <article className={`rounded-xl border bg-surface p-4 ${color}`}>
            <p className="text-xs tracking-[0.2em] text-dim-white uppercase">{label}</p>
            <p className="mt-2 font-arcade text-2xl">{value}</p>
        </article>
    );
}

function Summary({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
    return (
        <section className="rounded-xl border border-slate-dark bg-surface p-5">
            <h2 className="mb-4 font-arcade text-sm tracking-[0.2em] uppercase">{title}</h2>
            <div className="space-y-3">
                {children.length > 0 ? children : <p className="text-sm text-dim-white">{empty}</p>}
            </div>
        </section>
    );
}

function SummaryRow({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="rounded-lg border border-slate-dark bg-void/70 px-4 py-3">
            <p className="text-sm">{title}</p>
            <p className="text-xs text-dim-white">{children}</p>
        </div>
    );
}

function Locations({ locations }: Props) {
    return (
        <Collection
            title="Locations"
            accent="cyan"
            action="/admin/locations"
            noun="Location"
            fields={<LocationFields />}
        >
            <div className="grid gap-6 lg:grid-cols-2">
                {locations.map((location) => (
                    <article
                        key={location.id}
                        className="overflow-hidden rounded-2xl border border-neon-cyan/50 bg-surface shadow-[0_0_26px_rgba(0,245,255,0.12)]"
                    >
                        <img
                            src={location.image_url ?? placeholder('location', location.id, '960/520')}
                            alt={location.name}
                            className="h-52 w-full object-cover"
                        />
                        <div className="space-y-2 p-6">
                            <h3 className="font-arcade text-lg">{location.name}</h3>
                            <p className="text-sm text-dim-white">
                                {location.description ?? 'No description added yet.'}
                            </p>
                            <p className="pb-2 text-xs tracking-[0.15em] text-neon-cyan uppercase">
                                {location.machines_count} mapped machines
                            </p>
                            <Link
                                href={`/admin/locations/${location.id}`}
                                className={`inline-flex ${solidButton('cyan')}`}
                            >
                                Open Location
                            </Link>
                        </div>
                    </article>
                ))}
            </div>
            {locations.length === 0 && <p className="text-sm text-dim-white">No locations yet.</p>}
        </Collection>
    );
}

function Machines({ machines, manufacturers, max_year: maxYear }: Props) {
    const [selected, setSelected] = useState<number | null>(null);
    const visible = machines.filter((machine) => selected === null || machine.machine_manufacturer_id === selected);

    return (
        <Collection
            title="Machines"
            accent="yellow"
            action="/admin/machines"
            noun="Machine"
            fields={<MachineFields manufacturers={manufacturers} maxYear={maxYear} />}
        >
            <ManufacturerFilter manufacturers={manufacturers} selected={selected} onSelect={setSelected} />
            <div className={machineGrid}>
                {visible.map((machine) => (
                    <MachineCard
                        key={machine.id}
                        machine={machine}
                        detail={
                            <span className="text-neon-yellow">
                                {machine.manufacturer?.name ?? 'No manufacturer'} •{' '}
                                {machine.year_of_manufacture ?? 'N/A'}
                            </span>
                        }
                    />
                ))}
            </div>
            {visible.length === 0 && <p className="text-sm text-dim-white">No machines found.</p>}
        </Collection>
    );
}

function Manufacturers({ manufacturers, max_year: maxYear }: Props) {
    return (
        <Collection
            title="Manufacturers"
            accent="pink"
            action="/admin/manufacturers"
            noun="Manufacturer"
            fields={<ManufacturerFields maxYear={maxYear} />}
        >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {manufacturers.map((manufacturer) => (
                    <article
                        key={manufacturer.id}
                        className="space-y-2 rounded-lg border border-slate-dark bg-void/70 p-4 text-xs text-dim-white"
                    >
                        <h3 className="text-sm font-semibold text-white">{manufacturer.name}</h3>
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
                        <p className="line-clamp-3">{manufacturer.description ?? 'No description available yet.'}</p>
                        <Link href={`/admin/manufacturers/${manufacturer.id}`} className={outlineButton('pink')}>
                            Open
                        </Link>
                    </article>
                ))}
            </div>
            {manufacturers.length === 0 && <p className="text-sm text-dim-white">No manufacturers available.</p>}
        </Collection>
    );
}

interface CollectionProps {
    title: string;
    noun: string;
    accent: Accent;
    action: string;
    fields: ReactNode;
    children: ReactNode;
}

/** A tab's heading, its "Add" button, and the dialog that button opens. */
function Collection({ title, noun, accent, action, fields, children }: CollectionProps) {
    const [adding, setAdding] = useState(false);
    const close = useCallback(() => setAdding(false), []);

    return (
        <section className="space-y-5">
            <div className="flex items-center justify-between gap-3">
                <h2 className={`font-arcade text-sm tracking-[0.2em] uppercase ${accents[accent].text}`}>{title}</h2>
                <button type="button" onClick={() => setAdding(true)} className={solidButton(accent)}>
                    Add {noun}
                </button>
            </div>

            {children}

            {adding && (
                <Modal title={`Add ${noun}`} accent={accent} onClose={close}>
                    <AdminForm
                        action={action}
                        method="post"
                        accent={accent}
                        submitLabel={`Save ${noun}`}
                        onSuccess={close}
                    >
                        {fields}
                    </AdminForm>
                </Modal>
            )}
        </section>
    );
}
