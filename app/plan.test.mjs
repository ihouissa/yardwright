// Run: node yard-model/plan.test.mjs
import assert from 'node:assert/strict';
import {demo, STARTS} from './demo.js';
import * as P from './plan.js';
const starts = s => Object.fromEntries(s.boats.flatMap(b => b.stages.map(x => [x.id, [x.start, x.days]])));
const sound = (s, name) => {
  for (const b of s.boats) for (const x of b.stages) for (const n of P.needs(b, x)) assert.ok(P.endOf(n) <= x.start, `${name}: ${b.name} ${x.name} before ${n.name}`);
  for (const p of s.places) P.stays(s, p).forEach((x, i, l) => assert.ok(!i || l[i - 1].to <= x.from, `${name}: ${p} twice, ${l[i - 1]?.boat.name} ${x.boat.name}`));
};
const s = demo(), same = JSON.stringify(s);
sound(s, 'demo');
assert.deepEqual(starts(P.replan(s)), starts(s), 'no change must move nothing');
let most = 0;
for (const b of s.boats) for (const n of [1, 5, 10]) {
  const l = P.late(s, b.id, n); sound(l, `${b.name} late ${n}`);
  for (const [id, [d]] of Object.entries(starts(s))) assert.ok(starts(l)[id][0] >= d, 'nothing may move earlier');
  most = Math.max(most, P.compare(s, l).boats.length);
}
assert.equal(JSON.stringify(s), same, 'a question must not change the plan');
// A stage that takes longer keeps its crew for longer, also when it has not begun.
for (const b of s.boats) for (const w of b.stages) if (!P.isDone(w)) for (const n of [1, 3, 5]) {
  const l = P.stageLonger(s, w.id, n), name = `${b.name} ${w.name} ${n} longer`; sound(l, name);
  assert.equal(starts(l)[w.id][1], w.days + n, name);
  for (const [id, [d]] of Object.entries(starts(s))) assert.ok(starts(l)[id][0] >= d, name + ': nothing may move earlier');
}
const coat = P.stageLonger(s, 's5', 5); assert.deepEqual(starts(coat).s5, [23, 20], 'the topcoat starts on its day and ends a week later');
assert.ok(P.load(coat, 'paint').get(23) >= 6, 'its painters are not free in the first week');
const x = P.addExtra(s, 'x1'); sound(x, 'extra'); assert.equal(P.boatOf(x, 'B62').stages.length, 13);
const t = P.replan(s, {strict: true}); sound(t, 'strict');
assert.equal(P.warnings(t).filter(w => w.kind === 'crew' && w.day > s.today + 12).length, 0, 'no over-booked crew later');
// Every rule a yard can set must hold.
assert.equal(P.warnings(s).filter(w => w.kind === 'lift').length, 0, 'the demo follows its own rules');
assert.equal(P.dayOf('2027-03-26'), 44); assert.equal(P.dayOf('2027-03-27'), null); assert.equal(P.dayOf('2027-01-22'), -1);
let free = 0;
for (const k in STARTS) for (const service of s.rules.services) for (const length of [9, 17, 24, 45]) for (const office of [false, true]) {
  const y = structuredClone(s); Object.assign(y.rules, structuredClone(STARTS[k].rules));
  const before = P.warnings(y).length;
  for (const slot of P.slots(y, {service, length, weight: length}, office)) {
    free++;
    const n = P.addBooking(y, {id: 9, boat: 'Test', owner: 'T', length, service, info: {weight: length}, ...slot}), l = P.liftOf(n, slot.lift);
    assert.ok(P.liftDay(n, slot.day) && P.liftDay(n, slot.launch) && length <= l.length && (office || l.online && slot.day >= s.today + y.rules.notice) && slot.day <= s.today + y.rules.ahead, 'inside the rules');
    assert.ok(P.liftUse(n, slot.lift).get(slot.day) <= l.perDay && P.liftUse(n, slot.lift).get(slot.launch) <= l.perDay);
    assert.equal(P.warnings(n).length, before, `a booking makes no new problem: ${k} ${service.name} ${length} ${slot.day}`);
    assert.deepEqual(starts(P.replan(n)), starts(n), 'a booking moves nobody'); sound(n, 'booking');
  }
}
assert.ok(free > 300, 'free dates ' + free);
assert.equal(P.slots(s, {service: s.rules.services[0], length: 17, weight: 90}, false).length, 0, 'too heavy');
const q = s.requests[0]; assert.ok(P.slots(s, {service: q.service, length: q.length, weight: q.info.weight}).some(x => x.day === q.day && x.launch === q.launch && x.lift === q.lift), 'the example request is free');
const h = structuredClone(s); h.rules.days = [false, true, true, true, false]; h.lifts.forEach(l => { l.perDay = 1; });
assert.ok(P.warnings(h).some(w => w.kind === 'lift')); assert.deepEqual(starts(P.replan(h)), starts(h), 'new rules move nothing alone');
const fixed = P.replan(h, {strict: true}); sound(fixed, 'rules'); assert.equal(P.warnings(fixed).filter(w => w.kind === 'lift' && w.day > s.today).length, 0, 'the new plan follows the rules');
assert.ok(P.slots(P.withRequests({...s, requests: Array.from({length: 3}, (_, i) => ({...s.requests[0], id: i + 1, day: 21, launch: 25}))}), {service: s.rules.services[0], length: 12, weight: 9}).every(x => x.day !== 21 || x.lift !== 'Lift 75 t'), 'requests hold their date');
// A refused request stays, and can wait for an answer again while its date is free.
const no = structuredClone(s); no.requests[0].answer = 'no'; assert.deepEqual(P.refused(no).map(r => r.id), [1]); assert.deepEqual(P.refused(s), []);
assert.deepEqual(P.reopen(no, 1), s, 'open again: the same request, with its date'); assert.equal(P.reopen(s, 1), null, 'only a refused request');
const taken = structuredClone(no); taken.requests.push({...s.requests[0], id: 2}); // the lift has room for one more boat that day
assert.equal(P.reopen(taken, 1), null, 'the date went to another owner'); assert.equal(P.otherDate(taken, taken.requests[1]), undefined, 'who keeps it');
assert.deepEqual(P.refused({...no, today: q.day}), [], 'it leaves the page when its date has passed');
// An accepted booking can be cancelled: the plan is what it was, and the request stays. Work, money or the store on the job stop it.
const yes = P.addBooking(s, q); yes.requests[0].answer = 'yes'; const gone = P.cancelBooking(yes, 'N1');
assert.deepEqual(gone.boats, s.boats, 'the boat is gone and no other boat moves'); assert.deepEqual(P.liftUse(gone, q.lift), P.liftUse(s, q.lift), 'the lift is free');
assert.deepEqual(P.refused(gone).map(r => [r.id, r.cancelled, r.info.contact]), [[1, true, 'tove@example.com']]); assert.deepEqual(P.reopen(gone, 1), s, 'open again: it waits for an answer, with its date');
const later = structuredClone(yes); for (const x of P.boatOf(later, 'N1').stages) x.start += 5; const r5 = P.cancelBooking(later, 'N1').requests[0]; assert.deepEqual([r5.day, r5.launch], [q.day + 5, q.launch + 5], 'the date that the boat had last');
assert.equal(P.cancelBooking(s, 'B48'), null, 'only a booking'); assert.equal(P.cancelBooking(s, 'N9'), null);
for (const k of ['bills', 'time', 'costs', 'extras', 'orders']) { const n = structuredClone(yes); (k === 'orders' ? n.store : n)[k].push({boat: 'N1'}); assert.ok(P.bookingFixedBy(n, P.boatOf(n, 'N1')), k); assert.equal(P.cancelBooking(n, 'N1'), null, k); }
const begun = structuredClone(yes); P.boatOf(begun, 'N1').stages[0].done = .5; assert.equal(P.cancelBooking(begun, 'N1'), null, 'work has begun');
const g = structuredClone(s); g.boats[0].stages[4].after = ['s8']; assert.throws(() => P.replan(g), /circle/);
assert.equal(P.say(11, {weekday: 'long', day: 'numeric', month: 'long'}), 'Tuesday, 9 February'.replace(',', P.say(11, {weekday: 'long', day: 'numeric', month: 'long'}).includes(',') ? ',' : ''));
console.log('all pass; most boats moved by one delay:', most);
if (process.argv[2]) {
  for (const w of P.warnings(s)) console.log(w.kind, P.say(w.day), '|', w.title, '|', w.text);
  for (const c of s.crews) { const l = P.load(s, c.id); console.log(c.name, c.people, Array.from({length: 60}, (_, i) => l.get(i + 11) ?? 0).join(' ')); }
  const show = (n, a) => { const r = P.compare(s, a); console.log('\n' + n); for (const q of r.boats) console.log(' ', q.boat.name, P.say(q.from), '->', P.say(q.to), q.breaks ? 'MISSES' : ''); console.log('  lifts', r.lifts.length, 'idle', r.idle.map(i => i.crew.name + ' ' + i.lost).join(', ')); };
  show('Aurelia 5', P.late(s, 'B62', 5)); show('Meridian 1', P.late(s, 'B01', 1)); show('extra', x); show('strict', t);
}
