export interface SharedProps {
    [key: string]: unknown;
    name: string;
    auth: { user: AuthUser | null };
    active_location: string | null;
    status: string | null;
    error_status: string | null;
}

export interface AuthUser {
    name: string;
    username: string;
    email: string;
    is_admin: boolean;
    has_password: boolean;
}

export interface Location {
    id: number;
    name: string;
    description: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    notes: string | null;
}

export interface Manufacturer {
    id: number;
    name: string;
    active_year_start: number;
    active_year_end: number | null;
    description: string | null;
    website_url: string | null;
}

export interface Machine {
    id: number;
    name: string;
    game_title: string;
    machine_manufacturer_id: number | null;
    year_of_manufacture: number | null;
    description: string | null;
    image_url: string | null;
    manufacturer?: Manufacturer | null;
}

export interface LocationMachine {
    id: number;
    location_id: number;
    machine_id: number;
    label: string | null;
    is_active: boolean;
    notes: string | null;
}
