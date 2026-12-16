import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/events";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { MAX_SUPPORT_BODY_BYTES, validateSupportRequest } from "@/lib/support/request";
import { isSupportConfigured, notifySupport } from "@/lib/support/notify";

/**
 * Receives the public support form, validates it and mails it to the owner via
 * Resend with the visitor's e-mail as Reply-To. Nothing is stored in our DB.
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

    if (!rateLimit(request, "support").allowed) {
        return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    const userAgent = request.headers.get("user-agent");
    if (!userAgent || isBotUserAgent(userAgent)) return new NextResponse(null, { status: 204 });

    const raw = await request.text();
    if (raw.length > MAX_SUPPORT_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const result = validateSupportRequest(parsed);
    if (!result.ok) {
        return NextResponse.json({ error: "invalid", fields: result.errors }, { status: 400 });
    }

    if (!isSupportConfigured()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    if (!rateLimitKey("all", "support-mail")) {
        return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    const sent = await notifySupport(result.request, randomUUID()).catch(() => false);
    if (!sent) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    return NextResponse.json({ ok: true }, { status: 200 });
}
