// Synthesised sound only: short WebAudio blips for placing, hammering, harvesting,
// coins and the dawn chime. No audio files, no network. The context is created on
// the first user gesture; screenshot scenes stay silent.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch { return null; }
    return context;
  }

  function tone(freq, dur, type, gain, when) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ctx.currentTime + (when ?? 0));
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (when ?? 0) + dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start(ctx.currentTime + (when ?? 0));
      osc.stop(ctx.currentTime + (when ?? 0) + dur);
    } catch { /* Sound is decoration; a failure never stops the game. */ }
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    place() { tone(520, 0.12, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.08, 0.07); },
    hammer() { tone(180, 0.06, 'square', 0.05); },
    harvest() { tone(660, 0.09, 'sine', 0.1); tone(880, 0.12, 'sine', 0.08, 0.06); },
    coin() { tone(990, 0.08, 'sine', 0.09); tone(1320, 0.14, 'sine', 0.07, 0.07); },
    dawn() { tone(392, 0.2, 'sine', 0.08); tone(523, 0.25, 'sine', 0.08, 0.15); tone(659, 0.3, 'sine', 0.07, 0.3); },
    warn() { tone(220, 0.25, 'sawtooth', 0.06); },
  };
}
