"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import {
    Youtube,
    Gift,
    Dice5,
    Coins,
    Hash,
    ArrowRight,
    CheckCircle2,
    ShieldCheck,
    Zap,
    Users,
    Trophy,
    Sparkles,
    Aperture,
    Ticket,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { CountdownBanner } from "@/components/NewYearTheme/CountdownBanner";
import { isNewYearThemeActive } from "@/components/NewYearTheme/config";
import { FestiveMascot, GiftBow, HeroDecor, SnowCap } from "@/components/NewYearTheme/HomeDecor";
import { FestiveTree } from "@/components/NewYearTheme/SantaDecor";
import { localePath } from "@/lib/localePath";
import DrawStats from "@/components/home/DrawStats";

export default function HomeClientPage() {
    const { locale } = useParams();
    const t = useTranslations();
    const seasonal = isNewYearThemeActive();

    const trustPoints = [
        { label: t("home.secure"), icon: ShieldCheck, color: "text-success-green" },
        { label: t("home.fast"), icon: Zap, color: "text-indigo-accent" },
        { label: t("home.noPassword"), icon: CheckCircle2, color: "text-santa-red" },
        { label: t("home.noRegistration"), icon: Users, color: "text-foreground" },
    ];

    // Every tool appears exactly once on the page: the main draws first, the rest below.
    const mainDraws = [
        {
            title: t("tools.tombala"),
            desc: t("tools.tombalaShort"),
            icon: Ticket,
            href: localePath(locale, "/tools/tombala"),
            iconBg: "bg-red-600 text-white",
            highlight: false,
            isNew: true,
            badge: t("tools.new"),
        },
        {
            title: t("home.youtubeGiveaway"),
            desc: t("giveaway.youtubeDesc"),
            icon: Youtube,
            href: localePath(locale, "/youtube"),
            iconBg: "bg-red-600 text-white",
            highlight: false,
            isNew: false,
            badge: "",
        },
        {
            title: t("home.secretDraw").replace(" 🎄", ""),
            desc: t("home.subtitle"),
            icon: Gift,
            href: localePath(locale, "/secret-santa"),
            iconBg: "bg-santa-red text-white",
            highlight: seasonal,
            isNew: false,
            badge: "",
        },
        {
            title: t("footer.namePicker"),
            desc: t("home.namePickerDesc"),
            icon: Trophy,
            href: localePath(locale, "/raffle"),
            iconBg: "bg-amber-500 text-white",
            highlight: false,
            isNew: false,
            badge: "",
        },
    ];

    const quickTools = [
        { name: t("tools.wheelOfFortune"), icon: Aperture, href: localePath(locale, "/tools/wheel-of-fortune"), color: "bg-pink-500" },
        { name: t("tools.dice"), icon: Dice5, href: localePath(locale, "/tools/dice"), color: "bg-indigo-500" },
        { name: t("tools.coinFlip"), icon: Coins, href: localePath(locale, "/tools/coin-flip"), color: "bg-amber-500" },
        { name: t("tools.randomNumber"), icon: Hash, href: localePath(locale, "/tools/random-number"), color: "bg-emerald-500" },
        { name: t("tools.shortStraw"), icon: Sparkles, href: localePath(locale, "/tools/short-straw"), color: "bg-rose-500" },
        { name: t("tools.teamGenerator"), icon: Users, href: localePath(locale, "/tools/team-generator"), color: "bg-purple-500" },
        { name: t("tools.giftSuggestions"), icon: Gift, href: localePath(locale, "/tools/gift-suggestions"), color: "bg-fuchsia-500" },
    ];

    return (
        <main className="ys-page-shell relative overflow-hidden !min-h-0 transition-colors duration-300">
            {seasonal && (
                <FestiveTree className="right-[-70px] top-[40px] h-[440px] w-auto opacity-30 dark:opacity-40 sm:right-[-20px] sm:h-[560px] sm:opacity-45 lg:right-[max(0px,calc(50%-640px))] lg:top-[56px] lg:h-[720px] lg:opacity-100 xl:h-[780px]" />
            )}
            <section className={cn("relative overflow-hidden pb-6 lg:pb-10", seasonal ? "pt-[56px]" : "pt-[36px]")}>
                {seasonal && <HeroDecor />}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full -z-10 pointer-events-none">
                    <div className="absolute top-[-8%] right-[-8%] w-[420px] h-[420px] bg-red-100/40 dark:bg-red-500/15 rounded-full blur-[100px]" />
                    <div className="absolute bottom-[-5%] left-[-8%] w-[380px] h-[380px] bg-cyan-100/30 dark:bg-cyan-500/10 rounded-full blur-[100px]" />
                </div>

                <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 px-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-x-12">
                    <div>
                        <div className="mb-2 flex flex-wrap items-center gap-2 lg:mb-4">
                            {seasonal && (
                                <div className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--santa-red)_10%,transparent)] px-3 py-1 text-xs font-bold tracking-wide text-santa-red">
                                    <span className="text-gold" aria-hidden>✦</span>
                                    <span>{t("home.happyNewYear")}</span>
                                </div>
                            )}
                            <Link
                                href={localePath(locale, "/tools/tombala")}
                                title={t("tools.tombalaShort")}
                                className="group inline-flex items-center gap-1.5 rounded-full border border-santa-red/25 bg-[var(--card-bg)] px-2 py-1 text-xs font-bold tracking-wide text-foreground shadow-sm transition-all hover:border-santa-red/50 hover:bg-santa-red/5"
                            >
                                <span className="inline-flex items-center gap-1 rounded-full bg-santa-red px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                                    {t("tools.new")}
                                </span>
                                <span className="font-heading text-[13px] font-extrabold text-foreground">{t("tools.tombala")}</span>
                                <ArrowRight className="h-3.5 w-3.5 text-santa-red transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
                            </Link>
                        </div>
                        <h1 className="font-heading text-[26px] font-extrabold leading-tight tracking-tight text-foreground sm:text-headline-lg lg:text-4xl xl:text-display-lg">
                            {t("home.heroTitle")}
                        </h1>
                    </div>

                    <div className="lg:row-span-2">
                        <div className="relative aspect-square w-[116px] sm:w-[170px] lg:w-[360px]">
                            <div className="absolute inset-0 scale-90 rounded-full bg-santa-red/5 blur-3xl" />
                            {seasonal ? (
                                <FestiveMascot hint />
                            ) : (
                                <img
                                    alt="YulaSanta Mascot"
                                    className="relative z-10 h-full w-full object-contain drop-shadow-2xl animate-float"
                                    src="/yula-mascot.png"
                                />
                            )}
                        </div>
                    </div>

                    <div className="col-span-2 lg:col-span-1">
                        <p className="mb-4 max-w-xl text-sm font-medium leading-relaxed text-[var(--text-secondary)] sm:text-base lg:text-lg">
                            {t("home.heroSubtitle")}
                        </p>

                        {seasonal && (
                            <Link
                                href={localePath(locale, "/secret-santa")}
                                className="ys-festive-cta group mb-4 flex min-h-[68px] w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-[#D62839] via-santa-red to-[#8E101B] px-4 text-center font-heading text-lg font-extrabold leading-tight text-white shadow-[0_14px_32px_-12px_rgba(182,23,34,0.75)] transition-transform hover:-translate-y-0.5 sm:text-xl"
                            >
                                <Gift className="h-7 w-7 shrink-0 text-[#FFE08A] transition-transform group-hover:scale-110" aria-hidden="true" />
                                {t("home.santaCta")}
                                <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
                            </Link>
                        )}

                        {seasonal && (
                            <div className="mb-4 max-w-md">
                                <CountdownBanner compact />
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
                            <Link
                                href={localePath(locale, "/youtube")}
                                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-red-600 px-2 text-center text-sm font-bold leading-tight text-white shadow-lg shadow-red-200/70 transition-all hover:bg-red-500 dark:shadow-red-500/20 sm:px-6 lg:text-base"
                            >
                                <Youtube className="h-5 w-5 shrink-0" />
                                {t("home.youtubeGiveaway")}
                            </Link>
                            <Link
                                href={localePath(locale, "/raffle")}
                                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--card-border)] bg-[var(--card-bg)] px-2 text-center text-sm font-bold leading-tight text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-2)] sm:px-6 lg:text-base"
                            >
                                <Trophy className="h-5 w-5 shrink-0" />
                                {t("footer.namePicker")}
                            </Link>
                        </div>

                        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
                            {trustPoints.map((point) => (
                                <li key={point.label} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] lg:text-sm">
                                    <point.icon className={cn("h-4 w-4 shrink-0", point.color)} aria-hidden="true" />
                                    {point.label}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            <section id="draws" className="relative pb-8 lg:pb-12">
                <div className="mx-auto max-w-6xl px-4">
                    <h2 className="mb-3 font-heading text-xl font-bold tracking-tight text-foreground lg:mb-4 lg:text-2xl">
                        {t("tools.title")}
                    </h2>

                    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
                        {mainDraws.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "group relative flex h-full flex-col gap-2 overflow-hidden rounded-2xl border bg-[var(--card-bg)] p-3 transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-4 lg:p-5",
                                    seasonal && "pt-4 sm:pt-5 lg:pt-6",
                                    item.highlight
                                        ? "border-[color-mix(in_srgb,var(--gold)_55%,transparent)]"
                                        : item.isNew
                                            ? "border-santa-red/35 shadow-[0_10px_28px_-20px_rgba(182,23,34,0.55)] hover:border-santa-red/55"
                                            : "border-[var(--card-border)]"
                                )}
                            >
                                {seasonal && <SnowCap />}
                                {item.highlight && <GiftBow />}
                                <div className="flex items-center justify-between">
                                    <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl lg:h-12 lg:w-12", item.iconBg)}>
                                        <item.icon className="h-5 w-5 lg:h-6 lg:w-6" />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {item.badge ? (
                                            <span className="inline-flex items-center rounded-full bg-santa-red px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-sm">
                                                {item.badge}
                                            </span>
                                        ) : null}
                                        <ArrowRight className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
                                    </div>
                                </div>
                                <h3 className="font-heading text-sm font-bold leading-tight text-foreground sm:text-base lg:text-lg">
                                    {item.title}
                                </h3>
                                <p className="hidden text-sm leading-relaxed text-[var(--text-secondary)] lg:block">{item.desc}</p>
                            </Link>
                        ))}
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3 sm:gap-3 lg:grid-cols-4">
                        {quickTools.map((tool) => (
                            <Link
                                key={tool.href}
                                href={tool.href}
                                className="group flex min-h-[52px] items-center gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 py-1.5 transition-colors hover:border-santa-red/30"
                            >
                                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white", tool.color)}>
                                    <tool.icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 text-sm font-semibold leading-tight text-foreground">{tool.name}</span>
                            </Link>
                        ))}
                        <Link
                            href={localePath(locale, "/tools")}
                            className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-medium)] px-2.5 py-1.5 text-sm font-bold text-[var(--text-secondary)] transition-colors hover:text-foreground"
                        >
                            {t("tools.title")}
                            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        </Link>
                    </div>
                </div>
            </section>

            <DrawStats />
        </main>
    );
}
