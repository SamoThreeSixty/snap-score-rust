import { Link } from '@inertiajs/react';
import { type PointerEvent, useRef, useState } from 'react';

export interface ScoreMachine {
    id: number;
    name: string;
    game_title?: string;
    image_url?: string | null;
}

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function searchable(value: string) {
    return value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
}

export function MachinePicker({
    machines,
    selectedId,
    location,
    onSelect,
    onUnavailable,
}: {
    machines: ScoreMachine[];
    selectedId: number | null;
    location: string | null;
    onSelect: () => void;
    onUnavailable: (machine: ScoreMachine) => void;
}) {
    const [search, setSearch] = useState('');
    const [currentLetter, setCurrentLetter] = useState<string | null>(null);
    const viewport = useRef<HTMLDivElement>(null);
    const sections = useRef(new Map<string, HTMLElement>());
    const jumpPosition = useRef<number | null>(null);
    const pointer = useRef<number | null>(null);

    const query = searchable(search.trim());
    const matches = machines
        .filter((machine) =>
            [machine.name, machine.game_title ?? ''].some((value) => searchable(value).includes(query)),
        )
        .sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id);
    const groups = new Map<string, ScoreMachine[]>();
    for (const machine of matches) {
        const letter =
            searchable(machine.name.trim())
                .match(/^[a-z]/)?.[0]
                ?.toUpperCase() ?? '#';
        const group = groups.get(letter) ?? [];
        group.push(machine);
        groups.set(letter, group);
    }
    const letters = alphabet.filter((letter) => groups.has(letter));
    const activeLetter = currentLetter && groups.has(currentLetter) ? currentLetter : letters[0];

    function jumpTo(letter: string) {
        const list = viewport.current;
        const section = sections.current.get(letter);
        if (!list || !section) return;

        list.scrollTop = section.offsetTop;
        jumpPosition.current = list.scrollTop;
        setCurrentLetter(letter);
    }

    function syncIndex() {
        const list = viewport.current;
        if (!list || list.scrollTop === jumpPosition.current) return;

        jumpPosition.current = null;
        let visible = letters[0];
        for (const letter of letters) {
            if ((sections.current.get(letter)?.offsetTop ?? Infinity) > list.scrollTop + 2) break;
            visible = letter;
        }
        setCurrentLetter(visible ?? null);
    }

    function dragIndex(event: PointerEvent<HTMLElement>) {
        const target = document
            .elementFromPoint(event.clientX, event.clientY)
            ?.closest<HTMLButtonElement>('button[data-letter]');
        if (target?.dataset.letter && !target.disabled && target.dataset.letter !== activeLetter) {
            jumpTo(target.dataset.letter);
        }
    }

    function changeSearch(value: string) {
        setSearch(value);
        setCurrentLetter(null);
        jumpPosition.current = null;
        if (viewport.current) viewport.current.scrollTop = 0;
    }

    return (
        <section aria-labelledby="machine-picker-heading" className="min-w-0">
            <header className="pb-3">
                <h2
                    id="machine-picker-heading"
                    className="font-score-display text-5xl leading-none font-bold tracking-tight text-white"
                >
                    Machines
                </h2>
                {location && (
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-slate-300">
                        {location}
                        <Link
                            href="/locations/select"
                            className="font-semibold text-neon-cyan hover:text-white sm:hidden"
                        >
                            Change
                        </Link>
                    </p>
                )}
            </header>

            <div className="mb-3 flex items-center gap-2 rounded-xl border border-slate-600/70 bg-surface px-3 focus-within:border-neon-cyan">
                <svg
                    aria-hidden
                    className="size-5 shrink-0 text-slate-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                >
                    <circle cx="10.5" cy="10.5" r="6.5" />
                    <path d="m16 16 4.5 4.5" strokeLinecap="round" />
                </svg>
                <input
                    id="machine-search"
                    type="search"
                    aria-label="Search machines"
                    placeholder="Search machines"
                    value={search}
                    onChange={(event) => changeSearch(event.target.value)}
                    className="h-11 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-slate-400"
                />
            </div>

            {letters.length === 0 ? (
                <p className="rounded-xl border border-slate-dark bg-surface p-4 text-sm text-slate-300" role="status">
                    {query ? 'No machines match your search.' : 'No machines are listed at this location yet.'}
                </p>
            ) : (
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_2rem] items-start gap-2">
                    <div
                        ref={viewport}
                        onScroll={syncIndex}
                        aria-label="Machine list"
                        tabIndex={0}
                        className="relative max-h-[max(18rem,calc(100dvh-13rem))] space-y-3 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-color:#484d63_transparent] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-neon-cyan/80"
                    >
                        {letters.map((letter) => (
                            <section
                                key={letter}
                                ref={(section) => {
                                    if (section) sections.current.set(letter, section);
                                    else sections.current.delete(letter);
                                }}
                                aria-label={`Machines starting with ${letter}`}
                                className="space-y-1.5"
                            >
                                <h2 className="flex items-center gap-2 font-score-number text-xs font-semibold text-neon-cyan">
                                    {letter}
                                    <span className="h-px flex-1 bg-slate-dark" aria-hidden />
                                </h2>
                                <ul className="space-y-1.5">
                                    {groups.get(letter)?.map((machine) => (
                                        <li key={machine.id}>
                                            <Link
                                                href={`/scores?machine=${machine.id}`}
                                                preserveState
                                                onSuccess={onSelect}
                                                onNetworkError={() => {
                                                    onUnavailable(machine);
                                                    return false;
                                                }}
                                                aria-current={selectedId === machine.id ? 'true' : undefined}
                                                className="group flex min-h-20 items-center gap-3 rounded-xl border border-slate-dark bg-surface p-2 pr-3 transition-colors hover:border-neon-cyan/50 hover:bg-slate-dark/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon-cyan lg:aria-[current=true]:border-neon-cyan/65 lg:aria-[current=true]:bg-neon-cyan/10"
                                            >
                                                <MachinePhoto
                                                    machine={machine}
                                                    className="h-16 w-16 shrink-0 rounded-lg min-[360px]:w-[4.5rem]"
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block font-score-display text-[1.65rem] leading-none font-bold wrap-break-word text-white">
                                                        {machine.name}
                                                    </span>
                                                    {machine.game_title && machine.game_title !== machine.name && (
                                                        <span className="mt-1 block truncate text-xs text-slate-300">
                                                            {machine.game_title}
                                                        </span>
                                                    )}
                                                </span>
                                                <svg
                                                    aria-hidden
                                                    viewBox="0 0 16 16"
                                                    className="size-4 shrink-0 text-slate-400 group-hover:text-neon-cyan"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.6"
                                                >
                                                    <path
                                                        d="m6 4 4 4-4 4"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                </svg>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>

                    <nav
                        aria-label="Jump to machine letter"
                        className="flex max-h-[calc(100dvh-13rem)] touch-none flex-col items-center rounded-full border border-slate-dark bg-surface px-0.5 py-1 select-none"
                        onPointerDown={(event) => {
                            if (event.pointerType === 'mouse') return;
                            pointer.current = event.pointerId;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            dragIndex(event);
                        }}
                        onPointerMove={(event) => {
                            if (pointer.current === event.pointerId) dragIndex(event);
                        }}
                        onLostPointerCapture={() => {
                            pointer.current = null;
                        }}
                    >
                        {alphabet.map((letter) => {
                            const available = groups.has(letter);
                            return (
                                <button
                                    key={letter}
                                    type="button"
                                    data-letter={letter}
                                    aria-label={`Jump to ${letter}`}
                                    aria-current={letter === activeLetter ? 'location' : undefined}
                                    disabled={!available}
                                    onClick={() => jumpTo(letter)}
                                    className="grid h-[clamp(0.8rem,calc((100dvh-14rem)/27),1.3rem)] w-full shrink-0 place-items-center rounded-full font-score-number text-[0.64rem] leading-none font-semibold text-neon-cyan focus-visible:outline-2 focus-visible:outline-white disabled:text-slate-500 aria-[current=location]:bg-neon-cyan aria-[current=location]:text-void"
                                >
                                    {letter}
                                </button>
                            );
                        })}
                    </nav>
                </div>
            )}
        </section>
    );
}

export function MachinePhoto({
    machine,
    className,
    eager = false,
}: {
    machine: ScoreMachine;
    className: string;
    eager?: boolean;
}) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const url = machine.image_url?.trim();

    return (
        <div className={`${className} grid place-items-center overflow-hidden bg-slate-dark`}>
            {url && url !== failedUrl ? (
                <img
                    src={url}
                    alt={`${machine.name} cabinet`}
                    loading={eager ? 'eager' : 'lazy'}
                    decoding="async"
                    onError={() => setFailedUrl(url)}
                    className="size-full object-cover object-[center_38%]"
                />
            ) : (
                <div
                    aria-hidden
                    className="flex h-2/3 w-1/3 min-w-5 flex-col gap-0.5 rounded-sm border border-slate-400/65 bg-void p-0.5"
                >
                    <div className="h-1.5 rounded-xs bg-neon-cyan/70" />
                    <div className="flex-1 rounded-xs border border-slate-400/40 bg-neon-cyan/10" />
                    <div className="h-1.5 rounded-xs border-t border-neon-pink/70" />
                    <div className="flex-1 bg-slate-dark" />
                </div>
            )}
        </div>
    );
}
