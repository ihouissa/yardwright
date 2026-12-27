// The price screens: the price of a stage, the price of extra work, and what an owner pays. The parts and the sums are shared with the other apps (family/price-builder.js).
// Yardwright decides what goes in: see estimate() in cost.js.
import * as P from './plan.js';
import * as C from './cost.js';
import {totals, setPrice} from './family/price.js';
import {priceBuilder, onPrice} from './family/price-builder.js';
import {priceEnglish} from './family/price-view.js';
import {S, esc, icon, crew, toast} from './app.js';
const $ = s => document.querySelector(s), main = $('#main'), num = v => Math.max(0, +v || 0), maybe = v => v === '' || v == null ? null : num(v);
const builder = words => priceBuilder({words: {...priceEnglish, priceLeft: 'Left before overheads', ...words}}), B = builder({priceClient: 'The owner pays'}), agreed = who => builder({priceClient: who, priceWorked: `Price before ${S.money.taxName}`}); // agreed: a price that nobody can change here
const field = (label, name, value, more = '') => `<label class="fam-field">${label}<input class="fam-input" type="number" inputmode="decimal" min="0" name="${name}" value="${value ?? ''}" ${more}></label>`;

// What a person has typed and not saved yet. It stays when the page is drawn again. price: null = the worked-out price.
let draft = null;
const start = (key, values) => { if (draft?.key !== key) draft = {key, ...values}; return draft; };
export const leave = () => { draft = null; };
addEventListener('hashchange', leave); // another page: what was not saved is gone, so it never looks saved

/* A stage */
const stageOf = (state, id) => state.boats.flatMap(b => b.stages).find(s => s.id === id), hourly = (b, s) => b.pay === 'hours' && !s.extra;
function stageNow(b, id) {
  const s = stageOf(S, id), row = C.rows(S, b).find(r => r.id === id), rate = C.rates(S), lift = S.lifts.find(l => l.id === s.lift), who = crew(s.crew), locked = hourly(b, s) || !!row.billed || !!s.extra; let est;
  if (hourly(b, s)) { // the price follows the work: what is used, and what is left of the plan
    const next = structuredClone(S), t = stageOf(next, id); Object.assign(t.budget, {hours: draft.hours, material: draft.material, outside: draft.outside}); if (draft.left == null) delete t.left; else t.left = draft.left;
    const r = C.rows(next, P.boatOf(next, b.id)).find(r => r.id === id); est = C.estimate(who, {hours: r.hoursEnd, material: r.forecast.material, outside: r.forecast.outside}, {name: s.name, lift, step: null});
  } else if (locked) est = C.estimate(who, draft, {name: s.name, set: s.budget.price});
  else { est = C.estimate(who, draft, {name: s.name, lift}); setPrice(est, rate, draft.price); }
  const why = hourly(b, s) ? 'The owner pays by the hour, so the price follows the hours.' : row.billed ? 'The price is on a bill, so it cannot change.' : s.extra ? 'The owner agreed to this price, so it cannot change.' : '';
  return {est, rate, locked, why, yours: !hourly(b, s)};
}
export function stagePanel(b, id) {
  const s = stageOf(S, id); if (!s) return '';
  const d = start(`stage ${id}`, {boat: b.id, id, ...s.budget, left: s.left ?? null}), now = stageNow(b, id), row = C.rows(S, b).find(r => r.id === id);
  return `<section id="pricing" class="pricing" aria-label="Price of ${esc(s.name)}"><header><h2>Price of ${esc(s.name)}</h2><button type="button" class="fam-btn" data-kind="quiet" data-icon data-do="edit" data-id="${id}" aria-label="Close">${icon('close')}</button></header>
    <form data-form="budget" data-id="${id}"><div class="made"><div data-part="lines">${lines(now)}</div>${now.why ? `<p class="fam-soft fam-small how">${now.why}</p>` : ''}
      <h3>The plan</h3><div class="fields">${field('Planned hours', 'hours', d.hours, 'step="any" required')}${field('Materials, $', 'material', d.material, 'step="any" required')}${field('Outside, $', 'outside', d.outside, 'step="any" required')}${s.done === 1 ? '' : field('Hours left', 'left', d.left, `step="any" placeholder="${Math.round(row.left)}"`)}</div>${s.done === 1 ? '' : '<p class="fam-soft fam-small how">Leave "Hours left" empty and the app works it out from the speed until now.</p>'}</div>
      <div class="boxes" data-part="boxes">${boxes(now)}</div><div class="row"><button class="fam-btn" data-kind="main">Save</button></div></form></section>`;
}
// What to save for the price of the stage, or null if it cannot change.
export const newPrice = (b, id) => { const now = stageNow(b, id); return now.locked ? null : draft.price; };

/* Extra work that a crew found */
function extraNow(x) {
  const hours = draft.days ? C.extraHours({days: draft.days, people: draft.people}) : null, rate = C.rates(S), est = C.estimate(crew(x.crew), {hours, material: draft.material, outside: draft.outside}, {name: x.name});
  if (draft.price != null) setPrice(est, rate, draft.price); return {est, rate, locked: false, yours: draft.material != null, hint: 'Add the materials to see what is left for you.'};
}
export function extraPanel(x) {
  const d = start(`extra ${x.id}`, {x: x.id, days: null, people: 1, material: null, outside: null, price: null}), now = extraNow(x), most = crew(x.crew).people;
  return `<form class="pricing" data-ask="${x.id}" aria-label="Price of ${esc(x.name)}"><div class="made"><div data-part="lines">${lines(now)}</div><div class="fields">${field('Days', 'days', d.days, 'min="1" max="60" step="1" required')}${field('People', 'people', d.people, `min="1" max="${most}" step="1" required`)}${field('Materials, $', 'material', d.material, 'step="any"')}${field('Outside, $', 'outside', d.outside, 'step="any"')}</div><p class="fam-soft fam-small how">You can also type only a price. What is left after the hours then pays for the materials.</p></div>
    <div class="boxes" data-part="boxes">${boxes(now)}</div><div class="row"><button class="fam-btn" data-kind="main">Ask the owner</button></div></form>`;
}
// What to save, or null with a word to the person.
export function askedPrice(x) {
  const now = extraNow(x), t = totals(now.est, now.rate); if (!(t.net > 0)) { toast('Give a price.'); return null; }
  return {days: draft.days, people: Math.min(draft.people, crew(x.crew).people), price: t.net, ...(draft.material == null && draft.outside == null ? {} : {material: draft.material ?? 0, outside: draft.outside ?? 0})};
}
// The page of the owner: one agreed amount, with its tax.
export function ownerPrice(x) {
  return agreed('You pay').price(C.estimate(null, {}, {name: x.name, set: x.price}), C.rates(S), {locked: true});
}

/* The shared parts, and what a person does with them */
const lines = n => B.lines(n.est, n.rate, {locked: true, heading: 'h3'});
const boxes = n => (n.locked ? agreed('The owner pays') : B).price(n.est, n.rate, {locked: n.locked}) + (n.yours ? B.yours(n.est, n.rate, {more: '<p class="fam-soft fam-small">From the plan, not from the hours that are used.</p>'}) : n.hint ? `<p class="fam-soft fam-small">${n.hint}</p>` : '');
const now = () => draft.x ? extraNow(S.extras.find(x => x.id === draft.x)) : stageNow(P.boatOf(S, draft.boat), draft.id);
function refresh() {
  const box = $('.pricing'); if (!box || !draft) return; const n = now(), was = document.activeElement?.dataset?.price;
  box.querySelector('[data-part=lines]').innerHTML = lines(n); box.querySelector('[data-part=boxes]').innerHTML = boxes(n); if (was) (box.querySelector(`[data-price="${was}"]`) ?? box.querySelector('[data-price=own]'))?.focus({preventScroll: true});
}
main.addEventListener('input', e => { const k = e.target.name; if (!draft || !k || !e.target.closest('.pricing')) return; draft[k] = ['hours', 'people'].includes(k) || !draft.x && k !== 'left' ? num(e.target.value) : maybe(e.target.value); refresh(); });
onPrice(main, {
  own: n => { if (!draft) return; if (n === null) toast('Give a price.'); else draft.price = n; setTimeout(refresh, 200); }, // after the click that ended the typing: that button must not move away
  useWorked: () => { if (!draft) return; draft.price = null; if (!draft.x) { const n = C.estimate(crew(stageOf(S, draft.id).crew), draft, {lift: S.lifts.find(l => l.id === stageOf(S, draft.id).lift)}); draft.price = totals(n, C.rates(S)).worked; } refresh(); },
});
