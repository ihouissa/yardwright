// The store pages: the crew asks on the phone, the store picks and counts, a runner brings. The rules are in store.js.
import * as P from './plan.js';
import * as St from './store.js';
import {find as look} from './codes.js';
import {scanButton, onScan} from './scan.js';
import {stockPages, TABS} from './stock.js';
import {comesSay, buysToday} from './buy.js';
import {S, keep, draw, toast, esc, icon, logo, money, plural, day, crew, where} from './app.js';
const $ = s => document.querySelector(s), main = $('#main'), boat = id => P.boatOf(S, id), stage = o => boat(o.boat)?.stages.find(s => s.id === o.stage), item = id => St.itemOf(S, id);
export const options = (list, now) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(now ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const cents = n => '$' + n.toLocaleString('en-NZ', {minimumFractionDigits: 2, maximumFractionDigits: 2}), need = o => o.now ? 'Now' : o.need < S.today ? `Since ${day(o.need)}` : o.need === S.today ? 'Today' : o.need === S.today + 1 ? 'Tomorrow' : day(o.need);
// Does one step of the rules. If the rule says no, the person sees why and nothing changes.
export function step(fn, said) { try { keep(fn(S)); } catch (e) { toast(e.message); return false; } draw(); if (said) toast(said); return true; }
const TONE = {waiting: 'wait', picking: 'wait', ready: '', out: '', done: 'done', cancelled: 'done'}, SIGN = {waiting: 'clock', picking: 'hand', ready: 'store', out: 'runner', done: 'check', cancelled: 'close'};
const part = o => o.state === 'waiting' && o.lines.some(l => l.got);
const state = o => `<span class="fam-state" data-tone="${TONE[o.state]}">${icon(SIGN[o.state])}${part(o) ? 'The rest waits' : St.STATES[o.state]}${o.state === 'out' ? `, ${esc(o.runner)}` : ''}</span>`;
const lateMark = o => St.isLate(S, o) ? `<span class="fam-tag" data-tone="late">${icon('warn')}Late: ${o.need < S.today ? `since ${day(o.need)}` : need(o).toLowerCase()}</span>` : o.now && St.isOpen(o) ? '<span class="fam-tag" data-tone="new">Now</span>' : `<span class="fam-tag">${need(o)}</span>`;
const whereTo = o => `${esc(stage(o)?.name ?? '')}, ${esc(where(boat(o.boat))).toLowerCase()}`;

/* The crew asks. What they choose stays here until they send it, also when the page is drawn again. */
const baskets = {};
const basket = id => baskets[id] ??= {lines: {}, stage: null, when: 'today', note: '', text: '', all: false};
const mine = id => S.store.orders.filter(o => o.crew === id).toReversed();
export const askedNow = (id, st) => S.store.orders.filter(o => St.isOpen(o) && o.crew === id && (!st || o.stage === st));
export function askPage(id, from) {
  const c = crew(id), b = basket(c.id), jobs = S.boats.flatMap(x => x.stages.filter(s => s.crew === c.id && (P.isNow(s, S.today) || s.start <= S.today + 5 && P.endOf(s) >= S.today - 5)).map(s => [s, x])).sort((x, y) => P.isNow(y[0], S.today) - P.isNow(x[0], S.today) || x[0].start - y[0].start);
  if (from && b.from !== from) { b.from = from; b.stage = from; }
  if (!jobs.some(([s]) => s.id === b.stage)) b.stage = jobs[0]?.[0].id ?? null;
  const list = mine(c.id), open = list.filter(St.isOpen), closed = list.filter(o => !St.isOpen(o)).slice(0, 5);
  main.innerHTML = `<div class="thin ask" data-density="site" data-crew="${esc(c.id)}"><div class="top">${logo}<a href="#/crew/${esc(c.id)}">Back to my jobs</a></div><h1>Ask the store</h1>
    ${jobs.length ? `<form id="ask"><label class="fam-field">For<select class="fam-input" name="stage">${options(jobs.map(([s, x]) => [s.id, `${x.name}: ${s.name}`]), b.stage)}</select></label>
    <div class="scan"><label class="fam-field">What do you need?<input class="fam-input" type="search" name="find" data-scan value="${esc(b.text)}" placeholder="Tape, filler, gloves" autocomplete="off" enterkeyhint="search"></label>${scanButton()}</div><div id="hits" aria-live="polite"></div>
    <div id="basket"></div></form>` : '<p>No work for this crew now, so there is nothing to ask for.</p>'}
    ${open.length ? `<h2 class="gap">On the way to you</h2>${open.map(o => myOrder(o)).join('')}` : ''}${closed.length ? `<h2 class="gap">Before</h2>${closed.map(o => myOrder(o)).join('')}<p class="fam-soft fam-small how">Too much? Bring it back to the store. They take it off the job.</p>` : ''}</div>`;
  if (jobs.length) { hits(); drawBasket(); }
}
function myOrder(o) {
  return `<section class="req"><header><b>${esc(boat(o.boat).name)}</b>${state(o)}</header><ul>${o.lines.map(l => { const i = item(l.item), rest = St.missing(l), n = l.got || l.out ? tail(l, i) : ''; return `<li><span>${esc(i.name)}</span><span class="fam-num">${St.amount(i, l.ask)}</span>${n ? `<small>${n}</small>` : rest && o.state === 'waiting' && St.usableStock(S, i) < rest ? `<small>${St.usableStock(S, i) ? `Only ${St.amount(i, St.usableStock(S, i))} on the shelf now` : 'None on the shelf now'}${comesSay(l.item) ? `. ${comesSay(l.item)}` : ''}</small>` : ''}</li>`; }).join('')}</ul>${['waiting', 'picking'].includes(o.state) ? `<button class="fam-btn" data-shop="cancel" data-id="${o.id}" data-by="${esc(crew(o.crew).name)}">${part(o) ? 'I do not need the rest' : 'I do not need it'}</button>` : ''}</section>`;
}
const tail = (l, i) => [l.got && (St.kept(l) || !l.back) && `${St.amount(i, l.got)} delivered`, l.back && `${St.amount(i, l.back)} returned`, l.out && `${St.amount(i, l.out)} on its way to you`, St.missing(l) && `${St.amount(i, St.missing(l))} comes later`, l.no && `${St.amount(i, l.no)} will not come`].filter(Boolean).join(', ');
const crewHere = () => $('.ask')?.dataset.crew;
function hits() {
  const id = crewHere(), b = basket(id), things = S.store.items.filter(i => !i.off), often = things.filter(i => i.crews.includes(id)), text = b.text.trim(), found = text ? St.search(things, text) : b.all || !often.length ? things : often, list = text ? found.slice(0, 8) : found;
  $('#hits').innerHTML = `${text ? '' : `<p class="fam-soft fam-small">${b.all || !often.length ? 'Everything in the store' : 'Your crew often asks for'}</p>`}<ul class="fam-list pickup">${list.map(i => { const n = b.lines[i.id], f = Math.max(0, St.free(S, i)); return `<li><span><b>${esc(i.name)}</b><small class="${f ? '' : 'bad'}">${f ? `${St.amount(i, f)} free` : 'None free now'}${St.free(S, i) <= 0 && comesSay(i.id) ? `. ${comesSay(i.id)}` : ''}</small></span>${n == null ? `<button type="button" class="fam-btn" data-shop="add" data-id="${i.id}" aria-label="Add ${esc(i.name)}">${icon('plus')}Add</button>` : `<span class="fam-state">${icon('check')}${St.amount(i, n)}</span>`}</li>`; }).join('') || '<li><span>The store does not have this. Try another word, or call the store.</span></li>'}</ul>${text || b.all || !often.length ? '' : '<button type="button" class="fam-btn" data-shop="all">Show everything</button>'}`;
}
function drawBasket() {
  const b = basket(crewHere()), ids = Object.keys(b.lines);
  $('#basket').innerHTML = ids.length ? `<h2 class="gap">Your list</h2><ul class="fam-list lines">${ids.map(id => { const i = item(id), f = Math.max(0, St.free(S, i)), name = esc(i.name); return `<li><b>${name}</b><button type="button" class="fam-btn" data-kind="quiet" data-icon data-shop="drop" data-id="${id}" aria-label="Remove ${name}">${icon('close')}</button><div class="fam-group"><button type="button" data-shop="less" data-id="${id}" aria-label="Less ${name}">${icon('minus')}</button><input type="number" inputmode="decimal" min="${i.step}" max="9999" step="${i.step}" value="${b.lines[id]}" data-basket="${id}" required aria-label="How much ${name}, ${esc(i.unit)}"><button type="button" data-shop="more" data-id="${id}" aria-label="More ${name}">${icon('plus')}</button></div><span class="unit">${esc(St.amount(i, 2).slice(2))}</span><small class="bad" data-short="${id}"${b.lines[id] > f ? '' : ' hidden'}>${short(i, f)}</small></li>`; }).join('')}</ul>
    <fieldset><legend>When do you need it?</legend><div class="fam-seg seg" role="group" aria-label="When">${[['now', 'Now'], ['today', 'Today'], ['tomorrow', 'Tomorrow']].map(([v, t]) => `<button type="button" data-shop="when" data-id="${v}" aria-pressed="${b.when === v}">${t}</button>`).join('')}</div></fieldset>
    <label class="fam-field">Note for the store<input class="fam-input" name="note" maxlength="300" value="${esc(b.note)}" autocomplete="off"></label><div class="row"><button class="fam-btn" data-kind="main" data-wide>Send ${plural(ids.length, 'thing')} to the store</button></div>` : '';
}
// A code on the crew's page: the thing goes on the list. A name with Enter only searches.
onScan('#ask', (text, typed) => {
  const r = look(S, text), b = basket(crewHere());
  if (r.kind === 'thing' && r.item.off) return toast(`The store does not have ${r.item.name} any more.`);
  if (r.kind === 'thing') { b.text = ''; $('#ask').find.value = ''; b.lines[r.item.id] ??= 1; hits(); drawBasket(); focus(`[data-basket="${r.item.id}"]`); toast(`${r.item.name} is on your list.`); }
  else if (!typed || /^[\d-]{6,}$/.test(text.trim())) toast('The store does not know this code. Type the name.');
});
const short = (i, f) => { const c = comesSay(i.id); return f ? `Only ${St.amount(i, f)} free now. ${c ? `${c}.` : 'The rest comes later.'}` : `None free now. ${c ? `${c}.` : 'It comes later.'}`; };

/* The store: requests, stock, history */
let me = null;
const picks = {}; export const keeper = () => S.store.people.keepers.includes(me) ? me : S.store.people.keepers[0];
export function storePage(tab = '', id = '') {
  const page = stockPages[tab], q = St.queue(S), low = St.lowItems(S), late = q.filter(o => St.isLate(S, o)), at = page ? page.tab : '';
  main.innerHTML = `<header class="fam-head"><div><h1>Store</h1><p class="fam-soft sub">${plural(q.length, 'open request')}${late.length ? `, ${late.length} late` : ''}. ${low.length ? `${plural(low.length, 'thing runs', 'things run')} low.` : 'Nothing runs low.'}</p></div><label class="who"><span>You are</span><select class="fam-input" data-shopch="me">${options(S.store.people.keepers.map(k => [k, k]), keeper())}</select></label></header>
    <div class="tabbar"><nav class="fam-seg tabs2" aria-label="Store">${TABS.map(([t, n]) => `<a href="#/store${t ? '/' + t : ''}"${t === at ? ' aria-current="page" data-active' : ''}>${n}</a>`).join('')}</nav></div><div class="wrap shop">${page ? page.html(id) : requests(q)}</div>`;
  const nav = $('.tabs2'), now = nav.querySelector('[data-active]'); if (now) nav.scrollLeft = now.offsetLeft - nav.offsetLeft - (nav.clientWidth - now.offsetWidth) / 2; // on a phone: the open tab is in view
  page?.then?.(id);
}
// The batch behind an amount, for the pages: "Batch EP-2207, use by 5 Mar 2027"
export const date = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-NZ', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'}) : '';
export const lotSay = b => [b.batch && `Batch ${esc(b.batch)}`, St.goodUntil(b) && `use by ${date(St.goodUntil(b))}`].filter(Boolean).join(', ').replace(/^u/, 'U');
const from = f => f.lot ? lotSay(St.lotOf(S, f.lot)) : 'No batch';
const sumOf = m => typeof m === 'object' ? Object.values(m).reduce((n, q) => n + (+q || 0), 0) : +m;
const planned = l => { const i = item(l.item), parts = St.plan(S, i, St.missing(l)); return Object.fromEntries(parts.map(p => [p.lot ?? '', p.qty])); };
function requests(q) {
  const of = s => q.filter(o => o.state === s), closed = S.store.orders.filter(o => !St.isOpen(o)).toReversed().slice(0, 12), group = (title, list, empty) => `<h2>${title} <span class="fam-soft">${list.length}</span></h2>${list.map(request).join('') || `<p class="fam-soft">${empty}</p>`}`;
  return `<div class="lanes"><section>${group('Being picked', of('picking'), 'Nobody picks now. Choose a request below.')}${group('Waiting', of('waiting'), 'No request waits.')}</section><section>${group('Ready for a runner', of('ready'), 'Nothing is ready.')}${group('On its way', of('out'), 'Nothing is on its way.')}${group('Finished', closed, 'Nothing yet.')}</section></div>`;
}
function request(o) {
  const picking = o.state === 'picking', done = !St.isOpen(o), back = done || part(o), main1 = o === St.queue(S).find(x => x.state === 'picking') ? ' data-kind="main"' : '';
  const mark = picks[o.id] ??= {}, short = picking && o.lines.some(l => sumOf(mark[l.item] ?? planned(l)) < St.missing(l));
  const line = l => { const i = item(l.item), rest = St.missing(l); const src = picking && rest ? St.sources(S, i) : [], old = St.stopped(S, i), have = mark[l.item] ?? planned(l), outOf = old ? `<small class="bad">${St.amount(i, old)} is out of date. <a href="#/store/thing/${i.id}">Check it</a></small>` : '';
    if (src.some(x => x.lot)) return `<li class="batches"><span>${esc(i.name)}<small>Shelf ${esc(i.shelf || 'not set')}, ${St.amount(i, i.stock)} there</small>${outOf}</span><span class="fam-num">${St.amount(i, rest)}</span>${src.map(x => `<label><small>${from(x)}, ${St.amount(i, x.qty)}</small><input class="fam-input" type="number" inputmode="decimal" min="0" max="${Math.min(rest, x.qty)}" step="${i.step}" value="${have[x.lot ?? ''] ?? 0}" data-pick="${o.id}" data-item="${l.item}" data-lot="${x.lot ?? ''}" aria-label="Picked: ${esc(i.name)}, ${from(x)}"></label>`).join('')}</li>`;
    return picking && rest ? `<li><label><span>${esc(i.name)}<small>Shelf ${esc(i.shelf || 'not set')}, ${St.amount(i, i.stock)} there</small></span><span class="fam-num">${St.amount(i, rest)}</span><input class="fam-input" type="number" inputmode="decimal" min="0" max="${Math.min(rest, St.usableStock(S, i))}" step="${i.step}" value="${sumOf(have)}" data-pick="${o.id}" data-item="${l.item}" aria-label="Picked: ${esc(i.name)}"></label></li>` : `<li><span>${esc(i.name)}${o.state === 'waiting' && St.usableStock(S, i) < rest ? `<small class="bad">${St.usableStock(S, i) ? `Only ${St.amount(i, St.usableStock(S, i))} can be used` : 'None on the shelf'}${comesSay(l.item) ? `. ${comesSay(l.item)}` : ''}</small>` : ''}${l.from.filter(f => f.lot && (f.out || f.got > f.back)).map(f => `<small>${from(f)}: ${St.amount(i, f.out || f.got - f.back)}</small>`).join('')}${done || l.got || l.back || l.no ? `<small>${tail(l, i).replaceAll(' on its way to you', ' on its way')}</small>` : ''}</span><span class="fam-num">${St.amount(i, l.ask)}</span></li>`; };
  const give = o.lines.flatMap(l => l.from.filter(f => f.got > f.back).map(f => ({l, f})));
  return `<article class="req" data-req="${o.id}" aria-label="Request ${o.id}"><header><a href="#/boat/${o.boat}/costs"><b>${esc(boat(o.boat).name)}</b></a><small>${whereTo(o)}</small>${done ? state(o) : lateMark(o)}</header><p class="fam-soft fam-small">Request ${o.id}, ${esc(crew(o.crew).name.toLowerCase())}, ${day(o.day)}${o.state === 'out' ? `. With ${esc(o.runner)}` : ''}${part(o) ? '. A part is delivered' : ''}</p>${o.note ? `<p>“${esc(o.note)}”</p>` : ''}<ul>${o.lines.map(line).join('')}</ul>
    ${o.state === 'waiting' ? `<div class="row"><button class="fam-btn" data-shop="pick" data-id="${o.id}">Pick it</button><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">${part(o) ? 'No more comes' : 'Cancel'}</button></div>` : picking ? `<div class="row"><button class="fam-btn"${main1} data-shop="ready" data-id="${o.id}">Ready<span data-part="${o.id}"${short ? '' : ' hidden'}>, the rest comes later</span></button><button class="fam-btn" data-shop="last" data-id="${o.id}" data-part="${o.id}"${short ? '' : ' hidden'}>Ready, no more comes</button><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">Cancel</button></div>` : o.state === 'ready' ? `<div class="row"><a class="fam-btn" href="#/runner">Open the runner's page</a><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">Put it back</button></div>` : ''}
    ${back && give.length ? `<details data-key="back-${o.id}"><summary>Take something back${icon('turn').replace('fam-icon i', 'fam-icon i turn')}</summary><form class="fields" data-shopform="back" data-id="${o.id}"><label class="fam-field wide">What<select class="fam-input" name="item">${options(give.map(({l, f}) => [`${l.item}|${f.lot ?? ''}`, `${item(l.item).name}, ${f.lot ? from(f) + ', ' : ''}${St.amount(item(l.item), f.got - f.back)} on the boat`]))}</select></label><label class="fam-field">How much<input class="fam-input" name="n" type="number" min="0.5" max="9999" step="0.5" required inputmode="decimal"></label><button class="fam-btn">Back on the shelf</button></form></details>` : ''}</article>`;
}
/* The runner's phone */
let runner = null, partly = null;
export function runnerPage() {
  const names = S.store.people.runners, who = names.includes(runner) ? runner : names[0], q = St.queue(S), have = q.filter(o => o.state === 'out' && o.runner === who), wait = q.filter(o => o.state === 'ready');
  const card = (o, mine) => { const b = boat(o.boat), some = mine && partly === o.id; return `<section class="req" data-req="${o.id}"><header><b>${esc(b.name)}</b>${lateMark(o)}</header><p class="place">${icon('map')}<span><b>${esc(where(b))}</b><small>${esc(stage(o)?.name ?? '')}, ask for the ${esc(crew(o.crew).name.toLowerCase())}</small></span><a class="fam-btn" href="#/map/${b.id}">Map</a></p>${o.note ? `<p>“${esc(o.note)}”</p>` : ''}
    <form data-shopform="deliver" data-id="${o.id}"><ul>${o.lines.filter(l => l.out).flatMap(l => l.from.filter(f => f.out).map(f => ({l, f}))).map(({l, f}) => { const i = item(l.item), lot = f.lot ? `<small>${from(f)}</small>` : ''; return `<li>${some ? `<label><span>${esc(i.name)}${lot}<small>You have ${St.amount(i, f.out)}</small></span><input class="fam-input" name="${l.item}|${f.lot ?? ''}" type="number" inputmode="decimal" min="0" max="${f.out}" step="${i.step}" value="${f.out}" required aria-label="Delivered: ${esc(i.name)}"></label>` : `<span>${esc(i.name)}${lot}</span><span class="fam-num">${St.amount(i, f.out)}</span>`}</li>`; }).join('')}</ul>
    ${mine ? `<div class="row"><button class="fam-btn"${o === have[0] ? ' data-kind="main"' : ''} data-wide>${some ? 'Delivered these' : 'Delivered'}</button>${some ? `<button type="button" class="fam-btn" data-shop="some" data-id="">Back</button>` : `<button type="button" class="fam-btn" data-shop="some" data-id="${o.id}">Not everything</button><button type="button" class="fam-btn" data-shop="failed" data-id="${o.id}">Could not deliver</button>`}</div>` : `<div class="row"><button type="button" class="fam-btn"${have.length || o !== wait[0] ? '' : ' data-kind="main"'} data-wide data-shop="take" data-id="${o.id}">Take it</button></div>`}</form></section>`; };
  main.innerHTML = `<div class="thin run" data-density="site" data-runner="${esc(who)}"><div class="top">${logo}<a href="#/store">Leave</a></div><h1>Deliveries</h1><label class="fam-field">You are<select class="fam-input" data-shopch="runner">${options(names.map(n => [n, n]), who)}</select></label>
    <h2 class="gap">With you</h2>${have.map(o => card(o, true)).join('') || '<p class="fam-soft">You have nothing to bring now.</p>'}<h2 class="gap">Ready in the store</h2>${wait.map(o => card(o, false)).join('') || '<p class="fam-soft">Nothing is ready.</p>'}</div>`;
}

/* For the page "Today" */
export function storeToday() {
  const q = St.queue(S), late = q.filter(o => St.isLate(S, o)), low = St.lowItems(S), short = low.filter(i => St.free(S, i) < 0), dated = St.useSoon(S), old = dated.filter(b => St.expired(S, b)), names = l => l.slice(0, 4).map(b => `${esc(item(b.item).name)}${b.batch ? ` (${esc(b.batch)})` : ''}`).join('; ') + (l.length > 4 ? ` and ${l.length - 4} more` : '');
  return `<h2>Store</h2><div class="crews">${late.map(o => `<a class="job" href="#/store"><b class="fam-state" data-tone="late">${icon('warn')}${esc(boat(o.boat).name)} waits for the store</b><small>${o.lines.filter(l => St.missing(l) || l.out).map(l => esc(item(l.item).name)).join('; ')}. Needed ${day(o.need)}.</small></a>`).join('')}${low.length ? `<a class="job" href="#/store/stock"><b class="fam-state" data-tone="soon">${icon('warn')}${plural(low.length, 'thing runs', 'things run')} low</b><small>${low.slice(0, 4).map(i => esc(i.name)).join('; ')}${low.length > 4 ? ` and ${low.length - 4} more` : ''}.${short.length ? ` Not enough for the requests: ${short.length}.` : ''}</small></a>` : ''}${buysToday()}${dated.length ? `<a class="job" href="#/store/dates"><b class="fam-state" data-tone="${old.length ? 'late' : 'soon'}">${icon('warn')}${old.length ? `${plural(old.length, 'batch is', 'batches are')} out of date` : `${plural(dated.length, 'batch', 'batches')} to use soon`}</b><small>${names(old.length ? old : dated)}.${old.length && dated.length > old.length ? ` ${dated.length - old.length} more to use soon.` : ''}</small></a>` : ''}<a class="job" href="#/store"><b>${plural(q.length, 'open request')}</b><small>${q.filter(o => o.state === 'waiting').length} waiting, ${q.filter(o => ['ready', 'out'].includes(o.state)).length} ready or on the way. Open the store.</small></a></div>`;
}

// [[item, batch, n]] to {item: n} or {item: {batch: n}}; the batch is null if the app may choose.
const byItem = list => { const out = {}; for (const [i, lot, n] of list) if (lot === null) out[i] = n; else (out[i] ??= {})[lot] = n; return out; };
/* What the buttons do */
export const focus = s => $(s)?.focus({preventScroll: true});
main.addEventListener('click', e => {
  const t = e.target.closest('[data-shop]'); if (!t) return;
  const {id, shop} = t.dataset, b = $('.ask') && basket(crewHere()), who = $('.run')?.dataset.runner;
  const nudge = d => { const i = item(id), n = Math.max(i.step, Math.round((b.lines[id] + d * (i.step === .5 ? 1 : i.step)) * 1000) / 1000); b.lines[id] = n; drawBasket(); hits(); focus(`[data-shop="${shop}"][data-id="${id}"]`); };
  const picked = () => byItem([...main.querySelectorAll(`[data-pick="${id}"]`)].map(x => [x.dataset.item, x.dataset.lot ?? null, +x.value]));
  const set = rest => { const ok = step(s => St.ready(s, id, picked(), keeper(), rest), `Request ${id} is ready for a runner.`); if (ok) delete picks[id]; };
  ({
    add: () => { b.lines[id] = 1; hits(); drawBasket(); focus(`[data-basket="${id}"]`); toast(`${item(id).name} is on your list.`); }, all: () => { b.all = true; hits(); focus('#hits button'); }, drop: () => { delete b.lines[id]; hits(); drawBasket(); focus('[name=find]'); }, less: () => nudge(-1), more: () => nudge(1), when: () => { b.when = id; drawBasket(); focus(`[data-shop=when][data-id=${id}]`); },
    pick: () => { step(s => St.pick(s, id, keeper()), `You pick request ${id}.`); focus(`[data-pick="${id}"]`); }, ready: () => set(true), last: () => set(false),
    cancel: () => { delete picks[id]; const o = St.orderOf(S, id), some = o && part(o), put = o?.state === 'ready'; step(s => St.cancel(s, id, t.dataset.by ?? keeper()), some ? 'The rest is cancelled.' : put ? 'It is back on the shelf.' : 'The request is cancelled.'); },
    take: () => step(s => St.take(s, id, who), 'It is with you now.'), some: () => { partly = +id || null; draw(); }, failed: () => step(s => St.undelivered(s, id, who), 'It is ready in the store again. Bring it back there.'),
  })[shop]?.();
});
main.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if ($('#ask')) { const b = basket(crewHere()); if (t.name === 'find') { b.text = t.value; hits(); } if (t.name === 'note') b.note = t.value; if (d.basket) { b.lines[d.basket] = +t.value; const i = item(d.basket), f = Math.max(0, St.free(S, i)), m = $(`[data-short="${d.basket}"]`); m.hidden = !(+t.value > f); hits(); } }
  if (d.pick) { const p = picks[d.pick] ??= {}, all = byItem([...main.querySelectorAll(`[data-pick="${d.pick}"]`)].map(x => [x.dataset.item, x.dataset.lot ?? null, x.value])); p[d.item] = all[d.item]; const o = St.orderOf(S, d.pick), short = o.lines.some(l => St.missing(l) > sumOf(all[l.item] ?? 0)); for (const x of main.querySelectorAll(`[data-part="${d.pick}"]`)) x.hidden = !short; }
});
main.addEventListener('change', e => {
  const t = e.target, k = t.dataset.shopch;
  if ($('#ask') && t.name === 'stage') basket(crewHere()).stage = t.value;
  if (k === 'me') me = t.value; if (k === 'runner') { runner = t.value; partly = null; draw(); }
});
main.addEventListener('submit', e => {
  const f = e.target, kind = f.id === 'ask' ? 'ask' : f.dataset.shopform; if (!kind) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), id = f.dataset.id;
  ({
    ask: () => {
      const c = crew(crewHere()), b = basket(c.id), lines = Object.entries(b.lines).map(([item, ask]) => ({item, ask})), at = S.boats.find(x => x.stages.some(s => s.id === b.stage));
      if (!lines.length) return toast('Add something to your list first.');
      if (step(s => { const n = St.send(s, {boat: at.id, stage: b.stage, crew: c.id, by: c.name, need: s.today + (b.when === 'tomorrow'), now: b.when === 'now', note: b.note, lines}); baskets[c.id] = {...b, lines: {}, note: '', text: '', when: 'today', all: false}; return n; }, 'The store has your request.')) scrollTo(0, 0);
    },
    back: () => step(s => St.takeBack(s, id, v.item.split('|')[0], +v.n, keeper(), v.item.split('|')[1] ? +v.item.split('|')[1] : null), 'It is on the shelf again, and off the job.'),
    deliver: () => { const who = $('.run').dataset.runner, some = partly === +id; if (step(s => St.deliver(s, id, who, some ? byItem(Object.entries(v).map(([k, n]) => [...k.split('|'), +n])) : null), some ? 'Saved. Bring the rest back to the store.' : 'Delivered. The crew and the office can see it.')) { partly = null; draw(); } },
  })[kind]?.();
});
