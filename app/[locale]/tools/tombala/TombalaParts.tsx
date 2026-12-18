"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Sparkles, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TombalaSoundName } from "@/lib/tombala/audio";
import { CARD_ROWS, TOMBALA_MIN, TOMBALA_TOTAL, completedRows, type TombalaCard } from "@/lib/tombala/logic";
import { cardThemeCssVars, type TombalaCardTheme } from "@/lib/tombala/themes";
import styles from "./tombala.module.css";

const BOARD_NUMBERS = Array.from({ length: TOMBALA_TOTAL }, (_, i) => TOMBALA_MIN + i);

export type TombalaMoment = {
    id: number;
    kind: "cinko" | "tombala";
    names: string[];
    /** Completed row count (1–2) for çinko moments. */
    line?: number;
};

/**
 * Scrolls the play area to the top of the viewport without relying on
 * scrollIntoView(): the page shell has overflow-hidden, which makes
 * scrollIntoView scroll that ancestor instead of the window on mobile.
 */
export function scrollPlayAreaIntoView(el: HTMLElement | null) {
    if (!el || typeof window === "undefined") return;
    const compact = window.matchMedia("(max-width: 639px)").matches;
    const offset = compact ? 72 : 96;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
}

const MOMENT_COLORS = ["#FFE08A", "#F2C14E", "#E09600", "#D62839", "#FFFFFF", "#4ADE80"];

const CINKO_PARTICLES = Array.from({ length: 16 }, (_, i) => ({
    angle: (360 / 16) * i + (i % 2 === 0 ? 10 : -8),
    distance: 120 + (i % 4) * 34,
    delay: `${(i % 5) * 40}ms`,
    color: MOMENT_COLORS[i % MOMENT_COLORS.length],
    size: 5 + (i % 3) * 2,
}));

const TOMBALA_PARTICLES = Array.from({ length: 34 }, (_, i) => ({
    angle: (360 / 34) * i + (i % 3 === 0 ? 9 : -6),
    distance: 170 + (i % 6) * 46,
    delay: `${(i % 7) * 35}ms`,
    color: MOMENT_COLORS[i % MOMENT_COLORS.length],
    size: 6 + (i % 4) * 3,
}));

/**
 * Full-screen celebratory moment for çinko and tombala.
 * Renders one queued moment at a time and calls `onDone` after its animation.
 */
export function TombalaMomentOverlay({
    moment,
    onDone,
    playSound,
}: {
    moment: TombalaMoment | null;
    onDone: (id: number) => void;
    playSound?: (name: TombalaSoundName) => void;
}) {
    const playSoundRef = useRef(playSound);

    useEffect(() => {
        playSoundRef.current = playSound;
    }, [playSound]);

    useEffect(() => {
        if (!moment) return;
        playSoundRef.current?.(moment.kind === "tombala" ? "tombala" : "cinko");
        const duration = moment.kind === "tombala" ? 4200 : 2400;
        const timer = window.setTimeout(() => onDone(moment.id), duration);
        return () => window.clearTimeout(timer);
    }, [moment, onDone]);

    if (!moment) return null;

    if (moment.kind === "tombala") {
        return (
            <div
                key={moment.id}
                className={cn(styles.momentOverlay, styles.tombalaMoment)}
                role="alert"
                aria-live="assertive"
            >
                <div className={styles.tombalaRays} aria-hidden="true" />
                <div className={styles.tombalaBurst} aria-hidden="true">
                    <span className={styles.momentRing} />
                    <span className={styles.momentRing} style={{ "--delay": "220ms" } as CSSProperties} />
                    <span className={styles.momentRing} style={{ "--delay": "440ms" } as CSSProperties} />
                    {TOMBALA_PARTICLES.map((particle, index) => (
                        <span
                            key={index}
                            className={styles.tombalaParticle}
                            style={
                                {
                                    "--angle": `${particle.angle}deg`,
                                    "--distance": `${particle.distance}px`,
                                    "--delay": particle.delay,
                                    "--particle-color": particle.color,
                                    "--particle-size": `${particle.size}px`,
                                } as CSSProperties
                            }
                        />
                    ))}
                </div>
                <div className={cn(styles.momentCard, styles.tombalaCard)}>
                    <p className="font-heading text-5xl font-black tracking-tight text-[#FFE08A] drop-shadow-[0_4px_18px_rgba(224,150,0,0.75)] sm:text-7xl">
                        TOMBALA!
                    </p>
                    <p className="mt-2 font-heading text-3xl font-black leading-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.55)] sm:text-5xl">
                        {moment.names.join(" & ")}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-white/90 sm:text-base">
                        Tüm kartı tamamladı, oyunu kazandı!
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div
            key={moment.id}
            className={cn(styles.momentOverlay, styles.cinkoMoment)}
            role="status"
            aria-live="assertive"
        >
            <div className={styles.cinkoBurst} aria-hidden="true">
                {CINKO_PARTICLES.map((particle, index) => (
                    <span
                        key={index}
                        className={styles.cinkoParticle}
                        style={
                            {
                                "--angle": `${particle.angle}deg`,
                                "--distance": `${particle.distance}px`,
                                "--delay": particle.delay,
                                "--particle-color": particle.color,
                                "--particle-size": `${particle.size}px`,
                            } as CSSProperties
                        }
                    />
                ))}
            </div>
            <div className={cn(styles.momentCard, styles.cinkoCard)}>
                <p className="font-heading text-2xl font-black tracking-tight text-[#B97A00] sm:text-3xl">
                    ✨ ÇİNKO! ✨
                </p>
                <p className="mt-1 font-heading text-3xl font-black leading-tight text-[#3B2600] sm:text-4xl">
                    {moment.names.join(" & ")}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#7a4f00]">
                    {moment.line ? `${moment.line}. satır tamamlandı` : "Bir satırı tamamladı"}
                </p>
            </div>
        </div>
    );
}

/** 1–90 board shared by the single-device and online team games. */
export function CalledNumberBoard({ called, lastNumber }: { called: number[]; lastNumber: number | null }) {
    const calledSet = new Set(called);
    return (
        <section className={cn(styles.panel, "p-2 sm:p-4")}>
            <span className={styles.panelAccent} aria-hidden="true" />
            <div className="mb-1.5 flex items-center justify-between gap-2 sm:mb-2.5 sm:gap-3">
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-santa-red/10 text-santa-red sm:h-8 sm:w-8">
                        <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="font-heading text-sm font-extrabold leading-tight text-[var(--text-primary)] sm:text-lg">
                            Çekilen Sayılar
                        </h2>
                        <p className="hidden text-[11px] text-[var(--text-muted)] sm:block">1–90 arası tüm sayılar</p>
                    </div>
                </div>
                <span className="shrink-0 rounded-full bg-santa-red/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-santa-red ring-1 ring-santa-red/15 sm:px-3 sm:py-1 sm:text-label-sm">
                    {called.length} / {TOMBALA_TOTAL}
                </span>
            </div>
            <div
                className={cn(styles.board, "grid grid-cols-10 gap-[3px] p-1 sm:gap-1.5 sm:p-2.5")}
                role="list"
                aria-label="1'den 90'a çekilen sayılar"
            >
                {BOARD_NUMBERS.map((num) => {
                    const isCalled = calledSet.has(num);
                    const isLast = num === lastNumber;
                    return (
                        <div
                            key={num}
                            role="listitem"
                            aria-label={`${num}${isCalled ? " çekildi" : ""}`}
                            className={cn(
                                "relative flex h-[17px] items-center justify-center rounded-[5px] text-[9px] font-bold tabular-nums transition-all sm:h-8 sm:rounded-lg sm:text-xs",
                                isCalled
                                    ? "bg-gradient-to-br from-[#D62839] to-[#96111D] text-white shadow-[0_4px_10px_-4px_rgba(182,23,34,0.75)]"
                                    : "border border-[var(--border-light)] bg-[var(--card-bg)]/70 text-[var(--text-muted)]/65",
                                isCalled && styles.calledCell,
                                isLast &&
                                    "z-10 scale-105 ring-2 ring-[#E09600] ring-offset-1 ring-offset-[var(--card-bg)] shadow-[0_0_14px_rgba(224,150,0,0.6)]"
                            )}
                        >
                            {num}
                            {isLast && (
                                <span
                                    aria-hidden="true"
                                    className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#FFE08A] shadow-[0_0_6px_#FFE08A]"
                                />
                            )}
                        </div>
                    );
                })}
            </div>
            <p className="mt-2 hidden flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)] sm:flex">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#D62839] to-[#96111D]" aria-hidden="true" />
                    Çekilen sayı
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E09600] ring-2 ring-[#FFE08A]" aria-hidden="true" />
                    Son çekilen
                </span>
            </p>
        </section>
    );
}

/** A colorful card option shown in the local and online card pickers. */
export function TombalaCardOption({
    card,
    theme,
    onSelect,
    disabled = false,
    selected = false,
    badge,
    ariaLabel,
}: {
    card: TombalaCard;
    theme: TombalaCardTheme;
    onSelect: () => void;
    disabled?: boolean;
    selected?: boolean;
    badge?: ReactNode;
    ariaLabel?: string;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            disabled={disabled}
            aria-pressed={selected}
            aria-label={ariaLabel ?? `${theme.name} renkli kartı seç`}
            className={cn(
                styles.ticket,
                styles.themedTicket,
                "group block w-full cursor-pointer p-3 text-left transition-all",
                !disabled &&
                    "hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-santa-red focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
                selected && "ring-2 ring-santa-red ring-offset-2 ring-offset-[var(--background)]",
                disabled && !selected && "cursor-not-allowed opacity-45"
            )}
            style={cardThemeCssVars(theme) as CSSProperties}
        >
            <span className="mb-2 flex items-center justify-between gap-2">
                <span
                    className={cn(
                        "inline-flex min-w-0 items-center gap-1.5 text-[11px] font-black uppercase tracking-wide",
                        styles.themedLabel
                    )}
                >
                    <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 rounded-full shadow-sm ring-2 ring-white/70"
                        style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.dark})` }}
                    />
                    <span className="truncate">{theme.name}</span>
                </span>
                <span className="shrink-0 text-[10px] font-bold text-[var(--text-muted)] transition-colors group-hover:text-santa-red">
                    {badge ?? (selected ? "Seçildi" : disabled ? "Dolu" : "Seç")}
                </span>
            </span>
            <span aria-hidden="true" className="grid grid-cols-9 gap-0.5 sm:gap-1">
                {card.flatMap((row, rowIndex) =>
                    row.map((cell, colIndex) => (
                        <span
                            key={`${rowIndex}-${colIndex}`}
                            className={cn(
                                "flex h-5 items-center justify-center rounded text-[9px] font-bold tabular-nums sm:h-6 sm:text-[10px]",
                                cell === null ? styles.themedEmpty : styles.themedCell
                            )}
                        >
                            {cell ?? ""}
                        </span>
                    ))
                )}
            </span>
        </button>
    );
}

/** 3 × 9 tombala card with automatic marking of called numbers. */
export function TombalaCardView({
    playerName,
    card,
    called,
    lastNumber,
    isWinner = false,
    theme,
}: {
    playerName: string;
    card: TombalaCard;
    called: number[];
    lastNumber: number | null;
    isWinner?: boolean;
    theme?: TombalaCardTheme;
}) {
    const calledSet = new Set(called);
    const doneRows = completedRows(card, calledSet);
    const stageLabel =
        doneRows.length >= CARD_ROWS ? "TOMBALA!" : doneRows.length > 0 ? `${doneRows.length}. Çinko` : "Bekliyor";
    return (
        <article
            className={cn(
                styles.ticket,
                theme && styles.themedTicket,
                "shrink-0 p-2.5 sm:p-4",
                isWinner && styles.ticketWinning
            )}
            style={theme ? (cardThemeCssVars(theme) as CSSProperties) : undefined}
        >
            <header className="relative mb-2 flex items-center justify-between gap-2 border-b border-dashed border-[var(--border-medium)] pb-2 sm:mb-3 sm:pb-2.5">
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                    <span
                        className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-heading text-xs font-black shadow-[0_6px_14px_-8px_rgba(0,0,0,0.45)] ring-2 ring-[#FFE08A]/60 sm:h-9 sm:w-9 sm:text-sm",
                            theme
                                ? styles.themedAvatar
                                : isWinner
                                  ? "bg-gradient-to-br from-[#F2C14E] to-[#B97A00] text-[#3B2600]"
                                  : "bg-gradient-to-br from-[#D62839] to-[#7B0E1C] text-white"
                        )}
                        aria-hidden="true"
                    >
                        {playerName.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "?"}
                    </span>
                    <div className="min-w-0">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] sm:text-[10px]">
                            Tombala Kartı
                            {theme && (
                                <>
                                    {" · "}
                                    <span className={styles.themedLabel}>{theme.name}</span>
                                </>
                            )}
                        </p>
                        <h3 className="truncate font-heading text-base font-extrabold leading-tight text-[var(--text-primary)] sm:text-lg">
                            {playerName}
                        </h3>
                    </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:gap-1.5">
                    <div className="flex items-center gap-1.5">
                        {isWinner && <Trophy className="h-4 w-4 text-[#E09600]" aria-label="Kazanan" />}
                        <span
                            className={cn(
                                "rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide sm:px-2.5 sm:py-1 sm:text-[10px]",
                                doneRows.length >= CARD_ROWS
                                    ? "bg-gradient-to-r from-[#E09600] to-[#B97A00] text-white shadow-sm"
                                    : doneRows.length > 0
                                      ? "bg-[#E09600]/15 text-[#8a5d00] dark:text-[#FFD166]"
                                      : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                            )}
                        >
                            {doneRows.length >= CARD_ROWS ? (
                                <span className="inline-flex items-center gap-1">
                                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                                    {stageLabel}
                                </span>
                            ) : (
                                stageLabel
                            )}
                        </span>
                    </div>
                    <div className="flex items-center gap-1" aria-hidden="true">
                        {Array.from({ length: CARD_ROWS }, (_, rowIndex) => (
                            <span
                                key={rowIndex}
                                className={cn(
                                    "h-1.5 w-4 rounded-full transition-colors",
                                    rowIndex < doneRows.length
                                        ? "bg-gradient-to-r from-[#E09600] to-[#F2C14E]"
                                        : "bg-[var(--border-medium)]"
                                )}
                            />
                        ))}
                    </div>
                </div>
            </header>
            <div role="group" aria-label={`${playerName} kartı`} className="grid grid-cols-9 gap-[3px] sm:gap-1.5">
                {card.flatMap((row, rowIndex) =>
                    row.map((cell, colIndex) => {
                        const rowComplete = doneRows.includes(rowIndex);
                        const calledCell = cell !== null && calledSet.has(cell);
                        const isLastCell = cell !== null && cell === lastNumber;
                        return (
                            <div
                                key={`${rowIndex}-${colIndex}`}
                                className={cn(
                                    "relative flex h-[29px] items-center justify-center rounded-md text-[11px] font-black tabular-nums transition-all sm:h-10 sm:rounded-lg sm:text-[13px]",
                                    cell === null &&
                                        (theme
                                            ? styles.themedEmpty
                                            : "border border-dashed border-[var(--border-light)] bg-[var(--surface-2)]/35"),
                                    cell !== null &&
                                        !calledCell &&
                                        (theme
                                            ? cn(styles.themedCell, "text-[var(--text-secondary)]")
                                            : "border border-[var(--border-medium)] bg-[var(--card-bg)] text-[var(--text-secondary)] shadow-[inset_0_-2px_0_rgba(17,24,39,0.04)]"),
                                    calledCell &&
                                        !rowComplete &&
                                        (theme
                                            ? styles.themedCalled
                                            : "bg-gradient-to-br from-[#D62839] to-[#96111D] text-white shadow-[0_4px_10px_-4px_rgba(182,23,34,0.7)]"),
                                    calledCell &&
                                        rowComplete &&
                                        "bg-gradient-to-br from-[#F2C14E] to-[#B97A00] text-white shadow-[0_4px_10px_-4px_rgba(185,122,0,0.7)]",
                                    calledCell && styles.calledCell,
                                    isLastCell &&
                                        "z-10 ring-2 ring-[#FFE08A] ring-offset-1 ring-offset-[var(--card-bg)]"
                                )}
                            >
                                {cell ?? ""}
                                {isLastCell && (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            "absolute right-1 top-1 h-1.5 w-1.5 rounded-full shadow-[0_0_5px_rgba(255,224,138,0.9)]",
                                            rowComplete ? "bg-white" : "bg-[#FFE08A]"
                                        )}
                                    />
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </article>
    );
}
