/**
 * Cookie consent: what the visitor chose, stored in localStorage. Client-safe
 * and free of browser globals so the parsing rules can be unit tested.
 *
 * Two purposes are chosen separately, as KVKK's cookie guide and the EDPB ask:
 * - `analytics`: the persistent visitor ID (yulasanta_vid), linking a verified
 *   e-mail to analytics records, and Google Analytics 4 when it is configured.
 * - `ads`: the Google AdSense script and the cookies Google sets with it.
 *
 * A choice expires after CONSENT_MAX_AGE_MS, so the banner asks again.
 */

export const CONSENT_STORAGE_KEY = "yulasanta_cookie_consent_v3";
/** Answers to the older single-button banner. Read once and migrated. */
export const LEGACY_CONSENT_STORAGE_KEY = "yulasanta_cookie_consent_v2";

/** About 12 months. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export type ConsentChoice = {
    analytics: boolean;
    ads: boolean;
    /** When the visitor answered, in ms since the epoch. */
    at: number;
};

/** Returns the stored choice, or null when there is none or it has expired. */
export function parseConsentChoice(raw: string | null, now: number): ConsentChoice | null {
    if (!raw) return null;
    try {
        const data = JSON.parse(raw) as Partial<ConsentChoice>;
        if (typeof data?.analytics !== "boolean" || typeof data.ads !== "boolean" || typeof data.at !== "number") {
            return null;
        }
        if (!Number.isFinite(data.at) || data.at > now + 60_000 || now - data.at > CONSENT_MAX_AGE_MS) return null;
        return { analytics: data.analytics, ads: data.ads, at: data.at };
    } catch {
        return null;
    }
}

/** The old key held "accepted" (both purposes) or "declined" (neither), with no date. */
export function migrateLegacyConsent(raw: string | null, now: number): ConsentChoice | null {
    if (raw === "accepted") return { analytics: true, ads: true, at: now };
    if (raw === "declined") return { analytics: false, ads: false, at: now };
    return null;
}

export function serializeConsentChoice(choice: ConsentChoice): string {
    return JSON.stringify({ analytics: choice.analytics, ads: choice.ads, at: choice.at });
}

/** True when the new choice takes back something the old one allowed. */
export function isWithdrawal(previous: ConsentChoice | null, next: ConsentChoice): boolean {
    if (!previous) return false;
    return (previous.analytics && !next.analytics) || (previous.ads && !next.ads);
}

/**
 * Cookies Google's scripts set on our own domain, which we delete when the
 * matching consent is withdrawn. Cookies on Google's domains are out of reach.
 */
export function googleCookiesToClear(cookieHeader: string, purposes: { analytics: boolean; ads: boolean }): string[] {
    const names = cookieHeader
        .split(";")
        .map((part) => part.split("=")[0]?.trim())
        .filter((name): name is string => Boolean(name));
    return names.filter((name) => {
        if (purposes.analytics && (name === "_ga" || name.startsWith("_ga_") || name === "_gid" || name.startsWith("_gat"))) {
            return true;
        }
        if (purposes.ads && (name === "__gads" || name === "__gpi" || name === "__eoi" || name === "_gcl_au" || name === "FCCDCF" || name === "FCNEC")) {
            return true;
        }
        return false;
    });
}
