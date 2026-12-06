import { Form, Link } from '@inertiajs/react';

import { Field, GoogleLogin, PrimaryButton } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';

export default function Login({ google_login }: { google_login: boolean }) {
    return (
        <GuestLayout title="LOGIN">
            <Form action="/login" method="post" resetOnError={['password']} className="space-y-5">
                {({ errors, processing }) => (
                    <>
                        <Field
                            label="Email"
                            name="email"
                            type="email"
                            required
                            autoFocus
                            autoComplete="username"
                            error={errors.email}
                        />
                        <Field
                            label="Password"
                            name="password"
                            type="password"
                            required
                            autoComplete="current-password"
                            error={errors.password}
                        />
                        <div className="flex items-center justify-between">
                            <label className="inline-flex items-center gap-2 text-sm text-dim-white">
                                <input type="checkbox" name="remember" value="true" className="accent-neon-pink" />
                                Remember me
                            </label>
                            <Link href="/forgot-password" className="text-sm text-neon-cyan hover:text-white">
                                Forgot password?
                            </Link>
                        </div>
                        <PrimaryButton className="w-full" disabled={processing}>
                            Log In
                        </PrimaryButton>
                        <GoogleLogin available={google_login} />
                        <p className="text-center text-sm text-dim-white">
                            Don&apos;t have an account?{' '}
                            <Link href="/register" className="text-neon-cyan hover:text-white">
                                Register
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
