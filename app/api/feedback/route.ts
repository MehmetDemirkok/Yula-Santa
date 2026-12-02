import { NextResponse } from "next/server";
import { locales } from "@/i18n/config";
import { isBotUserAgent } from "@/lib/analytics/events";
import { MAX_FEEDBACK_BODY_BYTES, parseFeedbackPayload } from "@/lib/feedback/questions";
import { notifyFeedback } from "@/lib/feedback/notify";
import { insertFeedback, isFeedbackConfigured } from "@/lib/feedback/store";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";

/**
 * Write-only: stores one answer to the feedback question and, when it carries a
 * note, mails it to the owner. It never returns stored data.
 */
export async function POST(request: Request) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (origin) {
        let originHost: string | null = null;
        try {
            originHost = new URL(origin).host;
        } catch {
            // Falls through to the rejection below.
        }
        if (originHost !== host) return new NextResponse(null, { status: 403 });
    }

    if (!rateLimit(request, "feedback").allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    const userAgent = request.headers.get("user-agent");
    if (!userAgent || isBotUserAgent(userAgent)) return new NextResponse(null, { status: 204 });

    const raw = await request.text();
    if (raw.length > MAX_FEEDBACK_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

    let feedback;
    try {
        feedback = parseFeedbackPayload(JSON.parse(raw), locales);
    } catch {
        feedback = null;
    }
    if (!feedback) return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (!isFeedbackConfigured()) return NextResponse.json({ error: "unavailable" }, { status: 503 });

    try {
        const id = await insertFeedback(feedback);
        if (feedback.text && rateLimitKey("all", "feedback-mail")) {
            await notifyFeedback(feedback, id);
        }
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error("[feedback] insert failed", error instanceof Error ? error.message : "unknown");
        return NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
}
