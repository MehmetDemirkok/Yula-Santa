import { test } from "node:test";
import assert from "node:assert/strict";
import {
    BOX_FACE_VALUES,
    CUBE_ROTATIONS,
    FACE_NORMALS,
    detectSpecial,
    faceRotationFor,
    mulMatVec,
    nearestAxis,
    pipLayout,
    rotationsMapping,
    topValue,
    type DieValue,
    type Mat3,
    type Vec3,
} from "../../lib/dice/diceMath";

const AXES: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
];
const VALUES: DieValue[] = [1, 2, 3, 4, 5, 6];

function transpose(m: Mat3): Mat3 {
    return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

test("there are exactly 24 distinct cube rotations", () => {
    assert.equal(CUBE_ROTATIONS.length, 24);
    assert.equal(new Set(CUBE_ROTATIONS.map((m) => m.join(","))).size, 24);
});

test("opposite faces add up to seven and box material order covers every value", () => {
    for (const v of VALUES) {
        const n = FACE_NORMALS[v];
        const opposite = VALUES.find((o) => {
            const m = FACE_NORMALS[o];
            return m[0] === -n[0] && m[1] === -n[1] && m[2] === -n[2];
        });
        assert.equal(v + (opposite ?? 0), 7);
    }
    assert.deepEqual([...BOX_FACE_VALUES].sort(), [1, 2, 3, 4, 5, 6]);
    // +x, -x, +y, -y, +z, -z
    AXES.forEach((axis, i) => assert.equal(topValue(axis).value, BOX_FACE_VALUES[i]));
});

test("every value can be placed on every up axis in four ways", () => {
    for (const v of VALUES) {
        for (const up of AXES) {
            assert.equal(rotationsMapping(FACE_NORMALS[v], up).length, 4);
        }
    }
});

test("faceRotationFor puts the chosen value on top for any landing", () => {
    for (const body of CUBE_ROTATIONS) {
        // World up expressed in the body's local frame.
        const localUp = mulMatVec(transpose(body), [0, 1, 0]);
        for (const v of VALUES) {
            for (let pick = 0; pick < 4; pick++) {
                const face = faceRotationFor(v, localUp, pick);
                // The mesh is the body rotated by `face`; up in the mesh frame:
                const meshUp = mulMatVec(transpose(face), localUp);
                assert.equal(topValue(meshUp).value, v);
            }
        }
    }
});

test("nearestAxis reports how cocked a die is", () => {
    assert.equal(nearestAxis([0, 1, 0]).alignment, 1);
    const tilted = nearestAxis([0.5, 0.86, 0]);
    assert.deepEqual(tilted.axis, [0, 1, 0]);
    assert.ok(tilted.alignment < 0.9);
});

test("special rolls", () => {
    assert.equal(detectSpecial([1, 1]), "snakeEyes");
    assert.equal(detectSpecial([6, 6, 6]), "boxcars");
    assert.equal(detectSpecial([3, 3]), "doubles");
    assert.equal(detectSpecial([3, 4]), "luckySeven");
    assert.equal(detectSpecial([3, 4, 1]), null);
    assert.equal(detectSpecial([5]), null);
});

test("pip layout has as many pips as the value", () => {
    for (const v of VALUES) assert.equal(pipLayout(v).length, v);
});
