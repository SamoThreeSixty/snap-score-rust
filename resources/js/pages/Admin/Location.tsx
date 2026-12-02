import { router } from '@inertiajs/react';
import { useCallback, useState } from 'react';

import {
    AdminForm,
    BackLink,
    DeleteButton,
    MachineCard,
    machineGrid,
    ManufacturerFilter,
    placeholder,
} from '@/components/admin';
import { LocationFields } from '@/components/adminFields';
import { field, Modal, outlineButton, solidButton } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';
import type { Location as LocationModel, LocationMachine, Machine, Manufacturer } from '@/types';

interface Mapping extends LocationMachine {
    machine: Machine;
}

interface Props {
    location: LocationModel;
    image_url: string | null;
    mappings: Mapping[];
    all_machines: { id: number; name: string; game_title: string }[];
}

export default function Location({ location, image_url: imageUrl, mappings, all_machines: allMachines }: Props) {
    const [editing, setEditing] = useState(false);
    const stopEditing = useCallback(() => setEditing(false), []);

    return (
        <AdminLayout>
            <div className="space-y-6">
                <BackLink href="/admin?tab=locations" accent="cyan">
                    Back To Locations
                </BackLink>

                <section className="overflow-hidden rounded-2xl border border-neon-cyan/50 bg-surface">
                    <img
                        src={imageUrl ?? placeholder('location', location.id, '1600/540')}
                        alt={location.name}
                        className="h-56 w-full object-cover lg:h-72"
                    />
                    <div className="space-y-4 p-6">
                        <div className="flex items-center justify-between gap-3">
                            <h1 className="font-arcade text-xl">{location.name}</h1>
                            <div className="flex gap-2">
                                {!editing && (
                                    <button
                                        type="button"
                                        onClick={() => setEditing(true)}
                                        className={solidButton('cyan')}
                                    >
                                        Edit
                                    </button>
                                )}
                                <DeleteButton
                                    href={`/admin/locations/${location.id}`}
                                    confirm="Delete this location?"
                                    label="Delete"
                                />
                            </div>
                        </div>

                        {editing ? (
                            <AdminForm
                                action={`/admin/locations/${location.id}`}
                                method="put"
                                accent="cyan"
                                submitLabel="Save Changes"
                                onSuccess={stopEditing}
                                onCancel={stopEditing}
                            >
                                <LocationFields location={location} removable={imageUrl !== null} />
                            </AdminForm>
                        ) : (
                            <div className="space-y-2 text-sm text-dim-white">
                                <p>{location.description ?? 'No description yet.'}</p>
                                <p className="text-white">{location.address}</p>
                                <p className="text-xs">
                                    {location.city} {location.country}
                                </p>
                                {location.notes && <p className="text-xs">Notes: {location.notes}</p>}
                            </div>
                        )}
                    </div>
                </section>

                <Mappings location={location} mappings={mappings} allMachines={allMachines} />
            </div>
        </AdminLayout>
    );
}

interface MappingsProps {
    location: LocationModel;
    mappings: Mapping[];
    allMachines: Props['all_machines'];
}

function Mappings({ location, mappings, allMachines }: MappingsProps) {
    const [adding, setAdding] = useState(false);
    const [selected, setSelected] = useState<number | null>(null);
    const close = useCallback(() => setAdding(false), []);
    const visible = mappings.filter(({ machine }) => selected === null || machine.machine_manufacturer_id === selected);

    return (
        <section className="space-y-4 rounded-xl border border-neon-cyan/50 bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
                <h2 className="font-arcade text-sm tracking-[0.2em] text-neon-cyan uppercase">Machines</h2>
                <button type="button" onClick={() => setAdding(true)} className={solidButton('cyan')}>
                    Add Machine
                </button>
            </div>

            <ManufacturerFilter
                manufacturers={mappedManufacturers(mappings)}
                selected={selected}
                onSelect={setSelected}
            />

            <div className={machineGrid}>
                {visible.map((mapping) => (
                    <MachineCard
                        key={mapping.id}
                        machine={mapping.machine}
                        detail={
                            <span className={mapping.is_active ? 'text-neon-green' : 'text-hot-red'}>
                                {mapping.is_active ? 'Active' : 'Inactive'}
                            </span>
                        }
                        actions={
                            <>
                                <button type="button" onClick={() => toggle(mapping)} className={outlineButton('cyan')}>
                                    {mapping.is_active ? 'Set Inactive' : 'Set Active'}
                                </button>
                                <DeleteButton
                                    href={`/admin/location-machines/${mapping.id}`}
                                    confirm="Remove this machine from this location?"
                                    label="Remove"
                                />
                            </>
                        }
                    />
                ))}
            </div>
            {visible.length === 0 && (
                <p className="text-sm text-dim-white">No machines mapped for this location yet.</p>
            )}

            {adding && (
                <Modal title={`Add Machine To ${location.name}`} accent="cyan" onClose={close}>
                    <AdminForm
                        action="/admin/location-machines"
                        method="post"
                        accent="cyan"
                        submitLabel="Map Machine"
                        onSuccess={close}
                    >
                        <input type="hidden" name="location_id" value={location.id} />
                        <select
                            name="machine_id"
                            aria-label="Machine"
                            required
                            defaultValue=""
                            className={`${field} sm:col-span-2`}
                        >
                            <option value="">Select machine</option>
                            {allMachines.map((machine) => (
                                <option key={machine.id} value={machine.id}>
                                    {machine.name} ({machine.game_title})
                                </option>
                            ))}
                        </select>
                        <input name="label" aria-label="Label" placeholder="Label (Front Left)" className={field} />
                        <select name="is_active" aria-label="Status" defaultValue="true" className={field}>
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                        </select>
                        <textarea
                            name="notes"
                            aria-label="Notes"
                            placeholder="Notes"
                            rows={2}
                            className={`${field} sm:col-span-2`}
                        />
                    </AdminForm>
                </Modal>
            )}
        </section>
    );
}

function toggle({ id, location_id, machine_id, label, notes, is_active }: Mapping) {
    router.put(
        `/admin/location-machines/${id}`,
        { location_id, machine_id, label, notes, is_active: !is_active },
        { preserveScroll: true },
    );
}

function mappedManufacturers(mappings: Mapping[]): Manufacturer[] {
    const byId = new Map<number, Manufacturer>();

    for (const { machine } of mappings) {
        if (machine.manufacturer) {
            byId.set(machine.manufacturer.id, machine.manufacturer);
        }
    }

    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}
