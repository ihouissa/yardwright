// The store, behind the counter: what is on the shelves, one thing, new things, labels and the history. The rules are in store.js.
import * as St from './store.js';
import {find as look, labelOf} from './codes.js';
import {GROUPS} from './demo-store.js';
import {S, keep, draw, toast, esc, icon, money, plural, day} from './app.js';
import {options, cents, step, keeper, focus, date, lotSay} from './shop.js';
import * as Sh from './sheet.js';
import {ordersPage, expected, comesSay} from './buy.js';
import {scanButton, onScan, cameraOff, qr} from './scan.js';
import * as P from './plan.js';
const $ = s => document.querySelector(s), main = $('#main'), item = id => St.itemOf(S, id), num = n => n.toLocaleString('en-NZ', {maximumFractionDigits: 3}), link = (i, t = i.name) => `<a href="#/store/thing/${i.id}">${esc(t)}</a>`;
export const UNITS = [['piece', 'Pieces'], ['L', 'Litres'], ['kg', 'Kilos'], ['metre', 'Metres'], ['roll', 'Rolls'], ['box', 'Boxes'], ['pack', 'Packs'], ['pair', 'Pairs'], ['cartridge', 'Cartridges']];
export const TABS = [['', 'Requests'], ['stock', 'Stock'], ['orders', 'Orders'], ['in', 'Goods in'], ['count', 'Count'], ['labels', 'Labels'], ['history', 'History']];
const field = (label, name, more = '', wide = '') => `<label class="fam-field${wide}">${label}<input class="fam-input" name="${name}" autocomplete="off" ${more}></label>`, number = (label, name, value = '', more = '') => field(label, name, `type="number" inputmode="decimal" min="0" max="9999" step="any" value="${value}" ${more}`);
const back = () => `<a class="parent" href="#/store/stock">${icon('back')}Stock</a>`;

/* Stock */
const used = () => S.store.items.filter(i => !i.off);
let find = '', onlyLow = false, gone = false, shelf = '', which = '', shown = 60;
function stock() {
  const low = St.lowItems(S), dates = St.useSoon(S), value = S.store.items.reduce((n, i) => n + i.stock * i.cost, 0);
  return `<div class="tools2"><div class="scan"><label class="search"><span class="fam-hide">Find a thing, or scan its code</span>${icon('find')}<input class="fam-input" type="search" data-scan data-stockin="find" value="${esc(find)}" placeholder="Name or code" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>${scanButton()}</div><label class="tick fam-option"><input class="fam-check" type="checkbox" data-stockch="low"${onlyLow ? ' checked' : ''}>Only what runs low (${low.length})</label>${S.store.items.some(i => i.off) ? `<label class="tick fam-option"><input class="fam-check" type="checkbox" data-stockch="gone"${gone ? ' checked' : ''}>Not used any more</label>` : ''}${dates.length ? `<a href="#/store/dates">Use soon or out of date (${dates.length})</a>` : ''}<p class="fam-soft fam-small how">On the shelves: ${money(value)}</p><span class="atend two2"><a class="fam-btn" href="#/store/import">Import a list</a><a class="fam-btn" href="#/store/new">${icon('plus')}New thing</a></span></div>
    <div id="shelfNow">${shelfNow()}</div><div class="fam-scroll"><table class="fam-table table stock"><thead><tr><th>Thing</th><th class="hide">Shelf</th><th class="num">There</th><th class="num hide">Asked for</th><th class="num hide">Low at</th><th class="num hide">Price</th><th>State</th></tr></thead><tbody id="rows">${rows()}</tbody></table></div>`;
}
const shelfNow = () => shelf ? `<p class="now">Shelf ${esc(shelf)} <button class="fam-btn" data-stock="noshelf">${icon('close')}Show all shelves</button></p>` : '';
const ordered = i => { const c = comesSay(i.id); return c ? `<small>${c}</small>` : ''; };
const mark = (i, w = St.wanted(S, i.id)) => i.off ? '<span class="fam-state" data-tone="done">Not used any more</span>' : w > St.usableStock(S, i) ? `<span class="fam-state" data-tone="late">${icon('warn')}${St.amount(i, w - St.usableStock(S, i))} short</span>${ordered(i)}` : St.isLow(S, i) ? `<span class="fam-state" data-tone="soon">${icon('warn')}Low</span>${ordered(i)}` : `<span class="fam-state" data-tone="done">${icon('check')}Enough</span>`;
function rows() {
  const list = St.search(S.store.items, find).filter(i => !!i.off === gone && (!onlyLow || St.isLow(S, i)) && (!shelf || i.shelf === shelf));
  return list.map(i => { const w = St.wanted(S, i.id); return `<tr><td>${link(i)}<small>${esc(i.group)}</small></td><td class="hide">${esc(i.shelf)}</td><td class="num">${St.amount(i, i.stock)}${St.stopped(S, i) ? `<small class="bad">${St.amount(i, St.stopped(S, i))} out of date</small>` : ''}</td><td class="num hide">${w ? St.amount(i, w) : ''}</td><td class="num hide">${num(i.low)}</td><td class="num hide">${cents(i.cost)}</td><td>${mark(i, w)}</td></tr>`; }).join('') || `<tr><td colspan="7">${find ? 'Nothing found. Try another word, or scan the code.' : 'Nothing runs low.'}</td></tr>`;
}
const refresh = () => { if ($('#rows')) { $('#rows').innerHTML = rows(); $('#shelfNow').innerHTML = shelfNow(); } };

/* One thing */
const facts = list => `<dl class="fam-numbers facts">${list.map(([t, v, s]) => `<div><dt>${t}</dt><dd>${v}</dd>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</dl>`;
const pack = (i, c) => c.size === null ? 'Not known' : St.amount(i, c.size);
function thing(id) {
  const i = item(id); if (!i) return `${back()}<p>The store does not have this.</p>`;
  const w = St.wanted(S, i.id), u = esc(i.unit), lots = St.lotsOf(S, i.id), free = St.loose(S, i), moves = S.store.moves.filter(m => m.item === i.id).toReversed().slice(0, 5);
  return `${back()}<h2 class="name">${esc(i.name)}</h2><p class="fam-soft">${esc(i.group)}${i.shelf ? `. Shelf ${esc(i.shelf)}` : ''}</p>
    ${facts([['On the shelf', St.amount(i, i.stock), St.stopped(S, i) ? `${St.amount(i, St.stopped(S, i))} is out of date` : ''], ['Asked for', w ? St.amount(i, w) : 'Nothing'], ['Price for one', cents(i.cost)], ['State', mark(i, w), `Low at ${num(i.low)}`]])}
    ${i.off ? `<p class="fam-note"><span>The yard does not use this any more.</span> <button class="fam-btn" data-stock="again" data-id="${i.id}">Use it again</button></p>` : `<div class="row"><a class="fam-btn" data-kind="main" href="#/store/in/${i.id}">Goods received</a><a class="fam-btn" href="#/store/labels/${i.id}">${icon('print')}Print a label</a></div>`}
    ${lots.length ? `<h2>Batches</h2><p class="fam-soft fam-small how">The first date is used first.</p><table class="fam-table table codes"><thead><tr><th>Batch</th><th>Use by</th><th class="num">There</th></tr></thead><tbody>${lots.map(b => `<tr><td>${esc(b.batch || 'No number')}</td><td>${dateMark(b)}${b.ok ? `<small>Checked by ${esc(b.ok.by)}: ${esc(b.ok.why)}. The date was ${date(b.use) || 'not known'}.</small>` : ''}</td><td class="num">${St.amount(i, b.qty)}</td></tr>`).join('')}${free ? `<tr><td>No batch</td><td></td><td class="num">${St.amount(i, free)}</td></tr>` : ''}</tbody></table>` : ''}
    ${lots.filter(b => St.expired(S, b)).map(check).join('')}${gave(i)}
    <div class="three">
      <form class="fields" data-stockform="correct" data-id="${i.id}"><h3>Correct the count</h3>${lots.length ? `<label class="fam-field wide">Batch<select class="fam-input" name="lot" data-stockch="lot">${lots.map(b => `<option value="${b.id}" data-n="${b.qty}">${esc(b.batch || 'No number')}${b.use ? `, use by ${date(b.use)}` : ''}</option>`).join('')}<option value="" data-n="${free}">No batch</option></select></label>` : ''}${number(`There now, ${u}`, 'n', lots.length ? lots[0].qty : i.stock, 'required max="99999"')}${field('Why', 'why', 'list="reasons" required maxlength="120"')}<datalist id="reasons">${St.REASONS.map(r => `<option value="${r}">`).join('')}</datalist><button class="fam-btn">Correct it</button></form>
      <form class="fields" data-stockform="low" data-id="${i.id}"><h3>Warn me</h3>${number(`Low at, ${u}`, 'n', i.low, 'required')}<button class="fam-btn">Save</button></form>
      <form class="fields" data-stockform="change" data-id="${i.id}"><h3>Change it</h3>${field('Name', 'name', `required maxlength="60" value="${esc(i.name)}"`, ' wide')}${field('Group', 'group', `list="groups" maxlength="30" value="${esc(i.group)}"`)}<datalist id="groups">${St.groups(S, GROUPS).map(g => `<option value="${esc(g)}">`).join('')}</datalist>${field('Shelf', 'shelf', `maxlength="12" value="${esc(i.shelf)}"`)}<label class="fam-field">Counted in<select class="fam-input" name="unit"${St.unitFixed(S, i.id) ? ' disabled title="It has a history, so the unit stays."' : ''}>${options(UNITS, i.unit)}</select></label>${field('Other words for it', 'words', `maxlength="120" value="${esc(i.words)}"`, ' wide')}<label class="tick fam-option"><input class="fam-check" type="checkbox" name="dated"${i.dated ? ' checked' : ''}>It has a use-by date</label><button class="fam-btn">Save</button>${i.off ? '' : `<button type="button" class="fam-btn" data-kind="quiet" data-stock="off" data-id="${i.id}">Not used any more</button>`}</form></div>
    <h2>Codes</h2>${i.codes.length ? `<table class="fam-table table codes"><thead><tr><th>Code</th><th class="num">In one pack</th><th></th></tr></thead><tbody>${i.codes.map(c => `<tr><td>${esc(c.code)}</td><td class="num">${pack(i, c)}</td><td class="num"><button class="fam-btn" data-kind="quiet" data-stock="nocode" data-id="${i.id}" data-code="${esc(c.code)}" aria-label="Remove code ${esc(c.code)}">Remove</button></td></tr>`).join('')}</tbody></table>` : '<p>No code yet. Scan the pack, or print a label.</p>'}
    <form class="fields codeform" data-stockform="code" data-id="${i.id}">${field('Another code', 'code', 'data-scan required maxlength="200" autocapitalize="off" spellcheck="false"', ' wide')}${number(`In one pack, ${u}`, 'size', '', `min="${i.step}" step="${i.step}"`)}<button class="fam-btn">Add</button>${scanButton()}</form>
    <h2>Last changes</h2>${moves.length ? `<table class="fam-table table moves"><tbody>${moves.map(m => moveRow(m, true)).join('')}</tbody></table>` : '<p>Nothing yet.</p>'}<div class="row"><button class="fam-btn" data-stock="log" data-id="${i.id}">All changes</button></div>`;
}

/* Goods in: scan, how many packs, batch, date, shelf, then the next one */
let coming = {from: ''}, after = null;
function goodsIn(id) {
  const i = id && item(id), today = S.store.moves.filter(m => m.day === S.today && /^Received|^Wrong entry/.test(m.why)).toReversed().slice(0, 20);
  if (i && coming.id !== i.id) coming = {from: coming.from, id: i.id, size: i.codes[0]?.size ?? i.step, packs: 1, batch: '', use: ''};
  return `<div class="tools2"><div class="scan"><label class="fam-field">Scan the pack, or type a name<input class="fam-input" type="search" data-scan data-stockin="next" list="names" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></label>${scanButton()}</div><datalist id="names">${used().map(x => `<option value="${esc(x.name)}">`).join('')}</datalist><a class="fam-btn atend" href="#/store/import">Import a list</a></div>
    ${i && !i.off ? `<form class="fields goods" data-stockform="in" data-id="${i.id}"><h2 class="name">${link(i)} <small class="fam-soft" id="sum"></small></h2>${number('Packs', 'packs', coming.packs, 'required step="1" min="1"')}${number(`In one pack, ${esc(i.unit)}`, 'size', coming.size, `required min="${i.step}" step="${i.step}"`)}${field('Batch', 'batch', `maxlength="40" value="${esc(coming.batch)}" autocapitalize="characters"`)}${field(i.dated ? 'Use by' : 'Use by, if it has one', 'use', `type="date" value="${esc(coming.use ?? '')}"${i.dated ? ' required' : ''}`)}${field('Shelf', 'shelf', `maxlength="12" value="${esc(i.shelf)}"`)}${number(`Price for one ${esc(i.unit)}, $`, 'cost', i.cost, 'required step="0.01" max="100000"')}${field('From', 'from', `maxlength="60" list="from" value="${esc(coming.from)}"`)}<datalist id="from">${St.suppliers(S).map(x => `<option value="${esc(x)}">`).join('')}</datalist>${forOrder(i)}<button class="fam-btn" data-kind="main">Put on the shelf</button><a class="fam-btn" data-kind="quiet" href="#/store/in">Leave it</a></form>` : '<p class="fam-soft">Scan the same pack again to add one more. Scan a shelf label to choose the shelf.</p>' + expected()}
    <h2>Received today</h2>${today.length ? `<div class="fam-scroll"><table class="fam-table table moves"><tbody>${today.map(m => { const x = item(m.item), b = m.lot && St.lotOf(S, m.lot); return `<tr><td>${link(x)}${b ? `<small>${lotSay(b)}</small>` : ''}</td><td class="num">${m.qty > 0 ? '+' : '−'}${St.amount(x, Math.abs(m.qty))}</td><td>${esc(m.why)}</td><td class="num">${St.wasReceived(m) ? `<button class="fam-btn" data-kind="quiet" data-stock="undo" data-id="${m.id}" aria-label="Undo ${esc(x.name)}">Undo</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<p>Nothing yet.</p>'}`;
}
// Which order this delivery belongs to: the first one that waits for it.
const forOrder = i => { const l = St.openBuys(S).map(b => [b, b.lines.find(l => l.item === i.id && St.toCome(l))]).filter(x => x[1]); return l.length ? `<label class="fam-field wide">For order<select class="fam-input" name="buy">${options([...l.map(([b, x]) => [b.id, `Order ${b.id}, ${b.supplier}: ${St.amount(i, St.toCome(x))} to come`]), ['', 'Not for an order']], l[0][0].id)}</select></label>` : ''; };
function sum() { const f = $('.goods'); if (!f) return; const i = item(f.dataset.id), n = +f.packs.value * +f.size.value; $('#sum').textContent = n > 0 ? `${St.amount(i, n)} in all` : ''; Object.assign(coming, {packs: +f.packs.value, size: +f.size.value, batch: f.batch.value, use: f.use.value, from: f.from.value}); }

/* A list from a spreadsheet */
let sheet = null;
const SAYS = {new: ['New', 'done', 'plus'], code: ['New code', 'done', 'plus'], more: ['Goes with a row above', 'done', 'plus'], same: ['Stays as it is', 'wait', 'check'], bad: ['Problem', 'late', 'warn']};
function lists() {
  if (!sheet) return `${back()}<h2 class="name">Import a list</h2><p>From a spreadsheet, save the list as CSV. The first row must have the names of the columns. You see everything before it is saved.</p><div class="row"><label class="fam-btn file" data-kind="main">Choose a file<input type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" data-stockch="file"></label><button class="fam-btn" data-stock="example">Get an example</button></div>
    <h2>Or paste it</h2><form data-stockform="paste"><label class="fam-field"><span class="fam-hide">The rows, with the names of the columns first</span><textarea class="fam-input" name="text" rows="6" required placeholder="Name, Code, In one pack, Counted in, Shelf, There now"></textarea></label><div class="row"><button class="fam-btn">Check it</button></div></form>`;
  const list = Sh.check(S, sheet.rows, sheet.cols), n = k => list.filter(r => r.say === k).length, good = list.filter(r => ['new', 'code', 'more'].includes(r.say)), sorted = [...list].sort((a, b) => (b.say === 'bad') - (a.say === 'bad'));
  return `${back()}<h2 class="name">Check the list</h2><p>${plural(n('new'), 'new thing')}${n('code') ? `, ${plural(n('code'), 'new code')} for things you have` : ''}${n('same') ? `, ${n('same')} that stay as they are` : ''}. ${n('bad') ? `<b class="bad">${plural(n('bad'), 'row has a problem', 'rows have a problem')} and will be left out.</b>` : ''} Nothing is saved yet.</p>
    <div class="row"><button class="fam-btn" data-kind="main" data-stock="bring"${good.length ? '' : ' disabled'}>Add ${plural(good.length, 'row')} to the store</button><button class="fam-btn" data-stock="nosheet">Leave it</button></div>
    <h2>Which column is what</h2><div class="fields">${Object.entries(Sh.COLUMNS).map(([k, t]) => `<label class="fam-field">${t}<select class="fam-input" data-stockch="col" data-k="${k}">${options([['', 'Not in the list'], ...sheet.head.map((h, i) => [i, h || `Column ${i + 1}`])], sheet.cols[k])}</select></label>`).join('')}</div>
    <h2>Rows</h2><div class="fam-scroll"><table class="fam-table table"><thead><tr><th>Row</th><th>What happens</th><th>Name</th><th>Code</th><th class="num">There now</th><th class="num">Price</th><th>Shelf</th><th>Batch</th></tr></thead><tbody>${sorted.slice(0, 300).map(r => `<tr><td>${r.line}</td><td><span class="fam-state" data-tone="${SAYS[r.say][1]}">${icon(SAYS[r.say][2])}${SAYS[r.say][0]}</span>${r.why ? `<small>${esc(r.why)}</small>` : ''}</td><td>${esc(r.v.name)}<small>${esc(r.v.group)}</small></td><td>${esc(r.v.code)}${r.v.size ? `<small>${r.v.unit ? St.amount(r.v, r.v.size) : r.v.size} in one pack</small>` : ''}</td><td class="num">${Number.isFinite(r.v.stock) ? r.v.unit ? St.amount(r.v, r.v.stock) : r.v.stock : ''}</td><td class="num">${Number.isFinite(r.v.cost) ? cents(r.v.cost) : ''}</td><td>${esc(r.v.shelf)}</td><td>${esc(r.v.batch)}${typeof r.v.use === 'string' ? `<small>Use by ${date(r.v.use)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>${list.length > 300 ? `<p class="fam-soft">And ${list.length - 300} more rows.</p>` : ''}`;
}
function openSheet(text) {
  const rows = Sh.read(text); if (rows.length < 2) return toast('The list needs a first row with names, and rows below it.'); if (rows.length > 5001) return toast('At most 5,000 rows at a time.');
  sheet = {head: rows[0], rows: rows.slice(1), cols: Sh.columns(rows[0])}; if (!('name' in sheet.cols)) toast('Say which column has the name.'); draw(); scrollTo(0, 0);
}
async function fileText(file) { // UTF-8, or the older Windows letters that some spreadsheets still write
  const b = new Uint8Array(await file.arrayBuffer()); if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

/* Use-by dates */
const dateMark = b => { const d = St.daysLeft(S, b), t = date(St.goodUntil(b)); return d < 0 ? `<span class="fam-state" data-tone="late">${icon('warn')}Out of date since ${t}</span>` : d <= S.store.rules.soon ? `<span class="fam-state" data-tone="soon">${icon('clock')}Use soon: ${t}</span>` : t || 'No date'; };
const check = b => `<form class="fields check" data-stockform="ok" data-id="${b.id}"><p class="how"><b>${esc(item(b.item).name)}, ${esc(b.batch ? 'batch ' + b.batch : 'no batch number')}</b> is out of date. Nobody can take it. If a person checked it, for example with the maker, say so here.</p>${field('Good until', 'until', `type="date" required min="${St.todayOf(S)}"`)}${field('Why is it OK?', 'why', 'required maxlength="120"', ' wide')}<button class="fam-btn">It is checked</button><button type="button" class="fam-btn" data-kind="quiet" data-stock="bin" data-id="${b.id}">Throw it away</button></form>`;
const gave = i => { const all = S.store.lots.filter(b => b.item === i.id).flatMap(b => St.wentTo(S, b.id).map(x => ({b, ...x}))); return all.length ? `<h2>Which boat got which batch</h2><table class="fam-table table codes"><tbody>${all.slice(-20).toReversed().map(({b, order: o, qty}) => `<tr><td><a href="#/boat/${o.boat}/costs">${esc(P.boatOf(S, o.boat).name)}</a><small>Request ${o.id}, ${day(o.day)}</small></td><td>${lotSay(b)}</td><td class="num">${St.amount(i, qty)}</td></tr>`).join('')}</tbody></table>` : ''; };
function dates() {
  const list = St.useSoon(S), old = list.filter(b => St.expired(S, b)), soon = list.filter(b => !St.expired(S, b)), row = b => { const i = item(b.item); return `<tr><td>${link(i)}<small>${esc(b.batch ? 'Batch ' + b.batch : 'No batch number')}${i.shelf ? `, shelf ${esc(i.shelf)}` : ''}</small></td><td>${dateMark(b)}</td><td class="num">${St.amount(i, b.qty)}</td></tr>`; };
  return `${back()}<h2 class="name">Use-by dates</h2>${old.length ? `<h2>Out of date</h2>${old.map(check).join('')}` : ''}<h2>Use in the next ${S.store.rules.soon} days</h2>${soon.length ? `<table class="fam-table table codes"><tbody>${soon.map(row).join('')}</tbody></table>` : '<p>Nothing.</p>'}<p class="fam-soft fam-small how">You can change the number of days in the <a href="#/rules">Yard rules</a>.</p>`;
}

/* Count by shelf: scan the shelf, then the things. What the app expects stays hidden until the end */
let review = false;
function counting() {
  const c = S.store.count, rows = St.countRows(S), open = rows.filter(r => r.n === undefined), name = r => `${esc(r.item.name)}${r.lot ? `<small>${lotSay(St.lotOf(S, r.lot))}</small>` : rows.some(x => x.item === r.item && x.lot) ? '<small>No batch</small>' : ''}`;
  if (!c) { review = false; const list = St.shelves(S); return `<div class="tools2"><div class="scan"><label class="fam-field">Scan a shelf label, or type the shelf<input class="fam-input" type="search" data-scan autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label>${scanButton()}</div><button class="fam-btn atend" data-stock="shelflabels">${icon('print')}Print shelf labels</button></div>
    <table class="fam-table table codes"><thead><tr><th>Shelf</th><th class="num">Things</th><th>Last counted</th><th></th></tr></thead><tbody>${list.map(s => { const l = S.store.counted[s]; return `<tr><td>${esc(s)}</td><td class="num">${used().filter(i => i.shelf === s).length}</td><td>${l ? `${day(l.day)}<small>${esc(l.by)}</small>` : 'Not yet'}</td><td class="num"><button class="fam-btn" data-stock="count" data-id="${esc(s)}" aria-label="Count shelf ${esc(s)}">Count</button></td></tr>`; }).join('')}</tbody></table>`; }
  if (review) {
    const list = St.differences(S), off = list.filter(r => r.diff), worth = off.reduce((n, r) => n + r.diff * r.item.cost, 0);
    return `<h2 class="name">Shelf ${esc(c.shelf)}: check before you save</h2><p>${off.length ? `${plural(off.length, 'difference')}, worth ${worth < 0 ? '−' : '+'}${cents(Math.abs(worth))}.` : 'Everything is as expected.'}${open.length ? ` ${open.length} not counted: ${open.length === 1 ? 'it stays' : 'they stay'} as ${open.length === 1 ? 'it is' : 'they are'}.` : ''}</p>
      <div class="fam-scroll"><table class="fam-table table check2"><thead><tr><th>Thing</th><th class="num">Expected</th><th class="num">Counted</th><th class="num">Difference</th></tr></thead><tbody>${[...list].sort((a, b) => !!b.diff - !!a.diff).map(r => `<tr><td>${name(r)}${r.diff ? `<button class="link" data-stock="recount" data-id="${r.key}" aria-label="Count ${esc(r.item.name)} again">Count again</button>` : ''}</td><td class="num">${St.amount(r.item, r.was)}</td><td class="num">${St.amount(r.item, r.n)}</td><td class="num">${r.diff ? `<b class="bad">${r.diff > 0 ? '+' : '−'}${St.amount(r.item, Math.abs(r.diff))}</b>` : `<span class="fam-state" data-tone="done">${icon('check')}Same</span>`}</td></tr>`).join('')}</tbody></table></div>
      <div class="row"><button class="fam-btn" data-kind="main" data-stock="savecount">Save the count</button><button class="fam-btn" data-stock="more">Count more</button></div>`;
  }
  return `<h2 class="name">Shelf ${esc(c.shelf)}</h2><p id="howmany">${rows.length - open.length} of ${rows.length} counted. Each scan adds one pack. You can also type the number.</p><div class="scan countscan"><label class="fam-field">Scan a thing<input class="fam-input" type="search" data-scan autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></label>${scanButton('="many"')}</div>
    <form data-stockform="review"><ul class="fam-list counts">${rows.map(r => `<li><label><span>${name(r)}</span><input class="fam-input" type="number" inputmode="decimal" min="0" max="9999" step="${r.item.step}" value="${r.n ?? ''}" data-count="${r.key}" aria-label="Counted: ${esc(r.item.name)}${r.lot ? ', ' + lotSay(St.lotOf(S, r.lot)) : ''}"><small>${esc(St.amount(r.item, 2).slice(2))}</small></label></li>`).join('') || '<li>Nothing belongs on this shelf.</li>'}</ul><div class="row"><button class="fam-btn" data-kind="main">Show the differences</button><button type="button" class="fam-btn" data-kind="quiet" data-stock="stopcount">Stop without saving</button></div></form>`;
}
// A code while somebody counts. Gives back the words for under the camera.
function counted(text, typed) {
  const r = look(S, text), c = S.store.count, say = t => { toast(t); return t; };
  if (!c) { const s = r.kind === 'shelf' ? r.shelf : St.shelves(S).find(x => x.toLowerCase() === text.toLowerCase()); if (!s) return say(r.kind === 'thing' ? `Scan the shelf first. ${r.item.name} is on shelf ${r.item.shelf || 'not set'}.` : 'There is no such shelf.'); step(x => St.startCount(x, s, keeper())); return say(`Shelf ${s}`); }
  if (r.kind === 'shelf') return say(r.shelf === c.shelf ? `You count shelf ${c.shelf} now.` : `Finish shelf ${c.shelf} first.`);
  let i = r.kind === 'thing' ? r.item : null; if (!i && typed) { const hits = St.search(used().filter(x => x.shelf === c.shelf), text); if (hits.length === 1) i = hits[0]; } if (!i) return say('The store does not know this.');
  const rows = St.countRows(S).filter(x => x.item.id === i.id); if (!rows.length) return say(`${i.name} belongs on shelf ${i.shelf || 'not set'}, not here.`);
  const row = rows.length === 1 ? rows[0] : rows.find(x => r.batch && x.lot && St.lotOf(S, x.lot).batch.toLowerCase() === r.batch.toLowerCase()), at = k => $(`[data-count="${CSS.escape(k)}"]`);
  if (!row || !r.size) { cameraOff(); setTimeout(() => { const f = at((row ?? rows[0]).key); f?.focus(); f?.select(); }, 60); return say(row ? `Type how much ${i.name} there is.` : `${i.name}: type how much there is of each batch.`); }
  if (!step(x => St.setCount(x, row.key, r.size, true))) return ''; return say(`${i.name}: ${St.amount(i, S.store.count.lines[row.key].n)}`);
}

/* A code that nobody knows, or a new thing without a code */
let near = '';
function fresh(code) {
  const known = code && look(S, code);
  if (known?.kind === 'thing') return `${back()}<p>This code is on ${link(known.item)}.</p>`;
  return `${back()}<h2 class="name">${code ? 'New code' : 'New thing'}</h2>${code ? `<p>The store does not know <b class="code">${esc(code)}</b>. Is it one you already have, or a new thing?</p>
    <h2>One you already have</h2><form class="fields" data-stockform="known" data-code="${esc(code)}">${field('Name', 'near', `type="search" data-stockin="near" value="${esc(near)}"`, ' wide')}<fieldset id="nearList" class="near"><legend class="fam-hide">Which one?</legend>${nearby()}</fieldset>${number('In one pack', 'size', '', 'step="0.5"')}<button class="fam-btn">Add the code to it</button></form><h2>A new thing</h2>` : ''}
    <form class="fields" data-stockform="new">${field('Name', 'name', 'required maxlength="60"', ' wide')}<label class="fam-field">Group<select class="fam-input" name="group">${options(St.groups(S, GROUPS).map(g => [g, g]))}</select></label><label class="fam-field">Counted in<select class="fam-input" name="unit">${options(UNITS)}</select></label>${field('Shelf', 'shelf', 'maxlength="12"')}${number('There now', 'stock', 0, 'required')}${number('Low at', 'low', 0, 'required')}${number('Price for one, $', 'cost', '', 'required step="0.01"')}${field('Code', 'code', `value="${esc(code)}" maxlength="200" ${code ? '' : 'data-scan'} autocapitalize="off" spellcheck="false"`, ' wide')}${number('In one pack', 'size', '', 'step="0.5"')}<button class="fam-btn" data-kind="main">Add to the store</button>${code ? '' : scanButton()}</form><p class="fam-soft fam-small how">"In one pack": a can of 5 litres is 5. The stock is always in one unit.</p>`;
}
const nearby = () => near.trim() ? St.search(used(), near).slice(0, 6).map((i, n) => `<label class="fam-option"><input class="fam-radio" type="radio" name="item" value="${i.id}"${n ? '' : ' checked'}><span>${esc(i.name)} <small class="fam-soft">${esc(i.shelf ? 'shelf ' + i.shelf + ', ' : '')}${esc(i.unit)}</small></span></label>`).join('') || '<p>Nothing found.</p>' : '';

/* Labels with a QR code, for things and for shelves */
let pick = 'none', copies = 1;
const wantedLabels = id => { const one = id && item(id), things = one ? [one] : pick === 'shelves' ? [] : used().filter(i => pick === 'all' || !i.codes.length); return (one || pick !== 'shelves' ? things.map(i => ({code: labelOf('thing', i.id), name: i.name, small: i.shelf ? `Shelf ${i.shelf}` : ''})) : St.shelves(S).map(s => ({code: labelOf('shelf', s), name: `Shelf ${s}`, small: ''}))).flatMap(l => Array(copies).fill(l)); };
function labels(id) {
  const list = wantedLabels(id);
  return `<div class="tools2 noprint">${id && item(id) ? `<p>One label for <b>${esc(item(id).name)}</b>. <a href="#/store/labels">Other labels</a></p>` : `<label class="fam-field">Print for<select class="fam-input" data-stockch="pick">${options([['none', 'Things without a code'], ['all', 'All things'], ['shelves', 'All shelves']], pick)}</select></label>`}<label class="fam-field copies">Copies<input class="fam-input" type="number" min="1" max="50" value="${copies}" data-stockch="copies"></label><button class="fam-btn" data-kind="main" data-stock="print"${list.length ? '' : ' disabled'}>${icon('print')}Print ${plural(list.length, 'label')}</button></div>
    <p class="fam-soft fam-small how noprint">For A4 sheets with 24 labels of 70 x 37 mm, or normal paper. Print at 100 %. The labels work in this app only.</p><div class="labels">${list.map(l => `<div class="lab" data-code="${esc(l.code)}"><i></i><span><b>${esc(l.name)}</b><small>${esc(l.small)}</small><small>${esc(l.code)}</small></span></div>`).join('') || '<p>Every thing has a code.</p>'}</div>`;
}
async function drawCodes() { // the maker of QR codes loads only here
  const made = new Map(); try { for (const l of document.querySelectorAll('.lab')) { const c = l.dataset.code; if (!made.has(c)) made.set(c, await qr(c)); if (l.isConnected) l.firstChild.innerHTML = made.get(c); } $('.labels')?.setAttribute('data-ready', ''); } catch { toast('The codes could not be made. Load the page again.'); }
}

/* History */
const moveRow = (m, one) => { const i = item(m.item), o = m.order && St.orderOf(S, m.order); return `<tr><td>${day(m.day)}</td>${one === true ? '' : `<td>${link(i)}</td>`}<td class="num">${m.qty ? `${m.qty > 0 ? '+' : '−'}${St.amount(i, Math.abs(m.qty))}` : ''}</td><td>${esc(m.why.replace(/20\d\d-\d\d-\d\d/, d => date(d)))}${m.lot ? `<small>${lotSay(St.lotOf(S, m.lot))}</small>` : ''}<small class="onphone">${esc(m.by)}</small>${o ? `<small>Request ${o.id}, <a href="#/boat/${o.boat}/costs">${esc(P.boatOf(S, o.boat).name)}</a></small>` : ''}</td><td class="hide">${esc(m.by)}</td></tr>`; };
function history() {
  const list = S.store.moves.filter(m => !which || m.item === which).toReversed();
  return `<div class="tools2"><label class="fam-field">Thing<select class="fam-input" data-stockch="which">${options([['', 'Everything'], ...S.store.items.map(i => [i.id, i.name])], which)}</select></label></div><div class="fam-scroll"><table class="fam-table table moves"><thead><tr><th>Day</th><th>Thing</th><th class="num">Change</th><th>Why</th><th class="hide">Who</th></tr></thead><tbody>${list.slice(0, shown).map(m => moveRow(m)).join('')}</tbody></table></div>${list.length > shown ? '<div class="row"><button class="fam-btn" data-stock="older">Show older ones</button></div>' : ''}`;
}
export const stockPages = {stock: {tab: 'stock', html: stock}, thing: {tab: 'stock', html: thing}, new: {tab: 'stock', html: fresh}, in: {tab: 'in', html: goodsIn, then: sum}, import: {tab: 'stock', html: lists}, dates: {tab: 'stock', html: dates}, count: {tab: 'count', html: counting}, orders: {tab: 'orders', html: () => ordersPage()}, labels: {tab: 'labels', html: labels, then: drawCodes}, history: {tab: 'history', html: history}};

/* What a code does on these pages */
onScan('.shop', (text, typed) => {
  if (/^#\/store\/count\b/.test(location.hash)) return counted(text, typed);
  const r = look(S, text), form = $('.codeform'), fill = $('[data-stockform=new] [name=code][data-scan]');
  if (form && r.kind === 'unknown' && !r.own) { form.code.value = r.code; form.size.focus(); return; }
  if (fill && r.kind === 'unknown' && !r.own) { fill.value = r.code; toast('The code is filled in.'); return; }
  const goods = $('.goods'), inside = /^#\/store\/in\b/.test(location.hash);
  if (inside && r.kind === 'thing') {
    if (r.item.off) return toast(`${r.item.name} is not used any more.`);
    if (goods?.dataset.id === r.item.id && (r.size === null || +goods.size.value === r.size) && (!r.batch || r.batch === goods.batch.value)) { goods.packs.value = +goods.packs.value + 1; sum(); toast(`${goods.packs.value} packs`); return; }
    coming = {from: goods?.from.value ?? coming.from, id: r.item.id, size: r.size ?? r.item.codes[0]?.size ?? r.item.step, packs: 1, batch: r.batch, use: r.use ?? ''};
    const to = `#/store/in/${r.item.id}`; if (location.hash === to) draw(); else location.hash = to; setTimeout(() => { const f = $('.goods'); (f?.batch.value ? f.packs : f?.packs)?.select(); }, 60); return;
  }
  if (inside && goods && r.kind === 'shelf') { goods.shelf.value = r.shelf; toast(`Shelf ${r.shelf}`); return; }
  if (inside && typed && r.kind === 'unknown') { const hits = St.search(used(), text), one = hits.find(i => St.plain(i.name) === St.plain(text)) ?? (hits.length === 1 ? hits[0] : null); if (one) { location.hash = `#/store/in/${one.id}`; return; } if (!/^\S*\d\S*$/.test(text)) return toast(hits.length ? 'Choose one name from the list.' : 'Nothing found.'); }
  after = inside && r.kind === 'unknown' ? 'in' : null;
  if (r.kind === 'thing') { find = ''; const was = location.hash, to = `#/store/thing/${r.item.id}`; if (was === to) draw(); else location.hash = to; toast(`${r.item.name}${r.size ? `, pack of ${St.amount(r.item, r.size)}` : ''}`); return; }
  if (r.kind === 'shelf') { find = ''; onlyLow = false; shelf = r.shelf; if (location.hash === '#/store/stock') draw(); else location.hash = '#/store/stock'; return toast(`Shelf ${r.shelf}`); }
  if (r.own) return toast('This label is for something that is not in this store.');
  const hits = typed ? St.search(S.store.items, text) : [];
  if (typed && !/^\S*\d\S*$/.test(text)) { if (hits.length === 1) location.hash = `#/store/thing/${hits[0].id}`; return; } // a name, not a code
  find = ''; near = ''; location.hash = `#/store/new/${encodeURIComponent(r.code)}`;
});
main.addEventListener('click', e => {
  const t = e.target.closest('[data-stock]'); if (!t) return; const {id, stock: what, code} = t.dataset;
  ({noshelf: () => { shelf = ''; refresh(); focus('[data-scan]'); }, log: () => { which = id; location.hash = '#/store/history'; }, older: () => { shown += 60; draw(); }, print: () => print(), undo: () => step(s => St.undo(s, id, keeper()), 'It is off the shelf again.'), off: () => step(s => St.retire(s, id), 'It is not in the lists any more. Its history stays.'), again: () => step(s => St.retire(s, id, false), 'It is in the lists again.'),
    count: () => step(s => St.startCount(s, id, keeper())), stopcount: () => step(s => St.stopCount(s), 'Nothing is changed.'), more: () => { review = false; draw(); }, recount: () => { review = false; step(s => St.setCount(s, id, null)); focus(`[data-count="${CSS.escape(id)}"]`); }, savecount: () => { if (step(s => St.saveCount(s, keeper()), 'The count is saved.')) { review = false; draw(); } },
    shelflabels: () => { pick = 'shelves'; location.hash = '#/store/labels'; }, bin: () => step(s => St.correct(s, St.lotOf(s, id).item, 0, 'Too old', keeper(), +id), 'It is off the shelf. The history says "Too old".'),
    nosheet: () => { sheet = null; draw(); }, example: () => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([Sh.EXAMPLE], {type: 'text/csv'})), download: 'store-list.csv'}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
    bring: () => { const list = Sh.check(S, sheet.rows, sheet.cols), n = list.filter(r => ['new', 'code', 'more'].includes(r.say)).length; if (step(s => Sh.bring(s, list, keeper()), `${plural(n, 'row')} added.`)) { sheet = null; location.hash = '#/store/stock'; } }, nocode: () => step(s => St.dropCode(s, id, code), 'The code is removed.')})[what]?.();
});
main.addEventListener('input', e => { const d = e.target.dataset; if (e.target.closest('.goods')) sum(); if (d.stockin === 'find') { find = e.target.value; refresh(); } if (d.stockin === 'near') { near = e.target.value; $('#nearList').innerHTML = `<legend class="fam-hide">Which one?</legend>${nearby()}`; } });
main.addEventListener('keydown', e => { const t = e.target; if (e.key !== 'Enter' || !t.dataset?.count) return; e.preventDefault(); const all = [...document.querySelectorAll('[data-count]')], next = all[all.indexOf(t) + 1]; if (next) { next.focus(); next.select(); } else t.form.querySelector('[data-kind=main]').focus(); }); // Enter goes to the next thing
main.addEventListener('change', e => {
  const t = e.target, k = t.dataset.stockch;
  if (t.dataset.count) { try { keep(St.setCount(S, t.dataset.count, t.value === '' ? null : +t.value)); const rows = St.countRows(S), n = rows.filter(r => r.n !== undefined).length; $('#howmany').textContent = `${n} of ${rows.length} counted.`; } catch (x) { toast(x.message); t.value = S.store.count.lines[t.dataset.count]?.n ?? ''; } return; }
  if (k === 'file' && t.files[0]) fileText(t.files[0]).then(openSheet, () => toast('This file cannot be read.')); if (k === 'col') { sheet.cols[t.dataset.k] = t.value === '' ? null : +t.value; draw(); } if (k === 'gone') { gone = t.checked; refresh(); } if (k === 'lot') t.form.n.value = t.selectedOptions[0].dataset.n;
  if (k === 'low') { onlyLow = t.checked; refresh(); } if (k === 'which') { which = t.value; shown = 60; draw(); } if (k === 'pick') { pick = t.value; draw(); } if (k === 'copies') { copies = Math.min(50, Math.max(1, Math.round(+t.value) || 1)); draw(); }
});
const next = id => { location.hash = `#/store/${after ?? 'thing'}/${id}`; after = null; }; // back to the delivery, if the code came from there
main.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.stockform; if (!kind) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), id = f.dataset.id, it = item(id), size = v.size ? +v.size : null;
  ({
    in: () => {
      const n = Math.round(+v.packs * +v.size * 1000) / 1000, sh = v.shelf.trim().toUpperCase();
      if (step(s => { s = St.receive(s, id, n, keeper(), +v.cost, v.from, {batch: v.batch, use: v.use, buy: v.buy ? +v.buy : null}); return sh && sh !== it.shelf ? St.setShelf(s, id, sh) : s; }, `${it.name}: ${St.amount(it, n)} more on the shelf.${v.use && v.use < St.todayOf(S) ? ' It is out of date, so nobody can take it.' : ''}`)) { coming = {from: v.from}; location.hash = '#/store/in'; setTimeout(() => focus('[data-scan]'), 60); }
    },
    review: () => { if (!Object.keys(S.store.count.lines).length) return toast('Count something first.'); review = true; draw(); scrollTo(0, 0); },
    ok: () => step(s => St.okLot(s, id, v.until, v.why, keeper()), 'It can be used again.'),
    paste: () => openSheet(v.text),
    change: () => step(s => St.change(s, id, {...v, dated: 'dated' in v}), 'Saved.'),
    correct: () => step(s => St.correct(s, id, +v.n, v.why, keeper(), v.lot === undefined ? undefined : v.lot ? +v.lot : null), `${it.name}: the count is corrected.`),
    low: () => step(s => St.setLow(s, id, +v.n), 'Saved.'),
    code: () => step(s => St.addCode(s, id, {code: v.code, size}), 'The code is added.'),
    known: () => { if (!v.item) return toast('Type a name and choose one.'); if (step(s => St.addCode(s, v.item, {code: f.dataset.code, size}), 'The code is added.')) next(v.item); },
    new: () => { const code = v.code.trim(); if (step(s => St.addItem(s, {...v, stock: +v.stock, low: +v.low, cost: +v.cost, codes: code ? [{code, size}] : []}, keeper()), `${v.name.trim()} is in the store.`)) next(S.store.items.at(-1).id); },
  })[kind]?.();
});
