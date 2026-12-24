// Finds how picture B moved compared with picture A. Both are 320 x 180 grey arrays.
const W = 320, H = 180;

let seed = 7;
function random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

function half(a, w, h) {
  const w2 = w >> 1, h2 = h >> 1, out = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const i = 2 * y * w + 2 * x;
    out[y * w2 + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4;
  }
  return out;
}

// How alike two small patches are: 1 is identical, -1 means it could not be compared.
function alike(A, B, w, h, ax, ay, bx, by, r) {
  if (bx < r || by < r || bx + r >= w || by + r >= h) return -1;
  let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, n = 0;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const p = A[(ay + y) * w + ax + x], q = B[(by + y) * w + bx + x];
    sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; n++;
  }
  const va = aa - sa * sa / n, vb = bb - sb * sb / n;
  if (va < n * 20 || vb < n * 20) return -1;
  return (ab - sa * sb / n) / Math.sqrt(va * vb);
}

// Best shift + turn + zoom for a list of [x, y, newX, newY].
function fit(m) {
  const n = m.length;
  let mx = 0, my = 0, nx = 0, ny = 0;
  for (const p of m) { mx += p[0] / n; my += p[1] / n; nx += p[2] / n; ny += p[3] / n; }
  let a = 0, b = 0, d = 0;
  for (const p of m) {
    const x = p[0] - mx, y = p[1] - my, u = p[2] - nx, v = p[3] - ny;
    a += x * u + y * v; b += x * v - y * u; d += x * x + y * y;
  }
  a /= d; b /= d;
  return { a, b, tx: nx - a * mx + b * my, ty: ny - b * mx - a * my };
}
function move(t, x, y) { return [t.a * x - t.b * y + t.tx, t.b * x + t.a * y + t.ty]; }

// Keep the matches that agree with each other.
function agree(m, limit) {
  let best = [];
  for (let k = 0; k < 400 && m.length > 3; k++) {
    const p = m[Math.floor(random() * m.length)], q = m[Math.floor(random() * m.length)];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 40) continue;
    const t = fit([p, q]), size = Math.hypot(t.a, t.b);
    if (size < 0.7 || size > 1.4) continue;
    const same = m.filter(r => {
      const e = move(t, r[0], r[1]);
      return Math.hypot(e[0] - r[2], e[1] - r[3]) < limit;
    });
    if (same.length > best.length) best = same;
  }
  return best;
}

function measure(A, B) {
  seed = 7;
  const w = W / 4, h = H / 4;
  const a4 = half(half(A, W, H), W / 2, H / 2), b4 = half(half(B, W, H), W / 2, H / 2);
  const rough = [];
  for (let y = 8; y < h - 7; y += 4) for (let x = 8; x < w - 7; x += 4) {
    let best = -1, q;
    for (let v = -14; v <= 14; v++) for (let u = -18; u <= 18; u++) {
      const s = alike(a4, b4, w, h, x, y, x + u, y + v, 5);
      if (s > best) { best = s; q = [u, v]; }
    }
    if (best > 0.7) rough.push([x * 4 + 1.5, y * 4 + 1.5, (x + q[0]) * 4 + 1.5, (y + q[1]) * 4 + 1.5]);
  }
  const first = agree(rough, 5);
  if (first.length < 8) return null;
  let t = fit(first);

  const fine = [];
  let seen = 0;
  for (let y = 14; y < H - 14; y += 12) for (let x = 14; x < W - 14; x += 12) {
    const e = move(t, x, y), ex = Math.round(e[0]), ey = Math.round(e[1]), s = [];
    if (ex < 12 || ey < 12 || ex > W - 13 || ey > H - 13) continue;
    if (alike(A, A, W, H, x, y, x, y, 7) < 0) continue;
    seen++;
    let best = -1, bu = 0, bv = 0;
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
      const c = alike(A, B, W, H, x, y, ex + u, ey + v, 7);
      s[(v + 4) * 9 + u + 4] = c;
      if (c > best) { best = c; bu = u; bv = v; }
    }
    if (best < 0.8 || Math.abs(bu) === 4 || Math.abs(bv) === 4) continue;
    const i = (bv + 4) * 9 + bu + 4;
    fine.push([x, y,
      ex + bu + 0.5 * (s[i - 1] - s[i + 1]) / (s[i - 1] - 2 * best + s[i + 1]),
      ey + bv + 0.5 * (s[i - 9] - s[i + 9]) / (s[i - 9] - 2 * best + s[i + 9])]);
  }
  const good = agree(fine, 1.5);
  if (good.length < 12) return null;
  t = fit(good);
  const c = move(t, W / 2, H / 2);
  const m = {
    x: (c[0] - W / 2) * 2, y: (c[1] - H / 2) * 2,
    twist: Math.atan2(t.b, t.a) * 180 / Math.PI, zoom: Math.hypot(t.a, t.b),
    share: good.length / seen
  };
  m.off = Math.hypot(m.x, m.y, m.twist * PER_DEGREE, (m.zoom - 1) * CORNER);
  return m;
}

// All sizes are pixels in a 640-wide picture. A corner sits 367 pixels from the middle,
// so one degree of twist moves it 6.4 pixels.
const CORNER = 367, PER_DEGREE = CORNER * Math.PI / 180, CLOSE_ENOUGH = 3;

// The picture going left means the camera looked right, so it has to turn left.
// It stays with the move it named before until that one is nearly done.
function nextMove(m, before) {
  if (!m) return "Can't tell";
  if (m.off <= CLOSE_ENOUGH) return m.share < 0.5 ? 'Not sure' : 'OK to record';
  const moves = [
    [Math.abs(m.x), m.x < 0 ? 'Turn the camera left' : 'Turn the camera right'],
    [Math.abs(m.y), m.y < 0 ? 'Tip it up' : 'Tip it down'],
    [Math.abs(m.twist) * PER_DEGREE, m.twist < 0 ? 'Twist it counterclockwise' : 'Twist it clockwise'],
    [Math.abs(m.zoom - 1) * CORNER, m.zoom < 1 ? 'Move it closer' : 'Move it back']
  ].sort((p, q) => q[0] - p[0]);
  return (moves.find(p => p[1] === before && p[0] > 1.5) || moves[0])[1];
}

if (typeof module !== 'undefined') module.exports = { measure, nextMove, W, H };
