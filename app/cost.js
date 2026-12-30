// The money rules of a yard. No page here, so they can be tested alone. All amounts are before tax.
// A price is worked out by the shared rules in family/price.js. This file says what goes in: the plan of a stage, or what is really used.
// A stage has a budget {hours, material, outside, price}. What is really used comes from state.time (hours) and state.costs (orders and invoices).
import {isDone} from './plan.js';
import {totals, round as near} from './family/price.js';
export const STEP = 10; // a price that the app works out is a whole number of tens
export const DAY = 8; // hours that one person works in a day
export const KINDS = {material: 'Materials', outside: 'Outside company', other: 'Other'};
const sum = (list, f) => list.reduce((n, x) => n + (f(x) || 0), 0), round = n => near(n, STEP);

// Usual tasks inside a stage, with their share of the hours, and usual materials and outside costs. [pattern, tasks, material, outside]; money grows with the size of the boat.
const USUAL = [
  [/^lift out/i, ['Check weight and slings', 1, 'Lift and move', 2, 'Block and chock', 1]],
  [/^launch/i, ['Check hull fittings', 1, 'Lift and move', 2, 'Float and look for leaks', 1]],
  [/^strip and survey/i, ['Remove loose gear', 3, 'Open the linings', 3, 'Thickness test of the hull', 3, 'Write the survey report', 1], 5, 28],
  [/^wash and survey/i, ['Pressure wash', 1, 'Hull survey', 2, 'Write the survey report', 1], 3, 30],
  [/^metal repairs|^weld/i, ['Cut out bad metal', 2, 'Fit new metal', 3, 'Weld', 4, 'Test the welds', 1, 'Grind flush', 2], 95, 12],
  [/^fairing/i, ['Blast and clean', 2, 'First filler', 3, 'Long-board sanding', 4, 'Second filler', 2, 'Primer coats', 2], 130, 45],
  [/^(primer and )?topcoat|^mask|^paint/i, ['Mask', 2, 'Primer', 2, 'First coat', 2, 'Final coats', 3, 'Remove masks and check gloss', 1], 190],
  [/^fill and sand|^wash and sand/i, ['Wash', 1, 'Fill', 3, 'Sand', 4], 25],
  [/antifoul/i, ['Sand and clean', 2, 'Mask the waterline', 1, 'First coat', 2, 'Second coat', 2], 65],
  [/^engine service/i, ['Drain and strip', 2, 'Pumps and coolers', 3, 'Seals and hoses', 3, 'Put together', 4, 'Test run', 1], 110],
  [/^engine out/i, ['Disconnect', 2, 'Lift the engine out', 2, 'Clean the engine beds', 1], 5],
  [/^engine in/i, ['Fit new mounts', 2, 'Lift the engine in', 1, 'Align the shaft', 2, 'Connect and test', 3], 1700],
  [/^new cabling|^fit electronics/i, ['Remove old cable', 2, 'Run new cable', 4, 'Connect the panels', 3, 'Test the circuits', 1], 160],
  [/^shaft out/i, ['Disconnect the shaft', 1, 'Pull the shaft', 2, 'Measure wear', 1], 5, 20],
  [/^shaft/i, ['Fit new seals', 2, 'Fit the shaft', 2, 'Align', 2], 70],
  [/^propellers/i, ['Remove propellers', 2, 'Polish and balance', 3, 'New anodes', 1, 'Fit propellers', 2], 22, 18],
  [/^generator|^rebuild|^test run/i, ['Take apart', 2, 'Change worn parts', 4, 'Put together', 3], 45],
  [/^rig service/i, ['Take the rig apart', 2, 'Crack test', 2, 'New rod rigging', 4, 'Put together', 2], 150, 15],
  [/^repair|^rudder/i, ['Cut back the damage', 2, 'Laminate or fit parts', 4, 'Fair and sand', 2], 60],
  [/^sea trial/i, ['Harbour checks', 1, 'Speed and load run', 2, 'Write the trial report', 1]],
  [/fittings|deck gear/i, ['Set out the parts', 1, 'Fit and seal', 4, 'Check', 1], 14],
];
const usual = name => USUAL.find(([p]) => p.test(name)) ?? [null, ['Prepare', 1, 'Do the work', 5, 'Check and clean up', 1], 10];
// The yard's rates, as the shared price rules want them.
export const rates = state => ({markup: state.money.markup / 100, tax: state.money.tax / 100, taxName: state.money.taxName});
// A stage is one line of an estimate, with the rates of its own crew. A lift is a second line, because it has no markup. set: a price that is agreed already; it wins, it is never rounded, and it holds the lift too.
export function estimate(crew, {hours = 0, material = 0, outside = 0}, {name = 'Work', lift = null, step = STEP, set = null} = {}) {
  const lines = [{id: 'work', name, unit: 'each', qty: 1, hours, mat: material, out: outside, charge: crew?.price ?? 0, wage: crew?.cost ?? 0, ...(set === null ? {} : {rate: set})}];
  if (lift?.fee && set === null) lines.push({id: 'lift', name: lift.name, unit: 'each', qty: 1, rate: lift.fee, hours: 0});
  return {step: set === null ? step : null, sections: [{id: 'stage', name, lines}]};
}
export const priceOf = (state, crew, budget, more) => totals(estimate(crew, budget, more), rates(state));
// A bill keeps the tax and the time to pay of the day it is made, so new yard rules do not change a bill that the owner has.
const terms = state => ({tax: state.money.tax, taxName: state.money.taxName, terms: state.money.terms});
export const newBill = (state, bill) => ({id: Math.max(1040, ...state.bills.map(x => x.id)) + 1, day: state.today, state: 'sent', ...terms(state), ...bill});
// Bills that an older version saved without these values get the ones that the yard has now. Changes `state`.
export function keepTerms(state) { state.bills = state.bills.map(x => ({...terms(state), ...x})); return state; }
// The amounts of a bill, with its own tax.
export const billTotals = bill => totals({sections: [{id: 'bill', name: '', lines: bill.items.map((x, i) => ({id: `i${i}`, name: x.name, unit: 'each', qty: 1, rate: x.amount}))}]}, {markup: 0, tax: bill.tax / 100, taxName: bill.taxName});
const liftOf = (state, s) => state.lifts.find(l => l.id === s.lift), crewOf = (state, id) => state.crews.find(c => c.id === id);
export const extraHours = x => (x.days ?? 0) * x.people * DAY;
// The owner agreed to a price. If the office did not say what the materials cost, what is left after the hours pays for them.
function extraBudget(state, x) {
  const hours = extraHours(x), work = priceOf(state, crewOf(state, x.crew), {hours}, {step: null}).net, said = x.material != null || x.outside != null;
  return {hours, material: said ? x.material ?? 0 : round(Math.max(0, (x.price - work) / (1 + rates(state).markup))), outside: x.outside ?? 0, price: x.price};
}
// Gives tasks and a budget to each stage that has none, for example after a booking or agreed extra work. Changes `state`.
export function fill(state) {
  for (const b of state.boats) for (const s of b.stages) {
    const [, tasks, material = 0, outside = 0] = usual(s.name), size = b.length ** 2 / 10, hours = s.days * s.people * DAY;
    if (!s.budget) {
      const x = s.extra && state.extras.find(x => x.id === s.id), m = {hours: s.crew === 'own' ? 0 : hours, material: s.crew === 'own' ? 0 : round(material * size), outside: round(outside * size)};
      s.budget = x ? extraBudget(state, x) : {...m, price: priceOf(state, crewOf(state, s.crew), m, {lift: liftOf(state, s)}).net};
    }
    if (!s.tasks) {
      const all = sum(tasks, w => +w), names = tasks.filter((_, i) => i % 2 === 0);
      s.tasks = names.map((name, i) => ({id: `${s.id}t${i + 1}`, name, hours: Math.max(1, Math.round(s.budget.hours * tasks[i * 2 + 1] / all)), done: 0}));
      spread(s);
    }
  }
  return state;
}
// Keeps the tasks and the progress of a stage equal. spread: progress is known, so the first tasks are done first. gather: the tasks are known.
export function spread(s) { let left = s.done * sum(s.tasks, t => t.hours); for (const t of s.tasks) { t.done = isDone(s) ? 1 : Math.min(1, Math.max(0, left / t.hours)); left -= t.hours; } }
export function gather(s) { delete s.was; s.done = s.tasks.every(t => t.done === 1) ? 1 : Math.min(.99, sum(s.tasks, t => t.done * t.hours) / sum(s.tasks, t => t.hours)); }
// A crew says that a stage is finished. `was` keeps what it was before, so that a wrong tap can go back on the same day. Both change the stage.
export function finish(s, today) { s.was = {day: today, done: s.done, tasks: s.tasks.map(t => t.done)}; s.done = 1; spread(s); }
export const finishedOn = (s, today) => isDone(s) && s.was?.day === today;
// Why a crew cannot go back any more: the office works with it already. null: it can.
export const fixedBy = (state, s) => state.bills.some(b => b.items.some(i => i.row === s.id)) ? 'It is on a bill.' : s.signed ? `${s.signed.who} signed it.` : null;
export function reopen(s) { s.done = s.was.done; s.tasks.forEach((t, i) => { t.done = s.was.tasks[i]; }); delete s.was; }

// Wrong hours get the right number, or 0 takes them away. `was` keeps the first number, so that people can see the change. Changes `state`.
export function fixHours(state, id, hours) {
  const t = state.time.find(t => t.id === id); if (!t) return;
  if (!hours) { state.time = state.time.filter(x => x !== t); return; }
  const first = t.was ?? t.hours; t.hours = hours;
  if (hours === first) delete t.was; else t.was = first;
}

// One line for each stage, for each agreed extra that is not in the plan, and for costs that belong to no stage.
export function rows(state, b) {
  const time = state.time.filter(t => t.boat === b.id), costs = state.costs.filter(c => c.boat === b.id), bills = state.bills.filter(x => x.boat === b.id);
  const line = (id, name, crewId, budget, done, more = {}) => {
    const crew = crewOf(state, crewId), hours = sum(time.filter(t => t.stage === id), t => t.hours), labour = sum(time.filter(t => t.stage === id), t => t.hours * t.cost), mine = costs.filter(c => c.stage === id);
    const by = (kind, st) => sum(mine.filter(c => (kind === 'material' ? c.kind === kind : c.kind !== 'material') && c.state === st), c => c.amount), full = done === 1;
    const left = full ? 0 : more.left ?? (done >= .2 && hours ? hours / done - hours : budget.hours * (1 - done));
    const used = {labour, material: by('material', 'invoiced'), outside: by('outside', 'invoiced')}, ordered = {labour: 0, material: by('material', 'ordered'), outside: by('outside', 'ordered')};
    const end = k => full ? used[k] + ordered[k] : Math.max(budget[k], used[k] + ordered[k]);
    const rate = crew?.cost ?? 0, plan = priceOf(state, crew, budget, {set: budget.price}), forecast = {labour: labour + left * rate, material: end('material'), outside: end('outside')}, tot = o => o.labour + o.material + o.outside;
    const price = b.pay === 'hours' && !more.extra ? priceOf(state, crew, {hours: hours + left, material: forecast.material, outside: forecast.outside}, {lift: more.lift, step: null}).net : budget.price;
    const billed = sum(bills.flatMap(x => x.items).filter(i => i.row === id), i => i.amount), rest = near(price - billed), due = billed && Math.abs(rest) <= .01 ? 0 : rest; // one cent after a bill is only rounding: older bills lost it
    return {id, name, crew: crewId, done, extra: more.extra, budget, plan: {labour: plan.wages, material: plan.mat, outside: plan.out}, hours, hoursEnd: hours + left, left, used, ordered, forecast, price,
      planned: plan.cost, spent: tot(used), waiting: tot(ordered), final: tot(forecast), billed, due};
  };
  const out = b.stages.map(s => line(s.id, s.name, s.crew, s.budget, s.done, {extra: s.extra, left: s.left, lift: liftOf(state, s)}));
  for (const x of state.extras) if (x.boat === b.id && x.answer === 'yes' && !b.stages.some(s => s.id === x.id)) out.push(line(x.id, x.name, x.crew, extraBudget(state, x), 1, {extra: true}));
  if ([...time, ...costs].some(e => !out.some(r => r.id === e.stage))) out.push(line(null, 'Not for one stage', null, {hours: 0, material: 0, outside: 0, price: 0}, 1));
  return out;
}
export const ready = r => r.done === 1 && r.due > 0; // finished, and all or a part of its price is not on a bill yet
export function job(state, b) {
  const list = rows(state, b), t = k => sum(list, r => r[k]), price = t('price'), final = t('final'), bills = state.bills.filter(x => x.boat === b.id);
  const kinds = Object.fromEntries(['labour', 'material', 'outside'].map(k => [k, {planned: sum(list, r => r.plan[k]), spent: sum(list, r => r.used[k]), waiting: sum(list, r => r.ordered[k]), final: sum(list, r => r.forecast[k])}]));
  return {rows: list, kinds, price, extras: sum(list.filter(r => r.extra), r => r.price), planned: t('planned'), spent: t('spent'), waiting: t('waiting'), final, profit: price - final, margin: price ? (price - final) / price : 0,
    hours: t('hours'), hoursPlanned: sum(list, r => r.budget.hours), hoursEnd: t('hoursEnd'), billed: sum(bills, total), paid: sum(bills.filter(x => x.state === 'paid'), total), ready: sum(list.filter(ready), r => r.due),
    credit: near(sum(list.filter(r => r.done === 1 && r.due < 0), r => -r.due))}; // billed, but more than the work costs now: things came back
}
export const total = bill => sum(bill.items, i => i.amount);
export const dueDay = bill => bill.day + bill.terms;
export const overdue = (state, bill) => bill.state === 'sent' && dueDay(bill) < state.today;
// What a manager must look at in the money of a job, the largest amount first.
export function alerts(state) {
  const out = [];
  for (const b of state.boats) {
    const j = job(state, b);
    if (j.profit < 0) out.push({boat: b.id, amount: -j.profit, title: `${b.name} will lose money`, text: `The price is lower than the expected cost.`});
    for (const r of j.rows) if (r.final > r.planned * 1.1 && r.final - r.planned > 500) out.push({boat: b.id, amount: r.final - r.planned, title: `${b.name}: ${r.name.toLowerCase()} costs more than planned`, text: b.pay === 'hours' && !r.extra ? 'The owner pays for the hours. Tell them.' : r.hoursEnd > r.budget.hours * 1.1 ? `${Math.round(r.hoursEnd).toLocaleString('en-NZ')} hours, not ${Math.round(r.budget.hours).toLocaleString('en-NZ')}.` : 'Look at the orders and invoices.'});
  }
  for (const x of state.bills) if (overdue(state, x)) out.push({boat: x.boat, amount: total(x), bill: x.id, title: `Bill ${x.id} is not paid`, text: state.boats.find(b => b.id === x.boat).owner});
  return out.sort((a, b) => b.amount - a.amount);
}
// A file for a spreadsheet. A cell that a spreadsheet could run as a formula is made safe.
export const csv = table => table.map(r => r.map(v => { const t = typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&"); return /[",\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; }).join(',')).join('\r\n');
