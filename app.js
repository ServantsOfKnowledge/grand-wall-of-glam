// Grand Wall of GLAM: reads the four sister walls' data at runtime (same site, ../wall-of-<type>/data/), keeps no copy.
// The only data of its own is data/founded.json (Wikidata founding years), refreshed weekly by .github/workflows/founded.yml.
const T = {
  galleries: { name: 'Galleries', c: '#c8861a', hash: 'g-' },
  libraries: { name: 'Libraries', c: '#4f5bd5', hash: 'a-' },
  archives: { name: 'Archives', c: '#0f8a94', hash: 'a-' },
  museums: { name: 'Museums', c: '#9b4fd1', hash: 'a-' },
};
const TYPES = Object.keys(T), NOW = new Date().getFullYear(), FROM = 1500, MIN = 1450;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const site = t => `../wall-of-${t}/`, link = a => site(a.t) + '#' + T[a.t].hash + a.id;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });

let NEWS = [], focus = null, near = null, HIDDEN = [], WALL = [], DAYS = [], FOUNDED = {}, month = new Date().getMonth() + 1, year = NOW;
const WORLD = {}, on = new Set(TYPES);   // WORLD[t]: [lat, lon, year|undefined, country, name, qid, city, state], wall places left out
let PLACE = { q: '', cont: '', country: '', state: '' }, CONT = {}, VIEW = { x: 0, y: 0, k: 1 };  // the finder's choice, country -> continent, map zoom
// one name per country (same list as The Project Wall's app.js): other spellings and new names of the same country, and cities, states or regions the data gives as a country. Old countries (Soviet Union, Prussia…) count on their own.
const SAME = { Czechia: 'Czech Republic', "People's Republic of China": 'China', 'Republic of Ireland': 'Ireland', 'Kingdom of the Netherlands': 'Netherlands', 'Kingdom of Denmark': 'Denmark', Swaziland: 'Eswatini', 'East Timor': 'Timor-Leste', 'Guinea Bissau': 'Guinea-Bissau', 'S. Sudan': 'South Sudan', 'British Raj': 'British India', 'Kingdom of Prussia': 'Prussia', 'Czechoslovak Republic': 'Czechoslovakia', 'Czechoslovak Socialist Republic': 'Czechoslovakia',
  'Occupied Palestinian territory': 'Palestine', 'Palestinian National Authority': 'Palestine', 'West Bank': 'Palestine', 'Gaza Strip': 'Palestine',
  Paris: 'France', Orvieto: 'Italy', 'Kuwait City': 'Kuwait', 'La Paz': 'Bolivia', 'Port Sunlight': 'United Kingdom', Hawaii: 'United States', Illinois: 'United States', 'British Columbia': 'Canada', Puebla: 'Mexico', 'State of Mexico': 'Mexico', 'Canary Islands': 'Spain',
  'Federation of Bosnia and Herzegovina': 'Bosnia and Herzegovina', 'Republika Srpska': 'Bosnia and Herzegovina', 'German cruiser Deutschland': 'Germany', Borneo: '' };
const country = c => { c = (c || '').replace(/^The /, ''); return /^Q\d+$/.test(c) ? '' : SAME[c] ?? c; };  // Q…: a Wikidata id with no name yet
const inPlace = (country, state, name) => (!PLACE.cont || CONT[country] === PLACE.cont) && (!PLACE.country || country === PLACE.country) && (!PLACE.state || state === PLACE.state) && (!PLACE.q || String(name).toLowerCase().includes(PLACE.q));
const inA = a => inPlace(a.country, a.state, a.name), inW = p => inPlace(p[3], p[7], p[4]);

// ---- map: equirectangular, same projection as geo.js
const X = lon => (lon + 180) / 360 * GEO.W, Y = lat => (GEO.N - lat) / (GEO.N - GEO.S) * GEO.H;
const LAND = Object.values(GEO.countries).map(d => new Path2D(d));
const shown = (y, yr) => yr >= NOW || (y != null && y <= yr);

let globe = false, S = 1;  // globe: the turning globe (globe.js) is up instead of the flat map; S: the flat map's pixels per map unit
const at = (lat, lon) => globe ? gproj(lon, lat) : [(X(lon) - VIEW.x) * S, (Y(lat) - VIEW.y) * S, true];  // -> [x, y, visible] on the canvas

function drawMap() {
  const cv = $('cv'), r = devicePixelRatio || 1, w = cv.clientWidth, h = globe ? w : w * GEO.H / GEO.W, yr = year, g = cv.getContext('2d');
  S = w / GEO.W * VIEW.k;
  cv.width = w * r; cv.height = h * r; cv.style.height = h + 'px';
  const css = getComputedStyle(document.body);
  g.fillStyle = css.getPropertyValue('--land');
  if (globe) { g.setTransform(r, 0, 0, r, 0, 0); globeLand(g, w, css.getPropertyValue('--line')); }
  else { g.setTransform(r * S, 0, 0, r * S, -VIEW.x * r * S, -VIEW.y * r * S); LAND.forEach(p => g.fill(p)); g.setTransform(r, 0, 0, r, 0, 0); }
  let n = 0;
  const dot = globe ? Math.max(1.3, Math.min(3, gk * 1.1)) : Math.max(0.9 * S, 1.6);
  const disc = (x, y, rr) => { g.beginPath(); g.arc(x, y, rr, 0, 7); };
  g.globalAlpha = 0.5;
  for (const t of TYPES) if (on.has(t)) {
    g.fillStyle = T[t].c;
    for (const p of WORLD[t] || []) if (shown(p[2], yr) && inW(p)) { const [x, y, v] = at(p[0], p[1]); if (v) g.fillRect(x - dot / 2, y - dot / 2, dot, dot); n++; }
  }
  g.globalAlpha = 1; g.strokeStyle = css.getPropertyValue('--paper'); g.lineWidth = 1;
  for (const a of WALL) if (on.has(a.t) && shown(a.founded, yr) && inA(a)) {
    const [x, y, v] = at(a.lat, a.lon); n++;
    if (v) { g.fillStyle = T[a.t].c; disc(x, y, 3.2); g.fill(); g.stroke(); }
  }
  for (const p of LIT) { const t = litT(p); if (!t) continue;  // places in the news glow
    const [x, y, v] = at(p.lat, p.lon);
    if (!v) continue;
    const glow = g.createRadialGradient(x, y, 0, x, y, 12);
    glow.addColorStop(0, 'rgba(255,214,90,.95)'); glow.addColorStop(.35, 'rgba(255,184,40,.55)'); glow.addColorStop(1, 'rgba(255,170,0,0)');
    g.fillStyle = glow; disc(x, y, 12); g.fill();
    g.fillStyle = T[t].c; disc(x, y, 3.2); g.fill(); g.stroke();
  }
  if (focus) { const [x, y, v] = at(focus.lat, focus.lon); if (v) { g.strokeStyle = css.getPropertyValue('--ink'); g.lineWidth = 2; disc(x, y, 9); g.stroke(); } }
  if (near) {  // you are here, and the circle being searched (1° of latitude ≈ 111 km; map units per degree are equal on both axes)
    const [x, y, v] = at(near.lat, near.lon);
    if (v) { g.strokeStyle = g.fillStyle = '#b3261e'; g.lineWidth = 1.5; disc(x, y, Math.max(4, globe ? near.r / 6371 * grad : near.r / 111 * GEO.W / 360 * S)); g.stroke(); disc(x, y, 4); g.fill(); }
  }
  const area = PLACE.state ? `${PLACE.state}, ${PLACE.country}` : PLACE.country || PLACE.cont, named = PLACE.q ? ` matching “${PLACE.q}”` : '';
  if (!globe && VIEW.k === 1) { base.width = cv.width; base.height = cv.height; base.getContext('2d').drawImage(cv, 0, 0); based = true; blit(); }
  const head = `<b>${n.toLocaleString()}</b> ${yr >= NOW ? 'places' : `places founded by ${yr}`}${area ? ` in ${esc(area)}` : yr >= NOW ? ' today' : ''}${esc(named)}`;
  if (drawMap.head !== head) $('maphead').innerHTML = drawMap.head = head;  // the globe redraws all the time; the words only when they change
  if (globe) aim();
}

function pick(e) {  // nearest wall place to a click, within 12 px; a glowing place in the news within 16 px wins
  if (dragged) { dragged = false; return; }
  const cv = $('cv'), b = cv.getBoundingClientRect(), yr = year, mx = unDrift(e.clientX - b.left), my = e.clientY - b.top;
  const gap = p => { const [x, y, v] = at(p.lat, p.lon); return v ? (x - mx) ** 2 + (y - my) ** 2 : Infinity; };
  let lit, ld = 256;
  for (const p of LIT) if (litT(p)) {
    const d = gap(p);
    if (d < ld) { ld = d; lit = p; }
  }
  if (lit) { if (globe) aimed = lit; return showLit(lit); }  // already in sight: a tap doesn't stop the globe
  let best, bd = 144;
  for (const a of WALL) if (on.has(a.t) && shown(a.founded, yr) && inA(a)) {
    const d = gap(a);
    if (d < bd) { bd = d; best = a; }
  }
  show(best);
}

// ---- places in the news: The Project Wall's daily data/news-places.json (places named in any wall's news), the four
// walls' share of it. A glow on the map; tap for the headlines, each opening the story in a new tab.
let LIT = [], litAt = -1;
const litT = p => [p.w, ...(p.also || [])].find(t => on.has(t));  // the shown GLAM wall it is on, if any
function showLit(p) {
  focus = p; drawMap();
  const t = litT(p), url = p.w === t && p.id ? link({ t, id: p.id }) : site(t), card = $('card');
  card.hidden = false;
  card.innerHTML = `<span class="tag" style="--c:${T[t].c}">${T[t].name.slice(0, -1).replace(/ie$/, 'y')}</span> <span class="tag" style="--c:#b7791f">✦ In the news</span><h3><a href="${url}">${esc(p.name)}</a></h3>
    <ul class="newsprev">${p.news.slice(0, 3).map(n => `<li><a href="${esc(n.u)}">${esc(n.t)}</a><small>${esc(n.src)}${n.src ? ' · ' : ''}${new Date(n.d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></li>`).join('')}</ul>
    <p class="acts"><a class="more" href="${url}">Open on the Wall of ${T[t].name} ›</a> <button type="button" class="chip" id="lit-next">Next in the news ›</button></p>`;
  $('lit-next').onclick = nextLit;
}
function nextLit() { const shown = LIT.filter(litT); if (shown.length) showLit(shown[litAt = (litAt + 1) % shown.length]); }
const drawLitBtn = () => { const n = LIT.filter(litT).length, b = $('lit'); b.hidden = !n; b.textContent = `✦ In the news (${n})`; };
$('lit').onclick = nextLit;

// ---- the whole-world map drifts sideways, like a turning globe, until someone drags it. Drawn once, slid as a picture.
const base = document.createElement('canvas');
let drift = true, off = 0, based = false, mdrag = null, dragged = false;
function blit() {
  const cv = $('cv'), g = cv.getContext('2d'), w = cv.width, o = Math.round(off * w);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, cv.height); g.drawImage(base, o, 0); g.drawImage(base, o - w, 0);
}
const unDrift = mx => { if (globe || VIEW.k !== 1) return mx; const w = $('cv').clientWidth; return ((mx - off * w) % w + w) % w; };
function setDrift(v) { drift = v; $('spin').textContent = v ? '❚❚ Stop' : '▶ Turn'; }
(function tickMap() {
  if (drift && !document.hidden) {
    if (globe) { if ($('cv').getBoundingClientRect().bottom > 0) { glon -= 0.15; drawMap(); } }  // rests while it is scrolled out of sight
    else if (based && VIEW.k === 1) { off = (off + 0.15 / 360) % 1; blit(); }
  }
  requestAnimationFrame(tickMap);
})();
$('cv').addEventListener('pointerdown', e => { dragged = false; if (!globe && VIEW.k === 1) mdrag = { x: e.clientX, off, moved: false }; });
$('cv').addEventListener('pointermove', e => {
  if (!mdrag || !e.buttons) return;
  const dx = e.clientX - mdrag.x;
  if (!mdrag.moved && Math.abs(dx) > 4) { mdrag.moved = true; setDrift(false); }
  if (mdrag.moved) { off = ((mdrag.off + dx / $('cv').clientWidth) % 1 + 1) % 1; if (!based) drawMap(); blit(); }
});
const mup = () => { if (mdrag) dragged = mdrag.moved; mdrag = null; };
$('cv').addEventListener('pointerup', mup); $('cv').addEventListener('pointercancel', mup);

function show(best) {
  const card = $('card');
  card.hidden = !best;
  if (best) card.innerHTML = cardHtml(best);
}
// ---- Wikimedia Commons pictures. Straight to the thumbnail (no Special:FilePath redirect), at a width on Wikimedia's
// standard list (others get rate-limited); if that fails, the img falls back once to Special:FilePath (data-fb).
// A world row that is a hand-picked place under another name id: same name (letters only) within 30 km.
const nm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const sameAs = places => { const at = {}; for (const a of places) if (a.lat != null) (at[nm(a.name)] ||= []).push(a);
  return (name, lat, lon) => (at[nm(name)] || []).some(a => Math.abs(a.lat - lat) < .3 && Math.abs(a.lon - lon) < .4); };
const md5 = s => {
  const k = [], r = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], b = new TextEncoder().encode(s), n = ((b.length + 8 >> 6) + 1) * 16, w = new Uint32Array(n);
  for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  b.forEach((x, i) => w[i >> 2] |= x << (i % 4 * 8)); w[b.length >> 2] |= 0x80 << (b.length % 4 * 8); w[n - 2] = b.length * 8;
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let o = 0; o < n; o += 16) {
    let [a, c, d, e] = h;
    for (let i = 0; i < 64; i++) {
      const q = i >> 4, f = q === 0 ? (c & d) | (~c & e) : q === 1 ? (e & c) | (~e & d) : q === 2 ? c ^ d ^ e : d ^ (c | ~e), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][q] % 16;
      const t = (a + f + k[i] + w[o + g]) | 0, s2 = r[q * 4 + i % 4];
      a = e; e = d; d = c; c = (c + ((t << s2) | (t >>> (32 - s2)))) | 0;
    }
    h = [h[0] + a | 0, h[1] + c | 0, h[2] + d | 0, h[3] + e | 0];
  }
  return h.map(v => [0, 8, 16, 24].map(sh => ((v >>> sh) & 255).toString(16).padStart(2, '0')).join('')).join('');
};
const commonsPage = f => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}`;
function thumb(f, w) {  // w: 120, 250, 330, 500 or 960
  const n = f.replace(/ /g, '_'), h = md5(n), e = encodeURIComponent(n), x = n.split('.').pop().toLowerCase();
  const name = x === 'svg' ? `${w}px-${e}.png` : /^tiff?$/.test(x) ? `lossy-page1-${w}px-${e}.jpg` : /^(pdf|djvu)$/.test(x) ? `page1-${w}px-${e}.jpg` : `${w}px-${e}`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${e}/${name}`;
}
const imgSrc = (f, w) => `src="${thumb(f, w)}" data-fb="https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}"`;
addEventListener('error', e => { const i = e.target; if (i.dataset?.fb) { i.src = i.dataset.fb; delete i.dataset.fb; e.stopImmediatePropagation(); } }, true);
// A wall place's photo: the wall's own copy (tools/photo_copies.py there) when it has one, else Commons.
const PHOTOS = {};
const pic = (a, w) => { const p = PHOTOS[a.t]?.[a.photo]; return p ? `src="${site(a.t) + esc(p.src)}"` : imgSrc(a.photo, w); };
const credit = a => { const p = PHOTOS[a.t]?.[a.photo]; return `Photo: ${esc(p ? [p.author, p.licence].filter(Boolean).join(', ') || 'Wikimedia Commons' : 'Wikimedia Commons')}`; };
function cardHtml(a, big) {
  return `${big && a.photo ? `<figure class="ph"><img ${pic(a, 500)} alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"><figcaption><a href="${commonsPage(a.photo)}">${credit(a)}</a></figcaption></figure>` : ''}<span class="tag" style="--c:${T[a.t].c}">${T[a.t].name.slice(0, -1).replace(/ie$/, 'y')}</span>
    <h3><a href="${link(a)}">${esc(a.name)}</a></h3><p class="meta">${esc([a.city, a.country].filter(Boolean).join(', '))}${a.founded ? ` · founded ${a.founded}` : ''}</p>
    <p>${esc(a.about)}</p>${a.treasure ? `<p><b>Treasure:</b> ${esc(a.treasure)}</p>` : ''}<p class="acts"><a class="more" href="${link(a)}">Open on the Wall of ${T[a.t].name} ›</a> ${stampBtn(a.t + '/' + a.id, a.t, a.name, a.city || a.country)}</p>`;
}

let timer;
function play() {
  if (timer) return stop();
  if (year >= NOW) setYear(MIN, true);
  $('play').textContent = '❚❚ Pause';
  timer = setInterval(() => { setYear(year + 2, true); if (year >= NOW) stop(); }, 110);
}
function stop() { clearInterval(timer); timer = null; $('play').textContent = '▶ Play the centuries'; }
function setYear(v, playing) {
  if (!playing) stop();
  const y = Math.max(MIN, Math.min(NOW, Math.round(v)));
  if (y === year) return;
  year = y; drawMap(); ruler.draw?.(); drawRail();
}

// ---- year ruler: the needle stays in the middle and the years slide beneath it.
// Ported from the Gandhi Sanchaya life map (after the Karnata Sanchaya timeline and Palimpsest, github.com/bebhuvan/Palimpsest, MIT).
const ERAS = [[1450, 1599, 'Renaissance collections'], [1600, 1749, 'Cabinets of curiosity'], [1750, 1849, 'Enlightenment and revolution'],
  [1850, 1913, 'The public institution'], [1914, 1945, 'World wars'], [1946, 1989, 'Independence and rebuilding'], [1990, 2009, 'The digital turn'], [2010, 9999, 'Open access']];
const HALF = w => Math.max(8, Math.min(40, w * 0.028)); // years either side of the needle grow with the ruler's width
const svg = (tag, attrs = {}, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
const famous = () => { const seen = new Set(); return WALL.filter(a => a.founded >= MIN && on.has(a.t) && inA(a) && !seen.has(a.name) && seen.add(a.name)); };

function ruler() {
  const box = $('ruler'), H = 66, RULE = 40;
  const read = document.createElement('div'), s = svg('svg', { role: 'slider', tabindex: 0, height: H, 'aria-valuemin': MIN, 'aria-valuemax': NOW, 'aria-label': 'Year: drag, tap or use the arrow keys' });
  read.className = 'time-ruler-read';
  box.replaceChildren(read, s);
  let width = box.clientWidth || 900, drag = null, c = year;  // c: the year at the middle of the ruler
  const ppy = () => (width / 2 - 10) / HALF(width);
  function draw() {
    // The years slide under a fixed needle, except near 1450 and today, where the ruler stops and the needle moves: no empty half.
    const half = HALF(width), p = ppy(), cx = width / 2;
    c = Math.max(MIN + half, Math.min(year, NOW - half));
    const lo = c - half, hi = c + 1 + half, era = ERAS.find(e => year >= e[0] && year <= e[1]), Xm = y => cx + (y - c - 0.5) * p, nx = Xm(year + 0.5);
    read.innerHTML = `<strong>${year >= NOW ? 'Today' : year}</strong><span>${esc(era?.[2])}</span>`;
    s.setAttribute('viewBox', `0 0 ${width} ${H}`);
    s.setAttribute('aria-valuenow', year);
    s.setAttribute('aria-valuetext', `${year} ${era?.[2] || ''}`);
    const kids = [];
    ERAS.forEach(([from, to, label], i) => {
      if (to + 1 < lo || from > hi) return;
      const x0 = Xm(Math.max(from, lo)), x1 = Xm(Math.min(to + 1, hi)), lw = label.length * 7.4 + 24, mid = (x0 + x1) / 2;
      if (i % 2) kids.push(svg('rect', { class: 'tr-band', x: x0, y: 2, width: Math.max(0, x1 - x0), height: RULE - 2 }));
      // the needle's own era is named once, in the readout above
      if (label !== era?.[2] && x1 - x0 > lw && Math.abs(mid - nx) > lw / 2 + 6) kids.push(svg('text', { class: 'tr-era', x: mid, y: 13, 'text-anchor': 'middle' }, label));
    });
    kids.push(svg('line', { class: 'tr-rule', x1: Xm(lo), x2: Xm(hi), y1: RULE, y2: RULE }));
    const label = [1, 2, 5, 10, 20].find(n => n * p >= (width < 600 ? 44 : 60)) || 20;
    for (let y = Math.ceil(lo); y <= hi; y++) {
      const major = y % label === 0;
      if (!major && p < 5 && y % 5) continue;
      kids.push(svg('line', { class: major ? 'tr-major' : 'tr-tick', x1: Xm(y), x2: Xm(y), y1: RULE, y2: RULE + (major ? 9 : y % 5 ? 3.5 : 6) }));
      if (major && Math.abs(y + 0.5 - year - 0.5) * p > 26 && y <= NOW) kids.push(svg('text', { class: 'tr-num', x: Xm(y + 0.5), y: 58, 'text-anchor': 'middle' }, y));
    }
    const near = famous().filter(a => a.founded >= lo && a.founded <= hi);
    for (const a of near) {
      const mark = svg('line', { class: 'tr-mark', x1: Xm(a.founded + 0.5), x2: Xm(a.founded + 0.5), y1: RULE - 9, y2: RULE, stroke: T[a.t].c });
      mark.append(svg('title', {}, `${a.founded}: ${a.name}`));
      mark.addEventListener('pointerdown', e => e.stopPropagation());
      mark.addEventListener('click', () => { setYear(a.founded); show(a); });
      kids.push(mark);
    }
    // Name at most two places: the nearest on each side that clear the needle and each other.
    if (width >= 600) {
      const taken = [];
      for (const a of near.sort((a, b) => Math.abs(a.founded - year) - Math.abs(b.founded - year))) {
        if (taken.length >= 2) break;
        const px = Xm(a.founded + 0.5), w = a.name.length * 6.4 + 8, left = px < nx, x0 = left ? px - w : px, x1 = left ? px : px + w;
        if ((x0 < nx + 8 && x1 > nx - 8) || x0 < width * 0.08 || x1 > width * 0.92 || taken.some(r => x0 < r.b + 14 && x1 > r.a - 14)) continue;
        taken.push({ a: x0, b: x1 });
        kids.push(svg('text', { class: 'tr-name', x: px + (left ? -4 : 4), y: 30, 'text-anchor': left ? 'end' : 'start' }, a.name));
      }
    }
    kids.push(svg('line', { class: 'tr-needle', x1: nx, x2: nx, y1: 2, y2: RULE + 14 }), svg('path', { class: 'tr-needle-head', d: `M${nx - 5} 0h10l-5 7z` }));
    s.replaceChildren(...kids);
  }
  s.addEventListener('pointerdown', e => { drag = { x: e.clientX, year, moved: false }; s.setPointerCapture(e.pointerId); box.classList.add('dragging'); });
  // only a held button or finger moves the years, never a bare hover
  s.addEventListener('pointermove', e => { if (drag && !e.buttons) { drag = null; box.classList.remove('dragging'); } if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 3) drag.moved = true; if (drag.moved) setYear(drag.year - dx / ppy()); });
  s.addEventListener('pointerup', e => {
    const d = drag; drag = null; box.classList.remove('dragging');
    if (d && !d.moved) { const r = s.getBoundingClientRect(); setYear(Math.floor(c + 0.5 + (e.clientX - r.left - width / 2) / ppy())); } // a tap moves the needle to the tapped year
  });
  s.addEventListener('lostpointercapture', () => { drag = null; box.classList.remove('dragging'); });
  s.addEventListener('pointercancel', () => { drag = null; box.classList.remove('dragging'); });
  s.addEventListener('keydown', e => {
    const keys = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    if (e.key in keys) { e.preventDefault(); setYear(year + keys[e.key] * (e.shiftKey ? 5 : 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setYear(MIN); } else if (e.key === 'End') { e.preventDefault(); setYear(NOW); }
  });
  new ResizeObserver(() => { width = box.clientWidth || width; draw(); }).observe(box);
  ruler.draw = draw;
}

// Story cards under the map: the wall's places founded around the needle's year, nearest first in time order.
function drawRail() {
  const half = HALF($('ruler').clientWidth || 900), list = famous().filter(a => Math.abs(a.founded - Math.min(year, NOW - half)) <= half).sort((a, b) => a.founded - b.founded);
  $('rail').innerHTML = list.map(a => `<button type="button" role="listitem" data-id="${esc(a.t + '/' + a.id)}" style="--c:${T[a.t].c}" aria-pressed="${a.founded === year}">
    ${a.photo ? `<img ${pic(a, 330)} alt="" title="${credit(a)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
    <span class="when">${a.founded} · ${T[a.t].name.slice(0, -1).replace(/ie$/, 'y')}</span><strong>${esc(a.name)}</strong><em>${esc([a.city, a.country].filter(Boolean).join(', '))}</em></button>`).join('')
    || '<p>No place on the walls was founded within these years. Drag the ruler.</p>';
  const hit = $('rail').querySelector('[aria-pressed="true"]'), rail = $('rail');
  if (hit) rail.scrollLeft = hit.offsetLeft - rail.clientWidth / 2 + hit.clientWidth / 2;  // not scrollIntoView: that also scrolls the page while playing
}
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-id]'), a = b && WALL.find(x => x.t + '/' + x.id === b.dataset.id);
  if (a) { setYear(a.founded); show(a); }
});

// ---- Near me: the guides' finder (same distances, same radius choices), across all four walls
const km = (la1, lo1, la2, lo2) => { const r = Math.PI / 180, h = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const kmTag = d => `${d < 10 ? d.toFixed(1) : Math.round(d)} km`;
const one = t => T[t].name.slice(0, -1).replace(/ie$/, 'y').toLowerCase();
function nearMe(then) {
  const b = $('near-me');
  if (!navigator.geolocation) return void ($('nearby').textContent = 'This browser cannot share your location.');
  b.disabled = true; $('nearby').textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => {
    b.disabled = false; $('f-radius').hidden = false;
    near = { lat: p.coords.latitude, lon: p.coords.longitude, r: +$('f-radius').value };
    if (year < NOW) setYear(NOW); else drawMap();
    drawNear(true); if (typeof then === 'function') then();
  }, () => { b.disabled = false; $('nearby').textContent = 'Location was not shared, so places near you cannot be found.'; }, { timeout: 15000, maximumAge: 600000 });
}
function drawNear(fresh) {
  if (!near) return;
  const d = (la, lo) => km(near.lat, near.lon, la, lo), seen = new Set(), count = {};
  const wall = WALL.filter(a => on.has(a.t) && a.lat != null && !seen.has(a.name) && seen.add(a.name) && d(a.lat, a.lon) <= near.r).map(a => [d(a.lat, a.lon), a]).sort((x, y) => x[0] - y[0]);
  const world = TYPES.filter(t => on.has(t)).flatMap(t => (WORLD[t] || []).filter(p => d(p[0], p[1]) <= near.r).map(p => [d(p[0], p[1]), t, p])).sort((x, y) => x[0] - y[0]);
  for (const [, a] of wall) count[a.t] = (count[a.t] || 0) + 1;
  for (const [, t] of world) count[t] = (count[t] || 0) + 1;
  const all = wall.length + world.length, parts = TYPES.filter(t => count[t]).map(t => `<span style="--c:${T[t].c}"><i></i>${count[t].toLocaleString()} ${count[t] === 1 ? one(t) : T[t].name.toLowerCase()}</span>`);
  const row = (dk, t, name, href, key, city) => `<li style="--c:${T[t].c}"><i></i><span>${href ? `<a href="${href}">${esc(name)}</a>` : esc(name)} <small>${one(t)} · ${kmTag(dk)}</small></span>${stampBtn(key, t, name, city)}</li>`;
  $('nearby').innerHTML = `<p><b>${all ? `${all.toLocaleString()} ${all === 1 ? 'place' : 'places'} within ${near.r} km of you` : `Nothing within ${near.r} km yet. Try a wider circle.`}</b> ${parts.join(' ')}</p>` +
    (all ? `<ol>${wall.slice(0, 6).map(([dk, a]) => row(dk, a.t, a.name, link(a), a.t + '/' + a.id, a.city || a.country)).join('')}${world.slice(0, wall.length ? 6 : 10).map(([dk, t, p]) => row(dk, t, p[4], /^Q\d+$/.test(p[5]) ? `https://www.wikidata.org/wiki/${p[5]}` : '', p[5] || t + '/' + p[4], p[6] || p[3])).join('')}</ol>` : '');
  if (fresh && all) confetti();
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'), cols = TYPES.map(t => T[t].c); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;background:${cols[Math.random() * 4 | 0]};animation-delay:${(Math.random() * .7).toFixed(2)}s;--x:${((Math.random() - .5) * 240) | 0}px;--r:${(Math.random() * 900) | 0}deg"></i>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 3800);
}

// ---- finder: search by name, then continent > country > state. The map zooms to what is left.
function places() {  // every shown place as [country, state, name, lat, lon, wall row | null, type, world row | null]
  const out = WALL.filter(a => on.has(a.t) && a.lat != null).map(a => [a.country, a.state, a.name, a.lat, a.lon, a, a.t, null]);
  for (const t of TYPES) if (on.has(t)) for (const p of WORLD[t] || []) out.push([p[3], p[7], p[4], p[0], p[1], null, t, p]);
  return out;
}
function opts(sel, all, counts, pick) {
  const keys = Object.keys(counts).filter(Boolean).sort((a, b) => (b === 'India') - (a === 'India') || a.localeCompare(b));  // India first, the rest A to Z
  sel.innerHTML = `<option value="">${all}</option>` + keys.map(k => `<option value="${esc(k)}"${k === pick ? ' selected' : ''}>${esc(k)} (${counts[k].toLocaleString()})</option>`).join('');
}
function drawFinder() {
  const all = places(), tally = (rows, i) => rows.reduce((m, r) => (m[r[i]] = (m[r[i]] || 0) + 1, m), {});
  const inCont = all.filter(r => !PLACE.cont || CONT[r[0]] === PLACE.cont), inCountry = inCont.filter(r => r[0] === PLACE.country);
  opts($('f-cont'), 'All continents', tally(all.map(r => [CONT[r[0]]]), 0), PLACE.cont);
  opts($('f-country'), 'All countries', tally(inCont, 0), PLACE.country);
  opts($('f-state'), 'All states and regions', tally(inCountry, 1), PLACE.state);
  $('f-state').hidden = !PLACE.country || $('f-state').options.length < 2;
  $('f-clear').hidden = !(PLACE.q || PLACE.cont || PLACE.country);
  const found = PLACE.q.length > 1 ? all.filter(r => inPlace(r[0], r[1], r[2])).sort((a, b) => !a[5] - !b[5]).slice(0, 12) : [];
  $('found').hidden = !PLACE.q;
  $('found').innerHTML = PLACE.q.length < 2 ? '' : found.map((r, i) => `<li style="--c:${T[r[6]].c}"><i></i><button type="button" data-i="${i}">${esc(r[2])}</button> <small>${esc([r[5]?.city || r[7]?.[6], r[1], r[0]].filter(Boolean).join(', '))} · ${one(r[6])}</small></li>`).join('')
    || '<li class="none">No place by that name. Try fewer letters.</li>';
  $('found').rows = found;
}
function fit() {  // zoom to the chosen continent, country or state; middle 96% of points, so a far-off island doesn't shrink the view
  VIEW = { x: 0, y: 0, k: 1 };
  if (!(PLACE.cont || PLACE.country)) return;
  const pts = places().filter(r => inPlace(r[0], r[1], r[2]));
  if (!pts.length) return;
  const q = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))], xs = pts.map(r => X(r[4])).sort((a, b) => a - b), ys = pts.map(r => Y(r[3])).sort((a, b) => a - b);
  const x0 = q(xs, .02), x1 = q(xs, .98), y0 = q(ys, .02), y1 = q(ys, .98), bw = Math.max(x1 - x0, 6) * 1.25, bh = Math.max(y1 - y0, 6) * 1.25;
  const k = Math.max(1, Math.min(40, GEO.W / bw, GEO.H / bh)), w = GEO.W / k, h = GEO.H / k;
  VIEW = { k, x: Math.max(0, Math.min(GEO.W - w, (x0 + x1 - w) / 2)), y: Math.max(0, Math.min(GEO.H - h, (y0 + y1 - h) / 2)) };
}
function setPlace(change) {
  PLACE = { ...PLACE, ...change }; focus = null; show(null);
  fit();  // every change re-frames the map, so Clear and "All" zoom back out to the world
  if (globe) globeFit();
  drawFinder(); drawMap(); ruler.draw?.(); drawRail();
}
let typing;
$('f-q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => setPlace({ q: e.target.value.trim().toLowerCase() }), 200); });
$('f-cont').addEventListener('change', e => setPlace({ cont: e.target.value, country: '', state: '' }));
$('f-country').addEventListener('change', e => setPlace({ country: e.target.value, state: '' }));
$('f-state').addEventListener('change', e => setPlace({ state: e.target.value }));
$('f-clear').addEventListener('click', () => { $('f-q').value = ''; setPlace({ q: '', cont: '', country: '', state: '' }); });
$('found').addEventListener('click', e => {
  const b = e.target.closest('[data-i]'), r = b && $('found').rows[b.dataset.i];
  if (!r) return;
  focus = { lat: r[3], lon: r[4] };
  const k = Math.max(VIEW.k, 12), w = GEO.W / k, h = GEO.H / k;  // zoom in on the place
  VIEW = { k, x: Math.max(0, Math.min(GEO.W - w, X(r[4]) - w / 2)), y: Math.max(0, Math.min(GEO.H - h, Y(r[3]) - h / 2)) };
  if (year < NOW) setYear(NOW);
  drawMap();
  const card = $('card'); card.hidden = false;
  card.innerHTML = r[5] ? cardHtml(r[5]) : `<span class="tag" style="--c:${T[r[6]].c}">${one(r[6])}</span><h3>${esc(r[2])}</h3><p class="meta">${esc([r[7][6], r[1], r[0]].filter(Boolean).join(', '))}${r[7][2] ? ` · founded ${r[7][2]}` : ''}</p>
    <p class="acts">${/^Q\d+$/.test(r[7][5]) ? `<a class="more" href="https://www.wikidata.org/wiki/${r[7][5]}">Open on Wikidata ›</a> ` : ''}${stampBtn(r[7][5] || r[6] + '/' + r[2], r[6], r[2], r[7][6] || r[0])}</p>`;
  $('cv').scrollIntoView({ block: 'center', behavior: 'smooth' });
});

// ---- news: each wall collects its own (tools/news.py, daily Action); here they are merged, newest first
function drawNews() {
  const seen = new Set(), list = NEWS.filter(n => on.has(n.w) && !seen.has(n.t.toLowerCase()) && seen.add(n.t.toLowerCase())).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 24);
  const day = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  $('newslist').innerHTML = list.map(n => `<li style="--c:${T[n.w].c}"><i></i><span><a href="${esc(n.u)}">${esc(n.t)}</a><small>${esc(n.src)}${n.src ? ' · ' : ''}${day(n.d)} · ${one(n.w)} news</small></span></li>`).join('')
    || '<li class="none">The first news arrives with tomorrow morning’s collection.</li>';
}

// ---- tiles, legend, totals
function drawTop() {
  const count = t => WALL.filter(a => a.t === t).length + (WORLD[t] || []).length;
  const all = TYPES.reduce((n, t) => n + count(t), 0);
  const countries = new Set([...WALL.map(a => a.country), ...TYPES.flatMap(t => (WORLD[t] || []).map(p => p[3]))].filter(Boolean)).size;
  const loading = TYPES.some(t => !WORLD[t]);
  $('total').innerHTML = `<b>${all.toLocaleString()}</b> places in <b>${countries}</b> countries${loading ? ' <small>(world maps still loading…)</small>' : ''}`;
  const tile = t => `<a class="tile" style="--c:${T[t].c}" href="${site(t)}"><img src="${site(t)}assets/og.png" alt="" width="1200" height="630" onerror="this.remove()">
    <span class="tb"><b>${count(t).toLocaleString()}</b> <span>${T[t].name.toLowerCase()}</span><small>${WALL.filter(a => a.t === t).length} hand-picked · open the Wall of ${T[t].name} ›</small></span></a>`;
  $('tiles').innerHTML = TYPES.map(tile).join('');
  const allOn = on.size === TYPES.length;
  $('dock-walls').innerHTML = `<li><a href="#map" data-allw style="--c:var(--ink)"${allOn ? ' aria-current="true"' : ''}><i></i>All four walls<small>${all.toLocaleString()}</small></a></li>` + TYPES.map(t => on.size === 1 && on.has(t) ? `<li class="open">${tile(t)}</li>`  // the chosen wall opens into its card
    : `<li><a href="${site(t)}" style="--c:${T[t].c}"><i></i>Wall of ${T[t].name}<small>${count(t).toLocaleString()}</small></a></li>`).join('');
  $('legend').innerHTML = `<button type="button" class="chip" data-allw aria-pressed="${allOn}">All four</button>` + TYPES.map(t => `<button type="button" class="chip" style="--c:${T[t].c}" data-t="${t}" aria-pressed="${on.has(t)}"><i></i>${T[t].name}</button>`).join('');
}

// ---- timeline: histogram of founding years, then the hand-picked places oldest first
function drawTimeline() {
  const bins = {}, step = 25, first = Math.floor(FROM / step) * step;
  const add = (t, y) => { if (y == null || !on.has(t)) return; const k = y < FROM ? 'earlier' : Math.floor(y / step) * step; (bins[k] ||= {})[t] = (bins[k][t] || 0) + 1; };
  WALL.forEach(a => add(a.t, a.founded));
  TYPES.forEach(t => (WORLD[t] || []).forEach(p => add(t, p[2])));
  const keys = ['earlier']; for (let y = first; y <= NOW; y += step) keys.push(y);
  const tot = k => TYPES.reduce((n, t) => n + ((bins[k] || {})[t] || 0), 0), max = Math.max(1, ...keys.map(tot));
  const dated = keys.reduce((n, k) => n + tot(k), 0);
  $('tlnote').textContent = `${dated.toLocaleString()} places with a known founding year, in ${step}-year steps.` +
    (Object.keys(FOUNDED).length > 1 && FOUNDED.retrieved ? ` Years from Wikidata, ${FOUNDED.retrieved}.` : ' World-map years arrive with the first weekly Wikidata run.');
  $('hist').innerHTML = `<div class="bars">${keys.map(k => {
    const parts = TYPES.filter(t => (bins[k] || {})[t]).map(t => `<i style="--c:${T[t].c};height:${bins[k][t] / max * 100}%"></i>`).join('');
    const label = k === 'earlier' ? `before ${FROM}` : `${k}–${k + step - 1}`;
    return `<button type="button" class="bar" data-y="${k === 'earlier' ? FROM : Math.min(NOW, k + step - 1)}" title="${label}: ${tot(k).toLocaleString()}" aria-label="${label}: ${tot(k)} places. Show on the map">${parts}</button>`;
  }).join('')}</div><div class="axis"><span>before ${FROM}</span><span>1600</span><span>1700</span><span>1800</span><span>1900</span><span>2000</span></div>`;

  const twice = new Set();  // a place on two walls (say a museum that is also an archive) is listed once
  const list = WALL.filter(a => a.founded != null && on.has(a.t) && !twice.has(a.name) && twice.add(a.name)).sort((a, b) => a.founded - b.founded || a.name.localeCompare(b.name));
  const era = y => y < 0 ? `${-Math.floor(y / 100) * 100} BCE` : y < 1000 ? 'Before 1000' : `${Math.floor(y / 100)}00s`;
  let html = '', cur;
  for (const a of list) {
    const e = era(a.founded);
    if (e !== cur) { html += `${cur ? '</ol>' : ''}<h4>${e}</h4><ol>`; cur = e; }
    html += `<li style="--c:${T[a.t].c}"><span class="y">${a.founded}</span><i></i><a href="${link(a)}">${esc(a.name)}</a> <small>${esc([a.city, a.country].filter(Boolean).join(', '))}</small></li>`;
  }
  $('river').innerHTML = html + (cur ? '</ol>' : '');
}

// ---- events by month: the walls' international days and each place's own events
function drawEvents() {
  $('months').innerHTML = MONTHS.map((m, i) => `<button type="button" class="chip" data-m="${i + 1}" aria-pressed="${month === i + 1}">${m.slice(0, 3)}</button>`).join('');
  const row = (e, t, where) => `<li style="--c:${T[t].c}"><i></i><span>${e.u ? `<a href="${esc(e.u)}">${esc(e.t)}</a>` : esc(e.t)}${e.when ? ` <small>${esc(e.when)}</small>` : ''}${where ? `<small>${where}</small>` : ''}</span></li>`;
  const seen = new Set(), days = DAYS.filter(e => e.m === month && on.has(e.g) && !seen.has(e.t) && seen.add(e.t));
  const at = WALL.filter(a => on.has(a.t)).flatMap(a => a.events.filter(e => e.m === month && !seen.has(e.t + a.city) && seen.add(e.t + a.city)).map(e => row(e, a.t, `at <a href="${link(a)}">${esc(a.name)}</a>, ${esc(a.city || a.country)}`)));
  $('evs').innerHTML = days.map(e => row(e, e.g)).join('') + at.join('') || `<li class="none">Nothing dated in ${MONTHS[month - 1]} yet.</li>`;
}

function drawAll() { drawLitBtn(); drawFinder(); drawNews(); drawTop(); drawMap(); drawTimeline(); drawEvents(); ruler.draw?.(); drawRail(); drawNear(); window.explore?.draw?.(); }

// ---- wiring
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('allw' in b.dataset) showAll();
  else if (b.dataset.t) { on.has(b.dataset.t) ? on.delete(b.dataset.t) : on.add(b.dataset.t); drawAll(); }
  else if (b.dataset.m) { month = +b.dataset.m; drawEvents(); }
  else if (b.dataset.y) { setYear(+b.dataset.y); $('map').scrollIntoView({ behavior: 'smooth' }); }
});
$('play').addEventListener('click', play);
$('today').addEventListener('click', () => setYear(NOW));
$('near-me').addEventListener('click', () => nearMe());
$('f-radius').addEventListener('change', () => { if (near) { near.r = +$('f-radius').value; drawNear(); drawMap(); } });
ruler();
$('cv').addEventListener('click', pick);
addEventListener('resize', drawMap);
$('walls').innerHTML = TYPES.map(t => `<a href="${site(t)}">Wall of ${T[t].name}</a>`).join(', ');

(async () => {
  FOUNDED = await json('data/founded.json').catch(() => ({}));
  CONT = await json('data/continents.json').catch(() => ({}));
  const walls = await Promise.all(TYPES.map(t => json(site(t) + `data/${t}.json`).catch(() => null)));
  walls.forEach((d, i) => {
    const t = TYPES[i];
    if (!d) return;
    d[t].forEach(a => WALL.push({ ...a, country: country(a.country), t, events: a.events || [], founded: a.founded ?? FOUNDED[t]?.[a.wikidata] }));
    (d.days || []).forEach(e => DAYS.push({ ...e, g: t }));  // g: which wall; t is the event's title
  });
  await Promise.all(TYPES.map(t => json(site(t) + 'data/photos.json').then(d => { PHOTOS[t] = d; }).catch(() => {})));
  json('../the-project-wall/data/news-places.json').then(d => { LIT = d.places.filter(p => [p.w, ...(p.also || [])].some(t => T[t])); drawLitBtn(); drawMap(); }).catch(() => {});
  await Promise.all(TYPES.map(t => json(site(t) + 'data/news.json').then(d => d.items.forEach(it => NEWS.push({ ...it, w: t }))).catch(() => {})));
  if (!WALL.length) $('total').textContent = 'Could not open the four walls. Check your connection and reload.';
  drawAll();
  const onWall = new Set(WALL.map(a => a.wikidata).filter(Boolean));
  const dup = sameAs(WALL), seenQ = new Set();  // one dot per place, even when Wikidata files it under two kinds
  // fetched together, sorted in TYPES order, so a place filed under two kinds always lands on the same one
  const all = await Promise.all(TYPES.map(t => Promise.all([`world-${t}`, 'iima'].map(f => json(site(t) + `data/${f}.json`).catch(() => null)))));
  TYPES.forEach((t, i) => {
    const files = all[i], rows = [];
    for (const d of files) if (d) {
      const f = d.fields, n = f.indexOf('name'), la = f.indexOf('lat'), lo = f.indexOf('lon'), q = f.indexOf('wikidata'), c = f.indexOf('country'), ct = f.indexOf('city'), st = f.indexOf('state');
      // row: [lat, lon, founding year, country, name, wikidata id, city]
      for (const r of d[t] || []) {
        if (onWall.has(r[q]) || seenQ.has(r[q]) || dup(r[n], r[la], r[lo])) continue;
        if (r[q]) seenQ.add(r[q]);
        rows.push([r[la], r[lo], FOUNDED[t]?.[r[q]], country(r[c]), r[n], r[q], r[ct] || '', r[st] || '']);
      }
      if (d === files[1]) { const ty = f.indexOf('type'), u = f.indexOf('url'); for (const r of d[t] || []) HIDDEN.push({ t, name: r[n], city: r[ct], state: r[st], country: country(r[c]), type: r[ty], url: r[u], lat: r[la], lon: r[lo], q: r[q] }); }
    }
    WORLD[t] = rows;
  });
  drawAll();
})();

if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// Always open at the top. The menu scrolls to its section without writing #section into the address, so a reload
// or a reopened tab doesn't jump down the page, and the browser doesn't restore an old scroll position.
history.scrollRestoration = 'manual';
const deep = /^#w=wall-of-[\w-]+\//.test(location.hash) && location.hash;  // a link straight into a wall keeps its hash
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
scrollTo(0, 0);
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const target = document.getElementById(a.getAttribute('href').slice(1));
  if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
}));
// The walls (same site, ../wall-of-…/) open inside the page, in a full-screen viewer; phone Back closes it.
// Other links (Servants of Knowledge, Wikidata…) open in a new tab, so the Grand Wall stays open.
const viewer = $('viewer');
function openWall(href) {
  $('v-frame').contentWindow.location.replace(href); $('v-full').href = href;  // replace: no extra Back steps
  const here = href.split('#')[0]; for (const a of dock.querySelectorAll('.dock-walls a')) a.toggleAttribute('aria-current', a.getAttribute('href') === here);
  if (viewer.open) history.replaceState({ wall: 1 }, '', '#w=' + href.slice(3));
  else { viewer.show(); document.body.classList.add('viewing'); history.pushState({ wall: 1 }, '', '#w=' + href.slice(3)); }  // #w=wall-of-x/#a-id: a link that opens straight into the wall
}
const closeWall = () => { if (location.hash.startsWith('#w=')) history.replaceState(null, '', location.pathname); if (viewer.open) { viewer.close(); document.body.classList.remove('viewing'); dock.querySelector('[aria-current]')?.removeAttribute('aria-current'); $('v-frame').contentWindow.location.replace('about:blank'); } };
$('v-close').onclick = closeWall;
// Picking a wall in the menu: only its places on the map, and its line opens into the wall's card, the way in.
function wallCard(t) {
  closeWall(); on.clear(); on.add(t); show(null); drawAll(); setDock(true);
  $('maphead').scrollIntoView({ behavior: 'smooth' });
}
// Back to every wall at once: the "All four" chip and the menu's first line.
function showAll() { TYPES.forEach(t => on.add(t)); drawAll(); }
addEventListener('keydown', e => { if (e.key === 'Escape') dock.classList.contains('open') ? setDock(false) : closeWall(); });
addEventListener('popstate', () => { if (!location.hash.startsWith('#w=')) closeWall(); });  // inside The Project Wall, its Back steps pass through here too
if (deep) addEventListener('load', () => openWall('../' + deep.slice(3)));
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'), href = a?.getAttribute('href');
  if (!a || a.id === 'v-full') return;
  if (a.closest('.dock') && innerWidth < 1100) setDock(false);
  if ('allw' in a.dataset) { e.preventDefault(); closeWall(); showAll(); $('maphead').scrollIntoView({ behavior: 'smooth' }); return; }
  if (a.closest('.dock-walls') && !a.classList.contains('tile')) { e.preventDefault(); wallCard(TYPES.find(t => href === site(t))); return; }
  if (href.startsWith('#')) { closeWall(); return; }
  if (href.startsWith('../')) { e.preventDefault(); openWall(href); return; }
  a.target = '_blank'; a.rel = 'noopener';
}, true);

// ---- the menu: a dock on the screen's edge with the sections and every wall. It floats over an open wall too,
// so you can jump wall to wall. Tap the tab or slide it out; slide it back to the edge to tuck it away. Either side.
const dock = $('dock');
function setDock(open) {
  dock.classList.toggle('open', open);
  for (const b of [$('dock-tab'), $('menu-btn')]) b.setAttribute('aria-expanded', open);
}
const side = v => { dock.dataset.side = v; try { localStorage.setItem('glam-dock-side', v); } catch {} };
side((() => { try { return localStorage.getItem('glam-dock-side'); } catch {} })() || (window.top !== window ? 'right' : 'left'));  // inside The Project Wall, keep clear of its menu on the left
setDock(innerWidth >= 1100);
$('dock-tab').onclick = $('menu-btn').onclick = () => setDock(!dock.classList.contains('open'));
$('dock-close').onclick = () => setDock(false);
$('dock-side').onclick = () => side(dock.dataset.side === 'left' ? 'right' : 'left');
let sx = null;  // a slide towards the edge closes, away from it opens (touch: the browser may cancel pointer events while panning)
const slideEnd = x => {
  if (sx == null) return;
  const dx = (x - sx) * (dock.dataset.side === 'left' ? 1 : -1); sx = null;
  if (Math.abs(dx) > 40) setDock(dx > 0);
};
dock.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
dock.addEventListener('touchend', e => slideEnd(e.changedTouches[0].clientX));
dock.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') sx = e.clientX; });
dock.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') slideEnd(e.clientX); });
