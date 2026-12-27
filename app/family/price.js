// The price rules of All Hands Build. Every app works out money with this file, so the same work has the same price everywhere.
// Plain JavaScript: no packages, no build step, no page. The rules in words are in price.md. MIT licence.
export const FORMAT = 'allhandsbuild-estimate', VERSION = 1;
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0), given = (n) => n != null, clean = (n) => n + 0; // no "minus zero"

/** To the nearest step, which is one cent if you do not say. Half goes away from zero: 2.345 is 2.35, and -2.345 is -2.35.
    The small extra puts back what a computer loses in numbers like 1.005. */
export function round(n, step = 0.01) {
  const near = n + Math.sign(n) * Math.max(1e-9, Math.abs(n) * 2 ** -50);
  return clean(step === 0.01 ? Math.round(near * 100) / 100 : Math.round(Math.round(near / step) * step * 1e6) / 1e6);
}

const RATES = ['charge', 'wage', 'markup', 'tax', 'taxName'];
/** The rates that a sent quote keeps. */
export const keepRates = (set) => Object.fromEntries(RATES.filter((k) => given(set?.[k])).map((k) => [k, set[k]]));
/** The rates of this estimate: its own when it has them, because it was sent. Else the ones of today. */
export const ratesOf = (est, set) => (est?.rates ? { ...set, ...est.rates } : set);

/** One line. `rate` is a set price for one unit. Without it, the price is made from hours, materials and outside cost.
    lack: 'amount' = we do not know how much. 'price' = nobody gave a price. Then the numbers are 0 and must not be shown as a price.
    known: do we know what the work costs us? */
export function line(l, set) {
  const charge = l.charge ?? set.charge, wage = l.wage ?? set.wage, markup = l.markup ?? set.markup ?? 0, built = given(l.hours) || given(l.mat) || given(l.out);
  const lack = !(l.qty > 0) ? 'amount' : !given(l.rate) && (!built || (l.hours > 0 && !given(charge))) ? 'price' : null;
  if (lack) return { ready: false, lack, known: false, sell: 0, cost: 0, hours: 0, mat: 0, out: 0 };
  const hours = l.qty * (l.hours ?? 0), mat = l.qty * (l.mat ?? 0), out = l.qty * (l.out ?? 0);
  const known = (!given(l.rate) || given(l.hours)) && (!hours || given(wage));
  const sell = given(l.rate) ? l.qty * l.rate : (hours ? hours * charge : 0) + (mat + out) * (1 + markup);
  return { ready: true, lack, known, sell: round(sell, l.step), cost: known ? round((hours ? hours * wage : 0) + mat + out) : 0, hours, mat: round(mat), out: round(out) };
}
export const lines = (est) => est.sections.flatMap((s) => s.lines);

/** A whole estimate. An extra counts only when its id is in `picks`.
    missing, unpriced: ids of lines with no amount or no price. They are not in the total, so `complete` is false.
    unknown: ids of lines with a set price and no cost. Then `profit` and `perHour` are null: a guess would look like a fact. */
export function totals(est, settings, picks = est.picks ?? []) {
  const rates = ratesOf(est, settings);
  const parts = est.sections.map((s) => { const rows = s.lines.map((l) => ({ id: l.id, l, extra: !!l.option, used: !l.option || picks.includes(l.id), ...line(l, rates) })); return { id: s.id, name: s.name, rows, sell: round(sum(rows.filter((r) => !r.extra), (r) => r.sell)) }; });
  const rows = parts.flatMap((p) => p.rows), used = rows.filter((r) => r.used), ids = (f) => used.filter(f).map((r) => r.id);
  const together = round(sum(used, (r) => r.sell)), worked = est.step ? round(together, est.step) : together, adjust = est.adjust ?? 0;
  const net = round(worked + adjust), tax = round(net * (rates.tax ?? 0)), total = round(net + tax), deposit = round((net + tax) * (est.deposit ?? 0));
  const add = (k) => round(sum(used, (r) => r[k])), hours = sum(used, (r) => r.hours), cost = add('cost'), mat = add('mat'), out = add('out');
  const missing = ids((r) => r.lack === 'amount'), unpriced = ids((r) => r.lack === 'price'), unknown = ids((r) => r.ready && !r.known), sure = !unknown.length;
  return {
    rates, parts, rows, count: used.length, missing, unpriced, unknown, complete: used.length > 0 && !missing.length && !unpriced.length,
    together, worked, adjust, net, tax, total, deposit, rest: round(total - deposit),
    hours, cost, wages: sure ? round(cost - mat - out) : null, mat, out, profit: sure ? round(net - cost) : null, perHour: sure && hours ? round((net - mat - out) / hours) : null,
  };
}

/** The price that a person types, before tax. The difference is kept, so the lines still add up. */
export function setPrice(est, set, price) { est.adjust = round(price - totals(est, set).worked); }
/** From now on the estimate keeps its rates, tax and day. */
export function send(est, set, day) { est.state = 'sent'; est.day = day; est.picks = []; est.rates = keepRates(set); }
/** Back to a draft: it takes the rates of today again. */
export function takeBack(est) { est.state = 'draft'; est.picks = []; delete est.rates; delete est.day; }

// ---- an estimate as a file, from one app to another ---------------------------------
const NUMS = ['hours', 'mat', 'out', 'rate', 'charge', 'wage', 'markup', 'step'], is = (n) => typeof n === 'number' && Number.isFinite(n), text = (t) => typeof t === 'string';
const only = (x, keys) => Object.fromEntries(keys.filter((k) => given(x[k])).map((k) => [k, x[k]]));
/** Only the fields in price.md go in the file, with the rates it was worked out with. It holds your costs, so it is not for a client. */
export function toFile(est, set, { app, currency }) {
  const t = totals(est, set);
  return {
    format: FORMAT, version: VERSION, app, currency, ...only(est, ['id', 'no', 'title', 'state', 'day', 'deposit', 'adjust', 'step']), rates: keepRates(t.rates), picks: [...(est.picks ?? [])],
    sections: est.sections.map((s) => ({ id: s.id, name: s.name, lines: s.lines.map((l) => ({ id: l.id, name: l.name, unit: l.unit, qty: l.qty ?? null, ...only(l, NUMS), option: !!l.option, ...only(l, ['from']) })) })),
    total: t.complete ? t.total : null,
  };
}
/** Reads such a file: an object or its text. Gives { estimate, problems }. With a problem, there is no estimate. */
export function readFile(file) {
  const problems = [], stop = () => ({ estimate: null, problems }); let x = file;
  if (text(file)) try { x = JSON.parse(file); } catch { problems.push('This is not an estimate file.'); return stop(); }
  if (x?.format !== FORMAT) { problems.push('This is not an estimate file.'); return stop(); }
  if (x.version !== VERSION) { problems.push(x.version > VERSION ? 'This file comes from a newer app. Update this one first.' : 'This file has no version that we know.'); return stop(); }
  const seen = new Set(), id = (v, what) => { if (!text(v) || !v) problems.push(`${what} has no id.`); else if (seen.has(v)) problems.push(`Two things have the id ${v}.`); seen.add(v); };
  const num = (o, k, what, low = 0) => { if (given(o[k]) && !(is(o[k]) && o[k] >= low)) problems.push(`${what}: ${k} is not a number that we can use.`); };
  if (!text(x.currency) || !x.currency) problems.push('The file does not say which currency it uses.');
  if (typeof x.rates !== 'object' || !x.rates) problems.push('The file has no rates.'); else for (const k of ['charge', 'wage', 'markup', 'tax']) num(x.rates, k, 'Rates');
  num(x, 'deposit', 'Estimate'); num(x, 'step', 'Estimate', 1e-9); num(x, 'adjust', 'Estimate', -Infinity);
  if (!Array.isArray(x.sections)) problems.push('The file has no parts.');
  else for (const s of x.sections) {
    id(s?.id, 'A part'); if (!Array.isArray(s?.lines)) { problems.push('A part has no lines.'); continue; }
    for (const l of s.lines) { const what = text(l?.name) && l.name ? l.name : 'A line'; id(l?.id, what); if (!text(l?.name)) problems.push('A line has no name.'); if (!text(l?.unit)) problems.push(`${what} has no unit.`); if (l) { num(l, 'qty', what); for (const k of NUMS) num(l, k, what, k === 'rate' ? -Infinity : k === 'step' ? 1e-9 : 0); } }
  }
  if (problems.length) return stop();
  const { format, version, total, ...est } = structuredClone(x); est.picks ??= [];
  const t = totals(est, est.rates), ours = t.complete ? t.total : null;
  if ((total ?? null) !== ours) { problems.push(`The total in the file is ${total ?? 'empty'}, but its lines give ${ours ?? 'no full price'}.`); return stop(); }
  return { estimate: est, problems };
}
