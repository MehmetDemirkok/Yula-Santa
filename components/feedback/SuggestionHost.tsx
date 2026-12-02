"use client";

/** Opens the free-text suggestion form when `openSuggestionForm()` fires (footer link). */

import { useCallback, useEffect, useState } from "react";
import { FEEDBACK_OPEN_EVENT } from "@/lib/feedback/client";
import { FeedbackDialog } from "./FeedbackDialog";

export function SuggestionHost() {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);

    useEffect(() => {
        const onOpen = () => setOpen(true);
        window.addEventListener(FEEDBACK_OPEN_EVENT, onOpen);
        return () => window.removeEventListener(FEEDBACK_OPEN_EVENT, onOpen);
    }, []);

    return open ? <FeedbackDialog mode="suggestion" onClose={close} /> : null;
}
