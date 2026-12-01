// Tiny sounds, made with the Web Audio oscillator and nothing else: no audio
// files, no network. Every call is guarded, so a browser with sound off or a
// page that never had a gesture simply stays quiet.

let context = null;

function audio() {
  if (context === null) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => {});
  }
  return context;
}

function blip(freq, seconds, type, gainValue) {
  const ctx = audio();
  if (ctx === null) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // A sound that cannot play is not worth stopping the game over.
  }
}

export const sounds = {
  plant() { blip(320, 0.12, 'sine', 0.08); },
  water() { blip(520, 0.18, 'sine', 0.06); blip(660, 0.14, 'sine', 0.04); },
  harvest() { blip(440, 0.1, 'triangle', 0.09); blip(660, 0.14, 'triangle', 0.09); },
  coin() { blip(880, 0.1, 'square', 0.05); blip(1174, 0.16, 'square', 0.05); },
  error() { blip(160, 0.16, 'sawtooth', 0.05); },
  day() { blip(392, 0.12, 'sine', 0.07); blip(523, 0.2, 'sine', 0.07); },
};
