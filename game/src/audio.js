// All sound is synthesised with WebAudio — no audio files. An engine hum that follows speed,
// a skid hiss, boost whoosh, countdown beeps, a finish fanfare and a light bass loop.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let musicTimer = null;
  let muted = false;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 30;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.4;
      engineOsc.connect(engineGain);
      engineOsc2.connect(osc2Gain);
      osc2Gain.connect(engineGain);
      engineOsc.start();
      engineOsc2.start();
      // Looped noise for skids, through a band-pass.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
    } catch {
      return false;
    }
    return true;
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A quiet bass line (A minor walk) that steps every 0.22 s while racing.
  const BASS = [55, 0, 55, 65.41, 0, 55, 82.41, 0, 49, 0, 49, 58.27, 0, 49, 73.42, 0];
  function startMusic() {
    if (!ctx || musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const note = BASS[musicStep % BASS.length];
      musicStep += 1;
      if (note > 0) blip(note, 0.2, 'triangle', 0.05);
    }, 220);
  }

  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    resume,
    startMusic,
    stopMusic,
    /** Called every frame while racing: speed 0..1, drifting bool. */
    engine(speed, drifting, racing) {
      if (!ctx || muted) return;
      const target = racing ? 0.05 + speed * 0.06 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      const f = 55 + speed * 165;
      engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.06);
      engineOsc2.frequency.setTargetAtTime(f / 2, ctx.currentTime, 0.06);
      skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, ctx.currentTime, 0.05);
    },
    count(final) {
      blip(final ? 880 : 440, final ? 0.5 : 0.16, 'sine', 0.18);
    },
    boost() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.45);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    },
    pickup() {
      blip(660, 0.1, 'sine', 0.14);
      blip(990, 0.14, 'sine', 0.14, 0.09);
    },
    /** A soft wind swell when the player tucks into a slipstream. */
    slipstream() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.35);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    },
    bump() {
      blip(120, 0.12, 'square', 0.12);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.35, 'triangle', 0.16, i * 0.13));
    },
    toggleMute() {
      muted = !muted;
      if (ctx && engineGain) engineGain.gain.value = 0;
      if (ctx && skidGain) skidGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
