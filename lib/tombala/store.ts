/**
 * Tombala online teams — Neon Postgres storage (server-only; never import
 * from a client component).
 *
 * A room has a short invite code, a team name, a host and up to 8 members who
 * are signed in. In the lobby the server stores a pool of colorful cards and
 * each member picks one; unpicked members get a remaining card when the host
 * starts. After a finished round the host can reopen the lobby with a fresh
 * card pool for the next round. The host starts a round: the server shuffles a
 * 1–90 deck and deals each member a valid 3 × 9 card. Any member draws the next
 * number; the draw is an atomic `drawn_count = drawn_count + 1` update so two
 * devices clicking together cannot draw the same number twice. Tombala
 * completion is checked on the server and flips the room to `finished`.
 *
 * Rows are keyed by a one-way owner ID derived from the account; no e-mail is
 * stored. The player's display name is stored only so teammates can see who is
 * in the room. Rooms are deleted when empty, on account deletion, and lazily
 * after 24 hours of inactivity.
 */

import { createHash, randomInt } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { accountKey, type SessionLike } from "@/lib/auth/accountKey";
import { CARD_ROWS, completedRows, createShuffledDeck, generateCards, isValidCard, type TombalaCard } from "./logic";
import { TOMBALA_CARD_THEMES, isTombalaCardThemeId, type TombalaCardThemeId } from "./themes";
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
    type RoomPoolOption,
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
        await db`ALTER TABLE tombala_rooms ADD COLUMN IF NOT EXISTS card_pool JSONB NOT NULL DEFAULT '[]'::jsonb`;
        await db`ALTER TABLE tombala_room_players ADD COLUMN IF NOT EXISTS pick INTEGER`;
        await db`ALTER TABLE tombala_room_players ADD COLUMN IF NOT EXISTS theme TEXT`;
    })().catch((error) => {
        schemaReady = null;
        throw error;
    });
    return schemaReady;
}

type PoolEntry = { card: TombalaCard; theme: TombalaCardThemeId };
type PlayerState = { owner: string; card: TombalaCard | null; pick: number | null; theme: TombalaCardThemeId | null };

const ONLINE_CARD_POOL_SIZE = TOMBALA_CARD_THEMES.length;

/** A fresh set of colorful cards stored in the room so members can pick in the lobby. */
function createCardPool(): PoolEntry[] {
    const cards = generateCards(ONLINE_CARD_POOL_SIZE, serverRng);
    return cards.map((card, index) => ({
        card,
        theme: TOMBALA_CARD_THEMES[index % TOMBALA_CARD_THEMES.length].id,
    }));
}

type RoomRow = {
    code: string;
    team_name: string;
    host_owner: string;
    status: RoomStatus;
    deck: unknown;
    drawn_count: number;
    revision: number;
    card_pool: unknown;
};

type PlayerRow = {
    owner: string;
    name: string;
    card: unknown;
    pick: unknown;
    theme: unknown;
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
    return isValidCard(value) ? value : null;
}

function parsePlayerStates(value: unknown): PlayerState[] {
    let parsed = value;
    if (typeof parsed === "string") {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((player) => {
        if (!player || typeof player !== "object") return [];
        const record = player as { owner?: unknown; card?: unknown; pick?: unknown; theme?: unknown };
        if (typeof record.owner !== "string") return [];
        return [
            {
                owner: record.owner,
                card: parseCard(record.card),
                pick: parsePick(record.pick),
                theme: isTombalaCardThemeId(record.theme) ? record.theme : null,
            },
        ];
    });
}

function parsePick(value: unknown): number | null {
    if (typeof value === "number" && Number.isInteger(value)) return value;
    if (typeof value === "string" && /^\d+$/.test(value)) {
        const parsed = Number(value);
        return Number.isInteger(parsed) ? parsed : null;
    }
    return null;
}

/** Preserves array indexes (null for corrupt entries) so pick indexes stay aligned. */
function parsePool(value: unknown): (PoolEntry | null)[] {
    let parsed = value;
    if (typeof parsed === "string") {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const record = entry as { card?: unknown; theme?: unknown };
        const card = parseCard(record.card);
        if (!card || !isTombalaCardThemeId(record.theme)) return null;
        return { card, theme: record.theme };
    });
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
    // One transaction with the room row locked, so a concurrent join or start
    // sees either the member still present or the updated room, never a half state.
    await db.transaction([
        db`SELECT code FROM tombala_rooms WHERE code = ${code} FOR UPDATE`,
        db`DELETE FROM tombala_room_players WHERE code = ${code} AND owner = ${owner}`,
        db`
            UPDATE tombala_rooms r
            SET host_owner = (
                    SELECT p.owner FROM tombala_room_players p
                    WHERE p.code = r.code
                    ORDER BY p.joined_at ASC, p.owner ASC
                    LIMIT 1
                ),
                revision = r.revision + 1,
                updated_at = now()
            WHERE r.code = ${code}
              AND EXISTS (SELECT 1 FROM tombala_room_players p WHERE p.code = r.code)
        `,
        db`
            DELETE FROM tombala_rooms r
            WHERE r.code = ${code}
              AND NOT EXISTS (SELECT 1 FROM tombala_room_players p WHERE p.code = r.code)
        `,
    ]);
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
        SELECT r.code, r.team_name, r.host_owner, r.status, r.deck, r.drawn_count, r.revision, r.card_pool,
               COALESCE((
                   SELECT json_agg(json_build_object('owner', p.owner, 'name', p.name, 'card', p.card, 'pick', p.pick, 'theme', p.theme)
                                   ORDER BY p.joined_at ASC, p.owner ASC)
                   FROM tombala_room_players p WHERE p.code = r.code
               ), '[]'::json) AS players
        FROM tombala_rooms r WHERE r.code = ${code}
    `) as (RoomRow & { players: unknown })[];
    const room = roomRows[0];
    if (!room) throw new TombalaRoomError("not_found");

    const players = parsePlayers(room.players);
    if (!players.some((player) => player.owner === owner)) throw new TombalaRoomError("not_member");

    const myPlayerRow = players.find((player) => player.owner === owner);
    const myPick = parsePick(myPlayerRow?.pick);
    const myTheme = isTombalaCardThemeId(myPlayerRow?.theme) ? myPlayerRow.theme : null;
    const poolEntries = parsePool(room.card_pool);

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
            WHERE code = ${code} AND status = 'playing' AND revision = ${revision}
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

    const pool: RoomPoolOption[] | null =
        status === "lobby" && poolEntries.length > 0
            ? poolEntries.flatMap((entry, index) => {
                  if (!entry) return [];
                  const holder = players.find((player) => parsePick(player.pick) === index);
                  return [
                      {
                          index,
                          card: entry.card,
                          theme: entry.theme,
                          takenBy: holder ? holder.name : null,
                          takenByMe: holder?.owner === owner,
                      },
                  ];
              })
            : null;

    return {
        code,
        teamName: room.team_name,
        status,
        revision,
        called,
        lastNumber: called.length > 0 ? called[called.length - 1] : null,
        drawnCount,
        myCard: cardByOwner.get(owner) ?? null,
        myPick,
        myTheme,
        pool,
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

    const cardPool = JSON.stringify(createCardPool());
    let code: string | null = null;
    for (let attempt = 0; attempt < 20 && !code; attempt++) {
        const candidate = roomCode();
        const rows = (await db`
            INSERT INTO tombala_rooms (code, team_name, host_owner, status, deck, drawn_count, revision, card_pool)
            VALUES (${candidate}, ${team}, ${owner}, 'lobby', '[]'::jsonb, 0, 1, ${cardPool}::jsonb)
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

    // Optimistic retry: the guarded insert only applies when the room revision,
    // lobby status and player count are still what we just read. A concurrent
    // join, leave or start bumps the revision and sends us back to re-read.
    for (let attempt = 0; attempt < 5; attempt++) {
        const roomRows = (await db`
            SELECT r.code, r.status, r.revision,
                   (SELECT count(*)::int FROM tombala_room_players p WHERE p.code = r.code) AS player_count,
                   EXISTS (
                       SELECT 1 FROM tombala_room_players p WHERE p.code = r.code AND p.owner = ${owner}
                   ) AS is_member
            FROM tombala_rooms r WHERE r.code = ${code}
        `) as { code: string; status: RoomStatus; revision: number; player_count: number; is_member: boolean }[];
        const room = roomRows[0];
        if (!room) throw new TombalaRoomError("not_found");
        if (room.is_member) return getRoomView(owner, code, db);
        if (room.status !== "lobby") throw new TombalaRoomError("already_started");
        if (Number(room.player_count) >= MAX_ROOM_PLAYERS) throw new TombalaRoomError("full");

        const revision = Number(room.revision) || 0;
        const inserted = (await db`
            WITH guard AS (
                SELECT r.code
                FROM tombala_rooms r
                WHERE r.code = ${code}
                  AND r.status = 'lobby'
                  AND r.revision = ${revision}
                  AND (SELECT count(*) FROM tombala_room_players p WHERE p.code = r.code) < ${MAX_ROOM_PLAYERS}
                  AND NOT EXISTS (
                      SELECT 1 FROM tombala_room_players p WHERE p.code = r.code AND p.owner = ${owner}
                  )
                FOR UPDATE OF r
            ),
            added AS (
                INSERT INTO tombala_room_players (code, owner, name, card)
                SELECT g.code, ${owner}, ${memberName}, NULL FROM guard g
                ON CONFLICT (code, owner) DO NOTHING
                RETURNING owner
            ),
            touched AS (
                UPDATE tombala_rooms r
                SET revision = r.revision + 1,
                    updated_at = now(),
                    host_owner = CASE
                        WHEN EXISTS (
                            SELECT 1 FROM tombala_room_players p
                            WHERE p.code = r.code AND p.owner = r.host_owner
                        ) THEN r.host_owner
                        ELSE COALESCE((
                            SELECT p.owner FROM tombala_room_players p
                            WHERE p.code = r.code
                            ORDER BY p.joined_at ASC, p.owner ASC
                            LIMIT 1
                        ), ${owner})
                    END
                WHERE r.code IN (SELECT g.code FROM guard g)
                  AND EXISTS (SELECT 1 FROM added)
                RETURNING r.revision
            )
            SELECT (SELECT count(*)::int FROM added) AS added
        `) as { added: number }[];
        if (Number(inserted[0]?.added) > 0) {
            await detachFromOtherRooms(db, owner, code);
            return getRoomView(owner, code, db);
        }
    }
    throw new TombalaRoomError("unavailable");
}

export async function startRoom(owner: string, rawCode: string): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");

    // Read + guarded deal: the room row is locked and checked against the same
    // revision and player list. If anyone joined/left/picked in between, retry
    // with fresh state so every player in the round has a colorful card.
    for (let attempt = 0; attempt < 5; attempt++) {
        const roomRows = (await db`
            SELECT r.code, r.host_owner, r.status, r.revision, r.card_pool,
                   COALESCE((
                       SELECT json_agg(
                           json_build_object('owner', p.owner, 'card', p.card, 'pick', p.pick, 'theme', p.theme)
                           ORDER BY p.joined_at ASC, p.owner ASC
                       )
                       FROM tombala_room_players p WHERE p.code = r.code
                   ), '[]'::json) AS players
            FROM tombala_rooms r WHERE r.code = ${code}
        `) as { code: string; host_owner: string; status: RoomStatus; revision: number; card_pool: unknown; players: unknown }[];
        const room = roomRows[0];
        if (!room) throw new TombalaRoomError("not_found");
        if (room.host_owner !== owner) throw new TombalaRoomError("not_host");
        if (room.status === "playing") throw new TombalaRoomError("already_started");
        if (room.status !== "lobby" && room.status !== "finished") throw new TombalaRoomError("already_started");

        const revision = Number(room.revision) || 0;

        if (room.status === "finished") {
            // New round starts back in the lobby with a fresh colorful card pool.
            const nextPool = JSON.stringify(createCardPool());
            const reset = (await db`
                WITH guard AS (
                    SELECT r.code
                    FROM tombala_rooms r
                    WHERE r.code = ${code}
                      AND r.host_owner = ${owner}
                      AND r.status = 'finished'
                      AND r.revision = ${revision}
                    FOR UPDATE OF r
                ),
                cleared AS (
                    UPDATE tombala_room_players p
                    SET card = NULL, pick = NULL, theme = NULL
                    WHERE p.code = ${code}
                      AND EXISTS (SELECT 1 FROM guard g)
                    RETURNING p.owner
                ),
                updated AS (
                    UPDATE tombala_rooms r
                    SET status = 'lobby',
                        deck = '[]'::jsonb,
                        drawn_count = 0,
                        card_pool = ${nextPool}::jsonb,
                        revision = r.revision + 1,
                        updated_at = now()
                    WHERE r.code = ${code}
                      AND EXISTS (SELECT 1 FROM guard g)
                    RETURNING r.revision
                )
                SELECT (SELECT count(*)::int FROM updated) AS updated
            `) as { updated: number }[];
            if (Number(reset[0]?.updated) > 0) return getRoomView(owner, code, db);
            continue;
        }

        const states = parsePlayerStates(room.players);
        if (states.length < MIN_ROOM_PLAYERS) throw new TombalaRoomError("need_players");

        const pool = parsePool(room.card_pool);
        let assignments: { owner: string; card: TombalaCard; theme: TombalaCardThemeId }[] = [];

        if (pool.length >= states.length && pool.length > 0) {
            const used = new Set<number>();
            const picked = new Map<string, number>();
            for (const state of states) {
                if (state.pick === null || state.pick < 0 || state.pick >= pool.length) continue;
                const entry = pool[state.pick];
                if (!entry || used.has(state.pick)) continue;
                used.add(state.pick);
                picked.set(state.owner, state.pick);
            }
            const available = pool
                .map((entry, index) => (entry ? index : -1))
                .filter((index) => index >= 0 && !used.has(index));
            if (available.length >= states.length - picked.size) {
                for (let i = available.length - 1; i > 0; i--) {
                    const j = serverRng(i + 1);
                    [available[i], available[j]] = [available[j], available[i]];
                }
                let next = 0;
                assignments = states.map((state) => {
                    const chosenIndex = picked.get(state.owner) ?? available[next++];
                    const entry = pool[chosenIndex];
                    if (!entry) {
                        const [fresh] = generateCards(1, serverRng);
                        return { owner: state.owner, card: fresh, theme: TOMBALA_CARD_THEMES[0].id };
                    }
                    return { owner: state.owner, card: entry.card, theme: entry.theme };
                });
            }
        }

        if (assignments.length !== states.length) {
            // Older rooms without a pool: deal fresh colorful cards.
            const cards = generateCards(states.length, serverRng);
            assignments = states.map((state, index) => ({
                owner: state.owner,
                card: cards[index],
                theme: TOMBALA_CARD_THEMES[index % TOMBALA_CARD_THEMES.length].id,
            }));
        }

        const deck = createShuffledDeck(serverRng);
        const cardsPayload = JSON.stringify(
            assignments.map((assignment) => ({
                owner: assignment.owner,
                card: assignment.card,
                theme: assignment.theme,
            }))
        );
        const ownersPayload = JSON.stringify(assignments.map((assignment) => assignment.owner));

        const updated = (await db`
            WITH guard AS (
                SELECT r.code
                FROM tombala_rooms r
                WHERE r.code = ${code}
                  AND r.host_owner = ${owner}
                  AND r.status = 'lobby'
                  AND r.revision = ${revision}
                  AND (SELECT count(*) FROM tombala_room_players p WHERE p.code = r.code) = ${states.length}
                  AND NOT EXISTS (
                      SELECT 1 FROM tombala_room_players p
                      WHERE p.code = r.code
                        AND p.owner NOT IN (SELECT jsonb_array_elements_text(${ownersPayload}::jsonb))
                  )
                FOR UPDATE OF r
            ),
            dealt AS (
                UPDATE tombala_room_players p
                SET card = c.card, theme = c.theme
                FROM jsonb_to_recordset(${cardsPayload}::jsonb) AS c(owner text, card jsonb, theme text)
                CROSS JOIN guard g
                WHERE p.code = ${code}
                  AND p.owner = c.owner
                  AND g.code = ${code}
                RETURNING p.owner
            ),
            updated AS (
                UPDATE tombala_rooms r
                SET status = 'playing',
                    deck = ${JSON.stringify(deck)}::jsonb,
                    drawn_count = 0,
                    revision = r.revision + 1,
                    updated_at = now()
                WHERE r.code = ${code}
                  AND EXISTS (SELECT 1 FROM guard g)
                RETURNING r.revision
            )
            SELECT (SELECT count(*)::int FROM updated) AS updated
        `) as { updated: number }[];
        if (Number(updated[0]?.updated) > 0) return getRoomView(owner, code, db);
    }
    throw new TombalaRoomError("unavailable");
}

/** A lobby member picks (or changes) their colorful card from the room pool. */
export async function pickRoomCard(owner: string, rawCode: string, pickIndex: number): Promise<RoomView> {
    await ensureSchema();
    const db = getSql();
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new TombalaRoomError("invalid");
    if (!Number.isInteger(pickIndex) || pickIndex < 0) throw new TombalaRoomError("invalid");

    for (let attempt = 0; attempt < 5; attempt++) {
        const roomRows = (await db`
            SELECT r.status, r.revision, r.card_pool,
                   EXISTS (
                       SELECT 1 FROM tombala_room_players p WHERE p.code = r.code AND p.owner = ${owner}
                   ) AS is_member,
                   (
                       SELECT p.owner FROM tombala_room_players p
                       WHERE p.code = r.code AND p.pick = ${pickIndex} AND p.owner <> ${owner}
                       LIMIT 1
                   ) AS taken_by
            FROM tombala_rooms r WHERE r.code = ${code}
        `) as { status: RoomStatus; revision: number; card_pool: unknown; is_member: boolean; taken_by: string | null }[];
        const room = roomRows[0];
        if (!room) throw new TombalaRoomError("not_found");
        if (!room.is_member) throw new TombalaRoomError("not_member");
        if (room.status !== "lobby") throw new TombalaRoomError("already_started");

        const pool = parsePool(room.card_pool);
        const entry = pool[pickIndex];
        if (!entry) throw new TombalaRoomError("invalid");
        if (room.taken_by) throw new TombalaRoomError("taken");

        const revision = Number(room.revision) || 0;
        const picked = (await db`
            WITH guard AS (
                SELECT r.code
                FROM tombala_rooms r
                WHERE r.code = ${code}
                  AND r.status = 'lobby'
                  AND r.revision = ${revision}
                  AND EXISTS (
                      SELECT 1 FROM tombala_room_players p WHERE p.code = r.code AND p.owner = ${owner}
                  )
                  AND NOT EXISTS (
                      SELECT 1 FROM tombala_room_players p
                      WHERE p.code = r.code AND p.pick = ${pickIndex} AND p.owner <> ${owner}
                  )
                FOR UPDATE OF r
            ),
            picked AS (
                UPDATE tombala_room_players p
                SET card = ${JSON.stringify(entry.card)}::jsonb,
                    pick = ${pickIndex},
                    theme = ${entry.theme}
                WHERE p.code = ${code}
                  AND p.owner = ${owner}
                  AND EXISTS (SELECT 1 FROM guard g)
                RETURNING p.owner
            ),
            touched AS (
                UPDATE tombala_rooms r
                SET revision = r.revision + 1, updated_at = now()
                WHERE r.code = ${code}
                  AND EXISTS (SELECT 1 FROM picked)
                RETURNING r.revision
            )
            SELECT (SELECT count(*)::int FROM picked) AS picked
        `) as { picked: number }[];
        if (Number(picked[0]?.picked) > 0) return getRoomView(owner, code, db);
    }
    throw new TombalaRoomError("unavailable");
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
