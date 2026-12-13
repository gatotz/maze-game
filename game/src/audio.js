// Lumen Maze's sounds: a few WebAudio bleeps, no audio files. The context only
// starts after a real gesture, and M silences everything.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    step() {
      tone(220, 0.05, 'triangle', 0.03);
    },
    gem() {
      tone(880, 0.12, 'sine', 0.08);
      setTimeout(() => tone(1318, 0.16, 'sine', 0.07), 70);
    },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.22, 'sine', 0.09), i * 110);
      });
    },
    click() {
      tone(660, 0.06, 'triangle', 0.05);
    },
  };
}
