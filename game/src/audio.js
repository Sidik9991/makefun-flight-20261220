// Synthesized audio: engine drone tied to throttle (sputtering when the
// feed tank runs dry), wind tied to speed, valve clunks, dump hiss and
// short chimes. No audio files.
export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const noise = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buf; noise.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      noise.connect(bp).connect(windGain).connect(ctx.destination);
      noise.start();
    } catch { ctx = null; }
  }
  function blip(freq, dur = 0.16, type = 'sine', vol = 0.12) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    update(throttle, speed, airborne, starved, dumping) {
      if (!ctx || muted) return;
      const sputter = starved ? (Math.sin(performance.now() * 0.03) > 0 ? 0.35 : 1) : 1;
      engine.frequency.value = (46 + throttle * 74) * (starved ? 0.72 : 1);
      engineGain.gain.value = (0.015 + throttle * 0.05) * sputter;
      windGain.gain.value = (airborne ? Math.min(0.09, speed * 0.0011) : 0.004)
        + (dumping ? 0.05 : 0);
    },
    gate: () => { blip(880); setTimeout(() => blip(1320), 90); },
    valve: () => blip(240, 0.09, 'square', 0.08),
    drop: () => blip(520, 0.3, 'triangle'),
    land: (grade) => blip(grade === 'S' ? 1046 : 392, 0.35, 'triangle', 0.16),
    warn: () => blip(196, 0.22, 'square', 0.07),
    crash: () => blip(82, 0.8, 'sawtooth', 0.2),
  };
}
