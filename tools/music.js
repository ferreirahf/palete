// Composes the original action soundtrack. tools/music.py runs this in a browser and saves audio/music.mp3.
const BPM = 152, BEAT = 60 / BPM, S16 = BEAT / 4, BARS = 32, LEN = BARS * 4 * BEAT, TAIL = 1;
const hz = m => 440 * 2 ** ((m - 69) / 12);
//              Em  Em  C   D   Em  G   Am  B
const ROOTS = [40, 40, 36, 38, 40, 43, 45, 47];
const MINOR = [1, 1, 0, 0, 1, 0, 1, 0];
const THEME = [ // [step in 16ths over 4 bars, note, length]
  [0, 76, 6], [6, 79, 2], [8, 83, 8], [16, 81, 4], [20, 79, 4], [24, 78, 8], [32, 79, 6], [38, 76, 2], [40, 72, 8], [48, 74, 4], [52, 78, 4], [56, 81, 7],
];
const ANSWER = [
  [0, 83, 6], [6, 81, 2], [8, 79, 4], [12, 76, 4], [16, 79, 6], [22, 83, 2], [24, 86, 8], [32, 84, 4], [36, 83, 4], [40, 81, 4], [44, 79, 4], [48, 78, 8], [56, 75, 3], [60, 78, 3],
];

export async function renderLoop(rate = 44100) {
  const Ctx = self.OfflineAudioContext || self.webkitOfflineAudioContext;
  const ac = new Ctx(1, Math.ceil((LEN + TAIL) * rate), rate);
  const bus = ac.createDynamicsCompressor(); bus.threshold.value = -14; bus.ratio.value = 5;
  bus.attack.value = .004; bus.release.value = .12; bus.connect(ac.destination);
  const noise = ac.createBuffer(1, rate, rate), nd = noise.getChannelData(0);
  let z = 12345; for (let i = 0; i < rate; i++) { z = (z * 1103515245 + 12345) & 0x7fffffff; nd[i] = z / 0x3fffffff - 1; }
  const filter = (type, f, q = .7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(bus); return n; };
  const bassF = filter('lowpass', 620, 5), padF = filter('lowpass', 1500), arpF = filter('lowpass', 2600), leadF = filter('lowpass', 3400), snareF = filter('highpass', 1300), hatF = filter('highpass', 7500);
  // The bass filter opens over each 8 bars, which builds tension.
  for (let b = 0; b < BARS; b += 8) { bassF.frequency.setValueAtTime(480, b * 4 * BEAT); bassF.frequency.linearRampToValueAtTime(1500, (b + 8) * 4 * BEAT - .01); }
  const env = (to, t, len, vol, a = .004) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, len * .6)); g.gain.linearRampToValueAtTime(0, t + len); g.connect(to); return g; };
  const tone = (to, type, f, t, len, vol, cents = 0, a) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(env(to, t, len, vol, a)); o.start(t); o.stop(t + len + .01); return o; };
  const hiss = (to, t, len, vol) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = noise; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(g); g.connect(to); s.start(t, t % .5); s.stop(t + len); };
  const drum = (t, hi, lo, len, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(hi, t); o.frequency.exponentialRampToValueAtTime(lo, t + len * .5); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len); };

  for (let b = 0; b < BARS; b++) {
    const t0 = b * 4 * BEAT, root = ROOTS[b % 8], third = MINOR[b % 8] ? 3 : 4, part = Math.floor(b / 8), fill = b % 8 === 7;
    for (let s = 0; s < 16; s++) {
      const t = t0 + s * S16;
      if (s % 4 !== 1) tone(bassF, 'sawtooth', hz(root - (s % 8 === 6 ? 0 : 12) + (s === 14 ? 7 : 0)), t, S16 * .92, s % 4 ? .26 : .36); // galloping bass
      if ((s % 4 === 0 || s === 10) && !(part === 2 && b % 8 < 4 && s % 8)) drum(t, 165, 44, .2, .85);
      if (s % 8 === 4) { hiss(snareF, t, .16, .5); drum(t, 240, 170, .1, .35); }
      hiss(hatF, t, s % 4 === 2 ? .09 : .035, s % 4 === 2 ? .22 : .11);
      if (fill && s >= 10) { drum(t, 300 - (s - 10) * 30, 90, .16, .5); hiss(snareF, t, .07, .25); }
      if (part % 2 === 0) { const n = [0, 7, 12, 12 + third, 19, 12 + third, 12, 7][s % 8]; tone(arpF, 'square', hz(root + 24 + n), t, S16 * .8, .055); }
    }
    for (const n of [0, third, 7]) for (const d of [-9, 9]) tone(padF, 'sawtooth', hz(root + 12 + n), t0, 4 * BEAT * .97, .035, d, .03);
    if (b % 8 === 0) hiss(hatF, t0, .9, .35);
  }
  for (const [bar, tune, vol] of [[8, THEME, .13], [12, ANSWER, .13], [16, THEME, .07], [20, ANSWER, .07], [24, THEME, .14], [28, ANSWER, .14]])
    for (const [s, n, l] of tune) { const t = bar * 4 * BEAT + s * S16; tone(leadF, 'sawtooth', hz(n), t, l * S16 * .95, vol * .7, -6, .01); tone(leadF, 'square', hz(n), t, l * S16 * .95, vol * .45, 6, .01); if (bar >= 24) tone(leadF, 'square', hz(n - 12), t, l * S16 * .95, vol * .4, 0, .01); }

  const full = await ac.startRendering(), x = full.getChannelData(0), n = Math.round(LEN * rate);
  const y = x.slice(0, n); for (let i = n; i < x.length; i++) y[i - n] += x[i]; // the last echoes fold into the start
  let peak = 0; for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i] * 2.4); // glue and loudness
   for (const v of y) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < n; i++) y[i] *= .9 / peak;
  return { samples: y, rate };
}
