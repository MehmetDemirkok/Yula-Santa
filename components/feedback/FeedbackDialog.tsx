"use client";

/**
 * The feedback card. Two modes:
 * - "draw": one survey question shown before a result. A choice is selected
 *   first, then the visitor explains it in a short note before sending.
 *   "Skip" always reveals the result without an answer.
 * - "suggestion": the footer's free-text form.
 *
 * Answers go to /api/feedback only (never to analytics); analytics gets
 * shown/answered/skipped counts with the tool name and nothing else.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Loader2, Send, Sparkles, X } from "lucide-react";
import { QUESTIONS, MAX_TEXT_LENGTH, isIdeaNote, optionEmoji, type FeedbackTool, type QuestionId } from "@/lib/feedback/questions";
import { sendFeedback } from "@/lib/feedback/client";
import { useToast } from "@/lib/ToastContext";

type Props =
    | { mode: "draw"; question: QuestionId; tool: FeedbackTool; onAnswer: () => void; onSkip: () => void }
    | { mode: "suggestion"; onClose: () => void };

export function FeedbackDialog(props: Props) {
    const t = useTranslations("feedback");
    const locale = useLocale();
    const { toast } = useToast();
    const titleId = useId();
    const firstRef = useRef<HTMLButtonElement | null>(null);
    const textRef = useRef<HTMLTextAreaElement | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);

    const isDraw = props.mode === "draw";
    const question: QuestionId = props.mode === "draw" ? props.question : "suggestion";
    const tool: FeedbackTool = props.mode === "draw" ? props.tool : "site";
    const dismiss = props.mode === "draw" ? props.onSkip : props.onClose;

    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") dismiss();
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener("keydown", onKey);
        };
    }, [dismiss]);

    useEffect(() => {
        if (!isDraw || selected !== null) textRef.current?.focus();
        else firstRef.current?.focus();
    }, [isDraw, selected]);

    const choose = (option: string) => {
        if (props.mode !== "draw") return;
        setSelected(option);
    };

    const submitText = async () => {
        const note = text.trim();
        if (!note) return;
        if (props.mode === "draw") {
            if (!selected) return;
            // Fire and forget: the result must not wait for the network.
            void sendFeedback({ question, option: selected, tool, locale, text: note });
            toast.success(t("thanks"));
            props.onAnswer();
            return;
        }
        setSending(true);
        const ok = await sendFeedback({ question, option: "other", tool, locale, text: note });
        setSending(false);
        if (ok) {
            toast.success(t("thanks"));
            props.onClose();
        } else {
            toast.error(t("suggestion.error"));
        }
    };

    const options = QUESTIONS[question] as readonly string[];
    const isIdea = isDraw && selected !== null && isIdeaNote(question, selected);
    const heading = isIdea ? t("idea.title") : t(`questions.${question}.title`);
    const notePlaceholder = isIdea ? t("idea.placeholder") : isDraw ? t("otherPlaceholder") : t("suggestion.placeholder");

    return (
        <div
            className="fixed inset-0 z-[120] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
            onClick={(event) => {
                if (event.target === event.currentTarget) dismiss();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative w-full max-w-[520px] overflow-hidden rounded-t-[20px] border border-[var(--card-border)] bg-[var(--surface-1)] shadow-[var(--shadow-xl)] animate-zoom-in sm:rounded-[20px] motion-reduce:animate-none"
            >
                <div className="h-[4px] w-full bg-gradient-to-r from-[var(--santa-red)] via-[var(--gold)] to-[var(--indigo-accent)]" aria-hidden />
                <button
                    type="button"
                    onClick={dismiss}
                    aria-label={isDraw ? t("skip") : t("suggestion.close")}
                    className="absolute right-[10px] top-[14px] flex h-[40px] w-[40px] items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                >
                    <X className="h-[18px] w-[18px]" aria-hidden />
                </button>

                <div className="px-[20px] pb-[max(20px,env(safe-area-inset-bottom))] pt-[18px] sm:px-[24px] sm:pb-[24px]">
                    {isDraw ? (
                        <>
                            <span className="inline-flex items-center gap-[6px] rounded-full bg-[var(--santa-red)]/10 px-[10px] py-[4px] text-[12px] font-bold text-[var(--santa-red)]">
                                <Sparkles className="h-[13px] w-[13px]" aria-hidden />
                                {t("badge")}
                            </span>
                            <p className="mt-[10px] pr-[36px] text-[13px] leading-snug text-[var(--text-muted)]">{t("subtitle")}</p>
                            <h2 id={titleId} className="mt-[6px] pr-[36px] font-heading text-[20px] font-bold leading-tight text-[var(--text-primary)]">
                                {heading}
                            </h2>
                        </>
                    ) : (
                        <>
                            <h2 id={titleId} className="pr-[36px] font-heading text-[20px] font-bold leading-tight text-[var(--text-primary)]">
                                {t("suggestion.title")}
                            </h2>
                            <p className="mt-[6px] pr-[36px] text-[14px] leading-snug text-[var(--text-secondary)]">{t("suggestion.subtitle")}</p>
                        </>
                    )}

                    {isDraw ? (
                        <>
                            <div className="mt-[16px] grid grid-cols-2 gap-[8px]">
                                {options.map((option, index) => {
                                    const active = selected === option;
                                    return (
                                        <button
                                            key={option}
                                            ref={index === 0 ? firstRef : undefined}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => choose(option)}
                                            className={`flex h-[56px] items-center gap-[10px] rounded-[12px] border px-[12px] text-left text-[14px] font-semibold leading-tight text-[var(--text-primary)] transition hover:-translate-y-[1px] hover:border-[var(--santa-red)] hover:shadow-[var(--shadow-md)] active:translate-y-0 motion-reduce:transition-none ${
                                                active
                                                    ? "border-[var(--santa-red)] bg-[color-mix(in_srgb,var(--santa-red)_8%,var(--card-bg))] shadow-[var(--shadow-md)]"
                                                    : "border-[var(--border-medium)] bg-[var(--card-bg)]"
                                            } ${options.length % 2 === 1 && index === options.length - 1 ? "col-span-2" : ""}`}
                                        >
                                            <span className="text-[20px]" aria-hidden>{optionEmoji(question, option)}</span>
                                            <span className="min-w-0">{t(`questions.${question}.options.${option}`)}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {selected !== null && (
                                <div className="mt-[14px]">
                                    <label htmlFor={`${titleId}-note`} className="mb-[6px] block text-[13px] font-semibold text-[var(--text-primary)]">
                                        {t("notePrompt")}
                                    </label>
                                    <textarea
                                        id={`${titleId}-note`}
                                        ref={textRef}
                                        value={text}
                                        onChange={(event) => setText(event.target.value.slice(0, MAX_TEXT_LENGTH))}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void submitText();
                                        }}
                                        rows={3}
                                        maxLength={MAX_TEXT_LENGTH}
                                        placeholder={notePlaceholder}
                                        className="w-full resize-none rounded-[12px] border border-[var(--input-border)] bg-[var(--input-bg)] p-[12px] text-[15px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--input-focus)]"
                                    />
                                    <div className="mt-[4px] flex items-center justify-between gap-[8px] text-[12px] text-[var(--text-muted)]">
                                        <span>{t("noNames")}</span>
                                        <span className="tabular-nums">{text.length}/{MAX_TEXT_LENGTH}</span>
                                    </div>
                                    <div className="mt-[12px] flex items-center justify-end">
                                        <button
                                            type="button"
                                            onClick={() => void submitText()}
                                            disabled={!text.trim() || sending}
                                            className="inline-flex h-[48px] items-center gap-[8px] rounded-[12px] bg-[var(--santa-red)] px-[18px] text-[14px] font-bold text-white shadow-[var(--shadow-glow-red)] transition hover:bg-[var(--santa-red-hover)] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                                        >
                                            {sending ? <Loader2 className="h-[16px] w-[16px] animate-spin" aria-hidden /> : <Send className="h-[16px] w-[16px]" aria-hidden />}
                                            {t("sendAndReveal")}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="mt-[16px]">
                            <textarea
                                ref={textRef}
                                value={text}
                                onChange={(event) => setText(event.target.value.slice(0, MAX_TEXT_LENGTH))}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void submitText();
                                }}
                                rows={4}
                                maxLength={MAX_TEXT_LENGTH}
                                placeholder={notePlaceholder}
                                aria-label={t("suggestion.title")}
                                className="w-full resize-none rounded-[12px] border border-[var(--input-border)] bg-[var(--input-bg)] p-[12px] text-[15px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--input-focus)]"
                            />
                            <div className="mt-[4px] flex items-center justify-between gap-[8px] text-[12px] text-[var(--text-muted)]">
                                <span>{t("noNames")}</span>
                                <span className="tabular-nums">{text.length}/{MAX_TEXT_LENGTH}</span>
                            </div>
                            <div className="mt-[12px] flex items-center gap-[8px]">
                                <button
                                    type="button"
                                    onClick={() => void submitText()}
                                    disabled={!text.trim() || sending}
                                    className="ml-auto inline-flex h-[48px] items-center gap-[8px] rounded-[12px] bg-[var(--santa-red)] px-[18px] text-[14px] font-bold text-white shadow-[var(--shadow-glow-red)] transition hover:bg-[var(--santa-red-hover)] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                                >
                                    {sending ? <Loader2 className="h-[16px] w-[16px] animate-spin" aria-hidden /> : <Send className="h-[16px] w-[16px]" aria-hidden />}
                                    {t("suggestion.send")}
                                </button>
                            </div>
                        </div>
                    )}

                    {isDraw && (
                        <div className="mt-[14px] flex items-center justify-between gap-[12px]">
                            <span className="text-[12px] text-[var(--text-muted)]">{t("anonymous")}</span>
                            <button
                                type="button"
                                onClick={props.onSkip}
                                className="inline-flex shrink-0 items-center gap-[4px] rounded-[8px] px-[8px] py-[6px] text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                                {t("skip")}
                                <ArrowRight className="h-[14px] w-[14px]" aria-hidden />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
