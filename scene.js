const photo = new Image();
const STRAIGHT = { x: 0, y: 0, twist: 0, zoom: 1 };
const AREA = { x: 790, y: 490, width: 1240 };

// Draws what the practice camera sees. x, y are pixels in a 640-wide picture, twist is degrees.
function look(ctx, pose, area = AREA) {
  const w = ctx.canvas.width, h = ctx.canvas.height, size = photo.width / 1536, k = size * area.width / w;
  ctx.save();
  ctx.translate(w / 2 + pose.x * w / 640, h / 2 + pose.y * w / 640);
  ctx.rotate(pose.twist * Math.PI / 180);
  ctx.scale(pose.zoom / k, pose.zoom / k);
  ctx.drawImage(photo, -area.x * size, -area.y * size);
  ctx.restore();
}

// Draws a photo or a video frame, cutting the edges so it fills a 16:9 picture.
function fill(ctx, source) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const sw = source.videoWidth || source.width, sh = source.videoHeight || source.height;
  const k = Math.max(w / sw, h / sh);
  ctx.drawImage(source, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
}

const small = document.createElement('canvas');
small.width = W; small.height = H;
const smallCtx = small.getContext('2d', { willReadFrequently: true });
smallCtx.imageSmoothingQuality = 'high';

// Runs draw on a 320 x 180 canvas and returns its brightness values.
function grey(draw) {
  draw(smallCtx);
  const d = smallCtx.getImageData(0, 0, W, H).data, out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2];
  return out;
}

const LEFT = 'M2 60 54 8V38H118V82H54V112Z';
const TWIST = 'M23.6 81A42 42 0 1 1 96.4 81M122 71 96.4 81 91 53';
const CLOSER = 'M72 48 108 12M78 12H108V42M48 72 12 108M42 108H12V78';
const BACK = 'M108 12 72 48M72 18V48H102M12 108 48 72M18 72H48V102';
const ARROWS = {
  'Turn the camera left': [LEFT, 'left', ''],
  'Turn the camera right': [LEFT, 'right', 'rotate(180deg)'],
  'Tip it up': [LEFT, 'top', 'rotate(90deg)'],
  'Tip it down': [LEFT, 'bottom', 'rotate(-90deg)'],
  'Twist it clockwise': [TWIST, 'top', ''],
  'Twist it counterclockwise': [TWIST, 'top', 'scaleX(-1)'],
  'Move it closer': [CLOSER, 'top', ''],
  'Move it back': [BACK, 'top', '']
};

function showArrow(svg, next) {
  const a = ARROWS[next];
  svg.style.display = a ? 'block' : 'none';
  if (!a) return;
  svg.setAttribute('class', a[1] + (a[0] === LEFT ? ' solid' : ''));
  svg.style.transform = a[2];
  for (const p of svg.children) p.setAttribute('d', a[0]);
}
