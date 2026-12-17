import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { encode } from "next-auth/jwt";

const BASE = process.env.TOMBALA_API_BASE ?? "http://localhost:3000";
const secret = process.env.AUTH_SECRET ?? "";
if (!secret) throw new Error("AUTH_SECRET is required");

const suffix = randomUUID().slice(0, 8);

async function cookieFor(email: string, name: string) {
    const now = Math.floor(Date.now() / 1000);
    const jwt = await encode({
        secret,
        salt: "authjs.session-token",
        token: {
            sub: email,
            email,
            name,
            provider: "google",
            emailVerified: true,
            authAt: now,
            memberSeenAt: now,
        },
    });
    return `authjs.session-token=${jwt}`;
}

let ipCounter = 10;
function ip() {
    ipCounter += 1;
    return `198.51.100.${ipCounter}`;
}

async function call(
    method: string,
    path: string,
    opts: { cookie?: string; body?: unknown } = {},
): Promise<{ status: number; data: Record<string, unknown> }> {
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-forwarded-for": ip(),
    };
    if (opts.cookie) headers.cookie = opts.cookie;
    const response = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, data };
}

async function main() {
    const emailA = `tombala-api-a-${suffix}@example.com`;
    const emailB = `tombala-api-b-${suffix}@example.com`;
    const emailC = `tombala-api-c-${suffix}@example.com`;
    const cookieA = await cookieFor(emailA, "API Ayşe");
    const cookieB = await cookieFor(emailB, "API Mehmet");
    const cookieC = await cookieFor(emailC, "API Yabancı");
    let code = "";

    const cleanup = async () => {
        if (!code) return;
        await call("DELETE", `/api/tombala/rooms/${code}`, { cookie: cookieA }).catch(() => undefined);
        await call("DELETE", `/api/tombala/rooms/${code}`, { cookie: cookieB }).catch(() => undefined);
    };

    try {
        console.log("1. auth + create");
        const noAuth = await call("POST", "/api/tombala/rooms", { body: { teamName: "X" } });
        assert.equal(noAuth.status, 401);
        assert.equal(noAuth.data.error, "unauthorized");

        const create = await call("POST", "/api/tombala/rooms", {
            cookie: cookieA,
            body: { teamName: "API Test Ekibi" },
        });
        assert.equal(create.status, 201, JSON.stringify(create.data));
        const room = create.data.room as Record<string, unknown>;
        code = String(room.code);
        assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
        assert.equal(room.status, "lobby");
        assert.equal((room.players as unknown[]).length, 1);
        assert.equal(Array.isArray(room.pool), true);
        assert.equal((room.pool as unknown[]).length, 10);
        console.log("   room", code);

        console.log("2. join + state");
        const badJoin = await call("POST", "/api/tombala/rooms/join", {
            cookie: cookieB,
            body: { code: "ZZZZZZ" },
        });
        assert.equal(badJoin.status, 404);
        assert.equal(badJoin.data.error, "not_found");
        const join = await call("POST", "/api/tombala/rooms/join", {
            cookie: cookieB,
            body: { code: code.toLowerCase() },
        });
        assert.equal(join.status, 200, JSON.stringify(join.data));
        const joinedRoom = join.data.room as Record<string, unknown>;
        assert.equal((joinedRoom.players as unknown[]).length, 2);
        const stateB = await call("GET", `/api/tombala/rooms/${code}`, { cookie: cookieB });
        assert.equal(stateB.status, 200);
        const outsider = await call("GET", `/api/tombala/rooms/${code}`, { cookie: cookieC });
        assert.equal(outsider.status, 403);
        assert.equal(outsider.data.error, "not_member");
        console.log("   2 members; outsider 403");

        console.log("3. pick");
        const pickA = await call("POST", `/api/tombala/rooms/${code}/pick`, {
            cookie: cookieA,
            body: { pick: 0 },
        });
        assert.equal(pickA.status, 200, JSON.stringify(pickA.data));
        const pickBConflict = await call("POST", `/api/tombala/rooms/${code}/pick`, {
            cookie: cookieB,
            body: { pick: 0 },
        });
        assert.equal(pickBConflict.status, 409);
        assert.equal(pickBConflict.data.error, "taken");
        const pickB = await call("POST", `/api/tombala/rooms/${code}/pick`, {
            cookie: cookieB,
            body: { pick: 1 },
        });
        assert.equal(pickB.status, 200);
        const invalidPick = await call("POST", `/api/tombala/rooms/${code}/pick`, {
            cookie: cookieB,
            body: { pick: "1" },
        });
        assert.equal(invalidPick.status, 400);
        console.log("   picks ok; conflict 409");

        console.log("4. start");
        const startNotHost = await call("POST", `/api/tombala/rooms/${code}/start`, { cookie: cookieB });
        assert.equal(startNotHost.status, 403);
        assert.equal(startNotHost.data.error, "not_host");
        const start = await call("POST", `/api/tombala/rooms/${code}/start`, { cookie: cookieA });
        assert.equal(start.status, 200, JSON.stringify(start.data));
        const started = start.data.room as Record<string, unknown>;
        assert.equal(started.status, "playing");
        assert.ok(started.myCard);
        const startedB = await call("GET", `/api/tombala/rooms/${code}`, { cookie: cookieB });
        assert.equal(startedB.status, 200);
        assert.ok((startedB.data.room as Record<string, unknown>).myCard);
        const lateJoin = await call("POST", "/api/tombala/rooms/join", {
            cookie: cookieC,
            body: { code },
        });
        assert.equal(lateJoin.status, 409);
        assert.equal(lateJoin.data.error, "already_started");
        console.log("   playing; distinct cards; late join blocked");

        console.log("5. draw + finish");
        const draw1 = await call("POST", `/api/tombala/rooms/${code}/draw`, { cookie: cookieB });
        assert.equal(draw1.status, 200, JSON.stringify(draw1.data));
        let current = draw1.data.room as Record<string, unknown>;
        assert.equal((current.called as unknown[]).length, 1);
        const outsiderDraw = await call("POST", `/api/tombala/rooms/${code}/draw`, { cookie: cookieC });
        assert.equal(outsiderDraw.status, 403);
        let draws = 1;
        while (current.status === "playing" && draws < 90) {
            const next = await call("POST", `/api/tombala/rooms/${code}/draw`, {
                cookie: draws % 2 === 0 ? cookieA : cookieB,
            });
            assert.equal(next.status, 200, JSON.stringify(next.data));
            current = next.data.room as Record<string, unknown>;
            draws += 1;
        }
        assert.equal(current.status, "finished");
        assert.ok((current.winners as unknown[]).length >= 1);
        console.log("   finished after", draws, "draws; winner(s):", (current.winners as string[]).join(", "));

        console.log("6. next round + leave");
        const nextRound = await call("POST", `/api/tombala/rooms/${code}/start`, { cookie: cookieA });
        assert.equal(nextRound.status, 200, JSON.stringify(nextRound.data));
        const lobby = nextRound.data.room as Record<string, unknown>;
        assert.equal(lobby.status, "lobby");
        assert.equal((lobby.called as unknown[]).length, 0);
        assert.equal(lobby.myCard, null);
        const leaveB = await call("DELETE", `/api/tombala/rooms/${code}`, { cookie: cookieB });
        assert.equal(leaveB.status, 200);
        const afterLeave = await call("GET", `/api/tombala/rooms/${code}`, { cookie: cookieA });
        assert.equal(afterLeave.status, 200);
        assert.equal(((afterLeave.data.room as Record<string, unknown>).players as unknown[]).length, 1);
        assert.equal(
            ((afterLeave.data.room as { players: { isHost: boolean }[] }).players[0]).isHost,
            true,
        );
        const leaveA = await call("DELETE", `/api/tombala/rooms/${code}`, { cookie: cookieA });
        assert.equal(leaveA.status, 200);
        const gone = await call("GET", `/api/tombala/rooms/${code}`, { cookie: cookieA });
        assert.equal(gone.status, 404);
        code = "";
        console.log("   new lobby ok; host handoff ok; empty room deleted");
        console.log("ALL API ONLINE FLOW CHECKS PASSED");
    } catch (error) {
        console.error("API ONLINE FLOW CHECK FAILED", error);
        process.exitCode = 1;
        await cleanup();
    }
}

void main();
