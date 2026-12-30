// The clickable screens. The data is made up (demo.js); the planning is real (plan.js). Changes stay in this browser.
import {demo} from './demo.js';
import * as P from './plan.js';
import * as C from './cost.js';
import {jobs, jobPage, billPage} from './job.js';
import {bookings, bookPage, rulesPage} from './book.js';
import {extraPanel, askedPrice, ownerPrice, leave} from './pricing.js';
import {askPage, askedNow, storePage, runnerPage, storeToday} from './shop.js';
import {newStore} from './demo-store.js';
import {upgrade} from './store.js';
import {cameraOff} from './scan.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], main = $('#main'), KEY = 'yardwright-demo-1';
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const icon = n => `<svg class="fam-icon i" aria-hidden="true"><use href="#i-${n}"/></svg>`, logo = '<span class="fam-logo"><img class="on-light" src="brand/wordmark.svg" alt="Yardwright"><img class="on-dark" src="brand/wordmark-dark.svg" alt="Yardwright"></span>', money = n => '$' + Math.round(n).toLocaleString('en-NZ'), plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const len = n => S.rules.unit === 'ft' ? `${Math.round(n * 3.2808)} ft` : `${+n.toFixed(1)} m`;
export const pic = b => b.booked ? 'boats/new.svg' : `boats/${b.id}.webp`, day = d => P.say(d), weekday = d => P.say(d, {weekday: 'long', day: 'numeric', month: 'long'});

function read() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 3) { s.store ??= newStore(s.today); upgrade(s.store); return C.keepTerms(s); } // saved before there was a store
  if (s?.v === 1 || s?.v === 2) { // an older demo: keep what the visitor changed and add what is new
    const d = demo(), n = {...d, ...s, v: 3, crews: d.crews, lifts: s.v === 1 ? d.lifts : s.lifts.map(l => ({fee: d.lifts.find(x => x.id === l.id)?.fee ?? 0, ...l}))};
    for (const b of n.boats) { const o = P.boatOf(d, b.id); b.pay ??= o?.pay ?? 'fixed'; b.notes ??= o?.notes ?? []; for (const x of b.stages) { const y = o?.stages.find(q => q.id === x.id); x.budget ??= y?.budget; if (x.done === 1 && x.check) x.signed ??= {who: b.manager, day: P.endOf(x) - 1}; } }
    if (!s.store) { n.store = newStore(n.today); n.costs = n.costs.filter(c => !c.store); } upgrade(n.store);
    return C.fill(C.keepTerms(n));
  } } catch {} return demo(); }
export let S = read();
let boss = '', ask = null, chosen = null, wide = 18, from = {boat: null, days: 5}, place = null;
export function keep(next) { S = C.fill(next); ask = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('This browser cannot keep your changes.'); } }
addEventListener('storage', e => { if (e.key === KEY) { S = read(); ask = null; draw(); } }); // the owner page and the plan can be open in two tabs
$('#again').onclick = () => { keep(demo()); chosen = null; place = null; draw(); toast('The demo is back at the start.'); };
let hush; export function toast(t) { $('#toast').textContent = t; $('#toast').hidden = false; clearTimeout(hush); hush = setTimeout(() => { $('#toast').hidden = true; }, 3500); }

export const crew = id => S.crews.find(c => c.id === id) ?? {id: 'own', name: 'The owner', people: 0};
const boat = id => P.boatOf(S, id), extra = id => S.extras.find(x => x.id === id);
const nowOf = b => b.stages.filter(s => P.isNow(s, S.today));
export const propose = a => { ask = a; from.boat = null; chosen = null; wide = 9; location.hash = '#/plan'; };
const placeName = p => P.liftOf(S, p)?.name ?? p;
export const where = b => placeName(P.placeOn(b, S.today)) ?? (b.arrives > S.today ? 'Not here yet' : 'Left');
export const warnFor = id => P.warnings(S).filter(w => w.boat === id);
export const dateTag = b => b.promised == null ? 'No date yet' : P.lastDay(b) > b.promised ? `<span class="fam-state" data-tone="late">${icon('warn')}${day(P.lastDay(b))}, promised ${day(b.promised)}</span>` : `${day(P.lastDay(b))}`;

/* Plan */
const D0 = -5, D1 = 100, X = d => (d - D0) * wide;
function lanes(list) { // stages at the same time go under each other
  const ends = [];
  return [...list].sort((a, b) => a.start - b.start).map(s => { let i = ends.findIndex(e => e <= s.start); if (i < 0) i = ends.length; ends[i] = P.endOf(s); return [s, i]; });
}
function stageBar(s, b, top, old, stops) {
  const a = Math.max(s.start, D0), w = (P.endOf(s) - a) * wide - 2;
  if (w <= 0) return '';
  const now = P.isNow(s, S.today), moved = old && (!old.s || old.s.start !== s.start || old.s.days !== s.days), text = w > 34 ? esc(s.name) : '';
  const c = [P.isDone(s) ? 'done' : now && s.done ? 'now' : '', s.done > .5 ? 'far' : '', moved ? 'moved' : '', stops.has(s.id) ? 'stop' : '', chosen === s.id ? 'on' : ''].join(' ');
  const p = Math.max(0, ((s.start + s.days * s.done) - a) / (P.endOf(s) - a) * 100);
  const tip = `${s.name}\n${crew(s.crew).name}, ${plural(s.people, 'person', 'people')}\n${day(s.start)} to ${day(P.endOf(s) - 1)}${s.hold ? '\n' + s.hold : ''}`;
  return (moved && old.s && old.s.start !== s.start ? `<i class="ghost" style="left:${X(Math.max(old.s.start, D0))}px;width:${(P.endOf(old.s) - Math.max(old.s.start, D0)) * wide - 2}px;top:${top}px"></i>` : '')
    + `<button class="s ${c}" data-stage="${s.id}" data-boat="${b.id}" data-tip="${esc(tip)}" aria-label="${esc(b.name + ', ' + tip.replaceAll('\n', ', '))}" style="left:${X(a)}px;width:${w}px;top:${top}px;--p:${p}%"><em>${text}</em></button>`;
}
function plan() {
  const s = ask?.plan ?? S, warn = P.warnings(S), stops = new Set(warn.filter(w => ['wait', 'permit', 'near', 'lift', 'sign'].includes(w.kind)).map(w => w.stage)), W = (D1 - D0) * wide;
  const row = (name, inner, high, link = '') => `<div class="r">${link ? `<a class="n" href="${link}">` : '<div class="n">'}${name}${link ? '</a>' : '</div>'}<div class="t" style="width:${W}px;height:${high}px">${inner}</div></div>`;
  const weeks = []; for (let d = 0; d < D1; d += wide > 30 ? 1 : wide > 10 ? 5 : 20) if (Math.abs(d - S.today) * wide > 44) weeks.push(`<span style="left:${X(d) + 4}px">${wide > 30 && d % 5 ? P.say(d, {day: 'numeric'}) : day(d)}</span>`);
  const moved = new Set(ask ? P.compare(S, ask.plan).boats.map(x => x.boat.id) : []), rank = b => (moved.has(b.id) ? -1e4 : 0) + (b.id === ask?.boat ? -1e4 : 0) + (b.arrives > S.today ? 1000 : 0) + P.lastDay(P.boatOf(S, b.id));
  const boats = s.boats.filter(b => !boss || b.manager === boss || moved.has(b.id)).sort((a, b) => rank(a) - rank(b)).map(b => {
    const l = lanes(b.stages.filter(x => P.endOf(x) > D0)), n = Math.max(0, ...l.map(x => x[1])) + 1, o = P.boatOf(S, b.id), last = P.lastDay(b), miss = b.promised != null && last > b.promised;
    return row(`<img src="${pic(b)}" alt="" loading="lazy"><span><b>${esc(b.name)}</b><small class="${miss ? 'bad' : ''}">${miss ? innerWidth < 900 ? `${plural(last - b.promised, 'day')} late` : `Late: ${day(last)}, not ${day(b.promised)}` : esc(b.job)}</small></span>`,
      l.map(([x, i]) => stageBar(x, b, 7 + i * 22, ask && {s: o.stages.find(q => q.id === x.id)}, stops)).join('') + (b.promised != null ? `<i class="end ${miss ? 'miss' : ''}" data-tip="Promised ${day(b.promised)}" style="left:${X(b.promised + 1)}px;top:5px"></i>` : ''), 12 + n * 22, `#/boat/${b.id}`);
  }).join('');
  const sheds = s.places.filter(p => p.startsWith('Shed')).map(p => row(`<span><b>${p}</b><small>One boat at a time</small></span>`, P.stays(s, p).map(x => {
    const o = P.stays(S, p).find(q => q.key === x.key), a = Math.max(D0, x.from), m = !o || o.from !== x.from || o.to !== x.to;
    return `<a class="s book ${m ? 'moved' : ''}" href="#/boat/${x.boat.id}" data-tip="${esc(x.boat.name)}\n${day(x.from)} to ${day(x.to - 1)}" style="left:${X(a)}px;width:${(x.to - a) * wide - 2}px;top:7px">${esc(x.boat.name)}</a>`;
  }).join(''), 34)).join('');
  const lifts = s.lifts.map(l => row(`<span><b>${esc(l.name)}</b><small>Up to ${len(l.length)}, ${l.perDay} a day</small></span>`, s.boats.flatMap(b => b.stages.filter(x => x.lift === l.id && x.start >= D0).map(x => {
    const o = P.boatOf(S, b.id).stages.find(q => q.id === x.id);
    return `<i class="dot ${o.start !== x.start ? 'moved' : ''}" data-tip="${esc(b.name)}: ${x.name.toLowerCase()}\n${day(x.start)}" style="left:${X(x.start) + wide / 2 - 5}px"></i>`;
  })).join(''), 34)).join('');
  const crews = s.crews.map(c => {
    const l = P.load(s, c.id), top = Math.max(c.people, ...l.values()), h = 40, unit = (h - 6) / top;
    let bars = '', over = 0;
    for (let d = S.today; d < D1; d++) {
      const n = l.get(d) ?? 0, bad = n > c.people; if (bad && d < S.today + 40) over++;
      if (n) bars += `<i class="col" style="left:${X(d) + 1}px;width:${wide - 2}px;height:${Math.min(n, c.people) * unit}px"></i>` + (bad ? `<i class="col over" style="left:${X(d) + 1}px;width:${wide - 2}px;bottom:${c.people * unit + 2}px;height:${(n - c.people) * unit - 1}px"></i>` : '');
      bars += `<i class="cover" data-tip="${esc(c.name)}, ${day(d)}\n${n} needed, ${c.people} in the crew" style="left:${X(d)}px;width:${wide}px"></i>`;
    }
    return row(`<span><b>${esc(c.name)}</b><small class="${over ? 'bad' : ''}">${over ? `Too few on ${plural(over, 'day')}` : `${c.people} ${c.outside ? 'from outside' : 'people'}`}</small></span>`, `<i class="cap" style="bottom:${c.people * unit}px"></i>${bars}`, h);
  }).join('');
  const old = $('#time'), at = old ? [old.scrollLeft, old.scrollTop] : null;
  main.innerHTML = `<div id="plan"><header class="fam-head"><div><h1>Yard plan</h1><p class="fam-soft sub">${weekday(S.today)}. ${plural(S.boats.filter(b => P.placeOn(b, S.today)).length, 'boat')} in the yard.</p></div>
    <div class="fam-seg seg" role="group" aria-label="Size of the plan"> <button data-wide="40" aria-pressed="${wide === 40}">Days</button><button data-wide="18" aria-pressed="${wide === 18}">Weeks</button><button data-wide="9" aria-pressed="${wide === 9}">Months</button></div><select class="fam-input" id="boss" aria-label="Manager"><option value="">All managers</option>${[...new Set(S.boats.map(b => b.manager))].sort().map(m => `<option${m === boss ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select><button class="fam-btn"${ask ? '' : ' data-kind="main"'} id="whatif">What if a boat is late?</button></header>
    <div id="time" tabindex="0" aria-label="Plan of all boats"><div id="sheet" style="--w:${wide}px"><div class="r dates"><div class="n">Boat</div><div class="t" style="width:${W}px">${weeks.join('')}<span class="now" style="left:${X(S.today) + wide / 2}px">Today</span></div></div>
    <div style="position:relative"><i id="nowline" style="left:calc(var(--name) + ${X(S.today) + wide / 2}px)"></i>${boats}<div class="r part"><h2>Sheds and lifts</h2></div>${sheds}${lifts}<div class="r part"><h2>People needed each day</h2></div>${crews}</div></div></div>
    <aside id="panel2" aria-live="polite" class="${chosen || ask || from.boat ? 'up' : ''}">${side(warn)}</aside></div>`;
  const t = $('#time'); [t.scrollLeft, t.scrollTop] = at ?? [X(S.today) - wide * 4, 0];
}
const head = (t, sub = '') => `<div class="phead"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="fam-btn x" data-kind="quiet" data-icon data-close aria-label="Close">${icon('close')}</button></div>`;
function side(warn) {
  if (ask) {
    const r = P.compare(S, ask.plan), others = r.boats.filter(x => x.boat.id !== ask.boat), miss = r.boats.filter(x => x.breaks);
    return head(esc(ask.title), r.boats.length ? `${others.length ? `It moves ${plural(others.length, 'other boat')}` : 'No other boat moves'}${r.lifts.length ? ` and ${plural(r.lifts.length, 'lift booking')}` : ''}.` : 'Nothing moves.')
      + (ask.choose ? choose() : '')
      + (r.boats.length ? `<ul class="fam-list moves">${r.boats.sort((a, b) => b.breaks - a.breaks || (b.to - b.from) - (a.to - a.from)).map(x => `<li><b>${esc(x.boat.name)}</b><span>${x.from === x.to ? day(x.to) : `<s>${day(x.from)}</s> ${day(x.to)}`}</span><small class="${x.breaks ? 'bad' : ''}">${x.breaks ? `Misses its date, ${day(x.boat.promised)}.${x.boat.fixed ? ' ' + esc(x.boat.fixed) + '.' : ''}` : x.from === x.to ? 'Some work moves. The end date stays.' : 'Still inside its promised date.'}</small></li>`).join('')}</ul>` : '')
      + (r.idle.length ? `<h2 style="margin-top:1.5rem">Days with less work</h2><p>Give these people other work: ${r.idle.slice(0, 3).map(i => `${esc(i.crew.name.toLowerCase())} ${plural(i.lost, 'day')}`).join(', ')}.</p>` : '')
      + `<div class="row"><button class="fam-btn" data-kind="main" id="use"${r.boats.length ? '' : ' disabled'}>Use this plan</button><button class="fam-btn" data-close>Keep the old plan</button></div>`;
  }
  if (from.boat) return head('What if a boat is late?') + choose();
  if (chosen) {
    const b = S.boats.find(b => b.stages.some(s => s.id === chosen)), s = b?.stages.find(s => s.id === chosen);
    if (s) return head(esc(s.name), `<a href="#/boat/${b.id}">${esc(b.name)}</a>`) + warn.filter(w => w.stage === s.id).map(w => `<p class="fam-note" data-tone="late">${icon('warn')}<span>${esc(w.title)}. ${esc(w.text)}</span></p>`).join('')
      + `<dl class="fam-facts"><dt>Dates</dt><dd>${day(s.start)} to ${day(P.endOf(s) - 1)}</dd><dt>Who</dt><dd>${esc(crew(s.crew).name)}, ${s.people}</dd><dt>Done</dt><dd>${Math.round(s.done * 100)} %</dd><dt>Needs first</dt><dd>${P.needs(b, s).map(n => esc(n.name)).join(', ') || 'Nothing'}</dd>${s.check ? `<dt>To sign</dt><dd>${esc(s.check)}</dd>` : ''}</dl>`
      + (P.isDone(s) ? '' : `<h2 style="margin-top:1.5rem">What if this takes longer?</h2><div class="pick">${[[1, '1 day'], [3, '3 days'], [5, '1 week']].map(([n, t]) => `<button class="fam-btn" data-longer="${n}">${t}</button>`).join('')}</div>`);
  }
  const crewDays = warn.some(w => w.kind === 'crew'), rules = warn.some(w => w.kind === 'lift' && !w.fit);
  return `<div class="phead"><h2>${warn.length ? plural(warn.length, 'thing') + ' to look at' : 'Nothing to look at'}</h2></div><div class="fam-list"${warn.length ? '' : ' hidden'}>${warn.map((w, i) => `<button class="look" data-look="${i}">${icon('warn')}<b>${esc(w.title)}</b><span>${esc(w.text)}</span></button>`).join('')}</div>${crewDays || rules ? `<div class="row"><button class="fam-btn" id="even">${rules ? 'Find a plan that follows the rules' : 'Find days with enough people'}</button></div>` : ''}`;
}
const choose = () => `<label class="fam-field" style="margin-top:0">Boat<select class="fam-input" id="lateBoat">${S.boats.filter(b => b.stages.some(s => !P.isDone(s))).map(b => `<option value="${b.id}"${b.id === from.boat ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label><div class="fam-seg seg late" role="group" aria-label="How late">${[[1, '1 day'], [5, '1 week'], [10, '2 weeks']].map(([n, t]) => `<button data-late="${n}" aria-pressed="${from.days === n}">${t}</button>`).join('')}</div>`;
function whatIf() { if (!ask) { wide = 9; const t = $('#time'); if (t) { t.scrollLeft = X(S.today) - 36; t.scrollTop = 0; } } const b = boat(from.boat); ask = {plan: P.late(S, b.id, from.days), boat: b.id, choose: true, title: `${b.name} is ${({1: '1 day', 5: '1 week', 10: '2 weeks'})[from.days]} late`, said: `The plan now has ${b.name} late.`}; draw(); }
main.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !$('#plan')) return;
  const d = t.dataset;
  if (d.wide) { const mid = $('#time').scrollLeft / wide; wide = +d.wide; draw(); $('#time').scrollLeft = mid * wide; }
  else if (t.id === 'whatif') { chosen = null; from = {boat: 'B62', days: 5}; whatIf(); }
  else if (d.late) { from.days = +d.late; whatIf(); }
  else if (d.longer) { const b = S.boats.find(b => b.stages.some(s => s.id === chosen)), s = b.stages.find(s => s.id === chosen); ask = {plan: P.stageLonger(S, s.id, +d.longer), boat: b.id, title: `${s.name} on ${b.name} takes ${t.textContent} longer`, said: 'The plan is changed.'}; $('#time').scrollTop = 0; draw(); }
  else if (t.id === 'even') { ask = {plan: P.replan(S, {strict: true}), boat: null, title: P.warnings(S).some(w => w.kind === 'lift') ? 'A plan that follows the rules' : 'A plan with enough people', said: 'The plan is changed.'}; $('#time').scrollTop = 0; draw(); }
  else if (t.id === 'use') { const w = ask.said; keep(ask.plan); chosen = null; from.boat = null; draw(); toast(w); }
  else if ('close' in d) { ask = null; chosen = null; from.boat = null; draw(); }
  else if (d.look) { const w = P.warnings(S)[d.look]; if (w.kind === 'owner') location.hash = `#/boat/${w.boat}`; else { if (w.stage) chosen = w.stage; draw(); const el = w.stage ? $(`[data-stage="${w.stage}"]`) : null; $('#time').scrollTo({left: X(w.day) - wide * 4, top: el ? el.closest('.r').offsetTop - 80 : w.kind === 'crew' ? 1e5 : 0, behavior: 'smooth'}); } }
  else if (d.stage) { ask = null; from.boat = null; chosen = d.stage; draw(); }
});
main.addEventListener('change', e => { if (e.target.id === 'boss') { boss = e.target.value; draw(); } if (e.target.id === 'lateBoat') { from.boat = e.target.value; whatIf(); } });

/* Extra work on a boat */
let pricing = null;
main.addEventListener('click', e => { const id = e.target.closest('[data-toprice]')?.dataset.toprice; if (id) { pricing = id; draw(); $(`[data-ask="${id}"] [name=days]`)?.focus(); } });
export function extrasList(b) {
  const xs = S.extras.filter(x => x.boat === b.id), found = xs.filter(x => x.answer === 'found'), toPrice = found.find(x => x.id === pricing) ?? found[0]; // one at a time
  return xs.length ? `<h2>Extra work</h2>${xs.map(x => `<div class="extra"><b>${esc(x.name)}</b><b>${x.price ? money(x.price) : ''}</b><p>${esc(x.words)} <br>Found by ${esc(x.by)}, ${day(x.day)}.</p><span>${x.days ? plural(x.days, 'day') : ''}</span>${x.photo ? `<img src="${esc(x.photo)}" alt="Photo of the extra work">` : ''}${
      x.answer === 'asked' ? `<div class="row"><span class="fam-state" data-tone="late">${icon('warn')}Waits for ${esc(b.owner)}</span><a class="fam-btn" href="#/owner/${x.id}">Open the owner's page</a><button class="fam-btn" data-effect="${x.id}">See what a yes does to the plan</button></div>` : x.answer === 'yes' ? `<div class="row"><span class="fam-state">${icon('check')}Agreed by ${esc(x.who)}, ${esc(x.when)}</span></div>` : x.answer === 'no' ? `<div class="row"><span>Refused by ${esc(x.who)}, ${esc(x.when)}</span></div>`
      : x === toPrice ? '' : `<div class="row"><button class="fam-btn" data-toprice="${x.id}">Give it a price</button></div>`}</div>${x === toPrice ? extraPanel(x) : ''}`).join('')}` : '';
}
main.addEventListener('click', e => { const id = e.target.closest('[data-effect]')?.dataset.effect; if (!id) return; const x = extra(id); propose({plan: agreed(S, id, boat(x.boat).owner), boat: x.boat, title: `The owner says yes: ${x.name.toLowerCase()}`, said: 'The extra work is in the plan.'}); });
main.addEventListener('submit', e => {
  const id = e.target.dataset.ask; if (!id) return;
  e.preventDefault();
  const said = askedPrice(extra(id)), next = structuredClone(S); if (!said) return;
  Object.assign(next.extras.find(x => x.id === id), {...said, answer: 'asked'});
  leave(); keep(next); draw(); toast('Ready for the owner. In the real app you send them the link.');
});

/* Today */
function jobRow(b, s) { return `<a class="job" href="#/boat/${b.id}"><b>${esc(b.name)}</b><span>${plural(s.people, 'person', 'people')}</span><small>${esc(s.name)}, ${esc(where(b)).toLowerCase()}, until ${day(P.endOf(s) - 1)}</small>${s.hold ? `<small class="bad">${esc(s.hold)}</small>` : ''}</a>`; }
function today() {
  const warn = P.warnings(S).filter(w => w.day <= S.today + 3), next = S.boats.flatMap(b => b.stages.filter(s => s.lift && s.start >= S.today && s.start <= S.today + 4).map(s => [b, s])).sort((a, b) => a[1].start - b[1].start);
  main.innerHTML = `<header class="fam-head"><div><h1>Today</h1><p class="fam-soft sub">${weekday(S.today)}</p></div></header><div class="wrap">
    ${warn.length ? `<h2 style="margin-top:0">Fix first</h2><div class="crews">${warn.map(w => `<a class="job" href="${w.boat ? '#/boat/' + w.boat : '#/plan'}"><b class="fam-state" data-tone="late" style="align-items:start">${icon('warn')}${esc(w.title)}</b><small>${esc(w.text)}</small></a>`).join('')}</div>` : ''}
    <h2>Lifts this week</h2><table class="fam-table table"><tbody>${next.map(([b, s]) => `<tr><td>${s.start === S.today ? 'Today' : P.say(s.start, {weekday: 'short', day: 'numeric', month: 'short'})}</td><td><a href="#/boat/${b.id}">${esc(b.name)}</a></td><td>${esc(s.name)}</td><td>${esc(P.liftOf(S, s.lift).name)}</td></tr>`).join('')}</tbody></table>
    ${storeToday()}
    <div class="crews">${S.crews.map(c => { const l = S.boats.flatMap(b => nowOf(b).filter(s => s.crew === c.id).map(s => [b, s])), n = l.reduce((a, [, s]) => a + s.people, 0); return `<section><h2>${esc(c.name)}<small>${n} of ${c.people} busy</small></h2>${l.map(x => jobRow(...x)).join('') || '<p>No work today.</p>'}</section>`; }).join('')}</div></div>`;
}

/* Crew phone */
let found = null;
function finishedRow(b, s) { // stays for the day, in the same place, so that a wrong tap can go back
  const no = C.fixedBy(S, s);
  return `<section class="finished" data-finished="${s.id}" tabindex="-1"><div><h2>${esc(s.name)}</h2><p>${esc(b.name)}</p><p class="fam-state">${icon('check')}Finished today</p>${no ? `<p>${esc(no)} Is it not finished? Ask the office.</p>` : ''}</div>${no ? '' : `<button class="fam-btn" data-unfinish="${s.id}" aria-label="Undo: ${esc(s.name)}, ${esc(b.name)} is not finished">Undo</button>`}</section>`;
}
function hoursToday(c, s) { // the crew can take back its own hours of today; other lines belong to the office
  const l = S.time.filter(t => t.stage === s.id && t.day === S.today), own = l.filter(t => t.by === c.name); if (!l.length) return '';
  return `<p>Today: ${plural(l.reduce((n, t) => n + t.hours, 0), 'hour')} saved</p>${own.length ? `<div class="row">${own.map(t => `<button class="fam-btn" data-unlog="${t.id}" data-stage="${s.id}">Remove ${plural(t.hours, 'hour')}</button>`).join('')}</div>` : ''}`;
}
function crewPage(id) {
  const c = crew(id) ?? S.crews[0], jobs = S.boats.flatMap(b => b.stages.filter(s => s.crew === c.id && (P.isNow(s, S.today) || C.finishedOn(s, S.today))).map(s => [b, s])), soon = S.boats.flatMap(b => b.stages.filter(s => s.crew === c.id && s.start > S.today && s.start <= S.today + 5).map(s => [b, s])).sort((a, b) => a[1].start - b[1].start);
  const top = `<div class="top">${logo}<a href="#/plan">Leave</a></div>`;
  if (found) {
    const b = boat(found);
    main.innerHTML = `<div class="thin" data-density="site">${top}<h1>I found something</h1><p class="fam-soft sub">${esc(b.name)}</p><form id="found"><label class="fam-field">What is it?<input class="fam-input" name="name" required maxlength="80" placeholder="Crack beside the rudder" autocomplete="off"></label><label class="fam-field">More about it<textarea class="fam-input" name="words" rows="4" maxlength="600"></textarea></label><label class="fam-field">Photo<input class="fam-input" name="photo" type="file" accept="image/*" capture="environment"></label><div class="row"><button class="fam-btn" data-kind="main">Tell the office</button><button class="fam-btn" type="button" id="nofound">Cancel</button></div></form></div>`;
    $('#nofound').onclick = () => { found = null; draw(); };
    $('#found').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target), file = f.get('photo'); let photo = null;
      e.target.querySelector('[data-kind=main]').disabled = true;
      if (file?.size) try { const i = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(i.width, i.height)), v = Object.assign(document.createElement('canvas'), {width: i.width * k, height: i.height * k}); v.getContext('2d').drawImage(i, 0, 0, v.width, v.height); photo = v.toDataURL('image/jpeg', .7); } catch { toast('This photo cannot be read. The words are saved.'); }
      const next = structuredClone(S), n = Math.max(...next.extras.map(x => +x.id.slice(1))) + 1, ahead = b.stages.filter(s => s.start > S.today).sort((x, y) => x.start - y.start)[0];
      next.extras.push({id: 'x' + n, boat: b.id, name: f.get('name').trim(), words: f.get('words').trim(), photo, crew: c.id, people: 1, days: null, price: null, before: ahead?.id ?? null, by: c.name.toLowerCase(), day: S.today, answer: 'found'});
      keep(next); found = null; draw(); toast('The office has it. Do not start this work yet.');
    };
    return;
  }
  main.innerHTML = `<div class="thin" data-density="site">${top}<h1>${weekday(S.today)}</h1><label class="fam-field">Crew<select class="fam-input" id="who">${S.crews.map(x => `<option value="${x.id}"${x === c ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><div style="height:1.5rem"></div>
    ${jobs.map(([b, s]) => C.finishedOn(s, S.today) ? finishedRow(b, s) : `<section class="task"><h2>${esc(s.name)}</h2><p>${esc(b.name)}, ${esc(where(b)).toLowerCase()}</p>${warnFor(b.id).filter(w => w.stage === s.id).map(w => `<p class="fam-note" data-tone="late">${icon('warn')}<span>${esc(w.title)}. ${esc(w.text)}</span></p>`).join('')}<label class="howfar">How far is it?<output>${Math.round(s.done * 100)} %</output></label><input type="range" min="0" max="100" step="5" value="${Math.round(s.done * 100)}" data-far="${s.id}" aria-label="How far is ${esc(s.name)}"><div class="row"><button class="fam-btn" data-finish="${s.id}">Finished</button><button class="fam-btn" data-found="${b.id}">I found something</button><a class="fam-btn" href="#/crew/${c.id}/store/${s.id}">Ask the store${askedNow(c.id, s.id).length ? ` (${askedNow(c.id, s.id).length} open)` : ''}</a></div><form class="log" data-log="${s.id}" data-boat="${b.id}"><label class="fam-field">Hours of the crew today<input class="fam-input" name="hours" type="number" min="0.25" max="500" step="0.25" required inputmode="decimal"></label><button class="fam-btn">Save</button></form>${hoursToday(c, s)}</section>`).join('') || '<p>No work today.</p>'}
    ${soon.length ? `<h2 style="margin:1.5rem 0 .5rem">Next</h2>${soon.map(([b, s]) => `<div class="job"><b>${esc(b.name)}</b><span>${P.say(s.start, {weekday: 'short', day: 'numeric', month: 'short'})}</span><small>${esc(s.name)}</small></div>`).join('')}` : ''}</div>`;
  $('#who').onchange = e => { location.hash = `#/crew/${e.target.value}`; };
}
const changeStage = (id, f) => { const next = structuredClone(S); f(next.boats.flatMap(b => b.stages).find(s => s.id === id)); keep(next); };
const setDone = (id, v) => changeStage(id, s => { s.done = v; C.spread(s); });
main.addEventListener('submit', e => { const d = e.target.dataset; if (!d.log) return; e.preventDefault(); const next = structuredClone(S), s = next.boats.flatMap(b => b.stages).find(s => s.id === d.log), c = crew(s.crew); next.time.push({id: Math.max(0, ...next.time.map(t => t.id)) + 1, boat: d.boat, stage: s.id, crew: s.crew, by: c.name, day: S.today, hours: +new FormData(e.target).get('hours'), cost: c.cost}); keep(next); draw(); toast('The hours are saved.'); });
main.addEventListener('input', e => { if (e.target.dataset.far) e.target.previousElementSibling.querySelector('output').textContent = e.target.value + ' %'; });
main.addEventListener('change', e => { if (e.target.dataset.far) setDone(e.target.dataset.far, Math.min(.99, e.target.value / 100)); });
main.addEventListener('click', e => { const d = e.target.closest('button')?.dataset ?? {}; if (d.finish) { changeStage(d.finish, s => C.finish(s, S.today)); draw(); $(`[data-finished="${d.finish}"]`)?.focus({preventScroll: true}); toast('Well done. The office can see it.'); }
  if (d.unfinish) { changeStage(d.unfinish, C.reopen); draw(); $(`[data-finish="${d.unfinish}"]`)?.focus({preventScroll: true}); toast('It is not finished. Your progress is back.'); }
  if (d.unlog) { const next = structuredClone(S); C.fixHours(next, +d.unlog, 0); keep(next); draw(); $(`[data-log="${d.stage}"] [name=hours]`)?.focus({preventScroll: true}); toast('The hours are removed. Type the right number.'); }
  if (d.found) { found = d.found; draw(); scrollTo(0, 0); } });

/* Owner page */
function agreed(state, id, who) { const next = structuredClone(state); Object.assign(next.extras.find(x => x.id === id), {answer: 'yes', who, when: P.say(state.today, {day: 'numeric', month: 'short', year: 'numeric'})}); return P.addExtra(next, id); }
function owner(id) {
  const x = extra(id); if (!x?.price) return location.replace('#/plan');
  const b = boat(x.boat), then = x.answer === 'asked' ? P.boatOf(agreed(S, id, ''), b.id) : b;
  main.innerHTML = `<div class="thin"><div class="top">${logo}<a href="#/boat/${b.id}">Leave</a></div><img class="boat" src="${pic(b)}" alt="${esc(b.name)}"><p>${esc(S.yard)} asks you to agree to extra work on ${esc(b.name)}.</p>
    <h1>${esc(x.name)}</h1><p style="margin:.5rem 0 1.25rem">${esc(x.words)}</p>${x.photo ? `<img class="boat" src="${esc(x.photo)}" alt="Photo of the work">` : ''}${ownerPrice(x)}
    <dl class="fam-facts"><dt>Work</dt><dd>${plural(x.days, 'day')}</dd><dt>Boat ready</dt><dd>${P.lastDay(then) !== P.lastDay(b) ? `<s class="fam-soft">${day(P.lastDay(b))}</s> ` : ''}${day(P.lastDay(then))}</dd><dt>Found</dt><dd>${day(x.day)}</dd></dl>
    ${x.answer === 'asked' ? `<form id="answer"><label class="fam-field">Your name<input class="fam-input" name="who" required maxlength="80" autocomplete="name" value="${esc(b.owner)}"></label><p style="margin-top:.75rem">Work starts only after you say yes. Your name and the date are kept with your answer.</p><div class="row"><button class="fam-btn" data-kind="main" value="yes">Yes, do the work</button><button class="fam-btn" value="no">No</button></div></form>` : `<p class="fam-state">${x.answer === 'yes' ? icon('check') + 'You said yes' : 'You said no'}. ${esc(x.who)}, ${esc(x.when)}.</p>`}</div>`;
  if ($('#answer')) $('#answer').onsubmit = e => {
    e.preventDefault();
    const who = new FormData(e.target).get('who').trim();
    if (e.submitter?.value === 'no') { const next = structuredClone(S); Object.assign(next.extras.find(q => q.id === id), {answer: 'no', who, when: P.say(S.today, {day: 'numeric', month: 'short', year: 'numeric'})}); keep(next); } else keep(agreed(S, id, who));
    draw(); toast('Thank you. The yard has your answer.');
  };
}

/* Every form: only spaces is not an answer. The browser accepts them in a required field, so this looks first and shows its message at the field. */
document.addEventListener('submit', e => {
  const blank = [...e.target.elements].find(x => x.required && !x.value.trim()); if (!blank) return;
  e.preventDefault(); e.stopPropagation();
  blank.setCustomValidity('Fill in this field. Spaces are not enough.'); blank.addEventListener('input', () => blank.setCustomValidity(''), {once: true}); blank.reportValidity();
}, true);

/* Pages */
export const label = b => { const w = warnFor(b.id).some(x => x.day <= S.today + 1); return w ? 'stop' : ''; };
export function draw() {
  const [page = 'plan', id, tab, more] = location.hash.replace(/^#\//, '').split('/').map(decodeURIComponent), here = page || 'plan', alone = here === 'crew' || here === 'runner' || here === 'owner' || here === 'bill' || here === 'book' && id !== 'office';
  if (here !== 'crew') found = null;
  document.body.classList.toggle('alone', alone); $('#shell').toggleAttribute('data-rail', here === 'map'); main.toggleAttribute('data-full', here === 'plan');
  $$('#side a.fam-nav').forEach(a => { const p = a.hash.split('/')[1]; if (p === here || p === 'boats' && here === 'boat' || p === 'bookings' && here === 'book') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#mapPage').hidden = here !== 'map'; main.hidden = here === 'map'; $('#tip').hidden = true;
  if (here === 'map') { main.innerHTML = ''; import('./map.js').then(m => m.openMap(id)); }
  else ({plan, boats: jobs, bill: () => billPage(id), today, bookings, rules: rulesPage, book: () => bookPage(id), boat: () => jobPage(id, tab, more), crew: () => tab === 'store' && S.crews.some(c => c.id === id) ? askPage(id, more) : crewPage(id), store: () => storePage(id, tab), runner: runnerPage, owner: () => owner(id)}[here] ?? plan)();
  const key = here + (id ?? '') + (here === 'crew' || here === 'store' ? tab ?? '' : ''); if (place !== null && place !== key) { scrollTo(0, 0); cameraOff(); } place = key;
  document.title = ({plan: 'Yard plan', boats: 'Jobs', bill: 'Bill', today: 'Today', map: 'Map', bookings: 'Bookings', book: 'Book a lift', rules: 'Yard rules', boat: boat(id)?.name, crew: tab === 'store' ? 'Ask the store' : 'My jobs', store: 'Store', runner: 'Deliveries', owner: 'Extra work'}[here] ?? 'Yard plan') + ' · Yardwright';
}
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/plan')) { ask = null; from.boat = null; chosen = null; } draw(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#plan') && (ask || chosen || from.boat)) { ask = null; chosen = null; from.boat = null; draw(); } });
// Short notes beside the pointer, also for the keyboard.
const tip = $('#tip'), showTip = (t, x, y) => { tip.textContent = t; tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 12)) + 'px'; tip.style.top = (y + 18 + r.height > innerHeight ? y - r.height - 10 : y + 18) + 'px'; };
document.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = e.target.closest?.('[data-tip]'); if (t) showTip(t.dataset.tip, e.clientX, e.clientY); else tip.hidden = true; });
document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t && t.matches(':focus-visible')) { const r = t.getBoundingClientRect(); showTip(t.dataset.tip, r.left, r.bottom - 10); } else tip.hidden = true; });
draw();
