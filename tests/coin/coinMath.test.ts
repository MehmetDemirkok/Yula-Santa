import { test } from "node:test";
import assert from "node:assert/strict";
import {
    ballistic,
    computeStats,
    faceAngle,
    faceAtAngle,
    faceFromIndex,
    faceFromNormalY,
    planEndAngle,
    restHeight,
    type CoinFace,
} from "../../lib/coin/coinMath";

test("face indices map to both faces", () => {
    assert.equal(faceFromIndex(0), "heads");
    assert.equal(faceFromIndex(1), "tails");
});

test("resting angles show their own face", () => {
    for (const f of ["heads", "tails"] as CoinFace[]) {
        assert.equal(faceAtAngle(faceAngle(f)), f);
        assert.equal(faceAtAngle(faceAngle(f) + 6 * Math.PI), f);
        assert.equal(faceAtAngle(faceAngle(f) - 4 * Math.PI), f);
        // Cos of the flip angle is the heads normal's Y.
        assert.equal(faceFromNormalY(Math.cos(faceAngle(f))), f);
    }
});

test("planned end angle always lands on the target, forward and far enough", () => {
    const starts = [0, Math.PI, 2 * Math.PI, 3 * Math.PI, -0.12, Math.PI - 0.12, 7 * Math.PI + 0.3, 0.4];
    for (const from of starts) {
        for (const target of ["heads", "tails"] as CoinFace[]) {
            for (let min = 0; min <= 12; min++) {
                const end = planEndAngle(from, target, min);
                assert.equal(faceAtAngle(end), target, `from ${from} min ${min} target ${target}`);
                assert.ok(Math.abs(end / Math.PI - Math.round(end / Math.PI)) < 1e-9, "ends flat");
                assert.ok(end >= from + min * Math.PI - 1e-9, "turns at least the minimum");
                assert.ok(end <= from + (min + 2) * Math.PI + 1e-9, "never more than one extra turn");
                // Every path through the engine also reads back through the normal.
                assert.equal(faceFromNormalY(Math.cos(end)), target);
            }
        }
    }
});

test("rest height: flat coin sits on its face, upright coin on its rim", () => {
    assert.ok(Math.abs(restHeight(0, 1, 0.08) - 0.08) < 1e-12);
    assert.ok(Math.abs(restHeight(Math.PI / 2, 1, 0.08) - 1) < 1e-12);
    assert.ok(Math.abs(restHeight(-0.3, 1, 0.08) - restHeight(0.3, 1, 0.08)) < 1e-12);
    assert.ok(restHeight(0.2, 1, 0.08) > restHeight(0.1, 1, 0.08));
});

test("ballistic arc reaches the peak and lands at the given height", () => {
    const g = 18;
    const { v0, duration } = ballistic(0.1, 3, 0.4, g);
    const y = (t: number) => 0.1 + v0 * t - 0.5 * g * t * t;
    assert.ok(Math.abs(y(v0 / g) - 3) < 1e-9);
    assert.ok(Math.abs(y(duration) - 0.4) < 1e-9);
});

test("stats count real flips", () => {
    const empty = computeStats([]);
    assert.deepEqual(empty, { total: 0, heads: 0, tails: 0, headsPct: 0, tailsPct: 0, streak: 0, longestStreak: 0 });

    const s = computeStats(["tails", "tails", "heads", "heads", "heads", "tails"]);
    assert.equal(s.total, 6);
    assert.equal(s.heads, 3);
    assert.equal(s.tails, 3);
    assert.equal(s.headsPct + s.tailsPct, 100);
    assert.equal(s.streak, 2);
    assert.equal(s.longestStreak, 3);

    const t = computeStats(["heads", "tails", "tails"]);
    assert.equal(t.headsPct, 33);
    assert.equal(t.tailsPct, 67);
});
