// The planning rules. No page and no drawing here, so they can be tested alone.
// Time is counted in working days: day 0 is Monday 25 January 2027. A stage covers the days start to start + days - 1.
const MONDAY = Date.UTC(2027, 0, 25);
export const dateOf = d => new Date(MONDAY + (Math.floor(d / 5) * 7 + ((d % 5) + 5) % 5) * 864e5);
export const say = (d, how = {day: 'numeric', month: 'short'}) => dateOf(d).toLocaleDateString('en-NZ', {timeZone: 'UTC', ...how});

export const endOf = s => s.start + s.days;
export const boatOf = (state, id) => state.boats.find(b => b.id === id);
export const lastDay = boat => Math.max(...boat.stages.map(endOf)) - 1;
export const isDone = s => s.done === 1;
export const isNow = (s, today) => !isDone(s) && s.start <= today;
// The day number of a date like 2027-03-26, or null at a weekend.
export const dayOf = iso => { const n = Math.round((Date.parse(iso) - MONDAY) / 864e5), w = ((n % 7) + 7) % 7; return w > 4 || Number.isNaN(n) ? null : Math.floor(n / 7) * 5 + w; };

// The yard's own rules (state.rules and state.lifts): on which days it lifts, how often, and what each lift can carry.
export const liftDay = (state, d) => state.rules.days[((d % 5) + 5) % 5] && !state.rules.closed.includes(d);
export const liftOf = (state, id) => state.lifts.find(l => l.id === id);
export const carries = (lift, length, weight) => length <= lift.length && !(weight > lift.weight);
export function liftUse(state, id) {
  const out = new Map();
  for (const b of state.boats) for (const s of b.stages) if (s.lift === id) out.set(s.start, (out.get(s.start) ?? 0) + 1);
  return out;
}

// What a stage needs first: the stages named in `after`, or else the one before it in the list.
export function needs(boat, s) {
  if (s.after) return s.after.map(id => boat.stages.find(x => x.id === id)).filter(Boolean);
  const i = boat.stages.indexOf(s);
  return i > 0 ? [boat.stages[i - 1]] : [];
}
// Where the boat is on a day: null if it is not in the yard.
export function placeOn(boat, day) {
  if (day < boat.arrives || day > lastDay(boat)) return null;
  let place = boat.from ?? 'Hardstand';
  for (const s of [...boat.stages].sort((a, b) => a.start - b.start)) if (s.start <= day && s.place) place = s.place;
  return place;
}
// Times when a boat holds a place that takes one boat only. A boat that goes away and comes back has two stays.
export function stays(state, place) {
  return state.boats.flatMap(b => {
    const groups = []; let open = null;
    for (const s of b.stages) {
      if (s.place === place) { if (!open) groups.push(open = []); open.push(s); } else if (s.place) open = null;
    }
    return groups.map((list, i) => ({key: `${b.id}/${i}`, boat: b, from: Math.min(...list.map(s => s.start)), to: Math.max(...list.map(endOf)), stages: list}));
  }).sort((a, b) => a.from - b.from);
}
export function load(state, crew) {
  const out = new Map();
  for (const b of state.boats) for (const s of b.stages) if (s.crew === crew && !isDone(s)) for (let d = s.start; d < endOf(s); d++) out.set(d, (out.get(d) ?? 0) + s.people);
  return out;
}

// A new plan after a change. Nothing starts earlier than it was planned. Work waits for the work before it, for the shed or lift, and for people.
// A day that a person had already over-booked may stay so, unless `strict`: then nobody is over-booked on a later day.
// The same is true for a lift that no longer follows the yard's rules.
export function replan(state, {strict = false} = {}, before = state) {
  const next = structuredClone(state), all = next.boats.flatMap(b => b.stages.map(s => ({b, s}))), of = new Map(all.map(x => [x.s.id, x]));
  const caps = Object.fromEntries(next.crews.map(c => [c.id, c.people])), was = Object.fromEntries(next.crews.map(c => [c.id, load(before, c.id)])), used = {};
  const first = new Map(all.map(({b, s}) => [s.id, needs(b, s).map(n => n.id)]));
  for (const place of next.places) {
    // The order of boats in a shed stays as it was planned.
    const order = stays(before, place).map(x => x.key), here = stays(next, place).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    here.forEach((x, i) => { if (i) for (const s of x.stages) first.get(s.id).push(...here[i - 1].stages.map(p => p.id)); });
  }
  const book = s => { const u = used[s.crew] ??= new Map(); for (let d = s.start; d < endOf(s); d++) u.set(d, (u.get(d) ?? 0) + s.people); if (s.lift) lifted[s.lift].set(s.start, (lifted[s.lift].get(s.start) ?? 0) + 1); };
  const lifted = Object.fromEntries(next.lifts.map(l => [l.id, new Map()])), wasLifted = Object.fromEntries(next.lifts.map(l => [l.id, liftUse(before, l.id)])), wasOn = new Map(before.boats.flatMap(b => b.stages.map(s => [s.id, s.start])));
  const liftFree = (s, t) => !s.lift || (liftDay(next, t) || !strict && wasOn.get(s.id) === t) && (lifted[s.lift].get(t) ?? 0) < Math.max(liftOf(next, s.lift).perDay, strict ? 0 : wasLifted[s.lift].get(t) ?? 0);
  const placed = new Set(), wait = [];
  for (const {s} of all) {
    if (isDone(s)) placed.add(s.id);
    else if (s.start <= next.today) { placed.add(s.id); book(s); } // work that has begun stays where it is
    else wait.push(s);
  }
  while (wait.length) {
    const ready = wait.filter(s => first.get(s.id).every(id => placed.has(id)));
    if (!ready.length) throw new Error('The plan goes in a circle');
    const s = ready.reduce((a, b) => b.start < a.start || b.start === a.start && b.id < a.id ? b : a);
    s.start = Math.max(s.start, ...first.get(s.id).map(id => endOf(of.get(id).s)));
    const u = used[s.crew] ??= new Map(), fits = t => { if (!liftFree(s, t)) return false; for (let d = t; d < t + s.days; d++) if ((u.get(d) ?? 0) + s.people > Math.max(caps[s.crew], s.people, strict ? 0 : was[s.crew]?.get(d) ?? 0)) return false; return true; };
    for (let i = 0; i < 400 && !fits(s.start); i++) s.start++;
    book(s);
    placed.add(s.id);
    wait.splice(wait.indexOf(s), 1);
  }
  return next;
}

// One boat is late: the work that is going on takes longer, or, if nothing has begun, the next work starts later.
export function late(state, boatId, days) {
  const next = structuredClone(state), b = boatOf(next, boatId), open = b.stages.filter(s => !isDone(s)).sort((x, y) => x.start - y.start), now = open.filter(s => s.start <= next.today);
  if (now.length) { const s = now.reduce((x, y) => endOf(y) < endOf(x) ? y : x); s.days += days; } else if (open[0]) open[0].start += days;
  return replan(next, {}, state);
}
// One stage takes longer. It still starts on its day if its crew is free for the extra days too.
export function stageLonger(state, stageId, days) {
  const next = structuredClone(state);
  next.boats.flatMap(b => b.stages).find(x => x.id === stageId).days += days;
  return replan(next, {}, state);
}
// Extra work that the owner agreed to goes into the plan before the stage it holds up.
export function addExtra(state, extraId) {
  const x = state.extras.find(e => e.id === extraId);
  return addStage(state, x.boat, {id: x.id, name: x.name, crew: x.crew, people: x.people, days: x.days, extra: true, risk: x.risk}, x.before);
}
// New work before the stage `before`, or at the end.
export function addStage(state, boatId, work, before) {
  const next = structuredClone(state), b = boatOf(next, boatId), i = b.stages.findIndex(s => s.id === before), to = b.stages[i];
  const s = {...work, done: 0, after: to ? needs(b, to).map(n => n.id) : undefined};
  s.start = Math.max(next.today + 1, ...(to ? needs(b, to) : b.stages.slice(-1)).map(endOf));
  if (to) { to.after = [...needs(b, to).map(n => n.id), s.id]; b.stages.splice(i, 0, s); } else b.stages.push(s);
  return replan(next, {}, state);
}

// Free dates for a new boat. A date is free when a lift can carry the boat, and the lift, the people and the ground have room, so no other boat moves.
// `office`: the yard books for the owner, so its limits for the public do not count.
export function slots(state, {service, length, weight}, office = false) {
  const {rules, today} = state, out = [], lifters = load(state, 'yard'), work = load(state, service.crew), crew = state.crews.find(c => c.id === service.crew), cap = state.crews.find(c => c.id === 'yard').people;
  const lifts = state.lifts.filter(l => (office || l.online) && carries(l, length, weight)).sort((a, b) => a.length - b.length)
    .map(l => ({l, use: liftUse(state, l.id), held: state.places.includes(l.id) ? stays(state, l.id) : [], people: length > 30 ? 4 : 2}));
  const ground = new Map(), room = d => { if (!ground.has(d)) ground.set(d, state.boats.filter(b => placeOn(b, d) === 'Hardstand').length); return ground.get(d) < rules.room; };
  const can = (x, d) => liftDay(state, d) && (x.use.get(d) ?? 0) < x.l.perDay && !x.held.some(h => h.from <= d && d < h.to) && (lifters.get(d) ?? 0) + x.people <= cap;
  const span = (a, b, ok) => { for (let d = a; d < b; d++) if (!ok(d)) return false; return true; };
  for (let day = today + (office ? 1 : rules.notice); day <= today + rules.ahead; day++) for (const x of lifts) {
    if (!can(x, day) || !span(day + 1, day + 1 + service.days, d => !crew || (work.get(d) ?? 0) + service.people <= crew.people)) continue;
    let launch = day + 1 + service.days; const last = launch + 10;
    while (launch < last && !can(x, launch)) launch++;
    if (launch === last || !span(day, launch + 1, room)) continue;
    out.push({day, launch, lift: x.l.id}); break;
  }
  return out;
}
// Puts a booking in the plan as a new boat with three stages.
export function addBooking(state, r) {
  const next = structuredClone(state), id = 'N' + r.id, v = r.service, at = state.places.includes(r.lift) ? {place: r.lift} : {}, people = r.length > 30 ? 4 : 2;
  const stage = (n, name, crew, start, days, people, more) => ({id: id + n, name, crew, start, days, people, done: 0, ...more});
  next.boats.push({id, name: r.boat, kind: 'Boat', length: r.length, job: v.name, manager: 'Not chosen yet', owner: r.owner, promised: r.launch, arrives: r.day, booked: true, info: r.info, stages: [
    stage('a', 'Lift out', 'yard', r.day, 1, people, {lift: r.lift, ...at}), stage('b', v.name, v.crew, r.day + 1, v.days, v.people, {place: 'Hardstand'}), stage('c', 'Launch', 'yard', r.launch, 1, people, {lift: r.lift, ...at})]});
  return next;
}
// The plan as it will be if the yard accepts every request that waits, so two owners cannot ask for the same place.
export const withRequests = (state, but) => state.requests.filter(r => r.answer === 'new' && r.id !== but).reduce(addBooking, state);

// A request keeps its date, but the plan can change under it. undefined = still free; a slot = the next free one; null = none.
export function otherDate(state, r) {
  const free = slots(withRequests(state, r.id), {service: r.service, length: r.length, weight: r.info.weight}, true);
  return free.some(x => x.day === r.day && x.launch === r.launch && x.lift === r.lift) ? undefined : free.find(x => x.day > r.day) ?? free[0] ?? null;
}
// The request that a booked boat came from, and why its booking cannot be cancelled any more. null: it can.
export const requestOf = (state, b) => b.booked ? state.requests.find(r => 'N' + r.id === b.id) : undefined;
export function bookingFixedBy(state, b) {
  const has = list => list?.some(x => x.boat === b.id);
  return b.stages.some(s => s.done) ? 'The work on it has begun.' : has(state.bills) ? 'It is on a bill.' : has(state.time) ? 'Hours are saved for it.' : has(state.costs) ? 'It has orders or invoices.' : has(state.store?.orders) ? 'The store has a request for it.' : has(state.extras) ? 'It has extra work.' : null;
}
// The boat leaves the plan and its lift is free again. The request stays with the refused ones, on the date that the boat had last. No other boat moves. null: it cannot be cancelled.
export function cancelBooking(state, boatId) {
  const b = boatOf(state, boatId), r = b && requestOf(state, b); if (!r || bookingFixedBy(state, b)) return null;
  const next = structuredClone(state), lifts = b.stages.filter(s => s.lift).sort((x, y) => x.start - y.start);
  next.boats = next.boats.filter(x => x.id !== boatId);
  Object.assign(next.requests.find(x => x.id === r.id), {answer: 'no', cancelled: true, day: lifts[0].start, launch: lifts.at(-1).start, lift: lifts[0].lift});
  return next;
}
// Refused and cancelled requests stay until their date has passed, the first date first.
export const refused = state => state.requests.filter(r => r.answer === 'no' && r.day > state.today).sort((a, b) => a.day - b.day);
// A refused or cancelled request waits for an answer again. null: its date is not free now, so it cannot hold it a second time.
export function reopen(state, id) {
  const r = state.requests.find(r => r.id === id); if (r?.answer !== 'no' || otherDate(state, r) !== undefined) return null;
  const next = structuredClone(state), again = next.requests.find(r => r.id === id); again.answer = 'new'; delete again.cancelled; return next;
}

// Spare days: how long each stage can wait before the boat is late. 0 means that the end date depends on it.
export function spare(boat) {
  const end = lastDay(boat) + 1, out = new Map(), follows = new Map(boat.stages.map(s => [s.id, []]));
  for (const s of boat.stages) for (const n of needs(boat, s)) follows.get(n.id).push(s);
  const last = s => { if (!out.has(s.id)) out.set(s.id, Math.min(end, ...follows.get(s.id).map(f => f.start + last(f))) - endOf(s)); return out.get(s.id); };
  boat.stages.forEach(last);
  return out;
}

// What is different between two plans, in the words a yard uses.
export function compare(a, b) {
  const boats = b.boats.map(n => {
    const o = boatOf(a, n.id), moved = n.stages.filter(s => { const p = o.stages.find(x => x.id === s.id); return !p || p.start !== s.start || p.days !== s.days; });
    return {boat: n, moved, from: lastDay(o), to: lastDay(n), breaks: n.promised != null && lastDay(n) > n.promised && lastDay(o) <= n.promised};
  }).filter(x => x.moved.length);
  const lifts = boats.flatMap(x => x.moved.filter(s => s.lift && boatOf(a, x.boat.id).stages.some(p => p.id === s.id && p.start !== s.start)).map(s => ({boat: x.boat, stage: s, from: boatOf(a, x.boat.id).stages.find(p => p.id === s.id).start})));
  const idle = b.crews.map(c => {
    const p = load(a, c.id), n = load(b, c.id);
    let lost = 0;
    for (let d = a.today; d < a.today + 40; d++) lost += Math.max(0, Math.min(c.people, p.get(d) ?? 0) - (n.get(d) ?? 0));
    return {crew: c, lost};
  }).filter(x => x.lost).sort((x, y) => y.lost - x.lost);
  return {boats, lifts, idle};
}

// Everything a planner must look at, most urgent first.
export function warnings(state) {
  const out = [], {today} = state, soon = today + 40;
  for (const x of state.extras) if (x.answer === 'asked') out.push({kind: 'owner', day: x.day, boat: x.boat, title: `${boatOf(state, x.boat).name} waits for the owner`, text: `${x.name}. ${x.days} days and $${x.price.toLocaleString('en-NZ')}.`});
  for (const x of state.extras) if (x.answer === 'found') out.push({kind: 'owner', day: x.day, boat: x.boat, title: `Extra work on ${boatOf(state, x.boat).name} needs a price`, text: x.name});
  for (const b of state.boats) for (const s of b.stages) {
    if (isDone(s) && s.check && !s.signed) out.push({kind: 'sign', day: endOf(s) - 1, boat: b.id, stage: s.id, title: `${b.name}: nobody signed`, text: `${s.check}, after ${s.name.toLowerCase()}.`});
    if (isDone(s)) continue;
    for (const c of state.costs ?? []) if (c.stage === s.id && c.state === 'ordered' && c.due > Math.max(s.start, today + 1)) out.push({kind: 'wait', day: s.start, boat: b.id, stage: s.id, title: `${b.name}: parts come too late`, text: `${c.name} comes ${say(c.due)}. ${s.name} starts ${say(s.start)}.`});
    if (s.hold && s.start <= today + 5) out.push({kind: 'wait', day: s.start, boat: b.id, stage: s.id, title: `${b.name}: ${s.name.toLowerCase()} is held up`, text: s.hold});
    if (s.permit === 'missing' && s.start <= today + 5) out.push({kind: 'permit', day: s.start, boat: b.id, stage: s.id, title: `${b.name} needs a hot work permit`, text: `${s.name} starts ${say(s.start)}.`});
    for (const n of needs(b, s)) if (!isDone(n) && endOf(n) > s.start) out.push({kind: 'order', day: s.start, boat: b.id, stage: s.id, title: `${b.name}: wrong order`, text: `${s.name} starts before ${n.name.toLowerCase()} is finished.`});
  }
  for (const c of state.crews) {
    const l = load(state, c.id), over = [...l].filter(([d, n]) => d >= today && d < soon && n > c.people).map(([d]) => d).sort((x, y) => x - y);
    for (let i = 0; i < over.length;) { let j = i; while (over[j + 1] === over[j] + 1) j++; const most = Math.max(...over.slice(i, j + 1).map(d => l.get(d))); out.push({kind: 'crew', day: over[i], crew: c.id, title: `Not enough ${c.name.toLowerCase()}`, text: `${say(over[i])}${j > i ? ' to ' + say(over[j]) : ''}: ${most} needed, ${c.people} in the crew.`}); i = j + 1; }
  }
  for (const lift of state.lifts) {
    for (const b of state.boats) for (const s of b.stages) if (s.lift === lift.id && s.start > today) {
      const about = {kind: 'lift', day: s.start, boat: b.id, stage: s.id};
      if (!carries(lift, b.length, b.info?.weight)) out.push({...about, title: `${b.name} is too big for ${lift.name}`, text: `${s.name}, ${say(s.start)}. Choose another lift.`, fit: true});
      if (!liftDay(state, s.start)) out.push({...about, title: `${b.name}: no lifts on this day`, text: `${s.name}, ${say(s.start, {weekday: 'long', day: 'numeric', month: 'short'})}. Your rules say no lifts then.`});
    }
    for (const [d, n] of liftUse(state, lift.id)) if (d > today && n > lift.perDay) out.push({kind: 'lift', day: d, title: `Too many boats for ${lift.name}`, text: `${say(d)}: ${n} booked, ${lift.perDay} allowed in a day.`});
  }
  for (const place of state.places) { const l = stays(state, place); l.forEach((x, i) => { if (i && l[i - 1].to > x.from) out.push({kind: 'place', day: x.from, boat: x.boat.id, title: `${place} is booked twice`, text: `${l[i - 1].boat.name} and ${x.boat.name}, ${say(x.from)}.`}); }); }
  // Dust or sparks beside wet paint, outside the sheds.
  for (const [p, q] of state.neighbours) for (const [x, y] of [[p, q], [q, p]]) for (const s of boatOf(state, x).stages) for (const w of boatOf(state, y).stages) {
    const from = Math.max(s.start, w.start, today), to = Math.min(endOf(s), endOf(w)) - 1;
    if (s.risk && s.risk !== 'wet' && w.risk === 'wet' && !isDone(s) && !isDone(w) && from <= to && [x, y].every(id => placeOn(boatOf(state, id), from) === 'Hardstand')) out.push({kind: 'near', day: from, boat: x, stage: s.id, title: `${s.risk === 'hot' ? 'Sparks' : 'Dust'} beside wet paint`, text: `${boatOf(state, x).name} (${s.name.toLowerCase()}) is next to ${boatOf(state, y).name} (${w.name.toLowerCase()}), ${say(from)}${to > from ? ' to ' + say(to) : ''}.`});
  }
  for (const b of state.boats) if (b.promised != null && lastDay(b) > b.promised) out.push({kind: 'late', day: b.promised, boat: b.id, title: `${b.name} will miss its date`, text: `Promised ${say(b.promised)}. The plan says ${say(lastDay(b))}.`});
  return out.sort((a, b) => a.day - b.day);
}
export function progress(boat, today) {
  let all = 0, done = 0;
  for (const s of boat.stages) { const w = s.days * s.people; all += w; done += w * (isDone(s) ? 1 : s.done || 0); }
  return done / all;
}
