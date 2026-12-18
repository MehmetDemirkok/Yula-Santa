/**
 * ═══════════════════════════════════════════════════════════════════════════
 * RaffleBoard — Yeniden kullanılabilir liste çekilişi bileşeni
 * ═══════════════════════════════════════════════════════════════════════════
 * "İsim listesi gir → N kazanan + yedek → adil & animasyonlu çekiliş" akışını
 * sağlar.
 *
 * Adalet: [[lib/random]] üzerinden kriptografik, yansız Fisher–Yates.
 */

"use client";

import { requiredPool } from "@/lib/giveawayFilters";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { trackDraw, trackShare } from "@/lib/analytics/client";
import { Plus, Trash2, Trophy, RefreshCw, Copy, Check, Sparkles, Crown, ListPlus, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useTranslations } from "next-intl";
import { useToast } from "@/lib/ToastContext";
import { secureShuffle, secureRandomInt } from "@/lib/random";
import { AdWrapper, InArticleAd } from "@/components/ads";
import { AD_SLOTS } from "@/lib/ads/config";
import { cn } from "@/lib/utils";
import { celebrate } from "@/lib/celebrate";
import { SaveDrawButton } from "@/components/drawHistory/SaveDrawButton";

interface RaffleBoardProps {
    title: string;
    subtitle: string;
    icon: ReactNode;
    /** İkon kutusu için gradient/renk sınıfı, ör. "bg-gradient-to-tr from-sky-400 to-sky-600" */
    accentBox: string;
    /** Ana buton rengi, ör. "bg-sky-600 hover:bg-sky-700" */
    accentButton: string;
    /** Arka plan dekor rengi, ör. "bg-sky-200 dark:bg-sky-500/20" */
    accentGlow: string;
    /** İsim giriş placeholder'ı */
    placeholder: string;
    /** localStorage taslak anahtarı (sayfaya özel) */
    storageKey: string;
    /** Sonuç metnine eklenecek imza, ör. "🎰 www.yulasanta.com.tr" */
    shareSuffix?: string;
}

const DISABLED_BUTTON =
    "disabled:border-[var(--border-light)] disabled:bg-[var(--surface-2)] disabled:text-[var(--text-muted)] disabled:shadow-none disabled:opacity-100";

function parseBulkNames(raw: string): string[] {
    return raw
        .split(/[\n,;]+/)
        .map((n) => n.trim().replace(/^@+/, ""))
        .filter((n) => n.length > 0);
}

function mergeUniqueNames(existing: string[], incoming: string[]): { merged: string[]; added: number } {
    const seen = new Set(existing.map((n) => n.toLowerCase()));
    const merged = [...existing];
    let added = 0;
    for (const name of incoming) {
        const key = name.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(name);
        added += 1;
    }
    return { merged, added };
}

function CountStepper({
    label,
    value,
    set,
    min,
}: {
    label: string;
    value: number;
    set: (n: number) => void;
    min: number;
}) {
    return (
        <div className="rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] p-3 text-center">
            <p className="mb-2 flex min-h-[2.25rem] items-center justify-center text-label-sm leading-tight text-[var(--text-muted)]">
                {label}
            </p>
            <div className="flex items-center justify-center gap-2 sm:gap-3">
                <button
                    type="button"
                    onClick={() => set(Math.max(min, value - 1))}
                    disabled={value <= min}
                    aria-label={`${label} −1`}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-[var(--border-medium)] bg-[var(--card-bg)] text-lg font-bold leading-none text-[var(--text-secondary)] transition-colors hover:border-santa-red hover:text-santa-red disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--border-medium)] disabled:hover:text-[var(--text-secondary)]"
                >
                    −
                </button>
                <span
                    className="min-w-[28px] text-center text-2xl font-black tabular-nums text-[var(--text-primary)]"
                    aria-live="polite"
                >
                    {value}
                </span>
                <button
                    type="button"
                    onClick={() => set(value + 1)}
                    aria-label={`${label} +1`}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-[var(--border-medium)] bg-[var(--card-bg)] text-lg font-bold leading-none text-[var(--text-secondary)] transition-colors hover:border-santa-red hover:text-santa-red"
                >
                    +
                </button>
            </div>
        </div>
    );
}

export default function RaffleBoard({
    title, subtitle, icon, accentBox, accentButton, accentGlow, placeholder, storageKey, shareSuffix,
}: RaffleBoardProps) {
    const t = useTranslations();
    const { toast } = useToast();

    const [participants, setParticipants] = useState<string[]>([]);
    const [name, setName] = useState("");
    const [bulk, setBulk] = useState("");
    const [showBulk, setShowBulk] = useState(false);
    const [winnerCount, setWinnerCount] = useState(1);
    const [backupCount, setBackupCount] = useState(0);

    const [isRolling, setIsRolling] = useState(false);
    const [rolling, setRolling] = useState<string>("");
    const [winners, setWinners] = useState<string[]>([]);
    const [backups, setBackups] = useState<string[]>([]);
    const [showResults, setShowResults] = useState(false);
    const [copied, setCopied] = useState(false);
    const [drawnAt, setDrawnAt] = useState("");

    const nameInputRef = useRef<HTMLInputElement>(null);

    // Taslağı geri yükle / sakla
    useEffect(() => {
        try {
            const saved = localStorage.getItem(storageKey);
            if (!saved) return;
            const parsed: unknown = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setParticipants(parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0));
            }
        } catch { /* yoksay */ }
    }, [storageKey]);
    useEffect(() => {
        try { localStorage.setItem(storageKey, JSON.stringify(participants)); } catch { /* yoksay */ }
    }, [participants, storageKey]);

    const requiredPeople = requiredPool(winnerCount, backupCount);
    const neededPeople = Math.max(0, requiredPeople - participants.length);
    const canStart = participants.length >= requiredPeople;
    const pendingBulkCount = mergeUniqueNames(participants, parseBulkNames(bulk)).added;

    const addName = () => {
        const clean = name.trim().replace(/^@+/, "");
        if (!clean) {
            nameInputRef.current?.focus();
            return;
        }
        if (participants.some((p) => p.toLowerCase() === clean.toLowerCase())) {
            toast.warning(t("home.nameExists"));
            nameInputRef.current?.focus();
            return;
        }
        setParticipants([...participants, clean]);
        setName("");
        nameInputRef.current?.focus();
    };

    const addBulk = () => {
        const incoming = parseBulkNames(bulk);
        if (incoming.length === 0) return;
        const { merged, added } = mergeUniqueNames(participants, incoming);
        if (added === 0) {
            toast.warning(t("home.nameExists"));
            return;
        }
        setParticipants(merged);
        setBulk("");
        setShowBulk(false);
        toast.success(`${added} ${t("home.namesAdded")}`);
    };

    const remove = (i: number) => setParticipants(participants.filter((_, idx) => idx !== i));

    const start = () => {
        if (participants.length < requiredPool(winnerCount, backupCount)) {
            toast.warning(t("home.notEnoughPeople"));
            return;
        }
        setShowResults(false);
        setRolling(participants[secureRandomInt(participants.length)]);
        setIsRolling(true);

        const interval = setInterval(() => {
            setRolling(participants[secureRandomInt(participants.length)]);
        }, 80);

        setTimeout(() => {
            clearInterval(interval);
            const shuffled = secureShuffle(participants);
            trackDraw("raffle", { participants: participants.length, winners: winnerCount });
            setWinners(shuffled.slice(0, winnerCount));
            setBackups(shuffled.slice(winnerCount, winnerCount + backupCount));
            setIsRolling(false);
            setShowResults(true);
            setDrawnAt(new Date().toISOString());
            celebrate();
        }, 2600);
    };

    const reset = () => {
        setShowResults(false);
        setWinners([]);
        setBackups([]);
    };

    const copyResults = () => {
        const text =
            `🏆 ${title}\n\n${t("giveaway.winners")}:\n${winners.map((w, i) => `${i + 1}. ${w}`).join("\n")}` +
            (backups.length ? `\n\n🔄 ${t("giveaway.backups")}:\n${backups.map((b, i) => `${i + 1}. ${b}`).join("\n")}` : "") +
            (shareSuffix ? `\n\n${shareSuffix}` : "");
        navigator.clipboard.writeText(text);
        trackShare("raffle");
        setCopied(true);
        toast.success(t("giveaway.copied"));
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <main className="ys-page-shell !min-h-0 flex flex-col items-center pt-[56px] px-3 sm:px-4 pb-10 relative overflow-hidden transition-colors duration-300">
            <div className={`absolute top-0 left-0 w-64 h-64 ${accentGlow} rounded-full blur-[90px] opacity-40 -translate-x-1/3 -translate-y-1/3 pointer-events-none`} />
            <div className={`absolute bottom-0 right-0 w-72 h-72 ${accentGlow} rounded-full blur-[90px] opacity-30 translate-x-1/3 translate-y-1/3 pointer-events-none`} />

            <div className="z-10 w-full max-w-2xl space-y-4 sm:space-y-5">
                {/* Header */}
                <div className="text-center space-y-2">
                    <div className={`inline-flex items-center justify-center w-12 h-12 rounded-2xl text-white shadow-lg ${accentBox}`} aria-hidden>
                        {icon}
                    </div>
                    <h1 className="font-heading text-headline-lg-mobile sm:text-headline-lg text-[var(--text-primary)] tracking-tight">{title}</h1>
                    <p className="text-[var(--text-secondary)] text-body-md max-w-lg mx-auto text-balance">{subtitle}</p>
                </div>

                {/* Card */}
                <div className="ys-card backdrop-blur-xl p-4 sm:p-6">
                    {/* Rolling stage */}
                    {isRolling && (
                        <div
                            className="animate-fade-in relative overflow-hidden rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] px-4 py-9 text-center sm:py-12"
                            role="status"
                        >
                            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-santa-red/10 to-transparent" aria-hidden />
                            <div className="relative space-y-4">
                                <div className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg ${accentBox}`}>
                                    <Trophy className="h-6 w-6 animate-pulse" aria-hidden />
                                </div>
                                <p className="text-label-sm font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                    {t("giveaway.drawing")}
                                </p>
                                <div className="mx-auto flex min-h-[76px] max-w-md items-center justify-center rounded-2xl border border-[var(--border-light)] bg-[var(--card-bg)] px-4 py-4 shadow-sm">
                                    <p
                                        className="truncate font-heading text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl"
                                        aria-hidden
                                    >
                                        {rolling || "…"}
                                    </p>
                                </div>
                                <div className="flex items-center justify-center gap-1.5" aria-hidden>
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-santa-red" />
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-santa-red [animation-delay:150ms]" />
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-santa-red [animation-delay:300ms]" />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Setup */}
                    {!isRolling && !showResults && (
                        <div className="space-y-4 sm:space-y-5">
                            {/* Participants heading */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                    <h2 className="font-heading text-body-lg font-bold text-[var(--text-primary)]">
                                        {t("giveaway.participants")}
                                    </h2>
                                    <span className="ys-chip ys-chip-indigo tabular-nums" aria-live="polite">
                                        {participants.length}
                                    </span>
                                </div>
                                {participants.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setParticipants([])}
                                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-label-sm font-semibold text-[var(--text-muted)] transition-colors hover:bg-santa-red/5 hover:text-santa-red focus:outline-none focus-visible:ring-2 focus-visible:ring-santa-red/40"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                        {t("giveaway.clearAll")}
                                    </button>
                                )}
                            </div>

                            {/* Add mode switch */}
                            <div
                                className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] p-1"
                                role="group"
                                aria-label={t("giveaway.participants")}
                            >
                                <button
                                    type="button"
                                    onClick={() => setShowBulk(false)}
                                    aria-pressed={!showBulk}
                                    className={cn(
                                        "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-santa-red/40 sm:text-sm",
                                        !showBulk
                                            ? "bg-[var(--card-bg)] text-santa-red shadow-sm"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                    )}
                                >
                                    <Plus className="h-4 w-4 shrink-0" aria-hidden />
                                    <span className="truncate">{t("giveaway.singleAdd")}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowBulk(true)}
                                    aria-pressed={showBulk}
                                    className={cn(
                                        "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-santa-red/40 sm:text-sm",
                                        showBulk
                                            ? "bg-[var(--card-bg)] text-indigo-accent shadow-sm"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                    )}
                                >
                                    <ListPlus className="h-4 w-4 shrink-0" aria-hidden />
                                    <span className="truncate">{t("giveaway.bulkAdd")}</span>
                                </button>
                            </div>

                            {/* Add input */}
                            {!showBulk ? (
                                <div className="flex items-stretch gap-2">
                                    <Input
                                        ref={nameInputRef}
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                addName();
                                            }
                                        }}
                                        placeholder={placeholder}
                                        aria-label={placeholder}
                                        className="h-[48px] min-w-0 flex-1 rounded-xl text-base sm:text-base"
                                    />
                                    <Button
                                        type="button"
                                        onClick={addName}
                                        disabled={!name.trim()}
                                        aria-label={t("giveaway.addParticipant")}
                                        className={cn("h-[48px] w-[48px] shrink-0 rounded-xl p-0 sm:p-0", DISABLED_BUTTON)}
                                    >
                                        <Plus className="h-5 w-5 shrink-0" aria-hidden />
                                    </Button>
                                </div>
                            ) : (
                                <div className="animate-fade-in space-y-2.5 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] p-3">
                                    <textarea
                                        value={bulk}
                                        onChange={(e) => setBulk(e.target.value)}
                                        rows={4}
                                        placeholder={t("giveaway.bulkPlaceholder")}
                                        aria-label={t("giveaway.bulkAdd")}
                                        className="w-full resize-y rounded-lg border border-[var(--input-border)] bg-[var(--card-bg)] p-3 text-sm leading-relaxed text-[var(--text-primary)] shadow-sm placeholder:text-[var(--text-muted)]/70 transition-shadow focus:border-[var(--input-focus)] focus:outline-none focus:ring-4 focus:ring-[var(--input-focus)]/10"
                                    />
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                        <p className="text-[11px] leading-snug text-[var(--text-muted)] sm:flex-1">
                                            {t("giveaway.bulkHint")}
                                        </p>
                                        <Button
                                            type="button"
                                            onClick={addBulk}
                                            disabled={pendingBulkCount === 0}
                                            variant="secondary"
                                            size="sm"
                                            className="h-[44px] w-full shrink-0 rounded-xl sm:w-auto"
                                        >
                                            <ListPlus className="mr-1.5 h-4 w-4" aria-hidden />
                                            {t("giveaway.addParticipant")}
                                            {pendingBulkCount > 0 ? ` (${pendingBulkCount})` : ""}
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* Participant list */}
                            <div
                                className={cn(
                                    "overflow-hidden rounded-xl",
                                    participants.length === 0
                                        ? "border-2 border-dashed border-[var(--border-medium)]"
                                        : "border border-[var(--border-light)] bg-[var(--card-bg)]/40"
                                )}
                            >
                                {participants.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center px-4 py-7 text-center text-[var(--text-muted)]">
                                        <Sparkles className="mb-2 h-6 w-6 opacity-50" aria-hidden />
                                        <p className="text-sm">{t("home.noParticipants")}</p>
                                    </div>
                                ) : (
                                    <div
                                        className="custom-scrollbar max-h-60 overflow-y-auto sm:max-h-64"
                                        role="list"
                                        aria-label={t("giveaway.participants")}
                                    >
                                        {participants.map((p, i) => (
                                            <div
                                                key={i}
                                                role="listitem"
                                                className="ys-zebra-row group flex items-center gap-3 px-3 py-1.5 transition-colors hover:bg-[var(--surface-2)]"
                                            >
                                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[11px] font-bold uppercase text-[var(--text-muted)]">
                                                    {p.trim().charAt(0)}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text-secondary)]">
                                                    {p}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => remove(i)}
                                                    aria-label={`${t("giveaway.remove")} ${p}`}
                                                    title={t("giveaway.remove")}
                                                    className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-all hover:bg-santa-red/10 hover:text-santa-red focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-santa-red/40 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 sm:h-9 sm:w-9"
                                                >
                                                    <Trash2 className="h-4 w-4" aria-hidden />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Counts + start */}
                            <div className="space-y-3 border-t border-[var(--border-light)] pt-4 sm:pt-5">
                                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                                    <CountStepper label={t("giveaway.winnerCount")} value={winnerCount} set={setWinnerCount} min={1} />
                                    <CountStepper label={t("giveaway.backupCount")} value={backupCount} set={setBackupCount} min={0} />
                                </div>

                                {neededPeople > 0 && (
                                    <p
                                        className="flex items-center justify-center gap-1.5 text-center text-xs font-medium text-santa-red"
                                        role="status"
                                    >
                                        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                        <span>{t("giveaway.needMoreNames", { count: neededPeople })}</span>
                                    </p>
                                )}

                                <Button
                                    type="button"
                                    onClick={start}
                                    disabled={!canStart}
                                    className={cn(
                                        "h-[56px] w-full rounded-xl py-0 text-base font-bold text-white shadow-lg sm:text-lg",
                                        accentButton,
                                        DISABLED_BUTTON
                                    )}
                                >
                                    <Trophy className="mr-2 h-5 w-5 shrink-0" aria-hidden />
                                    {t("giveaway.startGiveaway")}
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Results */}
                    {!isRolling && showResults && (
                        <div className="animate-zoom-in space-y-5">
                            <div
                                className="ys-winner-reveal relative overflow-hidden px-4 py-8 text-center sm:px-5 sm:py-10"
                                role="status"
                                aria-live="polite"
                            >
                                {/* Ambient highlight + dot texture — keeps the gradient from looking flat */}
                                <div className="pointer-events-none absolute -top-16 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-white/25 blur-[70px]" aria-hidden />
                                <div
                                    className="pointer-events-none absolute inset-0 opacity-[0.08]"
                                    style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "16px 16px" }}
                                    aria-hidden
                                />

                                <div className="relative">
                                    <Crown className="animate-float mx-auto mb-2 h-8 w-8 text-white/90" aria-hidden />
                                    <p className="mb-4 text-label-sm uppercase tracking-[0.15em] text-white/75">
                                        {t("giveaway.results")}
                                    </p>

                                    {winners.length === 1 ? (
                                        <p className="break-words px-1 font-heading text-headline-lg-mobile text-white [text-wrap:balance] sm:text-display-lg">
                                            {winners[0]}
                                        </p>
                                    ) : (
                                        <div className="custom-scrollbar mx-auto max-h-72 max-w-sm space-y-2 overflow-y-auto text-left">
                                            {winners.map((w, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center gap-3 rounded-lg bg-white/10 px-3.5 py-2.5 backdrop-blur-sm"
                                                >
                                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gold text-xs font-bold text-white">
                                                        {i + 1}
                                                    </span>
                                                    <span className="truncate font-heading font-bold text-white">{w}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {backups.length > 0 && (
                                <div className="space-y-2">
                                    <p className="flex items-center gap-1.5 text-label-sm font-semibold text-[var(--text-muted)]">
                                        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> {t("giveaway.backups")}
                                    </p>
                                    <div className="custom-scrollbar max-h-44 overflow-y-auto overflow-x-hidden rounded-xl border border-[var(--border-light)]">
                                        {backups.map((b, i) => (
                                            <div key={i} className="ys-zebra-row flex items-center gap-3 px-3 py-2">
                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-medium)] bg-[var(--card-bg)] text-xs font-bold text-[var(--text-secondary)]">
                                                    {i + 1}
                                                </span>
                                                <span className="truncate text-sm text-[var(--text-secondary)]">{b}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <SaveDrawButton
                                drawKey={drawnAt}
                                getRecord={() => ({
                                    tool: "raffle",
                                    title,
                                    participantCount: participants.length,
                                    participants,
                                    winners: winners.map((name) => ({ name })),
                                    backups: backups.map((name) => ({ name })),
                                })}
                            />

                            <AdWrapper position="inline">
                                <InArticleAd adSlot={AD_SLOTS.IN_ARTICLE} />
                            </AdWrapper>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                <Button
                                    type="button"
                                    onClick={copyResults}
                                    variant="secondary"
                                    className="h-[48px] w-full rounded-xl py-0"
                                >
                                    {copied ? <Check className="mr-2 h-4 w-4" aria-hidden /> : <Copy className="mr-2 h-4 w-4" aria-hidden />}
                                    {copied ? t("giveaway.copied") : t("giveaway.copyResults")}
                                </Button>
                                <Button
                                    type="button"
                                    onClick={reset}
                                    variant="outline"
                                    className="h-[48px] w-full rounded-xl py-0"
                                >
                                    <RefreshCw className="mr-2 h-4 w-4" aria-hidden /> {t("giveaway.newGiveaway")}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
