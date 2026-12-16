import test from 'node:test';
import assert from 'node:assert/strict';

import {
    CARD_COLS,
    CARD_ROWS,
    MAX_PLAYERS,
    MIN_PLAYERS,
    NUMBERS_PER_CARD,
    NUMBERS_PER_ROW,
    TOMBALA_MAX,
    TOMBALA_MIN,
    TOMBALA_TOTAL,
    columnRange,
    completedRows,
    createNumberPool,
    createShuffledDeck,
    drawFromPool,
    generateCard,
    generateCards,
    isCardTombala,
    isValidCard,
    type Rng,
    type TombalaCard,
} from '../../lib/tombala/logic';
import {
    MAX_ROOM_PLAYERS,
    ROOM_CODE_ALPHABET,
    ROOM_CODE_LENGTH,
    cleanMemberName,
    cleanTeamName,
    isRoomCode,
    normalizeRoomCode,
} from '../../lib/tombala/rooms';
import { TOMBALA_CARD_THEMES, cardThemeById, isTombalaCardThemeId } from '../../lib/tombala/themes';

/** Small deterministic LCG so failures are reproducible. */
function seededRng(seed: number): Rng {
    let state = seed >>> 0;
    return (maxExclusive: number) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state % Math.max(1, maxExclusive);
    };
}

const numbersOf = (card: TombalaCard): number[] =>
    card.flat().filter((n): n is number => typeof n === 'number');

test('column ranges cover 1–90 without gaps or overlaps', () => {
    const seen = new Set<number>();
    for (let col = 0; col < CARD_COLS; col++) {
        const [lo, hi] = columnRange(col);
        for (let n = lo; n <= hi; n++) {
            assert.ok(n >= TOMBALA_MIN && n <= TOMBALA_MAX);
            assert.ok(!seen.has(n), `${n} appears in more than one column`);
            seen.add(n);
        }
    }
    assert.equal(seen.size, TOMBALA_TOTAL);
    assert.throws(() => columnRange(-1));
    assert.throws(() => columnRange(CARD_COLS));
});

test('generated cards follow the 3 × 9 tombala layout', () => {
    const rng = seededRng(20261231);
    for (let i = 0; i < 250; i++) {
        const card = generateCard(rng);
        assert.ok(isValidCard(card), `card #${i} should be valid`);
        assert.equal(numbersOf(card).length, NUMBERS_PER_CARD);

        for (const row of card) {
            assert.equal(row.length, CARD_COLS);
            assert.equal(row.filter((cell) => cell !== null).length, NUMBERS_PER_ROW);
        }

        for (let col = 0; col < CARD_COLS; col++) {
            const [lo, hi] = columnRange(col);
            const colNumbers = card
                .map((row) => row[col])
                .filter((cell): cell is number => cell !== null);
            assert.ok(colNumbers.length >= 1 && colNumbers.length <= CARD_ROWS);
            for (const n of colNumbers) {
                assert.ok(n >= lo && n <= hi, `${n} is inside column ${col} range`);
            }
        }
    }
});

test('isValidCard rejects broken cards', () => {
    const card = generateCard(seededRng(1));
    assert.ok(isValidCard(card));

    const shortRow = card.map((row) => row.slice());
    const firstNumberIndex = shortRow[0].findIndex((cell) => cell !== null);
    shortRow[0][firstNumberIndex] = null;
    assert.equal(isValidCard(shortRow), false);

    const wrongRange = generateCard(seededRng(2));
    wrongRange[0][0] = 90; // column 0 only allows 1–9
    assert.equal(isValidCard(wrongRange), false);

    assert.equal(isValidCard([[null]]), false);
});

test('generateCards gives distinct cards for a full table', () => {
    const cards = generateCards(MAX_PLAYERS, seededRng(42));
    assert.equal(cards.length, MAX_PLAYERS);
    const signatures = cards.map((card) => numbersOf(card).sort((a, b) => a - b).join(','));
    assert.equal(new Set(signatures).size, MAX_PLAYERS);
    assert.ok(cards.every(isValidCard));
    assert.ok(MIN_PLAYERS >= 1 && MAX_PLAYERS <= 8);
});

test('number pool holds 1–90 and draws remove exactly one number', () => {
    const initial = createNumberPool();
    assert.equal(initial.length, TOMBALA_TOTAL);
    assert.equal(initial[0], TOMBALA_MIN);
    assert.equal(initial[initial.length - 1], TOMBALA_MAX);

    const rng = seededRng(7);
    let pool = initial;
    const drawn: number[] = [];
    while (pool.length > 0) {
        const result = drawFromPool(pool, rng);
        assert.ok(result);
        pool = result.remaining;
        drawn.push(result.number);
        assert.equal(pool.length, TOMBALA_TOTAL - drawn.length);
        assert.ok(!pool.includes(result.number));
    }
    assert.equal(drawFromPool(pool, rng), null);
    assert.deepEqual(
        drawn.slice().sort((a, b) => a - b),
        Array.from({ length: TOMBALA_TOTAL }, (_, i) => i + 1),
    );
    // The original pool must not be mutated by draws.
    assert.equal(initial.length, TOMBALA_TOTAL);
});

test('completed rows drive çinko and tombala detection', () => {
    const card: TombalaCard = [
        [1, null, 21, null, 41, null, 61, null, 81],
        [null, 11, 23, 31, null, 51, null, 71, null],
        [2, null, 22, null, 42, null, 62, null, 82],
    ];
    assert.ok(isValidCard(card));

    const none = new Set<number>();
    assert.deepEqual(completedRows(card, none), []);
    assert.equal(isCardTombala(card, none), false);

    // Finish row 0 only.
    const row0 = new Set([1, 21, 41, 61, 81]);
    assert.deepEqual(completedRows(card, row0), [0]);
    assert.equal(isCardTombala(card, row0), false);

    // Finish rows 0 and 1.
    const twoRows = new Set([...row0, 11, 23, 31, 51, 71]);
    assert.deepEqual(completedRows(card, twoRows), [0, 1]);

    // All 15 numbers: tombala.
    const all = new Set(numbersOf(card));
    assert.deepEqual(completedRows(card, all), [0, 1, 2]);
    assert.equal(isCardTombala(card, all), true);
});

test('a generated card becomes tombala exactly when all its 15 numbers are called', () => {
    const card = generateCard(seededRng(99));
    const numbers = numbersOf(card);
    const called = new Set<number>();
    for (let i = 0; i < numbers.length; i++) {
        called.add(numbers[i]);
        assert.equal(isCardTombala(card, called), i === numbers.length - 1);
    }
    assert.equal(completedRows(card, called).length, CARD_ROWS);
});

test('online deck is a permutation of 1–90 and does not mutate the pool', () => {
    const deck = createShuffledDeck(seededRng(2027));
    assert.equal(deck.length, TOMBALA_TOTAL);
    assert.deepEqual(
        deck.slice().sort((a, b) => a - b),
        Array.from({ length: TOMBALA_TOTAL }, (_, i) => i + 1),
    );
    const another = createShuffledDeck(seededRng(2028));
    assert.notDeepEqual(deck, another);
});

test('room codes and names are cleaned and validated', () => {
    assert.equal(normalizeRoomCode(' k7m2pq '), 'K7M2PQ');
    assert.equal(normalizeRoomCode('ABC'), null);
    assert.equal(normalizeRoomCode('ABCDE0'), null, '0 is not in the code alphabet');
    assert.equal(normalizeRoomCode('ABCDEI'), null, 'I is not in the code alphabet');
    assert.equal(normalizeRoomCode(123456), null);
    assert.equal(isRoomCode('ABCDEI'), false, 'I/O/0/1 letters are excluded');
    assert.equal(isRoomCode('ABCDE0'), false);
    assert.equal(isRoomCode('ABCDGH'), true);
    assert.equal(ROOM_CODE_LENGTH, 6);
    assert.equal(new Set(ROOM_CODE_ALPHABET).size, ROOM_CODE_ALPHABET.length);
    assert.ok(!/[IO01]/.test(ROOM_CODE_ALPHABET));
    assert.ok(MAX_ROOM_PLAYERS >= 2 && MAX_ROOM_PLAYERS <= 8);

    assert.equal(cleanTeamName('  Yılbaşı   Ekibi  '), 'Yılbaşı Ekibi');
    assert.equal(cleanTeamName('   '), 'Tombala Ekibi');
    assert.equal(cleanTeamName(null), 'Tombala Ekibi');
    assert.ok(cleanTeamName('a'.repeat(100)).length <= 40);

    assert.equal(cleanMemberName('  Ayşe  '), 'Ayşe');
    assert.equal(cleanMemberName(''), 'Oyuncu');
    assert.ok(cleanMemberName('x'.repeat(100)).length <= 30);
});

test('colored card themes are unique and resolve safely', () => {
    assert.ok(TOMBALA_CARD_THEMES.length >= MAX_ROOM_PLAYERS, 'enough colors for a full online table');
    assert.equal(new Set(TOMBALA_CARD_THEMES.map((theme) => theme.id)).size, TOMBALA_CARD_THEMES.length);
    assert.equal(new Set(TOMBALA_CARD_THEMES.map((theme) => theme.name)).size, TOMBALA_CARD_THEMES.length);

    for (const theme of TOMBALA_CARD_THEMES) {
        assert.match(theme.accent, /^#[0-9A-Fa-f]{6}$/);
        assert.match(theme.dark, /^#[0-9A-Fa-f]{6}$/);
        assert.match(theme.foreground, /^#[0-9A-Fa-f]{6}$/);
        assert.equal(isTombalaCardThemeId(theme.id), true);
        assert.equal(cardThemeById(theme.id).id, theme.id);
    }

    assert.equal(isTombalaCardThemeId('missing'), false);
    assert.equal(isTombalaCardThemeId(null), false);
    assert.equal(cardThemeById('missing').id, TOMBALA_CARD_THEMES[0].id);
    assert.equal(cardThemeById(null).id, TOMBALA_CARD_THEMES[0].id);
    assert.equal(cardThemeById('purple').id, 'purple');
});
