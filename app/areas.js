// The block editor. An area is a set of blocks with a name, a use and a note on who uses it. Nothing about the yard's layout is fixed here.
import * as T from './three.module.js';
import {view, canvas, scene, camera, controls, redraw, onDraw, onModel, heightAt, pointAt, setGrid} from './live.js';
import {USES, AREAS, GONE} from './guesses.js';
import {ANGLE} from './site.js';

const STORE = 'yard-areas-v1', FORMAT = 'yard-areas', UNDO_STEPS = 60, MAX_BLOCKS = 60000;
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// ---- What is saved -------------------------------------------------------------------------------------------------
let state;             // {grid: {size, angle}, uses: [{id, name, color}], areas: [{id, code, name, use, who, guess, hidden}]}
let owner = new Map(); // block "i,j" -> area id. One block belongs to one area.
let selected = null, draftUse = null, mode = 'move', brush = 1;
let showGrid = false; // colours and names over the yard: on in the Areas tab, off when a person only looks round

const areaOf = id => state.areas.find(a => a.id === id);
const useOf = a => state.uses.find(u => u.id === a.use) ?? state.uses[0];
const newId = (list, p) => { let n = 1; while (list.some(x => x.id === p + n)) n++; return p + n; };
const letters = n => (n > 25 ? letters(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
const number = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const nextCode = () => letters(Math.max(0, ...state.areas.map(a => number(a.code))));

function data() {
  const cells = Object.fromEntries(state.areas.map(a => [a.id, []]));
  for (const [k, id] of owner) cells[id].push(k);
  return {format: FORMAT, version: 1, grid: state.grid, uses: state.uses, areas: state.areas.map(a => ({...a, cells: cells[a.id]}))};
}
// Reads our own storage and files from people, so it checks everything and changes nothing until all of it is good.
function take(d) {
  const bad = why => { throw new Error(why); };
  if (d?.format !== FORMAT || d.version !== 1 || !Array.isArray(d.uses) || !Array.isArray(d.areas)) bad('This is not a yard areas file.');
  const text = (v, n) => String(v ?? '').slice(0, n), size = +d.grid?.size, angle = +d.grid?.angle;
  if (!(size >= 1 && size <= 50) || !Number.isFinite(angle)) bad('The block size in this file is not right.');
  const uses = d.uses.map(u => ({id: text(u.id, 40), name: text(u.name, 60), color: /^#[0-9a-f]{6}$/i.test(u.color) ? u.color : '#5c6b73'}));
  const areas = d.areas.map(a => ({id: text(a.id, 40), code: /^[A-Z]{1,3}$/.test(a.code) ? a.code : 'A', name: text(a.name, 120), use: text(a.use, 40), who: text(a.who, 500), guess: !!a.guess, hidden: !!a.hidden}));
  const unique = l => l.every(x => x.id) && new Set(l.map(x => x.id)).size === l.length;
  if (!uses.length || !unique(uses) || !unique(areas) || areas.some(a => !uses.some(u => u.id === a.use))) bad('The areas in this file do not fit together.');
  const cells = new Map();
  d.areas.forEach((a, n) => { for (const k of a.cells ?? []) if (/^-?\d{1,4},-?\d{1,4}$/.test(k)) cells.set(k, areas[n].id); });
  if (cells.size > MAX_BLOCKS) bad('This file has too many blocks.');
  if (state && (state.grid.size !== size || state.grid.angle !== angle)) heights.clear();
  state = {grid: {size, angle}, uses, areas};
  owner = cells;
  if (!areaOf(selected)) selected = null;
  if (!uses.some(u => u.id === draftUse)) draftUse = null;
}
function firstGuesses() {
  let old = {};
  try { old = JSON.parse(localStorage.getItem('yard')) ?? {}; } catch {} // names typed on the first version of this page
  const grid = {size: 5, angle: ANGLE}, taken = new Set();
  const areas = AREAS.map(({code, name, use, corners, known = false, who = ''}) => {
    const uv = corners.map(([x, z]) => toGrid(x, z, grid)), us = uv.map(p => p[0]), vs = uv.map(p => p[1]), cells = [];
    for (let j = Math.floor(Math.min(...vs)); j <= Math.max(...vs); j++) for (let i = Math.floor(Math.min(...us)); i <= Math.max(...us); i++)
      if (!taken.has(i + ',' + j) && inside(i + .5, j + .5, uv)) { taken.add(i + ',' + j); cells.push(i + ',' + j); }
    return {id: 'guess' + code, code, name: old[code] || name, use, who, guess: !old[code] && !known, hidden: false, cells};
  }).sort((a, b) => a.code < b.code ? -1 : 1);
  return {format: FORMAT, version: 1, grid, uses: USES, areas};
}
function inside(x, y, P) {
  let r = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r;
  return r;
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(data())); $('saved').textContent = 'Saved in this browser.'; }
  catch { $('saved').textContent = 'This browser cannot save. Use "Save to a file".'; }
}

const undone = [], redone = [], snapshot = () => JSON.stringify(data());
function remember(before) { undone.push(before); if (undone.length > UNDO_STEPS) undone.shift(); redone.length = 0; }
function change(f) { const before = snapshot(); f(); remember(before); save(); refresh(); }
function step(from, to) {
  if (!from.length || stroke) return;
  to.push(snapshot());
  take(JSON.parse(from.pop()));
  save();
  refresh();
}

// ---- Blocks in the 3D view -----------------------------------------------------------------------------------------
function toGrid(x, z, {size, angle} = state.grid) {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [(x * c + z * s) / size, (z * c - x * s) / size];
}
function toYard(u, v) {
  const {size, angle} = state.grid, a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [(u * c - v * s) * size, (u * s + v * c) * size];
}
// A block sits on the highest thing under it, but does not climb a wall that only touches its corner.
const heights = new Map();
function heightOf(k) {
  if (!heights.has(k)) {
    const [i, j] = k.split(',').map(Number), at = (u, v) => heightAt(...toYard(i + u, j + v)), mid = at(.5, .5);
    heights.set(k, mid === null ? null : Math.max(mid, ...[[.06, .06], [.94, .06], [.94, .94], [.06, .94]].map(p => at(...p)).filter(h => h !== null && h - mid < 4.5)));
  }
  return heights.get(k);
}
const layer = (material, order) => { const m = new T.Mesh(new T.BufferGeometry(), material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
const tops = layer(new T.MeshBasicMaterial({toneMapped: false, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide}), 1);
const edges = layer(new T.MeshBasicMaterial({toneMapped: false, vertexColors: true, side: T.DoubleSide}), 0);
const pointer = layer(new T.MeshBasicMaterial({color: '#fff', transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide}), 2);

function fill(mesh, points, colors, parts = 4) {
  const g = new T.BufferGeometry(), n = points.length / 12, index = new Uint32Array(n * 6);
  for (let q = 0; q < n; q++) index.set([0, 1, 2, 0, 2, 3].map(x => x + q * 4), q * 6);
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  if (colors) g.setAttribute('color', new T.Float32BufferAttribute(colors, parts));
  g.setIndex(new T.BufferAttribute(index, 1));
  mesh.geometry.dispose();
  mesh.geometry = g;
}
const THICK = .15, SIDES = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]];
function drawBlocks() {
  const tp = [], tc = [], ep = [], ec = [], sums = new Map();
  const quad = (list, a, b, c, d) => list.push(...a, ...b, ...c, ...d);
  const looks = new Map(state.areas.map(a => [a.id, {a, color: new T.Color(useOf(a).color), line: new T.Color(a.id === selected ? '#ffffff' : useOf(a).color)}]));
  for (const [k, id] of owner) {
    const {a, color, line} = looks.get(id);
    if (a.hidden || !showGrid && id !== selected) continue;
    const y0 = heightOf(k);
    if (y0 === null) continue;
    const [i, j] = k.split(',').map(Number), y = y0 + THICK, p = (u, v, h) => { const [x, z] = toYard(i + u, j + v); return [x, h, z]; };
    quad(tp, p(0, 0, y), p(1, 0, y), p(1, 1, y), p(0, 1, y));
    const alpha = id === selected ? .62 : selected ? .2 : .4;
    for (let n = 0; n < 4; n++) tc.push(color.r, color.g, color.b, alpha);
    for (const [di, dj, u0, v0, u1, v1] of SIDES) {
      if (owner.get((i + di) + ',' + (j + dj)) === id) continue;
      const w = id === selected ? .12 : .07, in0 = [u0 - di * w, v0 - dj * w], in1 = [u1 - di * w, v1 - dj * w];
      quad(ep, p(u0, v0, y + .03), p(u1, v1, y + .03), p(...in1, y + .03), p(...in0, y + .03));
      quad(ep, p(u0, v0, y0), p(u1, v1, y0), p(u1, v1, y + .03), p(u0, v0, y + .03));
      for (let n = 0; n < 4; n++) ec.push(line.r, line.g, line.b);
      for (let n = 0; n < 4; n++) ec.push(line.r * .55, line.g * .55, line.b * .55);
    }
    const s = sums.get(id) ?? {n: 0, u: 0, v: 0, cells: []};
    s.n++; s.u += i; s.v += j; s.cells.push([i, j, y]);
    sums.set(id, s);
  }
  fill(tops, tp, tc);
  fill(edges, ep, ec, 3);
  placeLabels(sums);
  redraw();
}

let labels = [];
function placeLabels(sums) {
  labels.forEach(l => l.e.remove());
  labels = [...sums].map(([id, s]) => {
    const a = areaOf(id), far = ([i, j]) => (i - s.u / s.n) ** 2 + (j - s.v / s.n) ** 2;
    const [i, j, y] = s.cells.reduce((best, c) => far(c) < far(best) ? c : best); // a block of the area, so the label is never outside it
    const [x, z] = toYard(i + .5, j + .5);
    const e = el('span', {className: 'fam-mark label area' + (id === selected ? ' on' : '') + (a.guess ? ' guess' : '')}, el('b', {textContent: a.code}), el('span', {textContent: a.name || 'No name yet'}));
    e.firstChild.style.background = useOf(a).color;
    $('labels').append(e);
    return {id, e, n: s.n, at: new T.Vector3(x, y + 2, z), full: e.offsetWidth, small: 26};
  }).sort((p, q) => (q.id === selected) - (p.id === selected) || q.n - p.n);
}
// Labels that would cover another one shrink to their letter.
const spot = new T.Vector3();
onDraw(() => {
  const used = [], W = view.clientWidth, H = view.clientHeight;
  const free = r => used.every(u => r[2] < u[0] || r[0] > u[2] || r[3] < u[1] || r[1] > u[3]);
  for (const l of labels) {
    spot.copy(l.at).project(camera);
    const x = (spot.x + 1) / 2 * W, y = (1 - spot.y) / 2 * H, rect = w => [x - w / 2 - 2, y - 15, x + w / 2 + 2, y + 15];
    const seen = spot.z < 1 && x > -40 && x < W + 40 && y > -20 && y < H + 20;
    l.e.hidden = !seen;
    if (!seen) continue;
    const short = l.id !== selected && (W < 700 || !free(rect(l.full))); // on a phone, keep the yard clear while painting
    l.e.classList.toggle('short', short);
    l.rect = rect(short ? l.small : l.full);
    used.push(l.rect);
    l.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
});

// ---- Mouse and touch -----------------------------------------------------------------------------------------------
// Move: drag turns the view, a tap selects an area. Paint and Erase: the left button or one finger paints, the right button or two fingers move the view.
const down = new Set();
let stroke = null, tap = null;
function setMode(m) {
  mode = m;
  const painting = m !== 'move';
  controls.mouseButtons = {LEFT: painting ? null : T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: painting ? T.MOUSE.ROTATE : T.MOUSE.PAN};
  controls.touches = {ONE: painting ? null : T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN};
  view.dataset.mode = m;
  setGrid(painting, state.grid);
  if (!painting) { draftUse = null; fill(pointer, []); }
  refresh();
  modeTold?.(painting);
}
function blockAt(e) {
  const p = pointAt(e.clientX, e.clientY);
  return p && toGrid(p.x, p.z).map(Math.floor);
}
function brushBlocks([i, j]) {
  const r = (brush - 1) / 2, list = [];
  for (let b = j - r; b <= j + r; b++) for (let a = i - r; a <= i + r; a++) if (heightOf(a + ',' + b) !== null) list.push(a + ',' + b);
  return list;
}
function paintAt(at) {
  for (const k of brushBlocks(at)) {
    const now = owner.get(k);
    if (now && now !== selected && areaOf(now).hidden) { stroke.blocked = true; continue; } // never change what the person cannot see
    if (mode === 'erase') { if (now) { owner.delete(k); stroke.changed = true; } continue; }
    if (now === selected && selected) continue;
    if (!selected) {
      selected = newId(state.areas, 'a');
      state.areas.push({id: selected, code: nextCode(), name: '', use: draftUse ?? state.uses[0].id, who: '', guess: false, hidden: false});
      draftUse = null;
    }
    owner.set(k, selected);
    stroke.changed = true;
  }
}
function moveStroke(e) {
  const to = blockAt(e);
  if (!to) return;
  const from = stroke.last ?? to, n = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
  for (let s = 0; s <= n; s++) paintAt([0, 1].map(d => Math.round(from[d] + (to[d] - from[d]) * s / n)));
  stroke.last = to;
  drawSoon();
}
let drawing = 0;
const drawSoon = () => { drawing ||= requestAnimationFrame(() => { drawing = 0; drawBlocks(); }); };
function endStroke(keep) {
  if (!stroke) return;
  const s = stroke;
  stroke = null;
  if (!keep) { selected = s.selected; draftUse = s.draftUse; take(JSON.parse(s.before)); }
  else if (s.changed) { remember(s.before); save(); }
  refresh();
  if (keep && s.blocked) hint('A hidden area is here. Show it first.');
}
canvas.addEventListener('pointerdown', e => {
  down.add(e.pointerId);
  if (down.size > 1) { endStroke(false); tap = null; return; } // a second finger: the person wants to move the view
  if (e.button !== 0 || e.ctrlKey) return;
  if (mode === 'move') { tap = {x: e.clientX, y: e.clientY}; return; }
  const a = areaOf(selected);
  stroke = {id: e.pointerId, before: snapshot(), selected, draftUse, changed: false};
  if (mode === 'paint' && a) a.hidden = false;
  moveStroke(e);
});
canvas.addEventListener('pointermove', e => {
  if (stroke?.id === e.pointerId) moveStroke(e);
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null;
  if (mode !== 'move' && e.pointerType === 'mouse' && !(e.buttons & 2)) {
    const at = blockAt(e), points = [];
    for (const k of at ? brushBlocks(at) : []) {
      const [i, j] = k.split(',').map(Number), y = heightOf(k) + THICK + .1;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const [x, z] = toYard(i + u, j + v); points.push(x, y, z); }
    }
    fill(pointer, points);
    redraw();
  }
});
canvas.addEventListener('pointerleave', () => { fill(pointer, []); redraw(); });
addEventListener('pointerup', e => {
  down.delete(e.pointerId);
  if (stroke?.id === e.pointerId) endStroke(true);
  if (!tap || e.target !== canvas) { tap = null; return; }
  tap = null;
  const under = blockAt(e), over = under && owner.get(under.join());
  if (tapped?.(e, over && !areaOf(over).hidden ? over : null)) return;
  const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  const label = labels.find(l => !l.e.hidden && l.rect && x >= l.rect[0] && x <= l.rect[2] && y >= l.rect[1] && y <= l.rect[3]);
  const id = label?.id ?? over;
  select(id && !areaOf(id).hidden ? id : null);
});
addEventListener('pointercancel', e => { down.delete(e.pointerId); tap = null; if (stroke?.id === e.pointerId) endStroke(false); });
addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? step(redone, undone) : step(undone, redone); }
  if (e.key === 'Escape') setMode('move');
});

// ---- Panel ---------------------------------------------------------------------------------------------------------
const count = () => { const c = {}; for (const id of owner.values()) c[id] = (c[id] ?? 0) + 1; return c; };
const metres = n => (n * state.grid.size ** 2).toLocaleString('en-NZ') + ' m²';
const hint = t => { $('hint').textContent = t; };
function select(id) { selected = id; draftUse = null; refresh(); }

// ---- For viewer.js -------------------------------------------------------------------------------------------------
let tapped = null, told = null, modeTold = null, wasOpen = null;
export const onTap = f => { tapped = f; };             // f(event, area under it): true if it is dealt with
export const onMode = f => { modeTold = f; };              // f(is the person painting?)
export const onAreas = f => { told = f; };              // f(is one area open?)
export const selectArea = id => { if (id !== selected || draftUse) select(id); };
export const leavePaint = () => { if (mode !== 'move') setMode('move'); };
export function showAreas(on) { showGrid = on; refresh(); }
export const areaAt = (x, z) => areaOf(owner.get(toGrid(x, z).map(Math.floor).join())) ?? null;
export const areaList = () => state.areas.map(a => {
  let n = 0, u = 0, v = 0;
  for (const [k, id] of owner) if (id === a.id) { const [i, j] = k.split(',').map(Number); n++; u += i + .5; v += j + .5; }
  const [x, z] = n ? toYard(u / n, v / n) : [];
  return {id: a.id, code: a.code, name: a.name, use: useOf(a).name, color: useOf(a).color, center: n ? new T.Vector3(x, 3, z) : null};
});

function refresh() {
  const c = count(), a = areaOf(selected);
  for (const b of document.querySelectorAll('[data-mode-button]')) b.setAttribute('aria-pressed', b.dataset.modeButton === mode);
  for (const b of document.querySelectorAll('[data-brush]')) b.setAttribute('aria-pressed', +b.dataset.brush === brush);
  $('tools').hidden = !showGrid;
  $('hint').hidden = $('brushes').hidden = $('finish').hidden = mode === 'move';
  view.toggleAttribute('data-areas', showGrid);
  $('undo').disabled = !undone.length;
  $('redo').disabled = !redone.length;
  const touch = matchMedia('(pointer: coarse)').matches, how = touch ? 'Two fingers move the view.' : 'Hold the right mouse button to turn the view.';
  hint(mode === 'move' ? '' : mode === 'erase' ? `Drag to erase blocks. ${how}`
    : a ? `Painting ${a.code}: ${a.name || 'no name yet'}. ${how}` : `Painting a new area: ${useOf({use: draftUse}).name}. ${how}`);

  if (wasOpen !== !!a) { wasOpen = !!a; told?.(wasOpen); }
  if (a) {
    $('code').textContent = a.code;
    if (document.activeElement !== $('name')) $('name').value = a.name;
    if (document.activeElement !== $('who')) $('who').value = a.who;
    $('use').replaceChildren(...state.uses.map(u => el('option', {value: u.id, textContent: u.name, selected: u.id === a.use})));
    $('size').textContent = `${metres(c[a.id] ?? 0)} (${c[a.id] ?? 0} blocks of ${state.grid.size} × ${state.grid.size} m)`;
    $('guess').hidden = !a.guess;
    $('hide').textContent = a.hidden ? 'Show' : 'Hide';
  }
  $('new').replaceChildren(...state.uses.map(u => {
    const b = el('button', {type: 'button', className: 'fam-btn use', onclick: () => { selected = null; draftUse = u.id; setMode('paint'); }}, el('i'), u.name || 'No name');
    b.firstChild.style.background = u.color;
    b.setAttribute('aria-pressed', mode === 'paint' && !a && draftUse === u.id);
    return b;
  }));
  $('list').replaceChildren(...state.areas.map(x => {
    const open = el('button', {type: 'button', className: 'open', onclick: () => select(x.id)}, el('b', {textContent: x.code}),
      el('span', {}, x.name || 'No name yet', el('small', {textContent: `${useOf(x).name}, ${metres(c[x.id] ?? 0)}${x.guess ? ', a guess' : ''}`})));
    open.firstChild.style.background = useOf(x).color;
    const eye = el('button', {type: 'button', className: 'fam-btn eye', innerHTML: `<svg class="fam-icon i" aria-hidden="true"><use href="#s-${x.hidden ? 'shut' : 'eye'}"/></svg>`, onclick: () => change(() => { x.hidden = !x.hidden; })});
    eye.ariaLabel = eye.title = `${x.hidden ? 'Show' : 'Hide'} area ${x.code}`;
    return el('li', {className: (x.id === selected ? 'on' : '') + (x.hidden ? ' off' : '')}, open, eye);
  }));
  const shown = state.areas.filter(x => !x.hidden).length, guesses = state.areas.filter(x => x.guess).length;
  $('count').textContent = `${state.areas.length} areas${guesses ? `, ${guesses} still a guess` : ''}`;
  $('all').textContent = shown ? 'Hide all' : 'Show all';
  if (!$('uses').contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') drawUses();
  drawBlocks();
}
function drawUses() {
  $('uses').replaceChildren(...state.uses.map(u => {
    const n = state.areas.filter(a => a.use === u.id).length;
    const color = typing(el('input', {type: 'color', value: u.color, ariaLabel: `Colour of ${u.name}`}), v => { u.color = v; });
    const name = typing(el('input', {className: 'fam-input', value: u.name, maxLength: 60, ariaLabel: 'Name of this use'}), v => { u.name = v; });
    const del = el('button', {type: 'button', className: 'fam-btn', textContent: n ? `In ${n} area${n > 1 ? 's' : ''}` : 'Delete', disabled: n > 0 || state.uses.length < 2, onclick: () => change(() => { state.uses = state.uses.filter(x => x !== u); if (draftUse === u.id) draftUse = null; })});
    return el('li', {}, color, name, del);
  }));
}
// Typing counts as one undo step for each visit to a field.
function typing(input, set) {
  let before = null;
  input.addEventListener('focus', () => { before = snapshot(); });
  input.addEventListener('input', () => { if (before) { remember(before); before = null; } set(input.value); save(); refresh(); });
  return input;
}
typing($('name'), v => { const a = areaOf(selected); a.name = v; a.guess = false; });
typing($('who'), v => { const a = areaOf(selected); a.who = v; a.guess = false; });
$('use').onchange = e => change(() => { areaOf(selected).use = e.target.value; });
$('right').onclick = () => change(() => { areaOf(selected).guess = false; });
$('hide').onclick = () => change(() => { const a = areaOf(selected); a.hidden = !a.hidden; });
$('more').onclick = () => setMode('paint');
$('close').onclick = () => select(null);
$('delete').onclick = () => {
  const a = areaOf(selected);
  change(() => { for (const [k, id] of owner) if (id === a.id) owner.delete(k); state.areas = state.areas.filter(x => x !== a); selected = null; });
};
$('all').onclick = () => change(() => { const hide = state.areas.some(a => !a.hidden); state.areas.forEach(a => { a.hidden = hide; }); });
$('add').onclick = () => {
  change(() => state.uses.push({id: newId(state.uses, 'u'), name: 'New use', color: '#7a4fbf'}));
  drawUses();
  const i = $('uses').lastChild.querySelector('input:not([type=color])');
  i.focus();
  i.select();
};
$('undo').onclick = () => step(undone, redone);
$('redo').onclick = () => step(redone, undone);
for (const b of document.querySelectorAll('[data-mode-button]')) b.onclick = () => { if (b.dataset.modeButton === 'paint' && !selected) draftUse ??= state.uses[0].id; setMode(b.dataset.modeButton); };
for (const b of document.querySelectorAll('[data-brush]')) b.onclick = () => { brush = +b.dataset.brush; refresh(); };

// ---- Copy, export, import ------------------------------------------------------------------------------------------
$('copy').onclick = async () => {
  const c = count(), out = $('out');
  out.value = state.areas.map(a => `${a.code}: ${a.name || '(no name)'} | ${useOf(a).name} | ${metres(c[a.id] ?? 0)}${a.who ? ' | ' + a.who.replace(/\s*\n\s*/g, '; ') : ''}${a.guess ? ' | GUESS, not checked' : ''}`).join('\n');
  out.hidden = false;
  out.select();
  let ok = false;
  try { await navigator.clipboard.writeText(out.value); ok = true; } catch { ok = document.execCommand('copy'); } // the clipboard API needs https
  $('done').textContent = ok ? 'Copied.' : 'Copy the text below.';
};
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data(), null, 1)], {type: 'application/json'}));
  el('a', {href: url, download: `yard-areas-${new Date().toLocaleDateString('en-CA')}.json`}).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  $('done').textContent = 'The file is in your downloads.';
};
$('import').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    if (f.size > 5e6) throw new Error('This file is too big.');
    let d;
    try { d = JSON.parse(await f.text()); } catch { throw new Error('This is not a yard areas file.'); }
    change(() => take(d));
    setMode('move');
    $('done').textContent = 'The file is open. Use Undo to go back.';
  } catch (err) { $('done').textContent = err.message; }
};
$('reset').onclick = () => { change(() => take(firstGuesses())); $('done').textContent = 'The first areas are back. Use Undo to go back.'; };

// ---- Start ---------------------------------------------------------------------------------------------------------
try {
  const saved = localStorage.getItem(STORE);
  if (saved) try { take(JSON.parse(saved)); } catch { localStorage.setItem(STORE + '-unreadable', saved); }
} catch {}
if (!state) take(firstGuesses());
else {
  // Take out first areas that are no longer in the yard's list, unless a person changed them.
  for (const {code, name} of GONE) {
    const n = areaOf('guess' + code);
    if (n?.guess && n.name === name) { state.areas = state.areas.filter(x => x !== n); for (const [k, id] of owner) if (id === n.id) owner.delete(k); }
  }
}
for (const {code, was, name, known, who} of AREAS) {
  const a = areaOf('guess' + code);
  if (a?.guess && was && a.name === was) Object.assign(a, {name, guess: !known, who: a.who || who || ''});
}
setMode('move');
onModel(() => { heights.clear(); drawBlocks(); });
