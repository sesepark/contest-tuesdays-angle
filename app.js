const $ = id => document.getElementById(id);
const view = $('view'), ctx = view.getContext('2d');
const BUMPS = [
  { x: -46, y: 14, twist: 4.5, zoom: 0.97 },
  { x: 38, y: -22, twist: -3, zoom: 1.04 },
  { x: -18, y: -30, twist: -5.1, zoom: 1.02 },
  { x: 52, y: 20, twist: 2.4, zoom: 0.95 }
];
const LONG = {
  "Can't tell": 'Too little of the picture matches. Turn on the light or clear the view.',
  'Not sure': 'It lines up in some places, not all. The stand may have slid, or something big was moved.'
};
let mode, said, bump = 0;

function show(...ids) {
  for (const id of ['steps', 'off', 'next', 'score', 'pad', 'looksRight', 'again', 'lights', 'cameraTools', 'pictureTools', 'tagThen', 'tagNow', 'empty'])
    $(id).hidden = !ids.includes(id);
}

// Writes the number, the sentence and the arrow for one measurement.
function tell(m, okText) {
  const next = said = nextMove(m, said);
  $('off').textContent = LONG[next] ? next.replace("'", '’') : Math.round(m.off) + ' px off';
  $('off').classList.toggle('same', next === 'OK to record');
  $('next').textContent = LONG[next] || (next === 'OK to record' ? okText : next + '.');
  showArrow($('arrow'), next);
  return next;
}

/* Practice */
let pose, step, eye, dark, tuesday, holding, fade;

function newBump() {
  pose = { ...BUMPS[bump % BUMPS.length] };
  step = 1; dark = false; fade = 0.42; said = '';
  $('screen').classList.remove('same');
  showArrow($('arrow'), '');
  show('steps', 'pad', 'looksRight');
  $('caption').textContent = 'The see-through picture is Tuesday’s. Drag the other one, or hold a button down. The practice photo is AI-generated.';
  practice();
}

function drawToday(c) {
  c.fillStyle = '#1d2530';
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  look(c, pose);
  if (dark) { c.globalAlpha = 0.96; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = 1; }
}

function practice() {
  drawToday(ctx);
  if (!dark) { ctx.globalAlpha = fade; look(ctx, STRAIGHT); ctx.globalAlpha = 1; }
  [...$('steps').children].forEach((li, i) => li.classList.toggle('on', i === step - 1));
  if (step === 1 || step === 4) return;

  const m = measure(tuesday, grey(drawToday)), next = tell(m, 'Hold it there.');
  if (step === 2 && next !== 'OK to record') $('next').textContent = 'Don’t record yet. ' + $('next').textContent;
  clearTimeout(holding);
  if (next === 'OK to record') holding = setTimeout(() => finish(m), step === 2 ? 0 : 500);
}

function finish(m) {
  const straightAway = step === 2;
  step = 4;
  $('byEye').textContent = eye ? Math.round(eye.off) + ' px off' : 'too far to measure';
  $('byArrow').textContent = Math.round(m.off) + ' px off';
  $('off').textContent = straightAway ? 'You nailed it' : 'Same as Tuesday';
  $('off').classList.add('same');
  $('next').textContent = straightAway ? Math.round(m.off) + ' px off by eye. OK to record.' : 'OK to record.';
  show('off', 'next', 'again', ...(straightAway ? [] : ['score']));
  $('screen').classList.add('same');
  $('caption').textContent = 'The practice photo is AI-generated.';
  snap(performance.now());
}

// Tuesday's picture fades out over 0.3 s, leaving today's.
function snap(from) {
  if (step !== 4 || mode !== 'practice') return;
  fade = Math.max(0, 0.42 * (1 - (performance.now() - from) / 300));
  practice();
  if (fade) requestAnimationFrame(() => snap(from));
}

const LIMITS = { x: [-70, 70], y: [-50, 50], twist: [-8, 8], zoom: [0.92, 1.08] };
function nudge(change) {
  if (mode !== 'practice' || step === 4) return;
  for (const what in change)
    pose[what] = Math.max(LIMITS[what][0], Math.min(LIMITS[what][1], pose[what] + change[what]));
  if (step === 2) step = 3;
  practice();
}

$('looksRight').onclick = () => {
  step = 2;
  eye = measure(tuesday, grey(drawToday));
  show('steps', 'off', 'next', 'pad', 'lights');
  practice();
};
$('again').onclick = () => { bump++; newBump(); };
$('lights').onclick = () => {
  dark = !dark;
  $('lights').textContent = dark ? 'Turn the lights back on' : 'Turn off the lights';
  practice();
};

for (const b of document.querySelectorAll('[data-move]')) {
  const [what, by] = b.dataset.move.split(' '), change = { [what]: +by };
  let wait, repeat;
  const stop = () => { clearTimeout(wait); clearInterval(repeat); };
  b.onpointerdown = () => { stop(); wait = setTimeout(() => { repeat = setInterval(() => nudge(change), 70); }, 300); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  b.onclick = () => nudge(change);
  b.oncontextmenu = e => e.preventDefault();
}
view.onkeydown = e => {
  const move = {
    ArrowLeft: { x: 2 }, ArrowRight: { x: -2 }, ArrowUp: { y: 2 }, ArrowDown: { y: -2 },
    q: { twist: 0.3 }, e: { twist: -0.3 }, '+': { zoom: 0.005 }, '=': { zoom: 0.005 }, '-': { zoom: -0.005 }
  }[e.key];
  if (move && mode === 'practice') { e.preventDefault(); nudge(move); }
};
view.onpointerdown = e => { if (mode === 'practice') view.setPointerCapture(e.pointerId); };
view.onpointermove = e => {
  if (!view.hasPointerCapture(e.pointerId)) return;
  const k = 640 / view.clientWidth;
  nudge({ x: e.movementX * k, y: e.movementY * k });
};

/* My camera */
const video = document.createElement('video');
video.muted = true; video.playsInline = true;
let stream, saved, savedImage, last, lastMeasured;

async function startCamera(id) {
  stopCamera();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: id, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch {
    $('off').textContent = 'No camera';
    $('next').textContent = 'Allow it in the address bar, or practice without one.';
    $('off').classList.remove('same');
    show('empty', 'off', 'next', 'cameraTools');
    return;
  }
  if (mode !== 'camera') return stopCamera();
  video.srcObject = stream;
  await video.play();
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  $('whichCamera').replaceChildren(...all.map((d, i) => new Option(d.label || 'Camera ' + (i + 1), d.deviceId)));
  $('whichCamera').value = cameraId();
  $('whichCamera').hidden = all.length < 2;
  $('startCamera').hidden = $('toPractice').hidden = true;
  $('saveView').hidden = false;
  loadSaved();
  requestAnimationFrame(live);
}
function stopCamera() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
}
const cameraId = () => stream.getVideoTracks()[0].getSettings().deviceId;

// One saved view for each camera, kept in this browser.
function loadSaved() {
  saved = JSON.parse(localStorage.getItem('view ' + cameraId()));
  savedImage = null; last = null;
  $('download').hidden = true;
  $('saveView').textContent = saved ? 'Replace the saved view' : 'Save this view';
  $('saveView').className = saved ? 'plain' : 'go';
  showArrow($('arrow'), '');
  $('screen').classList.remove('same');
  if (!saved) {
    $('next').textContent = 'Save the view while it is right. Next time you open this page, it checks against it.';
    return show('next', 'cameraTools');
  }
  show('off', 'next', 'cameraTools');
  const image = new Image();
  image.onload = () => { savedImage = image; saved.grey = grey(c => fill(c, image)); };
  image.src = saved.picture;
}

function live(now) {
  if (!stream) return;
  fill(ctx, video);
  if (savedImage) {
    if (!last || now - lastMeasured > 250) {
      last = { m: measure(saved.grey, grey(c => fill(c, video))), at: new Date() };
      lastMeasured = now;
      last.next = tell(last.m, 'Same as the view you saved. OK to record.');
      $('download').hidden = false;
      $('screen').classList.toggle('same', last.next === 'OK to record');
    }
    if (last.next !== 'OK to record') { ctx.globalAlpha = 0.35; fill(ctx, savedImage); ctx.globalAlpha = 1; }
  }
  requestAnimationFrame(live);
}

$('startCamera').onclick = () => startCamera();
$('whichCamera').onchange = e => startCamera({ exact: e.target.value });
$('toPractice').onclick = () => open('practice');
$('saveView').onclick = () => {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 360;
  fill(c.getContext('2d'), video);
  localStorage.setItem('view ' + cameraId(), JSON.stringify({ when: new Date().toISOString(), picture: c.toDataURL('image/jpeg', 0.92) }));
  loadSaved();
};
$('download').onclick = () => {
  const m = last.m, two = v => +v.toFixed(2);
  const check = { saved: saved.when, checked: last.at.toISOString(), result: last.next };
  if (m) Object.assign(check, { off_px: two(m.off), x_px: two(m.x), y_px: two(m.y), twist_deg: two(m.twist), zoom_percent: two((m.zoom - 1) * 100) });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(check) + '\n'], { type: 'application/json' }));
  a.download = 'camera-check.json';
  a.click();
};

/* Two pictures */
const pair = { Then: null, Now: null };
const SAMPLE = { x: 30, y: -12, twist: -2, zoom: 1.03 };

function pictures() {
  const then = c => pair.Then ? fill(c, pair.Then) : look(c, STRAIGHT);
  const now = c => pair.Now ? fill(c, pair.Now) : look(c, SAMPLE);
  now(ctx);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1280, 360); ctx.clip(); then(ctx); ctx.restore();
  ctx.fillStyle = '#f3f1ec'; ctx.fillRect(0, 355, 1280, 10);
  if (!pair.Then !== !pair.Now) {
    $('off').textContent = 'One more';
    $('next').textContent = 'Choose the other picture from the same camera.';
    return showArrow($('arrow'), '');
  }
  tell(measure(grey(then), grey(now)), 'Both were taken from the same angle.');
}
for (const which of ['Then', 'Now']) $('file' + which).onchange = e => {
  const image = new Image();
  image.onload = () => {
    pair[which] = image;
    $('caption').textContent = 'Your pictures stay in this browser. Only the middle 16:9 part is compared.';
    pictures();
  };
  image.onerror = () => { $('off').textContent = 'Can’t open it'; $('next').textContent = 'Try a JPG or PNG.'; showArrow($('arrow'), ''); };
  if (e.target.files[0]) image.src = URL.createObjectURL(e.target.files[0]);
};

/* Tabs */
function open(name) {
  mode = name; said = '';
  clearTimeout(holding);
  stopCamera();
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  $('screen').classList.remove('same');
  $('lights').textContent = 'Turn off the lights';
  showArrow($('arrow'), '');
  if (mode === 'practice') newBump();
  if (mode === 'camera') {
    ctx.fillStyle = '#d8d3c7'; ctx.fillRect(0, 0, 1280, 720);
    $('next').textContent = 'Save today’s view, and next time this tells you if the camera has moved.';
    $('caption').textContent = 'Robot arm in view? Park it the same way before you save and before you check. The video never leaves this browser.';
    show('empty', 'next', 'cameraTools');
    $('startCamera').hidden = $('toPractice').hidden = false;
    $('whichCamera').hidden = $('saveView').hidden = $('download').hidden = true;
  }
  if (mode === 'pictures') {
    $('caption').textContent = 'Top half: the old picture. Bottom half: today’s. This sample is made from the AI-generated practice photo.';
    show('off', 'next', 'pictureTools', 'tagThen', 'tagNow');
    pictures();
  }
}
for (const b of document.querySelectorAll('nav button')) b.onclick = () => open(b.dataset.mode);

photo.onload = () => {
  tuesday = grey(c => look(c, STRAIGHT));
  const asked = location.hash.slice(1);
  open(asked === 'camera' || asked === 'pictures' ? asked : 'practice');
};
photo.src = BENCH;
