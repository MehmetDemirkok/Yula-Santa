"use client";

/**
 * Puts the feedback questions (up to `QUESTIONS_PER_DRAW`, one after another)
 * between a finished draw and its result.
 *
 *   const feedback = useDrawFeedback("secret_santa");
 *   feedback.run(() => router.push("/result"));   // when the draw is done
 *   return <>{...}{feedback.element}</>;
 *
 * `run` reveals at once unless lib/feedback/schedule.ts says it is time to
 * ask; then the reveal waits for one answer or "skip" per question. The draw
 * itself is already decided before `run` is called, so the questions never
 * touch it.
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { trackAction } from "@/lib/analytics/client";
import { markAnswered, markSkipped, nextQuestionsForDraw } from "@/lib/feedback/client";
import type { FeedbackTool, QuestionId } from "@/lib/feedback/questions";
import { FeedbackDialog } from "./FeedbackDialog";

type DrawFeedbackTool = Exclude<FeedbackTool, "site">;

export function useDrawFeedback(tool: DrawFeedbackTool): { run: (reveal: () => void) => void; element: ReactNode } {
    const [queue, setQueue] = useState<QuestionId[]>([]);
    const pending = useRef<(() => void) | null>(null);
    const question = queue[0] ?? null;

    const run = useCallback(
        (reveal: () => void) => {
            // A draw that finishes while the card is still open reveals right away.
            if (pending.current) {
                reveal();
                return;
            }
            const next = nextQuestionsForDraw();
            if (next.length === 0) {
                reveal();
                return;
            }
            pending.current = reveal;
            setQueue(next);
            trackAction("feedback_shown", tool);
        },
        [tool]
    );

    const finish = useCallback(() => {
        const reveal = pending.current;
        pending.current = null;
        setQueue([]);
        reveal?.();
    }, []);

    const onAnswer = useCallback(() => {
        if (!question) return;
        markAnswered(question);
        trackAction("feedback_answered", tool);
        if (queue.length > 1) {
            setQueue(queue.slice(1));
            trackAction("feedback_shown", tool);
        } else {
            finish();
        }
    }, [finish, question, queue, tool]);

    const onSkip = useCallback(() => {
        markSkipped();
        trackAction("feedback_skipped", tool);
        finish();
    }, [finish, tool]);

    const element = question ? (
        <FeedbackDialog key={question} mode="draw" question={question} tool={tool} onAnswer={onAnswer} onSkip={onSkip} />
    ) : null;

    return { run, element };
}
