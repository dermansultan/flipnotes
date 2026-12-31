const $ = id => document.getElementById(id);
const video = $('video'), scrub = $('scrub');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const START = 'the-sacred-story-episode-1';
let now, wantSound = true;

const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const month = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/* ---------- The list, grouped by whichever name was in use ---------- */
function buildList() {
  const groups = [];
  const notes = [...FLIPNOTES].sort((a, b) => a.date.localeCompare(b.date));
  for (const n of notes.filter(n => !n.from)) {
    let g = groups.at(-1);
    if (!g || g.name !== n.name) groups.push(g = { name: n.name, notes: [] });
    g.notes.push(n);
  }
  for (const g of groups) {
    const a = month(g.notes[0].date), b = month(g.notes.at(-1).date);
    g.text = a === b ? a : `${a} to ${b}`;
  }
  if (notes.some(n => n.from)) groups.push({
    name: 'Spin-offs',
    text: "These started as somebody else's Flipnote. On the DSi you could download one, change it and post it again. The original artists are credited on each.",
    notes: notes.filter(n => n.from),
  });

  for (const g of groups) {
    const s = document.createElement('section'); s.className = 'group';
    const h = document.createElement('h2'); h.textContent = g.name;
    const p = document.createElement('p'); p.textContent = g.text;
    const ul = document.createElement('ul'); ul.className = 'grid';
    for (const n of g.notes) ul.append(card(n));
    s.append(h, p, ul); $('list').append(s);
  }
  const f = document.createElement('p'); f.className = 'foot';
  f.innerHTML = 'Recovered from the <a href="https://archive.sudomemo.net/">Flipnote Archive</a>, which saved millions of Flipnotes after Flipnote Hatena closed in 2013.';
  $('list').append(f);
}

function card(n) {
  const li = document.createElement('li'), b = document.createElement('button'), sheet = document.createElement('span');
  b.className = 'note'; b.dataset.slug = n.slug;
  sheet.className = 'sheet'; sheet.style.backgroundImage = `url("media/${n.slug}.png")`;
  b.append(sheet, n.title);
  b.onclick = () => { if (location.hash.slice(1) === n.slug) { wantSound = true; open(n, true); } else location.hash = n.slug; };
  // Flick through the pages while the pointer is over a drawing.
  let timer, i = 0;
  const cell = c => sheet.style.backgroundPosition = `${c * 12.5}% 0`;
  if (!calm) b.onpointerenter = e => { if (e.pointerType === 'mouse') { clearInterval(timer); timer = setInterval(() => cell(1 + i++ % 8), 160); } };
  b.onpointerleave = () => { clearInterval(timer); i = 0; cell(0); };
  li.append(b); return li;
}

/* ---------- The player ---------- */
// Very short Flipnotes are looped inside their video, so count frames by time and wrap.
const frame = () => Math.floor(video.currentTime * now.fps + 0.01) % now.frames;

function open(n, byUser) {
  now = n;
  video.src = `media/${n.slug}.mp4`;
  video.volume = 0.5;
  video.muted = !(byUser && n.sound && wantSound);
  scrub.max = n.frames - 1; scrub.value = 0;
  $('title').textContent = n.title;
  $('credit').hidden = !n.from;
  $('credit').textContent = n.from ? `Based on a Flipnote by ${n.from}` : '';
  $('archive').href = n.archive;
  $('sound').hidden = !n.sound;
  document.title = byUser ? `${n.title} | Derman's Flipnotes` : "Derman's Flipnotes";
  document.querySelectorAll('.note').forEach(b => b.dataset.slug === n.slug ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  labels(); show();
  if (byUser || !calm) video.play().catch(() => { video.muted = true; labels(); video.play().catch(() => {}); });
}

function show() {
  const f = frame();
  scrub.value = f;
  scrub.setAttribute('aria-valuetext', `Frame ${f + 1} of ${now.frames}`);
  $('details').textContent = `${day(now.date)}, frame ${f + 1} of ${now.frames}`;
}
function labels() {
  const p = $('play');
  p.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
  p.querySelector('path').setAttribute('d', video.paused ? 'M4 2h2v1h2v1h2v2h2v1h1v2h-1v1h-2v2H8v1H6v1H4z' : 'M3 2h4v12H3zM9 2h4v12H9z');
  $('sound').textContent = video.muted ? 'Sound on' : 'Sound off';
}
function toggle() { video.paused ? video.play().catch(() => {}) : video.pause(); }
function go(f) { video.pause(); video.currentTime = ((f + now.frames) % now.frames + 0.5) / now.fps; }

$('play').onclick = video.onclick = toggle;
$('back').onclick = () => go(frame() - 1);
$('next').onclick = () => go(frame() + 1);
scrub.oninput = () => go(+scrub.value);
$('sound').onclick = () => { video.muted = !video.muted; wantSound = !video.muted; labels(); };
video.onplay = () => { labels(); tick(); };
video.onpause = video.onvolumechange = labels;
video.onseeked = show;
function tick() { show(); if (!video.paused) requestAnimationFrame(tick); }

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('button, a, input')) return;
  if (e.key === ' ') { e.preventDefault(); toggle(); }
  if (e.key === 'ArrowLeft') go(frame() - 1);
  if (e.key === 'ArrowRight') go(frame() + 1);
});

function route(byUser) {
  const n = FLIPNOTES.find(n => n.slug === location.hash.slice(1));
  open(n || FLIPNOTES.find(n => n.slug === START), byUser && !!n);
}
buildList();
route(false);
addEventListener('hashchange', () => route(true));
new ResizeObserver(() => document.documentElement.style.setProperty('--header', document.querySelector('header').offsetHeight + 'px')).observe(document.querySelector('header'));
