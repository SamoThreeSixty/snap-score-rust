import { Form } from '@inertiajs/react';

import { Field, InputError, PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    return (
        <GuestLayout title="RESET PASSWORD">
            <Form action="/reset-password" method="post" className="space-y-5">
                {({ errors, processing }) => (
                    <>
                        <input type="hidden" name="token" value={token} />
                        <Field
                            label="Email"
                            name="email"
                            type="email"
                            defaultValue={email}
                            readOnly={email !== ''}
                            required
                            autoComplete="username"
                            error={errors.email}
                        />
                        <Field
                            label="New Password"
                            name="password"
                            type="password"
                            required
                            autoFocus
                            autoComplete="new-password"
                            error={errors.password}
                        />
                        <Field
                            label="Confirm New Password"
                            name="password_confirmation"
                            type="password"
                            required
                            autoComplete="new-password"
                        />
                        <InputError message={errors.token} />
                        <PrimaryButton className="w-full" disabled={processing}>
                            Reset Password
                        </PrimaryButton>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
