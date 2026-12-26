// Looking round the yard: the two tabs, finding and choosing things, going to places. The areas themselves are in areas.js.
import {Vector3} from './three.module.js';
import {view, canvas, camera, controls, redraw, onDraw, onModel, onNewVersion, items, itemAt, itemPlace, changeItem, lightUp, portrait, onDetail, flyTo, look, zoom, setCovered} from './live.js';
import {hideable} from './panels.js';
import {PLACES as SITE_PLACES, ABOUT, LINK} from './site.js';
import {areaList, areaAt, selectArea, showAreas, onTap, onAreas, onMode, leavePaint} from './areas.js';

const $ = id => document.getElementById(id), panel = $('panel');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const icon = (name, cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'fam-icon i ' + cls); u.setAttribute('href', '#s-' + name); s.append(u); return s; };
$('about-yard').append(...LINK ? [el('p', {}, el('a', {href: LINK[0], textContent: LINK[1]}))] : [], ...ABOUT.map(t => el('p', {textContent: t})));
const phone = matchMedia('(max-width:899px)');

// ---- What the panel shows: the yard, one thing, all areas, or one area ---------------------------------------------
let tab = 'yard', chosen = null, areaOpen = false;
const hidden = new Set(); // things the person hid. Not saved: they come back with the page.
function panelShows() {
  $('yard').hidden = tab !== 'yard' || !!chosen;
  $('thing').hidden = tab !== 'yard' || !chosen;
  $('areas').hidden = tab !== 'areas' || areaOpen;
  $('editor').hidden = tab !== 'areas' || !areaOpen;
  for (const t of ['yard', 'areas']) $('tab-' + t).setAttribute('aria-pressed', t === tab);
}
function openTab(t) {
  tab = t;
  if (t === 'areas') choose(null); else { leavePaint(); selectArea(null); }
  showAreas(t === 'areas');
  panelShows();
}
$('tab-yard').onclick = () => { openTab('yard'); atLeastHalf(); };
$('tab-areas').onclick = () => { openTab('areas'); atLeastHalf(); };
onAreas(open => { areaOpen = open; if (open && tab !== 'areas') openTab('areas'); if (open) { $('editor').scrollTop = 0; if (view.dataset.mode === 'move') atLeastHalf(); } panelShows(); });

// ---- Things --------------------------------------------------------------------------------------------------------
let groups = [], all = new Map();
const SHOWN = {'Boats on land': l => l.find(i => /24 m/.test(i.name)), 'Boats in the water': l => l.find(i => /ferry/i.test(i.name)), 'Machines and scaffolds': l => l.find(i => i.name === 'Forklift'), Vehicles: l => l.find(i => i.name === 'Ute')}; // the picture for a group
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const where = (i, lifts) => { const p = itemPlace(i.id); return i.id[0] === 'R' ? 'rack' : lifts.some(l => flat(l, p.center) < 4) ? 'lift' : p.bottom < 1 ? 'water' : 'land'; };
const PLACE = {rack: 'In the racks', water: 'In the water', land: 'On the hardstand', lift: 'In a travel lift'};
const NAME = {lift: 'Travel lift', vehicle: 'Vehicle', person: 'Person', machine: 'Machine', scaffold: 'Scaffold', container: 'Container', tank: 'Tank'};
function readThings() {
  const list = items();
  all = new Map(list.map(i => [i.id, i]));
  const lifts = list.filter(i => i.kind === 'lift').map(i => itemPlace(i.id).center);
  for (const i of list) if (i.kind === 'boat') i.where = where(i, lifts);
  const boats = w => list.filter(i => i.kind === 'boat' && i.where === w).sort((a, b) => (b.length ?? 0) - (a.length ?? 0) || (a.place ?? '').localeCompare(b.place ?? ''));
  const of = (...k) => list.filter(i => k.includes(i.kind));
  groups = [['Travel lifts', of('lift')], ['Boats on land', [...boats('lift'), ...boats('land')]], ['Boats in the water', boats('water')], ['Boats in the racks', boats('rack')], ['Machines and scaffolds', of('machine', 'scaffold')],
    ['Containers and tanks', of('container', 'tank')], ['Vehicles', of('vehicle')], ['People', of('person')]].filter(([, l]) => l.length);
  drawThings();
}
const detail = i => i.place ?? i.id;
const sharp = Math.min(2, devicePixelRatio || 1);
// A side view of a thing. Things that look the same share one picture.
const kept = new Map();
function picture(i, w, h) {
  const c = el('canvas', {className: 'pic', width: w * sharp, height: h * sharp}), look = `${i.name}|${i.paint}|${w}`;
  const have = kept.get(look);
  c.ariaHidden = 'true';
  if (have) { c.getContext('2d').drawImage(have, 0, 0); return c; }
  if (!waitingFor.has(look)) { waitingFor.set(look, []); portrait(c, i.id, () => { kept.set(look, c); for (const o of waitingFor.get(look)) o.getContext('2d').drawImage(c, 0, 0); waitingFor.delete(look); }); }
  else waitingFor.get(look).push(c);
  return c;
}
const waitingFor = new Map();
function row(i) {
  const b = el('button', {type: 'button', className: 'thing' + (hidden.has(i.id) ? ' off' : ''), onclick: () => choose(i.id, true)}, picture(i, 76, 38), el('span', {textContent: i.name}), el('small', {textContent: detail(i)}));
  b.onpointerenter = e => { if (e.pointerType === 'mouse') over(i.id); };
  b.onpointerleave = () => over(null);
  return el('li', {}, b);
}
function drawThings() {
  const words = $('find').value.trim().toLowerCase().split(/\s+/).filter(Boolean), fits = t => words.every(w => t.toLowerCase().includes(w));
  const open = new Set([...$('things').querySelectorAll('details[open]')].map(d => d.dataset.name));
  const found = groups.map(([name, l]) => [name, words.length ? l.filter(i => fits(`${i.name} ${i.id} ${i.place ?? ''} ${name}`)) : l]).filter(([, l]) => l.length);
  const parts = found.map(([name, l]) => {
    const d = el('details', {open: words.length ? true : open.has(name) && !drawThings.wasSearch}, el('summary', {}, picture(SHOWN[name]?.(l) ?? l[0], 84, 44), el('span', {textContent: name}), el('span', {className: 'n', textContent: l.length}), icon('turn', 'turn')));
    d.dataset.name = name;
    const fill = () => { if (d.open && d.children.length < 2) d.append(el('ul', {}, ...l.map(row))); };
    d.ontoggle = fill;
    fill();
    return d;
  });
  const places = words.length ? areaList().filter(a => fits(`${a.code} ${a.name} ${a.use}`)) : [];
  if (places.length) parts.unshift(el('details', {open: true}, el('summary', {}, 'Areas', el('span', {className: 'n', textContent: places.length}), icon('turn', 'turn')),
    el('ul', {}, ...places.map(a => { const b = el('button', {type: 'button', className: 'thing', onclick: () => { openTab('areas'); selectArea(a.id); if (a.center) flyTo(a.center, new Vector3(-70, 80, 85)); }}, el('i'), a.name || 'No name yet', el('small', {textContent: a.code})); b.firstChild.style.background = a.color; return el('li', {}, b); }))));
  $('things').replaceChildren(...parts.length ? parts : [el('p', {className: 'none', textContent: 'Nothing found. Try a type, such as "yacht", or a number, such as "B12".'})]);
  drawThings.wasSearch = words.length > 0;
}
$('find').oninput = drawThings;
$('find').onfocus = () => atLeastHalf();

function choose(id, go = false) {
  chosen = id;
  over(null);
  lightUp(id);
  if (go) leftPlace();
  if (id) {
    const i = all.get(id), p = itemPlace(id), a = areaAt(p.center.x, p.center.z), facts = [['Number', id]];
    if (i.kind === 'boat') facts.push(['Now', PLACE[i.where]]);
    if (i.place) facts.push(['Rack place', i.place]);
    if (i.boat) facts.push(['Round', all.get(i.boat)?.name ?? i.boat]);
    if (a) facts.push(['Area', `${a.code}: ${a.name || 'no name yet'}`]);
    $('thing-name').textContent = i.name;
    drawPlate(i);
    $('thing-kind').textContent = i.kind === 'boat' ? 'Boat (example)' : NAME[i.kind] ?? i.kind;
    $('facts').replaceChildren(...facts.flatMap(([k, v]) => [el('dt', {textContent: k}), el('dd', {textContent: v})]));
    $('thing-hide').textContent = hidden.has(id) ? 'Show' : 'Hide';
    $('thing').scrollTop = 0;
    atLeastHalf();
    if (go) goTo(id);
  }
  panelShows();
}
function drawPlate(i) {
  const c = $('drawing');
  $('thing').hidden = false;
  c.width = Math.round(c.clientWidth * sharp); c.height = Math.round(c.clientHeight * sharp);
  portrait(c, i.id, ({span, wide}) => {
    if (chosen !== i.id) return;
    $('plate').style.setProperty('--span', (span * 100).toFixed(1) + '%');
    $('dim').textContent = (i.length ?? span * wide).toLocaleString('en-NZ', {maximumFractionDigits: 1}) + ' m';
  });
}
onDetail(() => { if (chosen) drawPlate(all.get(chosen)); });
function goTo(id) {
  const {center, size} = itemPlace(id), far = Math.max(16, Math.hypot(size.x, size.y, size.z) * 1.9) * Math.max(1, 1.1 / ((view.clientWidth - cover[0]) / (view.clientHeight - cover[1])));
  const now = camera.position.clone().sub(controls.target).setY(0).normalize(); // keep looking the same way
  if (id[0] === 'R') { flyTo(center, new Vector3(-.55, .3, .75).normalize().multiplyScalar(far)); return; }
  flyTo(center, now.multiplyScalar(.85).setY(.5).normalize().multiplyScalar(far));
}
$('go').onclick = () => goTo(chosen);
$('thing-back').onclick = () => { choose(null); drawThings(); };
$('thing-hide').onclick = () => { const h = !hidden.has(chosen); h ? hidden.add(chosen) : hidden.delete(chosen); changeItem(chosen, {hidden: h}); $('thing-hide').textContent = h ? 'Show' : 'Hide'; };

// ---- Pointing in the 3D view ---------------------------------------------------------------------------------------
let pointed = null;
function over(id) { if (id === pointed) return; pointed = id; lightUp(id === chosen ? null : id, 'hover'); id && tab === 'yard' ? view.dataset.over = '' : delete view.dataset.over; }
let waiting = 0;
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || e.buttons || tab !== 'yard') return;
  const {clientX, clientY} = e;
  waiting ||= requestAnimationFrame(() => { waiting = 0; over(itemAt(clientX, clientY)?.id ?? null); });
});
canvas.addEventListener('pointerleave', () => over(null));
onTap((e, area) => {
  if (tab !== 'yard') return false;
  const i = itemAt(e.clientX, e.clientY);
  if (i) choose(i.id);
  else if (chosen) choose(null);
  else if (area) { selectArea(area); }
  return true;
});
canvas.addEventListener('dblclick', e => { if (tab === 'yard') { const i = itemAt(e.clientX, e.clientY); if (i) goTo(i.id); } });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && tab === 'yard' && chosen) choose(null);
  if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); shade.open(); openTab('yard'); choose(null); $('find').focus(); }
});
// The name over the thing under the pointer, or over the chosen thing.
const tag = $('tag'), spot = new Vector3();
onDraw(() => {
  const id = pointed ?? chosen, p = id && tab === 'yard' && itemPlace(id);
  if (!p || p.hidden) { tag.hidden = true; return; }
  spot.set(p.center.x, p.top + .6, p.center.z).project(camera);
  tag.hidden = spot.z > 1;
  if (tag.dataset.id !== id) { const i = all.get(id); tag.dataset.id = id; tag.replaceChildren(i.name, el('small', {textContent: detail(i)})); }
  tag.style.transform = `translate(${(spot.x + 1) / 2 * view.clientWidth}px,${Math.max(phone.matches ? 92 : 82, (1 - spot.y) / 2 * view.clientHeight - 8)}px) translate(-50%,-100%)`;
});

// ---- Places --------------------------------------------------------------------------------------------------------
const PLACES = [['Whole yard', () => look('3d', true)], ['From above', () => look('top', true)], ...SITE_PLACES];
$('places').append(...PLACES.map(([name, at, from]) => el('button', {type: 'button', className: 'fam-btn', onclick: e => {
  for (const b of $('places').children) b.setAttribute('aria-pressed', b === e.currentTarget);
  if (phone.matches) size('low');
  if (typeof at === 'function') return at();
  const k = Math.max(1, 1.45 / ((view.clientWidth - cover[0]) / (view.clientHeight - cover[1])));
  flyTo(new Vector3(...at), new Vector3(...from).multiplyScalar(k));
}}, el('span', {textContent: name}))));
$('places').firstChild.setAttribute('aria-pressed', true);
const leftPlace = () => { for (const b of $('places').children) b.setAttribute('aria-pressed', false); };
controls.addEventListener('start', leftPlace);
$('nearer').onclick = () => zoom(.7);
$('farther').onclick = () => zoom(1.4);
$('north').onclick = () => { const o = camera.position.clone().sub(controls.target), flat = Math.hypot(o.x, o.z); flyTo(controls.target.clone(), new Vector3(0, o.y, Math.max(flat, .1))); };
const needle = $('north').firstElementChild;
onDraw(() => {
  needle.style.transform = `rotate(${controls.getAzimuthalAngle()}rad)`;
  // The scale bar is true at the middle of the picture.
  const per = 2 * camera.position.distanceTo(controls.target) * Math.tan(camera.fov * Math.PI / 360) / view.clientHeight, most = per * 150, ten = 10 ** Math.floor(Math.log10(most)), n = [5, 2, 1].find(k => k * ten <= most) * ten;
  $('scale').style.width = n / per + 'px';
  $('metres').textContent = n + ' m';
});

// ---- Panel size: the 3D view keeps its middle in the free part -----------------------------------------------------
let cover = [0, 0];
const bare = () => document.body.hasAttribute('data-bare'); // the person hid the panel
function fit() {
  const small = phone.matches, h = {low: 124, half: Math.min(innerHeight * .58, 480), high: innerHeight * .88}[panel.dataset.size];
  cover = bare() ? [0, 0] : small ? [0, Math.min(h, innerHeight * .58)] : [panel.offsetLeft + panel.offsetWidth, 0];
  document.documentElement.style.setProperty('--left', cover[0] + 'px');
  document.documentElement.style.setProperty('--below', (bare() ? 0 : h) + 'px');
  setCovered(...cover);
}
function size(s) { panel.dataset.size = s; fit(); }
function atLeastHalf() { if (phone.matches && panel.dataset.size === 'low') size('half'); }
onMode(painting => { if (phone.matches) size(painting ? 'low' : 'half'); }); // room to paint
let pull = null;
$('handle').onpointerdown = e => { pull = {y: e.clientY, moved: 0}; e.target.setPointerCapture(e.pointerId); };
$('handle').onpointermove = e => { if (pull) pull.moved = e.clientY - pull.y; };
$('handle').onpointerup = () => { const all = ['low', 'half', 'high'], at = all.indexOf(panel.dataset.size), d = pull?.moved ?? 0; pull = null; size(Math.abs(d) < 8 ? (at ? 'low' : 'half') : all[Math.max(0, Math.min(2, at + (d < 0 ? 1 : -1)))]); };
$('handle').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); size(panel.dataset.size === 'low' ? 'half' : 'low'); } };
addEventListener('resize', fit);
phone.addEventListener('change', fit);
const shade = hideable({root: document.body, hide: $('panel-hide'), show: $('panel-show'), change: off => { fit(); if (!off && chosen) drawPlate(all.get(chosen)); }});
look('3d');

// ---- Messages ------------------------------------------------------------------------------------------------------
let toastTimer = 0;
function toast(text, bad = false) { clearTimeout(toastTimer); Object.assign($('toast'), {textContent: text, hidden: false}); $('toast').classList.toggle('bad', bad); if (!bad) toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000); }
onNewVersion(() => toast('The yard is updated.'));
new MutationObserver(() => { const s = $('status'); if (s.classList.contains('bad')) toast(s.textContent, true); else if ($('toast').classList.contains('bad')) $('toast').hidden = true; }).observe($('status'), {attributes: true, childList: true});
onModel(() => { hidden.clear(); kept.clear(); readThings(); if (chosen) all.has(chosen) ? choose(chosen) : choose(null); });
panelShows();
