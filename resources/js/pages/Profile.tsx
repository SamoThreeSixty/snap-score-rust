import { Form, usePage } from '@inertiajs/react';
import { useCallback, useState } from 'react';

import { DangerButton, Field, Modal, PageTitle, PrimaryButton, SecondaryButton } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

const card = 'rounded-lg border bg-surface p-6 sm:p-8';

export default function Profile() {
    return (
        <AppLayout>
            <PageTitle>Profile</PageTitle>
            <section className={`${card} border-slate-dark`}>
                <ProfileForm />
            </section>
            <section className={`${card} border-slate-dark`}>
                <PasswordForm />
            </section>
            <section className={`${card} border-hot-red`}>
                <DeleteAccount />
            </section>
        </AppLayout>
    );
}

function ProfileForm() {
    const { user } = usePage<SharedProps>().props.auth;

    return (
        <Form action="/profile" method="patch" options={{ preserveScroll: true }} className="max-w-xl space-y-5">
            {({ errors, processing }) => (
                <>
                    <Heading
                        title="Profile Information"
                        text="Update your account's profile information and email address. Changing your email means verifying it again."
                    />
                    <Field
                        label="Name"
                        name="name"
                        defaultValue={user?.name}
                        required
                        autoComplete="name"
                        error={errors.name}
                    />
                    <Field
                        label="Email"
                        name="email"
                        type="email"
                        defaultValue={user?.email}
                        required
                        autoComplete="username"
                        error={errors.email}
                    />
                    <Field
                        label="Arcade Tag (3 characters)"
                        name="username"
                        defaultValue={user?.username}
                        maxLength={3}
                        required
                        autoComplete="off"
                        error={errors.username}
                    />
                    <PrimaryButton disabled={processing}>Save</PrimaryButton>
                </>
            )}
        </Form>
    );
}

function PasswordForm() {
    const hasPassword = usePage<SharedProps>().props.auth.user?.has_password ?? true;

    return (
        <Form
            action="/password"
            method="put"
            errorBag="update_password"
            options={{ preserveScroll: true }}
            resetOnSuccess
            resetOnError
            className="max-w-xl space-y-5"
        >
            {({ errors, processing }) => (
                <>
                    {hasPassword ? (
                        <>
                            <Heading
                                title="Update Password"
                                text="Ensure your account is using a long, random password to stay secure."
                            />
                            <Field
                                label="Current Password"
                                name="current_password"
                                type="password"
                                autoComplete="current-password"
                                error={errors.current_password}
                            />
                        </>
                    ) : (
                        <Heading
                            title="Set a Password"
                            text="You sign in with Google. Set a password if you'd also like to log in with your email."
                        />
                    )}
                    <Field
                        label="New Password"
                        name="password"
                        id="new_password"
                        type="password"
                        autoComplete="new-password"
                        error={errors.password}
                    />
                    <Field
                        label="Confirm Password"
                        name="password_confirmation"
                        type="password"
                        autoComplete="new-password"
                    />
                    <PrimaryButton disabled={processing}>Save</PrimaryButton>
                </>
            )}
        </Form>
    );
}

function DeleteAccount() {
    const hasPassword = usePage<SharedProps>().props.auth.user?.has_password ?? true;
    const [confirming, setConfirming] = useState(false);
    const close = useCallback(() => setConfirming(false), []);

    return (
        <div className="max-w-xl space-y-6">
            <Heading
                danger
                title="Delete Account"
                text="Once your account is deleted, all of its resources and data will be permanently deleted."
            />
            <DangerButton type="button" onClick={() => setConfirming(true)}>
                Delete Account
            </DangerButton>

            {confirming && (
                <Modal title="Delete your account?" accent="red" onClose={close}>
                    <Form
                        action="/profile"
                        method="delete"
                        errorBag="delete_user"
                        options={{ preserveScroll: true }}
                        resetOnError
                        className="space-y-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <p className="text-sm text-dim-white">
                                    This permanently deletes your account, scores and proof images.
                                    {hasPassword && ' Enter your password to confirm.'}
                                </p>
                                {hasPassword && (
                                    <Field
                                        label="Password"
                                        name="password"
                                        id="delete_password"
                                        type="password"
                                        autoFocus
                                        autoComplete="current-password"
                                        error={errors.password}
                                    />
                                )}
                                <div className="flex justify-end gap-3">
                                    <SecondaryButton onClick={close}>Cancel</SecondaryButton>
                                    <DangerButton disabled={processing}>Delete Account</DangerButton>
                                </div>
                            </>
                        )}
                    </Form>
                </Modal>
            )}
        </div>
    );
}

function Heading({ title, text, danger = false }: { title: string; text: string; danger?: boolean }) {
    return (
        <header>
            <h2 className={`text-base font-semibold ${danger ? 'text-hot-red' : 'text-white'}`}>{title}</h2>
            <p className="mt-1 text-sm text-dim-white">{text}</p>
        </header>
    );
}
