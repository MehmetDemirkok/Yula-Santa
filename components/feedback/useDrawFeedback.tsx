"use client";

/**
 * Puts the feedback question between a finished draw and its result.
 *
 *   const feedback = useDrawFeedback("raffle");
 *   feedback.run(() => setShowResults(true));   // when the draw is done
 *   return <>{...}{feedback.element}</>;
 *
 * `run` reveals at once unless lib/feedback/schedule.ts says it is time to ask;
 * then the reveal waits for one tap (an answer or "skip"). The draw itself is
 * already decided before `run` is called, so the question never touches it.
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { trackAction } from "@/lib/analytics/client";
import { markAnswered, markSkipped, nextQuestionForDraw } from "@/lib/feedback/client";
import type { FeedbackTool, QuestionId } from "@/lib/feedback/questions";
import { FeedbackDialog } from "./FeedbackDialog";

type DrawFeedbackTool = Exclude<FeedbackTool, "site">;

export function useDrawFeedback(tool: DrawFeedbackTool): { run: (reveal: () => void) => void; element: ReactNode } {
    const [question, setQuestion] = useState<QuestionId | null>(null);
    const pending = useRef<(() => void) | null>(null);

    const run = useCallback(
        (reveal: () => void) => {
            // A draw that finishes while the card is still open reveals right away.
            if (pending.current) {
                reveal();
                return;
            }
            const next = nextQuestionForDraw();
            if (!next) {
                reveal();
                return;
            }
            pending.current = reveal;
            setQuestion(next);
            trackAction("feedback_shown", tool);
        },
        [tool]
    );

    const finish = useCallback(() => {
        const reveal = pending.current;
        pending.current = null;
        setQuestion(null);
        reveal?.();
    }, []);

    const onAnswer = useCallback(() => {
        if (question) markAnswered(question);
        trackAction("feedback_answered", tool);
        finish();
    }, [finish, question, tool]);

    const onSkip = useCallback(() => {
        markSkipped();
        trackAction("feedback_skipped", tool);
        finish();
    }, [finish, tool]);

    const element = question ? <FeedbackDialog mode="draw" question={question} tool={tool} onAnswer={onAnswer} onSkip={onSkip} /> : null;

    return { run, element };
}
