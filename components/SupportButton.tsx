"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
    AlertCircle,
    CheckCircle2,
    Loader2,
    Mail,
    MessageCircle,
    MessageSquare,
    Phone,
    Send,
    User,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePathname } from "@/i18n/navigation";
import {
    SUPPORT_LIMITS,
    validateSupportRequest,
    type SupportErrorCode,
    type SupportErrors,
    type SupportField,
} from "@/lib/support/request";

/** Pages where, on phones, the button waits until the visitor scrolls past the tool. */
const DEFER_ON_PHONE = new Set(["/secret-santa"]);

const ERROR_KEYS: Record<SupportErrorCode, string> = {
    name_required: "errNameRequired",
    email_required: "errEmailRequired",
    email_invalid: "errEmailInvalid",
    phone_invalid: "errPhoneInvalid",
    message_required: "errMessageRequired",
    message_too_long: "errMessageTooLong",
    too_long: "errTooLong",
};

const FIELD_ORDER: readonly SupportField[] = ["name", "email", "phone", "message"];

function FieldError({ field, text }: { field: SupportField; text: string | null }) {
    if (!text) return null;
    return (
        <p
            id={`support-${field}-error`}
            role="alert"
            className="flex items-start gap-1.5 text-xs font-semibold leading-snug text-red-300"
        >
            <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{text}</span>
        </p>
    );
}

export function SupportButton() {
    const t = useTranslations("support");
    const [isOpen, setIsOpen] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [message, setMessage] = useState("");
    const [errors, setErrors] = useState<SupportErrors>({});
    const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
    const [sendFailed, setSendFailed] = useState(false);
    const deferred = DEFER_ON_PHONE.has(usePathname());
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        if (!deferred) return;
        // Wait until the draw card (#cekilis) has scrolled away, so the bubble never covers the tool.
        const onScroll = () => {
            const card = document.getElementById("cekilis");
            setScrolled(card ? card.getBoundingClientRect().bottom < 0 : window.scrollY > 900);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [deferred]);
    const hiddenOnPhone = deferred && !scrolled;

    // Prevent scrolling when drawer is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    const resetForm = () => {
        setName("");
        setEmail("");
        setPhone("");
        setMessage("");
        setErrors({});
        setSendFailed(false);
        setStatus("idle");
    };

    const closeDrawer = () => {
        setIsOpen(false);
        if (status === "sent") resetForm();
    };

    const clearFieldError = (field: SupportField) => {
        setSendFailed(false);
        setErrors((previous) => {
            if (!previous[field]) return previous;
            const next = { ...previous };
            delete next[field];
            return next;
        });
    };

    const handleSend = async () => {
        if (status === "sending") return;
        const validation = validateSupportRequest({ name, email, phone, message });
        if (!validation.ok) {
            setErrors(validation.errors);
            setSendFailed(false);
            const first = FIELD_ORDER.find((field) => validation.errors[field]);
            if (first) document.getElementById(`support-${first}`)?.focus();
            return;
        }

        setErrors({});
        setSendFailed(false);
        setStatus("sending");
        try {
            const response = await fetch("/api/support", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(validation.request),
            });
            if (!response.ok) {
                if (response.status === 400) {
                    const data = (await response.json().catch(() => null)) as { fields?: unknown } | null;
                    if (data?.fields && typeof data.fields === "object") {
                        setErrors(data.fields as SupportErrors);
                        setStatus("idle");
                        return;
                    }
                }
                throw new Error("support send failed");
            }
            setStatus("sent");
        } catch {
            setStatus("idle");
            setSendFailed(true);
        }
    };

    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void handleSend();
    };

    const errorText = (field: SupportField) => {
        const code = errors[field];
        return code ? t(ERROR_KEYS[code]) : null;
    };

    const inputClass = (field: SupportField) =>
        `w-full bg-white/5 border rounded-2xl px-6 py-4 text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 transition-all font-medium ${
            errors[field]
                ? "border-red-400/70 focus:border-red-400 focus:ring-red-400/30"
                : "border-white/10 focus:border-santa-red focus:ring-santa-red/50"
        }`;

    return (
        <>
            {/* Floating Action Button */}
            <div className={`fixed bottom-6 right-6 z-[60] transition-all duration-300 ${hiddenOnPhone ? "max-sm:pointer-events-none max-sm:translate-y-4 max-sm:opacity-0" : ""}`}>
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="group relative flex items-center justify-center w-14 h-14 bg-santa-red text-white rounded-full shadow-[0_8px_30px_rgb(239,68,68,0.4)] hover:shadow-[0_8px_30px_rgb(239,68,68,0.6)] transform hover:-translate-y-1 active:scale-95 transition-all duration-300 pointer-events-auto"
                    aria-label={t("button")}
                >
                    <div className="absolute inset-0 rounded-full bg-santa-red animate-ping opacity-20 pointer-events-none group-hover:hidden" />
                    <MessageSquare className="w-6 h-6 transform group-hover:rotate-12 transition-transform" aria-hidden="true" />
                </button>
            </div>

            {/* Sidebar Drawer Container */}
            <div
                className={`fixed inset-0 z-[100] transition-opacity duration-500 ease-in-out ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
            >
                {/* Backdrop */}
                <div
                    className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                    onClick={closeDrawer}
                />

                {/* Sidebar Content */}
                <div
                    className={`absolute top-0 right-0 h-full w-full sm:w-[480px] bg-[#121212] shadow-2xl transform transition-transform duration-500 ease-in-out border-l border-white/5 flex flex-col ${isOpen ? "translate-x-0" : "translate-x-full"}`}
                >
                    <form onSubmit={onSubmit} noValidate className="flex h-full min-h-0 flex-col">
                        {/* Header */}
                        <div className="relative p-10 pt-16 flex-shrink-0">
                            <button
                                type="button"
                                onClick={closeDrawer}
                                aria-label={t("close")}
                                className="absolute top-8 right-8 p-3 rounded-full bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all border border-white/5"
                            >
                                <X size={24} aria-hidden="true" />
                            </button>

                            <div className="space-y-4">
                                <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                    {t("header")}
                                </h2>
                                <p className="text-gray-400 text-lg font-medium">
                                    {t("subheader")}
                                </p>
                            </div>
                        </div>

                        {status === "sent" ? (
                            <>
                                <div className="flex-1 flex flex-col items-center justify-center px-10 py-12 text-center">
                                    <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ring-2 ring-emerald-400/30">
                                        <CheckCircle2 size={32} aria-hidden="true" />
                                    </div>
                                    <h3 className="text-2xl font-black text-white tracking-tight">
                                        {t("successTitle")}
                                    </h3>
                                    <p className="mt-3 max-w-[320px] text-base leading-relaxed text-gray-400">
                                        {t("successBody")}
                                    </p>
                                </div>
                                <div className="p-10 pt-6 bg-white/[0.02] border-t border-white/5 flex-shrink-0 flex flex-col gap-3 sm:flex-row">
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10"
                                    >
                                        <Send size={16} aria-hidden="true" />
                                        {t("sendAnother")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={closeDrawer}
                                        className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-santa-red px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-red-600"
                                    >
                                        {t("close")}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                {/* Form Body - Scrollable */}
                                <div className="flex-1 overflow-y-auto px-10 pb-10 custom-scrollbar">
                                    <div className="space-y-7">
                                        {sendFailed && (
                                            <div
                                                role="alert"
                                                className="flex items-start gap-2 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-semibold leading-snug text-red-200"
                                            >
                                                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                                                <span>{t("sendError")}</span>
                                            </div>
                                        )}

                                        {/* Name Field */}
                                        <div className="space-y-2.5">
                                            <label htmlFor="support-name" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                                                <User size={14} className="text-santa-red" aria-hidden="true" />
                                                {t("name")}
                                                <span className="text-santa-red" aria-hidden="true">*</span>
                                            </label>
                                            <input
                                                id="support-name"
                                                type="text"
                                                value={name}
                                                onChange={(e) => {
                                                    setName(e.target.value);
                                                    clearFieldError("name");
                                                }}
                                                maxLength={SUPPORT_LIMITS.name}
                                                autoComplete="name"
                                                aria-required="true"
                                                aria-invalid={Boolean(errors.name)}
                                                aria-describedby={errors.name ? "support-name-error" : undefined}
                                                placeholder={t("placeholderName")}
                                                className={inputClass("name")}
                                            />
                                            <FieldError field="name" text={errorText("name")} />
                                        </div>

                                        {/* Email Field */}
                                        <div className="space-y-2.5">
                                            <label htmlFor="support-email" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                                                <Mail size={14} className="text-santa-red" aria-hidden="true" />
                                                {t("email")}
                                                <span className="text-santa-red" aria-hidden="true">*</span>
                                            </label>
                                            <input
                                                id="support-email"
                                                type="email"
                                                value={email}
                                                onChange={(e) => {
                                                    setEmail(e.target.value);
                                                    clearFieldError("email");
                                                }}
                                                maxLength={SUPPORT_LIMITS.email}
                                                autoComplete="email"
                                                inputMode="email"
                                                aria-required="true"
                                                aria-invalid={Boolean(errors.email)}
                                                aria-describedby={errors.email ? "support-email-error" : undefined}
                                                placeholder={t("placeholderEmail")}
                                                className={inputClass("email")}
                                            />
                                            <FieldError field="email" text={errorText("email")} />
                                        </div>

                                        {/* Phone Field */}
                                        <div className="space-y-2.5">
                                            <label htmlFor="support-phone" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                                                <Phone size={14} className="text-santa-red" aria-hidden="true" />
                                                {t("phone")}
                                                <span className="ml-auto text-[10px] font-semibold normal-case tracking-normal text-gray-600">
                                                    {t("optional")}
                                                </span>
                                            </label>
                                            <input
                                                id="support-phone"
                                                type="tel"
                                                value={phone}
                                                onChange={(e) => {
                                                    setPhone(e.target.value);
                                                    clearFieldError("phone");
                                                }}
                                                maxLength={SUPPORT_LIMITS.phone}
                                                autoComplete="tel"
                                                inputMode="tel"
                                                aria-invalid={Boolean(errors.phone)}
                                                aria-describedby={errors.phone ? "support-phone-error" : undefined}
                                                placeholder={t("placeholderPhone")}
                                                className={inputClass("phone")}
                                            />
                                            <FieldError field="phone" text={errorText("phone")} />
                                        </div>

                                        {/* Message Field */}
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <label htmlFor="support-message" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                                                    <MessageCircle size={14} className="text-santa-red" aria-hidden="true" />
                                                    {t("message")}
                                                    <span className="text-santa-red" aria-hidden="true">*</span>
                                                </label>
                                                <span className="text-[10px] font-semibold tabular-nums text-gray-600">
                                                    {message.length}/{SUPPORT_LIMITS.message}
                                                </span>
                                            </div>
                                            <textarea
                                                id="support-message"
                                                value={message}
                                                onChange={(e) => {
                                                    setMessage(e.target.value);
                                                    clearFieldError("message");
                                                }}
                                                maxLength={SUPPORT_LIMITS.message}
                                                rows={6}
                                                aria-required="true"
                                                aria-invalid={Boolean(errors.message)}
                                                aria-describedby={errors.message ? "support-message-error" : undefined}
                                                placeholder={t("placeholderMessage")}
                                                className={`${inputClass("message")} resize-none shadow-inner`}
                                            />
                                            <FieldError field="message" text={errorText("message")} />
                                        </div>
                                    </div>
                                </div>

                                {/* Footer / Submit Button */}
                                <div className="p-10 bg-white/[0.02] border-t border-white/5 flex-shrink-0">
                                    <Button
                                        type="submit"
                                        disabled={status === "sending"}
                                        className="w-full h-16 bg-santa-red hover:bg-red-600 text-white text-lg font-black tracking-tight rounded-2xl shadow-[0_8px_30px_rgb(239,68,68,0.3)] hover:shadow-[0_8px_30px_rgb(239,68,68,0.5)] transform active:scale-95 transition-all group disabled:opacity-60 disabled:pointer-events-none"
                                    >
                                        {status === "sending" ? (
                                            <Loader2 className="w-5 h-5 mr-3 animate-spin" aria-hidden="true" />
                                        ) : (
                                            <Send className="w-5 h-5 mr-3 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" aria-hidden="true" />
                                        )}
                                        {status === "sending" ? t("sending") : t("send")}
                                    </Button>
                                </div>
                            </>
                        )}
                    </form>
                </div>
            </div>
        </>
    );
}
