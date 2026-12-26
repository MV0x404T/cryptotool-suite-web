// Light WebAudio sound effects (no assets). Respects the mute flag.
export type Sfx = 'tick' | 'step' | 'swap' | 'done' | 'click' | 'theme';

let ctx: AudioContext | null = null;
let muted = false;
let lastTick = 0;

export const setMuted = (m: boolean) => { muted = m; };

function ac(): AudioContext | null {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, to?: number) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(kind: Sfx) {
  if (muted) return;
  const now = performance.now();
  switch (kind) {
    case 'tick':
      if (now - lastTick < 45) return;
      lastTick = now;
      tone(1500, 0.035, 'square', 0.012);
      break;
    case 'step':
      tone(520, 0.09, 'sine', 0.04, 0, 780);
      break;
    case 'swap':
      tone(420, 0.12, 'triangle', 0.05, 0, 760);
      tone(760, 0.12, 'triangle', 0.04, 0.1, 420);
      break;
    case 'click':
      tone(900, 0.05, 'triangle', 0.035);
      break;
    case 'theme':
      tone(300, 0.35, 'sawtooth', 0.02, 0, 900);
      break;
    case 'done':
      tone(523, 0.18, 'sine', 0.05, 0);
      tone(659, 0.18, 'sine', 0.05, 0.1);
      tone(784, 0.3, 'sine', 0.05, 0.2);
      break;
  }
}
