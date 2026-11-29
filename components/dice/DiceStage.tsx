"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { DiceEngine, DiceStyle } from "./DiceEngine";
import type { ImpactKind } from "./diceAudio";
import { MiniDie } from "./MiniDie";
import styles from "./dice.module.css";

export type DiceStageHandle = {
    /** Throw the dice so they land on `values`; resolves with what the table shows. */
    roll: (values: number[]) => Promise<number[]>;
};

export type StageStatus = "loading" | "ready" | "error";

type Props = {
    count: number;
    diceStyle: DiceStyle;
    reducedMotion: boolean;
    /** Values shown as labels above the dice (empty while rolling or before the first roll). */
    labels: number[];
    onImpact: (kind: ImpactKind, strength: number) => void;
    onStatus: (status: StageStatus) => void;
    loadingText: string;
    errorText: string;
    children?: React.ReactNode;
    onTap: () => void;
};

export const DiceStage = forwardRef<DiceStageHandle, Props>(function DiceStage(
    { count, diceStyle, reducedMotion, labels, onImpact, onStatus, loadingText, errorText, children, onTap },
    ref
) {
    const hostRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<DiceEngine | null>(null);
    const [status, setStatus] = useState<StageStatus>("loading");
    const [labelPos, setLabelPos] = useState<{ x: number; y: number }[]>([]);

    // Latest props for callbacks created once.
    const latest = useRef({ count, diceStyle, onImpact, onStatus, reducedMotion });
    latest.current = { count, diceStyle, onImpact, onStatus, reducedMotion };

    useEffect(() => {
        let cancelled = false;
        let observer: ResizeObserver | null = null;
        const host = hostRef.current;
        if (!host) return;

        import("./DiceEngine")
            .then(({ DiceEngine }) => {
                if (cancelled) return;
                const engine = new DiceEngine(host, {
                    reducedMotion: latest.current.reducedMotion,
                    onImpact: (k, s) => latest.current.onImpact(k, s),
                });
                engine.setDice(latest.current.count, latest.current.diceStyle);
                engineRef.current = engine;
                observer = new ResizeObserver(() => {
                    engine.resize();
                    if (!engine.isRolling) setLabelPos(engine.dieScreenPositions());
                });
                observer.observe(host);
                setStatus("ready");
                latest.current.onStatus("ready");
            })
            .catch(() => {
                if (cancelled) return;
                setStatus("error");
                latest.current.onStatus("error");
            });

        return () => {
            cancelled = true;
            observer?.disconnect();
            engineRef.current?.dispose();
            engineRef.current = null;
        };
    }, []);

    useEffect(() => {
        const engine = engineRef.current;
        if (!engine || engine.isRolling) return;
        engine.setDice(count, diceStyle);
        setLabelPos(engine.dieScreenPositions());
    }, [count, diceStyle, status]);

    useImperativeHandle(
        ref,
        () => ({
            roll: async (values: number[]) => {
                const engine = engineRef.current;
                if (!engine) return values;
                const shown = await engine.roll(values);
                setLabelPos(engine.dieScreenPositions());
                return shown;
            },
        }),
        []
    );

    return (
        <div
            className={styles.stage}
            onClick={status === "error" ? undefined : onTap}
            data-status={status}
        >
            <div ref={hostRef} className={styles.canvasHost} />

            {status === "loading" && (
                <div className={styles.stageMessage} role="status">
                    <span className={styles.loader} aria-hidden="true" />
                    <span>{loadingText}</span>
                </div>
            )}

            {status === "error" && (
                <div className={styles.stageMessage}>
                    <div className="flex gap-3">
                        {(labels.length ? labels : Array.from({ length: count }, () => null)).map((v, i) => (
                            <MiniDie key={i} value={v} style={diceStyle} size={72} className="text-white" />
                        ))}
                    </div>
                    <p className="max-w-xs text-center text-[13px] leading-snug text-white/60">{errorText}</p>
                </div>
            )}

            {status === "ready" &&
                labels.length === labelPos.length &&
                labels.map((v, i) => (
                    <span
                        key={`${i}-${v}`}
                        className={styles.dieLabel}
                        style={{ left: labelPos[i].x, top: labelPos[i].y, animationDelay: `${i * 70}ms` }}
                        aria-hidden="true"
                    >
                        {v}
                    </span>
                ))}

            {children}
        </div>
    );
});
