/**
 * Mails a written feedback note to the site owner (server-only). Choice-only
 * answers are not mailed; they are counted in the admin "Geri bildirim" tab.
 *
 * Recipient: FEEDBACK_EMAIL, else the first address in ADMIN_EMAILS.
 */
import { parseAllowlist } from "@/lib/admin/access";
import { sendEmail } from "@/lib/email/send";
import type { CleanFeedback } from "./questions";
import { renderFeedbackEmail } from "./emailTemplate";

export function feedbackRecipient(): string | null {
    const explicit = process.env.FEEDBACK_EMAIL?.trim();
    if (explicit) return explicit;
    return parseAllowlist(process.env.ADMIN_EMAILS)[0] ?? null;
}

const feedbackEnvTag = () => process.env.VERCEL_ENV || "development";

export function buildFeedbackEmail(feedback: CleanFeedback & { text: string }, id: string, now: Date = new Date()) {
    return { ...renderFeedbackEmail(feedback, now), idempotencyKey: `feedback/${feedbackEnvTag()}/${id}` };
}

/** Never throws; returns whether Resend accepted the mail. */
export async function notifyFeedback(feedback: CleanFeedback, id: string): Promise<boolean> {
    if (!feedback.text) return false;
    const to = feedbackRecipient();
    if (!to) return false;
    const mail = buildFeedbackEmail({ ...feedback, text: feedback.text }, id);
    return sendEmail({ to, ...mail, tag: "feedback" });
}
