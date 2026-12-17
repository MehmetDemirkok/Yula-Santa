"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createTombalaAudio, type TombalaAudio, type TombalaSoundName } from "@/lib/tombala/audio";

const SOUND_KEY = "yulasanta_tombala_sound_v1";

/** Shared sound toggle + lazy audio engine for the Tombala tool. */
export function useTombalaSound() {
    // Sound is on by default; the AudioContext only starts after a user gesture.
    const [soundOn, setSoundOn] = useState(true);
    const soundRef = useRef(true);
    const audioRef = useRef<TombalaAudio | null>(null);
    soundRef.current = soundOn;

    useEffect(() => {
        try {
            if (localStorage.getItem(SOUND_KEY) === "0") setSoundOn(false);
        } catch {
            /* storage unavailable */
        }
        return () => audioRef.current?.dispose();
    }, []);

    const play = useCallback((name: TombalaSoundName) => {
        if (!soundRef.current) return;
        try {
            (audioRef.current ??= createTombalaAudio()).play(name);
        } catch {
            /* sound is optional */
        }
    }, []);

    const toggle = useCallback(() => {
        setSoundOn((current) => {
            const next = !current;
            try {
                localStorage.setItem(SOUND_KEY, next ? "1" : "0");
            } catch {
                /* storage unavailable */
            }
            if (next) {
                try {
                    (audioRef.current ??= createTombalaAudio()).play("select");
                } catch {
                    /* sound is optional */
                }
            }
            return next;
        });
    }, []);

    return { soundOn, toggle, play };
}
