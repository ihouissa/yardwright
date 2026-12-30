// Run: node yard-model/cost.test.mjs
import assert from 'node:assert/strict';
import {demo} from './demo.js';
import * as P from './plan.js';
import * as C from './cost.js';
import {readFileSync} from 'node:fs';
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
t.bills.push(C.newBill(t, {boat: 'b', day: -20, items: [{row: 's', amount: 1100}]})); j = C.job(t, t.boats[0]); assert.deepEqual([j.ready, j.billed, j.paid], [0, 1100, 0]); assert.ok(C.overdue(t, t.bills[0]));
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
// The totals of the demo are what they were before the price rules were shared with the other apps.
const was = JSON.parse(readFileSync(new URL('./sample-totals.json', import.meta.url))), cts = n => Math.round(n * 100) / 100 + 0, KEYS = ['price', 'extras', 'planned', 'spent', 'waiting', 'final', 'profit', 'billed', 'paid', 'ready', 'credit'];
const hourly = structuredClone(s); for (const b of hourly.boats) b.pay = 'hours';
for (const [name, yard] of [['demo', s], ['extraAgreed', x], ['allByTheHour', hourly]]) {
  for (const b of yard.boats) { const j = C.job(yard, b), w = was[name].jobs[b.id]; KEYS.forEach((k, i) => assert.ok(Math.abs(cts(j[k]) - w.total[i]) < (name === 'allByTheHour' && k === 'profit' ? .011 : .001), `${name} ${b.name} ${k}: ${j[k]}, was ${w.total[i]}`)); /* by the hour, each line is now a whole number of cents, so the profit of three boats is one cent more: price less cost, as they are shown */ for (const r of j.rows) assert.deepEqual([r.price, r.planned, r.final, r.due].map(cts), w.stages[r.id], `${name} ${b.name} ${r.name}`); }
  assert.deepEqual(C.alerts(yard).map(a => `${a.boat} ${cts(a.amount)} ${a.title}`), was[name].alerts, name);
}
// A stage as lines for the shared rules: the rates of its crew, the markup as a share, the lift without markup, tens on the whole stage.
const w1 = (budget, more, markup = 20) => { const y = one(); y.money.markup = markup; y.money.tax = 15; return C.priceOf(y, y.crews[0], budget, more); }, lift = {name: 'Big lift', fee: 1204};
let e = w1({hours: 10, material: 200}, {lift}); assert.deepEqual([e.rows.map(r => r.sell), e.worked, e.cost, e.tax], [[1240, 1204], 2440, 700, 366], 'the lift costs the owner, has no markup, and is rounded with the stage');
assert.equal(w1({hours: 10, material: 200}, {lift, step: null}).net, 2444, 'paid by the hour: to the cent'); e = w1({hours: 10, material: 200}, {lift, set: 1999.99}); assert.deepEqual([e.net, e.cost, e.rows.length], [1999.99, 700, 1], 'an agreed price stays, and holds the lift'); assert.equal(w1({}, {}).net, 0); assert.equal(C.priceOf(one(), undefined, {hours: 5, material: 10}, {step: null}).net, 12, 'work of the owner has no price, materials do');
assert.equal(w1({hours: 0, material: 700}, {}, 15).net, 810, 'a computer has 804.9999 for 700 with 15 %: the right price is 805, so 810');
// New rates do not touch a saved price, and a stage without a price gets the new one.
const v = structuredClone(s), sum0 = v.boats.filter(b => b.pay === 'fixed').map(b => C.job(v, b).price); v.money.markup = 50; for (const c of v.crews) c.price += 40; assert.deepEqual(v.boats.filter(b => b.pay === 'fixed').map(b => C.job(C.fill(v), b).price), sum0);
// Extra work: with only a price, the rest pays for materials. If the office said what they cost, that stays.
const ex = more => { const y = one(); y.extras.push({id: 'x', boat: 'b', name: 'X', crew: 'c', people: 1, days: 1, price: 1040, answer: 'yes', ...more}); return C.job(y, y.boats[0]).rows.at(-1); };
assert.deepEqual([ex().price, ex().planned, ex({material: 50, outside: 25}).price, ex({material: 50, outside: 25}).planned, ex({material: 0}).planned], [1040, 600, 1040, 475, 400]);
// A bill that an older version made one cent too low does not come back.
const y1 = one(); Object.assign(y1.boats[0], {pay: 'hours'}); y1.boats[0].stages[0].done = 1; y1.crews[0].price = 100.35; y1.time.push({boat: 'b', stage: 's', hours: 1.5, cost: 50}); y1.boats[0].stages[0].budget.material = 0; const full = C.job(y1, y1.boats[0]).price; y1.bills.push({id: 1, boat: 'b', day: 1, state: 'sent', items: [{row: 's', name: 'S', amount: full - .01}]}); assert.deepEqual([full, C.job(y1, y1.boats[0]).ready], [150.53, 0]);
// The tax on a bill.
const tb = C.billTotals({tax: 15, taxName: 'GST', items: [{name: 'A', amount: 1.5}, {name: 'B', amount: 100.2}]}); assert.deepEqual([tb.net, tb.tax, tb.total], [101.7, 15.26, 116.96]);
// New yard rules do not change a bill that is made. A bill from an older version gets the rules of the day it is opened, once.
const sent = structuredClone(s), seen = y => y.bills.map(b => [b.id, C.billTotals(b).total, b.taxName, C.dueDay(b), C.overdue(y, b)]), first = seen(sent);
assert.deepEqual(sent.bills.map(b => [b.id, b.tax, b.taxName, b.terms]), [1041, 1042, 1043, 1044].map(id => [id, 15, 'GST', 10])); assert.ok(first.every(b => b[1] > 0));
Object.assign(sent.money, {tax: 10, taxName: 'VAT', terms: 30}); assert.deepEqual(seen(C.keepTerms(sent)), first, 'a made bill stays');
const next = C.newBill(sent, {boat: 'B45', items: [{row: 'x', name: 'X', amount: 100}]}); assert.deepEqual([next.id, next.state, C.billTotals(next).total, next.taxName, C.dueDay(next)], [1045, 'sent', 110, 'VAT', sent.today + 30], 'a new bill has the new rules');
const older = structuredClone(s); for (const b of older.bills) { delete b.tax; delete b.taxName; delete b.terms; } C.keepTerms(older); Object.assign(older.money, {tax: 0, terms: 1}); assert.deepEqual(seen(C.keepTerms(older)), first, 'an older bill is kept too');
// "Finished" on the crew page can go back on the same day, with the same progress and the same tasks.
const u = structuredClone(s), st = u.boats.flatMap(b => b.stages).find(x => x.done > 0 && x.done < 1 && x.tasks.length > 2), office = st.tasks.map((_, i) => i === 1 ? 1 : 0);
st.tasks.forEach((x, i) => { x.done = office[i]; }); C.gather(st); st.left = 7; const asWas = structuredClone(st);
C.finish(st, u.today); assert.ok(st.done === 1 && st.tasks.every(x => x.done === 1) && C.finishedOn(st, u.today) && !C.finishedOn(st, u.today + 1)); assert.equal(C.fixedBy(u, st), null);
C.reopen(st); assert.deepEqual(st, asWas, 'tasks that the office ticked out of order come back too');
C.finish(st, u.today); st.signed = {who: 'Ana', day: u.today}; assert.equal(C.fixedBy(u, st), 'Ana signed it.'); u.bills.push({id: 1, items: [{row: st.id, amount: 1}]}); assert.equal(C.fixedBy(u, st), 'It is on a bill.');
C.gather(st); assert.equal(C.finishedOn(st, u.today), false, 'after a change in the office the crew cannot go back to old progress');
// Wrong hours can be corrected or removed. The first number stays visible, and the cost and the price follow.
const h = one(); h.boats[0].pay = 'hours'; h.boats[0].stages[0].done = 1; h.time.push({id: 1, boat: 'b', stage: 's', hours: 75, cost: 50}, {id: 2, boat: 'b', stage: 's', hours: 2, cost: 50}); const jh = () => { const j = C.job(h, h.boats[0]); return [j.hours, j.spent, j.price, j.credit]; };
assert.deepEqual(jh(), [77, 3850, 7700, 0]); h.bills.push({id: 1, boat: 'b', day: 1, state: 'sent', items: [{row: 's', name: 'S', amount: 7700}]});
C.fixHours(h, 1, 7.5); assert.deepEqual([jh(), h.time[0].was], [[9.5, 475, 950, 6750], 75], 'billed already: the owner gets the difference back'); C.fixHours(h, 1, 8); assert.equal(h.time[0].was, 75, 'the first number stays'); C.fixHours(h, 1, 75); assert.ok(!('was' in h.time[0]), 'back to the first number is no change');
C.fixHours(h, 2, 0); C.fixHours(h, 99, 5); assert.deepEqual([h.time.map(t => t.id), jh()[0]], [[1], 75], 'only that line goes');
assert.equal(C.csv([['=1+1', 'a"b', 2.345, '-x']]), `'=1+1,"a""b",2.35,'-x`);
console.log('all pass');
if (process.argv[2]) { for (const b of s.boats) { const j = C.job(s, b); console.log(b.name.padEnd(16), b.pay, ...['price', 'planned', 'spent', 'waiting', 'final', 'ready', 'billed'].map(k => String(Math.round(j[k])).padStart(8)), (j.margin * 100).toFixed(0) + '%'); } for (const a of C.alerts(s)) console.log(Math.round(a.amount), a.title, '|', a.text); console.log(JSON.stringify(s).length); }
