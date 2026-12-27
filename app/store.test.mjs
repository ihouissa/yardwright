// Run: node yard-model/store.test.mjs
import assert from 'node:assert/strict';
import {demo} from './demo.js';
import {newStore} from './demo-store.js';
import * as St from './store.js';
import * as C from './cost.js';
const sums = s => { for (const i of s.store.items) { const n = s.store.moves.filter(m => m.item === i.id).reduce((n, m) => n + m.qty, 0); assert.ok(Math.abs(n - i.stock) < 1e-6, `${i.name}: the history gives ${n}, the shelf has ${i.stock}`); assert.ok(i.stock >= 0); } };
const fromStore = s => s.costs.filter(c => c.store), no = (fn, words) => assert.throws(fn, words);
const S = demo(); sums(S);
assert.equal(new Set(fromStore(S).map(c => c.store)).size, fromStore(S).length, 'one cost for each line');
for (const o of S.store.orders) for (const l of o.lines) { const c = S.costs.find(c => c.store === `${o.id}:${l.item}`); assert.equal(c?.amount ?? 0, Math.round(St.kept(l) * (l.cost ?? 0) * 100) / 100); if (c) assert.deepEqual([c.boat, c.stage, c.kind, c.state], [o.boat, o.stage, 'material', 'invoiced']); assert.ok(St.missing(l) >= 0); }

// By hand: a small yard with one boat that is paid by the hour.
const yard = () => ({today: 10, money: {markup: 20, terms: 10}, lifts: [], crews: [{id: 'c', name: 'Crew', cost: 50, price: 100}], extras: [], time: [], costs: [], bills: [], boats: [{id: 'b', name: 'B', length: 10, pay: 'hours', stages: [{id: 's', name: 'S', crew: 'c', start: 0, days: 1, people: 1, done: 1, budget: {hours: 0, material: 0, outside: 0, price: 0}, tasks: []}]}],
  store: {people: {}, orders: [], moves: [{id: 1, item: 'x', qty: 10}, {id: 2, item: 'y', qty: 4}], items: [{id: 'x', name: 'Paint', unit: 'L', step: .5, stock: 10, low: 3, cost: 20, words: '', group: ''}, {id: 'y', name: 'Tape', unit: 'roll', step: 1, stock: 4, low: 1, cost: 5, words: '', group: ''}]}});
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
// Search.
const items = newStore(0).items, top = t => St.search(items, t)[0]?.name;
for (const [typed, name] of [['antifowl', 'Antifoul'], ['masking tpae', 'Masking tape'], ['sandpapper 120', 'Sanding disc, grit 120'], ['epoxi primer', 'Epoxy primer'], ['glovs', 'Nitrile gloves'], ['bottom paint', 'Antifoul'], ['TOPCOTE navy', 'Topcoat, navy'], ['zinc', 'Hull anode'], ['rol', 'Roller']]) assert.ok(top(typed)?.startsWith(name), `${typed}: ${top(typed)}`);
assert.ok(St.search(items, 'sand paper').slice(0, 4).filter(i => /Sanding disc/.test(i.name)).length === 3, 'two words that are one word on the shelf'); assert.equal(St.search(items, 'helicopter').length, 0); assert.equal(St.search(items, '').length, items.length); assert.ok(St.search(items, 'grit 80').every(i => /80/.test(i.name)), 'numbers must be right');
console.log('all pass');
