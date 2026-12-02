interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <main className="flex min-h-screen items-center justify-center gap-4 px-6">
            <span className="border-r border-slate-dark pr-4 font-arcade text-2xl text-neon-pink text-glow-pink">
                {error.status}
            </span>
            <p className="text-sm text-dim-white">{error.message}</p>
        </main>
    );
}
