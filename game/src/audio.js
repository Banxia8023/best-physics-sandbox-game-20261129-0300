// Tumble Yard — tiny synthesized sounds (WebAudio, no audio files).
// Everything is generated, so the game ships no assets and loads nothing.
let ctx = null;
let enabled = true;
let lastThud = 0;

export function setSoundEnabled(on) {
  enabled = on;
}

function ensure() {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// A short filtered blip. `when` is seconds from now.
function blip(freq, dur, vol, type = 'sine', when = 0) {
  const ac = ensure();
  if (!ac) return;
  try {
    const t = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.6), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Sound is decoration; never let it break the game.
  }
}

// A low thud for a hard impact; throttled so a collapse is not a drum roll.
export function thud(strength) {
  const now = Date.now();
  if (now - lastThud < 70) return;
  lastThud = now;
  blip(90 + Math.min(60, strength), 0.12, Math.min(0.25, 0.05 + strength * 0.002), 'triangle');
}

export function pop() {
  blip(520, 0.09, 0.18, 'sine');
  blip(780, 0.12, 0.12, 'sine', 0.05);
}

export function boom() {
  blip(70, 0.5, 0.35, 'sawtooth');
  blip(45, 0.6, 0.3, 'triangle', 0.03);
}

// A little arpeggio when a star is knocked down.
export function ding() {
  blip(880, 0.15, 0.2, 'sine');
  blip(1174, 0.18, 0.18, 'sine', 0.08);
  blip(1568, 0.25, 0.15, 'sine', 0.16);
}
