// The store, behind the counter: what is on the shelves, one thing, new things, labels and the history. The rules are in store.js.
import * as St from './store.js';
import {find as look, labelOf} from './codes.js';
import {GROUPS} from './demo-store.js';
import {S, draw, toast, esc, icon, money, plural, day} from './app.js';
import {options, cents, step, keeper, focus} from './shop.js';
import {scanButton, onScan, qr} from './scan.js';
import * as P from './plan.js';
const $ = s => document.querySelector(s), main = $('#main'), item = id => St.itemOf(S, id), num = n => n.toLocaleString('en-NZ', {maximumFractionDigits: 3}), link = (i, t = i.name) => `<a href="#/store/thing/${i.id}">${esc(t)}</a>`;
export const UNITS = [['piece', 'Pieces'], ['L', 'Litres'], ['kg', 'Kilos'], ['metre', 'Metres'], ['roll', 'Rolls'], ['box', 'Boxes'], ['pack', 'Packs'], ['pair', 'Pairs'], ['cartridge', 'Cartridges']];
export const TABS = [['', 'Requests'], ['stock', 'Stock'], ['labels', 'Labels'], ['history', 'History']];
const field = (label, name, more = '', wide = '') => `<label class="fam-field${wide}">${label}<input class="fam-input" name="${name}" autocomplete="off" ${more}></label>`, number = (label, name, value = '', more = '') => field(label, name, `type="number" inputmode="decimal" min="0" max="9999" step="any" value="${value}" ${more}`);
const back = () => `<a class="parent" href="#/store/stock">${icon('back')}Stock</a>`;

/* Stock */
let find = '', onlyLow = false, shelf = '', which = '', shown = 60;
function stock() {
  const low = St.lowItems(S), value = S.store.items.reduce((n, i) => n + i.stock * i.cost, 0);
  return `<div class="tools2"><div class="scan"><label class="search"><span class="fam-hide">Find a thing, or scan its code</span>${icon('find')}<input class="fam-input" type="search" data-scan data-stockin="find" value="${esc(find)}" placeholder="Name or code" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>${scanButton()}</div><label class="tick fam-option"><input class="fam-check" type="checkbox" data-stockch="low"${onlyLow ? ' checked' : ''}>Only what runs low (${low.length})</label><p class="fam-soft fam-small how">On the shelves: ${money(value)}</p><a class="fam-btn atend" href="#/store/new">${icon('plus')}New thing</a></div>
    <div id="shelfNow">${shelfNow()}</div><div class="fam-scroll"><table class="fam-table table stock"><thead><tr><th>Thing</th><th class="hide">Shelf</th><th class="num">There</th><th class="num hide">Asked for</th><th class="num hide">Low at</th><th class="num hide">Price</th><th>State</th></tr></thead><tbody id="rows">${rows()}</tbody></table></div>`;
}
const shelfNow = () => shelf ? `<p class="now">Shelf ${esc(shelf)} <button class="fam-btn" data-stock="noshelf">${icon('close')}Show all shelves</button></p>` : '';
const mark = (i, w = St.wanted(S, i.id)) => w > i.stock ? `<span class="fam-state" data-tone="late">${icon('warn')}${St.amount(i, w - i.stock)} short</span>` : St.isLow(S, i) ? `<span class="fam-state" data-tone="soon">${icon('warn')}Low</span>` : `<span class="fam-state" data-tone="done">${icon('check')}Enough</span>`;
function rows() {
  const list = St.search(S.store.items, find).filter(i => (!onlyLow || St.isLow(S, i)) && (!shelf || i.shelf === shelf));
  return list.map(i => { const w = St.wanted(S, i.id); return `<tr><td>${link(i)}<small>${esc(i.group)}</small></td><td class="hide">${esc(i.shelf)}</td><td class="num">${St.amount(i, i.stock)}</td><td class="num hide">${w ? St.amount(i, w) : ''}</td><td class="num hide">${num(i.low)}</td><td class="num hide">${cents(i.cost)}</td><td>${mark(i, w)}</td></tr>`; }).join('') || `<tr><td colspan="7">${find ? 'Nothing found. Try another word, or scan the code.' : 'Nothing runs low.'}</td></tr>`;
}
const refresh = () => { if ($('#rows')) { $('#rows').innerHTML = rows(); $('#shelfNow').innerHTML = shelfNow(); } };

/* One thing */
const facts = list => `<dl class="fam-numbers facts">${list.map(([t, v, s]) => `<div><dt>${t}</dt><dd>${v}</dd>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</dl>`;
const pack = (i, c) => c.size === null ? 'Not known' : St.amount(i, c.size);
function thing(id) {
  const i = item(id); if (!i) return `${back()}<p>The store does not have this.</p>`;
  const w = St.wanted(S, i.id), u = esc(i.unit), moves = S.store.moves.filter(m => m.item === i.id).toReversed().slice(0, 5);
  return `${back()}<h2 class="name">${esc(i.name)}</h2><p class="fam-soft">${esc(i.group)}${i.shelf ? `. Shelf ${esc(i.shelf)}` : ''}</p>
    ${facts([['On the shelf', St.amount(i, i.stock), ''], ['Asked for', w ? St.amount(i, w) : 'Nothing'], ['Price for one', cents(i.cost)], ['State', mark(i, w), `Low at ${num(i.low)}`]])}
    <div class="three">
      <form class="fields" data-stockform="receive" data-id="${i.id}"><h3>Goods received</h3>${number(`How much, ${u}`, 'n', '', `required min="${i.step}" step="${i.step}"`)}${number('Price for one, $', 'cost', i.cost, 'required step="0.01"')}${field('From', 'from', 'maxlength="60"', ' wide')}<button class="fam-btn" data-kind="main">Put on the shelf</button></form>
      <form class="fields" data-stockform="correct" data-id="${i.id}"><h3>Correct the count</h3>${number(`There now, ${u}`, 'n', i.stock, 'required max="99999"')}${field('Why', 'why', 'list="reasons" required maxlength="120"')}<datalist id="reasons">${St.REASONS.map(r => `<option value="${r}">`).join('')}</datalist><button class="fam-btn">Correct it</button></form>
      <form class="fields" data-stockform="low" data-id="${i.id}"><h3>Warn me</h3>${number(`Low at, ${u}`, 'n', i.low, 'required')}<button class="fam-btn">Save</button></form></div>
    <h2>Codes</h2>${i.codes.length ? `<table class="fam-table table codes"><thead><tr><th>Code</th><th class="num">In one pack</th><th></th></tr></thead><tbody>${i.codes.map(c => `<tr><td>${esc(c.code)}</td><td class="num">${pack(i, c)}</td><td class="num"><button class="fam-btn" data-kind="quiet" data-stock="nocode" data-id="${i.id}" data-code="${esc(c.code)}" aria-label="Remove code ${esc(c.code)}">Remove</button></td></tr>`).join('')}</tbody></table>` : '<p>No code yet. Scan the pack, or print a label.</p>'}
    <form class="fields codeform" data-stockform="code" data-id="${i.id}">${field('Another code', 'code', 'data-scan required maxlength="200" autocapitalize="off" spellcheck="false"', ' wide')}${number(`In one pack, ${u}`, 'size', '', `min="${i.step}" step="${i.step}"`)}<button class="fam-btn">Add</button>${scanButton()}<a class="fam-btn" href="#/store/labels/${i.id}">${icon('print')}Print a label</a></form>
    <h2>Last changes</h2>${moves.length ? `<table class="fam-table table moves"><tbody>${moves.map(m => moveRow(m, true)).join('')}</tbody></table>` : '<p>Nothing yet.</p>'}<div class="row"><button class="fam-btn" data-stock="log" data-id="${i.id}">All changes</button></div>`;
}

/* A code that nobody knows, or a new thing without a code */
let near = '';
function fresh(code) {
  const known = code && look(S, code);
  if (known?.kind === 'thing') return `${back()}<p>This code is on ${link(known.item)}.</p>`;
  return `${back()}<h2 class="name">${code ? 'New code' : 'New thing'}</h2>${code ? `<p>The store does not know <b class="code">${esc(code)}</b>. Is it one you already have, or a new thing?</p>
    <h2>One you already have</h2><form class="fields" data-stockform="known" data-code="${esc(code)}">${field('Name', 'near', `type="search" data-stockin="near" value="${esc(near)}"`, ' wide')}<fieldset id="nearList" class="near"><legend class="fam-hide">Which one?</legend>${nearby()}</fieldset>${number('In one pack', 'size', '', 'step="0.5"')}<button class="fam-btn">Add the code to it</button></form><h2>A new thing</h2>` : ''}
    <form class="fields" data-stockform="new">${field('Name', 'name', 'required maxlength="60"', ' wide')}<label class="fam-field">Group<select class="fam-input" name="group">${options(GROUPS.map(g => [g, g]))}</select></label><label class="fam-field">Counted in<select class="fam-input" name="unit">${options(UNITS)}</select></label>${field('Shelf', 'shelf', 'maxlength="12"')}${number('There now', 'stock', 0, 'required')}${number('Low at', 'low', 0, 'required')}${number('Price for one, $', 'cost', '', 'required step="0.01"')}${field('Code', 'code', `value="${esc(code)}" maxlength="200" ${code ? '' : 'data-scan'} autocapitalize="off" spellcheck="false"`, ' wide')}${number('In one pack', 'size', '', 'step="0.5"')}<button class="fam-btn" data-kind="main">Add to the store</button>${code ? '' : scanButton()}</form><p class="fam-soft fam-small how">"In one pack": a can of 5 litres is 5. The stock is always in one unit.</p>`;
}
const nearby = () => near.trim() ? St.search(S.store.items, near).slice(0, 6).map((i, n) => `<label class="fam-option"><input class="fam-radio" type="radio" name="item" value="${i.id}"${n ? '' : ' checked'}><span>${esc(i.name)} <small class="fam-soft">${esc(i.shelf ? 'shelf ' + i.shelf + ', ' : '')}${esc(i.unit)}</small></span></label>`).join('') || '<p>Nothing found.</p>' : '';

/* Labels with a QR code, for things and for shelves */
let pick = 'none', copies = 1;
const wantedLabels = id => { const one = id && item(id), things = one ? [one] : pick === 'shelves' ? [] : S.store.items.filter(i => pick === 'all' || !i.codes.length); return (one || pick !== 'shelves' ? things.map(i => ({code: labelOf('thing', i.id), name: i.name, small: i.shelf ? `Shelf ${i.shelf}` : ''})) : St.shelves(S).map(s => ({code: labelOf('shelf', s), name: `Shelf ${s}`, small: ''}))).flatMap(l => Array(copies).fill(l)); };
function labels(id) {
  const list = wantedLabels(id);
  return `<div class="tools2 noprint">${id && item(id) ? `<p>One label for <b>${esc(item(id).name)}</b>. <a href="#/store/labels">Other labels</a></p>` : `<label class="fam-field">Print for<select class="fam-input" data-stockch="pick">${options([['none', 'Things without a code'], ['all', 'All things'], ['shelves', 'All shelves']], pick)}</select></label>`}<label class="fam-field copies">Copies<input class="fam-input" type="number" min="1" max="50" value="${copies}" data-stockch="copies"></label><button class="fam-btn" data-kind="main" data-stock="print"${list.length ? '' : ' disabled'}>${icon('print')}Print ${plural(list.length, 'label')}</button></div>
    <p class="fam-soft fam-small how noprint">For A4 sheets with 24 labels of 70 x 37 mm, or normal paper. Print at 100 %. The labels work in this app only.</p><div class="labels">${list.map(l => `<div class="lab" data-code="${esc(l.code)}"><i></i><span><b>${esc(l.name)}</b><small>${esc(l.small)}</small><small>${esc(l.code)}</small></span></div>`).join('') || '<p>Every thing has a code.</p>'}</div>`;
}
async function drawCodes() { // the maker of QR codes loads only here
  const made = new Map(); try { for (const l of document.querySelectorAll('.lab')) { const c = l.dataset.code; if (!made.has(c)) made.set(c, await qr(c)); if (l.isConnected) l.firstChild.innerHTML = made.get(c); } $('.labels')?.setAttribute('data-ready', ''); } catch { toast('The codes could not be made. Load the page again.'); }
}

/* History */
const moveRow = (m, one) => { const i = item(m.item), o = m.order && St.orderOf(S, m.order); return `<tr><td>${day(m.day)}</td>${one === true ? '' : `<td>${link(i)}</td>`}<td class="num">${m.qty > 0 ? '+' : '−'}${St.amount(i, Math.abs(m.qty))}</td><td>${esc(m.why)}<small class="onphone">${esc(m.by)}</small>${o ? `<small>Request ${o.id}, <a href="#/boat/${o.boat}/costs">${esc(P.boatOf(S, o.boat).name)}</a></small>` : ''}</td><td class="hide">${esc(m.by)}</td></tr>`; };
function history() {
  const list = S.store.moves.filter(m => !which || m.item === which).toReversed();
  return `<div class="tools2"><label class="fam-field">Thing<select class="fam-input" data-stockch="which">${options([['', 'Everything'], ...S.store.items.map(i => [i.id, i.name])], which)}</select></label></div><div class="fam-scroll"><table class="fam-table table moves"><thead><tr><th>Day</th><th>Thing</th><th class="num">Change</th><th>Why</th><th class="hide">Who</th></tr></thead><tbody>${list.slice(0, shown).map(m => moveRow(m)).join('')}</tbody></table></div>${list.length > shown ? '<div class="row"><button class="fam-btn" data-stock="older">Show older ones</button></div>' : ''}`;
}
export const stockPages = {stock: {tab: 'stock', html: stock}, thing: {tab: 'stock', html: thing}, new: {tab: 'stock', html: fresh}, labels: {tab: 'labels', html: labels, then: drawCodes}, history: {tab: 'history', html: history}};

/* What a code does on these pages */
onScan('.shop', (text, typed) => {
  const r = look(S, text), form = $('.codeform'), fill = $('[data-stockform=new] [name=code][data-scan]');
  if (form && r.kind === 'unknown' && !r.own) { form.code.value = r.code; form.size.focus(); return; }
  if (fill && r.kind === 'unknown' && !r.own) { fill.value = r.code; toast('The code is filled in.'); return; }
  if (r.kind === 'thing') { find = ''; const was = location.hash, to = `#/store/thing/${r.item.id}`; if (was === to) draw(); else location.hash = to; toast(`${r.item.name}${r.size ? `, pack of ${St.amount(r.item, r.size)}` : ''}`); return; }
  if (r.kind === 'shelf') { find = ''; onlyLow = false; shelf = r.shelf; if (location.hash === '#/store/stock') draw(); else location.hash = '#/store/stock'; return toast(`Shelf ${r.shelf}`); }
  if (r.own) return toast('This label is for something that is not in this store.');
  const hits = typed ? St.search(S.store.items, text) : [];
  if (typed && !/^\S*\d\S*$/.test(text)) { if (hits.length === 1) location.hash = `#/store/thing/${hits[0].id}`; return; } // a name, not a code
  find = ''; near = ''; location.hash = `#/store/new/${encodeURIComponent(r.code)}`;
});
main.addEventListener('click', e => {
  const t = e.target.closest('[data-stock]'); if (!t) return; const {id, stock: what, code} = t.dataset;
  ({noshelf: () => { shelf = ''; refresh(); focus('[data-scan]'); }, log: () => { which = id; location.hash = '#/store/history'; }, older: () => { shown += 60; draw(); }, print: () => print(), nocode: () => step(s => St.dropCode(s, id, code), 'The code is removed.')})[what]?.();
});
main.addEventListener('input', e => { const d = e.target.dataset; if (d.stockin === 'find') { find = e.target.value; refresh(); } if (d.stockin === 'near') { near = e.target.value; $('#nearList').innerHTML = `<legend class="fam-hide">Which one?</legend>${nearby()}`; } });
main.addEventListener('change', e => {
  const t = e.target, k = t.dataset.stockch;
  if (k === 'low') { onlyLow = t.checked; refresh(); } if (k === 'which') { which = t.value; shown = 60; draw(); } if (k === 'pick') { pick = t.value; draw(); } if (k === 'copies') { copies = Math.min(50, Math.max(1, Math.round(+t.value) || 1)); draw(); }
});
main.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.stockform; if (!kind) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), id = f.dataset.id, it = item(id), size = v.size ? +v.size : null;
  ({
    receive: () => step(s => St.receive(s, id, +v.n, keeper(), +v.cost, v.from), `${it.name}: ${St.amount(it, +v.n)} more on the shelf.`),
    correct: () => step(s => St.correct(s, id, +v.n, v.why, keeper()), `${it.name}: the count is corrected.`),
    low: () => step(s => St.setLow(s, id, +v.n), 'Saved.'),
    code: () => step(s => St.addCode(s, id, {code: v.code, size}), 'The code is added.'),
    known: () => { if (!v.item) return toast('Type a name and choose one.'); if (step(s => St.addCode(s, v.item, {code: f.dataset.code, size}), 'The code is added.')) location.hash = `#/store/thing/${v.item}`; },
    new: () => { const code = v.code.trim(); if (step(s => St.addItem(s, {...v, stock: +v.stock, low: +v.low, cost: +v.cost, codes: code ? [{code, size}] : []}, keeper()), `${v.name.trim()} is in the store.`)) location.hash = `#/store/thing/${S.store.items.at(-1).id}`; },
  })[kind]?.();
});
