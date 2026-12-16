/**
 * Tombala (Turkish bingo) — pure, client-safe game logic.
 *
 * Classic tombala uses numbers 1–90 on a 3 × 9 card:
 *  - each row holds 5 numbers, the other 4 cells are blank
 *  - each column holds 1–3 numbers from its own range
 *  - the 9 column ranges cover 1–90 with no gaps or overlaps
 *
 * The random source is injected so the UI passes `secureRandomInt` and the
 * tests can pass a deterministic one.
 */

import { secureRandomInt } from "../random";

export const TOMBALA_MIN = 1;
export const TOMBALA_MAX = 90;
export const TOMBALA_TOTAL = TOMBALA_MAX - TOMBALA_MIN + 1;
export const CARD_ROWS = 3;
export const CARD_COLS = 9;
export const NUMBERS_PER_ROW = 5;
export const NUMBERS_PER_CARD = NUMBERS_PER_ROW * CARD_ROWS;

export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 8;

/** Returns an integer in [0, maxExclusive). */
export type Rng = (maxExclusive: number) => number;

/** `card[row][col]` is a number 1–90 or `null` for a blank cell. */
export type TombalaCard = (number | null)[][];

/**
 * Column ranges of a standard tombala card:
 * 1–9, 10–19, 20–29, 30–39, 40–49, 50–59, 60–69, 70–79, 80–90.
 */
export function columnRange(col: number): readonly [number, number] {
    if (!Number.isInteger(col) || col < 0 || col >= CARD_COLS) {
        throw new RangeError(`Invalid tombala column: ${col}`);
    }
    if (col === 0) return [1, 9];
    if (col === CARD_COLS - 1) return [80, 90];
    return [col * 10, col * 10 + 9];
}

/** Partial Fisher–Yates: picks `count` distinct items in uniform random order. */
function pickDistinct<T>(items: readonly T[], count: number, rng: Rng): T[] {
    const copy = items.slice();
    const picked: T[] = [];
    const take = Math.min(count, copy.length);
    for (let i = 0; i < take; i++) {
        const j = i + rng(copy.length - i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
        picked.push(copy[i]);
    }
    return picked;
}

const COLUMN_INDEXES = Array.from({ length: CARD_COLS }, (_, i) => i);

/** Fallback mask used only if the random attempts fail (not expected in practice). */
const FALLBACK_COLUMNS: readonly (readonly number[])[] = [
    [0, 2, 4, 6, 8],
    [0, 1, 3, 5, 7],
    [1, 2, 4, 6, 8],
];

function buildCardFromMask(mask: boolean[][], rng: Rng): TombalaCard {
    const card: TombalaCard = Array.from({ length: CARD_ROWS }, () =>
        Array<number | null>(CARD_COLS).fill(null),
    );
    for (let col = 0; col < CARD_COLS; col++) {
        const markedRows: number[] = [];
        for (let row = 0; row < CARD_ROWS; row++) {
            if (mask[row][col]) markedRows.push(row);
        }
        if (markedRows.length === 0) continue;
        const [lo, hi] = columnRange(col);
        const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
        const numbers = pickDistinct(pool, markedRows.length, rng);
        markedRows.forEach((row, i) => {
            card[row][col] = numbers[i];
        });
    }
    return card;
}

/** Generates one random, structurally valid 3 × 9 tombala card. */
export function generateCard(rng: Rng = secureRandomInt): TombalaCard {
    for (let attempt = 0; attempt < 1000; attempt++) {
        const mask: boolean[][] = Array.from({ length: CARD_ROWS }, () =>
            Array<boolean>(CARD_COLS).fill(false),
        );
        for (let row = 0; row < CARD_ROWS; row++) {
            for (const col of pickDistinct(COLUMN_INDEXES, NUMBERS_PER_ROW, rng)) {
                mask[row][col] = true;
            }
        }
        let valid = true;
        for (let col = 0; col < CARD_COLS; col++) {
            let count = 0;
            for (let row = 0; row < CARD_ROWS; row++) {
                if (mask[row][col]) count++;
            }
            if (count < 1 || count > CARD_ROWS) {
                valid = false;
                break;
            }
        }
        if (valid) return buildCardFromMask(mask, rng);
    }

    const fallback: boolean[][] = FALLBACK_COLUMNS.map((cols) => {
        const row = Array<boolean>(CARD_COLS).fill(false);
        for (const col of cols) row[col] = true;
        return row;
    });
    return buildCardFromMask(fallback, rng);
}

/** Sorted numbers on a card; two cards with the same signature play identically. */
function cardSignature(card: TombalaCard): string {
    return card
        .flat()
        .filter((n): n is number => typeof n === "number")
        .sort((a, b) => a - b)
        .join(",");
}

/** Deals `count` cards, avoiding duplicate number sets when possible. */
export function generateCards(count: number, rng: Rng = secureRandomInt): TombalaCard[] {
    const total = Math.max(0, Math.floor(count));
    const cards: TombalaCard[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < total; i++) {
        let card = generateCard(rng);
        for (let attempt = 0; attempt < 60 && seen.has(cardSignature(card)); attempt++) {
            card = generateCard(rng);
        }
        seen.add(cardSignature(card));
        cards.push(card);
    }
    return cards;
}

/** The bag of numbers 1–90 in ascending order, ready to draw from. */
export function createNumberPool(): number[] {
    return Array.from({ length: TOMBALA_TOTAL }, (_, i) => TOMBALA_MIN + i);
}

/** A full 1–90 deck shuffled with Fisher–Yates; the draw order for online rooms. */
export function createShuffledDeck(rng: Rng = secureRandomInt): number[] {
    const deck = createNumberPool();
    for (let i = deck.length - 1; i > 0; i--) {
        const j = rng(i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

/**
 * Draws one random number from the remaining pool. The input array is not
 * mutated; the returned pool has the drawn number removed. Returns `null` when
 * the bag is empty.
 */
export function drawFromPool(
    pool: readonly number[],
    rng: Rng = secureRandomInt,
): { number: number; remaining: number[] } | null {
    if (pool.length === 0) return null;
    const index = rng(pool.length);
    const number = pool[index];
    const remaining = pool.slice();
    remaining.splice(index, 1);
    return { number, remaining };
}

/** Row indexes whose 5 numbers have all been called. */
export function completedRows(card: TombalaCard, called: ReadonlySet<number>): number[] {
    const rows: number[] = [];
    for (let row = 0; row < CARD_ROWS; row++) {
        const cells = card[row] ?? [];
        const numbers = cells.filter((n): n is number => typeof n === "number");
        if (numbers.length === NUMBERS_PER_ROW && numbers.every((n) => called.has(n))) {
            rows.push(row);
        }
    }
    return rows;
}

/** A card is "tombala" when all three rows (all 15 numbers) are complete. */
export function isCardTombala(card: TombalaCard, called: ReadonlySet<number>): boolean {
    return completedRows(card, called).length === CARD_ROWS;
}

/** Structural validation, used by tests and handy when debugging generated cards. */
export function isValidCard(value: unknown): value is TombalaCard {
    if (!Array.isArray(value) || value.length !== CARD_ROWS) return false;
    const all: number[] = [];
    for (let row = 0; row < CARD_ROWS; row++) {
        const cells = value[row];
        if (!Array.isArray(cells) || cells.length !== CARD_COLS) return false;
        let rowNumbers = 0;
        for (let col = 0; col < CARD_COLS; col++) {
            const cell = cells[col];
            if (cell === null) continue;
            if (typeof cell !== "number" || !Number.isInteger(cell)) return false;
            const [lo, hi] = columnRange(col);
            if (cell < lo || cell > hi) return false;
            all.push(cell);
            rowNumbers++;
        }
        if (rowNumbers !== NUMBERS_PER_ROW) return false;
    }
    if (all.length !== NUMBERS_PER_CARD) return false;
    if (new Set(all).size !== all.length) return false;
    for (let col = 0; col < CARD_COLS; col++) {
        let count = 0;
        for (let row = 0; row < CARD_ROWS; row++) {
            if (value[row][col] !== null) count++;
        }
        if (count < 1 || count > CARD_ROWS) return false;
    }
    return true;
}
