/**
 * Synthesised dice sounds (Web Audio, no files). The AudioContext is created
 * lazily on the first sound, which always follows a user gesture.
 */

export type ImpactKind = "table" | "die" | "rail";

export type DiceAudio = {
    impact: (kind: ImpactKind, strength: number) => void;
    shake: () => void;
    settle: (special: boolean) => void;
    tick: () => void;
    dispose: () => void;
};

export function createDiceAudio(): DiceAudio {
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let noise: AudioBuffer | null = null;

    const ensure = () => {
        if (typeof window === "undefined") return null;
        if (!ctx) {
            const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            master = ctx.createGain();
            master.gain.value = 0.55;
            master.connect(ctx.destination);
            noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
            const d = noise.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === "suspended") void ctx.resume();
        return ctx;
    };

    const burst = (
        ac: AudioContext,
        t0: number,
        opts: { type: BiquadFilterType; freq: number; q: number; gain: number; decay: number }
    ) => {
        if (!noise || !master) return;
        const src = ac.createBufferSource();
        src.buffer = noise;
        src.playbackRate.value = 0.85 + Math.random() * 0.3;
        const filter = ac.createBiquadFilter();
        filter.type = opts.type;
        filter.frequency.value = opts.freq;
        filter.Q.value = opts.q;
        const g = ac.createGain();
        g.gain.setValueAtTime(opts.gain, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.decay);
        src.connect(filter).connect(g).connect(master);
        src.start(t0, Math.random() * 0.1, opts.decay + 0.02);
    };

    const tone = (ac: AudioContext, t0: number, freq: number, endFreq: number, gain: number, decay: number, type: OscillatorType = "sine") => {
        if (!master) return;
        const osc = ac.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + decay);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
        osc.connect(g).connect(master);
        osc.start(t0);
        osc.stop(t0 + decay + 0.02);
    };

    const impact = (kind: ImpactKind, strength: number) => {
        try {
            const ac = ensure();
            if (!ac) return;
            const s = Math.max(0.05, Math.min(1, strength));
            const t0 = ac.currentTime + 0.002;
            if (kind === "die") {
                // Hard resin on resin: bright, very short click with a small ring.
                burst(ac, t0, { type: "bandpass", freq: 2600 + Math.random() * 1400, q: 3, gain: 0.5 * s, decay: 0.035 });
                tone(ac, t0, 2100 + Math.random() * 500, 1500, 0.06 * s, 0.05, "triangle");
            } else if (kind === "rail") {
                // Padded leather rail: dull, low thump.
                burst(ac, t0, { type: "lowpass", freq: 700, q: 0.7, gain: 0.55 * s, decay: 0.09 });
                tone(ac, t0, 140, 70, 0.18 * s, 0.09);
            } else {
                // Felt: soft knock with a little wood body underneath.
                burst(ac, t0, { type: "bandpass", freq: 1200 + Math.random() * 500, q: 1.1, gain: 0.32 * s, decay: 0.05 });
                tone(ac, t0, 210 + Math.random() * 40, 110, 0.12 * s, 0.07);
            }
        } catch {
            /* sound is optional */
        }
    };

    const shake = () => {
        try {
            const ac = ensure();
            if (!ac) return;
            const t = ac.currentTime;
            for (let i = 0; i < 5; i++) {
                burst(ac, t + i * 0.028 + Math.random() * 0.01, {
                    type: "bandpass",
                    freq: 2200 + Math.random() * 1600,
                    q: 2.5,
                    gain: 0.12 + Math.random() * 0.08,
                    decay: 0.025,
                });
            }
        } catch {
            /* optional */
        }
    };

    const settle = (special: boolean) => {
        try {
            const ac = ensure();
            if (!ac) return;
            const t = ac.currentTime + 0.02;
            const notes = special ? [659.25, 830.61, 987.77] : [783.99, 1046.5];
            notes.forEach((f, i) => tone(ac, t + i * 0.07, f, f * 0.995, 0.045, special ? 0.5 : 0.32));
        } catch {
            /* optional */
        }
    };

    const tick = () => {
        try {
            const ac = ensure();
            if (!ac) return;
            tone(ac, ac.currentTime, 1500, 900, 0.035, 0.03, "triangle");
        } catch {
            /* optional */
        }
    };

    return {
        impact,
        shake,
        settle,
        tick,
        dispose: () => {
            void ctx?.close();
            ctx = null;
        },
    };
}
