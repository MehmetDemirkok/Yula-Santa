"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale } from "next-intl";
import { ArrowLeft, Gift, Loader2, Lock, LogIn, ShieldCheck, Smartphone, Snowflake, Sparkles, TreePine, UserPlus, Users, Volume2, VolumeX } from "lucide-react";
import { localePath } from "@/lib/localePath";
import { loginHref } from "@/lib/auth/redirect";
import { useQueryParam } from "@/components/auth/useQueryParam";
import { normalizeRoomCode } from "@/lib/tombala/rooms";
import { cn } from "@/lib/utils";
import TombalaLocalGame from "./TombalaLocalGame";
import TombalaOnlineGame from "./TombalaOnlineGame";
import { useTombalaSound } from "./useTombalaSound";
import styles from "./tombala.module.css";

type GameMode = "local" | "online";

const INVITE_PARAM = "ekip";

const MEMBER_BENEFITS = [
    "Tek cihazda, ekipsiz aile oyunu",
    "Üyelerle ekip kurma ve 6 karakterli kodla katılma",
    "Her üye kendi cihazından kendi kartıyla oynar",
];

export default function TombalaClient() {
    const locale = useLocale();
    const { data: session, status } = useSession();
    const { soundOn, toggle: toggleSound, play: playSound } = useTombalaSound();
    const rawInvite = useQueryParam(INVITE_PARAM);
    const urlInviteCode = normalizeRoomCode(rawInvite);
    const [handledInvite, setHandledInvite] = useState<string | null>(null);
    const inviteCode = urlInviteCode && urlInviteCode !== handledInvite ? urlInviteCode : null;
    const [modeChoice, setModeChoice] = useState<GameMode | null>(null);
    const [playing, setPlaying] = useState(false);
    const mode: GameMode = modeChoice ?? (inviteCode ? "online" : "local");
    const setMode = (next: GameMode) => {
        setPlaying(false);
        setModeChoice(next);
    };
    const authenticated = status === "authenticated" && Boolean(session?.user);

    const clearInviteParam = useCallback(() => {
        if (urlInviteCode) setHandledInvite(urlInviteCode);
        // Keep the online tab open after the invite is consumed.
        setModeChoice((current) => current ?? "online");
        try {
            const url = new URL(window.location.href);
            if (!url.searchParams.has(INVITE_PARAM)) return;
            url.searchParams.delete(INVITE_PARAM);
            window.history.replaceState(
                window.history.state,
                "",
                `${url.pathname}${url.search}${url.hash}`,
            );
        } catch {
            /* history unavailable */
        }
    }, [urlInviteCode]);

    const basePath = localePath(locale, "/tools/tombala");
    const thisPath = inviteCode ? `${basePath}?${INVITE_PARAM}=${encodeURIComponent(inviteCode)}` : basePath;
    const loginLink = loginHref(localePath(locale, "/login"), thisPath);
    const registerLink = loginHref(localePath(locale, "/register"), thisPath);

    return (
        <div
            lang="tr"
            className="ys-page-shell relative overflow-hidden px-4 py-6 transition-colors duration-300 sm:py-9"
        >
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                <div className="absolute -top-28 right-[-8%] h-[420px] w-[420px] rounded-full bg-santa-red/12 blur-3xl" />
                <div className="absolute bottom-[-18%] left-[-12%] h-[460px] w-[460px] rounded-full bg-amber-300/15 blur-3xl dark:bg-amber-900/10" />
                <div className="absolute left-1/2 top-1/3 h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-christmas-green/6 blur-3xl" />
                <Snowflake className={cn(styles.twinkle, "absolute left-[5%] top-28 hidden h-10 w-10 text-sky-400/25 sm:block")} />
                <Snowflake className={cn(styles.twinkle, "absolute right-[4%] top-[470px] hidden h-7 w-7 text-sky-400/20 md:block")} style={{ animationDelay: "1.1s" }} />
                <Sparkles className={cn(styles.twinkle, "absolute right-[12%] top-16 hidden h-4 w-4 text-[#E09600]/50 sm:block")} style={{ animationDelay: "0.5s" }} />
            </div>

            <div className={cn("relative mx-auto transition-[max-width]", playing ? "max-w-7xl" : "max-w-5xl")}>
                <header
                    className={cn(
                        styles.hero,
                        playing
                            ? "mb-3 px-5 py-3.5 sm:px-6 sm:py-4"
                            : "mb-4 px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-7"
                    )}
                >
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[10px]">
                        <svg viewBox="0 0 400 14" preserveAspectRatio="none" className="h-full w-full fill-white/85 dark:fill-white/15">
                            <path d="M0 0H400V4C385 11 372 11 358 6C345 2 332 3 318 8C302 13 288 12 272 6C258 1 244 3 230 8C214 13 198 11 184 5C170 1 156 3 142 9C128 13 112 12 98 6C84 1 70 3 56 8C40 13 24 12 12 7C7 5 3 4 0 4Z" />
                        </svg>
                    </div>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                        {!playing && (
                            <>
                                <div className={cn(styles.heroGlow, "-right-12 -top-20 h-60 w-60 bg-[#FFE08A]/25")} />
                                <div className={cn(styles.heroGlow, "-bottom-28 left-1/3 h-64 w-64 bg-[#4F46E5]/30")} />
                                <div className="absolute right-7 top-1/2 hidden -translate-y-1/2 items-center gap-3 lg:flex">
                                    <span className={cn(styles.ball, styles.floaty, "h-16 w-16 font-heading text-xl font-black")} style={{ animationDelay: "0.15s" }}>
                                        7
                                    </span>
                                    <span className={cn(styles.ball, styles.floaty, "mt-9 h-20 w-20 font-heading text-2xl font-black")} style={{ animationDelay: "0.85s" }}>
                                        24
                                    </span>
                                    <span className={cn(styles.ball, styles.goldBall, styles.floaty, "h-14 w-14 font-heading text-lg font-black")} style={{ animationDelay: "1.45s" }}>
                                        90
                                    </span>
                                </div>
                                <Sparkles className={cn(styles.twinkle, "absolute left-[44%] top-8 h-4 w-4 text-[#FFE08A]")} />
                                <Sparkles className={cn(styles.twinkle, "absolute bottom-9 left-[55%] h-3 w-3 text-[#FFE08A]/80")} style={{ animationDelay: "0.8s" }} />
                                <Sparkles className={cn(styles.twinkle, "absolute left-[70%] top-20 hidden h-3 w-3 text-[#FFE08A]/70 sm:block")} style={{ animationDelay: "1.4s" }} />
                            </>
                        )}
                    </div>

                    <div className={cn("relative z-10", !playing && "lg:pr-56")}>
                        <div className="flex items-start gap-3 sm:gap-4">
                            <Link
                                href={localePath(locale, "/tools")}
                                className={cn(
                                    "flex shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-sm backdrop-blur transition-all hover:scale-105 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]",
                                    playing ? "h-10 w-10" : "mt-1 h-11 w-11"
                                )}
                                aria-label="Araçlara dön"
                            >
                                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                            </Link>
                            <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 text-label-sm font-semibold uppercase tracking-[0.18em] text-[#FFE08A]">
                                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                    YulaSanta · Yılbaşı Tombalası
                                </p>
                                <h1
                                    className={cn(
                                        "mt-1 font-heading font-black leading-none tracking-tight text-white drop-shadow-[0_2px_12px_rgba(45,0,8,0.35)]",
                                        playing ? "text-2xl sm:text-3xl" : "text-[2.5rem] sm:text-5xl"
                                    )}
                                >
                                    Tombala
                                </h1>
                                {!playing && (
                                    <>
                                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                                            Üyelere özel, ailece oynanan ücretsiz tombala — ekipsiz tek cihazda ya da
                                            online ekiple. Kartını al, çinkoyu yakala, tombala ile kazan!
                                        </p>
                                        <div className="mt-4 flex flex-wrap gap-1.5 sm:gap-2">
                                            {[
                                                { icon: ShieldCheck, label: "Üyelere özel" },
                                                { icon: TreePine, label: "1–90 sayı" },
                                                { icon: Users, label: "2–8 oyuncu" },
                                                { icon: Gift, label: "Ücretsiz" },
                                            ].map((chip) => (
                                                <span
                                                    key={chip.label}
                                                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm sm:text-xs"
                                                >
                                                    <chip.icon className="h-3.5 w-3.5 text-[#FFE08A]" aria-hidden="true" />
                                                    {chip.label}
                                                </span>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={toggleSound}
                                aria-pressed={soundOn}
                                aria-label={soundOn ? "Sesi kapat" : "Sesi aç"}
                                title={soundOn ? "Sesi kapat" : "Sesi aç"}
                                className={cn(
                                    "relative z-20 flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-white shadow-sm backdrop-blur transition-all hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]",
                                    playing ? "h-10" : "h-11"
                                )}
                            >
                                {soundOn ? (
                                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                                )}
                                <span className="hidden text-xs font-semibold sm:inline">
                                    {soundOn ? "Ses açık" : "Ses kapalı"}
                                </span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Legal / entertainment notice: always visible */}
                <div
                    className={cn(
                        "flex items-start rounded-2xl border border-[#E09600]/45 bg-gradient-to-r from-[#E09600]/14 via-[#E09600]/7 to-transparent text-[var(--text-primary)] shadow-[0_10px_26px_-22px_rgba(224,150,0,0.85)]",
                        playing
                            ? "mb-3 items-center gap-2 px-3 py-2 text-xs leading-snug sm:gap-2.5"
                            : "mb-5 gap-3 px-4 py-3.5 text-sm leading-relaxed"
                    )}
                >
                    <span
                        className={cn(
                            "flex shrink-0 items-center justify-center rounded-full bg-[#E09600]/15 text-[#B97A00] dark:text-[#FFD166]",
                            playing ? "h-6 w-6" : "mt-0.5 h-7 w-7"
                        )}
                        aria-hidden="true"
                    >
                        <Gift className={playing ? "h-3.5 w-3.5" : "h-4 w-4"} />
                    </span>
                    {playing ? (
                        <p>
                            <strong>Sadece eğlence amaçlıdır.</strong> Para, bahis, ödül veya maddi kazanç yoktur.
                        </p>
                    ) : (
                        <p>
                            <strong>Sadece eğlence amaçlıdır.</strong> Tombala yalnızca aile ve arkadaşlarınızla yılbaşı
                            gibi özel günlerde ücretsiz vakit geçirmeniz için yapılmıştır. Bu oyunda{" "}
                            <strong>para, bahis, ödül veya herhangi bir maddi kazanç yoktur</strong>; oyun ücretsizdir,
                            hiçbir ödeme alınmaz ve oyundan kazanç sağlanamaz.
                        </p>
                    )}
                </div>

                {status === "loading" ? (
                    <section
                        className={cn(styles.panel, "mx-auto flex max-w-xl flex-col items-center gap-3 p-8 text-center text-sm text-[var(--text-muted)]")}
                        role="status"
                    >
                        <span className={styles.panelAccent} aria-hidden="true" />
                        <Loader2 className="h-6 w-6 animate-spin text-santa-red" aria-hidden="true" />
                        Oturumun kontrol ediliyor...
                    </section>
                ) : !authenticated ? (
                    <section className={cn(styles.panel, "mx-auto max-w-xl p-6 text-center sm:p-8")}>
                        <span className={styles.panelAccent} aria-hidden="true" />
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D62839] to-[#8E101B] text-white shadow-[0_12px_26px_-12px_rgba(182,23,34,0.8)] ring-2 ring-[#FFE08A]/45">
                            <Lock className="h-7 w-7" aria-hidden="true" />
                        </div>
                        <h2 className="font-heading text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                            Sadece üyeler oynayabilir
                        </h2>
                        <p className="mt-2 text-body-md text-[var(--text-secondary)]">
                            Tombala üyelerimize özeldir. Ücretsiz bir hesapla giriş yaptıktan sonra tek cihazda ekipsiz
                            oynayabilir ya da ekip kurup diğer üyelerle online bağlanabilirsin.
                        </p>
                        {inviteCode && (
                            <p
                                role="status"
                                className="mx-auto mt-4 flex max-w-sm items-start gap-2 rounded-xl border border-santa-red/30 bg-santa-red/10 px-3.5 py-3 text-start text-sm font-semibold text-santa-red"
                            >
                                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                    Bir tombala ekibine davet edildin ({inviteCode}). Giriş yaptıktan sonra otomatik
                                    olarak ekibin lobisine katılacaksın.
                                </span>
                            </p>
                        )}
                        <ul className="mx-auto mt-5 grid max-w-sm gap-2 text-start text-sm text-[var(--text-secondary)]">
                            {MEMBER_BENEFITS.map((item) => (
                                <li
                                    key={item}
                                    className="flex items-start gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)]/60 px-3 py-2.5"
                                >
                                    <ShieldCheck
                                        className="mt-0.5 h-4 w-4 shrink-0 text-santa-red"
                                        aria-hidden="true"
                                    />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                            <Link
                                href={loginLink}
                                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#C91E2B] to-[#9E111D] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(182,23,34,0.32),inset_0_1px_0_rgba(255,255,255,0.2)] ring-1 ring-[#FFE08A]/30 transition hover:brightness-110"
                            >
                                <LogIn className="h-4 w-4" aria-hidden="true" />
                                Giriş Yap
                            </Link>
                            <Link
                                href={registerLink}
                                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-indigo-accent/25 bg-indigo-accent/10 px-6 py-3 text-sm font-bold text-indigo-accent shadow-sm transition hover:bg-indigo-accent/15"
                            >
                                <UserPlus className="h-4 w-4" aria-hidden="true" />
                                Üye Ol
                            </Link>
                        </div>
                        <p className="mt-4 text-label-sm leading-relaxed text-[var(--text-muted)]">
                            E-posta ve şifreyle ücretsiz üye olabilir ya da Google hesabınla giriş yapabilirsin.
                            Girişten sonra bu sayfaya geri dönersin.
                        </p>
                    </section>
                ) : (
                    <>
                        <div
                            className={cn(styles.panel, "grid grid-cols-2 gap-2 p-1.5", playing ? "mb-3" : "mb-5")}
                            role="tablist"
                            aria-label="Oyun modu"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === "local"}
                                onClick={() => setMode("local")}
                                className={cn(
                                    "inline-flex min-h-[56px] cursor-pointer items-center justify-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold transition-all sm:gap-3",
                                    mode === "local"
                                        ? "bg-gradient-to-br from-[#C91E2B] to-[#8E101B] text-white shadow-[0_10px_24px_-12px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35"
                                        : "text-[var(--text-secondary)] hover:bg-santa-red/5 hover:text-santa-red"
                                )}
                            >
                                <span
                                    className={cn(
                                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                                        mode === "local"
                                            ? "bg-white/15 text-[#FFE08A]"
                                            : "bg-santa-red/10 text-santa-red"
                                    )}
                                >
                                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 text-left">
                                    <span className="block leading-tight">
                                        Tek Cihaz<span className="hidden sm:inline"> (Ekipsiz)</span>
                                    </span>
                                    <span
                                        className={cn(
                                            "hidden text-[10px] font-medium leading-tight sm:block",
                                            mode === "local" ? "text-white/75" : "text-[var(--text-muted)]"
                                        )}
                                    >
                                        Aynı ekranda 1–8 kişi
                                    </span>
                                </span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === "online"}
                                onClick={() => setMode("online")}
                                className={cn(
                                    "inline-flex min-h-[56px] cursor-pointer items-center justify-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold transition-all sm:gap-3",
                                    mode === "online"
                                        ? "bg-gradient-to-br from-[#C91E2B] to-[#8E101B] text-white shadow-[0_10px_24px_-12px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35"
                                        : "text-[var(--text-secondary)] hover:bg-santa-red/5 hover:text-santa-red"
                                )}
                            >
                                <span
                                    className={cn(
                                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                                        mode === "online"
                                            ? "bg-white/15 text-[#FFE08A]"
                                            : "bg-santa-red/10 text-santa-red"
                                    )}
                                >
                                    <Users className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 text-left">
                                    <span className="block leading-tight">Online Ekip</span>
                                    <span
                                        className={cn(
                                            "hidden text-[10px] font-medium leading-tight sm:block",
                                            mode === "online" ? "text-white/75" : "text-[var(--text-muted)]"
                                        )}
                                    >
                                        Kodla arkadaşlarını davet et
                                    </span>
                                </span>
                            </button>
                        </div>

                        {mode === "local" ? (
                            <TombalaLocalGame
                                onPlayingChange={setPlaying}
                                playSound={playSound}
                                soundOn={soundOn}
                                onToggleSound={toggleSound}
                            />
                        ) : (
                            <TombalaOnlineGame
                                inviteCode={inviteCode}
                                onInviteHandled={clearInviteParam}
                                onPlayingChange={setPlaying}
                                playSound={playSound}
                                soundOn={soundOn}
                                onToggleSound={toggleSound}
                            />
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
