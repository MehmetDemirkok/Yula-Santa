import { useId } from "react";
import type { CoinFace } from "@/lib/coin/coinMath";
import type { CoinStyle } from "./CoinEngine";

const TONES: Record<CoinStyle, { hi: string; mid: string; lo: string; ink: string }> = {
    gold: { hi: "#fbe7a8", mid: "#e2b450", lo: "#a8771f", ink: "#7a5212" },
    silver: { hi: "#f7f8fa", mid: "#cdd3db", lo: "#8d96a3", ink: "#4b5563" },
};

function starPath(cx: number, cy: number, points: number, outer: number, inner: number) {
    let d = "";
    for (let i = 0; i < points * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / points;
        const r = i % 2 === 0 ? outer : inner;
        d += `${i === 0 ? "M" : "L"}${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
    }
    return `${d}Z`;
}

const TAILS_STAR = starPath(20, 20, 8, 8.6, 5.6);

/**
 * Small flat coin used for history chips, the result card and the no-WebGL
 * fallback. Heads carries the face's initial, tails the eight-point star,
 * matching the 3D coin.
 */
export function CoinBadge({
    face,
    coinStyle,
    size = 32,
    letter,
    className,
}: {
    face: CoinFace;
    coinStyle: CoinStyle;
    size?: number;
    letter?: string;
    className?: string;
}) {
    const id = useId().replace(/:/g, "");
    const t = TONES[coinStyle];
    return (
        <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
            <defs>
                <linearGradient id={`g${id}`} x1="0.15" y1="0.05" x2="0.85" y2="0.95">
                    <stop offset="0" stopColor={t.hi} />
                    <stop offset="0.5" stopColor={t.mid} />
                    <stop offset="1" stopColor={t.lo} />
                </linearGradient>
                <linearGradient id={`r${id}`} x1="0.85" y1="0.95" x2="0.15" y2="0.05">
                    <stop offset="0" stopColor={t.hi} />
                    <stop offset="1" stopColor={t.lo} />
                </linearGradient>
            </defs>
            <circle cx="20" cy="20" r="19.5" fill={t.lo} />
            <circle cx="20" cy="20" r="18.4" fill={`url(#r${id})`} />
            <circle cx="20" cy="20" r="15.6" fill={`url(#g${id})`} />
            <circle cx="20" cy="20" r="13.8" fill="none" stroke={t.ink} strokeOpacity="0.28" strokeWidth="0.8" />
            {face === "heads" ? (
                <text
                    x="20"
                    y="20.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontFamily="var(--font-jakarta), system-ui, sans-serif"
                    fontWeight="800"
                    fontSize="15"
                    fill={t.ink}
                >
                    {letter ?? "Y"}
                </text>
            ) : (
                <path d={TAILS_STAR} fill={t.ink} fillOpacity="0.85" />
            )}
        </svg>
    );
}
