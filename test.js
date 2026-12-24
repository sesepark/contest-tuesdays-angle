// node test.js
const fs = require('fs');
const { measure, nextMove, W, H } = require('./align.js');
const file = fs.readFileSync(__dirname + '/bench-grey.pgm');
const PW = 768, PH = 512, photo = file.subarray(file.length - PW * PH);

let seed = 3;
function random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

// What the camera sees after a bump: x, y in pixels, twist in degrees, zoom, light, noise.
function view(x, y, twist, zoom, light = 1, noise = 6) {
  const out = new Float32Array(W * H), a = twist * Math.PI / 180, c = Math.cos(a), d = Math.sin(a);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let sum = 0;
    for (let n = 0; n < 9; n++) {
      const p = i - W / 2 - x / 2 + (n % 3 - 1) / 3, q = j - H / 2 - y / 2 + (Math.floor(n / 3) - 1) / 3;
      const u = Math.round(395 + 1.94 * (c * p + d * q) / zoom), v = Math.round(245 + 1.94 * (c * q - d * p) / zoom);
      sum += photo[Math.max(0, Math.min(PH - 1, v)) * PW + Math.max(0, Math.min(PW - 1, u))];
    }
    out[j * W + i] = sum / 9 * light + (random() - 0.5) * noise;
  }
  return out;
}
const tuesday = view(0, 0, 0, 1);
let failed = 0;
function check(name, got, want) {
  if (got !== want) failed++;
  console.log(got === want ? 'ok  ' : 'FAIL', name, '->', got);
}

check('picture went left', nextMove(measure(tuesday, view(-20, 0, 0, 1))), 'Turn the camera left');
check('picture went right', nextMove(measure(tuesday, view(20, 0, 0, 1))), 'Turn the camera right');
check('picture went up', nextMove(measure(tuesday, view(0, -20, 0, 1))), 'Tip it up');
check('picture went down', nextMove(measure(tuesday, view(0, 20, 0, 1))), 'Tip it down');
check('picture turned clockwise', nextMove(measure(tuesday, view(0, 0, 4, 1))), 'Twist it clockwise');
check('picture turned counterclockwise', nextMove(measure(tuesday, view(0, 0, -4, 1))), 'Twist it counterclockwise');
check('things look bigger', nextMove(measure(tuesday, view(0, 0, 0, 1.06))), 'Move it back');
check('things look smaller', nextMove(measure(tuesday, view(0, 0, 0, 0.94))), 'Move it closer');
check('nothing moved', nextMove(measure(tuesday, view(0, 0, 0, 1))), 'OK to record');
check('lights off', nextMove(measure(tuesday, view(5, 5, 0, 1, 0.03))), "Can't tell");
check('only noise', nextMove(measure(tuesday, view(0, 0, 0, 1, 0, 200))), "Can't tell");

check('keeps to one move', nextMove(measure(tuesday, view(-8, 12, 0, 1)), 'Turn the camera left'), 'Turn the camera left');
const covered = view(0, 0, 0, 1);
for (let y = 0; y < H; y++) for (let x = 0; x < W * 0.62; x++) covered[y * W + x] = 90 + random() * 40;
check('62% covered', nextMove(measure(tuesday, covered)), 'Not sure');

// The camera stays still and one part of the picture moves 10 steps to the right.
function moved(left, top, w, h) {
  const out = view(0, 0, 0, 1);
  for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) out[y * W + x + 10] = tuesday[y * W + x];
  return out;
}
check('gripper and blocks moved', nextMove(measure(tuesday, moved(190, 70, 110, 65))), 'OK to record');
check('whole arm moved (known mistake)', nextMove(measure(tuesday, moved(100, 20, 170, 130))), 'Turn the camera right');

// Averages each point with its neighbours, r steps in every direction.
function blur(a, r) {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0, n = 0;
    for (let v = Math.max(0, y - r); v <= Math.min(H - 1, y + r); v++)
      for (let u = Math.max(0, x - r); u <= Math.min(W - 1, x + r); u++) { sum += a[v * W + u]; n++; }
    out[y * W + x] = sum / n;
  }
  return out;
}

function bumps(name, r, noise) {
  const miss = [];
  seed = 3;
  for (let k = 0; k < 200; k++) {
    const x = (random() - 0.5) * 100, y = (random() - 0.5) * 60, twist = (random() - 0.5) * 12, zoom = 1 + (random() - 0.5) * 0.12;
    const today = blur(view(x, y, twist, zoom, 0.8 + random() * 0.4, 0), r).map(v => v + (random() - 0.5) * noise);
    const m = measure(tuesday, today);
    if (m) miss.push(Math.hypot(m.x - x, m.y - y, (m.twist - twist) * 6.4, (m.zoom - zoom) * 367));
  }
  miss.sort((a, b) => a - b);
  console.log(`${name}: ${miss.length} of 200 answered, middle error ${miss[miss.length >> 1].toFixed(2)} px, worst ${miss[miss.length - 1].toFixed(2)} px, ${miss.filter(e => e > 3).length} over 3 px`);
}
bumps('clean', 0, 12);
bumps('some blur and noise', 2, 30);
bumps('heavy blur and noise', 3, 40);
process.exit(failed ? 1 : 0);
