import { Form, Link } from '@inertiajs/react';

import { PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function VerifyEmail() {
    return (
        <GuestLayout title="VERIFY EMAIL">
            <p className="mb-6 text-center text-sm text-dim-white">
                Thanks for signing up! Please verify your email address by clicking the link we sent you.
            </p>
            <Form action="/verify-email" method="post">
                {({ processing }) => (
                    <PrimaryButton className="w-full" disabled={processing}>
                        Resend Verification Email
                    </PrimaryButton>
                )}
            </Form>
            <Link
                href="/logout"
                method="post"
                as="button"
                className="mt-3 w-full py-2 text-center text-sm text-dim-white hover:text-white"
            >
                Log Out
            </Link>
        </GuestLayout>
    );
}
