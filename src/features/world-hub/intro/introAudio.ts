"use client";

/**
 * Optional sound for the opening, synthesized with Web Audio (no audio files): a low ambient
 * drone, a heartbeat and a soft chord under the title. Created only from the sound toggle's
 * click (browsers require a user gesture), and closed when the intro ends or is muted.
 */
export interface IntroAudio {
  /** Keep the sound in step with the sequence (call every frame with playback time). */
  update: (t: number, heart: number) => void;
  stop: () => void;
}

export function startIntroAudio(): IntroAudio | null {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.2);
  master.connect(ctx.destination);

  // Ambience: two detuned low tones through a slow-moving low-pass filter.
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 260;
  lp.Q.value = 0.6;
  const drone = ctx.createGain();
  drone.gain.value = 0.05;
  lp.connect(drone).connect(master);
  const oscs = [55, 82.4, 110.3].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? "triangle" : "sine";
    o.frequency.value = f;
    o.detune.value = (i - 1) * 6;
    o.connect(lp);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 120;
  lfo.connect(lfoGain).connect(lp.frequency);
  lfo.start();

  const thump = (at: number, freq: number, level: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(freq * 0.55, at + 0.14);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + 0.25);
  };

  let nextBeat = 0; // sequence time of the next heartbeat
  let chordAt = -1;
  let stopped = false;
  const chord = () => {
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.045, now + 1.6);
    g.gain.linearRampToValueAtTime(0, now + 5.5);
    g.connect(master);
    for (const f of [220, 277.2, 329.6, 440]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      o.start(now);
      o.stop(now + 5.6);
    }
  };

  return {
    update(t, heart) {
      if (stopped) return;
      // One beat a second (lub-dub), only while the heart is part of the picture.
      if (t >= nextBeat) {
        if (heart > 0.05) {
          const at = ctx.currentTime + 0.02;
          thump(at, 62, 0.5 * heart);
          thump(at + 0.26, 54, 0.32 * heart);
        }
        nextBeat = Math.floor(t) + 1;
      }
      if (chordAt < 0 && t >= 23.2) {
        chordAt = t;
        chord();
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.6);
      window.setTimeout(() => {
        for (const o of oscs) o.stop();
        lfo.stop();
        void ctx.close();
      }, 700);
    },
  };
}
