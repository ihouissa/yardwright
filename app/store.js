// The store rules: stock, requests from the crews, deliveries, and the cost on the job. No page here, so they can be tested alone, and a server can use them later.
// Every function that changes something gets a state and gives a new one. If a step is not allowed it throws an Error with words for the person.
//   item:    {id, name, group, unit, step, shelf, stock, low, cost, words, crews, codes, dated, off}       stock = what is on the shelf now; dated = it needs a use-by date; off = not used any more
//   request: {id, boat, stage, crew, day, need, now, note, state, runner, lines, log}   state: waiting, picking, ready, out, done, cancelled
//   batch:   {id, item, batch, use, qty, day, ok}   a part of the stock of an item with its own batch number or use-by date (2028-03-31). What is in no batch is "loose". ok = {until, day, by, why}: a person checked it after its date
//   line:    {item, ask, out, got, back, no, cost, from}   from = the same amounts for each batch: [{lot, out, got, back}], lot null = loose; out = taken from the shelf, not delivered yet; got = delivered; back = returned; no = will not come
//   code:    {code, size, note}   a barcode on a thing; size = how much is in that pack, in the unit of the thing (null = not known)
//   move:    {id, item, day, by, qty, why, order, lot}    every change of stock. The stock of an item is always the sum of its moves
import {find as look, memo, ours, tidyCode} from './codes.js';
import {dateOf} from './plan.js';
//   buy:     {id, supplier, day, due, by, note, state, lines: [{item, ask, got, no, cost}]}   an order to a supplier; state: open, done, cancelled; due = the working day it comes
//   count:   {shelf, by, day, lines: {"item|batch": {n, was}}}   a count that is not saved yet; was = what the app had at that moment
export const STATES = {waiting: 'Waiting', picking: 'Being picked', ready: 'Ready', out: 'On its way', done: 'Delivered', cancelled: 'Cancelled'};
export const REASONS = ['Counted', 'Broken or spilled', 'Too old', 'Used in the yard'];
const LATIN = {'ä': 'a', 'ö': 'o', 'ü': 'u'}, tidy = n => Math.round(n * 1000) / 1000, cents = n => Math.round(n * 100) / 100, stop = why => { throw new Error(why); };
const last = list => Math.max(0, ...list.map(x => x.id)) + 1;
export const itemOf = (state, id) => state.store.items.find(i => i.id === id);
export const orderOf = (state, id) => state.store.orders.find(o => o.id === +id);
export const amount = (item, n) => `${tidy(n)} ${['L', 'kg'].includes(item.unit) || n === 1 ? item.unit : item.unit === 'box' ? 'boxes' : item.unit + 's'}`;
export const missing = l => tidy(l.ask - l.no - l.out - l.got); // what a line still waits for
export const isOpen = o => !['done', 'cancelled'].includes(o.state);
export const isLate = (state, o) => isOpen(o) && o.need < state.today;
export const kept = l => tidy(l.got - l.back); // what stays on the boat
// How much of an item the open requests still want, and how much is free after that.
export const wanted = (state, id) => tidy(state.store.orders.filter(isOpen).reduce((n, o) => n + o.lines.filter(l => l.item === id).reduce((m, l) => m + missing(l), 0), 0));
export const free = (state, item) => tidy(usableStock(state, item) - wanted(state, item.id));
export const isLow = (state, item) => !item.off && free(state, item) <= item.low;
export const lowItems = state => state.store.items.filter(i => isLow(state, i)).sort((a, b) => free(state, a) - a.low - (free(state, b) - b.low));
// The work of the store in its order: late first, then "now", then by the day it is needed.
export const queue = state => state.store.orders.filter(isOpen).sort((a, b) => isLate(state, b) - isLate(state, a) || b.now - a.now || a.need - b.need || a.id - b.id);

// A store that was saved by an older version: what is new is added, what was there stays as it is.
export function upgrade(store) {
  for (const i of store.items) i.codes ??= []; store.lots ??= []; store.rules = {soon: 30, ...store.rules}; store.buys ??= []; store.count ??= null; store.counted ??= {};
  for (const o of store.orders) for (const l of o.lines) l.from ??= l.out || l.got ? [{lot: null, out: l.out, got: l.got, back: l.back}] : [];
  return store;
}
export const todayOf = state => dateOf(state.today).toISOString().slice(0, 10);
export const lotOf = (state, id) => state.store.lots.find(b => b.id === +id);
// The last day that a batch can be used: its use-by date, or the new date from the person who checked it.
export const goodUntil = b => b.ok?.until ?? b.use;
export const expired = (state, b) => !!goodUntil(b) && goodUntil(b) < todayOf(state);
export const daysLeft = (state, b) => goodUntil(b) ? Math.round((Date.parse(goodUntil(b)) - Date.parse(todayOf(state))) / 864e5) : Infinity;
const soonest = (a, b) => (goodUntil(a) ?? '9999').localeCompare(goodUntil(b) ?? '9999') || a.id - b.id;
export const stopped = (state, item) => tidy(state.store.lots.filter(b => b.item === item.id && expired(state, b)).reduce((n, b) => n + b.qty, 0));
export const usableStock = (state, item) => tidy(item.stock - stopped(state, item));
// Batches that are out of date or must be used soon, the oldest first.
export const useSoon = state => state.store.lots.filter(b => b.qty > 0 && daysLeft(state, b) <= state.store.rules.soon).sort(soonest);
export const lotsOf = (state, id) => state.store.lots.filter(b => b.item === id && b.qty > 0).sort(soonest);
export const loose = (state, item) => tidy(item.stock - state.store.lots.filter(b => b.item === item.id).reduce((n, b) => n + b.qty, 0));
// Where the stock of an item is, in the order to use it: the first use-by date first, what has no date last. What is out of date is not in it. [{lot, qty}]
export const sources = (state, item) => [...lotsOf(state, item.id).filter(b => !expired(state, b)).map(b => ({lot: b.id, qty: b.qty})), {lot: null, qty: loose(state, item)}].filter(x => x.qty > 0);
// Which batches give n: [{lot, qty}]. It can give less than n if there is not enough.
export function plan(state, item, n) { const out = []; for (const s of sources(state, item)) { const q = tidy(Math.min(s.qty, n)); if (q > 0) out.push({lot: s.lot, qty: q}); n = tidy(n - q); } return out; }
export const shelves = state => [...new Set(state.store.items.filter(i => !i.off).map(i => i.shelf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', {numeric: true}));

let whole = null; // inside many(): the copy that all steps change
const edit = (state, fn) => { if (state === whole) { fn(state); return state; } const next = structuredClone(state); fn(next); return next; };
// Many steps as one: all of them, or none. fn gets a state that the functions here can change.
export function many(state, fn) { const next = structuredClone(state); whole = next; try { fn(next); } finally { whole = null; } return next; }
const good = (item, n, what = 'amount') => { if (!Number.isFinite(n) || n <= 0 || n > 9999) stop(`Give the ${what} of ${item.name}.`); if (Math.abs(n / item.step - Math.round(n / item.step)) > 1e-6) stop(`${item.name} goes in steps of ${amount(item, item.step)}.`); return tidy(n); };
const find = (state, id) => orderOf(state, id) ?? stop('This request is not here any more.');
const only = (o, ...states) => { if (!states.includes(o.state)) stop(`Request ${o.id} is ${STATES[o.state].toLowerCase()} now. Look at it again.`); };
const say = (state, o, by, what) => o.log.push({day: state.today, by, what});
function move(state, id, qty, by, why, order = null, lot = null) {
  const item = itemOf(state, id), b = lot && lotOf(state, lot), had = b ? b.qty : loose(state, item);
  if (tidy(had + qty) < 0) stop(b ? `Only ${amount(item, had)} of ${item.name} in ${lotName(b)}.` : `Only ${amount(item, had)} of ${item.name} on the shelf${had < item.stock ? ' without a batch' : ''}.`);
  if (b) b.qty = tidy(b.qty + qty); item.stock = tidy(item.stock + qty);
  if (qty) state.store.moves.push({id: last(state.store.moves), item: id, day: state.today, by, qty: tidy(qty), why, order, ...(b ? {lot: b.id} : {})});
}
// One cost for each line, always worked out again from what stays on the boat. So a line can never be on the job twice, and a return takes its part away.
function charge(state, o) {
  for (const l of o.lines) {
    const key = `${o.id}:${l.item}`, item = itemOf(state, l.item), n = kept(l), at = state.costs.findIndex(c => c.store === key);
    if (!n) { if (at >= 0) state.costs.splice(at, 1); continue; }
    const now = {name: `${item.name}, ${amount(item, n)}`, amount: cents(n * l.cost)}, batches = l.from.filter(f => f.lot && f.got > f.back).map(f => { const b = lotOf(state, f.lot); return {batch: b.batch, use: b.use}; });
    if (batches.length) now.batches = batches; else if (at >= 0) delete state.costs[at].batches;
    if (at >= 0) Object.assign(state.costs[at], now);
    else state.costs.push({id: last(state.costs), boat: o.boat, stage: o.stage, kind: 'material', from: 'Yard store', state: 'invoiced', day: state.today, due: null, store: key, ...now});
  }
}
export const lotName = b => b.batch ? `batch ${b.batch}` : `the batch for ${b.use}`;
const inDate = (state, item, lot) => { const b = lot && lotOf(state, lot); if (b && expired(state, b)) stop(`${item.name}, ${lotName(b)}: out of date. Somebody must check it first.`); };
const usable = (state, id) => { const i = itemOf(state, id) ?? stop('The store does not have this.'); if (i.off) stop(`${i.name} is not used any more.`); return i; };
// What a person gave for one line: a number (the app chooses the batches), or {batch id: amount}, with "" for loose. Gives [{lot, qty}].
const total = given => typeof given === 'object' && given ? tidy(Object.values(given).reduce((n, q) => n + (+q || 0), 0)) : +(given ?? 0);
const byLot = given => Object.entries(given).filter(([, q]) => +q).map(([lot, q]) => ({lot: lot ? +lot : null, qty: +q}));
const entry = (l, lot) => l.from.find(f => f.lot === lot) ?? (l.from.push({lot, out: 0, got: 0, back: 0}), l.from.at(-1));
const settle = o => { o.runner = null; o.state = o.lines.some(l => missing(l) > 0) ? 'waiting' : o.lines.some(l => l.got) ? 'done' : 'cancelled'; };

// The crew asks. lines: [{item, ask}]. need: the working day; now: they wait for it.
export function send(state, {boat, stage, crew, by, need = state.today, now = false, note = '', lines}) {
  return edit(state, s => {
    const b = s.boats.find(b => b.id === boat) ?? stop('Choose a boat.'); if (!b.stages.some(x => x.id === stage)) stop('Choose the work it is for.');
    if (!lines?.length) stop('Choose something first.');
    const sums = new Map(); for (const l of lines) { const item = usable(s, l.item); sums.set(l.item, (sums.get(l.item) ?? 0) + good(item, l.ask)); }
    const o = {id: last(s.store.orders), boat, stage, crew, day: s.today, need: Math.max(need, s.today), now: !!now, note: note.trim().slice(0, 300), state: 'waiting', runner: null, log: [], lines: [...sums].map(([item, ask]) => ({item, ask: tidy(ask), out: 0, got: 0, back: 0, no: 0, cost: null, from: []}))};
    say(s, o, by, 'Asked'); s.store.orders.push(o);
  });
}
export const pick = (state, id, by) => edit(state, s => { const o = find(s, id); only(o, 'waiting'); o.state = 'picking'; say(s, o, by, 'Began to pick'); });
// Picked: the amounts leave the shelf here. picked: {item id: amount} or {item id: {batch id: amount}}. rest: false = what is missing will not come.
export function ready(state, id, picked, by, rest = true) {
  return edit(state, s => {
    const o = find(s, id); only(o, 'picking'); let any = false;
    for (const l of o.lines) {
      const item = itemOf(s, l.item), n = total(picked[l.item]);
      if (n) {
        good(item, n); if (n > missing(l)) stop(`They asked for ${amount(item, missing(l))} of ${item.name}.`);
        const parts = typeof picked[l.item] === 'object' ? byLot(picked[l.item]) : plan(s, item, n); const old = stopped(s, item); if (tidy(parts.reduce((m, p) => m + p.qty, 0)) < n) stop(old ? `Only ${amount(item, usableStock(s, item))} of ${item.name} can be used. ${amount(item, old)} is out of date.` : `Only ${amount(item, item.stock)} of ${item.name} on the shelf.`);
        for (const p of parts) inDate(s, item, p.lot);
        for (const p of parts) { good(item, p.qty); move(s, l.item, -p.qty, by, 'Picked', o.id, p.lot); entry(l, p.lot).out = tidy(entry(l, p.lot).out + p.qty); }
        l.out = tidy(l.out + n); l.cost ??= item.cost; any = true;
      }
      if (!rest) l.no = tidy(l.no + missing(l));
    }
    if (!any) stop('Nothing is picked. Give an amount, or cancel the request.');
    o.state = 'ready'; say(s, o, by, o.lines.some(l => missing(l)) ? 'Ready, a part comes later' : 'Ready');
  });
}
export const take = (state, id, runner) => edit(state, s => { const o = find(s, id); only(o, 'ready'); for (const l of o.lines) for (const f of l.from) if (f.out) inDate(s, itemOf(s, l.item), f.lot); o.state = 'out'; o.runner = runner; say(s, o, runner, 'Took it'); });
// Delivered. given: {item id: amount} if it is less than the runner has; the others go back on the shelf and stay on the request.
export function deliver(state, id, runner, given = null) {
  return edit(state, s => {
    const o = find(s, id); only(o, 'out'); if (o.runner !== runner) stop(`${o.runner} has this request.`);
    let any = false;
    for (const l of o.lines) {
      const item = itemOf(s, l.item), g = given?.[l.item], n = given ? total(g) : l.out; if (!l.out) continue;
      if (n) { good(item, n); any = true; } if (n > l.out) stop(`You have ${amount(item, l.out)} of ${item.name}.`);
      let rest = n; const by = typeof g === 'object' && g ? Object.fromEntries(byLot(g).map(p => [p.lot ?? '', p.qty])) : null;
      for (const f of l.from.filter(f => f.out)) {
        const q = by ? by[f.lot ?? ''] ?? 0 : tidy(Math.min(f.out, rest)); if (q > f.out || q < 0) stop(`You have ${amount(item, f.out)} of ${item.name} from that batch.`); rest = tidy(rest - q);
        if (q < f.out) move(s, l.item, f.out - q, runner, 'Not delivered', o.id, f.lot);
        f.got = tidy(f.got + q); f.out = 0;
      }
      if (rest) stop(`You do not have that batch of ${item.name}.`);
      l.got = tidy(l.got + n); l.out = 0;
    }
    if (!any) stop('Give an amount, or choose "Could not deliver".');
    charge(s, o); settle(o); say(s, o, runner, o.state === 'done' ? 'Delivered' : 'Delivered a part');
  });
}
export const undelivered = (state, id, runner) => edit(state, s => { const o = find(s, id); only(o, 'out'); if (o.runner !== runner) stop(`${o.runner} has this request.`); o.state = 'ready'; o.runner = null; say(s, o, runner, 'Could not deliver'); });
// Cancel what is not delivered yet. Things that are picked go back on the shelf. What is delivered stays delivered, with its cost.
export function cancel(state, id, by) {
  return edit(state, s => {
    const o = find(s, id); only(o, 'waiting', 'picking', 'ready');
    for (const l of o.lines) { for (const f of l.from) { if (f.out) move(s, l.item, f.out, by, 'Cancelled', o.id, f.lot); f.out = 0; } l.out = 0; l.no = tidy(l.no + missing(l)); }
    settle(o); say(s, o, by, o.state === 'done' ? 'Cancelled the rest' : 'Cancelled');
  });
}
// Things come back from the boat, in good order: on the shelf, and off the job.
// lot: from which batch; without it, the last one that was brought.
export function takeBack(state, id, item, n, by, lot) {
  return edit(state, s => {
    const o = find(s, id), l = o.lines.find(l => l.item === item) ?? stop('This was not on the request.'), it = itemOf(s, item);
    good(it, n); if (n > kept(l)) stop(`Only ${amount(it, kept(l))} of ${it.name} is on the boat.`);
    let rest = n; const list = lot === undefined ? l.from.toReversed() : l.from.filter(f => f.lot === lot);
    for (const f of list) { const q = tidy(Math.min(rest, f.got - f.back)); if (q <= 0) continue; f.back = tidy(f.back + q); move(s, item, q, by, 'Returned', o.id, f.lot); rest = tidy(rest - q); }
    if (rest) stop(`Only ${amount(it, n - rest)} of that batch is on the boat.`); l.back = tidy(l.back + n); charge(s, o); say(s, o, by, `Took back ${amount(it, n)} of ${it.name}`);
  });
}
// Goods from a supplier. A new price counts for things that are picked from now on.
const okDate = t => /^20\d\d-\d\d-\d\d$/.test(t) && !Number.isNaN(Date.parse(t));
export function receive(state, id, n, by, cost = null, from = '', {batch = '', use = null, buy = null} = {}, why = 'Received') {
  return edit(state, s => {
    const item = usable(s, id); good(item, n); if (cost !== null && !(cost >= 0 && cost <= 1e5)) stop('Give a price.');
    batch = batch.trim().slice(0, 40); use ||= null; if (use && !okDate(use)) stop('Give the use-by date.'); if (item.dated && !use) stop(`${item.name} needs a use-by date.`);
    let lot = null;
    if (batch || use) { let b = s.store.lots.find(b => b.item === id && b.use === use && b.batch.toLowerCase() === batch.toLowerCase()); if (!b) s.store.lots.push(b = {id: last(s.store.lots), item: id, batch, use, qty: 0, day: s.today}); lot = b.id; }
    const order = buy ? s.store.buys.find(b => b.id === +buy) : null, line = order?.lines.find(l => l.item === id); if (buy && (order?.state !== 'open' || !line)) stop('This order does not wait for it any more.'); if (order && !from.trim()) from = order.supplier;
    move(s, id, n, by, from.trim() ? `Received from ${from.trim().slice(0, 60)}` : why, null, lot); if (cost !== null) item.cost = cents(cost); if (from.trim()) item.supplier = from.trim().slice(0, 60);
    if (order) { s.store.moves.at(-1).buy = order.id; line.got = tidy(line.got + n); if (!order.lines.some(toCome)) order.state = 'done'; }
  });
}
// A delivery that was typed wrong goes off the shelf again. Both changes stay in the history.
export const wasReceived = m => m.qty > 0 && !m.undone && /^Received/.test(m.why);
export const undo = (state, id, by) => edit(state, s => { const m = s.store.moves.find(m => m.id === +id); if (!m || !wasReceived(m)) stop('This cannot be undone.'); move(s, m.item, -m.qty, by, 'Wrong entry', null, m.lot ?? null); m.undone = true; const b = m.buy && s.store.buys.find(b => b.id === m.buy), l = b?.lines.find(l => l.item === m.item); if (l) { l.got = tidy(l.got - m.qty); if (b.state === 'done' && toCome(l)) b.state = 'open'; } });
// lot: which batch, null = loose. Without it: the whole stock, and only if the app can know where the difference is.
export function correct(state, id, n, why, by, lot) {
  return edit(state, s => {
    const item = itemOf(s, id) ?? stop('The store does not have this.'), b = lot ? lotOf(s, lot) ?? stop('This batch is not here any more.') : null; if (!Number.isFinite(n) || n < 0 || n > 99999) stop('Give what is on the shelf now.'); if (!why?.trim()) stop('Give a reason.');
    if (lot === undefined && lotsOf(s, id).length) stop('Say which batch.'); const now = b ? b.qty : lot === null ? loose(s, item) : item.stock;
    if (tidy(n) === now) stop(`${item.name} is already ${amount(item, now)}.`); move(s, id, n - now, by, why.trim().slice(0, 120), null, b?.id ?? null);
  });
}
// A batch that is out of date, or nearly: a person checked it, says until when it is good, and why. It stays in the history.
export const okLot = (state, id, until, why, by) => edit(state, s => {
  const b = lotOf(s, id) ?? stop('This batch is not here any more.'); if (!b.qty) stop('Nothing is left of this batch.'); if (!okDate(until ?? '') || until < todayOf(s)) stop('Give a new date, from today.'); if (!why?.trim()) stop('Say why it is OK.');
  b.ok = {until, day: s.today, by, why: why.trim().slice(0, 120)}; s.store.moves.push({id: last(s.store.moves), item: b.item, day: s.today, by, qty: 0, why: `Checked, good until ${until}: ${b.ok.why}`, order: null, lot: b.id});
});
// Which jobs got a batch: [{order, qty}]
export const wentTo = (state, id) => state.store.orders.flatMap(o => o.lines.flatMap(l => l.from.filter(f => f.lot === id && f.got > f.back).map(f => ({order: o, qty: tidy(f.got - f.back)}))));
// Count a shelf. The person does not see what the app expects until the end. Nothing changes before saveCount.
const spot = (item, lot) => `${item}|${lot ?? ''}`, atSpot = key => { const [item, lot] = key.split('|'); return {item, lot: lot ? +lot : null}; };
const has = (state, key) => { const {item, lot} = atSpot(key); return lot ? lotOf(state, lot)?.qty ?? 0 : loose(state, itemOf(state, item)); };
export function startCount(state, shelf, by) {
  return edit(state, s => { if (s.store.count) stop(`Shelf ${s.store.count.shelf} is being counted. Save it or stop it first.`); const real = shelves(s).find(x => x.toLowerCase() === String(shelf).trim().toLowerCase()) ?? stop('There is no such shelf.'); s.store.count = {shelf: real, by, day: s.today, lines: {}}; });
}
export const stopCount = state => edit(state, s => { s.store.count = null; });
// Everything that belongs on the shelf, one row for each batch: [{key, item, lot, n}]. n is undefined if nobody counted it yet.
export function countRows(state) {
  const c = state.store.count; if (!c) return [];
  return state.store.items.filter(i => !i.off && i.shelf === c.shelf || Object.keys(c.lines).some(k => atSpot(k).item === i.id)).flatMap(i => { const lots = lotsOf(state, i.id).map(b => b.id), l = loose(state, i) > 0 || !lots.length || spot(i.id, null) in c.lines ? [...lots, null] : lots; return l.map(lot => ({key: spot(i.id, lot), item: i, lot, n: c.lines[spot(i.id, lot)]?.n})); });
}
export function setCount(state, key, n, more = false) {
  return edit(state, s => {
    const c = s.store.count ?? stop('Nobody counts now.'), item = itemOf(s, atSpot(key).item) ?? stop('The store does not have this.'); if (n === null) { delete c.lines[key]; return; }
    if (more) n = tidy((c.lines[key]?.n ?? 0) + n); if (n !== 0) good(item, n); c.lines[key] = {n, was: more && c.lines[key] ? c.lines[key].was : has(s, key)};
  });
}
export const differences = state => countRows(state).filter(r => r.n !== undefined).map(r => { const was = state.store.count.lines[r.key].was; return {...r, was, diff: tidy(r.n - was)}; });
// What went off the shelf after somebody counted it still counts: only the difference is corrected.
export const saveCount = (state, by) => edit(state, s => {
  const c = s.store.count ?? stop('Nobody counts now.'), list = differences(s); if (!list.length) stop('Count something first.');
  for (const r of list) if (r.diff) move(s, r.item.id, r.diff, by, `Counted, shelf ${c.shelf}`, null, r.lot); s.store.counted[c.shelf] = {day: s.today, by}; s.store.count = null;
});
// Orders to suppliers. The app sends nothing. It knows what comes, and when, and tells the crews.
export const toCome = l => Math.max(0, tidy(l.ask - l.got - l.no));
export const openBuys = state => state.store.buys.filter(b => b.state === 'open').sort((a, b) => a.due - b.due || a.id - b.id);
export const comes = (state, id) => { for (const buy of openBuys(state)) { const l = buy.lines.find(l => l.item === id); if (l && toCome(l)) return {buy, n: toCome(l)}; } return null; }; // the first one that comes
export const onOrder = (state, id) => tidy(openBuys(state).reduce((n, b) => n + b.lines.filter(l => l.item === id).reduce((m, l) => m + toCome(l), 0), 0));
export const suppliers = state => [...new Set([...state.store.items.map(i => i.supplier), ...state.store.buys.map(b => b.supplier)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
// Whole packs: the biggest pack that is not more than what is needed, as often as needed.
export const packFor = (item, n) => { const sizes = item.codes.map(c => c.size).filter(Boolean).sort((a, b) => b - a), p = sizes.find(x => x <= n) ?? sizes.at(-1) ?? item.step; return tidy(Math.min(9999, Math.ceil(tidy(n / p)) * p)); };
// What to order: things that run low, also with what is on order. Enough to come to two times the low limit.
export const suggest = state => state.store.items.filter(i => !i.off && tidy(free(state, i) + onOrder(state, i.id)) <= i.low).map(i => ({item: i, ask: packFor(i, Math.max(i.step, tidy(i.low * 2 - free(state, i) - onOrder(state, i.id))))}));
export function buy(state, {supplier, due, note = '', lines}, by) {
  return edit(state, s => {
    supplier = supplier?.trim().slice(0, 60); if (!supplier) stop('Who is the supplier?'); if (!Number.isInteger(due) || due < s.today) stop('Give the day it comes, from today.'); if (!lines?.length) stop('Choose something first.');
    const list = lines.map(l => { const i = usable(s, l.item); good(i, l.ask); return {item: i.id, ask: tidy(l.ask), got: 0, no: 0, cost: i.cost}; }); if (new Set(list.map(l => l.item)).size < list.length) stop('The same thing is in the list two times.');
    for (const l of list) itemOf(s, l.item).supplier ??= supplier; s.store.buys.push({id: last(s.store.buys), supplier, day: s.today, due, by, note: note.trim().slice(0, 200), state: 'open', lines: list});
  });
}
const openBuy = (s, id) => s.store.buys.find(b => b.id === +id && b.state === 'open') ?? stop('This order is closed.');
export const setDue = (state, id, due) => edit(state, s => { const b = openBuy(s, id); if (!Number.isInteger(due) || due < s.today) stop('Give a day from today.'); b.due = due; });
export const closeBuy = (state, id) => edit(state, s => { const b = openBuy(s, id); for (const l of b.lines) l.no = tidy(l.no + toCome(l)); b.state = b.lines.some(l => l.got) ? 'done' : 'cancelled'; });
export const buyText = (state, b, yard = '') => [`Order ${b.id}${yard ? ` from ${yard}` : ''}`, `To: ${b.supplier}`, `Please deliver on: ${dateOf(b.due).toLocaleDateString('en-NZ', {timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}`, '', ...b.lines.map(l => { const i = itemOf(state, l.item), n = toCome(l) || l.ask, c = i.codes.filter(c => c.size && Math.abs(n / c.size - Math.round(n / c.size)) < 1e-6).sort((a, b) => b.size - a.size)[0]; return `- ${i.name}: ${amount(i, n)}${c && c.size !== 1 ? ` (${Math.round(n / c.size)} x ${amount(i, c.size)}, code ${c.code})` : c ? ` (code ${c.code})` : ''}`; }), ...(b.note ? ['', b.note] : [])].join('\n');
// Change what a thing is called and where it is. Its unit is fixed after the first change of stock, because the old numbers would be wrong.
export const groups = (state, first = []) => [...new Set([...first, ...state.store.items.map(i => i.group)])].filter(Boolean);
export const unitFixed = (state, id) => state.store.moves.some(m => m.item === id) || state.store.orders.some(o => o.lines.some(l => l.item === id));
export function change(state, id, {name, group, shelf, unit, words, dated}) {
  return edit(state, s => {
    const i = itemOf(s, id) ?? stop('The store does not have this.'); name = name.trim().slice(0, 60); if (!plain(name)) stop('Give it a name.'); if (s.store.items.some(x => x !== i && plain(x.name) === plain(name))) stop('Another thing has this name.');
    if (unit && unit !== i.unit) { if (unitFixed(s, id)) stop('The unit cannot change now. Make a new thing, and stop using this one.'); i.unit = unit; i.step = stepOf(unit); }
    Object.assign(i, {name, group: group.trim().slice(0, 30) || i.group, shelf: shelf.trim().slice(0, 12).toUpperCase(), words: (words ?? i.words).trim().slice(0, 120), dated: !!dated});
  });
}
// A thing that the yard does not use any more. Its history and its costs stay.
export function retire(state, id, off = true) {
  return edit(state, s => {
    const i = itemOf(s, id) ?? stop('The store does not have this.'); if (off) { const o = s.store.orders.find(o => isOpen(o) && o.lines.some(l => l.item === id && (missing(l) || l.out))); if (o) stop(`Request ${o.id} still needs it.`); const b = openBuys(s).find(b => b.lines.some(l => l.item === id && toCome(l))); if (b) stop(`It is on order ${b.id} from ${b.supplier}.`); if (i.stock) stop(`${amount(i, i.stock)} is still on the shelf. Correct the count to 0 first.`); }
    i.off = off;
  });
}
const stepOf = unit => ['L', 'kg'].includes(unit) ? .5 : 1;
export const setShelf = (state, id, shelf) => edit(state, s => { itemOf(s, id).shelf = shelf.trim().slice(0, 12).toUpperCase(); });
export const setLow = (state, id, low) => edit(state, s => { if (!(low >= 0 && low <= 9999)) stop('Give a number from 0.'); itemOf(s, id).low = tidy(low); });
// A barcode for a thing. One thing can have many, each with its own pack size. One code is never on two things.
function link(state, item, {code, size = null, note = ''}) {
  code = tidyCode(code); if (code.length < 3) stop('Scan or type the code.'); if (code.length > 100) stop('This code is too long.');
  if (ours(code)) stop('This is a label that Yardwright made. It works already.');
  const had = look(state, code); if (had.kind === 'thing') stop(had.item.id === item.id ? 'This code is on this thing already.' : `This code is on ${had.item.name}.`);
  if (size !== null) size = good(item, size, 'pack size');
  item.codes.push({code, size, note: note.trim().slice(0, 40)});
}
export const addCode = (state, id, code) => edit(state, s => link(s, itemOf(s, id) ?? stop('The store does not have this.'), code));
export const dropCode = (state, id, code) => edit(state, s => { const i = itemOf(s, id) ?? stop('The store does not have this.'); i.codes = i.codes.filter(c => c.code !== code); });
export function addItem(state, {name, group, unit, shelf = '', cost = 0, low = 0, stock = 0, codes = [], dated = false}, by) {
  return edit(state, s => {
    name = name.trim(); if (!name) stop('Give it a name.'); if (s.store.items.some(i => plain(i.name) === plain(name))) stop('The store has this already.');
    if (![cost, low, stock].every(n => Number.isFinite(n) && n >= 0)) stop('Give numbers from 0.');
    const id = 'n' + (Math.max(0, ...s.store.items.map(i => +(/^n(\d+)$/.exec(i.id)?.[1] ?? 0))) + 1); s.store.items.push({id, name, group, unit, step: stepOf(unit), shelf: shelf.trim().toUpperCase(), stock: 0, low: tidy(low), cost: cents(cost), words: '', crews: [], codes: [], dated: !!dated}); for (const c of codes) link(s, itemOf(s, id), c); move(s, id, stock, by, 'New in the store');
  });
}

/* Search that forgives spelling: every word that is typed must be near a word of the item. */
export const plain = memo(t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[äöü]/g, c => LATIN[c]).replace(/[^a-z0-9]+/g, ' ').trim());
function steps(a, b) { // letters to add, remove, change or swap
  const d = Array.from({length: a.length + 1}, (_, i) => [i]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
function near(typed, word) { // 0 = the same, higher = further away, Infinity = no
  if (word === typed) return 0; if (word.startsWith(typed)) return .2; if (typed.length > 2 && word.includes(typed)) return .5;
  const most = /\d/.test(typed) || typed.length < 4 ? 0 : typed.length < 7 ? 1 : 2; if (!most) return Infinity;
  const n = Math.min(steps(typed, word), ...[-1, 0, 1].map(k => typed.length + k < word.length ? steps(typed, word.slice(0, typed.length + k)) + .3 : Infinity)); return n <= most + .3 ? n + 1 : Infinity;
}
export function search(items, text) {
  const typed = plain(text).split(' ').filter(Boolean); if (!typed.length) return [...items];
  const score = item => { const name = plain(item.name).split(' '), all = [...name, ...plain(`${item.words} ${item.group}`).split(' ').filter(Boolean)], of = list => list.reduce((n, t) => n + Math.min(...name.map(w => near(t, w)), ...all.map(w => near(t, w) + .4)), 0); return Math.min(of(typed), typed.length > 1 ? of([typed.join('')]) + .5 : Infinity); }; // "sand paper" is also "sandpaper"
  return items.map(i => [i, score(i)]).filter(x => x[1] < Infinity).sort((a, b) => a[1] - b[1] || a[0].name.localeCompare(b[0].name)).map(x => x[0]);
}
