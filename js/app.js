import { COLORS, makePicture } from './pictures.js';
import { makeLevel, laneDot } from './levels.js';

const $ = id => document.getElementById(id);
const APP = self.PALETE;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Saved data: localStorage, with a second copy in IndexedDB ---------- */
const KEY = 'palete';
let data = null;
const idb = mode => new Promise((ok, no) => {
  const r = indexedDB.open('palete', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onerror = () => no(r.error);
  r.onsuccess = () => ok(r.result.transaction('kv', mode).objectStore('kv'));
});
async function load() {
  let a = null, b = null;
  try { a = JSON.parse(localStorage.getItem(KEY)); } catch {}
  try { const kv = await idb('readonly'); b = await new Promise((ok, no) => { const r = kv.get(KEY); r.onsuccess = () => ok(r.result); r.onerror = no; }); } catch {}
  data = [a, b].filter(Boolean).sort((x, y) => (y.t || 0) - (x.t || 0))[0]
    || { salt: Math.floor(Math.random() * 2 ** 31), unlocked: 1, won: {}, variant: {}, game: null, checked: 0 };
}
function save() {
  if (!data) return;
  data.t = Date.now(); data.game = pack();
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
  const copy = structuredClone(data);
  idb('readwrite').then(kv => kv.put(copy, KEY)).catch(() => {});
}
// The picture of a level is random for each installation, and stays the same until you ask for a new one.
const seedOf = L => (Math.imul(data.salt ^ Math.imul(L, 0x9e3779b1), 0x85ebca6b) + (data.variant[L] || 0) * 7919) >>> 0;

/* ---------- Game ---------- */
let G = null;      // { level, name, N, px, grid, queues, slots, balls, left, state }
let shots = [], pops = [];
const SLOT = 4;

function start(level) {
  const l = makeLevel(level, seedOf(level));
  G = { level, name: l.name, N: l.N, px: l.px, grid: [...l.px], queues: l.queues.map(q => q.map(s => ({ c: s.c, n: s.n }))),
    slots: [null, null, null, null], balls: [], state: 'play', slide: [0, 0, 0, 0] };
  begin();
}
function begin() {
  G.left = G.grid.filter(c => c !== '.').length;
  shots = []; pops = [];
  $('levelName').textContent = 'Level ' + G.level; $('picName').textContent = G.name;
  layout(); save(); wake();
}
function pack() {
  if (!G) return data.game;
  return { level: G.level, name: G.name, N: G.N, px: G.px, grid: G.grid.join(''), queues: G.queues, slots: G.slots, state: G.state,
    balls: G.balls.map(({ c, n, u, at }) => ({ c, n, u, at: at === 'ring' ? 'ring' : 'gate' })) };
}
function unpack(s) {
  G = { ...s, grid: [...s.grid], slide: [0, 0, 0, 0], balls: s.balls.map(b => ({ ...b })) };
  begin();
}

function launch(from, i) {
  if (!G || G.state !== 'play') return;
  const s = from === 'queue' ? G.queues[i][0] : G.slots[i];
  if (!s) return;
  const p = from === 'queue' ? queuePos(i, 0) : slotPos(i);
  if (from === 'queue') { G.queues[i].shift(); G.slide[i] = 1; } else G.slots[i] = null;
  G.balls.push({ c: s.c, n: s.n, u: 0, at: 'in', t: 0, x0: p.x, y0: p.y });
  if (!data.played) data.played = true;
  save(); wake();
}

// With 4 spheres or fewer left there is always room, so they finish the picture by themselves.
const finishing = () => G.balls.length + G.slots.filter(Boolean).length + G.queues.reduce((a, q) => a + q.length, 0) <= SLOT;
const lapUnits = () => 4 * (G.N + V.corner);
function step(dt) {
  const speed = lapUnits() / (4 + G.N * .07);
  const gap = (V.r * 2 + 5) / V.cell;
  for (let i = 0; i < 4; i++) if (G.slide[i]) G.slide[i] = calm.matches ? 0 : Math.max(0, G.slide[i] - dt * 6);
  const auto = G.state === 'play' && finishing();
  if (auto) for (let i = 0; i < 4; i++) { if (G.slots[i]) launch('slot', i); while (G.queues[i].length) launch('queue', i); }
  for (const b of [...G.balls]) {
    if (b.at === 'in') { b.t += dt / .22; if (b.t >= 1) b.at = 'gate'; }
    if (b.at === 'gate') {
      if (G.balls.some(o => o.at === 'ring' && (o.u < gap || (auto && o.u > lapUnits() - gap)))) continue;
      b.at = 'ring'; b.u = 0;
    } else if (b.at === 'ring') {
      const before = b.u; b.u += speed * dt;
      fire(b, before, b.u);
      if (auto && b.u >= lapUnits()) { b.u -= lapUnits(); fire(b, 0, b.u); }
      if (!b.n) { const p = ringPos(b.u); pops.push({ x: p.x, y: p.y, c: b.c, t: 0, r: V.r * 2 }); G.balls.splice(G.balls.indexOf(b), 1); continue; }
      if (b.u >= lapUnits() && G.state === 'play') park(b);
    } else if (b.at === 'out') {
      b.t += dt / .22;
      if (b.t >= 1) { G.slots[b.slot] = { c: b.c, n: b.n }; G.balls.splice(G.balls.indexOf(b), 1); save(); }
    }
  }
  for (const s of shots) { s.t += dt / .13; if (s.t >= 1) { pops.push({ ...dotPos(s.k), c: s.c, t: 0, r: V.cell * .9 }); } }
  shots = shots.filter(s => s.t < 1);
  for (const p of pops) p.t += dt / .24;
  pops = pops.filter(p => p.t < 1);
  if (G.state === 'play' && !G.left && !shots.length) win();
}
function fire(b, from, to) {
  const { N } = G, side = N + V.corner;
  for (let s = 0; s < 4 && b.n; s++) {
    const a = Math.max(0, Math.ceil(from - s * side - .5)), z = Math.min(N - 1, Math.ceil(to - s * side - .5) - 1);
    for (let i = a; i <= z && b.n; i++) {
      const k = laneDot(G.grid, N, s, i);
      if (k < 0 || G.grid[k] !== b.c) continue;
      G.grid[k] = '.'; b.n--; G.left--; V.stale = true;
      const p = ringPos(s * side + i + .5);
      shots.push({ x: p.x, y: p.y, k, c: b.c, t: 0 });
    }
  }
}
function park(b) {
  const taken = new Set(G.balls.filter(o => o.at === 'out').map(o => o.slot));
  const i = G.slots.findIndex((s, j) => !s && !taken.has(j));
  const p = ringPos(lapUnits());
  if (i < 0) { b.u = lapUnits(); return lose(b); }
  Object.assign(b, { at: 'out', slot: i, t: 0, x0: p.x, y0: p.y });
}
function win() {
  G.state = 'won';
  data.won[G.level] = 1; data.unlocked = Math.max(data.unlocked, G.level + 1);
  save(); setTimeout(showResult, 350);
}
function lose(b) { G.state = 'lost'; G.stuck = b; save(); setTimeout(showResult, 700); }

/* ---------- Layout and drawing ---------- */
const cv = $('view'), cx = cv.getContext('2d');
const V = { sprites: {}, stale: true };
function layout() {
  if (!G) return;
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
  if (!W || !H) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const B = Math.min(W - 12, H * .56);
  // Board (dots) + ring around it.
  const L = B / 1.27, d = L * .074;
  Object.assign(V, { W, H, dpr, B, L, d, r: L * .052, cell: L / G.N, x: W / 2 - L / 2, y: 4 + (B - L) / 2, stale: true, sprites: {} });
  V.corner = Math.PI / 2 * d / V.cell;
  V.R = Math.min(W / 4 * .36, 32, (H - B) * .08);
  V.colW = Math.min(W / 4.3, V.R * 3.6);
  V.slotY = B + 8 + V.R + 8;
  V.qY = V.slotY + V.R * 2 + 22;
  V.qStep = V.R * 1.86 + 4;
  const taps = $('taps'), size = Math.max(44, V.R * 2 + 6);
  if (!taps.children.length) for (let i = 0; i < 8; i++) {
    const el = document.createElement('button');
    el.onpointerdown = e => { e.preventDefault(); launch(i < 4 ? 'slot' : 'queue', i % 4); };
    el.onclick = e => { if (!e.detail) launch(i < 4 ? 'slot' : 'queue', i % 4); }; // keyboard, VoiceOver
    taps.append(el);
  }
  [...taps.children].forEach((el, i) => {
    const p = i < 4 ? slotPos(i) : queuePos(i - 4, 0), w = Math.max(size, V.colW - 4);
    el.style.cssText = `left:${p.x - w / 2}px;top:${p.y - size / 2}px;width:${w}px;height:${size}px`;
  });
}
const slotPos = i => ({ x: V.W / 2 + (i - 1.5) * V.colW, y: V.slotY });
const queuePos = (i, n) => ({ x: V.W / 2 + (i - 1.5) * V.colW, y: V.qY + n * V.qStep });
const dotPos = k => ({ x: V.x + (k % G.N + .5) * V.cell, y: V.y + (Math.floor(k / G.N) + .5) * V.cell });
function ringPos(u) {
  const { N } = G, K = V.corner, { x, y, L, d, cell } = V;
  let s = Math.floor(u / (N + K)), v = u - s * (N + K); if (s > 3) { s = 3; v = N + K; }
  let a, b; // along the side, and outwards from it
  if (v <= N) { a = v * cell; b = d; } else { const t = (v - N) / K * Math.PI / 2; a = L + d * Math.sin(t); b = d * Math.cos(t); }
  return [{ x: x + a, y: y + L + b }, { x: x + L + b, y: y + L - a }, { x: x + L - a, y: y - b }, { x: x - b, y: y + a }][s];
}
function circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); }
const dark = c => 'wylsapoe'.includes(c);
function sprite(c, r) {
  const id = c + r.toFixed(1);
  if (V.sprites[id]) return V.sprites[id];
  const el = document.createElement('canvas'), q = V.dpr, s = (r + 3) * 2; el.width = el.height = s * q;
  const g = el.getContext('2d'); g.scale(q, q); g.translate(s / 2, s / 2);
  circle(g, 0, 1.6, r, 'rgb(28 43 63 / .28)');
  const f = g.createRadialGradient(-r * .35, -r * .45, r * .1, 0, 0, r * 1.05);
  f.addColorStop(0, `color-mix(in srgb, ${COLORS[c]} 62%, white)`); f.addColorStop(.42, COLORS[c]); f.addColorStop(1, `color-mix(in srgb, ${COLORS[c]} 80%, #1c2b3f)`);
  circle(g, 0, 0, r, f);
  return V.sprites[id] = el;
}
function ball(c, n, x, y, r, alpha = 1) {
  const el = sprite(c, r), s = el.width / V.dpr;
  cx.globalAlpha = alpha; cx.drawImage(el, x - s / 2, y - s / 2, s, s);
  cx.fillStyle = dark(c) ? '#1c2b3f' : '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.font = `800 ${r * (n > 99 ? .78 : .98)}px ui-rounded, system-ui, sans-serif`;
  cx.fillText(n, x, y + r * .05); cx.globalAlpha = 1;
}
function dent(x, y, r) { circle(cx, x, y + 1.5, r, '#f9fbfc'); circle(cx, x, y, r, '#c3d0d9'); }
function paintDots(g, px, N, size, skip) {
  const cell = size / N;
  for (let k = 0; k < N * N; k++) if (px[k] !== '.' && !skip?.has(k)) {
    const x = (k % N + .5) * cell, y = (Math.floor(k / N) + .5) * cell;
    circle(g, x, y, cell * .45, COLORS[px[k]]);
    if (px[k] === 'k') { g.strokeStyle = '#77869c'; g.lineWidth = cell * .07; g.stroke(); }
  }
}
function draw() {
  const { dpr, W, H, x, y, L, d, r, R } = V;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
  // Glazed rim, groove for the spheres, slate board.
  const box = (m, rad, fill) => { cx.beginPath(); cx.roundRect(x - m, y - m, L + 2 * m, L + 2 * m, rad); cx.fillStyle = fill; cx.fill(); };
  const out = d + r + 3;
  box(out + 3, out + 5, '#f6f9fb'); box(out, out + 2, '#c3d0d9'); box(d - r - 1, 6, '#34445a');
  cx.strokeStyle = '#eef3f6'; cx.lineWidth = 2; cx.lineCap = cx.lineJoin = 'round';
  for (let s = 0; s < 4; s++) for (const f of [.25, .5, .75]) {
    const u = s * (G.N + V.corner) + G.N * f, p = ringPos(u), a = ringPos(u + .01);
    cx.save(); cx.translate(p.x, p.y); cx.rotate(Math.atan2(a.y - p.y, a.x - p.x)); cx.beginPath(); cx.moveTo(-3, -4); cx.lineTo(2, 0); cx.lineTo(-3, 4); cx.stroke(); cx.restore();
  }
  if (V.stale) {
    V.layer ||= document.createElement('canvas'); V.layer.width = V.layer.height = Math.ceil(L * dpr);
    const g = V.layer.getContext('2d'); g.scale(dpr, dpr); paintDots(g, G.grid, G.N, L); V.stale = false;
  }
  cx.drawImage(V.layer, x, y, L, L);
  for (const s of shots) {
    const p = dotPos(s.k); circle(cx, p.x, p.y, V.cell * .45, COLORS[s.c]);
    circle(cx, s.x + (p.x - s.x) * s.t, s.y + (p.y - s.y) * s.t, Math.max(3, V.cell * .3), COLORS[s.c]);
  }
  for (let i = 0; i < SLOT; i++) { const p = slotPos(i); dent(p.x, p.y, R + 5); const s = G.slots[i]; if (s) ball(s.c, s.n, p.x, p.y, R); }
  // Queues: the front one is full size, the rest wait behind it.
  const room = Math.max(1, Math.floor((H - V.qY - R) / V.qStep) + 1);
  for (let i = 0; i < 4; i++) {
    const q = G.queues[i], fits = q.length <= room ? q.length : room - 1;
    dent(queuePos(i, 0).x, V.qY, R + 3);
    for (let n = Math.min(fits, q.length) - 1; n >= 0; n--) {
      const p = queuePos(i, n + (G.slide[i] || 0));
      ball(q[n].c, q[n].n, p.x, p.y, n ? R * .86 : R, 1);
    }
    if (q.length > fits) {
      const p = queuePos(i, fits); cx.fillStyle = '#52647a'; cx.font = `700 ${Math.max(14, R * .62)}px ui-rounded, system-ui, sans-serif`;
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('+' + (q.length - fits), p.x, p.y - 2);
    }
  }
  const ease = t => 1 - (1 - t) ** 3;
  for (const b of G.balls) {
    let p, s = r;
    if (b.at === 'ring') p = ringPos(b.u);
    else if (b.at === 'gate') p = ringPos(0);
    else {
      const t = ease(Math.min(1, b.t)), to = b.at === 'in' ? ringPos(0) : slotPos(b.slot);
      p = { x: b.x0 + (to.x - b.x0) * t, y: b.y0 + (to.y - b.y0) * t }; s = b.at === 'in' ? R + (r - R) * t : r + (R - r) * t;
    }
    if (b === G.stuck) { const q = calm.matches ? 0 : 3 * Math.sin(performance.now() / 22); circle(cx, p.x + q, p.y, s + 4, '#e3342f'); p = { x: p.x + q, y: p.y }; }
    ball(b.c, b.n, p.x, p.y, s);
  }
  for (const p of pops) { cx.globalAlpha = 1 - p.t; cx.strokeStyle = COLORS[p.c]; cx.lineWidth = Math.max(1.5, p.r * .22 * (1 - p.t)); cx.beginPath(); cx.arc(p.x, p.y, p.r * (.4 + .6 * p.t), 0, 7); cx.stroke(); cx.globalAlpha = 1; }
}
const NAMES = { r: 'red', o: 'orange', y: 'yellow', l: 'lime', g: 'green', t: 'teal', s: 'sky blue', b: 'blue', v: 'purple', p: 'pink', m: 'magenta', n: 'brown', w: 'white', k: 'black', a: 'peach', e: 'grey' };
function label() {
  [...$('taps').children].forEach((el, i) => {
    const s = i < 4 ? G.slots[i] : G.queues[i - 4][0], where = i < 4 ? 'Slot ' + (i + 1) : 'Queue ' + (i - 3);
    const text = s ? `${where}: ${NAMES[s.c]}, ${s.n}` : where + ': empty';
    if (el.ariaLabel !== text) { el.setAttribute('aria-label', text); el.ariaLabel = text; el.disabled = !s; }
  });
  const hint = $('hint'), show = !data.played && G.level === 1;
  if (hint.hidden === show) { hint.hidden = !show; hint.textContent = 'Tap a sphere at the front of a queue'; }
}

/* The loop only runs while something moves, to spare the battery. */
let raf = 0, last = 0;
function wake() { if (!raf && G) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; raf = 0;
  const paused = document.querySelector('dialog[open]');
  if (!paused && (G.state === 'play' || shots.length || pops.length)) step(dt);
  draw(); label();
  const busy = G.state === 'play' ? G.balls.length || shots.length || pops.length || G.slide.some(Boolean) : shots.length || pops.length || G.state === 'lost';
  if (busy && !paused) raf = requestAnimationFrame(frame);
}

/* ---------- Dialogs ---------- */
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('close', wake);
  d.addEventListener('click', e => { if (e.target.dataset.close !== undefined || (e.target === d && d.id !== 'result' && e.clientY < d.getBoundingClientRect().top)) d.close(); });
});
$('result').addEventListener('cancel', e => e.preventDefault());
let resultAlt = null, resultMain = null;
function showResult() {
  if ($('result').open || !G || G.state === 'play') return;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const won = G.state === 'won', g = $('resultPic').getContext('2d');
  g.clearRect(0, 0, 480, 480); g.save(); g.translate(30, 30); paintDots(g, won ? G.px : G.grid, G.N, 420); g.restore();
  $('resultTitle').textContent = won ? G.name + ' cleared' : 'No free slot';
  $('resultText').textContent = won ? `Level ${G.level + 1} is unlocked.` : `A sphere came back and all 4 slots were full. ${G.left} dots were left.`;
  $('resultMain').textContent = won ? `Play level ${G.level + 1}` : 'Try again';
  $('resultAlt').textContent = won ? 'Play this level again' : 'Try a new picture';
  const L = G.level;
  const fresh = () => { data.variant[L] = (data.variant[L] || 0) + 1; start(L); };
  resultMain = () => start(won ? L + 1 : L);
  resultAlt = won ? () => start(L) : fresh;
  $('result').showModal();
}
$('resultMain').onclick = () => { $('result').close(); resultMain(); };
$('resultAlt').onclick = () => { $('result').close(); resultAlt(); };
$('restartBtn').onclick = () => $('confirm').showModal();
$('confirmYes').onclick = () => { $('confirm').close(); start(G.level); };
$('levelBtn').onclick = () => {
  const box = $('levelGrid'); box.textContent = '';
  for (let L = 1; L <= data.unlocked + 3; L++) {
    const b = document.createElement('button'), open = L <= data.unlocked;
    let face;
    if (data.won[L]) {
      const pic = makePicture(L, seedOf(L)); face = document.createElement('canvas'); face.width = face.height = 160;
      const g = face.getContext('2d'); g.translate(12, 12); paintDots(g, pic.px, pic.N, 136);
      b.setAttribute('aria-label', `Level ${L}, ${pic.name}, cleared`);
    } else {
      face = document.createElement('span'); face.className = 'blank' + (open ? '' : ' shut'); face.textContent = open ? '?' : '';
      if (!open) face.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3"/></svg>';
      b.setAttribute('aria-label', `Level ${L}, ${open ? 'not cleared yet' : 'locked'}`);
    }
    b.append(face, String(L)); b.disabled = !open;
    if (L === G.level) b.setAttribute('aria-current', 'true');
    b.onclick = () => { $('levels').close(); if (L !== G.level || G.state !== 'play') start(L); };
    box.append(b);
  }
  $('levels').showModal();
  box.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
};
let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600); }

/* ---------- Updates: checked on every open, and on demand ---------- */
let reg = null, reloading = false;
const hadWorker = !!navigator.serviceWorker?.controller;
const reload = () => { if (!reloading) { reloading = true; save(); location.reload(); } };
// Resolves to true when a newer version is on its way (the page reloads by itself once it is ready).
async function check() {
  if (!reg) throw new Error('no worker');
  await reg.update();
  data.checked = Date.now(); save(); showInfo();
  return !!(reg.installing || reg.waiting);
}
function showInfo() {
  $('infoTitle').textContent = APP.name; $('infoVersion').textContent = APP.version; $('infoAuthor').textContent = APP.author;
  $('infoChecked').textContent = data.checked ? new Date(data.checked).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not yet';
}
$('infoBtn').onclick = () => { showInfo(); $('updateText').textContent = 'Your levels are kept.'; $('info').showModal(); };
$('updateBtn').onclick = async () => {
  const btn = $('updateBtn'), say = t => { $('updateText').textContent = t; };
  btn.disabled = true; say('Downloading the latest version…');
  try {
    if (await check()) { setTimeout(() => { btn.disabled = false; say('The download stopped. Try again.'); }, 30000); return; }
    const worker = reg.active, ch = new MessageChannel();
    const answer = await new Promise((ok, no) => { ch.port1.onmessage = e => ok(e.data); setTimeout(no, 30000); worker.postMessage('redownload', [ch.port2]); });
    if (answer !== 'ok') throw new Error(answer);
    sessionStorage.setItem('forced', '1'); reload();
  } catch { btn.disabled = false; say('Could not reach the server. Connect to the internet and try again.'); }
};
async function updates() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadWorker) reload(); });
  reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  await navigator.serviceWorker.ready;
  check().catch(() => {});
}

/* ---------- Start ---------- */
addEventListener('resize', () => { layout(); wake(); });
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { wake(); check().catch(() => {}); } });
document.addEventListener('gesturestart', e => e.preventDefault());

await load();
if (data.game && data.game.state !== 'won') unpack(data.game); else start(data.game ? data.game.level + 1 : data.unlocked);
if (G.state === 'lost') showResult();
if (data.version && data.version !== APP.version) toast('Updated to version ' + APP.version);
else if (sessionStorage.getItem('forced')) toast('Version ' + APP.version + ' downloaded again');
sessionStorage.removeItem('forced');
data.version = APP.version; save();
navigator.storage?.persist?.().catch(() => {});
updates().catch(() => {});
