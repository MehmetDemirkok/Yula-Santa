/**
 * Coin toss renderer (three.js). Loaded with a dynamic import so three.js
 * stays out of the first chunk.
 *
 * The result is never decided here: `flip(target)` is told which face must
 * end up on top and plans a toss that gets there. The motion is analytic
 * rather than a physics engine, so the coin always stays in frame and lands
 * on the chosen face, but every phase follows the physics of a real toss:
 *
 *  1. press   – the thumb tips the coin back a little,
 *  2. flight  – a ballistic arc with constant spin about a horizontal axis,
 *               plus a slow precession of that axis,
 *  3. bounce  – the leading rim strikes, the coin slaps flat and hops,
 *  4. rattle  – it settles like an Euler's disk: the tilt dies away while
 *               the contact point circles faster and faster,
 *  5. glint   – a light sweeps across the relief to mark the result.
 *
 * Rendering is on demand: frames are drawn only while something moves.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
    ballistic,
    faceAngle,
    faceFromNormalY,
    planEndAngle,
    restHeight,
    type CoinFace,
} from "@/lib/coin/coinMath";
import { buildBlob, buildFace, buildReedNormal, buildRing, type FaceCanvases } from "./coinFaces";

export type CoinStyle = "gold" | "silver";
/** `spin` carries the flight time in seconds; the others a strength in [0, 1]. */
export type CoinEvent = "flick" | "spin" | "land" | "rattle" | "settle";
export type FaceLabels = { heads: string; tails: string };

const R = 1;
const HALF = 0.08;
const FIELD = HALF - 0.014;
const FACE_R = 0.884;
const GRAVITY = 17;

const METAL: Record<CoinStyle, { face: string; rim: string; edge: string }> = {
    gold: { face: "#f0c76a", rim: "#f3cd74", edge: "#d9ab4c" },
    silver: { face: "#dfe3e8", rim: "#e6e9ed", edge: "#c3c9d1" },
};

type Options = {
    reducedMotion: boolean;
    style: CoinStyle;
    labels: FaceLabels;
    fontFamily: string;
    dark: boolean;
    onEvent: (event: CoinEvent, strength: number) => void;
};

type Pose = {
    x: number;
    z: number;
    y: number;
    /** Yaw about the vertical axis. */
    psi: number;
    /** Precession of the spin axis during flight. */
    beta: number;
    /** Flip angle about the spin axis: 0 heads up, π tails up. */
    theta: number;
    /** Lean while rattling, and the direction it leans towards. */
    tilt: number;
    tiltDir: number;
};

type Plan = {
    target: CoinFace;
    start: Pose;
    tPress: number;
    tFlight: number;
    tBounce: number;
    tRattle: number;
    pressTilt: number;
    v0: number;
    yStart: number;
    thetaEnd: number;
    landTilt: number;
    bounceTilt: number;
    hop: number;
    psiEnd: number;
    beta0: number;
    land: { x: number; z: number };
    slide: { x: number; z: number };
    resolve: (face: CoinFace) => void;
    fired: Set<string>;
    rattlePhase: number;
    nextTick: number;
};

const ease = {
    inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    outQuad: (t: number) => 1 - (1 - t) * (1 - t),
    outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function restPose(face: CoinFace): Pose {
    return { x: 0, z: 0, y: restHeight(0, R, HALF), psi: 0, beta: 0, theta: faceAngle(face), tilt: 0, tiltDir: 0 };
}

export class CoinEngine {
    private host: HTMLElement;
    private opts: Options;
    private renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    private pmrem: THREE.PMREMGenerator;
    private envRT: THREE.WebGLRenderTarget;
    private key: THREE.DirectionalLight;
    private coin = new THREE.Group();
    private faceTop: THREE.Mesh;
    private faceBottom: THREE.Mesh;
    private matTop: THREE.MeshStandardMaterial;
    private matBottom: THREE.MeshStandardMaterial;
    private matRim: THREE.MeshStandardMaterial;
    private matEdge: THREE.MeshStandardMaterial;
    private shadowSoft: THREE.Mesh;
    private shadowContact: THREE.Mesh;
    private ring: THREE.Mesh;
    private disposables: { dispose: () => void }[] = [];
    private faceTextures: THREE.Texture[] = [];

    private pose: Pose = restPose("heads");
    private plan: Plan | null = null;
    private planStart = 0;
    private raf = 0;
    private lastFrame = 0;
    private glintStart = -1;
    private camLook = new THREE.Vector3(0, 0.2, 0);
    private camDist = 0;
    private parallax = { x: 0, y: 0, tx: 0, ty: 0 };
    private baseDist = 8;
    private disposed = false;

    constructor(host: HTMLElement, opts: Options) {
        this.host = host;
        this.opts = opts;

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.setClearColor(0x000000, 0);
        host.appendChild(this.renderer.domElement);

        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        const room = new RoomEnvironment();
        this.envRT = this.pmrem.fromScene(room, 0.035);
        room.dispose();
        this.scene.environment = this.envRT.texture;

        this.key = new THREE.DirectionalLight(0xfff4e0, 2.1);
        this.scene.add(this.key);
        this.scene.add(this.key.target);
        const rimLight = new THREE.DirectionalLight(0xdfe8ff, 0.7);
        rimLight.position.set(3.5, 2.5, -4);
        this.scene.add(rimLight);
        this.setKeyLight(0);

        // ── Coin geometry ──
        const m = METAL[opts.style];
        const reed = new THREE.CanvasTexture(buildReedNormal());
        reed.wrapS = THREE.RepeatWrapping;
        reed.repeat.set(150, 1);
        reed.anisotropy = 4;
        this.disposables.push(reed);

        this.matRim = new THREE.MeshStandardMaterial({ color: m.rim, metalness: 1, roughness: 0.2 });
        this.matEdge = new THREE.MeshStandardMaterial({
            color: m.edge,
            metalness: 1,
            roughness: 0.34,
            normalMap: reed,
            normalScale: new THREE.Vector2(1, 1),
        });
        this.matTop = new THREE.MeshStandardMaterial({ color: m.face, metalness: 1, roughness: 1 });
        this.matBottom = new THREE.MeshStandardMaterial({ color: m.face, metalness: 1, roughness: 1 });
        this.disposables.push(this.matRim, this.matEdge, this.matTop, this.matBottom);

        const segs = 160;
        const edgeTop = HALF - 0.032;
        const topProfile = [
            new THREE.Vector2(R, edgeTop),
            new THREE.Vector2(R, edgeTop + 0.004),
            new THREE.Vector2(R - 0.003, HALF - 0.016),
            new THREE.Vector2(R - 0.014, HALF - 0.005),
            new THREE.Vector2(R - 0.034, HALF),
            new THREE.Vector2(0.925, HALF),
            new THREE.Vector2(0.905, HALF - 0.004),
            new THREE.Vector2(0.888, FIELD + 0.002),
            new THREE.Vector2(0.876, FIELD),
        ];
        const bottomProfile = topProfile.map((p) => new THREE.Vector2(p.x, -p.y)).reverse();
        const rimTopGeo = new THREE.LatheGeometry(topProfile, segs);
        const rimBotGeo = new THREE.LatheGeometry(bottomProfile, segs);
        const edgeGeo = new THREE.CylinderGeometry(R, R, edgeTop * 2, segs, 1, true);
        const faceGeo = new THREE.CircleGeometry(FACE_R, segs);
        this.disposables.push(rimTopGeo, rimBotGeo, edgeGeo, faceGeo);

        this.coin.add(new THREE.Mesh(rimTopGeo, this.matRim));
        this.coin.add(new THREE.Mesh(rimBotGeo, this.matRim));
        this.coin.add(new THREE.Mesh(edgeGeo, this.matEdge));
        this.faceTop = new THREE.Mesh(faceGeo, this.matTop);
        this.faceTop.rotation.x = -Math.PI / 2;
        this.faceTop.position.y = FIELD;
        this.faceBottom = new THREE.Mesh(faceGeo, this.matBottom);
        this.faceBottom.rotation.x = Math.PI / 2;
        this.faceBottom.position.y = -FIELD;
        this.coin.add(this.faceTop, this.faceBottom);
        this.scene.add(this.coin);

        // ── Table effects ──
        const shadowTex = new THREE.CanvasTexture(buildBlob("12,20,38"));
        const ringTex = new THREE.CanvasTexture(buildRing("201,160,72"));
        ringTex.colorSpace = THREE.SRGBColorSpace;
        this.disposables.push(shadowTex, ringTex);
        const plane = new THREE.PlaneGeometry(1, 1);
        this.disposables.push(plane);
        const mkFlat = (tex: THREE.Texture, opacity: number) => {
            const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false });
            this.disposables.push(mat);
            const mesh = new THREE.Mesh(plane, mat);
            mesh.rotation.x = -Math.PI / 2;
            this.scene.add(mesh);
            return mesh;
        };
        this.shadowSoft = mkFlat(shadowTex, 0.3);
        this.shadowContact = mkFlat(shadowTex, 0.5);
        this.ring = mkFlat(ringTex, 0);
        this.ring.position.y = 0.002;
        this.shadowSoft.renderOrder = 1;
        this.shadowContact.renderOrder = 2;
        this.ring.renderOrder = 3;

        this.setDark(opts.dark);
        this.buildFaces();
        this.resize();
    }

    get isFlipping() {
        return this.plan !== null;
    }

    /** Face currently on top. */
    get face(): CoinFace {
        const n = new THREE.Vector3(0, 1, 0).applyQuaternion(this.coin.quaternion);
        return faceFromNormalY(n.y);
    }

    setStyle(style: CoinStyle) {
        this.opts.style = style;
        const m = METAL[style];
        this.matTop.color.set(m.face);
        this.matBottom.color.set(m.face);
        this.matRim.color.set(m.rim);
        this.matEdge.color.set(m.edge);
        this.kick();
    }

    setLabels(labels: FaceLabels, fontFamily: string) {
        if (labels.heads === this.opts.labels.heads && labels.tails === this.opts.labels.tails && fontFamily === this.opts.fontFamily) return;
        this.opts.labels = labels;
        this.opts.fontFamily = fontFamily;
        this.buildFaces();
        this.kick();
    }

    setDark(dark: boolean) {
        this.opts.dark = dark;
        (this.shadowSoft.material as THREE.MeshBasicMaterial).opacity = dark ? 0.55 : 0.3;
        this.kick();
    }

    setReducedMotion(on: boolean) {
        this.opts.reducedMotion = on;
    }

    /** Pointer position over the stage in [-1, 1], or null when it leaves. */
    setPointer(nx: number | null, ny = 0) {
        if (this.opts.reducedMotion) return;
        this.parallax.tx = nx === null ? 0 : Math.max(-1, Math.min(1, nx));
        this.parallax.ty = nx === null ? 0 : Math.max(-1, Math.min(1, ny));
        this.kick();
    }

    resize() {
        const w = Math.max(1, this.host.clientWidth);
        const h = Math.max(1, this.host.clientHeight);
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        const aspect = w / h;
        this.camera.aspect = aspect;
        // Fit the coin to ~60% of the height, and keep room left and right on tall screens.
        const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
        const forHeight = 2 / 0.6 / (2 * tan);
        const forWidth = 2 / 0.7 / (2 * tan * aspect);
        this.baseDist = Math.max(forHeight, forWidth);
        if (!this.camDist) this.camDist = this.baseDist;
        this.camera.updateProjectionMatrix();
        this.kick(true);
    }

    /** Toss the coin so it lands showing `target`; resolves with the face read back from the mesh. */
    flip(target: CoinFace): Promise<CoinFace> {
        if (this.plan) return Promise.resolve(this.face);
        return new Promise((resolve) => {
            const start = { ...this.pose };
            if (this.opts.reducedMotion) {
                this.pose = { ...restPose(target), x: start.x, z: start.z, psi: start.psi };
                this.applyPose();
                this.kick(true);
                this.opts.onEvent("settle", 0.6);
                resolve(this.face);
                return;
            }
            const pressTilt = rand(0.08, 0.13);
            const landTilt = rand(0.2, 0.34);
            const bounceTilt = rand(0.11, 0.17);
            const yStart = restHeight(pressTilt, R, HALF);
            const peak = rand(2.3, 2.8);
            const { v0, duration } = ballistic(yStart, peak, restHeight(landTilt, R, HALF), GRAVITY);
            const thetaFrom = start.theta - pressTilt;
            const minHalfTurns = 7 + Math.floor(Math.random() * 3);
            const thetaEnd = planEndAngle(thetaFrom + landTilt, target, minHalfTurns);
            const landAngle = Math.random() * Math.PI * 2;
            const landR = Math.random() * 0.22;
            const land = { x: Math.cos(landAngle) * landR, z: Math.sin(landAngle) * landR * 0.7 };
            const dirX = land.x - start.x;
            const dirZ = land.z - start.z;
            const dl = Math.hypot(dirX, dirZ) || 1;
            const slideLen = rand(0.05, 0.14);
            this.plan = {
                target,
                start,
                tPress: 0.14,
                tFlight: duration,
                tBounce: rand(0.26, 0.32),
                tRattle: rand(0.85, 1.05),
                pressTilt,
                v0,
                yStart,
                thetaEnd,
                landTilt,
                bounceTilt,
                hop: rand(0.1, 0.17),
                psiEnd: rand(-0.32, 0.32),
                beta0: rand(0.14, 0.3) * (Math.random() < 0.5 ? -1 : 1),
                land,
                slide: { x: (dirX / dl) * slideLen, z: (dirZ / dl) * slideLen },
                resolve,
                fired: new Set(),
                rattlePhase: 0,
                nextTick: Math.PI / 2,
            };
            this.planStart = performance.now();
            this.glintStart = -1;
            (this.ring.material as THREE.MeshBasicMaterial).opacity = 0;
            this.kick();
        });
    }

    dispose() {
        this.disposed = true;
        cancelAnimationFrame(this.raf);
        this.plan?.resolve(this.plan.target);
        this.plan = null;
        this.disposables.forEach((d) => d.dispose());
        this.faceTextures.forEach((t) => t.dispose());
        this.envRT.dispose();
        this.pmrem.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }

    // ───────────────────────── internals ─────────────────────────

    private buildFaces() {
        const size = Math.min(window.innerWidth, window.innerHeight) < 500 ? 768 : 1024;
        const heads = buildFace("heads", this.opts.labels.heads, this.opts.fontFamily, size);
        const tails = buildFace("tails", this.opts.labels.tails, this.opts.fontFamily, size);
        this.faceTextures.forEach((t) => t.dispose());
        this.faceTextures = [];
        const apply = (mat: THREE.MeshStandardMaterial, f: FaceCanvases) => {
            const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
            const tint = new THREE.CanvasTexture(f.tint);
            tint.colorSpace = THREE.SRGBColorSpace;
            const normal = new THREE.CanvasTexture(f.normal);
            const rough = new THREE.CanvasTexture(f.rough);
            for (const t of [tint, normal, rough]) t.anisotropy = Math.min(8, maxAniso);
            mat.map = tint;
            mat.normalMap = normal;
            mat.normalScale.set(1, 1);
            mat.roughnessMap = rough;
            mat.needsUpdate = true;
            this.faceTextures.push(tint, normal, rough);
        };
        apply(this.matTop, heads);
        apply(this.matBottom, tails);
    }

    private setKeyLight(sweep: number) {
        // `sweep` in [-1, 1] swings the key light across the coin for the glint.
        const az = -0.75 + sweep * 1.5;
        this.key.position.set(Math.sin(az) * 5, 7, Math.cos(az) * 5);
        this.key.target.position.set(0, 0, 0);
    }

    private kick(renderNow = false) {
        if (this.disposed) return;
        if (renderNow) this.render();
        if (!this.raf) {
            this.lastFrame = performance.now();
            this.raf = requestAnimationFrame(this.frame);
        }
    }

    private frame = (now: number) => {
        this.raf = 0;
        if (this.disposed) return;
        const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        let busy = false;

        if (this.plan) {
            busy = true;
            this.step(this.plan, (now - this.planStart) / 1000, dt);
        }
        if (this.glintStart >= 0) {
            const t = (now - this.glintStart) / 1000;
            const g = clamp01(t / 0.9);
            this.setKeyLight(ease.inOut(g) * 2 - 1 + 0);
            const ringT = clamp01(t / 0.8);
            const ringMat = this.ring.material as THREE.MeshBasicMaterial;
            ringMat.opacity = (this.opts.dark ? 0.55 : 0.45) * (1 - ease.outQuad(ringT));
            const s = 2.15 + ease.outCubic(ringT) * 0.9;
            this.ring.scale.set(s, s, 1);
            this.ring.position.x = this.pose.x;
            this.ring.position.z = this.pose.z;
            if (g >= 1 && ringT >= 1) {
                this.glintStart = -1;
                this.setKeyLight(0);
                ringMat.opacity = 0;
            }
            busy = true;
        }

        // Camera: follow the coin up a little, and drift with the pointer.
        const p = this.parallax;
        const k = 1 - Math.exp(-dt * 6);
        p.x += (p.tx - p.x) * k;
        p.y += (p.ty - p.y) * k;
        const lift = Math.max(0, this.pose.y - HALF);
        const lookY = 0.12 + lift * 0.72;
        const dist = this.baseDist + lift * 0.8;
        const kc = 1 - Math.exp(-dt * 9);
        this.camLook.y += (lookY - this.camLook.y) * kc;
        this.camDist += (dist - this.camDist) * kc;
        const settled =
            Math.abs(p.tx - p.x) < 1e-3 &&
            Math.abs(p.ty - p.y) < 1e-3 &&
            Math.abs(lookY - this.camLook.y) < 1e-3 &&
            Math.abs(dist - this.camDist) < 1e-3;
        if (!settled) busy = true;

        this.render();
        if (busy) {
            this.raf = requestAnimationFrame(this.frame);
        }
    };

    private step(plan: Plan, t: number, dt: number) {
        const { start } = plan;
        const t1 = plan.tPress;
        const t2 = t1 + plan.tFlight;
        const t3 = t2 + plan.tBounce;
        const t4 = t3 + plan.tRattle;
        const pose = this.pose;
        const fire = (name: string, strength: number) => {
            if (plan.fired.has(name)) return;
            plan.fired.add(name);
            this.opts.onEvent(name.replace(/\d+$/, "") as CoinEvent, strength);
        };

        if (t < t1) {
            // Press: the thumb tips the far edge up.
            const u = ease.inOut(t / t1);
            const tilt = plan.pressTilt * u;
            pose.theta = start.theta - tilt;
            pose.y = restHeight(tilt, R, HALF);
            pose.x = start.x;
            pose.z = start.z;
            pose.psi = start.psi;
            pose.beta = 0;
            pose.tilt = 0;
        } else if (t < t2) {
            fire("flick", 1);
            fire("spin", plan.tFlight);
            const tf = t - t1;
            const u = tf / plan.tFlight;
            pose.y = plan.yStart + plan.v0 * tf - 0.5 * GRAVITY * tf * tf;
            const thetaFrom = start.theta - plan.pressTilt;
            pose.theta = thetaFrom + (plan.thetaEnd - plan.landTilt - thetaFrom) * u;
            pose.psi = start.psi + (plan.psiEnd - start.psi) * ease.inOut(u);
            pose.beta = plan.beta0 * Math.sin(Math.PI * u);
            pose.x = start.x + (plan.land.x - start.x) * u;
            pose.z = start.z + (plan.land.z - start.z) * u;
            pose.tilt = 0;
        } else if (t < t3) {
            fire("land", 1);
            const u = (t - t2) / plan.tBounce;
            const e = ease.outQuad(u);
            pose.theta = plan.thetaEnd - plan.landTilt + (plan.landTilt + plan.bounceTilt) * e;
            pose.y = restHeight(pose.theta - plan.thetaEnd, R, HALF) + 4 * plan.hop * u * (1 - u);
            pose.psi = plan.psiEnd;
            pose.beta = 0;
            pose.tilt = 0;
            const s = ease.outQuad(u) * 0.6;
            pose.x = plan.land.x + plan.slide.x * s;
            pose.z = plan.land.z + plan.slide.z * s;
            if (u > 0.92) fire("land2", 0.45);
        } else if (t < t4) {
            const u = (t - t3) / plan.tRattle;
            const tilt = plan.bounceTilt * Math.pow(1 - u, 2.1);
            // Euler's disk: the lean shrinks while the contact point spins up.
            plan.rattlePhase += (dt * 2.4) / Math.sqrt(tilt + 0.012);
            if (plan.rattlePhase >= plan.nextTick) {
                plan.nextTick += Math.PI / 2;
                this.opts.onEvent("rattle", clamp01(tilt / plan.bounceTilt));
            }
            pose.theta = plan.thetaEnd;
            pose.tilt = tilt;
            pose.tiltDir = plan.rattlePhase;
            pose.y = restHeight(tilt, R, HALF);
            pose.psi = plan.psiEnd + u * 0.05;
            const s = 0.6 + ease.outQuad(u) * 0.4;
            pose.x = plan.land.x + plan.slide.x * s;
            pose.z = plan.land.z + plan.slide.z * s;
        } else {
            pose.theta = plan.thetaEnd;
            pose.tilt = 0;
            pose.tiltDir = 0;
            pose.beta = 0;
            pose.y = restHeight(0, R, HALF);
            pose.x = plan.land.x + plan.slide.x;
            pose.z = plan.land.z + plan.slide.z;
            pose.psi = plan.psiEnd + 0.05;
            // Keep the angle small so later flips stay in a sane range.
            pose.theta = faceAngle(plan.target);
            this.applyPose();
            this.plan = null;
            const shown = this.face;
            this.glintStart = performance.now();
            this.opts.onEvent("settle", 1);
            plan.resolve(shown);
            return;
        }
        this.applyPose();
    }

    private qTmp = new THREE.Quaternion();
    private qAxis = new THREE.Vector3();
    private qY = new THREE.Vector3(0, 1, 0);
    private qZ = new THREE.Vector3(0, 0, 1);
    private qX = new THREE.Vector3(1, 0, 0);

    private applyPose() {
        const p = this.pose;
        const q = this.coin.quaternion;
        // q = Ry(psi) · Rz(beta) · R_lean · Rx(theta)
        q.setFromAxisAngle(this.qY, p.psi);
        q.multiply(this.qTmp.setFromAxisAngle(this.qZ, p.beta));
        if (p.tilt) {
            this.qAxis.set(Math.cos(p.tiltDir), 0, Math.sin(p.tiltDir));
            q.multiply(this.qTmp.setFromAxisAngle(this.qAxis, p.tilt));
        }
        q.multiply(this.qTmp.setFromAxisAngle(this.qX, p.theta));
        this.coin.position.set(p.x, p.y, p.z);

        // Shadows spread and fade as the coin rises.
        const lift = Math.max(0, p.y - HALF);
        const soft = 2.5 + lift * 0.55;
        this.shadowSoft.scale.set(soft, soft * (1 - Math.min(0.25, Math.abs(Math.sin(p.theta)) * 0.25)), 1);
        this.shadowSoft.position.set(p.x + 0.12 + lift * 0.08, 0.0005, p.z + 0.1);
        const baseSoft = this.opts.dark ? 0.55 : 0.3;
        (this.shadowSoft.material as THREE.MeshBasicMaterial).opacity = baseSoft / (1 + lift * 0.7);
        const contact = clamp01(1 - lift / 0.35);
        this.shadowContact.scale.set(2.12, 2.12, 1);
        this.shadowContact.position.set(p.x + 0.03, 0.001, p.z + 0.03);
        (this.shadowContact.material as THREE.MeshBasicMaterial).opacity = (this.opts.dark ? 0.7 : 0.42) * contact;
    }

    private render() {
        if (this.disposed) return;
        const p = this.parallax;
        const elev = THREE.MathUtils.degToRad(52 + p.y * 4);
        const az = p.x * THREE.MathUtils.degToRad(7);
        const d = this.camDist || this.baseDist;
        this.camera.position.set(
            this.camLook.x + Math.sin(az) * Math.cos(elev) * d,
            this.camLook.y + Math.sin(elev) * d,
            this.camLook.z + Math.cos(az) * Math.cos(elev) * d
        );
        this.camera.lookAt(this.camLook);
        if (!this.plan) this.applyPose();
        this.renderer.render(this.scene, this.camera);
    }
}
