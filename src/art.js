// canvas-drawn art; a PNG with the same key always takes priority
export function draw(scene, key, w, h, fn) {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h), c = t.context;
  c.lineCap = 'round'; fn(c); t.refresh();
  return key;
}
const fill = (c, col, path) => { c.fillStyle = col; c.strokeStyle = '#0009'; c.lineWidth = 3; c.beginPath(); path(); c.closePath(); c.stroke(); c.fill(); };
const dot = (c, col, x, y, r, ry = r) => fill(c, col, () => c.ellipse(x, y, r, ry, 0, 0, 7));
const poly = (c, col, ...p) => fill(c, col, () => p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)));
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
const eyes = (c, col, y, gap = 9) => { c.shadowColor = col; c.shadowBlur = 10; for (const s of [-1, 1]) dot(c, col, 40 + s * gap, y, 3.5); c.shadowBlur = 0; };

// face: front, back, left, right. step: -1, 0 (idle), 1
export const explorer = (face, step) => c => {
  const side = face === 'left' ? -1 : face === 'right' ? 1 : 0;
  for (const s of [-1, 1]) dot(c, '#3b2616', 40 + s * 10 + (side ? s * step * 8 : 0), 89 - (s === step ? 7 : 0), 8, 6);
  poly(c, '#8a5a2b', [27, 45], [53, 45], [62, 82], [18, 82]);
  line(c, '#d9b56a', 4, [24, 66], [56, 66]);
  dot(c, '#6e4320', 40, 33, 22, 24);
  if (face === 'back') { dot(c, '#4d3a22', 40, 58, 13, 15); return; }
  dot(c, '#e8b98c', 40 + side * 7, 37, side ? 11 : 15, 15);
  for (const s of side ? [side] : [-1, 1]) dot(c, '#201410', 40 + side * 7 + s * 6, 35, 2.5);
  const lx = 40 + (side || 1) * 24;
  c.shadowColor = '#ffae45'; c.shadowBlur = 16; dot(c, '#ffd27a', lx, 62 - step * 2, 6, 8); c.shadowBlur = 0;
};

export const monsters = {
  skull: col => c => { for (const s of [-1, 1]) line(c, '#cfc6a8', 6, [40, 55], [40 + s * 24, 68], [40 + s * 20, 88]); for (let y = 58; y < 80; y += 7) line(c, '#cfc6a8', 4, [28, y], [52, y]); dot(c, '#e6dfc4', 40, 30, 23, 24); eyes(c, col, 30); line(c, '#222', 3, [30, 46], [50, 46]); },
  wraith: col => c => { poly(c, col, [40, 6], [66, 36], [70, 90], [56, 74], [46, 94], [34, 76], [20, 92], [10, 70], [15, 34]); dot(c, '#07060a', 40, 34, 16, 19); eyes(c, '#cfffff', 34, 7); },
  spider: col => c => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) line(c, col, 5, [40, 52], [40 + s * 28, 26 + i * 14], [40 + s * 37, 44 + i * 15]); dot(c, col, 40, 62, 21, 23); dot(c, col, 40, 36, 15); eyes(c, '#ff3030', 33, 7); eyes(c, '#ff3030', 43, 4); },
  eye: col => c => { for (let i = 0; i < 6; i++) line(c, col, 6, [40, 45], [8 + i * 13, 70], [14 + i * 11, 92]); dot(c, col, 40, 40, 31); dot(c, '#f1ead8', 40, 38, 22, 18); dot(c, '#c9202a', 40, 38, 11); dot(c, '#000', 40, 38, 4, 10); },
  horned: col => c => { for (const s of [-1, 1]) { poly(c, '#d8cbb0', [40 + s * 12, 26], [40 + s * 36, 4], [40 + s * 26, 34]); line(c, col, 11, [40 + s * 16, 52], [40 + s * 33, 72]); dot(c, '#111', 40 + s * 13, 89, 9, 5); } poly(c, col, [18, 44], [62, 44], [54, 86], [26, 86]); dot(c, col, 40, 34, 19); eyes(c, '#ffd000', 31); line(c, '#eee', 3, [30, 44], [35, 40], [40, 45], [45, 40], [50, 44]); },
  bat: col => c => { for (const s of [-1, 1]) poly(c, col, [40, 40], [40 + s * 39, 16], [40 + s * 33, 62], [40 + s * 23, 48], [40 + s * 14, 68]); dot(c, col, 40, 52, 14, 22); for (const s of [-1, 1]) poly(c, col, [40 + s * 4, 34], [40 + s * 15, 14], [40 + s * 15, 40]); eyes(c, '#ff5050', 44, 6); },
  reaper: col => c => { line(c, '#5b3a22', 5, [66, 8], [60, 92]); poly(c, '#cfd6dc', [68, 8], [30, 4], [18, 24], [40, 14], [66, 18]); poly(c, col, [38, 14], [57, 40], [62, 90], [14, 90], [20, 40]); dot(c, '#050305', 38, 38, 13, 15); eyes(c, '#ff2a00', 37, 5); },
};
export const ROSTER = [
  ['skull', 'wraith', 'spider'].map((k, i) => [k, ['#7dff9a', '#56606b', '#4b3a2a'][i]]),
  ['eye', 'horned', 'bat', 'wraith', 'skull', 'spider'].map((k, i) => [k, ['#6a3d7a', '#3f4f8a', '#53305c', '#73264d', '#c080ff', '#2d2a55'][i]]),
  [['reaper', '#3a0d12'], ['horned', '#9a1f14']],
];

export const allies = [
  c => { c.shadowColor = '#7dffc0'; c.shadowBlur = 18; poly(c, '#bfffe0', [40, 12], [58, 46], [52, 70], [40, 90], [30, 70], [22, 46]); c.shadowBlur = 0; eyes(c, '#17553a', 44, 7); },
  c => { poly(c, '#aab8c8', [24, 40], [56, 40], [62, 86], [18, 86]); dot(c, '#c9d5e2', 40, 28, 18, 20); line(c, '#16202c', 5, [28, 28], [52, 28]); poly(c, '#2f7fd0', [44, 48], [72, 48], [70, 72], [58, 86], [46, 72]); line(c, '#ffe28a', 4, [58, 54], [58, 76]); },
  c => { c.shadowColor = '#ff7a1a'; c.shadowBlur = 18; poly(c, '#ff6a12', [42, 4], [50, 30], [66, 24], [64, 66], [40, 90], [16, 66], [18, 30], [32, 42]); dot(c, '#ffd35a', 40, 62, 17, 20); c.shadowBlur = 0; eyes(c, '#5a1200', 58, 7); },
];

// floor tiles 0-3, wall tiles 4-5, then decorations, all per level
export function tileset(scene, n, floor, wall) {
  let seed = n * 977;
  const r = m => (seed = seed * 48271 % 2147483647) % m;
  draw(scene, 'tiles', 288, 48, c => {
    for (let t = 0; t < 6; t++) {
      const x = t * 48;
      c.save(); c.beginPath(); c.rect(x, 0, 48, 48); c.clip();
      c.fillStyle = t < 4 ? floor : wall; c.fillRect(x, 0, 48, 48);
      for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#ffffff0c' : '#0003'; c.fillRect(x + r(46), r(46), 2 + r(3), 2); }
      if (t < 4) {
        if (n === 2) { c.strokeStyle = '#0008'; c.strokeRect(x + 1, 1, 46, 46); if (t === 1) line(c, '#0006', 2, [x + 12, 36], [x + 24, 10], [x + 36, 36]); }
        else if (t) line(c, n === 3 && t === 2 ? '#a31f1f88' : '#0008', 2, [x + r(48), 0], [x + 14 + r(20), 18 + r(12)], [x + r(48), 48]);
      } else {
        if (n === 1) { for (const [a, b, w] of [[0, 0, 48], [0, 24, 24], [24, 24, 24]]) { c.strokeStyle = '#0009'; c.lineWidth = 2; c.strokeRect(x + a + 1, b + 1, w - 2, 22); } if (t === 5) for (let i = 0; i < 14; i++) dot(c, '#3f5a2a99', x + r(48), r(14), 3); }
        if (n === 2) { line(c, '#0009', 4, [x + 8, 48], [x + 8, 22], [x + 24, 6], [x + 40, 22], [x + 40, 48]); if (t === 5) dot(c, '#14101f', x + 24, 27, 7, 10); }
        if (n === 3) { line(c, '#000b', 3, [x, 16 + r(10)], [x + 24, 8 + r(20)], [x + 48, 26]); if (t === 5) line(c, '#ff3b2f', 2, [x + 16, 14], [x + 32, 34], [x + 16, 34], [x + 32, 14]); }
        line(c, '#ffffff33', 3, [x, 2], [x + 48, 2]); line(c, '#000a', 5, [x, 46], [x + 48, 46]);
      }
      c.restore();
    }
  });
  const bone = c => { line(c, '#bdb59a', 4, [12, 30], [34, 20]); for (const [x, y] of [[11, 31], [35, 19]]) dot(c, '#bdb59a', x, y, 3); };
  const skull = c => { dot(c, '#c9c1a6', 24, 24, 9); for (const x of [20, 28]) dot(c, '#111', x, 24, 2.5); };
  const rubble = c => { for (let i = 0; i < 6; i++) dot(c, '#5d564a', 10 + r(28), 24 + r(14), 2 + r(5)); };
  const web = c => { for (let i = 0; i < 5; i++) line(c, '#cccccc55', 1, [0, 0], [i * 8, 34 - i * 8]); for (const d of [10, 20, 30]) line(c, '#cccccc55', 1, [0, d], [d, 0]); };
  const candle = c => { c.fillStyle = '#d8cba5'; c.fillRect(21, 22, 6, 16); c.shadowColor = '#ff9a30'; c.shadowBlur = 12; dot(c, '#ffc45a', 24, 17, 3, 5); };
  const chain = c => { for (let y = 4; y < 44; y += 8) { c.strokeStyle = '#8b8f99'; c.lineWidth = 2; c.beginPath(); c.ellipse(12, y, 3, 5, 0, 0, 7); c.stroke(); } };
  const blood = c => { for (let i = 0; i < 8; i++) dot(c, '#5c0a0a99', 16 + r(18), 18 + r(16), 2 + r(6)); };
  const rune = c => { c.shadowColor = '#ff3020'; c.shadowBlur = 8; c.strokeStyle = '#d8402f'; c.lineWidth = 2; c.beginPath(); c.arc(24, 24, 15, 0, 7); c.stroke(); line(c, '#d8402f', 2, [24, 9], [33, 36], [11, 20], [37, 20], [15, 36], [24, 9]); };
  return [[rubble, web, bone], [candle, chain, bone, web], [skull, rune, blood, candle]][n - 1].map((fn, i) => draw(scene, 'deco' + i, 48, 48, fn));
}

export function doorArt(scene) {
  draw(scene, 'arch', 72, 80, c => { poly(c, '#857a66', [4, 78], [4, 28], [18, 8], [36, 2], [54, 8], [68, 28], [68, 78]); poly(c, '#ffd98a', [14, 78], [14, 32], [24, 18], [36, 13], [48, 18], [58, 32], [58, 78]); });
  draw(scene, 'leaf', 22, 62, c => { c.fillStyle = '#5a3818'; c.fillRect(0, 0, 22, 62); for (const x of [7, 15]) line(c, '#2c1a0a', 2, [x, 0], [x, 62]); for (const y of [12, 48]) line(c, '#3a3a40', 5, [0, y], [22, y]); dot(c, '#d9b56a', 17, 32, 2.5); });
}
