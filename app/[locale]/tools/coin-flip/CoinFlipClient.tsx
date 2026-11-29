"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { trackDraw } from "@/lib/analytics/client";
import { secureRandomInt } from "@/lib/random";
import { computeStats, faceFromIndex, type CoinFace } from "@/lib/coin/coinMath";
import { CoinStage, type CoinStageHandle, type StageStatus } from "@/components/coin/CoinStage";
import { CoinBadge } from "@/components/coin/CoinBadge";
import { createCoinAudio, type CoinAudio } from "@/components/coin/coinAudio";
import type { CoinEvent, CoinStyle } from "@/components/coin/CoinEngine";
import styles from "@/components/coin/coin.module.css";

const SOUND_KEY = "yulasanta_coin_sound_v1";
const STYLE_KEY = "yulasanta_coin_style_v1";
const STYLES: CoinStyle[] = ["gold", "silver"];
const MAX_HISTORY = 20;

/** Blur after a mouse click so Space keeps flipping; keyboard focus stays put. */
function blurIfPointer(e: React.MouseEvent<HTMLButtonElement>) {
    if (e.detail > 0) e.currentTarget.blur();
}

function vibrate(pattern: number | number[]) {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

export default function CoinFlipClient() {
    const t = useTranslations("tools.coinFlipContent");
    const locale = useLocale();

    const [coinStyle, setCoinStyle] = useState<CoinStyle>("gold");
    const [flips, setFlips] = useState<CoinFace[]>([]);
    const [result, setResult] = useState<CoinFace | null>(null);
    const [flipping, setFlipping] = useState(false);
    const [flipId, setFlipId] = useState(0);
    const [soundOn, setSoundOn] = useState(false);
    const [status, setStatus] = useState<StageStatus>("loading");
    const [reducedMotion, setReducedMotion] = useState(false);

    const stageRef = useRef<CoinStageHandle>(null);
    const audioRef = useRef<CoinAudio | null>(null);
    const flippingRef = useRef(false);
    const soundRef = useRef(false);
    soundRef.current = soundOn;

    const audio = () => (audioRef.current ??= createCoinAudio());

    const faceName = useCallback((f: CoinFace) => (f === "heads" ? t("heads") : t("tails")), [t]);
    const labels = useMemo(
        () => ({ heads: t("heads").toLocaleUpperCase(locale), tails: t("tails").toLocaleUpperCase(locale) }),
        [t, locale]
    );
    const headsInitial = useMemo(() => [...labels.heads][0] ?? "", [labels.heads]);

    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(mq.matches);
        const onChange = () => setReducedMotion(mq.matches);
        mq.addEventListener("change", onChange);
        try {
            setSoundOn(localStorage.getItem(SOUND_KEY) === "1");
            const s = localStorage.getItem(STYLE_KEY);
            if (s === "gold" || s === "silver") setCoinStyle(s);
        } catch {
            /* storage blocked */
        }
        return () => {
            mq.removeEventListener("change", onChange);
            audioRef.current?.dispose();
        };
    }, []);

    useEffect(() => {
        audioRef.current?.setStyle(coinStyle);
    }, [coinStyle]);

    const toggleSound = useCallback(() => {
        setSoundOn((on) => {
            const next = !on;
            try {
                localStorage.setItem(SOUND_KEY, next ? "1" : "0");
            } catch {
                /* ignore */
            }
            if (next) audio().tick();
            return next;
        });
    }, []);

    const onEvent = useCallback((event: CoinEvent, value: number) => {
        const a = soundRef.current ? audio() : null;
        switch (event) {
            case "flick":
                a?.flick();
                vibrate(8);
                break;
            case "spin":
                a?.spin(value);
                break;
            case "land":
                a?.land(value);
                if (value > 0.6) vibrate(14);
                break;
            case "rattle":
                a?.rattle(value);
                break;
            case "settle":
                a?.settle();
                break;
        }
    }, []);

    const flip = useCallback(async () => {
        if (flippingRef.current || status === "loading") return;
        flippingRef.current = true;
        setFlipping(true);
        if (soundRef.current) audio().setStyle(coinStyle);

        // The result is decided here, fairly (50/50); the coin then lands on it.
        const chosen = faceFromIndex(secureRandomInt(2));
        let shown = chosen;
        try {
            if (stageRef.current && status === "ready") shown = await stageRef.current.flip(chosen);
        } catch {
            shown = chosen;
        }

        setResult(shown);
        setFlips((prev) => [shown, ...prev]);
        setFlipId((n) => n + 1);
        trackDraw("coin_flip", { winners: 1 });
        flippingRef.current = false;
        setFlipping(false);
    }, [status, coinStyle]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.code !== "Space" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName))) return;
            e.preventDefault();
            void flip();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [flip]);

    const pickStyle = (s: CoinStyle) => {
        if (flipping || s === coinStyle) return;
        setCoinStyle(s);
        try {
            localStorage.setItem(STYLE_KEY, s);
        } catch {
            /* ignore */
        }
        if (soundRef.current) {
            audio().setStyle(s);
            audio().tick();
        }
    };

    const reset = () => {
        if (flipping) return;
        setFlips([]);
        setResult(null);
    };

    const stats = useMemo(() => computeStats(flips), [flips]);
    const history = flips.slice(0, MAX_HISTORY);
    const styleIndex = STYLES.indexOf(coinStyle);
    const shownFace = flipping ? null : result;
    const pct = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }), [locale]);

    return (
        <div className="ys-page-shell px-4 pb-12 pt-[34px] sm:pt-10">
            <div className="mx-auto max-w-[840px]">
                {/* Header */}
                <header className="mb-5 flex items-center gap-3 sm:mb-7 sm:gap-4">
                    <Link
                        href="/tools"
                        className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-secondary)] shadow-sm transition hover:-translate-x-0.5 hover:text-[var(--text-primary)]"
                        aria-label={t("backToTools")}
                    >
                        <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
                    </Link>
                    <div className="min-w-0">
                        <h1 className="font-heading text-headline-lg-mobile tracking-tight text-[var(--text-primary)] sm:text-headline-lg">
                            {t("title")}
                        </h1>
                        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{t("subtitle")}</p>
                    </div>
                </header>

                <section className={styles.console} aria-label={t("title")}>
                    <CoinStage
                        ref={stageRef}
                        coinStyle={coinStyle}
                        labels={labels}
                        reducedMotion={reducedMotion}
                        fallbackFace={result}
                        onEvent={onEvent}
                        onStatus={setStatus}
                        onTap={() => void flip()}
                        loadingText={t("loading")}
                        errorText={t("noWebgl")}
                    >
                        <div className={styles.overlayTop}>
                            <span>
                                {stats.total > 0 && (
                                    <span className={styles.flipCount}>
                                        {t("flipNumber", { count: stats.total })}
                                    </span>
                                )}
                            </span>
                            <button
                                type="button"
                                className={styles.glassBtn}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    blurIfPointer(e);
                                    toggleSound();
                                }}
                                aria-pressed={soundOn}
                                aria-label={soundOn ? t("soundOn") : t("soundOff")}
                                title={soundOn ? t("soundOn") : t("soundOff")}
                            >
                                {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                            </button>
                        </div>
                        {status === "ready" && !flipping && stats.total === 0 && <span className={styles.hint}>{t("prompt")}</span>}
                    </CoinStage>

                    {/* Result */}
                    <div className={styles.result} aria-live="polite" aria-atomic="true">
                        <div className={styles.badgeWrap} data-glow={shownFace !== null && !reducedMotion}>
                            {shownFace ? (
                                <span key={flipId} className={styles.badgeIn}>
                                    <CoinBadge face={shownFace} coinStyle={coinStyle} size={60} letter={headsInitial} />
                                </span>
                            ) : (
                                <span className="opacity-30">
                                    <CoinBadge face={result ?? "heads"} coinStyle={coinStyle} size={60} letter={headsInitial} />
                                </span>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className={styles.eyebrow}>{t("result")}</p>
                            {shownFace ? (
                                <div key={flipId} className={styles.resultIn}>
                                    <p className={styles.resultTitle} data-face={shownFace}>
                                        {faceName(shownFace)}
                                    </p>
                                    <p className={styles.summary}>
                                        {t("flipNumber", { count: stats.total })}
                                        {stats.streak >= 2 && <> · {t("streakText", { count: stats.streak })}</>}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <p className={styles.resultTitle} data-face="none">
                                        {flipping ? t("rolling") : "—"}
                                    </p>
                                    <p className={styles.summary}>{flipping ? " " : t("waiting")}</p>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Controls */}
                    <div className={styles.controls}>
                        <div>
                            <p className={`${styles.eyebrow} mb-2`} id="coin-style-label">
                                {t("coinLabel")}
                            </p>
                            <div
                                className={styles.segment}
                                role="radiogroup"
                                aria-labelledby="coin-style-label"
                                style={{ "--n": STYLES.length, "--i": styleIndex } as React.CSSProperties}
                            >
                                <span className={styles.segIndicator} aria-hidden="true" />
                                {STYLES.map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        role="radio"
                                        aria-checked={coinStyle === s}
                                        disabled={flipping}
                                        className={styles.segOption}
                                        onClick={(e) => {
                                            blurIfPointer(e);
                                            pickStyle(s);
                                        }}
                                    >
                                        <CoinBadge face="tails" coinStyle={s} size={22} />
                                        <span>{s === "gold" ? t("gold") : t("classic")}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            className={styles.flipBtn}
                            onClick={() => void flip()}
                            disabled={flipping || status === "loading"}
                            data-busy={flipping}
                            aria-keyshortcuts="Space"
                        >
                            <span className={styles.flipIcon}>
                                <CoinBadge face={result === "tails" ? "tails" : "heads"} coinStyle="gold" size={30} letter={headsInitial} />
                            </span>
                            <span>{flipping ? t("rolling") : t("roll")}</span>
                            {!flipping && <kbd className={styles.kbd}>Space</kbd>}
                        </button>
                    </div>

                    <p className={styles.fairNote}>{t("fairNote")}</p>
                </section>

                {/* Statistics & history */}
                {stats.total > 0 && (
                    <section className="ys-card mt-5 p-4 sm:p-5" aria-labelledby="coin-stats-title">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 id="coin-stats-title" className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                {t("statsTitle")}
                            </h2>
                        </div>
                        <div className={styles.statGrid}>
                            <div className={styles.stat}>
                                <p className={styles.statValue}>{stats.total}</p>
                                <p className={styles.statLabel}>{t("total")}</p>
                            </div>
                            <div className={styles.stat}>
                                <p className={styles.statValue}>
                                    {stats.heads}
                                    <span className="ms-1.5 text-sm font-semibold text-[var(--text-muted)]">{pct.format(stats.headsPct / 100)}</span>
                                </p>
                                <p className={styles.statLabel}>
                                    <span className={`${styles.dot} ${styles.headsFill}`} aria-hidden="true" />
                                    {t("heads")}
                                </p>
                            </div>
                            <div className={styles.stat}>
                                <p className={styles.statValue}>
                                    {stats.tails}
                                    <span className="ms-1.5 text-sm font-semibold text-[var(--text-muted)]">{pct.format(stats.tailsPct / 100)}</span>
                                </p>
                                <p className={styles.statLabel}>
                                    <span className={`${styles.dot} ${styles.tailsFill}`} aria-hidden="true" />
                                    {t("tails")}
                                </p>
                            </div>
                            <div className={styles.stat}>
                                <p className={styles.statValue}>{stats.streak}</p>
                                <p className={styles.statLabel} title={t("longestStreak", { count: stats.longestStreak })}>
                                    {t("streakLabel")} · {t("longestStreak", { count: stats.longestStreak })}
                                </p>
                            </div>
                        </div>

                        <div
                            className={`${styles.split} mt-4`}
                            role="img"
                            aria-label={`${t("heads")} ${pct.format(stats.headsPct / 100)}, ${t("tails")} ${pct.format(stats.tailsPct / 100)}`}
                        >
                            <span className={styles.headsFill} style={{ width: `${stats.headsPct}%` }} />
                            <span className={styles.tailsFill} style={{ width: `${stats.tailsPct}%` }} />
                        </div>

                        <div className="mt-5 flex items-center justify-between">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t("history")}</h3>
                            <span className="text-[11px] text-[var(--text-muted)]">
                                {t("lastFlips", { count: MAX_HISTORY })}
                            </span>
                        </div>
                        <ol className={`${styles.history} mt-3`}>
                            {history.map((f, idx) => (
                                <li
                                    key={flips.length - idx}
                                    className={`${styles.chip} ${idx === 0 ? styles.chipIn : ""}`}
                                    data-latest={idx === 0}
                                    title={faceName(f)}
                                >
                                    <CoinBadge face={f} coinStyle={coinStyle} size={30} letter={headsInitial} />
                                    <span className="sr-only">{faceName(f)}</span>
                                </li>
                            ))}
                        </ol>

                        <button
                            type="button"
                            onClick={reset}
                            disabled={flipping}
                            className="group mt-5 flex h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] text-sm font-semibold text-[var(--text-muted)] transition hover:border-santa-red/30 hover:text-santa-red disabled:opacity-50"
                        >
                            <RotateCcw className="h-4 w-4 transition-transform group-hover:-rotate-180" />
                            {t("reset")}
                        </button>
                    </section>
                )}

                {/* About */}
                <section className="ys-card mt-8 p-5 sm:p-6">
                    <h2 className="mb-2 font-heading text-headline-md text-[var(--text-primary)]">{t("aboutTitle")}</h2>
                    <p className="text-body-md leading-relaxed text-[var(--text-secondary)]">{t("aboutText")}</p>
                </section>
            </div>
        </div>
    );
}
