"use client";

/**
 * Browser side of the feedback question: the schedule state in localStorage and
 * the POST to /api/feedback. Feedback must never break a tool, so every failure
 * here is silent.
 */

import type { FeedbackTool, QuestionId } from "./questions";
import {
    FEEDBACK_STORAGE_KEY,
    parseFeedbackState,
    planDraw,
    recordAnswer,
    recordSkip,
    type FeedbackState,
} from "./schedule";

/** Fired on window to open the free-text suggestion form (footer link). */
export const FEEDBACK_OPEN_EVENT = "yulasanta:feedback-open";

function readState(): FeedbackState {
    try {
        return parseFeedbackState(localStorage.getItem(FEEDBACK_STORAGE_KEY));
    } catch {
        return parseFeedbackState(null);
    }
}

function writeState(state: FeedbackState) {
    try {
        localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(state));
    } catch {
        // Storage blocked: the visitor is simply asked again later.
    }
}

/** Counts a finished draw and returns the questions to show before its result, in order. */
export function nextQuestionsForDraw(): QuestionId[] {
    const { state, questions } = planDraw(readState(), Date.now());
    writeState(state);
    return questions;
}

export function markAnswered(question: QuestionId) {
    writeState(recordAnswer(readState(), question));
}

export function markSkipped() {
    writeState(recordSkip(readState()));
}

export function openSuggestionForm() {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new Event(FEEDBACK_OPEN_EVENT));
}

/** Returns true when the server stored the answer. */
export async function sendFeedback(payload: {
    question: QuestionId;
    option: string;
    tool: FeedbackTool;
    locale: string;
    text?: string;
}): Promise<boolean> {
    try {
        const response = await fetch("/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            keepalive: true,
        });
        return response.ok;
    } catch {
        return false;
    }
}
