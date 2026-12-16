/**
 * Tombala online teams — Neon Postgres storage (server-only; never import
 * from a client component).
 *
 * A room has a short invite code, a team name, a host and up to 8 members who
 * are signed in. The host starts a round: the server shuffles a 1–90 deck and
 * deals each member a valid 3 × 9 card. Any member draws the next number; the
 * draw is an atomic `drawn_count = drawn_count + 1` update so two devices
 * clicking together cannot draw the same number twice. Tombala completion is
 * checked on the server and flips the room to `finished`.
 *
 * Rows are keyed by a one-way owner ID derived from the account; no e-mail is
 * stored. The player's display name is stored only so teammates can see who is
 * in the room. Rooms are deleted when empty, on account deletion, and lazily
 * after 24 hours of inactivity.
 */

import { createHash, randomInt } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { accountKey, type SessionLike } from "@/lib/auth/accountKey";
import { CARD_ROWS, completedRows, createShuffledDeck, generateCards, type TombalaCard } from "./logic";
import {
    MAX_ROOM_PLAYERS,
    MIN_ROOM_PLAYERS,
    ROOM_CODE_ALPHABET,
    ROOM_CODE_LENGTH,
    ROOM_INACTIVITY_HOURS,
    TombalaRoomError,
    cleanMemberName,
    cleanTeamName,
    normalizeRoomCode,
    type RoomPlayerView,
    type RoomStatus,
    type RoomView,
} from "./rooms";

let sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

function getSql() {
    if (sql) return sql;
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new TombalaRoomError("unavailable", "DATABASE_URL missing");
    sql = neon(url);
    return sql;
}

export function isTombalaConfigured(): boolean {
    return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

/** One-way owner ID for a signed-in member; null for guests. */
export function tombalaOwner(session: SessionLike): string | null {
    const key = accountKey(session);
    return key ? `tmb_${createHash("sha256").update(`tombala:${key}`).digest("hex")}` : null;
}

/** Display name shown to teammates (never the e-mail address). */
export function tombalaMemberName(session: SessionLike): string {
    return cleanMemberName(session?.user?.name ?? null);
}

const serverRng = (maxExclusive: number): number => randomInt(maxExclusive);

async function ensureSchema(): Promise<void> {
    if (schemaReady) return schemaReady;
    const db = getSql();
    schemaReady = (async () => {
        await db`
            CREATE TABLE IF NOT EXISTS tombala_rooms (
                code TEXT PRIMARY KEY,
                team_name TEXT NOT NULL,
                host_owner TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'lobby',
                deck JSONB NOT NULL DEFAULT '[]'::jsonb,
                drawn_count INTEGER NOT NULL DEFAULT 0,
                revision INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        `;
        await db`
            CREATE TABLE IF NOT EXISTS tombala_room_players (
                code TEXT NOT NULL,
                owner TEXT NOT NULL,
                name TEXT NOT NULL,
                card JSONB,
                joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                PRIMARY KEY (code, owner)
            )
        `;
        await db`CREATE INDEX IF NOT EXISTS tombala_room_players_owner ON tombala_room_players (owner)`;
    })().catch((error) => {
        schemaReady = null;
        throw error;
    });
    return schemaReady;
}

type RoomRow = {
    code: string;
    team_name: string;
    host_owner: string;
    status: RoomStatus;
    deck: unknown;
    drawn_count: number;
    revision: number;
};

type PlayerRow = {
    owner: string;
    name: string;
    card: unknown;
};

function parsePlayers(value: unknown): PlayerRow[] {
    let parsed = value;
    if (typeof parsed === "string") {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
        (player): player is PlayerRow =>
            Boolean(player) &&
            typeof player === "object" &&
            typeof (player as PlayerRow).owner === "string" &&
            typeof (player as PlayerRow).name === "string",
    );
}

function parseDeck(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    return value
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 90);
}

function parseCard(value: unknown): TombalaCard | null {
    if (!Array.isArray(value) || value.length !== CARD_ROWS) return null;
    return value as TombalaCard;
}

function roomCode(): string {
    let code = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }
    return code;
}

async function cleanupOldRooms(db: NeonQueryFunction<false, false>): Promise<void> {
    const cutoff = new Date(Date.now() - ROOM_INACTIVITY_HOURS * 60 * 60 * 1000).toISOString();
    await db`DELETE FROM tombala_room_players WHERE code IN (SELECT code FROM tombala_rooms WHERE updated_at < ${cutoff})`;
    await db`DELETE FROM tombala_rooms WHERE updated_at < ${cutoff}`;
}

/** Removes one member from a room, handing the host role on or deleting an empty room. */
async function removePlayerFromRoom(db: NeonQueryFunction<false, false>, owner: string, code: string): Promise<void> {
    await db`DELETE FROM tombala_room_players WHERE code = ${code} AND owner = ${owner}`;
    const rooms = (await db`SELECT host_owner FROM tombala_rooms WHERE code = ${code}`) as { host_owner: string }[];
    if (rooms.length === 0) return;
    const remaining = (await db`
        SELECT owner FROM tombala_room_players WHERE code = ${code} ORDER BY joined_at ASC, owner ASC LIMIT 1
    `) as { owner: string }[];
    if (remaining.length === 0) {
        await db`DELETE FROM tombala_rooms WHERE code = ${code}`;
        return;
    }
    if (rooms[0].host_owner === owner) {
        await db`
            UPDATE tombala_rooms
            SET host_owner = ${remaining[0].owner}, revision = revision + 1, updated_at = now()
            WHERE code = ${code}
        `;
    }
}

/** A member can only be in one team at a time; joining/creating leaves older rooms. */
async function detachFromOtherRooms(db: NeonQueryFunction<false, false>, owner: string, keepCode: string): Promise<void> {
    const rows = (await db`
        SELECT code FROM tombala_room_players WHERE owner = ${owner} AND code <> ${keepCode}
    `) as { code: string }[];
    for (const row of rows) {
        await removePlayerFromRoom(db, owner, row.code);
    }
}

export async function getRoomView(owner: string, rawCode: string, dbOverride?: NeonQueryFunction<false, false>): Promise<RoomView> {
    await ensureSchema();
    const db = dbOverride ?? getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");

    // Room + members in one round trip: polling hits this every couple of seconds.
    const roomRows = (await db`
        SELECT r.code, r.team_name, r.host_owner, r.status, r.deck, r.drawn_count, r.revision,
               COALESCE((
                   SELECT json_agg(json_build_object('owner', p.owner, 'name', p.name, 'card', p.card)
                                   ORDER BY p.joined_at ASC, p.owner ASC)
                   FROM tombala_room_players p WHERE p.code = r.code
               ), '[]'::json) AS players
        FROM tombala_rooms r WHERE r.code = ${code}
    `) as (RoomRow & { players: unknown })[];
    const room = roomRows[0];
    if (!room) throw new TombalaRoomError("not_found");

    const players = parsePlayers(room.players);
    if (!players.some((player) => player.owner === owner)) throw new TombalaRoomError("not_member");

    const deck = parseDeck(room.deck);
    const drawnCount = Math.max(0, Math.min(Number(room.drawn_count) || 0, deck.length));
    const called = deck.slice(0, drawnCount);
    const calledSet = new Set(called);

    const cardByOwner = new Map<string, TombalaCard | null>();
    const cinkoByOwner = new Map<string, number>();
    for (const player of players) {
        const card = parseCard(player.card);
        cardByOwner.set(player.owner, card);
        cinkoByOwner.set(player.owner, card ? completedRows(card, calledSet).length : 0);
    }

    let status: RoomStatus = room.status;
    let revision = Number(room.revision) || 0;
    const anyoneTombala = players.some((player) => (cinkoByOwner.get(player.owner) ?? 0) >= CARD_ROWS);
    if (status === "playing" && anyoneTombala) {
        const updated = (await db`
            UPDATE tombala_rooms
            SET status = 'finished', revision = revision + 1, updated_at = now()
            WHERE code = ${code} AND status = 'playing'
            RETURNING revision
        `) as { revision: number }[];
        status = "finished";
        revision = updated[0] ? Number(updated[0].revision) : revision + 1;
    }

    const finished = status === "finished";
    const viewPlayers: RoomPlayerView[] = players.map((player) => {
        const cinkoCount = cinkoByOwner.get(player.owner) ?? 0;
        return {
            name: player.name,
            isMe: player.owner === owner,
            isHost: player.owner === room.host_owner,
            cinkoCount,
            isWinner: finished && cinkoCount >= CARD_ROWS,
        };
    });

    return {
        code,
        teamName: room.team_name,
        status,
        revision,
        called,
        lastNumber: called.length > 0 ? called[called.length - 1] : null,
        drawnCount,
        myCard: cardByOwner.get(owner) ?? null,
        players: viewPlayers,
        winners: finished ? viewPlayers.filter((player) => player.isWinner).map((player) => player.name) : [],
    };
}

export async function createRoom(owner: string, name: string, teamNameInput: unknown): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const team = cleanTeamName(teamNameInput);
    const memberName = cleanMemberName(name);

    // Opportunistic cleanup: no cron, rooms disappear after a day of inactivity.
    if (Math.random() < 0.25) await cleanupOldRooms(db).catch(() => undefined);

    let code: string | null = null;
    for (let attempt = 0; attempt < 20 && !code; attempt++) {
        const candidate = roomCode();
        const rows = (await db`
            INSERT INTO tombala_rooms (code, team_name, host_owner, status, deck, drawn_count, revision)
            VALUES (${candidate}, ${team}, ${owner}, 'lobby', '[]'::jsonb, 0, 1)
            ON CONFLICT (code) DO NOTHING
            RETURNING code
        `) as { code: string }[];
        if (rows.length > 0) code = candidate;
    }
    if (!code) throw new TombalaRoomError("unavailable");

    await detachFromOtherRooms(db, owner, code);
    await db`
        INSERT INTO tombala_room_players (code, owner, name, card)
        VALUES (${code}, ${owner}, ${memberName}, NULL)
    `;
    return getRoomView(owner, code, db);
}

export async function joinRoom(owner: string, name: string, rawCode: unknown): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");
    const memberName = cleanMemberName(name);

    const roomRows = (await db`
        SELECT code, status FROM tombala_rooms WHERE code = ${code}
    `) as { code: string; status: RoomStatus }[];
    const room = roomRows[0];
    if (!room) throw new TombalaRoomError("not_found");

    const existing = (await db`
        SELECT owner FROM tombala_room_players WHERE code = ${code} AND owner = ${owner}
    `) as { owner: string }[];
    if (existing.length > 0) return getRoomView(owner, code, db);
    if (room.status !== "lobby") throw new TombalaRoomError("already_started");

    const countRows = (await db`
        SELECT count(*)::int AS count FROM tombala_room_players WHERE code = ${code}
    `) as { count: number }[];
    if ((Number(countRows[0]?.count) || 0) >= MAX_ROOM_PLAYERS) throw new TombalaRoomError("full");

    await detachFromOtherRooms(db, owner, code);
    await db`
        INSERT INTO tombala_room_players (code, owner, name, card)
        VALUES (${code}, ${owner}, ${memberName}, NULL)
        ON CONFLICT (code, owner) DO NOTHING
    `;
    await db`UPDATE tombala_rooms SET revision = revision + 1, updated_at = now() WHERE code = ${code}`;
    return getRoomView(owner, code, db);
}

export async function startRoom(owner: string, rawCode: string): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");

    const roomRows = (await db`
        SELECT code, host_owner, status FROM tombala_rooms WHERE code = ${code}
    `) as { code: string; host_owner: string; status: RoomStatus }[];
    const room = roomRows[0];
    if (!room) throw new TombalaRoomError("not_found");
    if (room.host_owner !== owner) throw new TombalaRoomError("not_host");

    const players = (await db`
        SELECT owner FROM tombala_room_players WHERE code = ${code} ORDER BY joined_at ASC, owner ASC
    `) as { owner: string }[];
    const minimum = room.status === "lobby" ? MIN_ROOM_PLAYERS : 1;
    if (players.length < minimum) throw new TombalaRoomError("need_players");

    const cards = generateCards(players.length, serverRng);
    const deck = createShuffledDeck(serverRng);
    for (let i = 0; i < players.length; i++) {
        await db`
            UPDATE tombala_room_players SET card = ${JSON.stringify(cards[i])}::jsonb
            WHERE code = ${code} AND owner = ${players[i].owner}
        `;
    }
    await db`
        UPDATE tombala_rooms
        SET status = 'playing', deck = ${JSON.stringify(deck)}::jsonb, drawn_count = 0,
            revision = revision + 1, updated_at = now()
        WHERE code = ${code}
    `;
    return getRoomView(owner, code, db);
}

export async function drawRoomNumber(owner: string, rawCode: string): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");

    await db`
        UPDATE tombala_rooms r
        SET drawn_count = r.drawn_count + 1, revision = r.revision + 1, updated_at = now()
        WHERE r.code = ${code}
          AND r.status = 'playing'
          AND r.drawn_count < 90
          AND EXISTS (
              SELECT 1 FROM tombala_room_players p WHERE p.code = r.code AND p.owner = ${owner}
          )
    `;
    return getRoomView(owner, code, db);
}

export async function leaveRoom(owner: string, rawCode: string): Promise<void> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");
    await removePlayerFromRoom(db, owner, code);
}

/** Called when an account is deleted: removes the member from every room. */
export async function deleteTombalaAccountData(owner: string): Promise<void> {
    await ensureSchema();
    const db = getSql();
    const rows = (await db`
        SELECT code FROM tombala_room_players WHERE owner = ${owner}
    `) as { code: string }[];
    for (const row of rows) {
        await removePlayerFromRoom(db, owner, row.code);
    }
}
