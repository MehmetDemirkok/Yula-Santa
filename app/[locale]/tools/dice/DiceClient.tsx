"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { trackDraw, trackShare } from "@/lib/analytics/client";
import { SITE_SHARE_SUFFIX } from "@/lib/constants";
import { secureRandomInt } from "@/lib/random";
import { detectSpecial } from "@/lib/dice/diceMath";
import { DiceStage, type DiceStageHandle, type StageStatus } from "@/components/dice/DiceStage";
import { MiniDie } from "@/components/dice/MiniDie";
import { createDiceAudio, type DiceAudio, type ImpactKind } from "@/components/dice/diceAudio";
import type { DiceStyle } from "@/components/dice/DiceEngine";
import styles from "@/components/dice/dice.module.css";

const DICE_UNICODE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const MAX_HISTORY = 10;
const SOUND_KEY = "yulasanta_dice_sound_v1";
const STYLES: DiceStyle[] = ["classic", "casino", "ivory"];
const COUNTS = [1, 2, 3];
const SWATCH: Record<DiceStyle, { bg: string; pip: string }> = {
    classic: { bg: "#fbfaf7", pip: "#111827" },
    casino: { bg: "#b3121f", pip: "#fdfcf8" },
    ivory: { bg: "#f1e6cc", pip: "#a3121f" },
};

type Roll = { dice: number[]; total: number; style: DiceStyle };

/** Blur after a mouse click so Space keeps rolling; keyboard focus stays put. */
function blurIfPointer(e: React.MouseEvent<HTMLButtonElement>) {
    if (e.detail > 0) e.currentTarget.blur();
}

export default function DiceClient() {
    const t = useTranslations("tools.diceContent");

    const [count, setCount] = useState(2);
    const [diceStyle, setDiceStyle] = useState<DiceStyle>("classic");
    const [results, setResults] = useState<number[]>([]);
    const [rolling, setRolling] = useState(false);
    const [history, setHistory] = useState<Roll[]>([]);
    const [copied, setCopied] = useState(false);
    const [soundOn, setSoundOn] = useState(false);
    const [status, setStatus] = useState<StageStatus>("loading");
    const [reducedMotion, setReducedMotion] = useState(false);
    const [rollId, setRollId] = useState(0);

    const stageRef = useRef<DiceStageHandle>(null);
    const audioRef = useRef<DiceAudio | null>(null);
    const rollingRef = useRef(false);
    const soundRef = useRef(false);
    const lastHapticRef = useRef(0);
    soundRef.current = soundOn;

    const audio = () => (audioRef.current ??= createDiceAudio());

    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(mq.matches);
        const onChange = () => setReducedMotion(mq.matches);
        mq.addEventListener("change", onChange);
        try {
            setSoundOn(localStorage.getItem(SOUND_KEY) === "1");
        } catch {
            /* storage blocked */
        }
        return () => {
            mq.removeEventListener("change", onChange);
            audioRef.current?.dispose();
        };
    }, []);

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

    const onImpact = useCallback((kind: ImpactKind, strength: number) => {
        if (soundRef.current) audio().impact(kind, strength);
        const now = performance.now();
        if (strength > 0.55 && now - lastHapticRef.current > 120 && typeof navigator !== "undefined" && navigator.vibrate) {
            lastHapticRef.current = now;
            navigator.vibrate(6);
        }
    }, []);

    const roll = useCallback(async () => {
        if (rollingRef.current || status === "loading") return;
        rollingRef.current = true;
        setRolling(true);
        setResults([]);
        if (soundRef.current) audio().shake();

        // The result is decided here, fairly; the table then throws to it.
        const chosen = Array.from({ length: count }, () => secureRandomInt(6) + 1);
        let shown = chosen;
        try {
            if (stageRef.current && status === "ready") shown = await stageRef.current.roll(chosen);
        } catch {
            shown = chosen;
        }

        const total = shown.reduce((a, b) => a + b, 0);
        const special = detectSpecial(shown);
        setResults(shown);
        setRollId((n) => n + 1);
        setHistory((prev) => [{ dice: shown, total, style: diceStyle }, ...prev].slice(0, MAX_HISTORY));
        trackDraw("dice", { winners: shown.length });
        if (soundRef.current) audio().settle(special !== null);
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(special ? [14, 40, 14] : 10);
        rollingRef.current = false;
        setRolling(false);
    }, [count, diceStyle, status]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.code !== "Space" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName))) return;
            e.preventDefault();
            void roll();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [roll]);

    const pickCount = (n: number) => {
        if (rolling || n === count) return;
        setCount(n);
        setResults([]);
        if (soundRef.current) audio().tick();
    };

    const pickStyle = (s: DiceStyle) => {
        if (rolling || s === diceStyle) return;
        setDiceStyle(s);
        if (soundRef.current) audio().tick();
    };

    const total = results.reduce((a, b) => a + b, 0);
    const specialKey = results.length ? detectSpecial(results) : null;
    const specialText = specialKey ? t(specialKey) : null;

    const stats = useMemo(() => {
        if (!history.length) return null;
        const totals = history.map((h) => h.total);
        return {
            rolls: history.length,
            avg: totals.reduce((a, b) => a + b, 0) / totals.length,
            best: Math.max(...totals),
        };
    }, [history]);

    const share = async () => {
        if (!results.length) return;
        const faces = results.map((v) => DICE_UNICODE[v]).join(" ");
        const badge = specialText ? ` (${specialText})` : "";
        try {
            await navigator.clipboard.writeText(`${faces} — ${t("total")} ${total}${badge}\n${SITE_SHARE_SUFFIX}`);
            trackShare("dice");
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            /* clipboard blocked */
        }
    };

    const styleLabel = (s: DiceStyle) =>
        s === "classic" ? t("styleClassic") : s === "casino" ? t("styleCasino") : t("styleIvory");

    const howSteps = t.raw("howSteps") as string[];
    const features = t.raw("features") as string[];
    const countIndex = COUNTS.indexOf(count);
    const styleIndex = STYLES.indexOf(diceStyle);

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

                {/* Game console */}
                <section className={styles.console} aria-label={t("title")}>
                    <DiceStage
                        ref={stageRef}
                        count={count}
                        diceStyle={diceStyle}
                        reducedMotion={reducedMotion}
                        labels={rolling ? [] : results}
                        onImpact={onImpact}
                        onStatus={setStatus}
                        onTap={() => void roll()}
                        loadingText={t("loading")}
                        errorText={t("noWebgl")}
                    >
                        <div className={styles.overlayTop}>
                            <span>
                                {specialText && !rolling && (
                                    <span key={rollId} className={styles.special}>
                                        ✦ {specialText}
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
                        {status === "ready" && !rolling && results.length === 0 && (
                            <span className={styles.hint}>{t("tapHint")}</span>
                        )}
                    </DiceStage>

                    {/* Result strip */}
                    <div className={styles.resultStrip} aria-live="polite">
                        <div className="min-w-0 flex-1">
                            <p className={styles.eyebrow}>{t("lastRoll")}</p>
                            <div className="mt-2 flex items-center gap-2.5">
                                {(results.length ? results : Array.from({ length: count }, () => null)).map((v, i) => (
                                    <span
                                        key={`${rollId}-${i}`}
                                        className={v ? styles.dieIn : "text-white"}
                                        style={v ? { animationDelay: `${i * 60}ms` } : undefined}
                                    >
                                        <MiniDie value={v} style={diceStyle} size={34} />
                                    </span>
                                ))}
                                {rolling && <span className="text-sm text-[var(--dz-muted)]">{t("rolling")}</span>}
                            </div>
                        </div>
                        <div className="text-end">
                            <p className={styles.eyebrow}>{t("total")}</p>
                            <p key={rollId} className={`${styles.total} ${results.length ? styles.totalIn : "opacity-30"}`}>
                                {results.length ? total : "–"}
                            </p>
                        </div>
                        {results.length > 0 && <span className="sr-only">{results.join(", ")}</span>}
                    </div>

                    {/* Controls */}
                    <div className={styles.controls}>
                        <div>
                            <p className={`${styles.eyebrow} mb-2`} id="dice-count-label">
                                {t("label")}
                            </p>
                            <div
                                className={styles.segment}
                                role="radiogroup"
                                aria-labelledby="dice-count-label"
                                style={{ "--n": COUNTS.length, "--i": countIndex } as React.CSSProperties}
                            >
                                <span className={styles.segIndicator} aria-hidden="true" />
                                {COUNTS.map((n) => (
                                    <button
                                        key={n}
                                        type="button"
                                        role="radio"
                                        aria-checked={count === n}
                                        disabled={rolling}
                                        className={styles.segOption}
                                        onClick={(e) => {
                                            blurIfPointer(e);
                                            pickCount(n);
                                        }}
                                    >
                                        <span className={styles.countIcon} aria-hidden="true">
                                            {Array.from({ length: n }, (_, i) => (
                                                <span key={i} />
                                            ))}
                                        </span>
                                        <span>{t("option", { count: n })}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <p className={`${styles.eyebrow} mb-2`} id="dice-style-label">
                                {t("styleTitle")}
                            </p>
                            <div
                                className={styles.segment}
                                role="radiogroup"
                                aria-labelledby="dice-style-label"
                                style={{ "--n": STYLES.length, "--i": styleIndex } as React.CSSProperties}
                            >
                                <span className={styles.segIndicator} aria-hidden="true" />
                                {STYLES.map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        role="radio"
                                        aria-checked={diceStyle === s}
                                        disabled={rolling}
                                        className={styles.segOption}
                                        onClick={(e) => {
                                            blurIfPointer(e);
                                            pickStyle(s);
                                        }}
                                    >
                                        <span
                                            className={styles.swatch}
                                            style={{ background: SWATCH[s].bg, "--pip": SWATCH[s].pip } as React.CSSProperties}
                                            aria-hidden="true"
                                        />
                                        <span>{styleLabel(s)}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            className={styles.rollBtn}
                            onClick={() => void roll()}
                            disabled={rolling || status === "loading"}
                            data-rolling={rolling}
                            aria-keyshortcuts="Space"
                        >
                            <svg className={styles.rollIcon} width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="3" y="3" width="18" height="18" rx="5" fill="rgba(255,255,255,0.95)" />
                                <circle cx="8.2" cy="8.2" r="1.7" fill="#9b0f1f" />
                                <circle cx="12" cy="12" r="1.7" fill="#9b0f1f" />
                                <circle cx="15.8" cy="15.8" r="1.7" fill="#9b0f1f" />
                            </svg>
                            <span>{rolling ? t("rolling") : t("roll")}</span>
                            {!rolling && <kbd className={styles.kbd}>Space</kbd>}
                        </button>
                    </div>

                    <p className="px-5 pb-5 text-center text-[12px] leading-snug text-[rgba(245,241,232,0.45)]">{t("fairNote")}</p>
                </section>

                {/* Stats & history */}
                {stats && (
                    <section className="ys-card mt-5 p-4 sm:p-5">
                        <div className="grid grid-cols-3 gap-2 border-b border-[var(--border-light)] pb-4 text-center">
                            <div>
                                <p className="font-heading text-2xl font-bold tabular-nums text-[var(--text-primary)]">{stats.rolls}</p>
                                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t("rollsLabel")}</p>
                            </div>
                            <div>
                                <p className="font-heading text-2xl font-bold tabular-nums text-[var(--text-primary)]">{stats.avg.toFixed(1)}</p>
                                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t("avgLabel")}</p>
                            </div>
                            <div>
                                <p className="font-heading text-2xl font-bold tabular-nums text-[var(--text-primary)]">{stats.best}</p>
                                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t("bestLabel")}</p>
                            </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t("history")}</h2>
                            <span className="text-[11px] text-[var(--text-muted)]">{t("maxHistory")}</span>
                        </div>
                        <ol className="mt-3 flex flex-wrap gap-2">
                            {history.map((r, idx) => (
                                <li
                                    key={history.length - idx}
                                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
                                        idx === 0
                                            ? "border-[var(--text-primary)]/25 bg-[var(--surface-2)] shadow-sm"
                                            : "border-[var(--border-light)] opacity-75"
                                    }`}
                                >
                                    {r.dice.map((d, i) => (
                                        <MiniDie key={i} value={d} style={r.style} size={22} />
                                    ))}
                                    {r.dice.length > 1 && (
                                        <span className="ps-1 text-sm font-bold tabular-nums text-[var(--text-primary)]">{r.total}</span>
                                    )}
                                </li>
                            ))}
                        </ol>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={share}
                                disabled={!results.length || rolling}
                                className="flex h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] text-sm font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] disabled:opacity-50"
                            >
                                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                {copied ? t("copied") : t("share")}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setHistory([]);
                                    setResults([]);
                                }}
                                disabled={rolling}
                                className="group flex h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)] text-sm font-semibold text-[var(--text-muted)] transition hover:border-santa-red/30 hover:text-santa-red disabled:opacity-50"
                            >
                                <RotateCcw className="h-4 w-4 transition-transform group-hover:-rotate-180" />
                                {t("clear")}
                            </button>
                        </div>
                    </section>
                )}

                {/* About */}
                <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
                    <section className="ys-card p-5 sm:p-6">
                        <h2 className="mb-3 font-heading text-headline-md text-[var(--text-primary)]">{t("howTitle")}</h2>
                        <ol className="space-y-3">
                            {howSteps.map((step, i) => (
                                <li key={i} className="flex gap-3 text-[var(--text-secondary)]">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--text-primary)]">
                                        {i + 1}
                                    </span>
                                    <span className="pt-0.5 text-body-md leading-relaxed">{step}</span>
                                </li>
                            ))}
                        </ol>
                    </section>
                    <section className="ys-card p-5 sm:p-6">
                        <h2 className="mb-3 font-heading text-headline-md text-[var(--text-primary)]">{t("aboutTitle")}</h2>
                        <p className="mb-4 text-body-md leading-relaxed text-[var(--text-secondary)]">{t("aboutText")}</p>
                        <h3 className="mb-2 text-label-md font-semibold text-[var(--text-primary)]">{t("featuresTitle")}</h3>
                        <ul className="space-y-2">
                            {features.map((f, i) => (
                                <li key={i} className="flex gap-2 text-sm text-[var(--text-secondary)]">
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-santa-red" />
                                    <span>{f}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            </div>
        </div>
    );
}
