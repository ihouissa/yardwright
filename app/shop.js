// The store pages: the crew asks on the phone, the store picks and counts, a runner brings. The rules are in store.js.
import * as P from './plan.js';
import * as St from './store.js';
import {GROUPS} from './demo-store.js';
import {S, keep, draw, toast, esc, icon, logo, money, plural, day, crew, where} from './app.js';
const $ = s => document.querySelector(s), main = $('#main'), boat = id => P.boatOf(S, id), stage = o => boat(o.boat)?.stages.find(s => s.id === o.stage), item = id => St.itemOf(S, id), num = n => n.toLocaleString('en-NZ', {maximumFractionDigits: 3});
const options = (list, now) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(now ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const cents = n => '$' + n.toLocaleString('en-NZ', {minimumFractionDigits: 2, maximumFractionDigits: 2}), need = o => o.now ? 'Now' : o.need < S.today ? `Since ${day(o.need)}` : o.need === S.today ? 'Today' : o.need === S.today + 1 ? 'Tomorrow' : day(o.need);
// Does one step of the rules. If the rule says no, the person sees why and nothing changes.
function step(fn, said) { try { keep(fn(S)); } catch (e) { toast(e.message); return false; } draw(); if (said) toast(said); return true; }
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
    <label class="fam-field">What do you need?<input class="fam-input" type="search" name="find" value="${esc(b.text)}" placeholder="Tape, filler, gloves" autocomplete="off" enterkeyhint="search"></label><div id="hits" aria-live="polite"></div>
    <div id="basket"></div></form>` : '<p>No work for this crew now, so there is nothing to ask for.</p>'}
    ${open.length ? `<h2 class="gap">On the way to you</h2>${open.map(o => myOrder(o)).join('')}` : ''}${closed.length ? `<h2 class="gap">Before</h2>${closed.map(o => myOrder(o)).join('')}<p class="fam-soft fam-small how">Too much? Bring it back to the store. They take it off the job.</p>` : ''}</div>`;
  if (jobs.length) { hits(); drawBasket(); }
}
function myOrder(o) {
  return `<section class="req"><header><b>${esc(boat(o.boat).name)}</b>${state(o)}</header><ul>${o.lines.map(l => { const i = item(l.item), rest = St.missing(l), n = l.got || l.out ? tail(l, i) : ''; return `<li><span>${esc(i.name)}</span><span class="fam-num">${St.amount(i, l.ask)}</span>${n ? `<small>${n}</small>` : rest && o.state === 'waiting' && i.stock < rest ? `<small>${i.stock ? `Only ${St.amount(i, i.stock)} on the shelf now` : 'None on the shelf now'}</small>` : ''}</li>`; }).join('')}</ul>${['waiting', 'picking'].includes(o.state) ? `<button class="fam-btn" data-shop="cancel" data-id="${o.id}" data-by="${esc(crew(o.crew).name)}">${part(o) ? 'I do not need the rest' : 'I do not need it'}</button>` : ''}</section>`;
}
const tail = (l, i) => [l.got && (St.kept(l) || !l.back) && `${St.amount(i, l.got)} delivered`, l.back && `${St.amount(i, l.back)} returned`, l.out && `${St.amount(i, l.out)} on its way to you`, St.missing(l) && `${St.amount(i, St.missing(l))} comes later`, l.no && `${St.amount(i, l.no)} will not come`].filter(Boolean).join(', ');
const crewHere = () => $('.ask')?.dataset.crew;
function hits() {
  const id = crewHere(), b = basket(id), often = S.store.items.filter(i => i.crews.includes(id)), text = b.text.trim(), found = text ? St.search(S.store.items, text) : b.all || !often.length ? S.store.items : often, list = text ? found.slice(0, 8) : found;
  $('#hits').innerHTML = `${text ? '' : `<p class="fam-soft fam-small">${b.all || !often.length ? 'Everything in the store' : 'Your crew often asks for'}</p>`}<ul class="fam-list pickup">${list.map(i => { const n = b.lines[i.id], f = Math.max(0, St.free(S, i)); return `<li><span><b>${esc(i.name)}</b><small class="${f ? '' : 'bad'}">${f ? `${St.amount(i, f)} free` : 'None free now'}</small></span>${n == null ? `<button type="button" class="fam-btn" data-shop="add" data-id="${i.id}" aria-label="Add ${esc(i.name)}">${icon('plus')}Add</button>` : `<span class="fam-state">${icon('check')}${St.amount(i, n)}</span>`}</li>`; }).join('') || '<li><span>The store does not have this. Try another word, or call the store.</span></li>'}</ul>${text || b.all || !often.length ? '' : '<button type="button" class="fam-btn" data-shop="all">Show everything</button>'}`;
}
function drawBasket() {
  const b = basket(crewHere()), ids = Object.keys(b.lines);
  $('#basket').innerHTML = ids.length ? `<h2 class="gap">Your list</h2><ul class="fam-list lines">${ids.map(id => { const i = item(id), f = Math.max(0, St.free(S, i)), name = esc(i.name); return `<li><b>${name}</b><button type="button" class="fam-btn" data-kind="quiet" data-icon data-shop="drop" data-id="${id}" aria-label="Remove ${name}">${icon('close')}</button><div class="fam-group"><button type="button" data-shop="less" data-id="${id}" aria-label="Less ${name}">${icon('minus')}</button><input type="number" inputmode="decimal" min="${i.step}" max="9999" step="${i.step}" value="${b.lines[id]}" data-basket="${id}" required aria-label="How much ${name}, ${esc(i.unit)}"><button type="button" data-shop="more" data-id="${id}" aria-label="More ${name}">${icon('plus')}</button></div><span class="unit">${esc(St.amount(i, 2).slice(2))}</span><small class="bad" data-short="${id}"${b.lines[id] > f ? '' : ' hidden'}>${short(i, f)}</small></li>`; }).join('')}</ul>
    <fieldset><legend>When do you need it?</legend><div class="fam-seg seg" role="group" aria-label="When">${[['now', 'Now'], ['today', 'Today'], ['tomorrow', 'Tomorrow']].map(([v, t]) => `<button type="button" data-shop="when" data-id="${v}" aria-pressed="${b.when === v}">${t}</button>`).join('')}</div></fieldset>
    <label class="fam-field">Note for the store<input class="fam-input" name="note" maxlength="300" value="${esc(b.note)}" autocomplete="off"></label><div class="row"><button class="fam-btn" data-kind="main" data-wide>Send ${plural(ids.length, 'thing')} to the store</button></div>` : '';
}
const short = (i, f) => f ? `Only ${St.amount(i, f)} free now. The rest comes later.` : 'None free now. It comes later.';

/* The store: requests, stock, history */
let me = null, open = null, find = '', onlyLow = false, which = '', shown = 60;
const picks = {}, keeper = () => S.store.people.keepers.includes(me) ? me : S.store.people.keepers[0];
export function storePage(tab = '') {
  const at = ['stock', 'history'].includes(tab) ? tab : '', q = St.queue(S), low = St.lowItems(S), late = q.filter(o => St.isLate(S, o));
  main.innerHTML = `<header class="fam-head"><div><h1>Store</h1><p class="fam-soft sub">${plural(q.length, 'open request')}${late.length ? `, ${late.length} late` : ''}. ${low.length ? `${plural(low.length, 'thing runs', 'things run')} low.` : 'Nothing runs low.'}</p></div><label class="who"><span>You are</span><select class="fam-input" data-shopch="me">${options(S.store.people.keepers.map(k => [k, k]), keeper())}</select></label></header>
    <div class="tabbar"><nav class="fam-seg tabs2" aria-label="Store">${[['', 'Requests'], ['stock', 'Stock'], ['history', 'History']].map(([t, n]) => `<a href="#/store${t ? '/' + t : ''}"${t === at ? ' aria-current="page" data-active' : ''}>${n}</a>`).join('')}</nav></div><div class="wrap shop">${at === 'stock' ? stock(low) : at === 'history' ? history() : requests(q)}</div>`;
}
function requests(q) {
  const of = s => q.filter(o => o.state === s), closed = S.store.orders.filter(o => !St.isOpen(o)).toReversed().slice(0, 12), group = (title, list, empty) => `<h2>${title} <span class="fam-soft">${list.length}</span></h2>${list.map(request).join('') || `<p class="fam-soft">${empty}</p>`}`;
  return `<div class="lanes"><section>${group('Being picked', of('picking'), 'Nobody picks now. Choose a request below.')}${group('Waiting', of('waiting'), 'No request waits.')}</section><section>${group('Ready for a runner', of('ready'), 'Nothing is ready.')}${group('On its way', of('out'), 'Nothing is on its way.')}${group('Finished', closed, 'Nothing yet.')}</section></div>`;
}
function request(o) {
  const picking = o.state === 'picking', done = !St.isOpen(o), back = done || part(o), main1 = o === St.queue(S).find(x => x.state === 'picking') ? ' data-kind="main"' : '';
  const mark = picks[o.id] ??= {}, short = picking && o.lines.some(l => (mark[l.item] ?? Math.min(St.missing(l), item(l.item).stock)) < St.missing(l));
  const line = l => { const i = item(l.item), rest = St.missing(l); return picking && rest ? `<li><label><span>${esc(i.name)}<small>Shelf ${esc(i.shelf || 'not set')}, ${St.amount(i, i.stock)} there</small></span><span class="fam-num">${St.amount(i, rest)}</span><input class="fam-input" type="number" inputmode="decimal" min="0" max="${Math.min(rest, i.stock)}" step="${i.step}" value="${mark[l.item] ?? Math.min(rest, i.stock)}" data-pick="${o.id}" data-item="${l.item}" aria-label="Picked: ${esc(i.name)}"></label></li>` : `<li><span>${esc(i.name)}${o.state === 'waiting' && i.stock < rest ? `<small class="bad">${i.stock ? `Only ${St.amount(i, i.stock)} on the shelf` : 'None on the shelf'}</small>` : ''}${done || l.got || l.back || l.no ? `<small>${tail(l, i).replaceAll(' on its way to you', ' on its way')}</small>` : ''}</span><span class="fam-num">${St.amount(i, l.ask)}</span></li>`; };
  const give = o.lines.filter(l => St.kept(l) > 0);
  return `<article class="req" data-req="${o.id}" aria-label="Request ${o.id}"><header><a href="#/boat/${o.boat}/costs"><b>${esc(boat(o.boat).name)}</b></a><small>${whereTo(o)}</small>${done ? state(o) : lateMark(o)}</header><p class="fam-soft fam-small">Request ${o.id}, ${esc(crew(o.crew).name.toLowerCase())}, ${day(o.day)}${o.state === 'out' ? `. With ${esc(o.runner)}` : ''}${part(o) ? '. A part is delivered' : ''}</p>${o.note ? `<p>“${esc(o.note)}”</p>` : ''}<ul>${o.lines.map(line).join('')}</ul>
    ${o.state === 'waiting' ? `<div class="row"><button class="fam-btn" data-shop="pick" data-id="${o.id}">Pick it</button><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">${part(o) ? 'No more comes' : 'Cancel'}</button></div>` : picking ? `<div class="row"><button class="fam-btn"${main1} data-shop="ready" data-id="${o.id}">Ready<span data-part="${o.id}"${short ? '' : ' hidden'}>, the rest comes later</span></button><button class="fam-btn" data-shop="last" data-id="${o.id}" data-part="${o.id}"${short ? '' : ' hidden'}>Ready, no more comes</button><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">Cancel</button></div>` : o.state === 'ready' ? `<div class="row"><a class="fam-btn" href="#/runner">Open the runner's page</a><button class="fam-btn" data-kind="quiet" data-shop="cancel" data-id="${o.id}">Put it back</button></div>` : ''}
    ${back && give.length ? `<details data-key="back-${o.id}"><summary>Take something back${icon('turn').replace('fam-icon i', 'fam-icon i turn')}</summary><form class="fields" data-shopform="back" data-id="${o.id}"><label class="fam-field wide">What<select class="fam-input" name="item">${options(give.map(l => [l.item, `${item(l.item).name}, ${St.amount(item(l.item), St.kept(l))} on the boat`]))}</select></label><label class="fam-field">How much<input class="fam-input" name="n" type="number" min="0.5" max="9999" step="0.5" required inputmode="decimal"></label><button class="fam-btn">Back on the shelf</button></form></details>` : ''}</article>`;
}
function stock(low) {
  const lows = new Set(low.map(i => i.id)), value = S.store.items.reduce((n, i) => n + i.stock * i.cost, 0);
  return `<div class="tools2"><label class="search"><span class="fam-hide">Find a thing</span>${icon('find')}<input class="fam-input" type="search" data-shopin="find" value="${esc(find)}" placeholder="Find a thing" autocomplete="off"></label><label class="tick fam-option"><input class="fam-check" type="checkbox" data-shopch="low"${onlyLow ? ' checked' : ''}>Only what runs low (${lows.size})</label><p class="fam-soft fam-small how">On the shelves: ${money(value)}</p></div>
    <div class="fam-scroll"><table class="fam-table table stock"><thead><tr><th>Thing</th><th class="hide">Shelf</th><th class="num">There</th><th class="num hide">Asked for</th><th class="num hide">Low at</th><th class="num hide">Price</th><th>State</th></tr></thead><tbody id="rows">${rows(lows)}</tbody></table></div>
    <h2>Add a new thing</h2><form class="fields" data-shopform="new"><label class="fam-field wide">Name<input class="fam-input" name="name" required maxlength="60" autocomplete="off"></label><label class="fam-field">Group<select class="fam-input" name="group">${options(GROUPS.map(g => [g, g]))}</select></label><label class="fam-field">Counted in<select class="fam-input" name="unit">${options([['piece', 'Pieces'], ['L', 'Litres'], ['kg', 'Kilos'], ['metre', 'Metres'], ['roll', 'Rolls'], ['box', 'Boxes'], ['pack', 'Packs'], ['pair', 'Pairs'], ['cartridge', 'Cartridges']])}</select></label><label class="fam-field">Shelf<input class="fam-input" name="shelf" maxlength="12" autocomplete="off"></label><label class="fam-field">There now<input class="fam-input" name="stock" type="number" min="0" max="9999" step="0.5" value="0" required></label><label class="fam-field">Low at<input class="fam-input" name="low" type="number" min="0" max="9999" step="0.5" value="0" required></label><label class="fam-field">Price for one, $<input class="fam-input" name="cost" type="number" min="0" step="0.01" required></label><button class="fam-btn">Add</button></form>`;
}
function rows(lows = new Set(St.lowItems(S).map(i => i.id))) {
  const list = St.search(S.store.items, find).filter(i => !onlyLow || lows.has(i.id));
  return list.map(i => { const w = St.wanted(S, i.id), here = open === i.id, any = i.step; return `<tr><td><button class="link" data-shop="open" data-id="${i.id}" data-key="it-${i.id}" aria-expanded="${here}">${esc(i.name)}</button><small>${esc(i.group)}</small></td><td class="hide">${esc(i.shelf)}</td><td class="num">${St.amount(i, i.stock)}</td><td class="num hide">${w ? St.amount(i, w) : ''}</td><td class="num hide">${num(i.low)}</td><td class="num hide">${cents(i.cost)}</td><td>${w > i.stock ? `<span class="fam-state" data-tone="late">${icon('warn')}${St.amount(i, w - i.stock)} short</span>` : lows.has(i.id) ? `<span class="fam-state" data-tone="soon">${icon('warn')}Low</span>` : `<span class="fam-state" data-tone="done">${icon('check')}Enough</span>`}</td></tr>${here ? `<tr class="edit2"><td colspan="7"><div class="three">
      <form class="fields" data-shopform="receive" data-id="${i.id}"><h3>Goods received</h3><label class="fam-field">How much, ${esc(i.unit)}<input class="fam-input" name="n" type="number" min="${any}" max="9999" step="${any}" required inputmode="decimal"></label><label class="fam-field">Price for one, $<input class="fam-input" name="cost" type="number" min="0" step="0.01" value="${i.cost}" required></label><label class="fam-field wide">From<input class="fam-input" name="from" maxlength="60" autocomplete="off"></label><button class="fam-btn" data-kind="main">Put on the shelf</button></form>
      <form class="fields" data-shopform="correct" data-id="${i.id}"><h3>Correct the count</h3><label class="fam-field">There now, ${esc(i.unit)}<input class="fam-input" name="n" type="number" min="0" max="99999" step="any" value="${i.stock}" required inputmode="decimal"></label><label class="fam-field">Why<input class="fam-input" name="why" list="reasons" required maxlength="120" autocomplete="off"><datalist id="reasons">${St.REASONS.map(r => `<option value="${r}">`).join('')}</datalist></label><button class="fam-btn">Correct it</button></form>
      <form class="fields" data-shopform="low" data-id="${i.id}"><h3>Warn me</h3><label class="fam-field">Low at, ${esc(i.unit)}<input class="fam-input" name="n" type="number" min="0" max="9999" step="any" value="${i.low}" required inputmode="decimal"></label><button class="fam-btn">Save</button><button type="button" class="fam-btn" data-kind="quiet" data-shop="log" data-id="${i.id}">See its history</button></form></div></td></tr>` : ''}`; }).join('') || `<tr><td colspan="7">${find ? 'Nothing found. Try another word.' : 'Nothing runs low.'}</td></tr>`;
}
function history() {
  const list = S.store.moves.filter(m => !which || m.item === which).toReversed();
  return `<div class="tools2"><label class="fam-field">Thing<select class="fam-input" data-shopch="which">${options([['', 'Everything'], ...S.store.items.map(i => [i.id, i.name])], which)}</select></label></div><div class="fam-scroll"><table class="fam-table table moves"><thead><tr><th>Day</th><th>Thing</th><th class="num">Change</th><th>Why</th><th class="hide">Who</th></tr></thead><tbody>${list.slice(0, shown).map(m => { const i = item(m.item), o = m.order && St.orderOf(S, m.order); return `<tr><td>${day(m.day)}</td><td>${esc(i.name)}</td><td class="num">${m.qty > 0 ? '+' : '−'}${St.amount(i, Math.abs(m.qty))}</td><td>${esc(m.why)}<small class="onphone">${esc(m.by)}</small>${o ? `<small>Request ${o.id}, <a href="#/boat/${o.boat}/costs">${esc(boat(o.boat).name)}</a></small>` : ''}</td><td class="hide">${esc(m.by)}</td></tr>`; }).join('')}</tbody></table></div>${list.length > shown ? '<div class="row"><button class="fam-btn" data-shop="older">Show older ones</button></div>' : ''}`;
}

/* The runner's phone */
let runner = null, partly = null;
export function runnerPage() {
  const names = S.store.people.runners, who = names.includes(runner) ? runner : names[0], q = St.queue(S), have = q.filter(o => o.state === 'out' && o.runner === who), wait = q.filter(o => o.state === 'ready');
  const card = (o, mine) => { const b = boat(o.boat), some = mine && partly === o.id; return `<section class="req" data-req="${o.id}"><header><b>${esc(b.name)}</b>${lateMark(o)}</header><p class="place">${icon('map')}<span><b>${esc(where(b))}</b><small>${esc(stage(o)?.name ?? '')}, ask for the ${esc(crew(o.crew).name.toLowerCase())}</small></span><a class="fam-btn" href="#/map/${b.id}">Map</a></p>${o.note ? `<p>“${esc(o.note)}”</p>` : ''}
    <form data-shopform="deliver" data-id="${o.id}"><ul>${o.lines.filter(l => l.out).map(l => { const i = item(l.item); return `<li>${some ? `<label><span>${esc(i.name)}<small>You have ${St.amount(i, l.out)}</small></span><input class="fam-input" name="${l.item}" type="number" inputmode="decimal" min="0" max="${l.out}" step="${i.step}" value="${l.out}" required aria-label="Delivered: ${esc(i.name)}"></label>` : `<span>${esc(i.name)}</span><span class="fam-num">${St.amount(i, l.out)}</span>`}</li>`; }).join('')}</ul>
    ${mine ? `<div class="row"><button class="fam-btn"${o === have[0] ? ' data-kind="main"' : ''} data-wide>${some ? 'Delivered these' : 'Delivered'}</button>${some ? `<button type="button" class="fam-btn" data-shop="some" data-id="">Back</button>` : `<button type="button" class="fam-btn" data-shop="some" data-id="${o.id}">Not everything</button><button type="button" class="fam-btn" data-shop="failed" data-id="${o.id}">Could not deliver</button>`}</div>` : `<div class="row"><button type="button" class="fam-btn"${have.length || o !== wait[0] ? '' : ' data-kind="main"'} data-wide data-shop="take" data-id="${o.id}">Take it</button></div>`}</form></section>`; };
  main.innerHTML = `<div class="thin run" data-density="site" data-runner="${esc(who)}"><div class="top">${logo}<a href="#/store">Leave</a></div><h1>Deliveries</h1><label class="fam-field">You are<select class="fam-input" data-shopch="runner">${options(names.map(n => [n, n]), who)}</select></label>
    <h2 class="gap">With you</h2>${have.map(o => card(o, true)).join('') || '<p class="fam-soft">You have nothing to bring now.</p>'}<h2 class="gap">Ready in the store</h2>${wait.map(o => card(o, false)).join('') || '<p class="fam-soft">Nothing is ready.</p>'}</div>`;
}

/* For the page "Today" */
export function storeToday() {
  const q = St.queue(S), late = q.filter(o => St.isLate(S, o)), low = St.lowItems(S), short = low.filter(i => St.free(S, i) < 0);
  return `<h2>Store</h2><div class="crews">${late.map(o => `<a class="job" href="#/store"><b class="fam-state" data-tone="late">${icon('warn')}${esc(boat(o.boat).name)} waits for the store</b><small>${o.lines.filter(l => St.missing(l) || l.out).map(l => esc(item(l.item).name)).join('; ')}. Needed ${day(o.need)}.</small></a>`).join('')}${low.length ? `<a class="job" href="#/store/stock"><b class="fam-state" data-tone="soon">${icon('warn')}${plural(low.length, 'thing runs', 'things run')} low</b><small>${low.slice(0, 4).map(i => esc(i.name)).join('; ')}${low.length > 4 ? ` and ${low.length - 4} more` : ''}.${short.length ? ` Not enough for the requests: ${short.length}.` : ''}</small></a>` : ''}<a class="job" href="#/store"><b>${plural(q.length, 'open request')}</b><small>${q.filter(o => o.state === 'waiting').length} waiting, ${q.filter(o => ['ready', 'out'].includes(o.state)).length} ready or on the way. Open the store.</small></a></div>`;
}

/* What the buttons do */
const focus = s => $(s)?.focus({preventScroll: true});
main.addEventListener('click', e => {
  const t = e.target.closest('[data-shop]'); if (!t) return;
  const {id, shop} = t.dataset, b = $('.ask') && basket(crewHere()), who = $('.run')?.dataset.runner;
  const nudge = d => { const i = item(id), n = Math.max(i.step, Math.round((b.lines[id] + d * (i.step === .5 ? 1 : i.step)) * 1000) / 1000); b.lines[id] = n; drawBasket(); hits(); focus(`[data-shop="${shop}"][data-id="${id}"]`); };
  const picked = () => Object.fromEntries([...main.querySelectorAll(`[data-pick="${id}"]`)].map(x => [x.dataset.item, +x.value]));
  const set = rest => { const ok = step(s => St.ready(s, id, picked(), keeper(), rest), `Request ${id} is ready for a runner.`); if (ok) delete picks[id]; };
  ({
    add: () => { b.lines[id] = 1; hits(); drawBasket(); focus(`[data-basket="${id}"]`); toast(`${item(id).name} is on your list.`); }, all: () => { b.all = true; hits(); focus('#hits button'); }, drop: () => { delete b.lines[id]; hits(); drawBasket(); focus('[name=find]'); }, less: () => nudge(-1), more: () => nudge(1), when: () => { b.when = id; drawBasket(); focus(`[data-shop=when][data-id=${id}]`); },
    pick: () => { step(s => St.pick(s, id, keeper()), `You pick request ${id}.`); focus(`[data-pick="${id}"]`); }, ready: () => set(true), last: () => set(false),
    cancel: () => { delete picks[id]; const o = St.orderOf(S, id), some = o && part(o), put = o?.state === 'ready'; step(s => St.cancel(s, id, t.dataset.by ?? keeper()), some ? 'The rest is cancelled.' : put ? 'It is back on the shelf.' : 'The request is cancelled.'); },
    open: () => { open = open === id ? null : id; $('#rows').innerHTML = rows(); focus(`[data-key="it-${id}"]`); }, log: () => { which = id; location.hash = '#/store/history'; }, older: () => { shown += 60; draw(); },
    take: () => step(s => St.take(s, id, who), 'It is with you now.'), some: () => { partly = +id || null; draw(); }, failed: () => step(s => St.undelivered(s, id, who), 'It is ready in the store again. Bring it back there.'),
  })[shop]?.();
});
main.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if ($('#ask')) { const b = basket(crewHere()); if (t.name === 'find') { b.text = t.value; hits(); } if (t.name === 'note') b.note = t.value; if (d.basket) { b.lines[d.basket] = +t.value; const i = item(d.basket), f = Math.max(0, St.free(S, i)), m = $(`[data-short="${d.basket}"]`); m.hidden = !(+t.value > f); hits(); } }
  if (d.shopin === 'find') { find = t.value; $('#rows').innerHTML = rows(); }
  if (d.pick) { (picks[d.pick] ??= {})[d.item] = t.value; const o = St.orderOf(S, d.pick), short = o.lines.some(l => St.missing(l) > +(main.querySelector(`[data-pick="${d.pick}"][data-item="${l.item}"]`)?.value ?? 0)); for (const x of main.querySelectorAll(`[data-part="${d.pick}"]`)) x.hidden = !short; }
});
main.addEventListener('change', e => {
  const t = e.target, k = t.dataset.shopch;
  if ($('#ask') && t.name === 'stage') basket(crewHere()).stage = t.value;
  if (k === 'me') me = t.value; if (k === 'low') { onlyLow = t.checked; $('#rows').innerHTML = rows(); } if (k === 'which') { which = t.value; shown = 60; draw(); } if (k === 'runner') { runner = t.value; partly = null; draw(); }
});
main.addEventListener('submit', e => {
  const f = e.target, kind = f.id === 'ask' ? 'ask' : f.dataset.shopform; if (!kind) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), id = f.dataset.id, it = item(id);
  ({
    ask: () => {
      const c = crew(crewHere()), b = basket(c.id), lines = Object.entries(b.lines).map(([item, ask]) => ({item, ask})), at = S.boats.find(x => x.stages.some(s => s.id === b.stage));
      if (!lines.length) return toast('Add something to your list first.');
      if (step(s => { const n = St.send(s, {boat: at.id, stage: b.stage, crew: c.id, by: c.name, need: s.today + (b.when === 'tomorrow'), now: b.when === 'now', note: b.note, lines}); baskets[c.id] = {...b, lines: {}, note: '', text: '', when: 'today', all: false}; return n; }, 'The store has your request.')) scrollTo(0, 0);
    },
    back: () => step(s => St.takeBack(s, id, v.item, +v.n, keeper()), 'It is on the shelf again, and off the job.'),
    receive: () => { if (step(s => St.receive(s, id, +v.n, keeper(), +v.cost, v.from), `${it.name}: ${St.amount(it, +v.n)} more on the shelf.`)) focus(`[data-key="it-${id}"]`); },
    correct: () => { if (step(s => St.correct(s, id, +v.n, v.why, keeper()), `${it.name}: the count is corrected.`)) focus(`[data-key="it-${id}"]`); },
    low: () => { if (step(s => St.setLow(s, id, +v.n), 'Saved.')) focus(`[data-key="it-${id}"]`); },
    new: () => step(s => St.addItem(s, {...v, stock: +v.stock, low: +v.low, cost: +v.cost}, keeper()), `${v.name.trim()} is in the store.`),
    deliver: () => { const who = $('.run').dataset.runner, some = partly === +id; if (step(s => St.deliver(s, id, who, some ? Object.fromEntries(Object.entries(v).map(([k, n]) => [k, +n])) : null), some ? 'Saved. Bring the rest back to the store.' : 'Delivered. The crew and the office can see it.')) { partly = null; draw(); } },
  })[kind]?.();
});
