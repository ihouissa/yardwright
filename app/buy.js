// The store buys: orders to suppliers, from "runs low" to "it is here". The rules are in store.js. The app sends nothing: a person copies the text.
import * as St from './store.js';
import * as P from './plan.js';
import {S, draw, toast, esc, icon, money, plural, day} from './app.js';
import {step, keeper, focus} from './shop.js';
const $ = s => document.querySelector(s), main = $('#main'), item = id => St.itemOf(S, id), iso = d => P.dateOf(d).toISOString().slice(0, 10), link = i => `<a href="#/store/thing/${i.id}">${esc(i.name)}</a>`;
// "today", "tomorrow", "on Thursday", "on 3 Mar"
export const when = d => d === S.today ? 'today' : d === S.today + 1 ? 'tomorrow' : `on ${d > S.today && d < S.today + 5 ? P.say(d, {weekday: 'long'}) : day(d)}`;
// What the crew and the store read about a thing that is on order, or '' if nothing comes.
export const comesSay = id => { const c = St.comes(S, id); return !c ? '' : c.buy.due < S.today ? `${St.amount(item(id), c.n)} is on order, but late` : `${St.amount(item(id), c.n)} comes ${when(c.buy.due)}`; };

let draft = null, asked = false;
const fresh = () => { const list = St.suggest(S), first = list.map(l => l.item.supplier).filter(Boolean), supplier = first.sort((a, b) => first.filter(x => x === b).length - first.filter(x => x === a).length)[0] ?? ''; return {supplier, due: '', note: '', lines: list.map(l => ({id: l.item.id, ask: l.ask, on: !l.item.supplier || l.item.supplier === supplier}))}; };
export function ordersPage() {
  const open = St.openBuys(S), done = S.store.buys.filter(b => b.state !== 'open').toReversed().slice(0, 8), low = St.suggest(S); if (!asked) draft = fresh();
  const card = b => { const late = b.due < S.today, i = l => item(l.item); return `<article class="req" data-buy="${b.id}" aria-label="Order ${b.id}"><header><b>${esc(b.supplier)}</b>${b.state === 'open' ? `<span class="fam-tag"${late ? ' data-tone="late"' : ''}>${late ? icon('warn') + 'Late: ' : ''}${late ? `it was due ${day(b.due)}` : `Comes ${when(b.due)}`}</span>` : `<span class="fam-state" data-tone="done">${icon(b.state === 'done' ? 'check' : 'close')}${b.state === 'done' ? 'Here' : 'Cancelled'}</span>`}<small>Order ${b.id}, ${esc(b.by)}, ${day(b.day)}</small></header>${b.note ? `<p>“${esc(b.note)}”</p>` : ''}
    <ul>${b.lines.map(l => `<li><span>${link(i(l))}${l.got ? `<small>${St.amount(i(l), l.got)} received</small>` : ''}${l.no ? `<small>${St.amount(i(l), l.no)} will not come</small>` : ''}</span><span class="fam-num">${St.amount(i(l), l.ask)}</span></li>`).join('')}</ul>
    ${b.state === 'open' ? `<div class="row"><a class="fam-btn" href="#/store/in">Goods are here</a><button class="fam-btn" data-kind="quiet" data-buying="close" data-id="${b.id}">${b.lines.some(l => l.got) ? 'The rest does not come' : 'Cancel the order'}</button></div>
    <details data-key="buy-${b.id}"><summary>Another day, or the text for the supplier${icon('turn').replace('fam-icon i', 'fam-icon i turn')}</summary><form class="fields" data-buyform="due" data-id="${b.id}"><label class="fam-field">Comes on<input class="fam-input" type="date" name="due" min="${iso(S.today)}" value="${iso(Math.max(b.due, S.today))}" required></label><button class="fam-btn">Save the day</button></form><label class="fam-field">Text for the supplier<textarea class="fam-input" rows="${b.lines.length + 5}" readonly>${esc(St.buyText(S, b, S.yard))}</textarea></label></details>` : ''}</article>`; };
  const total = draft.lines.filter(l => l.on).reduce((n, l) => n + l.ask * item(l.id).cost, 0), n = draft.lines.filter(l => l.on).length;
  return `<div class="lanes"><section><h2>On order <span class="fam-soft">${open.length}</span></h2>${open.map(card).join('') || '<p class="fam-soft">Nothing is on order.</p>'}${done.length ? `<h2>Before</h2>${done.map(card).join('')}` : ''}</section>
    <section><h2>New order</h2><p class="fam-soft fam-small">${low.length ? `${plural(low.length, 'thing runs', 'things run')} low and ${low.length === 1 ? 'is' : 'are'} not on order.` : 'Nothing that runs low is without an order.'} Yardwright sends nothing: you copy the text of the order.</p>
    <form data-buyform="new"><ul class="fam-list counts buys">${draft.lines.map(l => { const i = item(l.id); return `<li><label class="fam-option"><input class="fam-check" type="checkbox" data-line="${l.id}"${l.on ? ' checked' : ''}><span>${esc(i.name)}<small>${St.amount(i, i.stock)} there, low at ${St.amount(i, i.low)}${i.supplier ? `. ${esc(i.supplier)}` : ''}</small></span></label><input class="fam-input" type="number" inputmode="decimal" min="${i.step}" max="9999" step="${i.step}" value="${l.ask}" data-askfor="${l.id}" aria-label="How much ${esc(i.name)}"><small>${esc(St.amount(i, 2).slice(2))}</small></li>`; }).join('') || '<li><p>Add what you want to order.</p></li>'}</ul>
      <div class="scan addone"><label class="fam-field">Add another thing<input class="fam-input" name="more" list="buyNames" autocomplete="off"></label><button type="button" class="fam-btn" data-buying="add">Add</button></div><datalist id="buyNames">${S.store.items.filter(i => !i.off && !draft.lines.some(l => l.id === i.id)).map(i => `<option value="${esc(i.name)}">`).join('')}</datalist>
      <div class="fields"><label class="fam-field wide">Supplier<input class="fam-input" name="supplier" list="suppliers" required maxlength="60" value="${esc(draft.supplier)}" autocomplete="off"></label><datalist id="suppliers">${St.suppliers(S).map(x => `<option value="${esc(x)}">`).join('')}</datalist><label class="fam-field">Comes on<input class="fam-input" type="date" name="due" min="${iso(S.today)}" value="${esc(draft.due)}" required></label><label class="fam-field wide">Note<input class="fam-input" name="note" maxlength="200" value="${esc(draft.note)}" autocomplete="off"></label></div>
      <div class="row midrow"><button class="fam-btn" data-kind="main"${n ? '' : ' disabled'}>Order ${plural(n, 'thing')}</button><span class="fam-soft fam-small">About ${money(total)}</span></div></form></section></div>`;
}
// For "Goods in": what should come today or is late.
export const expected = () => { const l = St.openBuys(S).filter(b => b.due <= S.today); return l.length ? `<h2>Should be here</h2><ul class="fam-list due">${l.flatMap(b => b.lines.filter(x => St.toCome(x)).map(x => `<li><span><a href="#/store/in/${x.item}">${esc(item(x.item).name)}</a><small>Order ${b.id}, ${esc(b.supplier)}${b.due < S.today ? `, due ${day(b.due)}` : ''}</small></span><span class="fam-num">${St.amount(item(x.item), St.toCome(x))}</span></li>`)).join('')}</ul>` : ''; };
export const buysToday = () => { const l = St.openBuys(S).filter(b => b.due <= S.today), late = l.filter(b => b.due < S.today); return l.length ? `<a class="job" href="#/store/orders"><b${late.length ? ` class="fam-state" data-tone="late">${icon('warn')}` : '>'}${late.length ? `${plural(late.length, 'supplier')} late` : `${plural(l.length, 'delivery', 'deliveries')} due today`}</b><small>${(late.length ? late : l).map(b => `${esc(b.supplier)}: ${b.lines.filter(x => St.toCome(x)).map(x => esc(item(x.item).name)).join(', ')}`).join('; ')}.</small></a>` : ''; };

const read = () => { const f = $('[data-buyform=new]'); if (!f) return; asked = true; Object.assign(draft, {supplier: f.supplier.value, due: f.due.value, note: f.note.value}); };
main.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!t.closest('[data-buyform=new]')) return; read();
  if (d.askfor) { draft.lines.find(l => l.id === d.askfor).ask = +t.value; }
});
main.addEventListener('change', e => {
  const t = e.target, d = t.dataset; if (!t.closest('[data-buyform=new]')) return; read();
  if (d.line) { draft.lines.find(l => l.id === d.line).on = t.checked; draw(); focus(`[data-line="${d.line}"]`); }
  if (t.name === 'supplier' && St.suppliers(S).includes(t.value)) { for (const l of draft.lines) l.on = l.mine || !item(l.id).supplier || item(l.id).supplier === t.value; draw(); focus('[data-buyform=new] [name=due]'); } // the things that this supplier brings
});
const add = () => { const f = $('[data-buyform=new]'), i = St.search(S.store.items.filter(i => !i.off), f.more.value)[0]; if (!f.more.value.trim() || !i) return toast('Type the name of a thing.'); read(); const had = draft.lines.find(l => l.id === i.id); if (had) had.on = true; else draft.lines.push({id: i.id, ask: St.packFor(i, i.low || i.step), on: true, mine: true}); draw(); focus(`[data-askfor="${i.id}"]`); };
main.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'more') { e.preventDefault(); add(); } });
main.addEventListener('click', e => { const t = e.target.closest('[data-buying]'); if (!t) return; if (t.dataset.buying === 'add') add(); if (t.dataset.buying === 'close') step(s => St.closeBuy(s, t.dataset.id), 'Saved.'); });
main.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.buyform; if (!kind) return; e.preventDefault(); const due = P.dayOf(f.due.value); if (due === null) return toast('Choose a day from Monday to Friday.');
  if (kind === 'due') return void step(s => St.setDue(s, f.dataset.id, due), 'The crews see the new day.');
  read(); const was = draft; asked = false; if (step(s => St.buy(s, {supplier: was.supplier, note: was.note, due, lines: was.lines.filter(l => l.on).map(l => ({item: l.id, ask: l.ask}))}, keeper()), 'The order is saved. Copy its text for the supplier.')) { const d = $(`[data-buy="${S.store.buys.at(-1).id}"] details`); if (d) { d.open = true; d.scrollIntoView({block: 'nearest'}); } } else { asked = true; draft = was; }
});
