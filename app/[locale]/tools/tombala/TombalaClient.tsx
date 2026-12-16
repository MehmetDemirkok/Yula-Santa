"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale } from "next-intl";
import { ArrowLeft, Lock, LogIn, ShieldCheck, Smartphone, UserPlus, Users } from "lucide-react";
import { localePath } from "@/lib/localePath";
import { loginHref } from "@/lib/auth/redirect";
import { cn } from "@/lib/utils";
import TombalaLocalGame from "./TombalaLocalGame";
import TombalaOnlineGame from "./TombalaOnlineGame";

type GameMode = "local" | "online";

const MEMBER_BENEFITS = [
    "Tek cihazda, ekipsiz aile oyunu",
    "Üyelerle ekip kurma ve 6 karakterli kodla katılma",
    "Her üye kendi cihazından kendi kartıyla oynar",
];

export default function TombalaClient() {
    const locale = useLocale();
    const { data: session, status } = useSession();
    const [mode, setMode] = useState<GameMode>("local");
    const authenticated = status === "authenticated" && Boolean(session?.user);
    const thisPath = localePath(locale, "/tools/tombala");
    const loginLink = loginHref(localePath(locale, "/login"), thisPath);
    const registerLink = loginHref(localePath(locale, "/register"), thisPath);

    return (
        <div
            lang="tr"
            className="ys-page-shell relative overflow-hidden px-4 py-6 transition-colors duration-300 sm:py-9"
        >
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                <div className="absolute -top-28 right-[-8%] h-[400px] w-[400px] rounded-full bg-santa-red/12 blur-3xl" />
                <div className="absolute bottom-[-18%] left-[-12%] h-[440px] w-[440px] rounded-full bg-amber-300/15 blur-3xl dark:bg-amber-900/10" />
            </div>

            <div className="relative mx-auto max-w-5xl">
                <div className="mb-5 flex items-start gap-4">
                    <Link
                        href={localePath(locale, "/tools")}
                        className="mt-1 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-2.5 shadow-md backdrop-blur transition-all hover:scale-105 hover:shadow-lg"
                        aria-label="Araçlara dön"
                    >
                        <ArrowLeft className="h-5 w-5 text-[var(--text-secondary)]" />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <p className="mb-1 text-label-sm font-semibold uppercase tracking-[0.18em] text-santa-red/80">
                            YulaSanta
                        </p>
                        <h1 className="font-heading text-headline-lg-mobile text-[var(--text-primary)] sm:text-headline-lg">
                            Tombala
                        </h1>
                        <p className="mt-1 text-body-md text-[var(--text-secondary)]">
                            Üyelere özel, ailece oynanan ücretsiz tombala — ekipsiz tek cihazda ya da online ekiple.
                        </p>
                    </div>
                </div>

                {/* Legal / entertainment notice: always visible */}
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#E09600]/45 bg-[#E09600]/10 px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
                    <span className="mt-0.5 text-lg" aria-hidden="true">
                        🎈
                    </span>
                    <p>
                        <strong>Sadece eğlence amaçlıdır.</strong> Tombala yalnızca aile ve arkadaşlarınızla yılbaşı
                        gibi özel günlerde ücretsiz vakit geçirmeniz için yapılmıştır. Bu oyunda{" "}
                        <strong>para, bahis, ödül veya herhangi bir maddi kazanç yoktur</strong>; oyun ücretsizdir,
                        hiçbir ödeme alınmaz ve oyundan kazanç sağlanamaz.
                    </p>
                </div>

                {status === "loading" ? (
                    <section className="ys-card mx-auto max-w-xl p-8 text-center text-sm text-[var(--text-muted)]" role="status">
                        Oturumun kontrol ediliyor...
                    </section>
                ) : !authenticated ? (
                    <section className="ys-card mx-auto max-w-xl p-6 text-center sm:p-8">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-santa-red/10">
                            <Lock className="h-7 w-7 text-santa-red" aria-hidden="true" />
                        </div>
                        <h2 className="font-heading text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                            Sadece üyeler oynayabilir
                        </h2>
                        <p className="mt-2 text-body-md text-[var(--text-secondary)]">
                            Tombala üyelerimize özeldir. Ücretsiz bir hesapla giriş yaptıktan sonra tek cihazda ekipsiz
                            oynayabilir ya da ekip kurup diğer üyelerle online bağlanabilirsin.
                        </p>
                        <ul className="mx-auto mt-4 max-w-sm space-y-2 text-start text-sm text-[var(--text-secondary)]">
                            {MEMBER_BENEFITS.map((item) => (
                                <li key={item} className="flex items-start gap-2">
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
                                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-santa-red px-6 py-3 text-sm font-bold text-white shadow-[0_4px_16px_rgba(182,23,34,0.25),inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:brightness-110"
                            >
                                <LogIn className="h-4 w-4" aria-hidden="true" />
                                Giriş Yap
                            </Link>
                            <Link
                                href={registerLink}
                                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-indigo-accent/25 bg-indigo-accent/10 px-6 py-3 text-sm font-bold text-indigo-accent shadow-sm transition hover:bg-indigo-accent/15"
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
                            className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-light)] bg-[var(--card-bg)] p-1.5 shadow-sm"
                            role="tablist"
                            aria-label="Oyun modu"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === "local"}
                                onClick={() => setMode("local")}
                                className={cn(
                                    "inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-all",
                                    mode === "local"
                                        ? "bg-santa-red text-white shadow-[0_6px_16px_-8px_rgba(182,23,34,0.7)]"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                                )}
                            >
                                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                                Tek Cihaz (Ekipsiz)
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === "online"}
                                onClick={() => setMode("online")}
                                className={cn(
                                    "inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-all",
                                    mode === "online"
                                        ? "bg-santa-red text-white shadow-[0_6px_16px_-8px_rgba(182,23,34,0.7)]"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                                )}
                            >
                                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                                Online Ekip
                            </button>
                        </div>

                        {mode === "local" ? <TombalaLocalGame /> : <TombalaOnlineGame />}
                    </>
                )}
            </div>
        </div>
    );
}
