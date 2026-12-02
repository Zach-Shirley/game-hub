// Foundry Arcade: everything on the page is driven by games.json.
const $ = (s, r = document) => r.querySelector(s);
const FILTER_TAGS = ['all', 'daily', 'multiplayer', 'card', 'memory', 'horror', 'strategy', 'physics'];

// Launched as the installed hub app: remember it for this window so game pages can show a way back.
try { if (new URLSearchParams(location.search).get('source') === 'pwa') sessionStorage.setItem('arcade:hub-app', '1'); } catch { /* storage blocked */ }
const HOT = new Set(['daily', 'multiplayer', 'horror']);

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let games = [];
let filter = 'all';
let query = '';

async function load() {
  const res = await fetch('/games.json', { cache: 'no-cache' });
  games = (await res.json()).games;
  renderChips();
  renderHero();
  renderGrid();
  renderRecent();
}

function thumb(g) { return g.thumb || `/thumbs/${g.id}.webp`; }
// Games are served from this site under /play/<id>/; `url` is only the fallback for a game with no build.
function href(g) { return g.play || g.url; }

function remember(g) {
  const recent = store.get('recent', []).filter(id => id !== g.id);
  recent.unshift(g.id);
  store.set('recent', recent.slice(0, 6));
  renderRecent();
}

function renderChips() {
  const el = $('#chips');
  el.innerHTML = '';
  for (const t of FILTER_TAGS) {
    if (t !== 'all' && !games.some(g => g.tags.includes(t))) continue;
    const b = document.createElement('button');
    b.className = 'chip';
    b.type = 'button';
    b.textContent = t === 'all' ? 'All games' : t;
    b.setAttribute('aria-pressed', String(t === filter));
    b.onclick = () => { filter = t; renderChips(); renderGrid(); };
    el.append(b);
  }
}

function card(g) {
  const node = $('#cardTpl').content.firstElementChild.cloneNode(true);
  node.style.setProperty('--accent', g.accent || '#ff2e4d');
  node.dataset.id = g.id;
  if (g.status === 'broken') node.classList.add('broken');
  const links = node.querySelectorAll('.thumb, .play');
  links.forEach(a => { a.href = href(g); a.addEventListener('click', () => remember(g)); });
  node.querySelector('.thumb').setAttribute('aria-label', `Play ${g.name}`);
  node.querySelector('img').src = thumb(g);
  node.querySelector('h3').textContent = g.name;
  node.querySelector('.pitch').textContent = g.pitch;
  node.querySelector('.play').textContent = g.section === 'tools' ? 'Open' : 'Play';
  const code = node.querySelector('.code');
  if (g.repo) code.href = g.repo; else code.remove();
  const tags = node.querySelector('.tags');
  for (const t of g.tags) {
    const s = document.createElement('span');
    s.className = 'tag' + (HOT.has(t) ? ' hot' : '');
    s.textContent = t;
    tags.append(s);
  }
  if (g.installable) {
    const f = document.createElement('span');
    f.className = 'flag';
    f.textContent = 'Works offline';
    f.title = 'Open it once, then install it from your browser to play with no internet';
    node.append(f);
  }
  return node;
}

function matches(g) {
  if (filter !== 'all' && !g.tags.includes(filter)) return false;
  if (!query) return true;
  const hay = `${g.name} ${g.pitch} ${g.tags.join(' ')}`.toLowerCase();
  return hay.includes(query);
}

function renderGrid() {
  const gEl = $('#games'), tEl = $('#tools');
  gEl.innerHTML = ''; tEl.innerHTML = '';
  const shown = games.filter(g => g.section !== 'tools' && matches(g));
  shown.forEach((g, i) => { const c = card(g); c.style.animationDelay = `${i * 35}ms`; gEl.append(c); });
  const tools = games.filter(g => g.section === 'tools' && (filter === 'all') && matches(g));
  tools.forEach(g => tEl.append(card(g)));
  $('#toolsWrap').hidden = tools.length === 0;
  $('#empty').hidden = shown.length > 0;
  $('#gameCount').textContent = `${shown.length}`;
}

function renderRecent() {
  const ids = store.get('recent', []);
  const list = ids.map(id => games.find(g => g.id === id)).filter(Boolean);
  $('#recentWrap').hidden = list.length === 0;
  const el = $('#recent');
  el.innerHTML = '';
  for (const g of list) {
    const a = document.createElement('a');
    a.href = href(g);
    a.innerHTML = `<img alt="" src="${thumb(g)}"><span></span>`;
    a.querySelector('span').textContent = g.name;
    a.addEventListener('click', () => remember(g));
    el.append(a);
  }
}

// Hero carousel: featured game first, then rotate through the rest.
let heroIdx = 0, heroTimer;
function heroList() {
  const gs = games.filter(g => g.section !== 'tools' && g.status !== 'broken');
  return [...gs.filter(g => g.featured), ...gs.filter(g => !g.featured)];
}
function renderHero() {
  const list = heroList();
  if (!list.length) return;
  const g = list[heroIdx % list.length];
  const el = $('#hero');
  el.style.setProperty('--accent', g.accent);
  el.innerHTML = `
    <div>
      <div class="kicker">${heroIdx === 0 && g.featured ? 'Featured' : 'Try this one'}</div>
      <h1></h1>
      <p></p>
      <div class="cta">
        <a class="big-play">▶ Play now</a>
        <span class="badge">${games.filter(x => x.section !== 'tools').length} free games · no sign-up</span>
      </div>
      <div class="dots" role="tablist" aria-label="Featured games"></div>
    </div>
    <a class="shot" tabindex="-1"><img alt=""></a>`;
  el.querySelector('h1').textContent = g.name;
  el.querySelector('p').textContent = g.pitch;
  el.querySelector('.shot img').src = thumb(g);
  el.querySelectorAll('.big-play, .shot').forEach(a => { a.href = href(g); a.addEventListener('click', () => remember(g)); });
  const dots = el.querySelector('.dots');
  list.forEach((x, i) => {
    const d = document.createElement('button');
    d.type = 'button';
    d.setAttribute('aria-label', x.name);
    d.setAttribute('aria-current', String(i === heroIdx % list.length));
    d.onclick = () => { heroIdx = i; renderHero(); };
    dots.append(d);
  });
  clearTimeout(heroTimer);
  heroTimer = setTimeout(() => { heroIdx = (heroIdx + 1) % list.length; renderHero(); }, 7000);
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

$('#search').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderGrid(); });
$('#randomBtn').addEventListener('click', () => {
  const pool = games.filter(g => g.section !== 'tools' && g.status !== 'broken');
  const g = pool[Math.floor(Math.random() * pool.length)];
  toast(`🎲 ${g.name}!`);
  remember(g);
  setTimeout(() => { location.href = href(g); }, 500);
});

// PWA install
let deferred;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice;
  deferred = null; $('#installBtn').hidden = true;
});
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; toast('Installed! Pin it to your taskbar.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');

load();
