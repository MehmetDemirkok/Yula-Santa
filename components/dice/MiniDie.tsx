import { memo } from "react";
import { pipLayout } from "@/lib/dice/diceMath";
import type { DiceStyle } from "./DiceEngine";

const SWATCH: Record<DiceStyle, { body: string; edge: string; pip: string; one?: string }> = {
    classic: { body: "#fbfaf7", edge: "#d9d6cf", pip: "#111827" },
    casino: { body: "#b3121f", edge: "#7d0c16", pip: "#fdfcf8" },
    ivory: { body: "#f1e6cc", edge: "#d5c29a", pip: "#1f1a16", one: "#a3121f" },
};

/** A flat SVG die face; mirrors the pip layout of the 3D dice. */
export const MiniDie = memo(function MiniDie({
    value,
    style = "classic",
    size = 40,
    className,
}: {
    value: number | null;
    style?: DiceStyle;
    size?: number;
    className?: string;
}) {
    const s = SWATCH[style];
    const pips = value ? pipLayout(value) : [];
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
            {value ? (
                <>
                    <rect x="3" y="5" width="94" height="94" rx="22" fill={s.edge} />
                    <rect x="3" y="2" width="94" height="92" rx="22" fill={s.body} />
                </>
            ) : (
                <rect x="4" y="4" width="92" height="92" rx="22" fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={3} strokeDasharray="8 7" />
            )}
            {pips.map(([x, y], i) => (
                <circle
                    key={i}
                    cx={14 + x * 72}
                    cy={12 + y * 72}
                    r={value === 1 ? 11 : 8.5}
                    fill={value === 1 && s.one ? s.one : s.pip}
                />
            ))}
        </svg>
    );
});
