// An item list from a spreadsheet (CSV). No page here. Nothing is saved until a person has seen the check: read() -> columns() -> check() -> bring().
import * as St from './store.js';
import {tidyCode, same, ours} from './codes.js';
export const COLUMNS = {name: 'Name', code: 'Code', size: 'In one pack', unit: 'Counted in', group: 'Group', shelf: 'Shelf', stock: 'There now', low: 'Low at', cost: 'Price for one', batch: 'Batch', use: 'Use by'};
const WORDS = {name: ['name', 'item', 'thing', 'product', 'description', 'item name', 'product name', 'material'], code: ['code', 'barcode', 'ean', 'upc', 'gtin', 'bar code', 'sku', 'item code', 'part number'], size: ['in one pack', 'pack size', 'pack', 'size', 'qty per pack', 'per pack'], unit: ['counted in', 'unit', 'units', 'uom', 'unit of measure'], group: ['group', 'category', 'type'], shelf: ['shelf', 'location', 'bin', 'place'], stock: ['there now', 'stock', 'quantity', 'qty', 'on hand', 'amount', 'count', 'in stock'], low: ['low at', 'min', 'minimum', 'reorder level', 'reorder point', 'min stock', 'low'], cost: ['price for one', 'price', 'cost', 'unit price', 'unit cost'], batch: ['batch', 'lot', 'batch number', 'lot number'], use: ['use by', 'expiry', 'expiry date', 'expires', 'use by date', 'best before']};
const UNITS = {L: ['l', 'lt', 'ltr', 'litre', 'litres', 'liter', 'liters'], kg: ['kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms'], piece: ['', 'piece', 'pieces', 'each', 'ea', 'pc', 'pcs', 'unit', 'units'], metre: ['m', 'metre', 'metres', 'meter', 'meters'], roll: ['roll', 'rolls'], box: ['box', 'boxes'], pack: ['pack', 'packs', 'pkt', 'packet', 'packets'], pair: ['pair', 'pairs', 'pr'], cartridge: ['cartridge', 'cartridges', 'tube', 'tubes']};
const low = t => t.toLowerCase().replace(/[_\-().,:]+/g, ' ').replace(/\s+/g, ' ').trim();

// Text to rows. Commas, semicolons or tabs; fields in quotes can hold all of them and new lines.
export function read(text) {
  text = String(text ?? '').replace(/^\ufeff/, ''); const first = text.split(/\r?\n/).find(l => l.trim()) ?? '', bare = first.replace(/"[^"]*"/g, ''), mark = [';', '\t', ','].map(c => [c, bare.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { cell = ''; quoted = true; }
    else if (c === mark) { rows.at(-1).push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell.trim()); return rows.filter(r => r.some(Boolean));
}
// Which column holds what, from the words in the first row. A person can change it. {name: 0, code: 3, ...}
export function columns(head) {
  const out = {}, used = new Set(), words = head.map(low);
  for (const exact of [true, false]) for (const [k, list] of Object.entries(WORDS)) { if (k in out) continue; const at = words.findIndex((h, i) => h && !used.has(i) && (exact ? list.includes(h) : list.some(w => w.length > 3 && h.split(' ').includes(w)))); if (at >= 0) { out[k] = at; used.add(at); } }
  return out;
}
export function number(t) { // "1,250.50", "1250,5", "$ 12" ; null = empty, NaN = not a number
  t = String(t ?? '').replace(/[\s$€£]/g, ''); if (!t) return null; const comma = t.lastIndexOf(','), dot = t.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) t = comma > dot ? t.replaceAll('.', '').replace(',', '.') : t.replaceAll(',', ''); else if (comma >= 0) t = /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replaceAll(',', '') : t.replace(',', '.');
  return /^-?\d*\.?\d+$/.test(t) ? +t : NaN;
}
export function date(t) { // 2028-03-31, 31/3/2028, 31.03.28, 31 Mar 2028 ; null = empty, NaN = not a date. The day comes first, as in New Zealand.
  t = String(t ?? '').trim(); if (!t) return null; let m, y, mo, d; const names = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  if (m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t)) [, y, mo, d] = m; else if (m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/.exec(t)) { [, d, mo, y] = m; if (+mo > 12) [d, mo] = [mo, d]; } else if (m = /^(\d{1,2})[- ]([a-z]{3})[a-z]*[- ,]+(\d{4}|\d{2})$/i.exec(t)) { [, d, mo, y] = m; mo = names.indexOf(mo.toLowerCase()) + 1; } else return NaN;
  y = +y < 100 ? 2000 + +y : +y; const at = new Date(Date.UTC(y, mo - 1, d)); return at.getUTCMonth() === mo - 1 && at.getUTCDate() === +d && y > 2000 && y < 2100 ? at.toISOString().slice(0, 10) : NaN;
}
// What each row would do. Things that the store has are never changed; only a new code is added to them.
//   {line, say: 'new' | 'code' | 'more' | 'same' | 'bad', why, v}   more = another code or batch of a new thing in an earlier row
export function check(state, rows, cols) {
  const names = new Map(state.store.items.map(i => [St.plain(i.name), i])), codes = new Map(state.store.items.flatMap(i => i.codes.map(c => [same(c.code), St.plain(i.name)]))), fresh = new Map();
  return rows.map((r, n) => {
    const at = k => cols[k] == null || cols[k] === '' ? '' : String(r[cols[k]] ?? '').trim(), v = {name: at('name').slice(0, 60), code: tidyCode(at('code')), group: at('group').slice(0, 30) || 'Other', shelf: at('shelf').slice(0, 12).toUpperCase(), batch: at('batch').slice(0, 40), use: date(at('use')), size: number(at('size')), stock: number(at('stock')) ?? 0, low: number(at('low')) ?? 0, cost: number(at('cost')) ?? 0};
    const row = (say, why = '') => ({line: n + 2, say, why, v}), key = St.plain(v.name), unit = Object.entries(UNITS).find(([, l]) => l.includes(low(at('unit'))))?.[0], had = names.get(key), was = fresh.get(key);
    if (!v.name || !key) return row('bad', 'It has no name.'); if (!unit) return row('bad', `"${at('unit')}" is not a unit that the store knows.`); v.unit = had?.unit ?? was?.unit ?? unit;
    if (/^\d(\.\d+)?e\+?\d+$/i.test(v.code)) return row('bad', 'The spreadsheet made the code short. Make that column "Text" and export it again.');
    for (const [k, t] of [['size', 'pack size'], ['stock', 'amount'], ['low', 'low limit'], ['cost', 'price']]) if (v[k] !== null && !(v[k] >= 0 && v[k] <= (k === 'cost' ? 1e5 : 9999))) return row('bad', `The ${t} is not a number from 0 to ${k === 'cost' ? '100,000' : '9,999'}.`);
    if (Number.isNaN(v.use)) return row('bad', `"${at('use')}" is not a date. Use 31/03/2028.`); if (v.size === 0) v.size = null;
    const step = ['L', 'kg'].includes(v.unit) ? .5 : 1; for (const k of ['size', 'stock']) if (v[k] && Math.abs(v[k] / step - Math.round(v[k] / step)) > 1e-6) return row('bad', `${v[k]} ${v.unit}: it goes in steps of ${step}.`);
    if (v.code && (v.code.length < 3 || v.code.length > 100)) return row('bad', 'The code is too short or too long.'); if (v.code && ours(v.code)) return row('bad', 'This is a label that Yardwright made. Leave the code empty.');
    const on = v.code && codes.get(same(v.code)); if (on && on !== key) return row('bad', `The code is on ${names.get(on)?.name ?? fresh.get(on)?.name} already.`);
    if (had) { if (v.code && !on) { codes.set(same(v.code), key); return row('code', 'You have it. Only the code is added.'); } return row('same', 'You have it. Nothing changes.'); }
    if (v.code) codes.set(same(v.code), key);
    if (was) return !on && v.code || v.stock ? row('more', 'The same thing as in a row before this one.') : row('same', 'The same as a row before this one.');
    fresh.set(key, v); return row('new');
  });
}
// Saves what the check said. All or nothing: if one row fails, the store stays as it was.
export const bring = (state, list, by) => St.many(state, s => {
  const idOf = name => s.store.items.find(i => St.plain(i.name) === St.plain(name)).id;
  for (const {say, v} of list) {
    const code = v.code ? {code: v.code, size: v.size} : null, put = id => { if (v.stock) St.receive(s, id, v.stock, by, null, '', {batch: v.batch, use: v.use}, 'From a list'); };
    if (say === 'new') { const dated = !!v.use && list.every(x => x.v.name !== v.name || x.v.use || !x.v.stock); St.addItem(s, {...v, stock: 0, dated, codes: code ? [code] : []}, by); put(idOf(v.name)); }
    if (say === 'code') St.addCode(s, idOf(v.name), code);
    if (say === 'more') { const id = idOf(v.name); if (code && !St.itemOf(s, id).codes.some(c => same(c.code) === same(v.code))) St.addCode(s, id, code); put(id); }
  }
});
export const EXAMPLE = 'Name,Code,In one pack,Counted in,Group,Shelf,There now,Low at,Price for one,Batch,Use by\r\n"Clear varnish, satin",2000000009100,2.5,Litres,Paint,A5,10,5,38.50,V-1180,31/03/2028\r\nTack rag,2000000009117,10,Pieces,Sanding,C5,60,20,1.20,,\r\nPaint strainer,,,Pieces,Tools,D3,100,30,0.35,,\r\n';
