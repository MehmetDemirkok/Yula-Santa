/**
 * Remembers the chosen language for the middleware (next-intl reads NEXT_LOCALE).
 * Essential, so it needs no consent; listed in the privacy notice.
 */
export function setLocaleCookie(locale: string) {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `NEXT_LOCALE=${encodeURIComponent(locale)}; path=/; max-age=31536000; SameSite=Lax${secure}`;
}
