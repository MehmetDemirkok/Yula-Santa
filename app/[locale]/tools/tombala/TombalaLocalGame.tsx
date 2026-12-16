"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Check,
    Dices,
    Minus,
    RotateCcw,
    Share2,
    Shuffle,
    Timer,
    UserPlus,
    Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { secureRandomInt } from "@/lib/random";
import { celebrate } from "@/lib/celebrate";
import { trackDraw, trackShare } from "@/lib/analytics/client";
import { SITE_SHARE_SUFFIX } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CalledNumberBoard, TombalaCardView } from "./TombalaParts";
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

type Phase = "setup" | "playing" | "finished";
type Player = { id: string; name: string; card: TombalaCard };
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
    "Kartları dağıtın: her oyuncuya 3 satır × 9 sütunluk, 15 sayılı bir kart verilir.",
    "\"Sayı Çek\" düğmesine basın ya da boşluk tuşunu kullanın. 1–90 arası sayılar torbadan rastgele çekilir.",
    "Kartlarda çekilen sayılar otomatik işaretlenir. Bir satırdaki 5 sayıyı tamamlayan oyuncu \"Çinko!\" yapar.",
    "Üç satırın tamamını (15 sayı) ilk tamamlayan \"Tombala\" yapar ve oyunu kazanır.",
];

export default function TombalaLocalGame() {
    const [phase, setPhase] = useState<Phase>("setup");
    const [names, setNames] = useState<string[]>(() => defaultNames(DEFAULT_PLAYER_COUNT));
    const [players, setPlayers] = useState<Player[]>([]);
    const [pool, setPool] = useState<number[]>([]);
    const [called, setCalled] = useState<number[]>([]);
    const [autoDraw, setAutoDraw] = useState(false);
    const [feed, setFeed] = useState<FeedItem[]>([]);
    const [winners, setWinners] = useState<{ id: string; name: string }[]>([]);
    const [copied, setCopied] = useState(false);
    const feedIdRef = useRef(0);
    const drawRef = useRef<() => void>(() => {});

    const dealFor = useCallback((nameList: string[]) => {
        const cards = generateCards(nameList.length);
        const dealt: Player[] = nameList.map((name, index) => ({
            id: `player-${index}`,
            name: name.trim() || `Oyuncu ${index + 1}`,
            card: cards[index],
        }));
        setPlayers(dealt);
        setPool(createNumberPool());
        setCalled([]);
        setFeed([]);
        setWinners([]);
        setAutoDraw(false);
        setCopied(false);
        setPhase("playing");
    }, []);

    const startFromSetup = () => dealFor(names);
    const newRound = () => dealFor(players.map((player) => player.name));
    const backToSetup = () => {
        setAutoDraw(false);
        setPhase("setup");
    };

    const drawNext = useCallback(() => {
        if (phase !== "playing") return;
        const result = drawFromPool(pool, secureRandomInt);
        if (!result) return;

        const { number, remaining } = result;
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
    }, [called, phase, players, pool]);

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

    return phase === "setup" ? (
                    <div className="mx-auto max-w-3xl space-y-5">
                        <section className="ys-card overflow-hidden shadow-xl shadow-santa-red/5">
                            <div className="border-b border-[var(--border-light)] px-5 py-4 sm:px-7">
                                <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Oyuncular</h2>
                                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                    Aynı ekranda {MIN_PLAYERS}–{MAX_PLAYERS} üye oynayabilir. Her oyuncuya rastgele bir kart dağıtılır. Bu mod ekipsizdir; oyun sadece üyelere açıktır.
                                </p>
                            </div>
                            <div className="space-y-4 p-5 sm:p-7">
                                <div className="space-y-2.5">
                                    {names.map((name, index) => (
                                        <div key={index} className="flex items-center gap-2 sm:gap-3">
                                            <span
                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-santa-red/10 font-heading text-sm font-extrabold text-santa-red"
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
                                                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-light)] text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:text-santa-red disabled:pointer-events-none disabled:opacity-35"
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
                                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-light)] px-3.5 py-2 text-label-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red disabled:pointer-events-none disabled:opacity-40"
                                    >
                                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Oyuncu Ekle
                                    </button>
                                    <p className="text-label-sm text-[var(--text-muted)]">{names.length} oyuncu</p>
                                </div>

                                <Button onClick={startFromSetup} size="lg" className="w-full">
                                    <Shuffle className="h-5 w-5" aria-hidden="true" />
                                    Kartları Dağıt ve Başla
                                </Button>
                            </div>
                        </section>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <section className="ys-card p-6">
                                <h2 className="mb-4 font-heading text-headline-md text-[var(--text-primary)]">
                                    Nasıl oynanır?
                                </h2>
                                <ol className="space-y-3">
                                    {HOW_STEPS.map((step, i) => (
                                        <li key={i} className="flex gap-3 text-[var(--text-secondary)]">
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-santa-red/10 text-sm font-bold text-santa-red">
                                                {i + 1}
                                            </span>
                                            <span className="pt-0.5 text-body-md leading-relaxed">{step}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>

                            <section className="ys-card p-6">
                                <h2 className="mb-3 font-heading text-headline-md text-[var(--text-primary)]">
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
                                <p className="mt-3 rounded-xl border border-[#E09600]/40 bg-[#E09600]/10 px-3 py-2.5 text-label-sm leading-relaxed text-[var(--text-secondary)]">
                                    <strong>Yalnızca eğlence amaçlıdır:</strong> Para, bahis, ödül veya herhangi bir
                                    maddi kazanç yoktur. Oyun ücretsizdir ve yalnızca aile ve arkadaşlarınızla yılbaşı
                                    gibi özel günlerde eğlenmeniz için hazırlanmıştır.
                                </p>
                            </section>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-5">
                        {phase === "finished" && winners.length > 0 && (
                            <section
                                className="ys-winner-reveal animate-fade-in p-5 text-center sm:p-6"
                                aria-live="assertive"
                            >
                                <p className="mb-1 text-3xl" aria-hidden="true">
                                    🎉
                                </p>
                                <p className="mb-1 text-label-sm font-bold uppercase tracking-[0.22em] text-white/75">
                                    Tombala!
                                </p>
                                <h2 className="font-heading text-3xl font-black tracking-tight sm:text-4xl">
                                    {winners.map((winner) => winner.name).join(", ")}
                                </h2>
                                <p className="mt-1.5 text-sm text-white/85">
                                    Tüm kartı ilk tamamlayan kazanan!
                                </p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2">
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
                                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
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

                        {/* Caller */}
                        <section className="ys-card overflow-hidden shadow-xl shadow-santa-red/5">
                            <div
                                className="relative overflow-hidden px-4 pb-5 pt-5 sm:px-6"
                                style={{
                                    background:
                                        "radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--santa-red) 14%, transparent) 0%, transparent 55%), linear-gradient(180deg, var(--surface-2) 0%, var(--card-bg) 100%)",
                                }}
                            >
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-[#D62839] via-santa-red to-[#8E101B] text-white shadow-[0_14px_30px_-12px_rgba(182,23,34,0.75)] sm:h-28 sm:w-28"
                                            aria-live="polite"
                                            aria-atomic="true"
                                        >
                                            <span aria-hidden="true" className="absolute left-2 top-1.5 text-[10px] text-[#FFE08A]">
                                                ✦
                                            </span>
                                            <span aria-hidden="true" className="absolute bottom-2 right-2 text-[10px] text-[#FFE08A]">
                                                ✦
                                            </span>
                                            <span
                                                className={cn(
                                                    "font-heading text-5xl font-black tabular-nums tracking-tight sm:text-6xl",
                                                    lastNumber !== null && "animate-fade-in"
                                                )}
                                            >
                                                {lastNumber ?? "—"}
                                            </span>
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-label-sm font-semibold uppercase tracking-[0.16em] text-santa-red/80">
                                                {phase === "finished"
                                                    ? "Oyun bitti"
                                                    : lastNumber === null
                                                      ? "Tombala hazır"
                                                      : "Son çekilen sayı"}
                                            </p>
                                            <p className="mt-1 font-heading text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                                                {called.length} / {TOMBALA_TOTAL}
                                            </p>
                                            <p className="text-sm text-[var(--text-secondary)]">
                                                {remainingCount > 0
                                                    ? `Torbada ${remainingCount} sayı kaldı`
                                                    : "Torba boşaldı"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2 sm:items-end">
                                        <Button
                                            onClick={drawNext}
                                            disabled={phase !== "playing" || autoDraw}
                                            size="lg"
                                            className="w-full sm:min-w-[220px] sm:w-auto"
                                        >
                                            <Dices
                                                className={cn("h-5 w-5", autoDraw && "animate-spin")}
                                                aria-hidden="true"
                                            />
                                            {autoDraw ? "Otomatik çekiliyor..." : "Sayı Çek"}
                                        </Button>

                                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={autoDraw}
                                                onClick={() => setAutoDraw((value) => !value)}
                                                disabled={phase !== "playing"}
                                                className={cn(
                                                    "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40",
                                                    autoDraw
                                                        ? "border-santa-red/40 bg-santa-red/10 text-santa-red"
                                                        : "border-[var(--border-light)] text-[var(--text-muted)] hover:border-santa-red/40 hover:text-santa-red"
                                                )}
                                            >
                                                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                                Otomatik çek (4 sn): {autoDraw ? "Açık" : "Kapalı"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={newRound}
                                                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-light)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                                Yeni Kartlar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={backToSetup}
                                                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-light)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                                            >
                                                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                                Oyuncuları Değiştir
                                            </button>
                                        </div>
                                        {phase === "playing" && !autoDraw && (
                                            <p className="text-center text-[11px] text-[var(--text-muted)] sm:text-end">
                                                İpucu: Boşluk tuşu da sayı çeker.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--border-light)]">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-santa-red to-[#E09600] transition-[width] duration-300"
                                        style={{ width: `${(called.length / TOMBALA_TOTAL) * 100}%` }}
                                    />
                                </div>

                                {feed.length > 0 && (
                                    <ul className="mt-3 flex flex-wrap gap-1.5" aria-live="polite">
                                        {feed.slice(0, 4).map((item) => (
                                            <li
                                                key={item.id}
                                                className={cn(
                                                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                                                    item.kind === "tombala"
                                                        ? "bg-santa-red text-white"
                                                        : "bg-[#E09600]/15 text-[#8a5d00] dark:text-[#FFD166]"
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

                        {/* Player cards */}
                        <section aria-label="Tombala kartları">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Kartlar</h2>
                                <p className="text-label-sm text-[var(--text-muted)]">
                                    Çekilen sayılar otomatik işaretlenir
                                </p>
                            </div>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {players.map((player) => (
                                    <TombalaCardView
                                        key={player.id}
                                        playerName={player.name}
                                        card={player.card}
                                        called={called}
                                        lastNumber={lastNumber}
                                        isWinner={phase === "finished" && winnerIds.has(player.id)}
                                    />
                                ))}
                            </div>
                        </section>
                    </div>
                );
}
