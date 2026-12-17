/**
 * Synthesised Tombala sound effects (Web Audio, no audio files).
 * The AudioContext is created lazily on the first sound, which follows a user
 * gesture (card pick, draw button or the sound toggle).
 */

export type TombalaSoundName = "draw" | "cinko" | "tombala" | "select";

export type TombalaAudio = {
    play: (name: TombalaSoundName) => void;
    dispose: () => void;
};

export function createTombalaAudio(): TombalaAudio {
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let noise: AudioBuffer | null = null;

    const ensure = () => {
        if (typeof window === "undefined") return null;
        if (!ctx) {
            const AC =
                window.AudioContext ??
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            master = ctx.createGain();
            master.gain.value = 0.6;
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -16;
            comp.ratio.value = 4;
            master.connect(comp).connect(ctx.destination);
            noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === "suspended") void ctx.resume();
        return ctx;
    };

    const tone = (
        ac: AudioContext,
        t0: number,
        freq: number,
        gain: number,
        decay: number,
        type: OscillatorType = "sine",
        endFreq?: number
    ) => {
        if (!master) return;
        const osc = ac.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq !== undefined) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + decay);
        }
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
        osc.connect(g).connect(master);
        osc.start(t0);
        osc.stop(t0 + decay + 0.04);
    };

    const noiseHit = (
        ac: AudioContext,
        t0: number,
        opts: {
            type: BiquadFilterType;
            freq: number;
            q?: number;
            gain: number;
            attack?: number;
            decay: number;
            endFreq?: number;
        }
    ) => {
        if (!noise || !master) return;
        const src = ac.createBufferSource();
        src.buffer = noise;
        src.playbackRate.value = 0.9 + Math.random() * 0.25;
        const filter = ac.createBiquadFilter();
        filter.type = opts.type;
        filter.frequency.setValueAtTime(opts.freq, t0);
        if (opts.endFreq !== undefined) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(30, opts.endFreq), t0 + opts.decay);
        }
        filter.Q.value = opts.q ?? 1;
        const g = ac.createGain();
        const attack = opts.attack ?? 0.004;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.decay);
        src.connect(filter).connect(g).connect(master);
        src.start(t0, Math.random() * 0.3, opts.decay + 0.05);
    };

    const playDraw = (ac: AudioContext) => {
        const t = ac.currentTime + 0.004;
        // Wooden/plastic ball rattle and a quick rising "pop".
        noiseHit(ac, t, { type: "bandpass", freq: 1900, q: 2.2, gain: 0.22, decay: 0.06 });
        noiseHit(ac, t + 0.045, { type: "bandpass", freq: 1300, q: 1.8, gain: 0.12, decay: 0.05 });
        tone(ac, t, 320, 0.16, 0.11, "triangle", 170);
        tone(ac, t + 0.03, 560, 0.11, 0.14, "sine", 940);
        tone(ac, t + 0.09, 1320, 0.028, 0.18, "sine");
    };

    const playSelect = (ac: AudioContext) => {
        const t = ac.currentTime + 0.003;
        noiseHit(ac, t, { type: "bandpass", freq: 2600, q: 3, gain: 0.08, decay: 0.025 });
        tone(ac, t, 880, 0.055, 0.07, "triangle", 660);
    };

    const playCinko = (ac: AudioContext) => {
        const t = ac.currentTime + 0.02;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, index) => {
            const at = t + index * 0.085;
            tone(ac, at, freq, 0.1, 0.38, "triangle");
            tone(ac, at, freq * 2, 0.035, 0.3, "sine");
        });
        noiseHit(ac, t + 0.05, { type: "highpass", freq: 4800, gain: 0.055, decay: 0.5 });
        tone(ac, t + 0.36, 1318.5, 0.09, 0.55, "sine");
        tone(ac, t + 0.36, 1046.5, 0.065, 0.55, "triangle");
    };

    const playTombala = (ac: AudioContext) => {
        const t = ac.currentTime + 0.02;
        // Explosion: low boom + bright crackle + shimmer.
        noiseHit(ac, t, { type: "lowpass", freq: 1200, endFreq: 90, gain: 0.5, decay: 0.65, attack: 0.006 });
        tone(ac, t, 120, 0.34, 0.55, "sine", 38);
        noiseHit(ac, t + 0.03, { type: "bandpass", freq: 2800, q: 1.2, gain: 0.26, decay: 0.22 });
        noiseHit(ac, t + 0.16, { type: "bandpass", freq: 1900, q: 1.4, gain: 0.18, decay: 0.2 });
        noiseHit(ac, t + 0.3, { type: "highpass", freq: 5600, gain: 0.11, decay: 1.1 });

        // Victory fanfare: rising notes then a bright final chord.
        const run = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
        run.forEach((freq, index) => {
            const at = t + 0.12 + index * 0.095;
            tone(ac, at, freq, 0.11, 0.42, "triangle");
            tone(ac, at, freq * 0.5, 0.06, 0.38, "sine");
        });
        const chordAt = t + 0.72;
        [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
            tone(ac, chordAt, freq, 0.085, 1.15, "triangle");
            tone(ac, chordAt, freq * 2, 0.025, 0.9, "sine");
        });
    };

    const play = (name: TombalaSoundName) => {
        try {
            const ac = ensure();
            if (!ac) return;
            if (name === "draw") playDraw(ac);
            else if (name === "select") playSelect(ac);
            else if (name === "cinko") playCinko(ac);
            else playTombala(ac);
        } catch {
            /* sound is optional */
        }
    };

    return {
        play,
        dispose: () => {
            void ctx?.close();
            ctx = null;
            master = null;
            noise = null;
        },
    };
}
