/** Admin allowlist rules. Pure, so every failure case can be tested without a session. */

export const ADMIN_SESSION_MAX_SECONDS = 12 * 60 * 60;

export type AdminCandidate = {
    email?: string | null;
    emailVerified?: boolean;
    /** Unix seconds of the Google sign-in. */
    authAt?: number;
    /** A password account whose address was confirmed by an e-mailed link. */
    emailProven?: boolean;
};

export function parseAllowlist(raw: string | undefined): string[] {
    return (raw ?? "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
}

/** Fails closed: an empty allowlist or any missing claim means no access. */
export function isAdminSession(candidate: AdminCandidate | null | undefined, allowlistRaw: string | undefined, nowSeconds: number): boolean {
    const allowlist = parseAllowlist(allowlistRaw);
    if (allowlist.length === 0 || !candidate?.email) return false;
    if (candidate.emailVerified !== true) return false;
    if (typeof candidate.authAt !== "number") return false;

    const age = nowSeconds - candidate.authAt;
    if (age < 0 || age > ADMIN_SESSION_MAX_SECONDS) return false;

    return allowlist.includes(candidate.email.trim().toLowerCase());
}

/**
 * True when the session belongs to the allowlisted address but fails the gate only
 * because it is too old or did not come from Google: the owner should be sent to a
 * fresh Google sign-in instead of a 404. Requires a proven address, so someone who
 * merely typed the admin's e-mail into the sign-up form still gets the plain 404.
 */
export function needsAdminReauth(candidate: AdminCandidate | null | undefined, allowlistRaw: string | undefined, nowSeconds: number): boolean {
    if (!candidate?.email) return false;
    if (isAdminSession(candidate, allowlistRaw, nowSeconds)) return false;
    if (candidate.emailVerified !== true && candidate.emailProven !== true) return false;
    return parseAllowlist(allowlistRaw).includes(candidate.email.trim().toLowerCase());
}
