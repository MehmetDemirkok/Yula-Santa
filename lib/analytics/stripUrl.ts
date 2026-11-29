/**
 * Drops the query string and fragment from a URL. Used as Vercel Web
 * Analytics' `beforeSend`: /proof?d=... carries winner names and /s#... a
 * Secret Santa match, and neither may leave the browser in analytics.
 */
export function stripQueryAndHash(url: string): string {
    try {
        const parsed = new URL(url);
        return parsed.origin + parsed.pathname;
    } catch {
        return url.split(/[?#]/)[0] ?? url;
    }
}

export function stripUrlToPath<T extends { url: string }>(event: T): T {
    return { ...event, url: stripQueryAndHash(event.url) };
}
