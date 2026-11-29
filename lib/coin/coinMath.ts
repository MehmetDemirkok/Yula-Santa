/**
 * Pure coin-flip math, shared by the 3D engine and the tests.
 *
 * The coin turns end over end about one horizontal axis. Its flip angle θ is
 * 0 when heads faces up and π when tails faces up, so the face on top depends
 * only on which multiple of π the coin comes to rest at.
 */

export type CoinFace = "heads" | "tails";

export const FACES: readonly CoinFace[] = ["heads", "tails"];

/** Map a fair draw from {0, 1} to a face. */
export function faceFromIndex(index: number): CoinFace {
    return index === 0 ? "heads" : "tails";
}

/** The resting flip angle for a face (heads 0, tails π). */
export function faceAngle(face: CoinFace): number {
    return face === "heads" ? 0 : Math.PI;
}

/** Which face is up at flip angle θ, rounding to the nearest flat position. */
export function faceAtAngle(theta: number): CoinFace {
    const halfTurns = Math.round(theta / Math.PI);
    return ((halfTurns % 2) + 2) % 2 === 0 ? "heads" : "tails";
}

/**
 * The angle a flip should end at: a multiple of π that shows `target`, at
 * least `minHalfTurns` half turns past `from`. Spinning always goes forward.
 */
export function planEndAngle(from: number, target: CoinFace, minHalfTurns: number): number {
    const wanted = target === "heads" ? 0 : 1;
    let n = Math.ceil(from / Math.PI - 1e-9) + Math.max(0, Math.floor(minHalfTurns));
    if (((n % 2) + 2) % 2 !== wanted) n += 1;
    return n * Math.PI;
}

/** Which face is up, given the world-space Y of the heads face's normal. */
export function faceFromNormalY(headsNormalY: number): CoinFace {
    return headsNormalY >= 0 ? "heads" : "tails";
}

/**
 * Height of the coin's centre above the table when it leans at `tilt`
 * radians and its lowest rim point touches the table.
 */
export function restHeight(tilt: number, radius: number, halfThickness: number): number {
    const a = Math.min(Math.abs(tilt), Math.PI / 2);
    return radius * Math.sin(a) + halfThickness * Math.cos(a);
}

/**
 * Time for a ballistic arc from `y0` up to `peak` and down to `y1` under
 * gravity `g`. Returns the launch speed and the total flight time.
 */
export function ballistic(y0: number, peak: number, y1: number, g: number): { v0: number; duration: number } {
    const up = Math.max(0, peak - y0);
    const down = Math.max(0, peak - y1);
    const v0 = Math.sqrt(2 * g * up);
    return { v0, duration: v0 / g + Math.sqrt((2 * down) / g) };
}

export type CoinStats = {
    total: number;
    heads: number;
    tails: number;
    headsPct: number;
    tailsPct: number;
    /** Current run of the latest face (0 when there are no flips). */
    streak: number;
    longestStreak: number;
};

/** Statistics from a list of flips, newest first. */
export function computeStats(flipsNewestFirst: readonly CoinFace[]): CoinStats {
    const total = flipsNewestFirst.length;
    let heads = 0;
    let longest = 0;
    let run = 0;
    let prev: CoinFace | null = null;
    for (const f of flipsNewestFirst) {
        if (f === "heads") heads += 1;
        run = f === prev ? run + 1 : 1;
        prev = f;
        if (run > longest) longest = run;
    }
    let streak = 0;
    for (const f of flipsNewestFirst) {
        if (f !== flipsNewestFirst[0]) break;
        streak += 1;
    }
    const tails = total - heads;
    const headsPct = total ? Math.round((heads / total) * 100) : 0;
    return {
        total,
        heads,
        tails,
        headsPct,
        tailsPct: total ? 100 - headsPct : 0,
        streak,
        longestStreak: longest,
    };
}
