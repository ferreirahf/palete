// Checks that levels are solvable, and how often a simple player beats them.
import { makeLevel, rehearse } from '../js/levels.js';
import { rngFrom } from '../js/pictures.js';
const SEEDS = +process.argv[2] || 20;

// Replays the built-in solution through the real queues and the real 4-slot rule.
function solvable(l) {
  const at = [0, 0, 0, 0]; let states = 1;
  const need = {}, have = {};
  for (const c of l.px) if (c !== '.') need[c] = (need[c] || 0) + 1;
  for (const s of l.queues.flat()) have[s.c] = (have[s.c] || 0) + s.n;
  if (JSON.stringify(Object.entries(need).sort()) !== JSON.stringify(Object.entries(have).sort())) return false;
  for (const s of l.order) { const q = l.queues.findIndex((q, i) => q[at[i]] === s); if (q < 0) return false; at[q]++; }
  return true;
}
let bad = 0;
for (const hard of [1, 1.5, 2]) { console.log(`\n--- difficulty x${hard}`);
for (const L of [1, 2, 3, 5, 8, 12, 16, 20, 25, 30, 40, 60, 100, 500]) {
  let ok = 0, win = 0, slop = 0, sph = 0, col = 0, ms = 0, dots = 0;
  for (let s = 0; s < SEEDS; s++) {
    const t = performance.now(), l = makeLevel(L, L * 7919 + s * 104729 + 1, hard); ms = Math.max(ms, performance.now() - t);
    solvable(l) ? ok++ : bad++;
    sph += l.queues.flat().length; col += new Set(l.px.replaceAll('.', '')).size; dots += l.px.replaceAll('.', '').length;
    if (rehearse(l.px, l.N, l.queues, rngFrom(s), 0) === 1) win++;
    for (let k = 0; k < 10; k++) slop += rehearse(l.px, l.N, l.queues, rngFrom(k + 9), 60) === 1 ? .1 : 0;
  }
  const f = n => (n / SEEDS).toFixed(1);
  console.log(`level ${L}: solvable ${ok}/${SEEDS}, dots ${f(dots)}, colours ${f(col)}, spheres ${f(sph)}, careful player ${Math.round(100 * win / SEEDS)}%, hasty player ${Math.round(100 * slop / SEEDS)}%, slowest build ${ms.toFixed(0)}ms`);
} }
if (bad) { console.error(bad + ' unsolvable levels'); process.exit(1); }
