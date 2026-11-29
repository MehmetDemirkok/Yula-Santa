/**
 * 3D dice table: three.js rendering + cannon-es physics.
 *
 * A roll is simulated headlessly first (a few hundred fixed steps take a few
 * milliseconds), validated (no cocked or stacked dice), then played back frame
 * by frame. Before playback each die's faces are turned so the value chosen by
 * the caller lands on top (see lib/dice/diceMath.ts). Rendering is on demand:
 * nothing runs while the table is still.
 *
 * Loaded with a dynamic import from DiceStage so three.js stays out of the
 * page's first JS chunk.
 */

import * as THREE from "three";
import * as CANNON from "cannon-es";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BOX_FACE_VALUES, faceRotationFor, pipLayout, topValue, type DieValue, type Mat3 } from "@/lib/dice/diceMath";
import type { ImpactKind } from "./diceAudio";

export type DiceStyle = "classic" | "casino" | "ivory";

export type DiceEngineOptions = {
    reducedMotion: boolean;
    onImpact?: (kind: ImpactKind, strength: number) => void;
};

const DIE = 1.5;
const HALF = DIE / 2;
const RAIL = 0.72;
const RAIL_H = 0.55;
const STEP = 1 / 60;
const MAX_FRAMES = 60 * 7;

type StyleDef = {
    body: string;
    bodyEdge: string;
    pip: string;
    pipOne?: string;
    radius: number;
    spread: number;
    pipR: number;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    sheen?: number;
};

const STYLE_DEFS: Record<DiceStyle, StyleDef> = {
    classic: {
        body: "#fbfaf7",
        bodyEdge: "#eceae4",
        pip: "#111827",
        radius: 0.16,
        spread: 0.9,
        pipR: 0.082,
        roughness: 0.32,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
    },
    casino: {
        body: "#b3121f",
        bodyEdge: "#8f0e19",
        pip: "#fdfcf8",
        radius: 0.07,
        spread: 0.96,
        pipR: 0.078,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
    },
    ivory: {
        body: "#f1e6cc",
        bodyEdge: "#e2d2ae",
        pip: "#1f1a16",
        pipOne: "#a3121f",
        radius: 0.2,
        spread: 0.86,
        pipR: 0.08,
        roughness: 0.5,
        clearcoat: 0.2,
        clearcoatRoughness: 0.4,
        sheen: 0.3,
    },
};

type Die = {
    mesh: THREE.Mesh;
    blob: THREE.Mesh;
    /** Physics body orientation/position (what was simulated). */
    bodyQuat: THREE.Quaternion;
    /** Constant face turn applied on top of the body orientation. */
    faceQuat: THREE.Quaternion;
    pop: { start: number; delay: number; from: number } | null;
};

type Recording = {
    frames: Float32Array[]; // per die, 7 floats per frame
    length: number;
    impacts: { frame: number; kind: ImpactKind; strength: number }[];
};

function matToQuat(m: Mat3): THREE.Quaternion {
    const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    return new THREE.Quaternion().setFromRotationMatrix(m4);
}

function rand(min: number, max: number) {
    return min + Math.random() * (max - min);
}

function makeCanvas(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("2d canvas unavailable");
    return { c, ctx };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function roundedRectShape(w: number, h: number, r: number) {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

function roundedRectPath(w: number, h: number, r: number) {
    const p = new THREE.Path();
    const x = -w / 2;
    const y = -h / 2;
    p.moveTo(x + r, y);
    p.lineTo(x + w - r, y);
    p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r);
    p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h);
    p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r);
    p.quadraticCurveTo(x, y, x + r, y);
    return p;
}

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */

function faceTextures(value: number, def: StyleDef) {
    const S = 512;
    const color = makeCanvas(S, S);
    const bump = makeCanvas(S, S);
    const ctx = color.ctx;
    const b = bump.ctx;

    // Body: flat colour with a very soft tonal falloff toward the edges.
    const g = ctx.createRadialGradient(S * 0.45, S * 0.4, S * 0.05, S / 2, S / 2, S * 0.75);
    g.addColorStop(0, def.body);
    g.addColorStop(1, def.bodyEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    b.fillStyle = "#fff";
    b.fillRect(0, 0, S, S);

    const r = def.pipR * S;
    for (const [px, py] of pipLayout(value)) {
        const x = (0.5 + (px - 0.5) * def.spread) * S;
        const y = (0.5 + (py - 0.5) * def.spread) * S;
        const pipColor = value === 1 && def.pipOne ? def.pipOne : def.pip;
        const big = value === 1 ? 1.35 : 1;
        const rr = r * big;

        // Engraved pip: paint, then an inner shadow on the upper-left lip and a
        // faint highlight on the lower-right, as light falls into a cup.
        ctx.fillStyle = pipColor;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fill();

        const inner = ctx.createRadialGradient(x + rr * 0.25, y + rr * 0.3, rr * 0.2, x, y, rr);
        inner.addColorStop(0, "rgba(255,255,255,0.10)");
        inner.addColorStop(0.7, "rgba(0,0,0,0)");
        inner.addColorStop(1, "rgba(0,0,0,0.35)");
        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(0,0,0,0.18)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, rr + 1, 0, Math.PI * 2);
        ctx.stroke();

        const cup = b.createRadialGradient(x, y, 0, x, y, rr * 1.05);
        cup.addColorStop(0, "#000");
        cup.addColorStop(0.75, "#303030");
        cup.addColorStop(1, "#fff");
        b.fillStyle = cup;
        b.beginPath();
        b.arc(x, y, rr * 1.05, 0, Math.PI * 2);
        b.fill();
    }

    const map = new THREE.CanvasTexture(color.c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const bumpMap = new THREE.CanvasTexture(bump.c);
    bumpMap.anisotropy = 4;
    return { map, bumpMap };
}

function feltTexture(w: number, d: number) {
    const PX = 96; // pixels per world unit
    const W = Math.round(w * PX);
    const H = Math.round(d * PX);
    const { c, ctx } = makeCanvas(W, H);

    const g = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.05, W / 2, H / 2, Math.max(W, H) * 0.62);
    g.addColorStop(0, "#26375e");
    g.addColorStop(0.55, "#1b2949");
    g.addColorStop(1, "#111a30");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Felt fibres.
    const img = ctx.getImageData(0, 0, W, H);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 14;
        data[i] += n;
        data[i + 1] += n;
        data[i + 2] += n * 1.2;
    }
    ctx.putImageData(img, 0, 0);

    // Thin gold inlay line, like a printed playing field.
    const inset = 0.42 * PX;
    ctx.strokeStyle = "rgba(214,178,110,0.55)";
    ctx.lineWidth = 0.028 * PX;
    roundRectPath(ctx, inset, inset, W - inset * 2, H - inset * 2, 0.35 * PX);
    ctx.stroke();
    ctx.strokeStyle = "rgba(214,178,110,0.22)";
    ctx.lineWidth = 0.012 * PX;
    const inset2 = inset + 0.12 * PX;
    roundRectPath(ctx, inset2, inset2, W - inset2 * 2, H - inset2 * 2, 0.25 * PX);
    ctx.stroke();

    // Wordmark at the far side, letter-spaced by hand for wide support.
    const text = "YULASANTA";
    const size = 0.26 * PX;
    ctx.font = `700 ${size}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
    ctx.fillStyle = "rgba(214,178,110,0.32)";
    ctx.textBaseline = "middle";
    const spacing = size * 0.55;
    const widths = [...text].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b2) => a + b2, 0) + spacing * (text.length - 1);
    let x = W / 2 - total / 2;
    const y = inset + 0.5 * PX;
    [...text].forEach((ch, i) => {
        ctx.fillText(ch, x, y);
        x += widths[i] + spacing;
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function blobTexture() {
    const S = 128;
    const { c, ctx } = makeCanvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(0.45, "rgba(0,0,0,0.3)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export class DiceEngine {
    private container: HTMLElement;
    private opts: DiceEngineOptions;
    private renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    private cameraBase = new THREE.Vector3();
    private target = new THREE.Vector3(0, 0, 0.2);
    private pmrem: THREE.PMREMGenerator;
    private envTex: THREE.Texture;
    private table = new THREE.Group();
    private tableW = 12;
    private tableD = 8;
    private dice: Die[] = [];
    private style: DiceStyle = "classic";
    private styleCache = new Map<DiceStyle, { geo: THREE.BufferGeometry; mats: THREE.Material[]; textures: THREE.Texture[] }>();
    private blobTex = blobTexture();
    private blobMat: THREE.MeshBasicMaterial;
    private raf = 0;
    private playback: {
        rec: Recording;
        start: number;
        fired: number;
        resolve: (values: number[]) => void;
    } | null = null;
    private nudge = { start: 0, amp: 0 };
    private disposed = false;

    constructor(container: HTMLElement, opts: DiceEngineOptions) {
        this.container = container;
        this.opts = opts;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 1.0;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.setAttribute("aria-hidden", "true");
        container.appendChild(renderer.domElement);
        this.renderer = renderer;

        this.pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        this.envTex = this.pmrem.fromScene(room, 0.04).texture;
        room.dispose?.();
        this.scene.environment = this.envTex;
        this.scene.environmentIntensity = 0.42;

        this.blobMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false });

        this.setupLights();
        this.scene.add(this.table);
        this.resize();
    }

    /* ---------------- scene setup ---------------- */

    private setupLights() {
        const hemi = new THREE.HemisphereLight(0xdfe7ff, 0x0b1020, 0.55);
        this.scene.add(hemi);

        const key = new THREE.SpotLight(0xfff3e2, 3.1, 0, Math.PI / 4.2, 0.75, 0);
        key.position.set(-2.5, 16, 6);
        key.target.position.set(0, 0, 0);
        key.castShadow = true;
        const small = Math.min(window.innerWidth, window.innerHeight) < 700;
        key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
        key.shadow.camera.near = 6;
        key.shadow.camera.far = 30;
        key.shadow.bias = -0.0005;
        key.shadow.normalBias = 0.02;
        key.shadow.radius = 5;
        this.scene.add(key, key.target);

        const fill = new THREE.DirectionalLight(0xc9d6ff, 0.35);
        fill.position.set(8, 6, 4);
        this.scene.add(fill);

        const rim = new THREE.DirectionalLight(0xffe2b8, 0.55);
        rim.position.set(-4, 5, -10);
        this.scene.add(rim);
    }

    private buildTable() {
        this.table.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
                m.geometry.dispose();
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => {
                    (mat as THREE.MeshStandardMaterial).map?.dispose();
                    mat.dispose();
                });
            }
        });
        this.table.clear();

        const W = this.tableW;
        const D = this.tableD;

        // Felt
        const felt = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.4, D + 0.4),
            new THREE.MeshStandardMaterial({ map: feltTexture(W + 0.4, D + 0.4), roughness: 0.96, metalness: 0 })
        );
        felt.rotation.x = -Math.PI / 2;
        felt.receiveShadow = true;
        this.table.add(felt);

        // Padded rail: rounded frame extruded upward.
        const outerW = W + RAIL * 2;
        const outerD = D + RAIL * 2;
        const railShape = roundedRectShape(outerW, outerD, 0.75);
        railShape.holes.push(roundedRectPath(W, D, 0.3));
        const bevel = 0.2;
        const railGeo = new THREE.ExtrudeGeometry(railShape, {
            depth: RAIL_H - bevel * 2,
            bevelEnabled: true,
            bevelThickness: bevel,
            bevelSize: bevel * 0.9,
            bevelSegments: 5,
            curveSegments: 18,
        });
        railGeo.rotateX(-Math.PI / 2);
        railGeo.translate(0, bevel - 0.12, 0);
        const rail = new THREE.Mesh(
            railGeo,
            new THREE.MeshPhysicalMaterial({
                color: 0x0d1324,
                roughness: 0.55,
                envMapIntensity: 0.35,
                metalness: 0,
                clearcoat: 0.18,
                clearcoatRoughness: 0.5,
            })
        );
        rail.castShadow = true;
        rail.receiveShadow = true;
        this.table.add(rail);

        // Gold trim where the felt meets the rail.
        const trimShape = roundedRectShape(W + 0.16, D + 0.16, 0.38);
        trimShape.holes.push(roundedRectPath(W + 0.02, D + 0.02, 0.31));
        const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 0.05, bevelEnabled: false, curveSegments: 18 });
        trimGeo.rotateX(-Math.PI / 2);
        const trim = new THREE.Mesh(
            trimGeo,
            new THREE.MeshStandardMaterial({ color: 0xd4b06a, metalness: 1, roughness: 0.28 })
        );
        trim.position.y = 0.005;
        this.table.add(trim);

        // Soft contact shadow under the whole table so it sits on the stage.
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(outerW * 1.25, outerD * 1.35),
            new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.9 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.14;
        this.table.add(ground);
    }

    private fitCamera() {
        const aspect = this.camera.aspect;
        // Portrait screens look more from above so the table fills the frame.
        const elevation = aspect < 1 ? THREE.MathUtils.degToRad(66) : aspect < 1.4 ? THREE.MathUtils.degToRad(60) : THREE.MathUtils.degToRad(55);
        const dir = new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation));
        const hw = this.tableW / 2 + RAIL;
        const hd = this.tableD / 2 + RAIL;
        const corners = [
            [-hw, 0, -hd],
            [hw, 0, -hd],
            [-hw, 0, hd],
            [hw, 0, hd],
            [-hw, RAIL_H, hd],
            [hw, RAIL_H, hd],
            [-hw, RAIL_H, -hd],
            [hw, RAIL_H, -hd],
        ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
        const margin = aspect < 1 ? 0.985 : 0.94;
        const fits = (dist: number) => {
            this.camera.position.copy(this.target).addScaledVector(dir, dist);
            this.camera.lookAt(this.target);
            this.camera.updateMatrixWorld();
            this.camera.updateProjectionMatrix();
            const v = new THREE.Vector3();
            return corners.every((c) => {
                v.copy(c).project(this.camera);
                return Math.abs(v.x) <= margin && Math.abs(v.y) <= margin;
            });
        };
        let lo = 4;
        let hi = 120;
        for (let i = 0; i < 30; i++) {
            const mid = (lo + hi) / 2;
            if (fits(mid)) hi = mid;
            else lo = mid;
        }
        fits(hi);
        this.cameraBase.copy(this.camera.position);
    }

    resize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (!w || !h) return;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;

        const aspect = w / h;
        const D = aspect < 1.15 ? 7.2 : 6.8;
        const W = THREE.MathUtils.clamp(Math.round(D * aspect * 0.98 * 2) / 2, 7, 11);
        if (W !== this.tableW || D !== this.tableD || this.table.children.length === 0) {
            this.tableW = W;
            this.tableD = D;
            this.buildTable();
            if (this.dice.length && !this.playback) this.layoutDice(this.currentValues(), false);
        }
        this.fitCamera();
        this.requestFrame();
    }

    /* ---------------- dice ---------------- */

    private styleAssets(style: DiceStyle) {
        let entry = this.styleCache.get(style);
        if (entry) return entry;
        const def = STYLE_DEFS[style];
        const geo = new RoundedBoxGeometry(DIE, DIE, DIE, 5, def.radius * DIE);
        const textures: THREE.Texture[] = [];
        const mats = BOX_FACE_VALUES.map((v) => {
            const { map, bumpMap } = faceTextures(v, def);
            textures.push(map, bumpMap);
            return new THREE.MeshPhysicalMaterial({
                map,
                bumpMap,
                bumpScale: 2.2,
                roughness: def.roughness,
                metalness: 0,
                clearcoat: def.clearcoat,
                clearcoatRoughness: def.clearcoatRoughness,
                sheen: def.sheen ?? 0,
                sheenColor: new THREE.Color(0xfff4dc),
            });
        });
        entry = { geo, mats, textures };
        this.styleCache.set(style, entry);
        return entry;
    }

    /** Values currently facing up (read from the meshes). */
    currentValues(): number[] {
        const up = new THREE.Vector3();
        const inv = new THREE.Quaternion();
        return this.dice.map((d) => {
            inv.copy(d.mesh.quaternion).invert();
            up.set(0, 1, 0).applyQuaternion(inv);
            return topValue([up.x, up.y, up.z]).value;
        });
    }

    private restLayout(count: number) {
        const spacing = Math.min(DIE * 1.75, (this.tableW - DIE * 2) / Math.max(1, count - 1));
        const offset = ((count - 1) * spacing) / 2;
        return Array.from({ length: count }, (_, i) => new THREE.Vector3(i * spacing - offset, HALF, 0.25 + (i % 2 ? -0.35 : 0.2) * (count > 1 ? 1 : 0)));
    }

    private layoutDice(values: number[], pop: boolean) {
        const positions = this.restLayout(this.dice.length);
        const now = performance.now();
        this.dice.forEach((d, i) => {
            d.mesh.position.copy(positions[i]);
            d.bodyQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(-0.45, 0.45));
            const v = (values[i] ?? 1 + Math.floor(Math.random() * 6)) as DieValue;
            d.faceQuat.copy(matToQuat(faceRotationFor(v, [0, 1, 0], Math.floor(Math.random() * 4))));
            d.mesh.quaternion.copy(d.bodyQuat).multiply(d.faceQuat);
            d.pop = pop && !this.opts.reducedMotion ? { start: now, delay: i * 70, from: 0.001 } : null;
            if (d.pop) d.mesh.scale.setScalar(0.001);
            else d.mesh.scale.setScalar(1);
            this.syncBlob(d);
        });
        this.requestFrame();
    }

    /** Create or restyle the dice. `values` keeps faces stable across changes. */
    setDice(count: number, style: DiceStyle, values?: number[]) {
        const prevValues = values ?? this.currentValues();
        const countChanged = count !== this.dice.length;
        const styleChanged = style !== this.style;
        this.style = style;
        const assets = this.styleAssets(style);

        if (countChanged) {
            this.dice.forEach((d) => {
                this.scene.remove(d.mesh, d.blob);
                d.blob.geometry.dispose();
            });
            this.dice = Array.from({ length: count }, () => {
                const mesh = new THREE.Mesh(assets.geo, assets.mats);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                const blob = new THREE.Mesh(new THREE.PlaneGeometry(DIE * 1.9, DIE * 1.9), this.blobMat);
                blob.rotation.x = -Math.PI / 2;
                blob.renderOrder = 1;
                this.scene.add(mesh, blob);
                return { mesh, blob, bodyQuat: new THREE.Quaternion(), faceQuat: new THREE.Quaternion(), pop: null };
            });
            this.layoutDice(prevValues, true);
            return;
        }

        if (styleChanged) {
            const now = performance.now();
            this.dice.forEach((d, i) => {
                d.mesh.geometry = assets.geo;
                d.mesh.material = assets.mats;
                if (!this.opts.reducedMotion) d.pop = { start: now, delay: i * 50, from: 0.86 };
            });
            this.requestFrame();
        }
    }

    private syncBlob(d: Die) {
        const h = Math.max(0, d.mesh.position.y - HALF);
        d.blob.position.set(d.mesh.position.x, 0.012, d.mesh.position.z);
        // The blob spreads as the die rises; it disappears while popping in.
        d.blob.scale.setScalar((1 + h * 0.12) * d.mesh.scale.x);
        d.blob.visible = d.mesh.scale.x > 0.05;
    }

    /* ---------------- simulation ---------------- */

    private simulate(count: number, gentle: boolean): { rec: Recording; ok: boolean } {
        const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -62, 0) });
        world.allowSleep = true;
        (world.solver as CANNON.GSSolver).iterations = 14;

        const feltMat = new CANNON.Material("felt");
        const railMat = new CANNON.Material("rail");
        const dieMat = new CANNON.Material("die");
        world.addContactMaterial(new CANNON.ContactMaterial(feltMat, dieMat, { friction: 0.32, restitution: 0.3 }));
        world.addContactMaterial(new CANNON.ContactMaterial(railMat, dieMat, { friction: 0.05, restitution: 0.55 }));
        world.addContactMaterial(new CANNON.ContactMaterial(dieMat, dieMat, { friction: 0.08, restitution: 0.45 }));

        const ground = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), material: feltMat });
        ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        world.addBody(ground);

        // Walls sit at the inner face of the padded rail (its bevel bulges inward).
        const W = this.tableW / 2 - 0.2;
        const D = this.tableD / 2 - 0.2;
        const walls: CANNON.Body[] = [];
        (
            [
                [[W, 0, 0], [0, -Math.PI / 2, 0]],
                [[-W, 0, 0], [0, Math.PI / 2, 0]],
                [[0, 0, D], [0, Math.PI, 0]],
                [[0, 0, -D], [0, 0, 0]],
            ] as [[number, number, number], [number, number, number]][]
        ).forEach(([p, r]) => {
            const wall = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), material: railMat });
            wall.position.set(...p);
            wall.quaternion.setFromEuler(...r);
            world.addBody(wall);
            walls.push(wall);
        });

        const rec: Recording = { frames: [], length: 0, impacts: [] };
        let frame = 0;
        const lastImpact = new Map<number, number>();

        // Throw from the near side (the player's hand), from the left or right.
        const side = Math.random() < 0.5 ? -1 : 1;
        const power = gentle ? 0.55 : 1;
        const bodies = Array.from({ length: count }, (_, i) => {
            const body = new CANNON.Body({
                mass: 1,
                shape: new CANNON.Box(new CANNON.Vec3(HALF, HALF, HALF)),
                material: dieMat,
                allowSleep: true,
                sleepSpeedLimit: 0.18,
                sleepTimeLimit: 0.22,
                linearDamping: 0.08,
                angularDamping: 0.12,
            });
            const lane = (i - (count - 1) / 2) * (DIE * 1.25);
            body.position.set(
                side * (W - DIE * 1.6) * rand(0.45, 0.8) + lane * 0.6,
                rand(3.2, 4.6) + i * 0.35,
                D - DIE * rand(1.1, 1.6)
            );
            body.quaternion.setFromEuler(rand(0, Math.PI * 2), rand(0, Math.PI * 2), rand(0, Math.PI * 2));
            body.velocity.set(-side * rand(2.5, 5.5) * power, rand(1, 3), -rand(3.5, 7) * power);
            body.angularVelocity.set(rand(-22, 22) * power, rand(-14, 14) * power, rand(-22, 22) * power);
            body.addEventListener("collide", (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
                const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
                if (v < 1.2) return;
                const key = body.id * 1000 + e.body.id;
                const last = lastImpact.get(key) ?? -99;
                if (frame - last < 4) return;
                lastImpact.set(key, frame);
                const kind: ImpactKind = e.body === ground ? "table" : walls.includes(e.body) ? "rail" : "die";
                // Die-die contacts are reported by both bodies: keep one.
                if (kind === "die" && e.body.id < body.id) return;
                rec.impacts.push({ frame, kind, strength: Math.min(1, v / 14) });
            });
            world.addBody(body);
            rec.frames.push(new Float32Array(MAX_FRAMES * 7));
            return body;
        });

        const write = () => {
            bodies.forEach((b, i) => {
                const o = frame * 7;
                const f = rec.frames[i];
                f[o] = b.position.x;
                f[o + 1] = b.position.y;
                f[o + 2] = b.position.z;
                f[o + 3] = b.quaternion.x;
                f[o + 4] = b.quaternion.y;
                f[o + 5] = b.quaternion.z;
                f[o + 6] = b.quaternion.w;
            });
        };

        let asleep = false;
        for (frame = 0; frame < MAX_FRAMES; frame++) {
            write();
            if (frame > 20 && bodies.every((b) => b.sleepState === CANNON.Body.SLEEPING)) {
                asleep = true;
                frame++;
                break;
            }
            world.step(STEP);
        }
        rec.length = frame;

        // Validate the landing: flat, on the felt, not on top of another die.
        const up = new CANNON.Vec3();
        const inv = new CANNON.Quaternion();
        const ok =
            asleep &&
            bodies.every((b) => {
                b.quaternion.conjugate(inv);
                inv.vmult(new CANNON.Vec3(0, 1, 0), up);
                const { alignment } = topValue([up.x, up.y, up.z]);
                return (
                    alignment > 0.975 &&
                    b.position.y < HALF + 0.12 &&
                    Math.abs(b.position.x) < W - HALF * 0.9 &&
                    Math.abs(b.position.z) < D - HALF * 0.9
                );
            });

        return { rec, ok };
    }

    /** Lower is better: distance of the dice from the centre, scaled to the table. */
    private spreadScore(rec: Recording) {
        const o = (rec.length - 1) * 7;
        let worst = 0;
        for (const f of rec.frames) {
            const nx = f[o] / (this.tableW / 2);
            const nz = f[o + 2] / (this.tableD / 2);
            worst = Math.max(worst, Math.hypot(nx * 0.8, nz));
        }
        return worst + rec.length / 600;
    }

    /** Blend the last frames so every die finishes perfectly flat on the felt. */
    private settleRecording(rec: Recording) {
        const last = rec.length - 1;
        const blend = Math.min(14, last);
        const q = new THREE.Quaternion();
        const fixed = new THREE.Quaternion();
        const up = new THREE.Vector3();
        const target = new THREE.Vector3(0, 1, 0);
        rec.frames.forEach((f) => {
            const o = last * 7;
            q.set(f[o + 3], f[o + 4], f[o + 5], f[o + 6]);
            // Which local axis points up, and the minimal turn to make it exact.
            up.set(0, 1, 0).applyQuaternion(q.clone().invert());
            const worldAxis = snapAxis(up).applyQuaternion(q).normalize();
            const corr = new THREE.Quaternion().setFromUnitVectors(worldAxis, target);
            fixed.copy(corr).multiply(q).normalize();
            const yFinal = HALF;
            const yLast = f[o + 1];
            for (let k = 0; k <= blend; k++) {
                const fi = last - blend + k;
                const t = blend === 0 ? 1 : k / blend;
                const e = t * t * (3 - 2 * t);
                const oo = fi * 7;
                q.set(f[oo + 3], f[oo + 4], f[oo + 5], f[oo + 6]);
                const corrected = q.clone().slerp(fixed, e);
                f[oo + 3] = corrected.x;
                f[oo + 4] = corrected.y;
                f[oo + 5] = corrected.z;
                f[oo + 6] = corrected.w;
                f[oo + 1] += (yFinal - yLast) * e;
            }
        });
    }

    /**
     * Throw the dice so they land showing `values` (picked by the caller with a
     * secure RNG). Resolves with the values read back from the meshes.
     */
    roll(values: number[]): Promise<number[]> {
        if (this.playback) return Promise.resolve(this.currentValues());
        const count = this.dice.length;

        // Simulate a few throws and keep the valid one that ends nearest the
        // middle of the felt (only the look is chosen; values are already set).
        let best: { rec: Recording; score: number } | null = null;
        let fallback: Recording | null = null;
        let valid = 0;
        for (let attempt = 0; attempt < 24 && valid < 6; attempt++) {
            const r = this.simulate(count, attempt >= 10);
            fallback = r.rec;
            if (!r.ok) continue;
            valid++;
            const score = this.spreadScore(r.rec);
            if (!best || score < best.score) best = { rec: r.rec, score };
            if (best.score < 0.62) break;
        }
        const rec = best?.rec ?? fallback!;
        this.settleRecording(rec);

        // Turn each die's faces so the chosen value ends on top.
        const lastQ = new THREE.Quaternion();
        const up = new THREE.Vector3();
        this.dice.forEach((d, i) => {
            const f = rec.frames[i];
            const o = (rec.length - 1) * 7;
            lastQ.set(f[o + 3], f[o + 4], f[o + 5], f[o + 6]);
            up.set(0, 1, 0).applyQuaternion(lastQ.invert());
            d.faceQuat.copy(matToQuat(faceRotationFor(values[i] as DieValue, [up.x, up.y, up.z], Math.floor(Math.random() * 4))));
            d.mesh.scale.setScalar(1);
            d.pop = null;
        });

        return new Promise((resolve) => {
            this.playback = { rec, start: performance.now(), fired: 0, resolve };
            if (this.opts.reducedMotion) {
                // Skip straight to the landing.
                this.playback.start = performance.now() - (rec.length / 60) * 1000 - 1;
            }
            this.requestFrame();
        });
    }

    get isRolling() {
        return this.playback !== null;
    }

    /** Screen positions (CSS px, relative to the container) just above each die. */
    dieScreenPositions(): { x: number; y: number }[] {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        const v = new THREE.Vector3();
        return this.dice.map((d) => {
            v.copy(d.mesh.position);
            v.y += DIE * 1.2;
            v.project(this.camera);
            return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
        });
    }

    /* ---------------- frame loop ---------------- */

    requestFrame() {
        if (this.raf || this.disposed) return;
        this.raf = requestAnimationFrame(this.tick);
    }

    private tick = () => {
        this.raf = 0;
        if (this.disposed) return;
        const now = performance.now();
        let active = false;

        if (this.playback) {
            const { rec } = this.playback;
            const fpos = Math.min(rec.length - 1, ((now - this.playback.start) / 1000) * 60);
            const i0 = Math.floor(fpos);
            const i1 = Math.min(rec.length - 1, i0 + 1);
            const t = fpos - i0;
            const q0 = new THREE.Quaternion();
            const q1 = new THREE.Quaternion();
            this.dice.forEach((d, i) => {
                const f = rec.frames[i];
                const a = i0 * 7;
                const b = i1 * 7;
                d.mesh.position.set(
                    f[a] + (f[b] - f[a]) * t,
                    f[a + 1] + (f[b + 1] - f[a + 1]) * t,
                    f[a + 2] + (f[b + 2] - f[a + 2]) * t
                );
                q0.set(f[a + 3], f[a + 4], f[a + 5], f[a + 6]);
                q1.set(f[b + 3], f[b + 4], f[b + 5], f[b + 6]);
                d.bodyQuat.copy(q0).slerp(q1, t);
                d.mesh.quaternion.copy(d.bodyQuat).multiply(d.faceQuat);
                this.syncBlob(d);
            });

            // Sounds and the camera nudge follow the recorded contacts.
            const skipFx = this.opts.reducedMotion;
            while (this.playback.fired < rec.impacts.length && rec.impacts[this.playback.fired].frame <= fpos) {
                const imp = rec.impacts[this.playback.fired++];
                if (skipFx) continue;
                this.opts.onImpact?.(imp.kind, imp.strength);
                if (imp.kind === "table" && imp.strength > 0.45 && now - this.nudge.start > 250) {
                    this.nudge = { start: now, amp: 0.06 * imp.strength };
                }
            }

            if (fpos >= rec.length - 1) {
                const done = this.playback;
                this.playback = null;
                done.resolve(this.currentValues());
            } else {
                active = true;
            }
        }

        for (const d of this.dice) {
            if (!d.pop) continue;
            const t = (now - d.pop.start - d.pop.delay) / 420;
            if (t >= 1) {
                d.mesh.scale.setScalar(1);
                d.pop = null;
            } else {
                const k = Math.max(0, t);
                const c1 = 1.70158;
                const c3 = c1 + 1;
                const e = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
                d.mesh.scale.setScalar(Math.max(0.001, d.pop.from + (1 - d.pop.from) * e));
                active = true;
            }
            this.syncBlob(d);
        }

        const nt = (now - this.nudge.start) / 260;
        if (nt < 1 && this.nudge.amp > 0) {
            const off = Math.sin(nt * Math.PI) * this.nudge.amp * (1 - nt);
            this.camera.position.copy(this.cameraBase);
            this.camera.position.y -= off;
            active = true;
        } else {
            this.camera.position.copy(this.cameraBase);
        }

        this.renderer.render(this.scene, this.camera);
        if (active) this.requestFrame();
    };

    dispose() {
        this.disposed = true;
        if (this.raf) cancelAnimationFrame(this.raf);
        this.playback = null;
        this.table.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
                m.geometry.dispose();
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => {
                    (mat as THREE.MeshStandardMaterial).map?.dispose();
                    mat.dispose();
                });
            }
        });
        this.dice.forEach((d) => d.blob.geometry.dispose());
        this.styleCache.forEach(({ geo, mats, textures }) => {
            geo.dispose();
            mats.forEach((m) => m.dispose());
            textures.forEach((t) => t.dispose());
        });
        this.blobMat.dispose();
        this.blobTex.dispose();
        this.envTex.dispose();
        this.pmrem.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }
}

function snapAxis(v: THREE.Vector3) {
    const ax = Math.abs(v.x);
    const ay = Math.abs(v.y);
    const az = Math.abs(v.z);
    if (ax >= ay && ax >= az) return new THREE.Vector3(Math.sign(v.x), 0, 0);
    if (ay >= az) return new THREE.Vector3(0, Math.sign(v.y), 0);
    return new THREE.Vector3(0, 0, Math.sign(v.z));
}
