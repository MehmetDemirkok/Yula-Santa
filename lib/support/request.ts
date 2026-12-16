/**
 * Support request validation — pure and client-safe, shared by the form and
 * the API route so a blank message can never be sent again.
 */

export const SUPPORT_LIMITS = {
    name: 80,
    email: 120,
    phone: 30,
    message: 2000,
} as const;

export const MAX_SUPPORT_BODY_BYTES = 12000;

export type SupportField = "name" | "email" | "phone" | "message";

export type SupportErrorCode =
    | "name_required"
    | "email_required"
    | "email_invalid"
    | "phone_invalid"
    | "message_required"
    | "message_too_long"
    | "too_long";

export type SupportErrors = Partial<Record<SupportField, SupportErrorCode>>;

export type CleanSupportRequest = {
    name: string;
    email: string;
    phone: string | null;
    message: string;
};

export type SupportValidation =
    | { ok: true; request: CleanSupportRequest }
    | { ok: false; errors: SupportErrors };

/** Single-line field: drops control characters, collapses spaces and trims. */
export function cleanSupportLine(value: unknown): string {
    if (typeof value !== "string") return "";
    return value
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/** Multi-line message: keeps paragraphs but normalizes line endings/whitespace. */
export function cleanSupportMessage(value: unknown): string {
    if (typeof value !== "string") return "";
    return value
        .replace(/\r\n?/g, "\n")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSupportRequest(input: unknown): SupportValidation {
    const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const name = cleanSupportLine(source.name);
    const email = cleanSupportLine(source.email);
    const phone = cleanSupportLine(source.phone);
    const message = cleanSupportMessage(source.message);
    const errors: SupportErrors = {};

    if (!name) errors.name = "name_required";
    else if (name.length > SUPPORT_LIMITS.name) errors.name = "too_long";

    if (!email) errors.email = "email_required";
    else if (email.length > SUPPORT_LIMITS.email) errors.email = "too_long";
    else if (!EMAIL_PATTERN.test(email)) errors.email = "email_invalid";

    if (phone) {
        const digits = phone.replace(/\D/g, "");
        if (phone.length > SUPPORT_LIMITS.phone || digits.length < 7 || digits.length > 15) {
            errors.phone = "phone_invalid";
        }
    }

    if (!message) errors.message = "message_required";
    else if (message.length > SUPPORT_LIMITS.message) errors.message = "message_too_long";

    if (Object.keys(errors).length > 0) return { ok: false, errors };
    return { ok: true, request: { name, email, phone: phone || null, message } };
}
