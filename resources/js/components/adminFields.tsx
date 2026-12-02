import { field, fileField } from '@/components/ui';
import type { Location, Machine, Manufacturer } from '@/types';

const wide = `${field} sm:col-span-2`;

export function LocationFields({ location, removable = false }: { location?: Location; removable?: boolean }) {
    return (
        <>
            <input
                name="name"
                aria-label="Venue name"
                placeholder="Venue name"
                defaultValue={location?.name}
                required
                className={wide}
            />
            <textarea
                name="description"
                aria-label="Description"
                placeholder="Location description"
                rows={2}
                defaultValue={location?.description ?? ''}
                className={wide}
            />
            <label className="space-y-2 text-xs tracking-[0.18em] text-dim-white uppercase sm:col-span-2">
                <span>Cover Image</span>
                <input name="image" type="file" accept="image/*" className={fileField} />
            </label>
            <input
                name="address"
                aria-label="Street address"
                placeholder="Street address"
                defaultValue={location?.address ?? ''}
                required
                className={wide}
            />
            <input
                name="city"
                aria-label="City"
                placeholder="City"
                defaultValue={location?.city ?? ''}
                className={field}
            />
            <input
                name="country"
                aria-label="Country"
                placeholder="Country"
                defaultValue={location?.country ?? ''}
                className={field}
            />
            <textarea
                name="notes"
                aria-label="Internal notes"
                placeholder="Internal notes"
                rows={2}
                defaultValue={location?.notes ?? ''}
                className={wide}
            />
            {removable && (
                <label className="flex items-center gap-2 text-sm text-dim-white sm:col-span-2">
                    <input type="checkbox" name="remove_image" value="true" className="accent-hot-red" />
                    Remove current cover image
                </label>
            )}
        </>
    );
}

interface MachineFieldsProps {
    machine?: Machine;
    manufacturers: Manufacturer[];
    maxYear: number;
}

export function MachineFields({ machine, manufacturers, maxYear }: MachineFieldsProps) {
    return (
        <>
            <input
                name="name"
                aria-label="Cabinet name"
                placeholder="Cabinet name"
                defaultValue={machine?.name}
                required
                className={field}
            />
            <input
                name="game_title"
                aria-label="Game title"
                placeholder="Game title"
                defaultValue={machine?.game_title}
                required
                className={field}
            />
            <select
                name="machine_manufacturer_id"
                aria-label="Manufacturer"
                defaultValue={machine?.machine_manufacturer_id ?? ''}
                required
                className={field}
            >
                <option value="">Select manufacturer</option>
                {manufacturers.map((manufacturer) => (
                    <option key={manufacturer.id} value={manufacturer.id}>
                        {manufacturer.name}
                    </option>
                ))}
            </select>
            <input
                name="year_of_manufacture"
                aria-label="Year of manufacture"
                placeholder="Year of manufacture"
                type="number"
                min="1900"
                max={maxYear}
                defaultValue={machine?.year_of_manufacture ?? ''}
                required
                className={field}
            />
            <input
                name="image_url"
                aria-label="Image URL"
                placeholder="Image URL"
                defaultValue={machine?.image_url ?? ''}
                className={wide}
            />
            <textarea
                name="description"
                aria-label="Description"
                placeholder="Description"
                rows={3}
                defaultValue={machine?.description ?? ''}
                className={wide}
            />
        </>
    );
}

export function ManufacturerFields({ manufacturer, maxYear }: { manufacturer?: Manufacturer; maxYear: number }) {
    return (
        <>
            <input
                name="name"
                aria-label="Manufacturer name"
                placeholder="Sega"
                defaultValue={manufacturer?.name}
                required
                className={wide}
            />
            <input
                name="active_year_start"
                aria-label="Start year"
                placeholder="Start year"
                type="number"
                min="1900"
                max={maxYear}
                defaultValue={manufacturer?.active_year_start}
                required
                className={field}
            />
            <input
                name="active_year_end"
                aria-label="End year"
                placeholder="End year"
                type="number"
                min="1900"
                max={maxYear}
                defaultValue={manufacturer?.active_year_end ?? ''}
                className={field}
            />
            <input
                name="website_url"
                aria-label="Website URL"
                placeholder="https://..."
                defaultValue={manufacturer?.website_url ?? ''}
                className={wide}
            />
            <textarea
                name="description"
                aria-label="Description"
                placeholder="Description"
                rows={3}
                defaultValue={manufacturer?.description ?? ''}
                className={wide}
            />
        </>
    );
}
