// The price builder for an app without React: it gives HTML as text, with the classes of family.css. MIT licence.
//   const b = priceBuilder({ symbol: '$' });
//   page.innerHTML = b.lines(estimate, rates, { tools: (part) => '<button …>' }) + b.price(estimate, rates) + b.yours(estimate, rates);
//   onPrice(page, { line: ({ id }) => …, own: (n) => …, useWorked: () => … });
import { totals } from './price.js';
import { viewer } from './price-view.js';
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const svg = (d) => `<svg class="fam-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; // Lucide, ISC licence
const BELL = svg('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'), ALERT = svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>');

export function priceBuilder(options) {
  const v = viewer(options), w = v.words;
  const facts = (rows) => `<dl class="fam-facts">${rows.map(([a, b, strong]) => `<dt>${esc(a)}</dt><dd>${strong ? `<b>${esc(b)}</b>` : esc(b)}</dd>`).join('')}</dl>`;
  const note = (icon, tone, body) => `<div class="fam-note" data-tone="${tone}">${icon}<div>${body}</div></div>`;
  return {
    ...v,
    /** The parts with their lines. locked: nothing can be opened. tools(part): your own buttons under a part. heading: 'h2' or 'h3'. */
    lines(est, set, { locked = false, tools, heading: H = 'h2' } = {}) {
      const t = totals(est, set);
      const row = (r) => { const inside = `<span class="fam-price-name">${esc(r.l.name)}${r.extra ? ` <span class="fam-tag">${w.priceExtra}</span>` : ''}</span><span class="fam-price-amount">${r.lack === 'amount' ? '' : esc(v.amount(r.l))}</span><span class="fam-price-from">${esc(v.from(r.l, r))}</span><b class="fam-price-sell">${r.ready ? esc(v.cash(r.sell)) : `<span class="fam-state" data-tone="soon">${BELL}<span>${r.lack === 'amount' ? w.priceSize : w.priceNone}</span></span>`}</b>`;
        return `<li>${locked ? `<div class="fam-price-line">${inside}</div>` : `<button type="button" class="fam-price-line" data-price="line" data-id="${esc(r.id)}">${inside}</button>`}</li>`; };
      return `<div class="fam-price"><div class="fam-price-head" aria-hidden="true"><span>${w.priceWork}</span><span>${w.priceAmount}</span><span>${w.priceFrom}</span><span>${w.priceCol}</span></div>${t.parts.map((p) => `<section role="group" aria-label="${esc(p.name)}"><div class="fam-price-part"><${H}>${esc(p.name)}</${H}>${p.rows.length && p.rows.every((r) => r.extra) ? '' : `<span>${esc(v.cash(p.sell))}</span>`}</div>${p.rows.length ? `<ul>${p.rows.map(row).join('')}</ul>` : `<p class="fam-soft fam-small">${w.priceNoWork}</p>`}${tools ? `<div class="fam-line fam-price-tools">${tools(p)}</div>` : ''}</section>`).join('')}</div>`;
    },
    /** What the client pays, with a field for your own price. more: HTML at the end of the box. */
    price(est, set, { locked = false, more = '' } = {}) {
      const t = totals(est, set), gaps = v.gaps(t);
      return `<section class="fam-card fam-price-box" role="group" aria-label="${w.priceClient}"><p class="fam-soft">${w.priceClient}</p><p class="fam-figure">${esc(v.cash(t.total))}</p>${gaps.length ? note(BELL, 'soon', `<b>${w.priceNotAll}</b>${gaps.map((g) => `<br>${g}`).join('')}`) : ''}${locked ? '' : `<div class="fam-field"><label class="fam-label" for="price-own">${w.priceOwn}</label><input class="fam-input fam-price-own" id="price-own" inputmode="decimal" autocomplete="off" data-price="own" value="${v.plain(t.net)}"></div>${t.adjust ? `<button type="button" class="fam-btn" data-kind="quiet" data-price="useWorked">${w.priceUse}</button>` : ''}`}${facts(v.client(t, ''))}${more}</section>`;
    },
    /** What is left for you. Never show it to a client. */
    yours(est, set, { more = '' } = {}) {
      const t = totals(est, set);
      return `<section class="fam-card fam-price-box" role="group" aria-label="${w.priceYou}"><h3>${w.priceYou}</h3>${facts(v.yours(t))}${t.profit < 0 ? note(ALERT, 'late', `<b>${w.priceLoss}</b>`) : ''}${t.unknown.length ? `<p class="fam-soft fam-small">${esc(v.fill(w.priceUnknown, { n: v.num(t.unknown.length) }))}</p>` : ''}${more}</section>`;
    },
    /** The fields of one line, for inside your form. After it is on the page, call live(form, line, rates). Read it with read(data, line). */
    fields(l, set) {
      const f = (k, label, help = '') => `<div class="fam-field"><label class="fam-label" for="price-${k}">${esc(label)}</label><input class="fam-input" id="price-${k}" name="${k}" ${k === 'name' ? '' : 'inputmode="decimal"'} value="${esc(k === 'name' ? l.name : v.field(l, k))}" autocomplete="off">${help ? `<span class="fam-help">${help}</span>` : ''}</div>`;
      const unit = v.unit(l.unit), money = { money: v.symbol }, one = { one: v.forOne(l.unit) };
      return `<div class="fam-price-form">${f('name', w.priceWhat)}<div class="fam-pair">${f('qty', v.fill(w.priceHowMuch, { unit }))}${f('rate', v.fill(w.priceSet, money), v.fill(w.priceSetHelp, one))}</div><fieldset><legend>${esc(v.fill(w.priceOr, one))}</legend><div class="fam-price-three">${f('hours', w.priceHoursOne)}${f('mat', v.fill(w.priceMatOne, money))}${f('out', v.fill(w.priceOutOne, money))}</div></fieldset><label class="fam-option"><input class="fam-check" type="checkbox" name="option" ${l.option ? 'checked' : ''}><span>${w.priceOption}</span></label><output class="fam-price-live">${esc(v.sums(l, set))}</output></div>`;
    },
    live(form, l, set) { const out = form.querySelector('.fam-price-live'), show = () => { const r = v.read(Object.fromEntries(new FormData(form)), { ...l, name: l.name || '-' }); out.textContent = r.problem ?? v.sums(r.line, set); }; form.addEventListener('input', show); },
  };
}
/** Calls your functions when a person uses the builder. root can stay when you draw the page again. on: { line({id}), own(number), useWorked() } */
export function onPrice(root, on) {
  root.addEventListener('click', (e) => { const b = e.target.closest('button[data-price]'); if (b && root.contains(b) && !b.disabled) on[b.dataset.price]?.(b.dataset); });
  root.addEventListener('change', (e) => { if (e.target.dataset?.price !== 'own') return; const t = e.target.value.replace(/[^\d.\-]/g, ''), n = Number(t); on.own?.(t !== '' && Number.isFinite(n) && n >= 0 ? n : null); });
}
