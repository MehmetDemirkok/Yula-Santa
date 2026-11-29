"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { CoinFace } from "@/lib/coin/coinMath";
import type { CoinEngine, CoinEvent, CoinStyle, FaceLabels } from "./CoinEngine";
import { CoinBadge } from "./CoinBadge";
import styles from "./coin.module.css";

export type CoinStageHandle = {
    /** Toss the coin so it lands on `face`; resolves with the face the coin shows. */
    flip: (face: CoinFace) => Promise<CoinFace>;
};

export type StageStatus = "loading" | "ready" | "error";

type Props = {
    coinStyle: CoinStyle;
    labels: FaceLabels;
    reducedMotion: boolean;
    /** Face to draw in the 2D fallback when WebGL is unavailable. */
    fallbackFace: CoinFace | null;
    onEvent: (event: CoinEvent, value: number) => void;
    onStatus: (status: StageStatus) => void;
    onTap: () => void;
    loadingText: string;
    errorText: string;
    children?: React.ReactNode;
};

function headingFont() {
    const v = getComputedStyle(document.body).getPropertyValue("--font-jakarta").trim();
    return v ? `${v}, system-ui, sans-serif` : "system-ui, sans-serif";
}

async function waitForFont(family: string) {
    if (!document.fonts?.load) return;
    await Promise.race([
        document.fonts.load(`800 100px ${family}`).catch(() => undefined),
        new Promise((r) => setTimeout(r, 1500)),
    ]);
}

export const CoinStage = forwardRef<CoinStageHandle, Props>(function CoinStage(
    { coinStyle, labels, reducedMotion, fallbackFace, onEvent, onStatus, onTap, loadingText, errorText, children },
    ref
) {
    const hostRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<CoinEngine | null>(null);
    const [status, setStatus] = useState<StageStatus>("loading");

    const latest = useRef({ coinStyle, labels, reducedMotion, onEvent, onStatus });
    latest.current = { coinStyle, labels, reducedMotion, onEvent, onStatus };

    useEffect(() => {
        let cancelled = false;
        let observer: ResizeObserver | null = null;
        let themeObserver: MutationObserver | null = null;
        const host = hostRef.current;
        if (!host) return;

        const family = headingFont();
        Promise.all([import("./CoinEngine"), waitForFont(family)])
            .then(([{ CoinEngine }]) => {
                if (cancelled) return;
                const root = document.documentElement;
                const engine = new CoinEngine(host, {
                    reducedMotion: latest.current.reducedMotion,
                    style: latest.current.coinStyle,
                    labels: latest.current.labels,
                    fontFamily: family,
                    dark: root.classList.contains("dark"),
                    onEvent: (e, v) => latest.current.onEvent(e, v),
                });
                engineRef.current = engine;
                observer = new ResizeObserver(() => engine.resize());
                observer.observe(host);
                themeObserver = new MutationObserver(() => engine.setDark(root.classList.contains("dark")));
                themeObserver.observe(root, { attributes: true, attributeFilter: ["class"] });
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
            themeObserver?.disconnect();
            engineRef.current?.dispose();
            engineRef.current = null;
        };
    }, []);

    useEffect(() => {
        engineRef.current?.setStyle(coinStyle);
    }, [coinStyle, status]);

    useEffect(() => {
        engineRef.current?.setReducedMotion(reducedMotion);
    }, [reducedMotion, status]);

    useEffect(() => {
        const engine = engineRef.current;
        if (engine && !engine.isFlipping) engine.setLabels(labels, headingFont());
    }, [labels, status]);

    useImperativeHandle(
        ref,
        () => ({
            flip: async (face: CoinFace) => {
                const engine = engineRef.current;
                if (!engine) return face;
                return engine.flip(face);
            },
        }),
        []
    );

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== "mouse" || !engineRef.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        engineRef.current.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };

    return (
        <div
            className={styles.stage}
            onClick={status === "error" ? undefined : onTap}
            onPointerMove={onPointerMove}
            onPointerLeave={() => engineRef.current?.setPointer(null)}
            data-status={status}
        >
            <div ref={hostRef} className={styles.canvasHost} aria-hidden="true" />

            {status === "loading" && (
                <div className={styles.stageMessage} role="status">
                    <span className={styles.loader} aria-hidden="true" />
                    <span>{loadingText}</span>
                </div>
            )}

            {status === "error" && (
                <div className={styles.stageMessage}>
                    <CoinBadge face={fallbackFace ?? "heads"} coinStyle={coinStyle} size={132} />
                    <p className="max-w-xs text-center text-[13px] leading-snug">{errorText}</p>
                </div>
            )}

            {children}
        </div>
    );
});
