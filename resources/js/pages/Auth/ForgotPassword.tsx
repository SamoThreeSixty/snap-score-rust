import { Form, Link } from '@inertiajs/react';

import { Field, PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function ForgotPassword() {
    return (
        <GuestLayout title="FORGOT PASSWORD">
            <p className="mb-6 text-center text-sm text-dim-white">
                Enter your email and we&apos;ll send you a reset link.
            </p>
            <Form action="/forgot-password" method="post" resetOnSuccess className="space-y-5">
                {({ errors, processing }) => (
                    <>
                        <Field label="Email" name="email" type="email" required autoFocus error={errors.email} />
                        <PrimaryButton className="w-full" disabled={processing}>
                            Send Reset Link
                        </PrimaryButton>
                        <p className="text-center text-sm">
                            <Link href="/login" className="text-neon-cyan hover:text-white">
                                Back to login
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
