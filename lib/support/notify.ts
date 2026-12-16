/**
 * Sends a support request to the site owner through Resend (server-only).
 * The visitor's e-mail is set as Reply-To so replying answers them directly.
 */
import { parseAllowlist } from "@/lib/admin/access";
import { sendEmail } from "@/lib/email/send";
import { renderSupportEmail } from "./emailTemplate";
import type { CleanSupportRequest } from "./request";

const FALLBACK_SUPPORT_EMAIL = "mehmetdemirkok@gmail.com";

export function supportRecipient(): string | null {
    const explicit = process.env.SUPPORT_EMAIL?.trim();
    if (explicit) return explicit;
    const feedback = process.env.FEEDBACK_EMAIL?.trim();
    if (feedback) return feedback;
    return parseAllowlist(process.env.ADMIN_EMAILS)[0] ?? FALLBACK_SUPPORT_EMAIL;
}

export function isSupportConfigured(): boolean {
    return Boolean(process.env.RESEND_API_KEY && supportRecipient());
}

const supportEnvTag = () => process.env.VERCEL_ENV || "development";

export function buildSupportEmail(request: CleanSupportRequest, id: string, now: Date = new Date()) {
    return {
        ...renderSupportEmail(request, now),
        idempotencyKey: `support/${supportEnvTag()}/${id}`,
        tag: "support",
        replyTo: request.email,
    };
}

/** Never throws; returns whether Resend accepted the mail. */
export async function notifySupport(request: CleanSupportRequest, id: string): Promise<boolean> {
    const to = supportRecipient();
    if (!to) return false;
    const mail = buildSupportEmail(request, id);
    return sendEmail({ to, ...mail });
}
