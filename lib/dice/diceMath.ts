/**
 * Pure, dependency-free maths for the 3D dice table.
 *
 * How a roll works: the value of every die is picked first with
 * `secureRandomInt` (crypto, unbiased). The throw is then simulated with
 * cannon-es exactly as it will be shown, and once we know which side of each
 * box ends up on top, the die's faces are turned (one of the cube's 24
 * rotations) so the chosen value sits on that side. The box is symmetric, so
 * the turned die collides exactly like the simulated one: the motion is real
 * physics and the result is provably fair, and the label always matches.
 */

export type Vec3 = readonly [number, number, number];
/** Row-major 3×3 matrix. */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Local outward normal of each value. Opposite faces add up to seven, as on a
 * real die, and 1-2-3 meet counter-clockwise around one corner.
 */
export const FACE_NORMALS: Record<DieValue, Vec3> = {
    1: [0, 1, 0],
    6: [0, -1, 0],
    2: [0, 0, 1],
    5: [0, 0, -1],
    3: [1, 0, 0],
    4: [-1, 0, 0],
};

/** Values in three.js BoxGeometry material order: +x, -x, +y, -y, +z, -z. */
export const BOX_FACE_VALUES: readonly DieValue[] = [3, 4, 1, 6, 2, 5];

export function mulMatVec(m: Mat3, v: Vec3): Vec3 {
    return [
        m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
        m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
        m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
    ];
}

function det(m: Mat3): number {
    return (
        m[0] * (m[4] * m[8] - m[5] * m[7]) -
        m[1] * (m[3] * m[8] - m[5] * m[6]) +
        m[2] * (m[3] * m[7] - m[4] * m[6])
    );
}

function buildCubeRotations(): Mat3[] {
    const perms = [
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
    ];
    const out: Mat3[] = [];
    for (const p of perms) {
        for (let signs = 0; signs < 8; signs++) {
            const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
            for (let row = 0; row < 3; row++) {
                m[row * 3 + p[row]] = signs & (1 << row) ? -1 : 1;
            }
            const mat = m as unknown as Mat3;
            if (det(mat) === 1) out.push(mat);
        }
    }
    return out;
}

/** The 24 proper rotations that map a cube onto itself. */
export const CUBE_ROTATIONS: readonly Mat3[] = buildCubeRotations();

/** Snap a (roughly unit) vector to the nearest axis and report how well it lines up (1 = perfectly). */
export function nearestAxis(v: Vec3): { axis: Vec3; alignment: number } {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    let best = 0;
    for (let i = 1; i < 3; i++) if (Math.abs(v[i]) > Math.abs(v[best])) best = i;
    const axis: [number, number, number] = [0, 0, 0];
    axis[best] = v[best] >= 0 ? 1 : -1;
    return { axis, alignment: Math.abs(v[best]) / len };
}

/**
 * Which value faces up, given the world "up" direction expressed in the die's
 * local frame. `alignment` below ~0.97 means the die is leaning (cocked).
 */
export function topValue(localUp: Vec3): { value: DieValue; alignment: number } {
    const { axis, alignment } = nearestAxis(localUp);
    for (const [value, n] of Object.entries(FACE_NORMALS)) {
        if (n[0] === axis[0] && n[1] === axis[1] && n[2] === axis[2]) {
            return { value: Number(value) as DieValue, alignment };
        }
    }
    return { value: 1, alignment: 0 };
}

/** All cube rotations R with R · from = to (always four for two axes). */
export function rotationsMapping(from: Vec3, to: Vec3): Mat3[] {
    return CUBE_ROTATIONS.filter((m) => {
        const r = mulMatVec(m, from);
        return r[0] === to[0] && r[1] === to[1] && r[2] === to[2];
    });
}

/**
 * The face rotation to apply to a die whose body ends with `localUp` pointing
 * at the sky, so that `value` is shown on top. `pick` chooses one of the four
 * valid spins around the vertical axis (pass a random index for variety).
 */
export function faceRotationFor(value: DieValue, localUp: Vec3, pick = 0): Mat3 {
    const { axis } = nearestAxis(localUp);
    const options = rotationsMapping(FACE_NORMALS[value], axis);
    return options[((pick % options.length) + options.length) % options.length];
}

export type SpecialRoll = "snakeEyes" | "boxcars" | "doubles" | "luckySeven";

export function detectSpecial(dice: readonly number[]): SpecialRoll | null {
    if (dice.length >= 2 && dice.every((d) => d === dice[0])) {
        if (dice[0] === 1) return "snakeEyes";
        if (dice[0] === 6) return "boxcars";
        return "doubles";
    }
    if (dice.length === 2 && dice[0] + dice[1] === 7) return "luckySeven";
    return null;
}

/** Pip centres on a unit face (0..1), used by both the 3D textures and the 2D mini dice. */
export function pipLayout(value: number): [number, number][] {
    const L = 0.25;
    const M = 0.5;
    const R = 0.75;
    switch (value) {
        case 1:
            return [[M, M]];
        case 2:
            return [
                [L, L],
                [R, R],
            ];
        case 3:
            return [
                [L, L],
                [M, M],
                [R, R],
            ];
        case 4:
            return [
                [L, L],
                [R, L],
                [L, R],
                [R, R],
            ];
        case 5:
            return [
                [L, L],
                [R, L],
                [M, M],
                [L, R],
                [R, R],
            ];
        case 6:
            return [
                [L, L],
                [R, L],
                [L, M],
                [R, M],
                [L, R],
                [R, R],
            ];
        default:
            return [];
    }
}
