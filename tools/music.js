// Composes all the sounds. tools/music.py runs this in a browser and saves them in audio/.
const hz = m => 440 * 2 ** ((m - 69) / 12);
const random = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function studio(seconds, rate, room, wetness) {
  const ac = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate), rnd = random(77);
  const out = ac.createGain(), wet = ac.createGain(), rev = ac.createConvolver(); out.connect(ac.destination);
  const ir = ac.createBuffer(1, room * rate, rate), d = ir.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * (1 - i / d.length) ** 3;
  rev.buffer = ir; wet.gain.value = wetness; out.connect(rev); rev.connect(wet); wet.connect(ac.destination);
  const noise = ac.createBuffer(1, rate * 4, rate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const filter = (type, f, q = .7, to = out) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  // A note that is struck and fades, like a mallet or a bell.
  const pluck = (to, f, t, len, vol, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len); };
  // A note that swells in and out.
  const swell = (to, f, t, len, vol, type = 'triangle', edge = .6, cents = 0) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = cents;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + edge); g.gain.setValueAtTime(vol, t + len - edge); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len); return { o, g }; };
  const hiss = (to, t, len, vol) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = noise; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(g); g.connect(to); s.start(t, rnd() * 3); s.stop(t + len); };
  return { ac, out, rnd, noise, filter, pluck, swell, hiss };
}
function level(x, peak) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / p; return x; }

// Calm, warm loop: 24 bars at 96 beats a minute = exactly 60 seconds.
export async function music(rate) {
  const BEAT = 60 / 96, BAR = 4 * BEAT, BARS = 24, LEN = BARS * BAR, S = studio(LEN + 4, rate, 2.2, .05);
  const pad = S.filter('lowpass', 900), soft = S.filter('lowpass', 2400), air = S.filter('bandpass', 6500, .6);
  //              Dmaj7             Bm7               Gmaj7             A6
  const CHORDS = [[50, 57, 61, 66], [47, 57, 62, 66], [43, 55, 59, 66], [45, 57, 61, 66]];
  const LATER = [[52, 55, 59, 62], [45, 55, 61, 64], [50, 57, 61, 66], [47, 57, 62, 66]]; // Em7 A7 D Bm7
  const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
  const TUNE = [[0, 78, 3], [3, 76, 1], [4, 74, 4], [8, 73, 3], [11, 74, 1], [12, 69, 4], [16, 71, 3], [19, 74, 1], [20, 78, 4], [24, 76, 6]];
  const TUNE2 = [[0, 79, 3], [3, 78, 1], [4, 76, 4], [8, 73, 2], [10, 76, 2], [12, 81, 4], [16, 78, 3], [19, 76, 1], [20, 74, 4], [24, 71, 3], [27, 73, 1], [28, 74, 4]];
  for (let b = 0; b < BARS; b++) {
    const t0 = b * BAR, part = Math.floor(b / 8), c = (part === 1 ? LATER : CHORDS)[b % 4];
    for (const n of c.slice(1)) for (const d of [-5, 5]) S.swell(pad, hz(n), t0, BAR * 1.12, .045, 'sawtooth', .7, d);
    S.pluck(soft, hz(c[0] - 12), t0, 1.7, .3, 'triangle'); S.pluck(soft, hz(c[0] - 12), t0 + 2.5 * BEAT, 1.1, .2, 'triangle');
    for (let s = 0; s < 8; s++) { // marimba
      const t = t0 + s * BEAT / 2 + (s % 2 ? .018 : 0), f = hz(c[ARP[s]] + 12), v = s % 4 ? .1 : .14;
      S.pluck(S.out, f, t, .75, v); S.pluck(S.out, f * 4, t, .14, v * .22);
    }
    if (b >= 4) { S.pluck(S.out, 62, t0, .28, .32); S.pluck(S.out, 62, t0 + 2 * BEAT, .28, .24); for (const s of [1, 3, 5, 7]) S.hiss(air, t0 + s * BEAT / 2, .09, .07); }
  }
  for (const [bar, tune, vol] of [[8, TUNE2, .1], [16, TUNE, .1]]) for (const [beat, n, len] of tune) { // soft bell
    const t = bar * BAR + beat * BEAT, l = Math.max(1.4, len * BEAT * 1.3); S.pluck(S.out, hz(n), t, l, vol); S.pluck(S.out, hz(n + 12), t, l * .6, vol * .25); S.pluck(S.out, hz(n) * 3, t, .2, vol * .12); }
  const x = (await S.ac.startRendering()).getChannelData(0), n = Math.round(LEN * rate), y = x.slice(0, n);
  for (let i = n; i < x.length; i++) y[i - n] += x[i]; // the last echoes fold into the start
  return level(y, .85);
}

// A small crowd: cheering voices, applause and a bright run of bells.
export async function cheer(rate) {
  const S = studio(4.2, rate, 1.4, .07), { ac, rnd } = S;
  const mouth = ac.createGain(); mouth.gain.value = 1;
  for (const [f, q, g] of [[750, 5, 1], [1250, 6, .8], [2700, 7, .35]]) { const v = ac.createGain(); v.gain.value = g; v.connect(S.out); mouth.connect(S.filter('bandpass', f, q, v)); }
  for (let i = 0; i < 46; i++) {
    const t = rnd() ** 1.6 * 1.5, len = .8 + rnd() * 1.3, base = (rnd() < .5 ? 190 : 330) * (.8 + rnd() * .55), { o, g } = S.swell(mouth, base, t, len, .05, 'sawtooth', .16);
    o.frequency.setValueAtTime(base * .8, t); o.frequency.linearRampToValueAtTime(base * (1.25 + rnd() * .3), t + len * .35); o.frequency.linearRampToValueAtTime(base * .85, t + len);
    const lfo = ac.createOscillator(), a = ac.createGain(); lfo.frequency.value = 5 + rnd() * 3; a.gain.value = base * .02; lfo.connect(a); a.connect(o.frequency); lfo.start(t); lfo.stop(t + len);
  }
  const roar = ac.createBufferSource(), rg = ac.createGain(); roar.buffer = S.noise; rg.gain.setValueAtTime(0, 0); rg.gain.linearRampToValueAtTime(.16, .35); rg.gain.setValueAtTime(.16, 1.5); rg.gain.linearRampToValueAtTime(0, 3.6);
  roar.connect(rg); rg.connect(S.filter('bandpass', 1100, .6)); roar.start();
  const clap = S.filter('bandpass', 1700, .9), clap2 = S.filter('bandpass', 2600, 1.2);
  for (let i = 0; i < 330; i++) { const t = .1 + rnd() * 3.3; S.hiss(rnd() < .5 ? clap : clap2, t, .03 + rnd() * .03, .5 * Math.min(1, (3.7 - t) / 1.8)); }
  [74, 78, 81, 86].forEach((n, i) => { S.pluck(S.out, hz(n), i * .11, i === 3 ? 1.5 : .5, .3); S.pluck(S.out, hz(n) * 2, i * .11, .4, .08); });
  return level((await ac.startRendering()).getChannelData(0), .9);
}

// Four sinking notes on a muted horn.
export async function lose(rate) {
  const S = studio(3, rate, 1, .05), { ac } = S;
  [[0, 58, .34], [.42, 57, .34], [.84, 56, .34], [1.26, 55, 1.25]].forEach(([t, n, len], i) => {
    const wah = S.filter('lowpass', 500, 4), { o } = S.swell(wah, hz(n), t, len, .5, 'sawtooth', .05);
    wah.frequency.setValueAtTime(350, t); wah.frequency.linearRampToValueAtTime(1500, t + len * .35); wah.frequency.linearRampToValueAtTime(320, t + len);
    if (i === 3) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 5.5; a.gain.value = 6; l.connect(a); a.connect(o.frequency); l.start(t); l.stop(t + len);
      o.frequency.setValueAtTime(hz(n), t + .5); o.frequency.linearRampToValueAtTime(hz(n - 2), t + len); }
  });
  return level((await ac.startRendering()).getChannelData(0), .8);
}
