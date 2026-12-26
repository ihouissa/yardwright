// The yard in 3D on a chosen day. Every boat stands where the plan puts it.
import * as T from './three.module.js';
import * as V from './live.js';
import {S, label, icon} from './app.js';
import {hideable} from './panels.js';
import {SPOT, LIFT_BOAT, BIG_BOAT, HIDE, CREDIT} from './site.js';
import * as P from './plan.js';
const $ = s => document.querySelector(s);
$('#credit').textContent = CREDIT;
let home = null, day = null, chips = new Map();

function put() {
  const lift = home.get(LIFT_BOAT), big = home.get(BIG_BOAT);
  for (const b of S.boats.filter(b => home.has(b.id))) {
    const place = P.placeOn(b, day), hidden = !place || place === 'At sea', own = home.get(b.id);
    const spot = place === 'Big lift' || b.length > 40 && b.stages.some(s => s.start === day && s.lift === 'Big lift') ? lift : SPOT[place] ?? (place === 'Hardstand' && b.from === 'Berth' ? big : own);
    V.changeItem(b.id, {hidden, ...spot});
  }
  $('#mapDay').textContent = day === S.today ? 'Today' : P.say(day, {weekday: 'long', day: 'numeric', month: 'long'});
  const here = S.boats.filter(b => P.placeOn(b, day)), flat = here.filter(b => !home.has(b.id)), moves = S.boats.flatMap(b => b.stages.filter(s => s.lift && s.start === day).map(s => `${b.name}: ${s.name.toLowerCase()}`));
  $('#mapSay').textContent = `${here.length} boats in the yard.${moves.length ? ' ' + moves.join('. ') + '.' : ''}${flat.length ? ` Not drawn yet: ${flat.map(b => b.name).join(', ')}.` : ''}`;
  $('#mapDate').value = day;
  $('#mapDate').setAttribute('aria-valuetext', P.say(day));
  $('#labels').replaceChildren();
  chips = new Map(here.filter(b => home.has(b.id) && P.placeOn(b, day) !== 'At sea').map(b => {
    const s = b.stages.filter(s => s.start <= day && P.endOf(s) > day)[0], a = Object.assign(document.createElement('a'), {href: `#/boat/${b.id}`, className: `fam-mark label ${s?.lift ? 'go' : ''}`});
    if (day === S.today && label(b)) { a.classList.add('stop'); a.innerHTML = icon('warn') + '<span class="fam-hide">Needs a look: </span>'; } else a.append(document.createElement('i'));
    a.append(b.name + ' ', Object.assign(document.createElement('small'), {textContent: s?.name ?? 'Waiting'}));
    $('#labels').append(a);
    const p = V.itemPlace(b.id);
    return [b.id, {a, at: new T.Vector3(p.center.x, Math.min(p.top, 30) + 2, p.center.z), w: 0, big: b.length}];
  }));
  for (const c of chips.values()) c.w = c.a.offsetWidth;
  V.redraw();
}
const spot = new T.Vector3();
V.onDraw(() => { // names that would cover another name wait until you look closer; the longest boats go first
  const w = V.view.clientWidth, h = V.view.clientHeight, taken = [];
  for (const c of [...chips.values()].sort((a, b) => b.big - a.big)) {
    spot.copy(c.at).project(V.camera);
    const x = Math.round((spot.x + 1) / 2 * w - c.w / 2), y = Math.round((1 - spot.y) / 2 * h - 30), box = [x - 3, y - 3, x + c.w + 3, y + 31];
    const off = spot.z > 1 || x < 4 || x + c.w > w - 4 || y < 70 || y > h - 100 || taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
    c.a.style.visibility = off ? 'hidden' : '';
    if (!off) { taken.push(box); c.a.style.transform = `translate(${x}px,${y}px)`; }
  }
});
const roof = on => V.setVisible(n => /^(Shed_roof|Roof_vent|Roof_unit|Shed_lamp)/.test(n), on);
V.onModel(() => {
  if (HIDE) V.setVisible(n => HIDE.test(n), false);
  home = new Map(S.boats.filter(b => !b.booked).map(b => [b.id, V.itemSpot(b.id)]));
  const mine = new Set(S.boats.map(b => b.id));
  for (const i of V.items()) if (/^B\d/.test(i.id) && !mine.has(i.id) && i.where === 'land') V.changeItem(i.id, {hidden: true});
  roof($('#roofs').getAttribute('aria-pressed') !== 'true');
  day ??= S.today; put();
});
let wait = 0;
const go = d => { day = d; cancelAnimationFrame(wait); wait = requestAnimationFrame(() => home && put()); };
$('#mapDate').min = S.today; $('#mapDate').oninput = e => go(+e.target.value);
$('#mapNow').onclick = () => go(S.today);
$('#roofs').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); if (home) roof(!on); };
hideable({root: $('#mapPage'), hide: $('#mapHide'), show: $('#mapShow'), change: () => V.redraw()});
let first = true;
export function openMap() { if (first) { first = false; requestAnimationFrame(() => V.look('3d')); } if (home) put(); }
