// Explore: nine small ways into the walls. Uses app.js's data (WALL, WORLD, HIDDEN, FOUNDED, near) and helpers.
const GLAM = TYPES.filter(t => t !== 'manuscripts');  // the passport challenge is one of each G, L, A, M
// A world row is [lat, lon, year, country, name, wikidata id, city]; see app.js.

const PASS = 'glam-passport';  // { key: { t, name, city, at } }: stamped only when the visitor says they've been
const passport = () => { try { return JSON.parse(localStorage.getItem(PASS)) || {}; } catch { return {}; } };
function stampBtn(key, t, name, city) {
  const on = !!passport()[key];
  return `<button type="button" class="stamp" data-stamp="${esc(key)}" data-st="${t}" data-nm="${esc(name)}" data-city="${esc(city || '')}" aria-pressed="${on}">${on ? '✓ Been here' : 'I’ve been here'}</button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-stamp]');
  if (!b) return;
  const p = passport(), k = b.dataset.stamp, city = b.dataset.city;
  if (p[k]) delete p[k]; else p[k] = { t: b.dataset.st, name: b.dataset.nm, city, at: new Date().toISOString().slice(0, 10) };
  localStorage.setItem(PASS, JSON.stringify(p));
  document.querySelectorAll(`[data-stamp="${CSS.escape(k)}"]`).forEach(x => { x.setAttribute('aria-pressed', !!p[k]); x.textContent = p[k] ? '✓ Been here' : 'I’ve been here'; });
  if (p[k] && city && GLAM.every(t => Object.values(p).some(s => s.city === city && s.t === t))) confetti();  // all four GLAM kinds in one city
  if (xtab === 'passport') explore.draw();
});

// Every place with a name, wall places first, one entry per place.
let ALL = [], allFor = -1;
function everything() {
  const n = TYPES.reduce((s, t) => s + (WORLD[t] || []).length, 0);
  if (n === allFor) return ALL;
  const seen = new Set();
  ALL = WALL.filter(a => !seen.has(a.name) && seen.add(a.name)).map(a => ({ t: a.t, name: a.name, y: a.founded, city: a.city, country: a.country, lat: a.lat, lon: a.lon, q: a.wikidata, href: link(a), key: a.t + '/' + a.id, wall: a }));
  for (const t of TYPES) for (const p of WORLD[t] || []) ALL.push({ t, name: p[4], y: p[2], country: p[3], city: p[6], lat: p[0], lon: p[1], q: p[5], key: p[5] || t + '/' + p[4], href: /^Q\d+$/.test(p[5]) ? `https://www.wikidata.org/wiki/${p[5]}` : '' });
  allFor = n;
  return ALL;
}
const where = x => esc([x.city, x.country].filter(Boolean).join(', '));
const item = (x, extra = '') => `<li style="--c:${T[x.t].c}"><i></i><span>${x.href ? `<a href="${x.href}">${esc(x.name)}</a>` : esc(x.name)} <small>${one(x.t)}${x.y != null ? ` · ${x.y}` : ''}${where(x) ? ` · ${where(x)}` : ''}${extra}</small></span></li>`;
const counts = list => TYPES.map(t => [t, list.filter(x => x.t === t).length]).filter(([, n]) => n).map(([t, n]) => `<span style="--c:${T[t].c}"><i></i>${n.toLocaleString()} ${n === 1 ? one(t) : T[t].name.toLowerCase()}</span>`).join(' ');
const loadingNote = () => TYPES.some(t => !WORLD[t]) ? '<p class="note">The world maps are still loading, so these numbers will grow.</p>' : '';
const wallsFirst = (a, b) => !!b.wall - !!a.wall;

const WAVES = [
  [1683, 'The Ashmolean in Oxford opens: one of the first museums built for the public, not for a private collector.'],
  [1753, 'The British Museum is founded by an Act of Parliament, and promises to be open “to all studious and curious persons”.'],
  [1793, 'In the middle of the French Revolution, the Louvre opens as a museum of the nation, free to everyone.'],
  [1850, 'Britain’s Public Libraries Act lets towns pay for free public libraries. Free lending libraries start to spread.'],
  [1883, 'The first Carnegie library opens in Dunfermline. Over the next four decades Andrew Carnegie pays for more than 2,500 libraries worldwide.'],
  [1949, 'Newly independent India builds national institutions: the National Museum (1949) and, soon after, the National Gallery of Modern Art (1954).'],
  [1996, 'The Internet Archive starts saving the web. Archives and libraries begin putting their collections online for anyone to read.'],
];
const GAPALIAS = { 'United States of America': ['United States'], China: ['China', "People's Republic of China"], Czechia: ['Czechia', 'Czech Republic'], 'Bosnia and Herz.': ['Bosnia and Herzegovina'],
  'Central African Rep.': ['Central African Republic'], Congo: ['Republic of the Congo'], "Côte d'Ivoire": ['Ivory Coast', "Côte d'Ivoire"], 'Dem. Rep. Congo': ['Democratic Republic of the Congo'],
  'Dominican Rep.': ['Dominican Republic'], 'Eq. Guinea': ['Equatorial Guinea'], 'Falkland Is.': ['Falkland Islands'], Gambia: ['The Gambia'], Macedonia: ['North Macedonia'], 'N. Cyprus': ['Northern Cyprus'],
  'S. Sudan': ['South Sudan'], 'Solomon Is.': ['Solomon Islands'], 'W. Sahara': ['Western Sahara'], eSwatini: ['Eswatini'], Bahamas: ['The Bahamas'] };

const X_TABS = [
  ['born', '🎂 Born the same year'], ['today', '📅 On this day'], ['oldest', '🏛 Oldest near me'], ['walk', '🚶 Walk through a city'], ['waves', '🌊 Waves of founding'],
  ['hidden', '🔎 Hidden India'], ['passport', '🛂 Passport challenge'], ['surprise', '🎲 Surprise me'], ['gaps', '🗺 Gaps on the map'],
];
let xtab = 'born', born = 1990, walkCity = '', walkStep = -1, walkTimer, wave = 0, hiddenPick;

const VIEWS = {
  born() {
    const list = everything().filter(x => x.y === born).sort(wallsFirst);
    return `<p><label for="born-y">Your birth year</label> <input id="born-y" type="number" inputmode="numeric" min="${MIN}" max="${NOW}" value="${born}"></p>
      <p class="big"><b>${list.length.toLocaleString()}</b> ${list.length === 1 ? 'place was' : 'places were'} founded in ${born}. ${counts(list)}</p>
      ${list.length ? `<ul class="xl">${list.slice(0, 40).map(x => item(x)).join('')}</ul>${list.length > 40 ? `<p class="note">and ${(list.length - 40).toLocaleString()} more.</p>` : ''}` : '<p>None that we know of yet. Try a year either side.</p>'}
      <p><button type="button" class="chip" data-go="${born}">See the world in ${born} on the map ›</button></p>${loadingNote()}`;
  },
  today() {
    const d = new Date(), md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, M = FOUNDED.md || {};
    const list = everything().filter(x => x.q && M[x.t]?.[x.q] === md).sort((a, b) => a.y - b.y);
    const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
    const ev = DAYS.filter(e => e.m === d.getMonth() + 1).slice(0, 6);
    return `<p class="big">On ${label}: ${list.length ? `<b>${list.length}</b> ${list.length === 1 ? 'place was' : 'places were'} founded on this day.` : 'no place on the walls has a founding date recorded for this day yet.'}</p>
      ${list.length ? `<ul class="xl">${list.slice(0, 30).map(x => item(x, ` · ${NOW - x.y} years ago`)).join('')}</ul>` : ''}
      ${FOUNDED.md ? '' : '<p class="note">Founding days arrive with the next weekly Wikidata run.</p>'}
      <h3>This month</h3><ul class="xl">${ev.map(e => `<li style="--c:${T[e.g].c}"><i></i><span>${e.u ? `<a href="${esc(e.u)}">${esc(e.t)}</a>` : esc(e.t)}</span></li>`).join('')}</ul>
      <p><a href="#events">All of this month’s days and events ›</a></p>`;
  },
  oldest() {
    if (!near) return `<p>Find the oldest gallery, library, archive or museum within 50 km of you that is still standing.</p><p><button type="button" class="chip" id="x-locate">📍 Use my location</button></p>`;
    const list = everything().filter(x => x.y != null && x.lat != null && km(near.lat, near.lon, x.lat, x.lon) <= 50).sort((a, b) => a.y - b.y);
    if (!list.length) return '<p>No place within 50 km of you has a known founding year yet.</p>' + loadingNote();
    const o = list[0], age = NOW - o.y;
    return `<p class="big">The oldest within 50 km: <b>${o.href ? `<a href="${o.href}">${esc(o.name)}</a>` : esc(o.name)}</b>, a ${one(o.t)} founded in ${o.y}, ${age.toLocaleString()} years ago, ${kmTag(km(near.lat, near.lon, o.lat, o.lon))} from you.</p>
      <h3>Then</h3><ul class="xl">${list.slice(1, 9).map(x => item(x, ` · ${kmTag(km(near.lat, near.lon, x.lat, x.lon))}`)).join('')}</ul>${loadingNote()}`;
  },
  walk() {
    const by = {};
    for (const x of everything()) if (x.y != null && x.city && x.lat != null) (by[x.city + '|' + x.country] ||= []).push(x);
    const cities = Object.entries(by).filter(([, l]) => l.length >= 5).sort((a, b) => a[0].localeCompare(b[0]));
    if (!walkCity || !by[walkCity]) walkCity = ['Kolkata|India', 'Paris|France', 'Cairo|Egypt'].find(c => by[c]) || cities[0]?.[0] || '';
    const list = (by[walkCity] || []).sort((a, b) => a.y - b.y);
    return `<p><label for="walk-c">City</label> <select id="walk-c">${cities.map(([k, l]) => `<option value="${esc(k)}"${k === walkCity ? ' selected' : ''}>${esc(k.replace('|', ', '))} (${l.length})</option>`).join('')}</select>
      <button type="button" class="chip" id="walk-go">${walkTimer ? '❚❚ Pause' : '▶ Walk in founding order'}</button></p>
      <ol class="xl walk">${list.map((x, i) => item(x).replace('<li', `<li data-i="${i}"${i === walkStep ? ' aria-current="step"' : ''}`)).join('')}</ol>${loadingNote()}`;
  },
  waves() {
    const [y, t] = WAVES[wave], by = everything().filter(x => x.y != null && x.y <= y).length;
    return `<div class="stops">${WAVES.map(([wy], i) => `<button type="button" class="chip" data-wave="${i}" aria-pressed="${i === wave}">${wy}</button>`).join('')}</div>
      <p class="big"><b>${y}</b> ${esc(t)}</p><p>By ${y}, ${by.toLocaleString()} of today’s places had been founded. The map above now shows them.</p>
      <p>${wave < WAVES.length - 1 ? `<button type="button" class="chip" data-wave="${wave + 1}">Next stop: ${WAVES[wave + 1][0]} ›</button>` : '<button type="button" class="chip" data-wave="0">Start again</button>'}</p>`;
  },
  hidden() {
    if (!HIDDEN.length) return '<p>Loading IIMA’s Archives on India…</p>';
    hiddenPick ||= HIDDEN[Math.random() * HIDDEN.length | 0];
    const h = hiddenPick, kinds = {};
    for (const x of HIDDEN) kinds[x.type || 'Other'] = (kinds[x.type || 'Other'] || 0) + 1;
    return `<p>${HIDDEN.length} collections from <a href="https://archives.iima.ac.in/archives_on_india.html">Archives on India</a> by IIMA Archives: archives, libraries and museums that are on no other map. Meet one at a time.</p>
      <div class="card hid" style="--c:${T[h.t].c}"><span class="tag" style="--c:${T[h.t].c}">${esc(h.type || one(h.t))}</span><h3>${h.url ? `<a href="${esc(h.url)}">${esc(h.name)}</a>` : esc(h.name)}</h3>
      <p class="meta">${esc([h.city, h.state, h.country].filter(Boolean).join(', '))}</p>
      <p>Listed by IIMA Archives among the places in ${esc(h.state || h.city || 'India')} that keep India’s records. ${h.url ? 'Its own page has the details.' : 'IIMA’s list has no web page for it yet: if you know it, add it on Wikidata.'}</p>
      <p class="acts"><button type="button" class="chip" id="hid-next">Show me another ›</button> ${stampBtn(h.q || h.t + '/' + h.name, h.t, h.name, h.city || h.state)}</p></div>
      <p class="note">${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)} ${n}`).join(' · ')}</p>`;
  },
  passport() {
    const p = passport(), cities = {};
    for (const s of Object.values(p)) (cities[s.city || 'Somewhere'] ||= new Set()).add(s.t);
    const done = Object.entries(cities).filter(([, s]) => GLAM.every(t => s.has(t))).map(([c]) => c);
    return `<p>Visit one gallery, one library, one archive and one museum in the same city. Tap “I’ve been here” on a place (on its card, in Near me or in Hidden India) after you’ve been, and it gets a stamp. Stamps stay on this device.</p>
      ${Object.keys(cities).length ? Object.entries(cities).map(([c, s]) => `<div class="pp"><b>${esc(c)}</b> ${GLAM.map(t => `<span class="st" style="--c:${T[t].c}" aria-label="${T[t].name.slice(0, -1).replace(/ie$/, 'y')}: ${s.has(t) ? 'stamped' : 'not yet'}">${s.has(t) ? '✓' : '·'} ${one(t)}</span>`).join('')}${s.size === 4 ? ' <em>Challenge done! 🎉</em>' : ''}</div>`).join('')
        : '<p class="big">No stamps yet. Try <button type="button" class="chip" id="pp-near">📍 Near me</button> to find all four close by.</p>'}
      ${done.length ? `<p class="big">You finished the challenge in ${done.map(esc).join(', ')}.</p>` : ''}
      <p class="note">${Object.keys(p).length} ${Object.keys(p).length === 1 ? 'stamp' : 'stamps'}</p>`;
  },
  surprise() {
    const list = WALL.filter(a => a.about), a = list[Math.random() * list.length | 0];
    if (!a) return '<p>Loading…</p>';
    focus = { lat: a.lat, lon: a.lon }; drawMap();
    return `<div class="card surprise">${cardHtml(a, true)}</div><p><button type="button" class="chip" id="sur-next">🎲 Another</button></p>`;
  },
  gaps() {
    const cnt = {};
    for (const x of everything()) cnt[x.country] = (cnt[x.country] || 0) + 1;
    const rows = Object.keys(GEO.countries).filter(c => c !== 'Antarctica' && c !== 'Fr. S. Antarctic Lands').map(c => [c, (GAPALIAS[c] || [c]).reduce((n, k) => n + (cnt[k] || 0), 0)]).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
    const empty = rows.filter(r => !r[1]).length;
    return `<p class="big">${empty} ${empty === 1 ? 'country has' : 'countries have'} no gallery, library, archive or museum on the map yet, and many more have only a handful. That is a gap in Wikidata, not in the world.</p>
      <ul class="gaps">${rows.slice(0, 30).map(([c, n]) => `<li><b>${n}</b> ${esc(GAPALIAS[c]?.[0] || c)}</li>`).join('')}</ul>
      <p>Know one of them? <a href="https://www.wikidata.org/wiki/Special:NewItem">Add it on Wikidata</a> with its coordinates and “instance of” museum, library, archive or art gallery. It shows up on the four walls, and here, at the next weekly refresh.</p>${loadingNote()}`;
  },
};

function explore(tab) {
  if (tab) { xtab = tab; if (tab !== 'walk') stopWalk(); if (tab === 'hidden') hiddenPick = null; }
  if (xtab !== 'surprise' && xtab !== 'walk' && focus) { focus = null; drawMap(); }
  $('xtabs').innerHTML = X_TABS.map(([k, l]) => `<button type="button" class="chip" data-x="${k}" aria-pressed="${k === xtab}">${l}</button>`).join('');
  $('xp').innerHTML = VIEWS[xtab]();
}
explore.draw = () => { if (!['surprise', 'hidden'].includes(xtab)) explore(); };  // data changed: redraw, but keep the place being shown

function stopWalk() { clearInterval(walkTimer); walkTimer = null; }
function walkTo(i) {
  const li = $('xp').querySelectorAll('.walk li'), list = [...li];
  if (!list[i]) return stopWalk(), explore();
  walkStep = i;
  list.forEach((x, j) => x.toggleAttribute('aria-current', j === i));
  const by = everything().filter(x => x.y != null && x.city && x.city + '|' + x.country === walkCity).sort((a, b) => a.y - b.y), x = by[i];
  focus = { lat: x.lat, lon: x.lon }; setYear(x.y, true);
  const box = $('xp').querySelector('.walk'); box.scrollTop = list[i].offsetTop - box.offsetTop - box.clientHeight / 2;  // not scrollIntoView: that scrolls the page
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.x) explore(b.dataset.x);
  else if (b.dataset.go) { setYear(+b.dataset.go); $('map').scrollIntoView({ behavior: 'smooth' }); }
  else if (b.dataset.wave) { wave = +b.dataset.wave; setYear(WAVES[wave][0]); explore(); }
  else if (b.id === 'x-locate' || b.id === 'pp-near') nearMe(() => explore());
  else if (b.id === 'hid-next') { hiddenPick = null; explore(); }
  else if (b.id === 'sur-next') explore();
  else if (b.id === 'walk-go') {
    if (walkTimer) { stopWalk(); b.textContent = '▶ Walk in founding order'; return; }
    b.textContent = '❚❚ Pause';
    walkTo(walkStep + 1 >= $('xp').querySelectorAll('.walk li').length ? 0 : walkStep + 1);
    walkTimer = setInterval(() => walkTo(walkStep + 1), 1600);
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'born-y') { born = Math.max(MIN, Math.min(NOW, +e.target.value || born)); explore(); $('born-y').focus(); }
  if (e.target.id === 'walk-c') { walkCity = e.target.value; walkStep = -1; stopWalk(); explore(); }
});
explore();
