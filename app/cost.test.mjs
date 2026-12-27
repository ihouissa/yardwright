// Run: node yard-model/cost.test.mjs
import assert from 'node:assert/strict';
import {demo} from './demo.js';
import * as P from './plan.js';
import * as C from './cost.js';
const s = demo(), near = (a, b, m) => assert.ok(Math.abs(a - b) < .01, `${m}: ${a} ${b}`);
assert.deepEqual(demo(), s, 'the demo is the same every time');
for (const b of s.boats) {
  const j = C.job(s, b);
  for (const k of ['planned', 'spent', 'waiting', 'final']) near(j[k], Object.values(j.kinds).reduce((n, x) => n + x[k], 0), `${b.name} ${k} by kind`);
  assert.ok(j.final >= j.spent + j.waiting - .01, 'the end cost holds all that is spent or ordered');
  near(j.spent, s.time.filter(t => t.boat === b.id).reduce((n, t) => n + t.hours * t.cost, 0) + s.costs.filter(c => c.boat === b.id && c.state === 'invoiced').reduce((n, c) => n + c.amount, 0), `${b.name} no cost is lost`);
  const sp = P.spare(b); assert.equal(Math.min(...sp.values()), 0);
  for (const x of b.stages) for (const n of P.needs(b, x)) assert.ok(P.endOf(n) + sp.get(n.id) <= x.start + sp.get(x.id), 'spare days');
  for (const x of b.stages) near(x.tasks.reduce((n, t) => n + t.done * t.hours, 0) / x.tasks.reduce((n, t) => n + t.hours, 0), x.done, `${b.name} ${x.name} tasks`);
}
// By hand: 10 hours planned at cost 50 and price 100, material 200, markup 20 %.
const one = () => ({today: 1, money: {markup: 20, terms: 10}, lifts: [], crews: [{id: 'c', cost: 50, price: 100}], extras: [], time: [], costs: [], bills: [], boats: [{id: 'b', name: 'B', length: 10, pay: 'fixed', stages: [{id: 's', name: 'S', crew: 'c', start: 0, days: 1, people: 1, done: 0, budget: {hours: 10, material: 200, outside: 0, price: 1240}, tasks: []}]}]});
let t = one(), j = C.job(t, t.boats[0]); assert.deepEqual([j.price, j.planned, j.spent, j.final, j.profit], [1240, 700, 0, 700, 540]);
t.boats[0].stages[0].done = .5; t.time.push({boat: 'b', stage: 's', hours: 8, cost: 50}); t.costs.push({boat: 'b', stage: 's', kind: 'material', amount: 150, state: 'invoiced'}, {boat: 'b', stage: 's', kind: 'material', amount: 100, state: 'ordered'});
j = C.job(t, t.boats[0]); assert.deepEqual([j.spent, j.waiting, j.hoursEnd, j.final], [550, 100, 16, 1050], 'half done in 8 hours means 16 hours');
t.boats[0].stages[0].left = 2; assert.equal(C.job(t, t.boats[0]).hoursEnd, 10, 'a manager knows better');
t.boats[0].pay = 'hours'; assert.equal(C.job(t, t.boats[0]).price, 10 * 100 + 250 * 1.2, 'the owner pays for hours and materials');
t.boats[0].stages[0].done = 1; j = C.job(t, t.boats[0]); assert.deepEqual([j.final, j.ready], [650, 1100]);
t.bills.push({id: 1, boat: 'b', day: -20, state: 'sent', items: [{row: 's', amount: 1100}]}); j = C.job(t, t.boats[0]); assert.deepEqual([j.ready, j.billed, j.paid], [0, 1100, 0]); assert.ok(C.overdue(t, t.bills[0]));
t.costs.push({boat: 'b', stage: null, kind: 'other', amount: 30, state: 'invoiced'}); assert.equal(C.job(t, t.boats[0]).spent, 580, 'a cost without a stage counts');
// Paid by the hour: hours and invoices that come after a bill go on the next bill, and nothing goes on two bills.
const bill = () => { const list = C.job(t, t.boats[0]).rows.filter(C.ready); t.bills.push({id: t.bills.length + 1, boat: 'b', day: 1, state: 'sent', items: list.map(r => ({row: r.id, amount: r.due}))}); return list.map(r => [r.id, r.due]); };
assert.deepEqual(bill(), [[null, 36]], 'a cost without a stage goes on a bill, the billed stage does not');
t.time.push({boat: 'b', stage: 's', hours: 1.333, cost: 50}); assert.equal(C.job(t, t.boats[0]).ready, 133.3, 'only the late hours');
assert.deepEqual(bill(), [['s', 133.3]]); j = C.job(t, t.boats[0]); assert.equal(j.ready, 0); near(j.billed, j.price, 'all of it is billed once');
t.costs[0].amount = 100; assert.equal(C.job(t, t.boats[0]).ready, 0, 'a price that goes down is not a bill');
t = one(); t.boats[0].stages[0].done = 1; assert.deepEqual(bill(), [['s', 1240]]); t.time.push({boat: 'b', stage: 's', hours: 8, cost: 50}); assert.equal(C.job(t, t.boats[0]).ready, 0, 'late hours do not change a fixed price');
// Extra work brings its price and its budget.
const before = C.job(s, s.boats[0]).price, y = structuredClone(s); y.extras[0].answer = 'yes'; const x = C.fill(P.addExtra(y, 'x1')); near(C.job(x, x.boats[0]).price, before + 28400, 'extra price once');
near(C.job(s, P.boatOf(s, 'B63')).extras, 1850, 'an extra outside the plan counts');
const late = structuredClone(s); late.costs.find(c => c.state === 'ordered').due = 60; assert.ok(P.warnings(late).some(w => /too late/.test(w.title)));
assert.equal(C.csv([['=1+1', 'a"b', 2.345, '-x']]), `'=1+1,"a""b",2.35,'-x`);
console.log('all pass');
if (process.argv[2]) { for (const b of s.boats) { const j = C.job(s, b); console.log(b.name.padEnd(16), b.pay, ...['price', 'planned', 'spent', 'waiting', 'final', 'ready', 'billed'].map(k => String(Math.round(j[k])).padStart(8)), (j.margin * 100).toFixed(0) + '%'); } for (const a of C.alerts(s)) console.log(Math.round(a.amount), a.title, '|', a.text); console.log(JSON.stringify(s).length); }
