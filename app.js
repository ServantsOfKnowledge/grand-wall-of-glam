// Grand Wall of GLAM: reads the four sister walls' data at runtime (same site, ../wall-of-<type>/data/), keeps no copy.
// The only data of its own is data/founded.json (Wikidata founding years), refreshed weekly by .github/workflows/founded.yml.
const T = {
  galleries: { name: 'Galleries', c: '#c8861a', hash: 'g-' },
  libraries: { name: 'Libraries', c: '#4f5bd5', hash: 'a-' },
  archives: { name: 'Archives', c: '#0f8a94', hash: 'a-' },
  museums: { name: 'Museums', c: '#9b4fd1', hash: 'a-' },
};
const TYPES = Object.keys(T), NOW = new Date().getFullYear(), FROM = 1500;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const site = t => `../wall-of-${t}/`, link = a => site(a.t) + '#' + T[a.t].hash + a.id;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });

let WALL = [], DAYS = [], FOUNDED = {}, month = new Date().getMonth() + 1;
const WORLD = {}, on = new Set(TYPES);   // WORLD[t]: [lat, lon, year|undefined, country], wall places left out

// ---- map: equirectangular, same projection as geo.js
const X = lon => (lon + 180) / 360 * GEO.W, Y = lat => (GEO.N - lat) / (GEO.N - GEO.S) * GEO.H;
const LAND = Object.values(GEO.countries).map(d => new Path2D(d));
const shown = (y, yr) => yr >= NOW || (y != null && y <= yr);

function drawMap() {
  const cv = $('cv'), r = devicePixelRatio || 1, w = cv.clientWidth, s = w / GEO.W, yr = +$('yr').value, g = cv.getContext('2d');
  cv.width = w * r; cv.height = GEO.H * s * r; cv.style.height = GEO.H * s + 'px';
  g.setTransform(r * s, 0, 0, r * s, 0, 0);
  const css = getComputedStyle(document.body);
  g.fillStyle = css.getPropertyValue('--land'); LAND.forEach(p => g.fill(p));
  let n = 0;
  const dot = Math.max(0.9, 1.6 / s);
  g.globalAlpha = 0.5;
  for (const t of TYPES) if (on.has(t)) {
    g.fillStyle = T[t].c;
    for (const p of WORLD[t] || []) if (shown(p[2], yr)) { g.fillRect(X(p[1]) - dot / 2, Y(p[0]) - dot / 2, dot, dot); n++; }
  }
  g.globalAlpha = 1; g.strokeStyle = css.getPropertyValue('--paper'); g.lineWidth = 1 / s;
  for (const a of WALL) if (on.has(a.t) && shown(a.founded, yr)) {
    g.fillStyle = T[a.t].c; g.beginPath(); g.arc(X(a.lon), Y(a.lat), 3.2 / s, 0, 7); g.fill(); g.stroke(); n++;
  }
  $('yrout').textContent = yr >= NOW ? 'Today' : 'by ' + yr;
  $('maphead').innerHTML = `<b>${n.toLocaleString()}</b> ${yr >= NOW ? 'places today' : `places founded by ${yr}`}`;
}

function pick(e) {  // nearest wall place to a click, within 12 px
  const cv = $('cv'), b = cv.getBoundingClientRect(), s = cv.clientWidth / GEO.W, yr = +$('yr').value;
  let best, bd = 144;
  for (const a of WALL) if (on.has(a.t) && shown(a.founded, yr)) {
    const d = (X(a.lon) * s - (e.clientX - b.left)) ** 2 + (Y(a.lat) * s - (e.clientY - b.top)) ** 2;
    if (d < bd) { bd = d; best = a; }
  }
  const card = $('card');
  card.hidden = !best;
  if (best) card.innerHTML = `<span class="tag" style="--c:${T[best.t].c}">${T[best.t].name.slice(0, -1).replace(/ie$/, 'y')}</span>
    <h3><a href="${link(best)}">${esc(best.name)}</a></h3><p class="meta">${esc([best.city, best.country].filter(Boolean).join(', '))}${best.founded ? ` · founded ${best.founded}` : ''}</p>
    <p>${esc(best.about)}</p><a class="more" href="${link(best)}">Open on the Wall of ${T[best.t].name} ›</a>`;
}

let timer;
function play() {
  if (timer) return stop();
  const yr = $('yr');
  if (+yr.value >= NOW) yr.value = FROM;
  $('play').textContent = '❚❚ Pause';
  timer = setInterval(() => { yr.value = Math.min(NOW, +yr.value + 4); drawMap(); if (+yr.value >= NOW) stop(); }, 90);
}
function stop() { clearInterval(timer); timer = null; $('play').textContent = '▶ Play'; }

// ---- tiles, legend, totals
function drawTop() {
  const count = t => WALL.filter(a => a.t === t).length + (WORLD[t] || []).length;
  const all = TYPES.reduce((n, t) => n + count(t), 0);
  const countries = new Set([...WALL.map(a => a.country), ...TYPES.flatMap(t => (WORLD[t] || []).map(p => p[3]))].filter(Boolean)).size;
  const loading = TYPES.some(t => !WORLD[t]);
  $('total').innerHTML = `<b>${all.toLocaleString()}</b> places in <b>${countries}</b> countries${loading ? ' <small>(world maps still loading…)</small>' : ''}`;
  $('tiles').innerHTML = TYPES.map(t => `<a class="tile" style="--c:${T[t].c}" href="${site(t)}"><b>${count(t).toLocaleString()}</b><span>${T[t].name.toLowerCase()}</span>
    <small>${WALL.filter(a => a.t === t).length} hand-picked on the Wall of ${T[t].name} ›</small></a>`).join('');
  $('legend').innerHTML = TYPES.map(t => `<button type="button" class="chip" style="--c:${T[t].c}" data-t="${t}" aria-pressed="${on.has(t)}"><i></i>${T[t].name}</button>`).join('');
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

function drawAll() { drawTop(); drawMap(); drawTimeline(); drawEvents(); }

// ---- wiring
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.t) { on.has(b.dataset.t) ? on.delete(b.dataset.t) : on.add(b.dataset.t); drawAll(); }
  else if (b.dataset.m) { month = +b.dataset.m; drawEvents(); }
  else if (b.dataset.y) { stop(); $('yr').value = b.dataset.y; drawMap(); $('map').scrollIntoView({ behavior: 'smooth' }); }
});
$('yr').max = NOW; $('yr').value = NOW;
$('yr').addEventListener('input', () => { stop(); drawMap(); });
$('play').addEventListener('click', play);
$('cv').addEventListener('click', pick);
addEventListener('resize', drawMap);
$('walls').innerHTML = TYPES.map(t => `<a href="${site(t)}">Wall of ${T[t].name}</a>`).join(', ');

(async () => {
  FOUNDED = await json('data/founded.json').catch(() => ({}));
  const walls = await Promise.all(TYPES.map(t => json(site(t) + `data/${t}.json`).catch(() => null)));
  walls.forEach((d, i) => {
    const t = TYPES[i];
    if (!d) return;
    d[t].forEach(a => WALL.push({ ...a, t, events: a.events || [], founded: a.founded ?? FOUNDED[t]?.[a.wikidata] }));
    (d.days || []).forEach(e => DAYS.push({ ...e, g: t }));  // g: which wall; t is the event's title
  });
  if (!WALL.length) $('total').textContent = 'Could not open the four walls. Check your connection and reload.';
  drawAll();
  const onWall = new Set(WALL.map(a => a.wikidata).filter(Boolean));
  await Promise.all(TYPES.map(async t => {
    const files = await Promise.all([`world-${t}`, 'iima'].map(f => json(site(t) + `data/${f}.json`).catch(() => null)));
    const rows = [];
    for (const d of files) if (d) {
      const f = d.fields, la = f.indexOf('lat'), lo = f.indexOf('lon'), q = f.indexOf('wikidata'), c = f.indexOf('country');
      for (const r of d[t] || []) if (!onWall.has(r[q])) rows.push([r[la], r[lo], FOUNDED[t]?.[r[q]], r[c]]);
    }
    WORLD[t] = rows;
    drawAll();
  }));
})();
