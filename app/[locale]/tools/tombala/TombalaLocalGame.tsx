"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Check,
    Dices,
    Gift,
    Minus,
    Palette,
    RotateCcw,
    Share2,
    Shuffle,
    Sparkles,
    Timer,
    TreePine,
    Trophy,
    UserPlus,
    Users,
    Volume2,
    VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { secureRandomInt } from "@/lib/random";
import { celebrate } from "@/lib/celebrate";
import { trackDraw, trackShare } from "@/lib/analytics/client";
import { SITE_SHARE_SUFFIX } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
    CalledNumberBoard,
    TombalaCardOption,
    TombalaCardView,
    TombalaMomentOverlay,
    scrollPlayAreaIntoView,
    type TombalaMoment,
} from "./TombalaParts";
import styles from "./tombala.module.css";
import type { TombalaSoundName } from "@/lib/tombala/audio";
import { TOMBALA_CARD_THEMES, cardThemeById, type TombalaCardTheme, type TombalaCardThemeId } from "@/lib/tombala/themes";
import {
    CARD_ROWS,
    MAX_PLAYERS,
    MIN_PLAYERS,
    TOMBALA_TOTAL,
    completedRows,
    createNumberPool,
    drawFromPool,
    generateCards,
    type TombalaCard,
} from "@/lib/tombala/logic";

type Phase = "setup" | "choose" | "playing" | "finished";
type Player = { id: string; name: string; card: TombalaCard; themeId: TombalaCardThemeId };
type CardOption = { id: string; card: TombalaCard; theme: TombalaCardTheme };
type FeedItem = { id: number; kind: "cinko" | "tombala"; name: string; line: number };

const DEFAULT_PLAYER_COUNT = 4;
const AUTO_DRAW_MS = 4000;

const defaultNames = (count: number) => Array.from({ length: count }, (_, i) => `Oyuncu ${i + 1}`);

function nextDefaultName(list: string[]): string {
    let n = 1;
    while (list.includes(`Oyuncu ${n}`)) n += 1;
    return `Oyuncu ${n}`;
}

const HOW_STEPS = [
    "Kart seçimi: her oyuncu sırayla renkli kartlar arasından kendi kartını seçer. Her kartta 3 satır × 9 sütun ve 15 sayı bulunur.",
    "\"Sayı Çek\" düğmesine basın ya da boşluk tuşunu kullanın. 1–90 arası sayılar torbadan rastgele çekilir.",
    "Kartlarda çekilen sayılar otomatik işaretlenir. Bir satırdaki 5 sayıyı tamamlayan oyuncu \"Çinko!\" yapar.",
    "Üç satırın tamamını (15 sayı) ilk tamamlayan \"Tombala\" yapar ve oyunu kazanır.",
];

export default function TombalaLocalGame({
    onPlayingChange,
    playSound,
    soundOn = true,
    onToggleSound,
}: {
    onPlayingChange?: (playing: boolean) => void;
    playSound?: (name: TombalaSoundName) => void;
    soundOn?: boolean;
    onToggleSound?: () => void;
} = {}) {
    const [phase, setPhase] = useState<Phase>("setup");
    const [names, setNames] = useState<string[]>(() => defaultNames(DEFAULT_PLAYER_COUNT));
    const [players, setPlayers] = useState<Player[]>([]);
    const [pool, setPool] = useState<number[]>([]);
    const [called, setCalled] = useState<number[]>([]);
    const [autoDraw, setAutoDraw] = useState(false);
    const [feed, setFeed] = useState<FeedItem[]>([]);
    const [winners, setWinners] = useState<{ id: string; name: string }[]>([]);
    const [copied, setCopied] = useState(false);
    const [draftNames, setDraftNames] = useState<string[]>([]);
    const [cardOptions, setCardOptions] = useState<CardOption[]>([]);
    const [picks, setPicks] = useState<string[]>([]);
    const [moments, setMoments] = useState<TombalaMoment[]>([]);
    const momentIdRef = useRef(0);
    const feedIdRef = useRef(0);
    const drawRef = useRef<() => void>(() => {});
    const playRef = useRef<HTMLDivElement | null>(null);

    const inRound = phase === "playing" || phase === "finished";

    useEffect(() => {
        onPlayingChange?.(inRound);
    }, [inRound, onPlayingChange]);

    useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);

    const dismissMoment = useCallback((id: number) => {
        setMoments((prev) => (prev[0]?.id === id ? prev.slice(1) : prev));
    }, []);

    // Bring the board and cards into view as soon as a round starts.
    // Wait a tick: onPlayingChange shrinks the page hero in the parent, which shifts the layout.
    useEffect(() => {
        if (phase !== "playing") return;
        const timer = window.setTimeout(() => scrollPlayAreaIntoView(playRef.current), 80);
        return () => window.clearTimeout(timer);
    }, [phase]);

    const startSelection = useCallback((nameList: string[]) => {
        const normalized = nameList.map((name, index) => name.trim() || `Oyuncu ${index + 1}`);
        const optionCount = Math.min(TOMBALA_CARD_THEMES.length, Math.max(6, normalized.length + 2));
        const cards = generateCards(optionCount);
        const options: CardOption[] = cards.map((card, index) => ({
            id: `option-${index}`,
            card,
            theme: TOMBALA_CARD_THEMES[index % TOMBALA_CARD_THEMES.length],
        }));
        setDraftNames(normalized);
        setCardOptions(options);
        setPicks([]);
        setAutoDraw(false);
        setCopied(false);
        setMoments([]);
        setPhase("choose");
    }, []);

    const finishSelection = (optionIds: string[]) => {
        if (optionIds.length !== draftNames.length) return;
        const chosen = optionIds.map((id) => cardOptions.find((option) => option.id === id));
        if (chosen.some((option) => !option)) return;
        const dealt: Player[] = draftNames.map((name, index) => {
            const option = chosen[index]!;
            return { id: `player-${index}`, name, card: option.card, themeId: option.theme.id };
        });
        setPlayers(dealt);
        setPool(createNumberPool());
        setCalled([]);
        setFeed([]);
        setWinners([]);
        setAutoDraw(false);
        setCopied(false);
        setMoments([]);
        setPhase("playing");
    };

    const startFromSetup = () => startSelection(names);
    const newRound = () =>
        startSelection(players.length > 0 ? players.map((player) => player.name) : draftNames);
    const backToSetup = () => {
        if (draftNames.length > 0) setNames(draftNames);
        setAutoDraw(false);
        setMoments([]);
        setPhase("setup");
    };

    const chooseCard = (optionId: string) => {
        if (picks.includes(optionId) || picks.length >= draftNames.length) return;
        playSound?.("select");
        const nextPicks = [...picks, optionId];
        if (nextPicks.length >= draftNames.length) {
            finishSelection(nextPicks);
        } else {
            setPicks(nextPicks);
        }
    };

    const randomDeal = () => {
        const available = cardOptions.filter((option) => !picks.includes(option.id));
        const needed = draftNames.length - picks.length;
        if (available.length < needed) return;
        playSound?.("select");
        finishSelection([...picks, ...available.slice(0, needed).map((option) => option.id)]);
    };

    const drawNext = useCallback(() => {
        if (phase !== "playing") return;
        const result = drawFromPool(pool, secureRandomInt);
        if (!result) return;

        const { number, remaining } = result;
        playSound?.("draw");
        const nextCalled = [...called, number];
        const nextCalledSet = new Set(nextCalled);
        const prevCalledSet = new Set(called);

        const events: FeedItem[] = [];
        const nextWinners: { id: string; name: string }[] = [];

        for (const player of players) {
            const before = completedRows(player.card, prevCalledSet).length;
            const after = completedRows(player.card, nextCalledSet).length;
            if (after <= before) continue;
            if (after >= CARD_ROWS) {
                nextWinners.push({ id: player.id, name: player.name });
                events.push({ id: ++feedIdRef.current, kind: "tombala", name: player.name, line: CARD_ROWS });
            } else {
                events.push({ id: ++feedIdRef.current, kind: "cinko", name: player.name, line: after });
            }
        }

        setPool(remaining);
        setCalled(nextCalled);
        if (events.length > 0) {
            setFeed((prev) => [...events.slice().reverse(), ...prev].slice(0, 8));
        }

        const newMoments: TombalaMoment[] = events
            .filter((event) => event.kind === "cinko")
            .map((event) => ({
                id: ++momentIdRef.current,
                kind: "cinko",
                names: [event.name],
                line: event.line,
            }));
        if (nextWinners.length > 0) {
            newMoments.push({
                id: ++momentIdRef.current,
                kind: "tombala",
                names: nextWinners.map((winner) => winner.name),
            });
        }
        if (newMoments.length > 0) {
            setMoments((prev) => [...prev, ...newMoments]);
        }

        if (nextWinners.length > 0) {
            setWinners(nextWinners);
            setAutoDraw(false);
            setPhase("finished");
            celebrate({ duration: 3000 });
            trackDraw("tombala", { participants: players.length, winners: nextWinners.length });
            if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                navigator.vibrate([40, 60, 40]);
            }
        }
    }, [called, phase, players, pool, playSound]);

    useEffect(() => {
        drawRef.current = drawNext;
    }, [drawNext]);

    // Auto-draw: one number every 4 seconds while the game is running.
    useEffect(() => {
        if (!autoDraw || phase !== "playing") return;
        const timer = window.setInterval(() => drawRef.current(), AUTO_DRAW_MS);
        return () => window.clearInterval(timer);
    }, [autoDraw, phase]);

    // Space bar draws the next number while playing (buttons keep their native behaviour).
    useEffect(() => {
        if (phase !== "playing") return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.code !== "Space" || event.repeat) return;
            const target = event.target as HTMLElement | null;
            if (target) {
                const tag = target.tagName;
                if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || target.isContentEditable) return;
            }
            event.preventDefault();
            if (!autoDraw) drawRef.current();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [autoDraw, phase]);

    const lastNumber = called.length > 0 ? called[called.length - 1] : null;
    const remainingCount = pool.length;
    const winnerIds = useMemo(() => new Set(winners.map((winner) => winner.id)), [winners]);

    const setName = (index: number, value: string) =>
        setNames((prev) => prev.map((name, i) => (i === index ? value : name)));
    const addPlayer = () =>
        setNames((prev) => (prev.length >= MAX_PLAYERS ? prev : [...prev, nextDefaultName(prev)]));
    const removePlayer = (index: number) =>
        setNames((prev) => (prev.length <= MIN_PLAYERS ? prev : prev.filter((_, i) => i !== index)));

    const shareResult = async () => {
        if (winners.length === 0) return;
        const text = `Tombala! ${winners.map((winner) => winner.name).join(", ")} kazandı. ${SITE_SHARE_SUFFIX}`;
        trackShare("tombala");
        if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
            try {
                await navigator.share({ text });
                return;
            } catch {
                /* user cancelled */
            }
        }
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            /* clipboard unavailable */
        }
    };

    const availableOptions = cardOptions.filter((option) => !picks.includes(option.id));
    const currentPlayerName = draftNames[picks.length] ?? "";

    if (phase === "choose") {
        return (
            <div className="mx-auto max-w-4xl space-y-5">
                <section className={cn(styles.panel, "p-5 sm:p-7")}>
                    <span className={styles.panelAccent} aria-hidden="true" />
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D62839] to-[#8E101B] text-white shadow-[0_8px_18px_-10px_rgba(182,23,34,0.8)] ring-1 ring-[#FFE08A]/40">
                                <Palette className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                                <h2 className="font-heading text-headline-md text-[var(--text-primary)]">
                                    Renkli Kartını Seç
                                </h2>
                                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                                    Her oyuncu sırayla renkli kartlardan kendi kartını seçer. Rengini ve sayılarını
                                    beğendiğin kartı seçebilirsin.
                                </p>
                            </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-santa-red/10 px-3 py-1 text-label-sm font-bold tabular-nums text-santa-red ring-1 ring-santa-red/15">
                            {picks.length} / {draftNames.length} seçildi
                        </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        {draftNames.map((name, index) => {
                            const pickedOption = picks[index]
                                ? cardOptions.find((option) => option.id === picks[index])
                                : null;
                            const done = Boolean(pickedOption);
                            const current = index === picks.length && !done;
                            return (
                                <span
                                    key={`${name}-${index}`}
                                    className={cn(
                                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                        current
                                            ? "border-santa-red/45 bg-santa-red/10 text-santa-red shadow-sm"
                                            : done
                                              ? "border-[var(--border-light)] bg-[var(--surface-2)]/70 text-[var(--text-secondary)]"
                                              : "border-[var(--border-light)] text-[var(--text-muted)]"
                                    )}
                                >
                                    {pickedOption ? (
                                        <span
                                            aria-hidden="true"
                                            className="h-2.5 w-2.5 rounded-full ring-1 ring-white/70"
                                            style={{
                                                background: `linear-gradient(135deg, ${pickedOption.theme.accent}, ${pickedOption.theme.dark})`,
                                            }}
                                        />
                                    ) : (
                                        <span
                                            className="flex h-4 w-4 items-center justify-center rounded-full bg-santa-red/10 text-[9px] font-black text-santa-red"
                                            aria-hidden="true"
                                        >
                                            {index + 1}
                                        </span>
                                    )}
                                    {name}
                                    {done && <Check className="h-3 w-3 text-santa-red" aria-hidden="true" />}
                                </span>
                            );
                        })}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-santa-red/20 bg-santa-red/5 px-4 py-3 text-sm font-bold text-[var(--text-primary)]">
                        <Sparkles className="h-4 w-4 text-[#E09600]" aria-hidden="true" />
                        Sıra: <span className="text-santa-red">{currentPlayerName}</span>
                        <span className="font-medium text-[var(--text-secondary)]">— bir kart seç</span>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {availableOptions.map((option) => (
                            <TombalaCardOption
                                key={option.id}
                                card={option.card}
                                theme={option.theme}
                                onSelect={() => chooseCard(option.id)}
                                ariaLabel={`${currentPlayerName} için ${option.theme.name} renkli kartı seç`}
                            />
                        ))}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--border-light)] pt-4">
                        <button
                            type="button"
                            onClick={randomDeal}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-3.5 py-2 text-label-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                        >
                            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                            Rastgele Dağıt
                        </button>
                        <button
                            type="button"
                            onClick={backToSetup}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-3.5 py-2 text-label-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                        >
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            Oyuncuları Değiştir
                        </button>
                    </div>
                </section>
            </div>
        );
    }

    return phase === "setup" ? (
                    <div className="mx-auto max-w-3xl space-y-5">
                        <section className={cn(styles.panel, "shadow-xl shadow-santa-red/5")}>
                            <span className={styles.panelAccent} aria-hidden="true" />
                            <div className="flex items-start gap-3 border-b border-dashed border-[var(--border-light)] px-5 py-4 sm:px-7">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D62839] to-[#8E101B] text-white shadow-[0_8px_18px_-10px_rgba(182,23,34,0.8)] ring-1 ring-[#FFE08A]/40">
                                    <Users className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                    <h2 className="flex items-center gap-2 font-heading text-headline-md text-[var(--text-primary)]">
                                        Oyuncular
                                        <Sparkles className="h-4 w-4 text-[#E09600]" aria-hidden="true" />
                                    </h2>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        Aynı ekranda {MIN_PLAYERS}–{MAX_PLAYERS} kişi oynayabilir. Aşağıdaki alanlara
                                        oyuncu isimlerini yazın; sonra herkes sırayla renkli kartlardan kendi kartını
                                        seçer.
                                    </p>
                                </div>
                            </div>
                            <div className="space-y-4 p-5 sm:p-7">
                                <p className="flex items-center gap-2 rounded-xl border border-santa-red/20 bg-santa-red/5 px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                                    <Sparkles className="h-4 w-4 shrink-0 text-[#E09600]" aria-hidden="true" />
                                    Oyuncu isimlerini doldur, ardından kart seçimine geç.
                                </p>
                                <div className="space-y-2.5">
                                    {names.map((name, index) => (
                                        <div
                                            key={index}
                                            className="flex items-center gap-2 rounded-2xl border border-transparent px-0.5 py-0.5 transition-colors hover:border-[var(--border-light)] hover:bg-[var(--surface-2)]/50 sm:gap-3"
                                        >
                                            <span
                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D62839] to-[#8E101B] font-heading text-sm font-extrabold text-white shadow-[0_6px_14px_-8px_rgba(142,16,27,0.85)] ring-2 ring-[#FFE08A]/55"
                                                aria-hidden="true"
                                            >
                                                {index + 1}
                                            </span>
                                            <label htmlFor={`tombala-player-${index}`} className="sr-only">
                                                Oyuncu {index + 1} adı
                                            </label>
                                            <Input
                                                id={`tombala-player-${index}`}
                                                type="text"
                                                value={name}
                                                maxLength={24}
                                                onChange={(event) => setName(index, event.target.value)}
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter") startFromSetup();
                                                }}
                                                placeholder={`Oyuncu ${index + 1}`}
                                                className="min-w-0 flex-1 focus:border-santa-red/40"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removePlayer(index)}
                                                disabled={names.length <= MIN_PLAYERS}
                                                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-light)] bg-[var(--card-bg)] text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:bg-santa-red/5 hover:text-santa-red disabled:pointer-events-none disabled:opacity-35"
                                                aria-label={`${name.trim() || `Oyuncu ${index + 1}`} adlı oyuncuyu kaldır`}
                                            >
                                                <Minus className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <button
                                        type="button"
                                        onClick={addPlayer}
                                        disabled={names.length >= MAX_PLAYERS}
                                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[var(--border-medium)] bg-[var(--card-bg)] px-3.5 py-2 text-label-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/50 hover:bg-santa-red/5 hover:text-santa-red disabled:pointer-events-none disabled:opacity-40"
                                    >
                                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Oyuncu Ekle
                                    </button>
                                    <p className="inline-flex items-center gap-1.5 text-label-sm font-semibold text-[var(--text-muted)]">
                                        <Users className="h-3.5 w-3.5 text-santa-red/70" aria-hidden="true" />
                                        {names.length} oyuncu
                                    </p>
                                </div>

                                <Button
                                    onClick={startFromSetup}
                                    size="lg"
                                    className="ys-festive-cta w-full bg-gradient-to-r from-[#C91E2B] via-[#B61722] to-[#96111D] shadow-[0_14px_30px_-14px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35"
                                >
                                    <Shuffle className="h-5 w-5" aria-hidden="true" />
                                    Kart Seçimine Geç
                                </Button>
                            </div>
                        </section>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <section className={cn(styles.panel, "p-6")}>
                                <span className={styles.panelAccent} aria-hidden="true" />
                                <h2 className="mb-4 flex items-center gap-2 font-heading text-headline-md text-[var(--text-primary)]">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-santa-red/10 text-santa-red">
                                        <Dices className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                    Nasıl oynanır?
                                </h2>
                                <ol className="space-y-3">
                                    {HOW_STEPS.map((step, i) => (
                                        <li key={i} className="flex gap-3 text-[var(--text-secondary)]">
                                            <span
                                                className={cn(
                                                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-heading text-xs font-black text-white shadow-sm",
                                                    i === HOW_STEPS.length - 1
                                                        ? "bg-gradient-to-br from-[#F2C14E] to-[#B97A00] text-[#3B2600] ring-1 ring-[#FFE08A]"
                                                        : "bg-gradient-to-br from-[#D62839] to-[#8E101B] ring-1 ring-[#FFE08A]/35"
                                                )}
                                            >
                                                {i + 1}
                                            </span>
                                            <span className="pt-0.5 text-body-md leading-relaxed">{step}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>

                            <section className={cn(styles.panel, "p-6")}>
                                <span className={styles.panelAccent} aria-hidden="true" />
                                <h2 className="mb-3 flex items-center gap-2 font-heading text-headline-md text-[var(--text-primary)]">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E09600]/15 text-[#B97A00] dark:text-[#FFD166]">
                                        <TreePine className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                    Tombala Hakkında
                                </h2>
                                <p className="text-body-md leading-relaxed text-[var(--text-secondary)]">
                                    Tombala, yılbaşı gecelerinin ve aile toplantılarının klasik şans oyunudur. 1–90 arası
                                    sayılar torbadan tek tek çekilir, her oyuncu kendi kartındaki sayıları işaretler. İlk
                                    satırını tamamlayan çinko yapar; tüm kartını ilk tamamlayan tombala diyerek oyunu
                                    kazanır.
                                </p>
                                <p className="mt-4 text-label-sm leading-relaxed text-[var(--text-muted)]">
                                    Adil oyun: sayılar ve kartlar tarayıcınızın kriptografik rastgele sayı üreteciyle
                                    (crypto.getRandomValues) oluşturulur. Her sayı yalnızca bir kez çekilir, isimler
                                    cihazınızdan çıkmaz.
                                </p>
                                <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#E09600]/40 bg-[#E09600]/10 px-3 py-2.5 text-label-sm leading-relaxed text-[var(--text-secondary)]">
                                    <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B97A00] dark:text-[#FFD166]" aria-hidden="true" />
                                    <span>
                                        <strong>Yalnızca eğlence amaçlıdır:</strong> Para, bahis, ödül veya herhangi bir
                                        maddi kazanç yoktur. Oyun ücretsizdir ve yalnızca aile ve arkadaşlarınızla yılbaşı
                                        gibi özel günlerde eğlenmeniz için hazırlanmıştır.
                                    </span>
                                </p>
                            </section>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-5">
                        <TombalaMomentOverlay
                            moment={moments[0] ?? null}
                            onDone={dismissMoment}
                            playSound={playSound}
                        />

                        {phase === "finished" && winners.length > 0 && (
                            <section
                                className={cn(styles.winnerBanner, "animate-fade-in p-5 text-center sm:p-6")}
                                aria-live="assertive"
                            >
                                <div className="relative mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-[#FFE08A] ring-1 ring-[#FFE08A]/50 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.5)]">
                                    <Trophy className="h-6 w-6" aria-hidden="true" />
                                </div>
                                <p className="relative mb-1 text-label-sm font-bold uppercase tracking-[0.22em] text-[#FFE08A]">
                                    Tombala!
                                </p>
                                <h2 className="relative font-heading text-3xl font-black tracking-tight text-white sm:text-4xl">
                                    {winners.map((winner) => winner.name).join(", ")}
                                </h2>
                                <p className="relative mt-1.5 text-sm text-white/85">
                                    Tüm kartı ilk tamamlayan kazanan!
                                </p>
                                <div className="relative mt-4 flex flex-wrap justify-center gap-2">
                                    <button
                                        type="button"
                                        onClick={newRound}
                                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-santa-red shadow-lg transition hover:bg-red-50"
                                    >
                                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                        Yeni Oyun
                                    </button>
                                    <button
                                        type="button"
                                        onClick={shareResult}
                                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
                                    >
                                        {copied ? (
                                            <Check className="h-4 w-4" aria-hidden="true" />
                                        ) : (
                                            <Share2 className="h-4 w-4" aria-hidden="true" />
                                        )}
                                        {copied ? "Kopyalandı!" : "Paylaş"}
                                    </button>
                                </div>
                            </section>
                        )}

                        {/* Board and cards share one screen on desktop; on mobile the call area is compact and cards scroll in the remaining space. */}
                        <div
                            ref={playRef}
                            className="flex h-[calc(100dvh-80px)] min-h-[480px] scroll-mt-[72px] flex-col gap-2.5 sm:grid sm:h-auto sm:min-h-0 sm:scroll-mt-24 sm:grid-cols-1 sm:gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start"
                        >
                        <div className="shrink-0 space-y-2.5 sm:space-y-4 lg:sticky lg:top-20">
                        {/* Caller */}
                        <section className={cn(styles.stage, "overflow-hidden")}>
                            <span className={styles.panelAccent} aria-hidden="true" />
                            <div className="relative overflow-hidden px-3 pb-3 pt-3 sm:px-6 sm:pb-5 sm:pt-6 lg:pb-4 lg:pt-4">
                                <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#E09600]/10 blur-3xl" />
                                <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-santa-red/10 blur-3xl" />
                                <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap sm:flex-row sm:justify-between sm:gap-5 lg:gap-3">
                                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:shrink-0 sm:flex-initial sm:gap-5 lg:gap-3">
                                        <div
                                            className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center sm:h-32 sm:w-32 lg:h-20 lg:w-20"
                                            aria-live="polite"
                                            aria-atomic="true"
                                        >
                                            <span className={styles.ballHalo} aria-hidden="true" />
                                            <div
                                                key={lastNumber ?? "empty"}
                                                className={cn(
                                                    styles.ball,
                                                    styles.ballPop,
                                                    "h-[56px] w-[56px] font-heading text-[26px] font-black leading-none tabular-nums tracking-tight sm:h-28 sm:w-28 sm:text-6xl lg:h-16 lg:w-16 lg:text-3xl"
                                                )}
                                            >
                                                {lastNumber ?? "—"}
                                            </div>
                                        </div>
                                        <div className="min-w-0">
                                            <p className="inline-flex items-center gap-1.5 rounded-full bg-santa-red/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-santa-red ring-1 ring-santa-red/15 sm:px-2.5 sm:py-1 sm:text-[10px] sm:tracking-[0.16em]">
                                                <span className="h-1.5 w-1.5 rounded-full bg-santa-red" aria-hidden="true" />
                                                {phase === "finished"
                                                    ? "Oyun bitti"
                                                    : lastNumber === null
                                                      ? "Tombala hazır"
                                                      : "Son çekilen sayı"}
                                            </p>
                                            <p className="mt-0.5 font-heading text-lg font-extrabold leading-tight tabular-nums text-[var(--text-primary)] sm:mt-2 sm:text-3xl">
                                                {called.length}{" "}
                                                <span className="text-[var(--text-muted)]">/ {TOMBALA_TOTAL}</span>
                                            </p>
                                            <p className="text-[11px] leading-tight text-[var(--text-secondary)] sm:text-sm">
                                                {remainingCount > 0
                                                    ? `Torbada ${remainingCount} sayı kaldı`
                                                    : "Torba boşaldı"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="contents sm:flex sm:flex-col sm:items-end sm:gap-2">
                                        <Button
                                            onClick={drawNext}
                                            disabled={phase !== "playing" || autoDraw}
                                            size="lg"
                                            className="ys-festive-cta ml-auto h-[48px] w-auto shrink-0 bg-gradient-to-r from-[#C91E2B] via-[#B61722] to-[#96111D] px-3 py-0 text-sm shadow-[0_14px_30px_-14px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35 sm:ml-0 sm:h-auto sm:min-w-[230px] sm:w-auto sm:px-10 sm:py-4 sm:text-lg"
                                        >
                                            <Dices
                                                className={cn("h-5 w-5 shrink-0", autoDraw && "animate-spin")}
                                                aria-hidden="true"
                                            />
                                            <span className="sm:hidden">{autoDraw ? "Çekiliyor..." : "Sayı Çek"}</span>
                                            <span className="hidden sm:inline">
                                                {autoDraw ? "Otomatik çekiliyor..." : "Sayı Çek"}
                                            </span>
                                        </Button>

                                        <div className={cn("flex w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:justify-end sm:gap-2 sm:overflow-visible sm:pb-0", styles.noScrollbar)}>
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={autoDraw}
                                                onClick={() => setAutoDraw((value) => !value)}
                                                disabled={phase !== "playing"}
                                                className={cn(
                                                    "inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 sm:gap-1.5 sm:px-3 sm:text-[11px]",
                                                    autoDraw
                                                        ? "border-[#E09600]/60 bg-[#E09600]/15 text-[#8a5d00] shadow-sm dark:text-[#FFD166]"
                                                        : "border-[var(--border-medium)] bg-[var(--card-bg)] text-[var(--text-secondary)] hover:border-santa-red/40 hover:text-santa-red"
                                                )}
                                            >
                                                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                                <span className="sm:hidden">Oto: {autoDraw ? "Açık" : "Kapalı"}</span>
                                                <span className="hidden sm:inline">
                                                    Otomatik çek (4 sn): {autoDraw ? "Açık" : "Kapalı"}
                                                </span>
                                            </button>
                                            {onToggleSound && (
                                                <button
                                                    type="button"
                                                    onClick={onToggleSound}
                                                    aria-pressed={soundOn}
                                                    aria-label={soundOn ? "Sesi kapat" : "Sesi aç"}
                                                    className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-2 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red sm:gap-1.5 sm:px-3 sm:text-[11px]"
                                                >
                                                    {soundOn ? (
                                                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                    ) : (
                                                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                                                    )}
                                                    Ses {soundOn ? "açık" : "kapalı"}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={newRound}
                                                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-2 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red sm:gap-1.5 sm:px-3 sm:text-[11px]"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                                <span className="sm:hidden">Yeni Kart</span>
                                                <span className="hidden sm:inline">Yeni Kartlar</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={backToSetup}
                                                aria-label="Oyuncuları Değiştir"
                                                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-2 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red sm:gap-1.5 sm:px-3 sm:text-[11px]"
                                            >
                                                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                                <span className="sm:hidden">Oyuncular</span>
                                                <span className="hidden sm:inline">Oyuncuları Değiştir</span>
                                            </button>
                                        </div>
                                        {phase === "playing" && !autoDraw && (
                                            <p className="hidden text-center text-[11px] text-[var(--text-muted)] sm:block sm:text-end">
                                                İpucu: Boşluk tuşu da sayı çeker.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="relative mt-2.5 h-1.5 overflow-hidden rounded-full border border-[var(--border-light)] bg-[var(--surface-2)] sm:mt-5 sm:h-2.5 lg:mt-3">
                                    <div
                                        className={cn(
                                            styles.progressSheen,
                                            "h-full rounded-full bg-gradient-to-r from-santa-red via-[#E09600] to-[#F2C14E] transition-[width] duration-500"
                                        )}
                                        style={{ width: `${(called.length / TOMBALA_TOTAL) * 100}%` }}
                                    />
                                </div>

                                {feed.length > 0 && (
                                    <ul className={cn("relative mt-2 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:mt-3 sm:flex-wrap sm:overflow-visible sm:pb-0", styles.noScrollbar)} aria-live="polite">
                                        {feed.slice(0, 4).map((item) => (
                                            <li
                                                key={item.id}
                                                className={cn(
                                                    "animate-fade-in inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                                                    item.kind === "tombala"
                                                        ? "bg-gradient-to-r from-[#C91E2B] to-[#8E101B] text-white shadow-sm ring-1 ring-[#FFE08A]/35"
                                                        : "border border-[#E09600]/35 bg-[#E09600]/15 text-[#8a5d00] dark:text-[#FFD166]"
                                                )}
                                            >
                                                {item.kind === "tombala" ? "🏆" : "✨"} {item.name}:{" "}
                                                {item.kind === "tombala" ? "TOMBALA!" : `${item.line}. Çinko!`}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </section>

                        <CalledNumberBoard called={called} lastNumber={lastNumber} />
                        </div>

                        {/* Player cards */}
                        <section aria-label="Tombala kartları" className="flex min-h-0 min-w-0 flex-1 flex-col sm:block">
                            <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 sm:mb-3">
                                <h2 className="flex items-center gap-2 font-heading text-lg text-[var(--text-primary)] sm:text-headline-md">
                                    <Sparkles className="h-4 w-4 text-[#E09600]" aria-hidden="true" />
                                    Kartlar
                                </h2>
                                <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-light)] bg-[var(--card-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] sm:px-2.5 sm:py-1 sm:text-[11px]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#E09600]" aria-hidden="true" />
                                    <span className="sm:hidden">
                                        {players.length} kart{players.length > 2 ? " · kaydır" : ""}
                                    </span>
                                    <span className="hidden sm:inline">Çekilen sayılar otomatik işaretlenir</span>
                                </p>
                            </div>
                            <div className={cn("flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-0.5 pb-0.5 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 lg:grid-cols-1 xl:grid-cols-2", styles.noScrollbar)}>
                                {players.map((player) => (
                                    <TombalaCardView
                                        key={player.id}
                                        playerName={player.name}
                                        card={player.card}
                                        called={called}
                                        lastNumber={lastNumber}
                                        isWinner={phase === "finished" && winnerIds.has(player.id)}
                                        theme={cardThemeById(player.themeId)}
                                    />
                                ))}
                            </div>
                        </section>
                        </div>
                    </div>
                );
}
