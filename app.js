const $ = id => document.getElementById(id);
const video = $('video'), scrub = $('scrub'), player = $('player');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TYPES = ['All', ...new Set(FLIPNOTES.map(n => n.type))];
const TILTS = [-3.5, 2, 4, -1.5, 3, -4, 1.5, -2.5, 3.5, -3, 2.5]; // the loose pile
const MIN_SECONDS = 5; // short Flipnotes repeat for about this long before moving on
let now, type = 'All', started = 0;

const icon = (button, name) => $(button).querySelector('use').setAttribute('href', '#icon-' + name);
const shown = () => FLIPNOTES.filter(n => type === 'All' || n.type === type);
const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/* ---------- Filters and grid ---------- */
for (const t of TYPES) {
  const b = document.createElement('button');
  b.dataset.type = t;
  b.className = 'button';
  b.textContent = `${t.toLowerCase()} (${t === 'All' ? FLIPNOTES.length : FLIPNOTES.filter(n => n.type === t).length})`;
  b.onclick = () => {
    setType(t);
    if (!shown().includes(now)) visit(shown()[0]); else { show(); reveal(); }
  };
  $('filters').append(b);
}
for (const n of FLIPNOTES) $('grid').append(card(n));

function setType(t) {
  type = t;
  for (const b of $('filters').children) b.setAttribute('aria-pressed', b.dataset.type === t);
  const bar = $('filters'), on = bar.querySelector('[aria-pressed="true"]');
  bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  for (const li of $('grid').children) li.hidden = t !== 'All' && li.dataset.type !== t;
}

function card(n) {
  const li = document.createElement('li'), b = document.createElement('button'), sheet = document.createElement('span'), print = document.createElement('span');
  li.dataset.type = n.type;
  b.className = 'note'; b.dataset.slug = n.slug;
  sheet.className = 'face'; print.className = 'print'; print.append(sheet);
  print.style.setProperty('--tilt', TILTS[FLIPNOTES.indexOf(n) % TILTS.length] + 'deg');
  sheet.style.backgroundImage = `url("media/${n.slug}.png")`;
  b.append(print, n.title);
  b.onclick = () => visit(n);
  // Flick through the pages while the pointer is over a drawing.
  let timer, i = 0;
  const cell = c => sheet.style.backgroundPosition = `${c * 12.5}% 0`;
  if (!calm) b.onpointerenter = e => { if (e.pointerType === 'mouse') { clearInterval(timer); timer = setInterval(() => cell(1 + i++ % 8), 160); } };
  b.onpointerleave = () => { clearInterval(timer); i = 0; cell(0); };
  li.append(b); return li;
}

// Keep the current drawing in view in the grid, below whatever is stuck to the top.
function reveal() {
  const r = document.querySelector('.note[aria-current]').getBoundingClientRect();
  const top = $('filters').getBoundingClientRect().bottom;
  if (r.top < top || r.bottom > innerHeight) scrollBy({ top: r.top - top - 12, behavior: calm ? 'auto' : 'smooth' });
}

/* ---------- Player ---------- */
// Very short Flipnotes are looped inside their video, so count frames by time and wrap.
const frame = () => Math.floor(video.currentTime * now.fps + 0.01) % now.frames;
const file = n => `media/${n.slug}.mp4`;

function open(n, play) {
  now = n; started = performance.now();
  video.src = file(n);
  scrub.max = n.frames - 1;
  $('title').textContent = n.title;
  $('archive').href = n.archive;
  for (const b of document.querySelectorAll('.note')) b.dataset.slug === n.slug ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
  show(); label();
  if (play) video.play().catch(() => {});
  new Image().src = `media/${near(1).slug}.png`;
  $('ahead').href = file(near(1));
}
function near(step) {
  const l = shown(), i = l.indexOf(now);
  return l[(i + step + l.length) % l.length];
}
// Clicks add to the browser history. Autoplay replaces, so Back still works.
function visit(n, auto) {
  history[auto ? 'replaceState' : 'pushState'](null, '', '#' + n.slug);
  document.title = `${n.title} | Derman's Flipnote Archive`;
  open(n, true);
  if (!auto || document.activeElement === document.body) reveal();
}

function show() {
  const f = frame(), l = shown();
  scrub.value = f;
  scrub.setAttribute('aria-valuetext', `Frame ${f + 1} of ${now.frames}`);
  const text = `${day(now.date)}, ${l.indexOf(now) + 1} of ${l.length}`;
  if ($('details').textContent !== text) $('details').textContent = text;
  $('in').textContent = type === 'All' ? '' : ` in ${type}`;
}
function label() {
  $('play').setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
  icon('play', video.paused ? 'play' : 'pause');
}
const toggle = () => video.paused ? video.play().catch(() => {}) : video.pause();
function go(f) { video.pause(); video.currentTime = ((f + now.frames) % now.frames + 0.5) / now.fps; }
function tick() { show(); if (!video.paused) requestAnimationFrame(tick); }

$('play').onclick = toggle;
$('prev').onclick = () => visit(near(-1));
$('next').onclick = () => visit(near(1));
scrub.oninput = () => go(+scrub.value);
video.onplay = () => { label(); tick(); };
video.onpause = label;
video.onseeked = show;
video.onended = () => {
  if ($('auto').checked && performance.now() - started > MIN_SECONDS * 1000) visit(near(1), true);
  else { video.currentTime = 0; video.play().catch(() => {}); }
};

// Home: back to the first Flipnote, with every type showing.
$('home').onclick = e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  setType('All');
  history.pushState(null, '', location.pathname);
  document.title = "Derman's Flipnote Archive";
  open(FLIPNOTES[0], !calm);
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
};

// Swipe the video for next and previous, tap to pause.
let from = null, swiped = false;
video.onpointerdown = e => { from = e.clientX; swiped = false; };
video.onpointerup = e => {
  if (from !== null && e.pointerType !== 'mouse' && Math.abs(e.clientX - from) > 40) { swiped = true; visit(near(e.clientX < from ? 1 : -1)); }
  from = null;
};
video.onpointercancel = () => { from = null; };
video.onclick = () => { if (!swiped) toggle(); };

if (document.fullscreenEnabled) {
  $('full').hidden = false;
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen();
  document.onfullscreenchange = () => { const t = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; $('full').title = t; icon('full', document.fullscreenElement ? 'minimize' : 'maximize'); $('full').setAttribute('aria-label', t); };
}

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target === scrub) return;
  if (e.key === 'ArrowLeft') visit(near(-1));
  else if (e.key === 'ArrowRight') visit(near(1));
  else if (e.key === ',') go(frame() - 1);
  else if (e.key === '.') go(frame() + 1);
  else if (e.key === ' ' && !e.target.closest('button, a, input')) { e.preventDefault(); toggle(); }
});

function route(play) {
  const n = FLIPNOTES.find(n => n.slug === location.hash.slice(1)) || FLIPNOTES[0];
  if (type !== 'All' && n.type !== type) setType('All');
  open(n, play);
}
setType('All');
route(!calm);
addEventListener('popstate', () => route(true));

const measure = () => {
  const s = document.documentElement.style;
  s.setProperty('--top', document.querySelector('.viewer').offsetHeight + 'px');
};
const ro = new ResizeObserver(measure);
ro.observe(document.querySelector('.viewer'));
