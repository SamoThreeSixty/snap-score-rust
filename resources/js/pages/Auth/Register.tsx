import { Form, Link } from '@inertiajs/react';

import { Field, GoogleLogin, PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function Register({ google_login }: { google_login: boolean }) {
    return (
        <GuestLayout title="REGISTER">
            <Form
                action="/register"
                method="post"
                resetOnError={['password', 'password_confirmation']}
                className="space-y-5"
            >
                {({ errors, processing }) => (
                    <>
                        <Field label="Name" name="name" required autoFocus autoComplete="name" error={errors.name} />
                        <Field
                            label="Email"
                            name="email"
                            type="email"
                            required
                            autoComplete="username"
                            error={errors.email}
                        />
                        <Field
                            label="Arcade Tag (3 characters)"
                            name="username"
                            maxLength={3}
                            required
                            autoComplete="off"
                            error={errors.username}
                        />
                        <Field
                            label="Password"
                            name="password"
                            type="password"
                            required
                            autoComplete="new-password"
                            error={errors.password}
                        />
                        <Field
                            label="Confirm Password"
                            name="password_confirmation"
                            type="password"
                            required
                            autoComplete="new-password"
                        />
                        <PrimaryButton className="w-full" disabled={processing}>
                            Create Account
                        </PrimaryButton>
                        <GoogleLogin available={google_login} />
                        <p className="text-center text-sm text-dim-white">
                            Already have an account?{' '}
                            <Link href="/login" className="text-neon-cyan hover:text-white">
                                Log in
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
