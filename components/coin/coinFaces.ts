/**
 * Procedural coin artwork. Each face is drawn as a height map on a canvas,
 * blurred into rounded relief, then turned into three textures:
 *  - a tint map (slight darkening in the recesses),
 *  - a tangent-space normal map (the struck relief catches the light),
 *  - a roughness map (polished field, frosted relief, like a proof coin).
 * The metal colour itself comes from the material, so one set of maps
 * serves both the gold and the silver coin.
 */

export type FaceKind = "heads" | "tails";

export type FaceCanvases = {
    tint: HTMLCanvasElement;
    normal: HTMLCanvasElement;
    rough: HTMLCanvasElement;
};

const BRAND = "YULASANTA";

const gray = (v: number) => {
    const c = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgb(${c},${c},${c})`;
};

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, maxPx: number, maxWidth: number, family: string) {
    let px = maxPx;
    ctx.font = `${weight} ${px}px ${family}`;
    const w = ctx.measureText(text).width;
    if (w > maxWidth) {
        px = Math.max(12, Math.floor((px * maxWidth) / w));
        ctx.font = `${weight} ${px}px ${family}`;
    }
    return px;
}

/** Letters along an arc, centred on `center` (canvas angle, 0 = right, π/2 = down). */
function arcText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    cy: number,
    radius: number,
    center: number,
    spacing: number
) {
    const chars = [...text];
    const widths = chars.map((ch) => ctx.measureText(ch).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0) - spacing;
    let a = center - total / radius / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    chars.forEach((ch, i) => {
        const w = widths[i] - spacing;
        const mid = a + w / 2 / radius;
        ctx.save();
        ctx.translate(cx + radius * Math.cos(mid), cy + radius * Math.sin(mid));
        ctx.rotate(mid + Math.PI / 2);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
        a += widths[i] / radius;
    });
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, points: number, outer: number, inner: number, rot = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const ang = rot + (i * Math.PI) / points;
        const r = i % 2 === 0 ? outer : inner;
        const px = x + Math.cos(ang) * r;
        const py = y + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
}

/** Raised bead ring and border line shared by both faces. */
function drawBorder(ctx: CanvasRenderingContext2D, c: number, k: number) {
    ctx.fillStyle = gray(0.62);
    const beads = 96;
    for (let i = 0; i < beads; i++) {
        const a = (i / beads) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * 484 * k, c + Math.sin(a) * 484 * k, 8.5 * k, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.strokeStyle = gray(0.5);
    ctx.lineWidth = 5 * k;
    ctx.beginPath();
    ctx.arc(c, c, 452 * k, 0, Math.PI * 2);
    ctx.stroke();
}

function drawLaurel(ctx: CanvasRenderingContext2D, c: number, k: number, radius: number) {
    const branch = (dir: 1 | -1) => {
        // Canvas angles: π/2 points down. Each branch runs from the bottom up one side.
        const from = Math.PI / 2 + dir * 0.2;
        const to = Math.PI / 2 + dir * 1.12;
        ctx.strokeStyle = gray(0.7);
        ctx.lineWidth = 5 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(c, c, radius, Math.min(from, to), Math.max(from, to));
        ctx.stroke();
        const steps = 9;
        for (let i = 0; i <= steps; i++) {
            const a = from + ((to - from) * i) / steps;
            const size = 1 - (i / steps) * 0.35;
            for (const side of [-1, 1]) {
                const r = radius + side * 13 * k;
                const x = c + Math.cos(a) * r;
                const y = c + Math.sin(a) * r;
                ctx.save();
                ctx.translate(x, y);
                // Leaves point along the branch, away from its root, splayed outwards.
                ctx.rotate(a + (dir === 1 ? Math.PI / 2 : -Math.PI / 2) + side * dir * 0.38);
                ctx.fillStyle = gray(0.78);
                ctx.beginPath();
                ctx.ellipse(0, 0, 27 * k * size, 9 * k * size, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    };
    branch(1);
    branch(-1);
    ctx.fillStyle = gray(0.85);
    star(ctx, c, c + radius, 5, 17 * k, 7 * k);
}

function drawHeads(ctx: CanvasRenderingContext2D, size: number, label: string, family: string) {
    const c = size / 2;
    const k = size / 1024;
    drawBorder(ctx, c, k);

    ctx.fillStyle = gray(0.82);
    ctx.font = `800 ${58 * k}px ${family}`;
    arcText(ctx, BRAND, c, c, 384 * k, -Math.PI / 2, 14 * k);

    // Three small stars above the value.
    ctx.fillStyle = gray(0.8);
    for (const dx of [-56, 0, 56]) star(ctx, c + dx * k, c - 150 * k, 5, (dx === 0 ? 17 : 12) * k, (dx === 0 ? 7 : 5) * k);

    // The face's name, struck large in the middle.
    ctx.fillStyle = gray(1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitFont(ctx, label, 800, 178 * k, 560 * k, family);
    ctx.fillText(label, c, c + 6 * k);

    // Rule with a diamond under the value.
    ctx.strokeStyle = gray(0.7);
    ctx.lineWidth = 5 * k;
    ctx.beginPath();
    ctx.moveTo(c - 190 * k, c + 128 * k);
    ctx.lineTo(c - 26 * k, c + 128 * k);
    ctx.moveTo(c + 26 * k, c + 128 * k);
    ctx.lineTo(c + 190 * k, c + 128 * k);
    ctx.stroke();
    ctx.fillStyle = gray(0.85);
    ctx.beginPath();
    ctx.moveTo(c, c + 112 * k);
    ctx.lineTo(c + 15 * k, c + 128 * k);
    ctx.lineTo(c, c + 144 * k);
    ctx.lineTo(c - 15 * k, c + 128 * k);
    ctx.closePath();
    ctx.fill();

    drawLaurel(ctx, c, k, 372 * k);
}

function drawTails(ctx: CanvasRenderingContext2D, size: number, label: string, family: string) {
    const c = size / 2;
    const k = size / 1024;
    drawBorder(ctx, c, k);

    // Sunburst.
    const rays = 36;
    for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const long = i % 2 === 0;
        const r0 = 190 * k;
        const r1 = (long ? 425 : 372) * k;
        const half = (long ? 0.034 : 0.026) * Math.PI;
        ctx.fillStyle = gray(long ? 0.42 : 0.32);
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a - half) * r0, c + Math.sin(a - half) * r0);
        ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
        ctx.lineTo(c + Math.cos(a + half) * r0, c + Math.sin(a + half) * r0);
        ctx.closePath();
        ctx.fill();
    }

    // Plaques above and below clear the rays for lettering.
    const plaque = (y: number, w: number, h: number) => {
        ctx.fillStyle = gray(0);
        ctx.beginPath();
        ctx.roundRect(c - w / 2, y - h / 2, w, h, h / 2);
        ctx.fill();
        ctx.strokeStyle = gray(0.55);
        ctx.lineWidth = 4 * k;
        ctx.stroke();
    };
    plaque(c - 300 * k, 380 * k, 84 * k);
    plaque(c + 300 * k, 470 * k, 118 * k);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = gray(0.82);
    ctx.font = `800 ${46 * k}px ${family}`;
    // Letter-spaced brand line.
    const spaced = [...BRAND].join(" ");
    fitFont(ctx, spaced, 800, 46 * k, 330 * k, family);
    ctx.fillText(spaced, c, c - 298 * k);

    ctx.fillStyle = gray(1);
    fitFont(ctx, label, 800, 88 * k, 410 * k, family);
    ctx.fillText(label, c, c + 304 * k);

    // Medallion with an eight-point star.
    ctx.fillStyle = gray(0.6);
    ctx.beginPath();
    ctx.arc(c, c, 172 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gray(0.22);
    ctx.beginPath();
    ctx.arc(c, c, 150 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gray(0.95);
    star(ctx, c, c, 8, 128 * k, 84 * k, -Math.PI / 2);
    ctx.fillStyle = gray(0.55);
    ctx.beginPath();
    ctx.arc(c, c, 56 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gray(1);
    star(ctx, c, c, 5, 40 * k, 17 * k);
}

function boxBlur(src: Float32Array, size: number, radius: number, passes: number): Float32Array {
    const a = new Float32Array(src);
    const b = new Float32Array(src.length);
    const win = radius * 2 + 1;
    for (let p = 0; p < passes; p++) {
        // Horizontal.
        for (let y = 0; y < size; y++) {
            const row = y * size;
            let sum = 0;
            for (let x = -radius; x <= radius; x++) sum += a[row + Math.min(size - 1, Math.max(0, x))];
            for (let x = 0; x < size; x++) {
                b[row + x] = sum / win;
                sum += a[row + Math.min(size - 1, x + radius + 1)] - a[row + Math.max(0, x - radius)];
            }
        }
        // Vertical.
        for (let x = 0; x < size; x++) {
            let sum = 0;
            for (let y = -radius; y <= radius; y++) sum += b[Math.min(size - 1, Math.max(0, y)) * size + x];
            for (let y = 0; y < size; y++) {
                a[y * size + x] = sum / win;
                sum += b[Math.min(size - 1, y + radius + 1) * size + x] - b[Math.max(0, y - radius) * size + x];
            }
        }
    }
    return a;
}

function makeCanvas(size: number) {
    const cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size;
    return cv;
}

export function buildFace(kind: FaceKind, label: string, family: string, size = 1024): FaceCanvases {
    const heightCv = makeCanvas(size);
    const hctx = heightCv.getContext("2d", { willReadFrequently: true });
    if (!hctx) throw new Error("2d canvas unavailable");
    hctx.fillStyle = "#000";
    hctx.fillRect(0, 0, size, size);
    if (kind === "heads") drawHeads(hctx, size, label, family);
    else drawTails(hctx, size, label, family);

    const raw = hctx.getImageData(0, 0, size, size).data;
    const n = size * size;
    const h0 = new Float32Array(n);
    for (let i = 0; i < n; i++) h0[i] = raw[i * 4] / 255;

    const k = size / 1024;
    const h = boxBlur(h0, size, Math.max(1, Math.round(2 * k)), 3);
    const wide = boxBlur(h0, size, Math.max(2, Math.round(9 * k)), 2);

    const tint = makeCanvas(size);
    const normal = makeCanvas(size);
    const rough = makeCanvas(size);
    const tctx = tint.getContext("2d")!;
    const nctx = normal.getContext("2d")!;
    const rctx = rough.getContext("2d")!;
    const tImg = tctx.createImageData(size, size);
    const nImg = nctx.createImageData(size, size);
    const rImg = rctx.createImageData(size, size);
    const td = tImg.data;
    const nd = nImg.data;
    const rd = rImg.data;

    // Relief steepness in texels. Tuned for 1024px; scales with size.
    const strength = 7 * k;
    const c = size / 2;
    for (let y = 0; y < size; y++) {
        const yu = Math.max(0, y - 1) * size;
        const yd = Math.min(size - 1, y + 1) * size;
        for (let x = 0; x < size; x++) {
            const i = y * size + x;
            const xl = Math.max(0, x - 1);
            const xr = Math.min(size - 1, x + 1);
            const dx = (h[y * size + xr] - h[y * size + xl]) * 0.5;
            // Canvas Y runs down, texture V runs up.
            const dv = (h[yu + x] - h[yd + x]) * 0.5;
            let nx = -dx * strength;
            let ny = -dv * strength;
            let nz = 1;
            const len = Math.hypot(nx, ny, nz);
            nx /= len;
            ny /= len;
            nz /= len;
            const o = i * 4;
            nd[o] = (nx * 0.5 + 0.5) * 255;
            nd[o + 1] = (ny * 0.5 + 0.5) * 255;
            nd[o + 2] = (nz * 0.5 + 0.5) * 255;
            nd[o + 3] = 255;

            const hv = h[i];
            const grain = (Math.random() - 0.5) * 0.05;
            // Recesses next to relief stay a touch darker, like toned metal.
            const cavity = Math.max(0, wide[i] - hv) * 0.9;
            // Faint concentric polish lines on the field.
            const r = Math.hypot(x - c, y - c) / k;
            const lathe = Math.sin(r * 1.7) * 0.012;
            const t = Math.max(0, Math.min(1, 0.8 + hv * 0.2 - cavity + grain * 0.4 + lathe));
            td[o] = td[o + 1] = td[o + 2] = t * 255;
            td[o + 3] = 255;

            const frosted = Math.min(1, Math.max(0, (hv - 0.25) / 0.35));
            const rv = Math.max(0.05, Math.min(1, 0.2 + frosted * 0.24 + grain + lathe * 2));
            rd[o] = rd[o + 1] = rd[o + 2] = rv * 255;
            rd[o + 3] = 255;
        }
    }
    tctx.putImageData(tImg, 0, 0);
    nctx.putImageData(nImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    return { tint, normal, rough };
}

/** One reed of the milled edge as a normal map; repeated around the rim. */
export function buildReedNormal(): HTMLCanvasElement {
    const w = 32;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = 4;
    const ctx = cv.getContext("2d")!;
    const img = ctx.createImageData(w, 4);
    for (let x = 0; x < w; x++) {
        const s = (x + 0.5) / w;
        const slope = Math.sin(s * Math.PI * 2) * 0.9;
        const len = Math.hypot(slope, 1);
        for (let y = 0; y < 4; y++) {
            const o = (y * w + x) * 4;
            img.data[o] = ((slope / len) * 0.5 + 0.5) * 255;
            img.data[o + 1] = 128;
            img.data[o + 2] = ((1 / len) * 0.5 + 0.5) * 255;
            img.data[o + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
}

/** Soft radial blob used for the coin's shadows. */
export function buildBlob(rgb: string, size = 256): HTMLCanvasElement {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.45, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return cv;
}

/** Thin soft ring for the landing highlight. */
export function buildRing(rgb: string, size = 512): HTMLCanvasElement {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.72, `rgba(${rgb},0)`);
    g.addColorStop(0.86, `rgba(${rgb},1)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return cv;
}
