// Random dot pictures. Every picture is drawn with simple shapes on a 100 x 100 space,
// then sampled at N x N dots, so the same drawing gains detail as levels grow.

export const COLORS = {
  r: '#e3342f', o: '#ff8b1a', y: '#ffd426', l: '#96d63c', g: '#1f9d4d', t: '#12b5a6',
  s: '#63c8f8', b: '#2b5fe0', v: '#8144c9', p: '#ff8fc0', m: '#cf1f78', n: '#8a5332',
  w: '#ffffff', k: '#171a26', a: '#f6cb9c', e: '#98a3b3',
};
// Nearby colours, used to add shading on harder levels.
const KIN = { r: 'mop', o: 'yra', y: 'oaw', l: 'gyt', g: 'tlb', t: 'gsb', s: 'bwt', b: 'vsk', v: 'bmp',
  p: 'mwa', m: 'rvp', n: 'oka', w: 'esa', k: 'bvn', a: 'ony', e: 'wkb' };

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Pen {
  constructor(N, rnd) {
    this.N = N; this.rnd = rnd; this.flip = false;
    this.px = new Array(N * N).fill('.');
  }
  pick(s) { return s[Math.floor(this.rnd() * s.length)]; }
  num(a, b) { return a + this.rnd() * (b - a); }
  int(a, b) { return Math.floor(this.num(a, b + 1)); }
  fill(test, c) {
    const { N } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let x = (i + .5) * 100 / N; const y = (j + .5) * 100 / N;
      if (this.flip) x = 100 - x;
      if (test(x, y)) this.px[j * N + i] = typeof c === 'function' ? c(x, y) : c;
    }
  }
  // Thin parts are never allowed to slip between two dots.
  e(cx, cy, rx, ry, c, rot = 0) {
    const m = 52 / this.N; rx = Math.max(rx, m); ry = Math.max(ry, m);
    const s = Math.sin(rot), q = Math.cos(rot);
    this.fill((x, y) => { const a = x - cx, b = y - cy, u = a * q + b * s, v = b * q - a * s;
      return u * u / rx / rx + v * v / ry / ry <= 1; }, c);
  }
  r(x0, y0, w, h, c) {
    const m = 101 / this.N; if (w < m) { x0 -= (m - w) / 2; w = m; } if (h < m) { y0 -= (m - h) / 2; h = m; }
    this.fill((x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, c); }
  p(pts, c) {
    this.fill((x, y) => { let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      } return inside; }, c);
  }
  l(x1, y1, x2, y2, w, c) {
    w = Math.max(w, 104 / this.N);
    const dx = x2 - x1, dy = y2 - y1, d = dx * dx + dy * dy || 1;
    this.fill((x, y) => { const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / d));
      return Math.hypot(x - x1 - t * dx, y - y1 - t * dy) <= w / 2; }, c);
  }
  eye(x, y, r = 5) { this.e(x, y, r, r, 'w'); this.e(x + r * .25, y, r * .55, r * .6, 'k'); }
}

const OBJECTS = {
  'Hot-air balloon': g => { const a = g.pick('rmvb'), b = g.pick('yowp');
    g.e(50, 38, 34, 34, (x) => Math.floor(Math.abs(x - 50) / 11.5) % 2 ? b : a);
    g.p([[26, 60], [74, 60], [58, 78], [42, 78]], a); g.r(40, 80, 20, 16, 'n'); },
  Mug: g => { const a = g.pick('rtbvo'); g.e(74, 56, 20, 20, a); g.e(74, 56, 10, 10, '.');
    g.r(16, 32, 54, 58, a); g.r(16, 50, 54, 14, g.pick('wy')); g.e(43, 32, 27, 8, 'n');
    g.l(34, 18, 38, 8, 6, 'e'); g.l(52, 18, 56, 6, 6, 'e'); },
  House: g => { g.r(66, 14, 12, 26, 'e'); g.r(16, 46, 68, 48, g.pick('yapw')); g.p([[6, 48], [50, 8], [94, 48]], g.pick('rvbn'));
    g.r(42, 64, 17, 30, g.pick('ntm')); g.r(22, 56, 14, 14, 's'); g.r(66, 56, 14, 14, 's'); },
  Rocket: g => { const a = g.pick('rmob'); g.p([[30, 62], [10, 86], [32, 80]], a); g.p([[70, 62], [90, 86], [68, 80]], a);
    g.p([[38, 80], [62, 80], [50, 100]], 'o'); g.p([[43, 80], [57, 80], [50, 92]], 'y');
    g.e(50, 46, 21, 42, g.pick('wes')); g.fill((x, y) => y < 24 && ((x - 50) / 21) ** 2 + ((y - 46) / 42) ** 2 <= 1, a);
    g.e(50, 44, 10, 10, 'b'); g.e(50, 44, 5, 5, 's'); },
  Sailboat: g => { g.r(47, 8, 6, 64, 'n'); g.p([[53, 8], [53, 64], [92, 64]], g.pick('rwoy')); g.p([[44, 20], [44, 64], [14, 64]], g.pick('ypsm'));
    g.p([[6, 70], [94, 70], [78, 90], [22, 90]], g.pick('rbnv')); g.r(0, 90, 100, 10, 'b'); },
  Umbrella: g => { const a = g.pick('rvbm'), b = g.pick('ywp'); g.fill((x, y) => y < 52 && (x - 50) ** 2 / 2025 + (y - 52) ** 2 / 1764 <= 1, x => Math.floor(x / 15) % 2 ? a : b);
    g.r(47, 50, 6, 38, 'n'); g.l(50, 90, 64, 90, 7, 'n'); g.l(64, 90, 65, 82, 7, 'n'); },
  Mushroom: g => { g.r(36, 50, 28, 42, 'a'); g.fill((x, y) => y < 58 && ((x - 50) / 44) ** 2 + ((y - 58) / 48) ** 2 <= 1, g.pick('rmov'));
    g.e(50, 26, 9, 8, 'w'); g.e(26, 42, 8, 8, 'w'); g.e(74, 42, 8, 8, 'w'); g.r(0, 90, 100, 10, 'g'); },
  'Ice cream': g => { g.p([[24, 52], [76, 52], [50, 98]], 'a'); g.l(36, 62, 56, 84, 4, 'n'); g.l(64, 62, 44, 84, 4, 'n');
    g.e(34, 42, 19, 17, g.pick('pmr')); g.e(66, 42, 19, 17, g.pick('ltn')); g.e(50, 24, 20, 18, g.pick('wyo')); g.e(50, 7, 6, 6, 'r'); },
  Cactus: g => { const a = g.pick('glt'); g.l(20, 40, 20, 54, 13, a); g.l(20, 56, 46, 58, 12, a); g.l(80, 28, 80, 44, 13, a); g.l(80, 46, 54, 50, 12, a);
    g.l(50, 18, 50, 70, 22, a); g.e(50, 8, 9, 7, g.pick('pmr')); g.p([[26, 68], [74, 68], [66, 98], [34, 98]], g.pick('orv')); g.r(22, 66, 56, 9, 'n'); },
  Flower: g => { const a = g.pick('rpvomb'); g.l(50, 50, 50, 98, 7, 'g'); g.e(32, 80, 16, 8, 'l', .5); g.e(68, 84, 16, 8, 'l', -.5);
    const n = g.int(5, 7); for (let i = 0; i < n; i++) { const t = i / n * 6.283 - 1.57; g.e(50 + 20 * Math.cos(t), 34 + 20 * Math.sin(t), 14, 14, a); } g.e(50, 34, 13, 13, 'y'); },
  Car: g => { const a = g.pick('rbtyom'); g.p([[22, 48], [34, 24], [68, 24], [82, 48]], a); g.p([[30, 47], [38, 30], [49, 30], [49, 47]], 's'); g.p([[54, 47], [54, 30], [65, 30], [73, 47]], 's');
    g.r(4, 46, 92, 26, a); g.r(88, 50, 8, 9, 'y'); g.e(26, 74, 14, 14, 'k'); g.e(74, 74, 14, 14, 'k'); g.e(26, 74, 6, 6, 'e'); g.e(74, 74, 6, 6, 'e'); },
  Gift: g => { const a = g.pick('rvbtm'), b = g.pick('ywp'); g.e(36, 20, 16, 11, b, .5); g.e(64, 20, 16, 11, b, -.5); g.r(14, 44, 72, 50, a); g.r(8, 30, 84, 18, a); g.r(8, 46, 84, 4, 'k'); g.r(42, 30, 16, 64, b); },
  Apple: g => { const a = g.pick('rgly'); g.e(36, 58, 28, 34, a); g.e(64, 58, 28, 34, a); g.l(50, 32, 54, 10, 7, 'n'); g.e(70, 16, 16, 8, a === 'g' ? 'l' : 'g', -.4); g.e(28, 46, 6, 10, 'w', .4); },
  Lighthouse: g => { const a = g.pick('rbm'); g.p([[36, 30], [64, 30], [74, 90], [26, 90]], (x, y) => Math.floor(y / 12) % 2 ? a : 'w'); g.r(36, 16, 28, 14, 'y'); g.p([[30, 17], [50, 2], [70, 17]], a); g.p([[64, 16], [100, 6], [100, 38], [64, 28]], 'y'); g.e(50, 98, 48, 12, 'e'); },
  Guitar: g => { const a = g.pick('onrt'); g.l(50, 8, 50, 50, 9, 'n'); g.r(40, 2, 20, 14, 'k'); g.e(50, 50, 21, 17, a); g.e(50, 76, 29, 22, a); g.e(50, 62, 10, 10, 'k'); g.r(38, 82, 24, 6, 'n'); g.l(50, 18, 50, 82, 3, 'w'); },
  Cake: g => { const a = g.pick('pnwt'); g.r(14, 52, 72, 38, a); g.r(14, 66, 72, 8, g.pick('rym')); g.r(14, 42, 72, 12, 'w'); for (let i = 0; i < 4; i++) g.e(23 + i * 18, 54, 8, 7, 'w'); for (const x of [30, 50, 70]) { g.r(x - 3, 22, 7, 20, g.pick('bvts')); g.e(x, 16, 5, 7, 'o'); } g.r(4, 90, 92, 8, 'e'); },
};

const ANIMALS = {
  Fish: g => { const a = g.pick('orbvy'), b = g.pick('ywpt'); g.p([[66, 50], [96, 22], [92, 50], [96, 78]], b); g.p([[36, 30], [60, 8], [66, 34]], b); g.e(42, 50, 36, 26, (x) => x > 34 && Math.floor(x / 11) % 2 ? b : a); g.eye(20, 44, 7); g.e(48, 84, 9, 7, b, .6); },
  Cat: g => { const a = g.pick('oekn'), b = a === 'k' ? 'e' : 'w'; g.p([[14, 50], [18, 8], [46, 28]], a); g.p([[86, 50], [82, 8], [54, 28]], a); g.p([[21, 30], [23, 17], [33, 26]], 'p'); g.p([[79, 30], [77, 17], [67, 26]], 'p'); g.e(50, 56, 40, 36, a);
    g.e(50, 72, 20, 14, b); g.e(33, 50, 8, 9, 'l'); g.e(67, 50, 8, 9, 'l'); g.e(33, 50, 3.5, 8, a === 'k' ? 'w' : 'k'); g.e(67, 50, 3.5, 8, a === 'k' ? 'w' : 'k'); g.e(50, 65, 6, 5, 'p'); },
  Owl: g => { const a = g.pick('nveb'); g.p([[18, 36], [20, 4], [46, 20]], a); g.p([[82, 36], [80, 4], [54, 20]], a); g.e(50, 56, 36, 42, a); g.e(50, 74, 22, 22, (x, y) => (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? 'a' : 'w'); g.e(34, 36, 15, 15, 'w'); g.e(66, 36, 15, 15, 'w'); g.e(35, 36, 7, 7, 'k'); g.e(65, 36, 7, 7, 'k'); g.p([[43, 44], [57, 44], [50, 58]], 'o'); },
  Butterfly: g => { const a = g.pick('ovmbr'), b = g.pick('ypsw'); for (const d of [-1, 1]) { g.e(50 + d * 25, 32, 23, 25, a, d * .5); g.e(50 + d * 21, 70, 18, 20, b, -d * .5); g.e(50 + d * 27, 30, 11, 12, b); g.e(50 + d * 22, 70, 8, 9, a); g.l(50, 20, 50 + d * 13, 5, 4, 'k'); } g.l(50, 24, 50, 84, 9, 'k'); },
  Bird: g => { const a = g.pick('srybt'); g.p([[62, 54], [98, 40], [92, 66]], 'b'); g.e(50, 58, 32, 27, a); g.e(32, 34, 21, 20, a); g.e(44, 68, 20, 14, 'w'); g.e(60, 54, 20, 12, g.pick('bvo'), .3); g.p([[14, 30], [0, 38], [14, 44]], 'o'); g.eye(28, 30, 6); g.l(42, 84, 42, 97, 4, 'o'); g.l(56, 84, 56, 97, 4, 'o'); },
  Snail: g => { const a = g.pick('mvort'), b = g.pick('ypa'); g.e(50, 86, 46, 10, 'l'); g.l(14, 84, 14, 46, 15, 'l'); g.l(10, 46, 6, 26, 4, 'l'); g.l(18, 46, 24, 26, 4, 'l'); g.e(6, 24, 5, 5, 'k'); g.e(24, 24, 5, 5, 'k'); g.e(60, 50, 33, 33, a); g.e(60, 50, 23, 23, b); g.e(60, 50, 13, 13, a); g.e(60, 50, 5, 5, b); },
  Turtle: g => { g.e(86, 48, 13, 12, 'l'); g.e(90, 45, 3.5, 3.5, 'k'); g.e(26, 76, 11, 13, 'l'); g.e(66, 76, 11, 13, 'l'); g.p([[4, 72], [18, 58], [20, 70]], 'l'); g.fill((x, y) => y < 70 && ((x - 46) / 38) ** 2 + ((y - 70) / 48) ** 2 <= 1, (x, y) => (Math.floor(x / 13) + Math.floor(y / 13)) % 2 ? 'g' : 'n'); g.r(8, 66, 76, 7, 'y'); },
  Ladybird: g => { g.e(50, 22, 20, 16, 'k'); g.l(40, 12, 30, 2, 4, 'k'); g.l(60, 12, 70, 2, 4, 'k'); for (const y of [44, 60, 76]) g.l(6, y, 94, y, 5, 'k'); g.e(50, 58, 38, 38, g.pick('roy')); g.r(47, 20, 6, 78, 'k'); for (const [x, y] of [[30, 44], [70, 44], [26, 64], [74, 64], [38, 80], [62, 80]]) g.e(x, y, 7, 7, 'k'); g.e(42, 18, 4, 4, 'w'); g.e(58, 18, 4, 4, 'w'); },
  Penguin: g => { g.e(16, 58, 10, 24, 'k', .3); g.e(84, 58, 10, 24, 'k', -.3); g.e(50, 52, 32, 46, g.pick('kb')); g.e(50, 64, 22, 32, 'w'); g.e(39, 32, 12, 12, 'w'); g.e(61, 32, 12, 12, 'w'); g.e(41, 32, 5, 5, 'k'); g.e(59, 32, 5, 5, 'k'); g.p([[42, 40], [58, 40], [50, 52]], 'o'); g.e(36, 96, 13, 6, 'o'); g.e(64, 96, 13, 6, 'o'); g.r(30, 54, 40, 8, g.pick('rmt')); },
  Frog: g => { const a = g.pick('glt'); g.e(28, 26, 17, 17, a); g.e(72, 26, 17, 17, a); g.e(50, 58, 44, 34, a); g.e(28, 25, 11, 11, 'w'); g.e(72, 25, 11, 11, 'w'); g.e(28, 26, 5, 6, 'k'); g.e(72, 26, 5, 6, 'k'); g.e(50, 64, 28, 14, 'r'); g.fill((x, y) => y < 62 && Math.hypot((x - 50) / 30, (y - 60) / 12) < 1, a); g.e(16, 56, 7, 5, 'p'); g.e(84, 56, 7, 5, 'p'); },
  Pig: g => { g.p([[12, 40], [14, 8], [42, 22]], 'm'); g.p([[88, 40], [86, 8], [58, 22]], 'm'); g.e(50, 54, 42, 40, 'p'); g.e(50, 64, 20, 14, 'm'); g.e(42, 64, 4, 6, 'k'); g.e(58, 64, 4, 6, 'k'); g.eye(30, 42, 7); g.eye(68, 42, 7); },
  Fox: g => { g.p([[8, 48], [12, 4], [44, 26]], 'o'); g.p([[92, 48], [88, 4], [56, 26]], 'o'); g.p([[17, 30], [18, 16], [30, 25]], 'k'); g.p([[83, 30], [82, 16], [70, 25]], 'k'); g.p([[6, 46], [30, 22], [70, 22], [94, 46], [50, 96]], 'o'); g.p([[8, 48], [38, 54], [50, 92]], 'w'); g.p([[92, 48], [62, 54], [50, 92]], 'w'); g.e(33, 46, 6, 6, 'k'); g.e(67, 46, 6, 6, 'k'); g.e(50, 88, 8, 7, 'k'); },
  Whale: g => { const a = g.pick('bsvt'); g.p([[76, 50], [72, 20], [88, 30], [100, 16], [96, 56]], a); g.e(46, 60, 42, 30, a); g.p([[84, 50], [96, 50], [80, 76]], a); g.fill((x, y) => y > 66 && ((x - 46) / 42) ** 2 + ((y - 60) / 30) ** 2 <= 1, x => Math.floor(x / 8) % 2 ? 'w' : 'e'); g.eye(22, 54, 6); g.l(36, 28, 36, 14, 5, 's'); g.e(26, 12, 9, 5, 's'); g.e(46, 12, 9, 5, 's'); },
  Chick: g => { g.e(50, 62, 35, 32, 'y'); g.e(50, 32, 26, 25, 'y'); g.e(20, 62, 10, 18, 'o', .4); g.e(80, 62, 10, 18, 'o', -.4); g.e(40, 28, 5, 6, 'k'); g.e(60, 28, 5, 6, 'k'); g.p([[40, 36], [60, 36], [50, 48]], 'r'); g.l(38, 92, 34, 98, 6, 'o'); g.l(62, 92, 66, 98, 6, 'o'); g.l(50, 8, 46, 1, 5, 'o'); },
};

const sky = (g, a, b, h = 50) => g.r(0, 0, 100, 100, (x, y) => y < h ? a : b);
const SCENES = {
  'Sunset at sea': g => { const o = g.pick(['vmor', 'bvpo', 'rmoy']); g.r(0, 0, 100, 60, (x, y) => o[Math.min(3, Math.floor(y / 15))]); const x = g.num(34, 66); g.e(x, 58, 20, 20, 'y'); g.r(0, 60, 100, 40, (a, y) => Math.abs(a - x) < (y - 52) * .35 && Math.floor(y / 6) % 2 ? 'y' : 'b'); g.p([[x - 34, 74], [x - 10, 74], [x - 15, 82], [x - 29, 82]], 'k'); g.p([[x - 22, 50], [x - 22, 72], [x - 8, 72]], 'w'); },
  Mountains: g => { sky(g, g.pick('spo'), 's'); g.e(g.num(16, 84), 18, 11, 11, 'y'); const a = g.pick('evb'), x = g.num(28, 42), y = g.num(14, 26); g.p([[x - 50, 84], [x, y], [x + 50, 84]], a); g.p([[x - 13, y + 18], [x, y], [x + 13, y + 18], [x + 4, y + 13], [x - 4, y + 20]], 'w'); g.p([[30, 84], [76, 36], [122, 84]], g.pick('ntk')); g.p([[65, 48], [76, 36], [87, 48], [76, 54]], 'w'); g.e(20, 104, 60, 36, 'g'); g.e(86, 104, 54, 30, 'l'); },
  Desert: g => { sky(g, g.pick('osp'), 'y', 42); g.e(g.num(60, 84), 24, 13, 13, g.pick('rw')); g.p([[10, 68], [34, 32], [60, 68]], 'n'); g.p([[34, 32], [60, 68], [40, 68]], 'o'); g.e(24, 96, 64, 34, 'a'); g.e(86, 104, 56, 40, 'o'); g.l(78, 50, 78, 82, 9, 'g'); g.l(68, 58, 68, 64, 6, 'g'); g.l(68, 67, 78, 67, 6, 'g'); g.l(88, 52, 88, 60, 6, 'g'); g.l(88, 62, 78, 62, 6, 'g'); },
  'City at night': g => { sky(g, 'k', g.pick('bv'), 34); g.e(g.num(16, 80), 15, 10, 10, 'y'); let x = -2; while (x < 100) { const w = g.num(15, 24), h = g.num(28, 72), c = g.pick('evntm'); const x0 = x; g.r(x, 100 - h, w, h, (a, y) => Math.floor((a - x0) / 4) % 2 && Math.floor((y - 100 + h) / 5) % 2 && a < x0 + w - 3 ? 'y' : c); x += w; } },
  Farm: g => { sky(g, 's', 's'); g.e(g.num(66, 88), 16, 11, 11, 'y'); g.e(24, 18, 15, 7, 'w'); g.r(0, 58, 100, 42, (x, y) => Math.floor((x - 50) / (4 + (y - 55) * .22) + 40) % 2 ? 'l' : 'g'); g.r(20, 42, 34, 28, 'r'); g.p([[14, 44], [24, 26], [50, 26], [60, 44]], 'n'); g.r(31, 52, 12, 18, 'w'); g.r(76, 46, 6, 22, 'n'); g.e(79, 40, 14, 14, 'g'); },
  'Desert island': g => { sky(g, 's', 't', 58); g.e(18, 18, 11, 11, 'y'); g.e(50, 80, 38, 14, 'y'); g.r(0, 82, 100, 18, (x, y) => Math.floor((y + 3 * Math.sin(x / 7)) / 6) % 2 ? 'b' : 't'); g.l(50, 74, 58, 32, 7, 'n'); for (const [x, y] of [[32, 34], [40, 16], [70, 12], [86, 32]]) g.l(58, 28, x, y, 9, 'g'); g.e(56, 36, 5, 5, 'o'); },
  'Under the sea': g => { sky(g, 's', 'b', 34); g.e(50, 104, 70, 20, 'a'); for (let i = 0; i < 3; i++) { const x = g.num(6, 88), y = 18 + i * 20, c = 'oyp'[i], d = g.pick([1, -1]); g.p([[x + d * 7, y], [x + d * 19, y - 9], [x + d * 19, y + 9]], c); g.e(x, y, 12, 8, c); g.e(x - d * 6, y - 1, 2.5, 2.5, 'k'); } for (const x of [12, 24, 88]) g.l(x, 92, x + g.num(-6, 6), g.num(56, 70), 6, 'g'); g.e(62, 86, 11, 9, 'm'); g.e(74, 89, 8, 8, 'r'); },
  'Snowy forest': g => { sky(g, g.pick('bvk'), g.pick('sp'), 40); g.e(78, 18, 10, 10, 'w'); g.r(0, 72, 100, 28, 'w'); for (const [x, s] of [[20, 1], [80, .9], [50, 1.25]]) { const c = g.pick('gt'); g.r(x - 4, 80, 8, 10, 'n'); for (let i = 0; i < 3; i++) { const y = 82 - i * 15 * s; g.p([[x - (18 - i * 4) * s, y], [x, y - 24 * s], [x + (18 - i * 4) * s, y]], c); } g.p([[x - 7, 82 - 45 * s], [x, 82 - 54 * s], [x + 7, 82 - 45 * s]], 'w'); } },
  'Rainbow valley': g => { sky(g, 's', 's'); g.fill((x, y) => { const d = Math.hypot(x - 50, y - 76); return d < 62 && d > 26; }, (x, y) => 'rroyglbbv'[Math.min(8, Math.floor((62 - Math.hypot(x - 50, y - 76)) / 4.01))]); g.e(10, 74, 18, 10, 'w'); g.e(90, 74, 18, 10, 'w'); g.e(20, 110, 64, 32, 'g'); g.e(84, 112, 58, 32, 'l'); },
  'Starry hills': g => { sky(g, 'k', 'b', 30); const x = g.num(20, 76); g.e(x, 24, 14, 14, 'y'); g.e(x + 7, 20, 12, 12, 'k'); for (let i = 0; i < 9; i++) g.e(g.num(4, 96), g.num(4, 48), 2.6, 2.6, 'w'); g.e(24, 96, 52, 40, 'v'); g.e(84, 100, 50, 36, 't'); g.e(40, 112, 60, 28, 'g'); g.r(60, 66, 14, 12, 'r'); g.p([[56, 67], [67, 56], [78, 67]], 'n'); g.r(65, 70, 5, 5, 'y'); },
};

const BACKDROPS = [
  (g, a) => () => a,
  (g, a, b) => (x, y) => y < 62 ? a : b,
  (g, a, b) => (x, y) => Math.floor(y / 17) % 2 ? a : b,
  (g, a, b) => (x, y) => Math.floor((x + y) / 20) % 2 ? a : b,
  (g, a, b) => (x, y) => Math.floor((Math.atan2(y - 50, x - 50) + 4) * 2.55) % 2 ? a : b,
  (g, a, b) => (x, y) => (Math.floor(x / 20) + Math.floor(y / 20)) % 2 ? a : b,
  (g, a, b) => (x, y) => Math.hypot((x % 25) - 12.5, (y % 25) - 12.5) < 7 ? b : a,
  (g, a, b) => (x, y) => Math.floor(Math.hypot(x - 50, y - 50) / 13) % 2 ? a : b,
];
const SHADES = [
  () => (i, j) => (i + j) % 2, () => (i, j) => Math.floor((i + j) / 2) % 2,
  () => (i, j) => Math.floor(j / 2) % 2, () => (i, j) => Math.floor(i / 2) % 2,
  (N, rnd) => { const k = N * (.35 + rnd() * .3); return (i, j) => j > k; },
  (N, rnd) => { const k = N * (.35 + rnd() * .3); return (i, j) => i > k; },
];

const hex = c => [1, 3, 5].map(i => parseInt(COLORS[c].slice(i, i + 2), 16));
const apart = (a, b) => { const x = hex(a), y = hex(b); return x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0); };
const tally = px => { const m = {}; for (const c of px) if (c !== '.') m[c] = (m[c] || 0) + 1; return m; };

// `hard` multiplies a level: 1 is beginner, 1.5 has 50% more dots, colours and spheres, 2 has 100% more.
export function difficulty(level, hard = 1) {
  const N = Math.min(36, 12 + Math.floor((level - 1) * .65)), colors = Math.min(14, 3 + Math.floor((level - 1) / 2.5));
  return { N: Math.round(N * Math.sqrt(hard)), colors: Math.min(hard > 1 ? 16 : 14, Math.round(colors * hard)) };
}

export function makePicture(level, seed, hard = 1) {
  const rnd = rngFrom(seed), { N, colors } = difficulty(level, hard);
  if (hard > 1) level = Math.round(level * hard); // scenes and backdrops come sooner
  const g = new Pen(N, rnd);
  const roll = rnd(), scene = level >= 5 && roll < Math.min(.45, .15 + level * .015);
  const set = scene ? SCENES : roll < .7 ? ANIMALS : OBJECTS;
  const name = g.pick(Object.keys(set));
  g.flip = rnd() < .5;
  set[name](g);

  // From level 4, some subjects sit on a painted backdrop; later they always do.
  if (!scene && level >= 4 && rnd() < (level - 2) / 10) {
    const used = tally(g.px), free = Object.keys(COLORS).filter(c => !used[c]);
    const a = g.pick(free), b = g.pick(free.filter(c => c !== a));
    const paint = BACKDROPS[level < 7 ? 0 : g.int(0, BACKDROPS.length - 1)](g, a, b);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
      if (g.px[j * N + i] === '.') g.px[j * N + i] = paint((i + .5) * 100 / N, (j + .5) * 100 / N);
  }
  let px = g.px, m = tally(px);
  // Too many colours (or tiny specks): fold the rarest into its closest neighbour.
  const least = 4;
  for (;;) {
    const ks = Object.keys(m).sort((a, b) => m[a] - m[b]);
    if (ks.length <= 2 || (ks.length <= colors && m[ks[0]] >= least)) break;
    const from = ks[0], to = ks.slice(1).sort((a, b) => apart(from, a) - apart(from, b))[0];
    px = px.map(c => c === from ? to : c); m = tally(px);
  }
  // Too few: shade the biggest areas with a related colour.
  for (let tries = 0; Object.keys(m).length < colors && tries < 30; tries++) {
    const big = Object.keys(m).sort((a, b) => m[b] - m[a])[tries % Math.min(3, Object.keys(m).length)];
    const kin = [...KIN[big]].filter(c => !m[c]); if (!kin.length || m[big] < 24) continue;
    const to = g.pick(kin), f = g.pick(SHADES)(N, rnd);
    const next = px.map((c, k) => c === big && f(k % N, Math.floor(k / N)) ? to : c), t = tally(next);
    if (t[to] >= 8 && t[big] >= 8) { px = next; m = t; }
  }
  return { N, name, px: px.join('') };
}
export const _all = { OBJECTS, ANIMALS, SCENES, Pen };
