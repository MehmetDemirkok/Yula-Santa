/**
 * Shared helpers for the tombala team API routes (server-only).
 *
 * Every route requires a signed-in session: Tombala is members-only. There is
 * no guest path and no fallback cookie.
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { rateLimit } from "@/lib/rateLimit";
import { isTombalaConfigured, tombalaMemberName, tombalaOwner } from "./store";
import { TombalaRoomError, type RoomView } from "./rooms";

type RateRoute = NonNullable<Parameters<typeof rateLimit>[1]>;

export type TombalaMember = { owner: string; name: string };
export type AuthorizeResult = { ok: true; member: TombalaMember } | { ok: false; response: NextResponse };

export async function authorizeTombalaMember(request: Request, route: RateRoute): Promise<AuthorizeResult> {
    if (!rateLimit(request, route).allowed) {
        return { ok: false, response: NextResponse.json({ error: "rate_limited" }, { status: 429 }) };
    }
    const session = await auth();
    const owner = tombalaOwner(session);
    if (!owner) return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
    if (!isTombalaConfigured()) {
        return { ok: false, response: NextResponse.json({ error: "unavailable" }, { status: 503 }) };
    }
    return { ok: true, member: { owner, name: tombalaMemberName(session) } };
}

const ERROR_STATUS: Record<string, number> = {
    invalid: 400,
    not_found: 404,
    not_member: 403,
    not_host: 403,
    already_started: 409,
    full: 409,
    need_players: 400,
    taken: 409,
};

export function tombalaRoomErrorResponse(error: unknown): NextResponse {
    if (error instanceof TombalaRoomError) {
        return NextResponse.json({ error: error.code }, { status: ERROR_STATUS[error.code] ?? 503 });
    }
    console.error("tombala room request failed", error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
}

export function roomJson(room: RoomView, status = 200): NextResponse {
    return NextResponse.json({ room }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function parseSmallJson(
    request: Request,
    maxBytes = 2048,
): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false }> {
    const raw = await request.text();
    if (raw.length > maxBytes) return { ok: false };
    if (raw.trim() === "") return { ok: true, value: {} };
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false };
        return { ok: true, value: parsed as Record<string, unknown> };
    } catch {
        return { ok: false };
    }
}
