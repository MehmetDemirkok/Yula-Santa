/**
 * When to ask. Pure and client-safe; the state lives in localStorage
 * (`FEEDBACK_STORAGE_KEY`) and is read and written by lib/feedback/client.ts.
 *
 * Rules, so the questions stay a small favour and never a toll:
 * - up to `QUESTIONS_PER_DRAW` questions are asked from `FIRST_ASK_DRAW`,
 *   then on every draw while questions remain (`ASK_INTERVAL_DAYS` is the
 *   minimum gap; 0 means none);
 * - after `SKIPS_BEFORE_BACKOFF` skips in a row, a pause of `BACKOFF_DAYS`;
 * - each question once; when all are answered, never again.
 */

import { QUESTIONS_PER_DRAW, ROTATION, type QuestionId } from "./questions";

export const FEEDBACK_STORAGE_KEY = "yulasanta_feedback_v1";

const DAY_MS = 86_400_000;
export const ASK_INTERVAL_DAYS = 0;
/** After this many skips in a row the gap grows to `BACKOFF_DAYS`. */
export const SKIPS_BEFORE_BACKOFF = 3;
export const BACKOFF_DAYS = 1;
/** The question is first shown on this draw (counted per browser). */
export const FIRST_ASK_DRAW = 1;

export type FeedbackState = {
    draws: number;
    /** Unix ms of the last time a question was shown. */
    lastShownAt: number | null;
    answered: QuestionId[];
    skipsInRow: number;
};

export const EMPTY_STATE: FeedbackState = { draws: 0, lastShownAt: null, answered: [], skipsInRow: 0 };

export function parseFeedbackState(raw: string | null): FeedbackState {
    if (!raw) return { ...EMPTY_STATE, answered: [] };
    try {
        const value = JSON.parse(raw) as Partial<FeedbackState>;
        const draws = Number.isFinite(value.draws) ? Math.max(0, Math.floor(value.draws as number)) : 0;
        const lastShownAt = Number.isFinite(value.lastShownAt) ? (value.lastShownAt as number) : null;
        const answered = Array.isArray(value.answered)
            ? value.answered.filter((id): id is QuestionId => (ROTATION as readonly string[]).includes(id as string))
            : [];
        const skipsInRow = Number.isFinite(value.skipsInRow) ? Math.max(0, Math.floor(value.skipsInRow as number)) : 0;
        return { draws, lastShownAt, answered: [...new Set(answered)], skipsInRow };
    } catch {
        return { ...EMPTY_STATE, answered: [] };
    }
}

/**
 * Counts this draw and returns the questions to ask before its result, in
 * order (up to `QUESTIONS_PER_DRAW`), or an empty list. The caller saves
 * `state` either way so the draw count keeps growing.
 */
export function planDraw(previous: FeedbackState, now: number): { state: FeedbackState; questions: QuestionId[] } {
    const state: FeedbackState = { ...previous, answered: [...previous.answered], draws: previous.draws + 1 };
    const remaining = ROTATION.filter((id) => !state.answered.includes(id));
    if (remaining.length === 0 || state.draws < FIRST_ASK_DRAW) return { state, questions: [] };

    if (state.lastShownAt !== null) {
        const gapDays = state.skipsInRow >= SKIPS_BEFORE_BACKOFF ? BACKOFF_DAYS : ASK_INTERVAL_DAYS;
        // A clock set backwards counts as "just shown".
        if (now < state.lastShownAt || now - state.lastShownAt < gapDays * DAY_MS) return { state, questions: [] };
    }

    state.lastShownAt = now;
    return { state, questions: remaining.slice(0, QUESTIONS_PER_DRAW) };
}

export function recordAnswer(state: FeedbackState, question: QuestionId): FeedbackState {
    const answered = (ROTATION as readonly string[]).includes(question) && !state.answered.includes(question)
        ? [...state.answered, question]
        : state.answered;
    return { ...state, answered, skipsInRow: 0 };
}

export function recordSkip(state: FeedbackState): FeedbackState {
    return { ...state, skipsInRow: state.skipsInRow + 1 };
}
