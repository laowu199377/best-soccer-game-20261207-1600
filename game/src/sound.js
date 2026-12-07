// Tiny synthesised sounds (WebAudio, no files): a kick thump, a pass tick, the
// referee's whistle and a crowd swell on a goal. Everything is guarded: audio only
// starts after a user gesture, and a missing AudioContext never breaks the game.

let ctx = null;
let master = null;

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || !master) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish; a failure never stops play.
  }
}

function noise(dur, gain, lowpass) {
  if (!ctx || !master) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  } catch {
    // Sound is garnish; a failure never stops play.
  }
}

export function playKick(hard) {
  tone(hard ? 130 : 170, 0.09, 'sine', hard ? 0.9 : 0.5, 60);
}

export function playPass() {
  tone(520, 0.05, 'triangle', 0.25, 380);
}

export function playWhistle(long) {
  tone(2350, long ? 0.7 : 0.25, 'square', 0.16);
  tone(2480, long ? 0.7 : 0.25, 'square', 0.1);
}

export function playGoal() {
  noise(1.4, 0.7, 900);
  tone(660, 0.5, 'triangle', 0.2, 880);
}
