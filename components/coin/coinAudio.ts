/**
 * Synthesised coin sounds (Web Audio, no files). A struck coin rings at a few
 * inharmonic partials; each sound below is a short, quiet mix of those
 * partials and filtered noise. The AudioContext is created lazily on the first
 * sound, which always follows a user gesture.
 */

import type { CoinStyle } from "./CoinEngine";

export type CoinAudio = {
    flick: () => void;
    spin: (seconds: number) => void;
    land: (strength: number) => void;
    rattle: (strength: number) => void;
    settle: () => void;
    tick: () => void;
    setStyle: (style: CoinStyle) => void;
    dispose: () => void;
};

// Partial ratios of a thin metal disc, roughly.
const PARTIALS = [1, 2.31, 3.92, 5.73];

export function createCoinAudio(): CoinAudio {
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let noise: AudioBuffer | null = null;
    // Silver rings a little higher and brighter than gold.
    let pitch = 1;

    const ensure = () => {
        if (typeof window === "undefined") return null;
        if (!ctx) {
            const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            master = ctx.createGain();
            master.gain.value = 0.5;
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -18;
            comp.ratio.value = 4;
            master.connect(comp).connect(ctx.destination);
            noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
            const d = noise.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === "suspended") void ctx.resume();
        return ctx;
    };

    const ring = (ac: AudioContext, t0: number, base: number, gain: number, decay: number) => {
        if (!master) return;
        PARTIALS.forEach((ratio, i) => {
            const osc = ac.createOscillator();
            osc.type = "sine";
            const f = base * ratio * pitch * (1 + (Math.random() - 0.5) * 0.006);
            osc.frequency.setValueAtTime(f, t0);
            const g = ac.createGain();
            const pg = gain / (1 + i * 1.4);
            const pd = decay / (1 + i * 0.7);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(pg, t0 + 0.002);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + pd);
            osc.connect(g).connect(master!);
            osc.start(t0);
            osc.stop(t0 + pd + 0.03);
        });
    };

    const click = (ac: AudioContext, t0: number, freq: number, gain: number, decay: number, q = 2) => {
        if (!noise || !master) return;
        const src = ac.createBufferSource();
        src.buffer = noise;
        const filter = ac.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = freq;
        filter.Q.value = q;
        const g = ac.createGain();
        g.gain.setValueAtTime(gain, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
        src.connect(filter).connect(g).connect(master);
        src.start(t0, Math.random() * 0.5, decay + 0.02);
    };

    const safe = (fn: (ac: AudioContext) => void) => () => {
        try {
            const ac = ensure();
            if (ac) fn(ac);
        } catch {
            /* sound is optional */
        }
    };

    return {
        // Thumbnail flick: a dry tick and a bright, short ring.
        flick: safe((ac) => {
            const t = ac.currentTime + 0.005;
            click(ac, t, 5200, 0.22, 0.02, 3);
            ring(ac, t, 2350, 0.07, 0.5);
        }),
        // Spinning in the air: a faint airy flutter that pulses with the turns.
        spin: (seconds: number) =>
            safe((ac) => {
                if (!noise || !master) return;
                const t = ac.currentTime + 0.01;
                const src = ac.createBufferSource();
                src.buffer = noise;
                src.loop = true;
                const filter = ac.createBiquadFilter();
                filter.type = "bandpass";
                filter.frequency.setValueAtTime(1800, t);
                filter.frequency.linearRampToValueAtTime(2600, t + seconds * 0.5);
                filter.frequency.linearRampToValueAtTime(1500, t + seconds);
                filter.Q.value = 0.9;
                const g = ac.createGain();
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(0.05, t + 0.12);
                g.gain.setValueAtTime(0.05, t + seconds - 0.15);
                g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
                const lfo = ac.createOscillator();
                lfo.frequency.value = 7.5;
                const lfoGain = ac.createGain();
                lfoGain.gain.value = 0.03;
                lfo.connect(lfoGain).connect(g.gain);
                src.connect(filter).connect(g).connect(master);
                src.start(t);
                src.stop(t + seconds + 0.05);
                lfo.start(t);
                lfo.stop(t + seconds + 0.05);
            })(),
        // Rim strikes the table: a knock with a clear ring.
        land: (strength: number) =>
            safe((ac) => {
                const s = Math.max(0.1, Math.min(1, strength));
                const t = ac.currentTime + 0.003;
                click(ac, t, 3200, 0.34 * s, 0.03, 1.6);
                click(ac, t, 450, 0.25 * s, 0.05, 0.8);
                ring(ac, t, 1650 + Math.random() * 120, 0.11 * s, 0.75);
            })(),
        // Settling wobble: quick small taps that rise slightly in pitch.
        rattle: (strength: number) =>
            safe((ac) => {
                const s = Math.max(0.05, Math.min(1, strength));
                const t = ac.currentTime + 0.002;
                click(ac, t, 3600 + (1 - s) * 1400, 0.12 * (0.35 + s * 0.65), 0.018, 3);
                ring(ac, t, 1700 + (1 - s) * 500, 0.035 * (0.3 + s * 0.7), 0.25);
            })(),
        // Result chime: two soft bell notes.
        settle: safe((ac) => {
            const t = ac.currentTime + 0.06;
            const notes = [880, 1318.5];
            notes.forEach((f, i) => {
                if (!master) return;
                const osc = ac.createOscillator();
                osc.type = "sine";
                osc.frequency.value = f;
                const g = ac.createGain();
                g.gain.setValueAtTime(0.0001, t + i * 0.09);
                g.gain.exponentialRampToValueAtTime(0.035, t + i * 0.09 + 0.01);
                g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.6);
                osc.connect(g).connect(master);
                osc.start(t + i * 0.09);
                osc.stop(t + i * 0.09 + 0.65);
            });
        }),
        tick: safe((ac) => {
            ring(ac, ac.currentTime + 0.003, 2600, 0.03, 0.12);
        }),
        setStyle: (style: CoinStyle) => {
            pitch = style === "silver" ? 1.12 : 1;
        },
        dispose: () => {
            void ctx?.close();
            ctx = null;
        },
    };
}
