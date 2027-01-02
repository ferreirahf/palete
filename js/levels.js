// Turns a picture into three queues that are certain to have a solution: the level is played
// through once, and the order in which that run took its spheres is dealt into the queues.
import { makePicture, rngFrom } from './pictures.js';

// What a sphere faces along one lap: up the bottom edge's columns, the right edge's rows, and so on.
export function laneDot(grid, N, side, i) {
  let k, d;
  if (side === 0) { k = (N - 1) * N + i; d = -N; }            // bottom, going right
  else if (side === 1) { k = (N - 1 - i) * N + N - 1; d = -1; } // right, going up
  else if (side === 2) { k = N - 1 - i; d = N; }               // top, going left
  else { k = i * N; d = 1; }                                   // left, going down
  for (let n = 0; n < N; n++, k += d) if (grid[k] !== '.') return k;
  return -1;
}
// Flies one lap; clears dots from `grid` and returns how many were hit.
export function lap(grid, N, color, cap) {
  let hit = 0;
  for (let side = 0; side < 4; side++) for (let i = 0; i < N && hit < cap; i++) {
    const k = laneDot(grid, N, side, i);
    if (k >= 0 && grid[k] === color) { grid[k] = '.'; hit++; }
  }
  return hit;
}

function split(total, size, rnd) {
  const out = [];
  while (total > 0) {
    let n = Math.max(1, Math.round(size * (.6 + rnd() * .8)));
    if (total - n < size * .4) n = total;
    out.push(n); total -= n;
  }
  return out;
}

function playThrough(px, N, size, rnd, spare) {
  const grid = [...px], pool = {}, slots = [], order = [];
  for (const c of grid) if (c !== '.') pool[c] = (pool[c] || 0) + 1;
  for (const c in pool) pool[c] = split(pool[c], size, rnd);
  let left = grid.filter(c => c !== '.').length;
  while (left) {
    const moves = [];
    slots.forEach((s, i) => { const gain = lap([...grid], N, s.c, s.n); if (gain) moves.push({ i, s, gain, w: gain === s.n ? 60 : 4 * gain / s.n + slots.length }); });
    for (const c in pool) if (pool[c].length && !slots.some(s => s.c === c)) {
      const reach = lap([...grid], N, c, 1e9); if (!reach) continue;
      pool[c].forEach((n, j) => { if (n <= reach || slots.length < 4 - spare) moves.push({ c, j, s: { c, n }, gain: Math.min(n, reach), w: n <= reach ? 8 : 1.5 * reach / n }); });
    }
    if (!moves.length) return null;
    let r = rnd() * moves.reduce((a, m) => a + m.w, 0), m = moves[0];
    for (m of moves) if ((r -= m.w) <= 0) break;
    left -= lap(grid, N, m.s.c, m.s.n);
    const n = m.s.n - m.gain;
    if (m.c) { pool[m.c].splice(m.j, 1); order.push({ c: m.c, n: m.s.n }); if (n) slots.push({ c: m.c, n }); }
    else if (n) m.s.n = n; else slots.splice(m.i, 1);
  }
  return order;
}

// A simple player: always sends the sphere that looks best right now, with some carelessness.
// Returns the share of the picture it cleared (1 = won).
export function rehearse(px, N, queues, rnd, sloppy) {
  const g = [...px], q = queues.map(a => a.map(s => ({ ...s }))), slots = [];
  const all = g.filter(c => c !== '.').length; let left = all;
  for (let n = 0; left && n < 3000; n++) {
    let best = null;
    const look = (s, from) => {
      const gain = lap([...g], N, s.c, s.n);
      if (from < 0 && !gain) return;
      const score = (gain === s.n ? 100 : 0) + (from < 0 ? 5 : 0) + 20 * gain / s.n + rnd() * sloppy;
      if (!best || score > best.score) best = { s, from, gain, score };
    };
    slots.forEach(s => look(s, -1)); q.forEach((a, i) => a[0] && look(a[0], i));
    left -= lap(g, N, best.s.c, best.s.n); best.s.n -= best.gain;
    if (best.from >= 0) {
      q[best.from].shift();
      if (best.s.n) { if (slots.length === 4) break; slots.push(best.s); }
    } else if (!best.s.n) slots.splice(slots.indexOf(best.s), 1);
  }
  return 1 - left / all;
}

function deal(order, rnd) {
  const queues = [[], [], []];
  for (const s of order) {
    // Keep the queues of similar length, with some disorder.
    const byLen = [...queues].sort((a, b) => a.length - b.length);
    byLen[Math.floor(rnd() * rnd() * queues.length)].push(s);
  }
  return queues;
}

export function makeLevel(level, seed, hard = 1) {
  const pic = makePicture(level, seed, hard), rnd = rngFrom(seed ^ 0x9e3779b9);
  const total = [...pic.px].filter(c => c !== '.').length;
  const spheres = hard * (level <= 30 ? 7 + level * 1.5 : Math.min(hard > 1 ? 64 : 90, 52 + (level - 30) * .4));
  const eff = level * hard;
  let size = Math.max(6, total / spheres);
  const solve = () => {
    for (let t = 1; ; t++) {
      const order = playThrough(pic.px, pic.N, size, rnd, eff < 12 ? 2 : eff < 30 ? 1 : 0);
      if (order) return order;
      if (t % 25 === 0) size = Math.max(1, size * .8);
    }
  };
  // Past level 24, several arrangements are tried and the one that trips a simple player soonest is kept.
  const tries = eff < 24 ? 1 : Math.min(hard > 1 ? 5 : 8, 1 + Math.floor((eff - 18) / 6));
  let best = null;
  for (let i = 0; i < tries; i++) {
    const order = solve(), queues = deal(order, rnd);
    const ease = tries > 1 ? rehearse(pic.px, pic.N, queues, rnd, 0) + rehearse(pic.px, pic.N, queues, rnd, 40) : 0;
    if (!best || ease < best.ease) best = { order, queues, ease };
  }
  return { ...pic, level, queues: best.queues, order: best.order };
}
