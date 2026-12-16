/**
 * Tombala online teams — shared, client-safe constants and view types.
 *
 * Only signed-in members can play. A signed-in member can either play on one
 * device without a team (local mode) or create/join a team room with a short
 * invite code and play from their own device.
 *
 * Tombala here is a free family/New Year entertainment game: there is no
 * money, betting, prize or material gain anywhere in the feature.
 */

import type { TombalaCard } from "./logic";

export const ROOM_CODE_LENGTH = 6;
/** Unambiguous uppercase letters (no I, O) and digits (no 0, 1). */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_ROOM_PLAYERS = 8;
export const MIN_ROOM_PLAYERS = 2;
export const ROOM_TEAM_NAME_MAX = 40;
export const ROOM_MEMBER_NAME_MAX = 30;
export const ROOM_INACTIVITY_HOURS = 24;
export const ROOM_STORAGE_KEY = "yulasanta_tombala_room_v1";

export type RoomStatus = "lobby" | "playing" | "finished";

export type RoomPlayerView = {
    name: string;
    isMe: boolean;
    isHost: boolean;
    /** Completed rows (0–3). 3 means tombala. */
    cinkoCount: number;
    isWinner: boolean;
};

/** One colorful card offered in the lobby; `takenBy` is the picker's display name. */
export type RoomPoolOption = {
    index: number;
    card: TombalaCard;
    theme: string;
    takenBy: string | null;
    takenByMe: boolean;
};

export type RoomView = {
    code: string;
    teamName: string;
    status: RoomStatus;
    revision: number;
    called: number[];
    lastNumber: number | null;
    drawnCount: number;
    /** Only the requesting member's card is sent to the browser. */
    myCard: TombalaCard | null;
    myPick: number | null;
    myTheme: string | null;
    /** Colorful card choices while the room is in the lobby (null once playing). */
    pool: RoomPoolOption[] | null;
    players: RoomPlayerView[];
    winners: string[];
};

export class TombalaRoomError extends Error {
    constructor(
        public code:
            | "invalid"
            | "not_found"
            | "not_member"
            | "not_host"
            | "already_started"
            | "full"
            | "need_players"
            | "taken"
            | "unavailable",
        message?: string,
    ) {
        super(message ?? code);
        this.name = "TombalaRoomError";
    }
}

const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeRoomCode(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const code = value.trim().toUpperCase();
    return CODE_PATTERN.test(code) ? code : null;
}

export function isRoomCode(value: unknown): value is string {
    return normalizeRoomCode(value) !== null;
}

function cleanText(value: unknown, max: number): string {
    if (typeof value !== "string") return "";
    return value
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max);
}

export function cleanTeamName(value: unknown): string {
    return cleanText(value, ROOM_TEAM_NAME_MAX) || "Tombala Ekibi";
}

export function cleanMemberName(value: unknown): string {
    return cleanText(value, ROOM_MEMBER_NAME_MAX) || "Oyuncu";
}
