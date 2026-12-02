import { Form } from '@inertiajs/react';

import { Field, PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function ConfirmPassword() {
    return (
        <GuestLayout title="CONFIRM PASSWORD">
            <p className="mb-6 text-center text-sm text-dim-white">
                This is a secure area of the application. Please confirm your password before continuing.
            </p>
            <Form action="/confirm-password" method="post" resetOnError className="space-y-5">
                {({ errors, processing }) => (
                    <>
                        <Field
                            label="Password"
                            name="password"
                            type="password"
                            required
                            autoFocus
                            autoComplete="current-password"
                            error={errors.password}
                        />
                        <PrimaryButton className="w-full" disabled={processing}>
                            Confirm
                        </PrimaryButton>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
