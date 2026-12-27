// Run: node yard-model/store.test.mjs
import assert from 'node:assert/strict';
import {demo} from './demo.js';
import {newStore} from './demo-store.js';
import * as St from './store.js';
import * as C from './cost.js';
const sums = s => { for (const i of s.store.items) { const n = s.store.moves.filter(m => m.item === i.id).reduce((n, m) => n + m.qty, 0); assert.ok(Math.abs(n - i.stock) < 1e-6, `${i.name}: the history gives ${n}, the shelf has ${i.stock}`); assert.ok(i.stock >= 0); assert.ok(St.loose(s, i) >= 0, `${i.name}: the batches hold more than the shelf`); }
  for (const b of s.store.lots) { const n = s.store.moves.filter(m => m.lot === b.id).reduce((n, m) => n + m.qty, 0); assert.ok(Math.abs(n - b.qty) < 1e-6 && b.qty >= 0, `batch ${b.batch}: ${n}, ${b.qty}`); }
  for (const o of s.store.orders) for (const l of o.lines) for (const k of ['out', 'got', 'back']) assert.ok(Math.abs(l.from.reduce((n, f) => n + f[k], 0) - l[k]) < 1e-6, `request ${o.id}: ${k}`); };
const fromStore = s => s.costs.filter(c => c.store), no = (fn, words) => assert.throws(fn, words);
const S = demo(); sums(S);
assert.equal(new Set(fromStore(S).map(c => c.store)).size, fromStore(S).length, 'one cost for each line');
for (const o of S.store.orders) for (const l of o.lines) { const c = S.costs.find(c => c.store === `${o.id}:${l.item}`); assert.equal(c?.amount ?? 0, Math.round(St.kept(l) * (l.cost ?? 0) * 100) / 100); if (c) assert.deepEqual([c.boat, c.stage, c.kind, c.state], [o.boat, o.stage, 'material', 'invoiced']); assert.ok(St.missing(l) >= 0); }

// By hand: a small yard with one boat that is paid by the hour.
const yard = () => ({today: 10, money: {markup: 20, terms: 10}, lifts: [], crews: [{id: 'c', name: 'Crew', cost: 50, price: 100}], extras: [], time: [], costs: [], bills: [], boats: [{id: 'b', name: 'B', length: 10, pay: 'hours', stages: [{id: 's', name: 'S', crew: 'c', start: 0, days: 1, people: 1, done: 1, budget: {hours: 0, material: 0, outside: 0, price: 0}, tasks: []}]}],
  store: {people: {}, orders: [], lots: [], moves: [{id: 1, item: 'x', qty: 10}, {id: 2, item: 'y', qty: 4}], items: [{id: 'x', name: 'Paint', unit: 'L', step: .5, stock: 10, low: 3, cost: 20, words: '', group: ''}, {id: 'y', name: 'Tape', unit: 'roll', step: 1, stock: 4, low: 1, cost: 5, words: '', group: ''}]}});
const ask = (s, lines, more) => St.send(s, {boat: 'b', stage: 's', crew: 'c', by: 'Crew', lines, ...more}), x = s => St.itemOf(s, 'x').stock, o = s => s.store.orders.at(-1), job = s => C.job(s, s.boats[0]);
let s = yard(); const old = structuredClone(s);
s = ask(s, [{item: 'x', ask: 2}, {item: 'x', ask: 1.5}, {item: 'y', ask: 2}]); assert.deepEqual(old, yard(), 'the old state does not change');
assert.equal(o(s).lines.length, 2, 'the same thing twice is one line'); assert.deepEqual([x(s), St.free(s, St.itemOf(s, 'x')), fromStore(s).length], [10, 6.5, 0], 'asking takes nothing from the shelf and costs nothing');
no(() => St.ready(s, 1, {x: 1}, 'K'), /waiting now/); no(() => St.take(s, 1, 'R'), /waiting now/); no(() => St.deliver(s, 1, 'R'), /waiting now/);
s = St.pick(s, 1, 'K'); no(() => St.pick(s, 1, 'K'), /being picked now/); no(() => St.ready(s, 1, {}, 'K'), /Nothing is picked/); no(() => St.ready(s, 1, {x: 4}, 'K'), /asked for 3.5 L/); no(() => St.ready(s, 1, {x: -1}, 'K'), /Give the amount/);
s = St.ready(s, 1, {x: 3.5, y: 2}, 'K'); assert.deepEqual([x(s), fromStore(s).length], [6.5, 0], 'picked: off the shelf, not on the job yet');
s = St.take(s, 1, 'R'); no(() => St.deliver(s, 1, 'Other'), /R has this/); no(() => St.cancel(s, 1, 'K'), /on its way now/);
s = St.deliver(s, 1, 'R'); assert.deepEqual([o(s).state, fromStore(s).map(c => c.amount), job(s).spent, job(s).ready], ['done', [70, 10], 80, 96], 'delivered: on the right job, with the markup on the bill');
no(() => St.deliver(s, 1, 'R'), /delivered now/); assert.equal(fromStore(s).length, 2); sums(s);
// A bill, then a return, then a late delivery. Nothing is billed twice.
s.bills.push({id: 1, boat: 'b', day: 10, state: 'sent', items: [{row: 's', amount: job(s).ready}]}); assert.equal(job(s).ready, 0);
let r = St.takeBack(s, 1, 'x', 1.5, 'K'); assert.deepEqual([x(r), fromStore(r)[0].amount, job(r).spent, job(r).ready, job(r).credit], [8, 40, 50, 0, 36], 'a return goes on the shelf and off the job; the owner paid too much'); sums(r);
no(() => St.takeBack(r, 1, 'x', 2.5, 'K'), /Only 2 L/);
let q = r; q = ask(q, [{item: 'x', ask: 3}]); q = St.pick(q, 2, 'K'); q = St.ready(q, 2, {x: 3}, 'K'); q = St.take(q, 2, 'R'); q = St.deliver(q, 2, 'R'); assert.deepEqual([job(q).ready, job(q).credit], [36, 0], '60 x 1.2 for the new paint, less 36 that was paid too much');
r = St.takeBack(St.takeBack(r, 1, 'x', 2, 'K'), 1, 'y', 2, 'K'); assert.deepEqual([fromStore(r).length, job(r).spent], [0, 0], 'all came back: no cost is left');
// Not enough on the shelf: a part now, the rest later or never.
s = ask(yard(), [{item: 'x', ask: 14}]); assert.ok(St.isLow(s, St.itemOf(s, 'x'))); s = St.pick(s, 1, 'K'); no(() => St.ready(s, 1, {x: 14}, 'K'), /Only 10 L/);
let part = St.deliver(St.take(St.ready(s, 1, {x: 10}, 'K'), 1, 'R'), 1, 'R'); assert.deepEqual([o(part).state, St.missing(o(part).lines[0]), fromStore(part)[0].amount], ['waiting', 4, 200], 'the rest waits');
part = St.receive(part, 'x', 6, 'K', 30, 'Supplier'); part = St.deliver(St.take(St.ready(St.pick(part, 1, 'K'), 1, {x: 4}, 'K'), 1, 'R'), 1, 'R'); assert.deepEqual([o(part).state, x(part), fromStore(part).length, fromStore(part)[0].amount], ['done', 2, 1, 280], 'two deliveries are one cost, at the price of the first'); sums(part);
let never = St.deliver(St.take(St.ready(s, 1, {x: 10}, 'K', false), 1, 'R'), 1, 'R'); assert.deepEqual([o(never).state, St.wanted(never, 'x')], ['done', 0], 'the rest will not come');
// The runner has less than the list says, or cannot deliver.
s = St.take(St.ready(St.pick(ask(yard(), [{item: 'x', ask: 4}, {item: 'y', ask: 1}]), 1, 'K'), 1, {x: 4, y: 1}, 'K'), 1, 'R'); no(() => St.deliver(s, 1, 'R', {x: 5}), /You have 4 L/); no(() => St.deliver(s, 1, 'R', {}), /Give an amount/);
let less = St.deliver(s, 1, 'R', {x: 3, y: 1}); assert.deepEqual([x(less), o(less).state, St.missing(o(less).lines[0]), fromStore(less).map(c => c.amount)], [7, 'waiting', 1, [60, 5]]); sums(less);
less = St.cancel(less, 1, 'K'); assert.deepEqual([o(less).state, fromStore(less).length, x(less)], ['done', 2, 7], 'what is delivered stays');
let home = St.undelivered(s, 1, 'R'); assert.deepEqual([o(home).state, o(home).runner, x(home)], ['ready', null, 6]); home = St.cancel(home, 1, 'K'); assert.deepEqual([o(home).state, x(home), fromStore(home).length], ['cancelled', 10, 0], 'cancelled: all is on the shelf again'); sums(home); no(() => St.cancel(home, 1, 'K'), /cancelled now/);
// Corrections, new things, and what is refused.
s = St.correct(yard(), 'x', 7, 'Broken or spilled', 'K'); assert.deepEqual([x(s), s.store.moves.at(-1).qty, s.store.moves.at(-1).by], [7, -3, 'K']); no(() => St.correct(s, 'x', 5, ' ', 'K'), /reason/); no(() => St.correct(s, 'x', -1, 'Counted', 'K'), /on the shelf now/); no(() => St.correct(s, 'x', 7, 'Counted', 'K'), /already/);
s = St.addItem(s, {name: 'Rope', group: 'Tools', unit: 'metre', cost: 2, low: 5, stock: 8}, 'K'); sums(s); no(() => St.addItem(s, {name: ' rope ', group: '', unit: 'L'}, 'K'), /already/);
for (const bad of [0, -1, NaN, Infinity, 1.3, 1e5]) no(() => ask(yard(), [{item: 'x', ask: bad}]), /Paint/);
no(() => ask(yard(), []), /Choose something/); no(() => ask(yard(), [{item: 'zz', ask: 1}]), /does not have/); no(() => ask(yard(), [{item: 'x', ask: 1}], {stage: 'none'}), /work/); no(() => St.pick(yard(), 99, 'K'), /not here/);
// The order of the queue: late, then now, then by day.
s = ask(yard(), [{item: 'y', ask: 1}], {need: 12}); s = ask(s, [{item: 'y', ask: 1}], {now: true}); s = ask(s, [{item: 'y', ask: 1}]); s.store.orders[2].need = 9; assert.deepEqual(St.queue(s).map(o => o.id), [3, 2, 1]); assert.ok(St.isLate(s, s.store.orders[2]));
// Batches: the first use-by date goes first, what has no date goes last, and each part goes back to its own batch.
s = St.receive(yard(), 'x', 5, 'K', null, '', {batch: 'NEW', use: '2028-06-30'}); s = St.receive(s, 'x', 4, 'K', null, '', {batch: 'OLD', use: '2027-03-31'}); s = St.receive(s, 'x', 1, 'K', null, 'Oak', {batch: 'old', use: '2027-03-31'}); sums(s);
assert.deepEqual([x(s), St.loose(s, St.itemOf(s, 'x')), St.lotsOf(s, 'x').map(b => [b.batch, b.qty])], [20, 10, [['OLD', 5], ['NEW', 5]]], 'the same batch twice is one batch');
s = St.ready(St.pick(ask(s, [{item: 'x', ask: 12}]), 1, 'K'), 1, {x: 12}, 'K'); sums(s); const [OLD, NEW] = s.store.lots.map(b => b.batch === 'OLD' ? b.id : b.id).toReversed(); assert.deepEqual(o(s).lines[0].from.map(f => [f.lot, f.out]), [[OLD, 5], [NEW, 5], [null, 2]]);
less = St.deliver(St.take(s, 1, 'R'), 1, 'R', {x: {[OLD]: 5, [NEW]: 1}}); sums(less); assert.deepEqual([St.lotOf(less, OLD).qty, St.lotOf(less, NEW).qty, x(less), fromStore(less)[0].amount], [0, 4, 14, 120]);
less = St.takeBack(less, 1, 'x', 2, 'K', OLD); sums(less); assert.equal(St.lotOf(less, OLD).qty, 2); no(() => St.takeBack(less, 1, 'x', 2, 'K', NEW), /Only 1 L of that batch/); less = St.takeBack(less, 1, 'x', 4, 'K'); sums(less); assert.equal(fromStore(less).length, 0);
home = St.cancel(s, 1, 'K'); sums(home); assert.deepEqual(home.store.lots.map(b => b.qty), [5, 5]);
let own = St.pick(ask(St.receive(yard(), 'x', 5, 'K', null, '', {batch: 'A', use: '2028-01-31'}), [{item: 'x', ask: 6}]), 1, 'K'); no(() => St.ready(own, 1, {x: {1: 5.5}}, 'K'), /in batch A/); no(() => St.ready(own, 1, {x: {1: 3, '': 4}}, 'K'), /asked for 6/); own = St.ready(own, 1, {x: {1: 2, '': 4}}, 'K'); sums(own); assert.equal(St.lotOf(own, 1).qty, 3, 'the storekeeper chose the batches');
no(() => St.correct(own, 'x', 3, 'Counted', 'K'), /which batch/); own = St.correct(own, 'x', 1, 'Broken or spilled', 'K', 1); sums(own); own = St.correct(own, 'x', 9, 'Counted', 'K', null); sums(own); assert.equal(x(own), 10);
no(() => St.receive(yard(), 'x', 1, 'K', null, '', {use: '2028-02-31x'}), /use-by date/); no(() => St.receive(St.change(yard(), 'x', {name: 'Paint', group: 'P', shelf: '', dated: true}), 'x', 1, 'K'), /needs a use-by date/);
// Out of date: nobody can take it until a person checks it and says why. Today is 8 February 2027.
s = St.upgrade(yard().store) && yard(); St.upgrade(s.store); assert.equal(St.todayOf(s), '2027-02-08'); s = St.correct(s, 'x', 0, 'Counted', 'K'); s = St.receive(s, 'x', 6, 'K', null, '', {batch: 'GONE', use: '2027-02-07'}); s = St.receive(s, 'x', 3, 'K', null, '', {batch: 'LAST', use: '2027-02-08'}); s = St.receive(s, 'x', 5, 'K', null, '', {batch: 'FAR', use: '2028-02-08'});
const X = s => St.itemOf(s, 'x'); assert.deepEqual([St.stopped(s, X(s)), St.usableStock(s, X(s)), St.free(s, X(s)), St.useSoon(s).map(b => b.batch)], [6, 8, 8, ['GONE', 'LAST']], 'the use-by day itself is still good');
s = St.pick(ask(s, [{item: 'x', ask: 10}]), 1, 'K'); no(() => St.ready(s, 1, {x: 10}, 'K'), /Only 8 L of Paint can be used. 6 L is out of date/); no(() => St.ready(s, 1, {x: {1: 2}}, 'K'), /batch GONE: out of date/); let part3 = St.ready(s, 1, {x: 4}, 'K'); assert.deepEqual(o(part3).lines[0].from.map(f => [f.lot, f.out]), [[2, 3], [3, 1]]);
no(() => St.okLot(s, 1, '2027-02-01', 'Fine', 'K'), /new date/); no(() => St.okLot(s, 1, '2027-06-30', ' ', 'K'), /why/); let okay = St.okLot(s, 1, '2027-06-30', 'The maker tested it', 'K'); sums(okay); assert.deepEqual([St.stopped(okay, X(okay)), St.lotOf(okay, 1).use, okay.store.moves.at(-1).why, okay.store.moves.at(-1).qty], [0, '2027-02-07', 'Checked, good until 2027-06-30: The maker tested it', 0]);
okay = St.ready(okay, 1, {x: 10}, 'K'); assert.deepEqual(o(okay).lines[0].from.map(f => [f.lot, f.out]), [[2, 3], [1, 6], [3, 1]], 'the new date gives the new place in the row');
okay = St.deliver(St.take(okay, 1, 'R'), 1, 'R', {x: {1: 6, 2: 0, 3: 1}}); sums(okay); assert.deepEqual(fromStore(okay)[0].batches, [{batch: 'GONE', use: '2027-02-07'}, {batch: 'FAR', use: '2028-02-08'}], 'the batches are on the job'); assert.deepEqual(St.wentTo(okay, 1).map(w => [w.order.id, w.qty]), [[1, 6]]);
okay = St.takeBack(okay, 1, 'x', 6, 'K', 1); assert.deepEqual([fromStore(okay)[0].batches.length, St.wentTo(okay, 1).length], [1, 0]);
const waits = structuredClone(part3); waits.today++; no(() => St.take(waits, 1, 'R'), /batch LAST: out of date/); assert.equal(o(St.cancel(waits, 1, 'K')).state, 'cancelled');
const thrown = St.correct(s, 'x', 0, 'Too old', 'K', 1); sums(thrown); assert.equal(St.useSoon(thrown).length, 1);
const D = demo(), hard = St.itemOf(D, 'p8'); assert.ok(St.stopped(D, hard) > 0 && St.stopped(D, St.itemOf(D, 'p2')) === 0, 'in the demo: the hardener is out of date, its paint is not');
// Count a shelf: hidden numbers, differences first, then one correction for each difference.
const sh = () => { const t = yard(); for (const i of t.store.items) i.shelf = 'A1'; St.upgrade(t.store); return t; };
s = St.receive(sh(), 'x', 5, 'K', null, '', {batch: 'B1', use: '2028-01-31'}); no(() => St.startCount(s, 'Z9', 'K'), /no such shelf/); s = St.startCount(s, 'a1', 'K'); no(() => St.startCount(s, 'A1', 'K'), /being counted/); assert.deepEqual(St.countRows(s).map(r => [r.key, r.n]), [['x|1', undefined], ['x|', undefined], ['y|', undefined]]);
no(() => St.saveCount(s, 'K'), /Count something/); no(() => St.setCount(s, 'x|1', -1), /Give the amount/); no(() => St.setCount(s, 'y|', 1.5), /steps/); s = St.setCount(s, 'x|1', 2, true); s = St.setCount(s, 'x|1', 2, true); s = St.setCount(s, 'y|', 0); assert.deepEqual(St.differences(s).map(r => [r.key, r.was, r.n, r.diff]), [['x|1', 5, 4, -1], ['y|', 4, 0, -4]]); assert.equal(x(s), 15, 'nothing changes before it is saved');
let went = St.ready(St.pick(ask(s, [{item: 'x', ask: 3}]), 1, 'K'), 1, {x: 3}, 'K'); went = St.saveCount(went, 'K'); sums(went); assert.deepEqual([St.lotOf(went, 1).qty, x(went), St.itemOf(went, 'y').stock, went.store.count, went.store.counted.A1], [1, 11, 0, null, {day: 10, by: 'K'}], 'what was picked after the count is not lost twice'); assert.deepEqual(went.store.moves.slice(-2).map(m => [m.why, m.qty, m.lot]), [['Counted, shelf A1', -1, 1], ['Counted, shelf A1', -4, undefined]]);
s = St.setCount(s, 'y|', null); s = St.saveCount(s, 'K'); assert.equal(St.itemOf(s, 'y').stock, 4, 'what nobody counted stays'); const calm = St.saveCount(St.setCount(St.startCount(sh(), 'A1', 'K'), 'y|', 4), 'K'); assert.equal(calm.store.moves.length, 2, 'no difference: no change in the history'); assert.equal(St.stopCount(St.startCount(sh(), 'A1', 'K')).store.count, null);
// Undo of a delivery that was typed wrong.
s = St.receive(yard(), 'x', 50, 'K', 25, 'Oak', {batch: 'Z'}); const wrong = s.store.moves.at(-1).id; s = St.undo(s, wrong, 'K'); sums(s); assert.deepEqual([x(s), s.store.moves.at(-1).why], [10, 'Wrong entry']); no(() => St.undo(s, wrong, 'K'), /cannot be undone/); no(() => St.undo(s, 1, 'K'), /cannot/);
// Change and retire.
s = St.change(yard(), 'x', {name: ' Paint, red ', group: 'Colours', shelf: 'a9', unit: 'L'}); assert.deepEqual([St.itemOf(s, 'x').name, St.itemOf(s, 'x').shelf], ['Paint, red', 'A9']); no(() => St.change(s, 'x', {name: 'tape', group: '', shelf: ''}), /this name/); no(() => St.change(s, 'x', {name: 'P', group: '', shelf: '', unit: 'kg'}), /unit cannot/);
s = St.change(St.addItem(s, {name: 'Oil', group: 'Tools', unit: 'piece'}, 'K'), 'n1', {name: 'Oil', group: '', shelf: '', unit: 'L'}); assert.deepEqual([St.itemOf(s, 'n1').step, St.itemOf(s, 'n1').group], [.5, 'Tools']);
no(() => St.retire(yard(), 'x'), /still on the shelf/); no(() => St.retire(ask(St.correct(yard(), 'x', 0, 'Counted', 'K'), [{item: 'x', ask: 1}]), 'x'), /Request 1/); s = St.retire(St.correct(yard(), 'x', 0, 'Counted', 'K'), 'x'); assert.ok(!St.lowItems(s).some(i => i.id === 'x')); no(() => ask(s, [{item: 'x', ask: 1}]), /not used/); no(() => St.receive(s, 'x', 1, 'K'), /not used/); s = St.receive(St.retire(s, 'x', false), 'x', 1, 'K'); assert.equal(x(s), 1);
// Many steps as one.
s = yard(); no(() => St.many(s, t => { St.receive(t, 'x', 5, 'K'); St.receive(t, 'nothing', 5, 'K'); }), /does not have/); assert.deepEqual(s, yard(), 'one step fails: nothing is saved'); assert.equal(x(St.many(s, t => { St.receive(t, 'x', 5, 'K'); St.receive(t, 'x', 1, 'K'); })), 16); assert.equal(x(s), 10);
// A store from before there were batches: nothing changes, and the open requests go on.
const now = St.ready(St.pick(ask(yard(), [{item: 'x', ask: 6}]), 1, 'K'), 1, {x: 4}, 'K'), before = structuredClone(now); delete before.store.lots; for (const o of before.store.orders) for (const l of o.lines) delete l.from; const plainStore = structuredClone(before.store); St.upgrade(before.store); sums(before); assert.deepEqual(before.store.moves, plainStore.moves); assert.deepEqual(before.store.items.map(i => i.stock), plainStore.items.map(i => i.stock));
let goes = St.deliver(St.take(before, 1, 'R'), 1, 'R', {x: 3}); sums(goes); goes = St.takeBack(goes, 1, 'x', 1, 'K'); sums(goes); assert.deepEqual([x(goes), fromStore(goes)[0].amount], [8, 40]);
// Search.
const items = newStore(0).items, top = t => St.search(items, t)[0]?.name;
for (const [typed, name] of [['antifowl', 'Antifoul'], ['masking tpae', 'Masking tape'], ['sandpapper 120', 'Sanding disc, grit 120'], ['epoxi primer', 'Epoxy primer'], ['glovs', 'Nitrile gloves'], ['bottom paint', 'Antifoul'], ['TOPCOTE navy', 'Topcoat, navy'], ['zinc', 'Hull anode'], ['rol', 'Roller']]) assert.ok(top(typed)?.startsWith(name), `${typed}: ${top(typed)}`);
assert.ok(St.search(items, 'sand paper').slice(0, 4).filter(i => /Sanding disc/.test(i.name)).length === 3, 'two words that are one word on the shelf'); assert.equal(St.search(items, 'helicopter').length, 0); assert.equal(St.search(items, '').length, items.length); assert.ok(St.search(items, 'grit 80').every(i => /80/.test(i.name)), 'numbers must be right');
console.log('all pass');
