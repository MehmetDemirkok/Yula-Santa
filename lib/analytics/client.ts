"use client";

/**
 * Browser side of analytics. Callers pass tool names and counts only, never names.
 * Tracking must never break a tool, so every failure here is silent.
 */

import type { ClientEvent, ConsentState, EventName, ToolName } from "./events";
import {
    CONSENT_STORAGE_KEY,
    LEGACY_CONSENT_STORAGE_KEY,
    type ConsentChoice,
    googleCookiesToClear,
    isWithdrawal,
    migrateLegacyConsent,
    parseConsentChoice,
    serializeConsentChoice,
} from "@/lib/consent";

/** Fired on window whenever the visitor changes their cookie choice. */
export const CONSENT_EVENT = "yulasanta:consent";
/** Fired on window to reopen the cookie settings (footer link, privacy page). */
export const CONSENT_OPEN_EVENT = "yulasanta:consent-open";
const VISITOR_KEY = "yulasanta_vid";
const ENDPOINT = "/api/analytics/collect";
const FLUSH_DELAY_MS = 2000;
const MAX_QUEUE = 20;

let queue: ClientEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let pageHideBound = false;

function readStorage(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

/** The visitor's current choice, or null when they have not answered (or it expired). */
export function getConsentChoice(): ConsentChoice | null {
    const now = Date.now();
    const stored = parseConsentChoice(readStorage(CONSENT_STORAGE_KEY), now);
    if (stored) return stored;
    const legacy = migrateLegacyConsent(readStorage(LEGACY_CONSENT_STORAGE_KEY), now);
    if (!legacy) return null;
    try {
        localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsentChoice(legacy));
        localStorage.removeItem(LEGACY_CONSENT_STORAGE_KEY);
    } catch {
        // Storage blocked: the legacy answer still counts for this page.
    }
    return legacy;
}

/**
 * Analytics consent, as the collect endpoint understands it: "accepted" means
 * the persistent visitor ID and the e-mail link may be used.
 */
export function getConsent(): ConsentState {
    const choice = getConsentChoice();
    if (!choice) return "unset";
    return choice.analytics ? "accepted" : "declined";
}

/** Advertising consent: AdSense may load and set its cookies. */
export function hasAdsConsent(): boolean {
    return getConsentChoice()?.ads === true;
}

export function openConsentSettings() {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}

/** Deletes Google cookies on our domain, trying the host and each parent domain. */
function clearGoogleCookies(purposes: { analytics: boolean; ads: boolean }) {
    const names = googleCookiesToClear(document.cookie, purposes);
    if (names.length === 0) return;
    const parts = window.location.hostname.split(".");
    const domains: (string | null)[] = [null];
    for (let i = 0; i < parts.length - 1; i++) domains.push(`.${parts.slice(i).join(".")}`);
    for (const name of names) {
        for (const domain of domains) {
            document.cookie = `${name}=; path=/; max-age=0${domain ? `; domain=${domain}` : ""}`;
        }
    }
}

function flush() {
    if (timer) {
        clearTimeout(timer);
        timer = null;
    }
    if (queue.length === 0) return;

    const events = queue.slice(0, MAX_QUEUE);
    queue = queue.slice(MAX_QUEUE);
    const consent = getConsent();
    const body = JSON.stringify({
        consent,
        visitorId: consent === "accepted" ? readStorage(VISITOR_KEY) : null,
        browserLanguage: navigator.language,
        events,
    });

    try {
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
    } catch {
        // Losing a statistic is fine; the tool keeps working.
    }
    if (queue.length > 0) flush();
}

type Gtag = (command: "event", name: string, params: Record<string, unknown>) => void;

/**
 * Mirrors an event to Google Analytics 4 when its script is on the page, which
 * only happens after cookie consent (ConsentedGoogleAnalytics). Only the
 * pathname is sent, never the query or fragment, which can hold draw results.
 */
function mirrorToGa(event: ClientEvent) {
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    if (typeof gtag !== "function" || event.name === "consent") return;
    try {
        if (event.name === "page_view") {
            gtag("event", "page_view", { page_location: window.location.origin + event.path, page_title: document.title });
            return;
        }
        gtag("event", event.name, {
            ...(event.tool ? { tool: event.tool } : {}),
            ...(event.participants !== undefined ? { participants: event.participants } : {}),
        });
    } catch {
        // GA is optional.
    }
}

function push(event: ClientEvent) {
    if (typeof window === "undefined") return;
    mirrorToGa(event);
    queue.push(event);
    if (!pageHideBound) {
        pageHideBound = true;
        // Phones often skip pagehide when a tab is swiped away, so both are needed.
        window.addEventListener("pagehide", flush);
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "hidden") flush();
        });
    }
    if (!timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

/**
 * For events that matter: send while the page is still alive. A beacon fired
 * while a page is closing can be lost, and people often leave right after a draw.
 */
function pushNow(item: ClientEvent) {
    push(item);
    flush();
}

const event = (name: EventName, extra: Partial<ClientEvent> = {}): ClientEvent => ({
    name,
    path: window.location.pathname,
    ...extra,
});

export function trackPageView() {
    if (typeof window === "undefined") return;
    push(event("page_view", { referrer: document.referrer || undefined }));
}

export function trackDraw(tool: ToolName, counts: { participants?: number; winners?: number } = {}) {
    if (typeof window === "undefined") return;
    pushNow(event("draw_completed", { tool, ...counts }));
}

export function trackShare(tool?: ToolName) {
    if (typeof window === "undefined") return;
    pushNow(event("draw_shared", { tool }));
}

/** Funnel steps such as a landing-page CTA click or a list import. */
export function trackAction(
    name: "cta_click" | "list_imported" | "card_printed" | "whatsapp_share" | "qr_generated" | "santa_link_opened" | "santa_link_invalid" | "santa_links_all_sent" | "draw_saved" | "feedback_shown" | "feedback_answered" | "feedback_skipped",
    tool?: ToolName,
) {
    if (typeof window === "undefined") return;
    push(event(name, { tool }));
}

/**
 * Saves the visitor's choice. The visitor ID exists only while analytics is
 * allowed, and turning it off deletes it. Withdrawing a consent also deletes
 * Google's cookies and reloads the page, since a script that already ran cannot
 * be unloaded.
 */
export function setConsent(purposes: { analytics: boolean; ads: boolean }) {
    const previous = getConsentChoice();
    const next: ConsentChoice = { analytics: purposes.analytics, ads: purposes.ads, at: Date.now() };
    try {
        localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsentChoice(next));
        localStorage.removeItem(LEGACY_CONSENT_STORAGE_KEY);
        if (next.analytics) {
            if (!localStorage.getItem(VISITOR_KEY)) localStorage.setItem(VISITOR_KEY, crypto.randomUUID());
        } else {
            localStorage.removeItem(VISITOR_KEY);
        }
    } catch {
        // Storage may be blocked; the visitor then counts as "unset".
    }
    if (!next.analytics || !next.ads) clearGoogleCookies({ analytics: !next.analytics, ads: !next.ads });
    window.dispatchEvent(new Event(CONSENT_EVENT));
    pushNow(event("consent"));
    if (isWithdrawal(previous, next)) window.location.reload();
}
