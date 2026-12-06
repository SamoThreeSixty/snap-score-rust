export interface ScoreEntry {
    id: number;
    username: string;
    score: number;
    validated: boolean;
    proof_url: string | null;
    submitted_at: string;
}

const scoreFormat = new Intl.NumberFormat('en-US');

export function ScoreLeaderboard({ rows }: { rows: ScoreEntry[] }) {
    const [first, ...topFive] = rows.slice(0, 5);
    const rest = rows.slice(5);

    if (!first) {
        return (
            <section
                className="rounded-2xl border border-slate-dark bg-surface p-5"
                aria-labelledby="empty-leaderboard"
            >
                <h3 id="empty-leaderboard" className="font-score-display text-3xl leading-none font-bold">
                    Leaderboard
                </h3>
                <p className="mt-2 text-sm text-slate-300">No scores yet. Add one to get the leaderboard started.</p>
            </section>
        );
    }

    return (
        <div className="space-y-4 sm:space-y-5">
            <section aria-labelledby="top-scores" className="space-y-2.5">
                <h3 id="top-scores" className="font-score-display text-4xl leading-none font-bold">
                    Top 5
                </h3>
                <ol className="space-y-2">
                    <LeaderboardRow score={first} rank={1} />
                    {topFive.map((score, index) => (
                        <LeaderboardRow key={score.id} score={score} rank={index + 2} />
                    ))}
                </ol>
            </section>

            {rest.length > 0 && (
                <section aria-labelledby="more-scores" className="space-y-2">
                    <h3 id="more-scores" className="font-score-display text-3xl leading-none font-bold">
                        More scores
                    </h3>
                    <ol start={6}>
                        {rest.map((score, index) => (
                            <LeaderboardRow key={score.id} score={score} rank={index + 6} />
                        ))}
                    </ol>
                </section>
            )}
        </div>
    );
}

function LeaderboardRow({ score, rank }: { score: ScoreEntry; rank: number }) {
    const winner = rank === 1;
    const highlighted = rank <= 5;
    let rowStyle = 'min-h-11 border-b border-slate-dark/80';
    if (winner) rowStyle = 'min-h-16 rounded-xl border border-amber-300/40 bg-[#2d241d]';
    else if (highlighted) rowStyle = 'min-h-10 rounded-lg border border-slate-dark bg-surface';

    return (
        <li
            className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-2.5 sm:gap-3 sm:px-4 ${rowStyle}`}
        >
            <span
                className={`grid shrink-0 place-items-center font-score-number font-bold ${
                    winner
                        ? 'size-8 rounded-lg bg-amber-200 text-sm text-void sm:size-10 sm:text-base'
                        : `min-w-6 text-xs ${highlighted ? 'text-neon-cyan' : 'text-slate-400'}`
                }`}
            >
                <span className="sr-only">Rank </span>
                {String(rank).padStart(2, '0')}
            </span>
            <div className="min-w-0 py-1">
                <div className="flex min-w-0 items-center gap-1.5">
                    <span
                        className={`truncate font-bold ${winner ? 'text-base sm:text-lg' : 'text-sm'}`}
                        title={score.username}
                    >
                        {score.username}
                    </span>
                    {!winner && !score.validated && (
                        <span className="shrink-0 rounded bg-amber-200/10 px-1.5 py-0.5 text-[0.625rem] leading-none text-amber-200">
                            Pending
                        </span>
                    )}
                    {!winner && score.validated && <span className="sr-only">Validated</span>}
                </div>
                {winner && (
                    <p className="text-xs font-medium text-amber-200">{score.validated ? 'Validated' : 'Pending'}</p>
                )}
                <time
                    dateTime={score.submitted_at.replace(' ', 'T')}
                    className="sr-only text-xs text-slate-400 sm:not-sr-only"
                >
                    {score.submitted_at}
                </time>
            </div>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <span
                    className={`font-score-number leading-none font-semibold tracking-tight tabular-nums ${
                        winner
                            ? 'text-lg text-amber-200 min-[360px]:text-2xl sm:text-3xl'
                            : 'text-sm text-white min-[360px]:text-base sm:text-lg'
                    }`}
                >
                    {scoreFormat.format(score.score)}
                </span>
                {score.proof_url && (
                    <a
                        href={score.proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View proof for ${score.username}`}
                        title="View score proof"
                        className="grid size-7 shrink-0 place-items-center rounded-lg border border-slate-dark text-slate-300 hover:border-neon-cyan/60 hover:text-neon-cyan focus-visible:outline-2 focus-visible:outline-neon-cyan sm:size-8"
                    >
                        <svg
                            aria-hidden
                            className="size-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                        >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="1" />
                            <path d="m4 17 4-4 3 3 4-5 5 6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </a>
                )}
            </div>
        </li>
    );
}
