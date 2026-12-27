// Run: node yard-model/sheet.test.mjs
import assert from 'node:assert/strict';
import * as Sh from './sheet.js';
import * as St from './store.js';
import {goodNumber} from './codes.js';
import {demo} from './demo.js';
const S = demo(), go = (text, state = S) => { const r = Sh.read(text), cols = Sh.columns(r[0]); return Sh.check(state, r.slice(1), cols); }, says = l => l.map(r => r.say);
// Reading: commas, semicolons, tabs, quotes, new lines in a field, empty rows, the mark that Excel puts first.
assert.deepEqual(Sh.read('\ufeffa,b\r\n"x, ""y""","1\n2"\r\n\r\n,\r\nz,3'), [['a', 'b'], ['x, "y"', '1\n2'], ['z', '3']]); assert.deepEqual(Sh.read('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]); assert.deepEqual(Sh.read('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]); assert.deepEqual(Sh.read(''), []);
assert.deepEqual(Sh.columns(['Item Description', 'EAN', 'QTY', 'Unit price', 'UoM', 'Expiry_Date', 'Bin']), {name: 0, code: 1, stock: 2, cost: 3, unit: 4, use: 5, shelf: 6}); assert.deepEqual(Sh.columns(Object.values(Sh.COLUMNS)), Object.fromEntries(Object.keys(Sh.COLUMNS).map((k, i) => [k, i])), 'our own names of columns');
assert.deepEqual(['12', '$1,250.50', '1.250,50', '12,5', '1,250', '', 'x', '-3'].map(Sh.number), [12, 1250.5, 1250.5, 12.5, 1250, null, NaN, -3]);
assert.deepEqual(['2028-03-31', '31/3/2028', '31.03.28', '3/31/2028', '31 Mar 2028', '31-March-28', '', '31/2/2028', 'soon'].map(Sh.date), [...Array(6).fill('2028-03-31'), null, NaN, NaN]);
// The example that people can download.
let list = go(Sh.EXAMPLE); assert.deepEqual(says(list), ['new', 'new', 'new']); assert.ok(list.every(r => !r.v.code || goodNumber(r.v.code)), 'its codes are right: ' + list.map(r => r.v.code));
let s = Sh.bring(S, list, 'K'); assert.equal(s.store.items.length, S.store.items.length + 3); const v = s.store.items.at(-3); assert.deepEqual([v.name, v.unit, v.stock, v.low, v.cost, v.shelf, v.codes[0].size, v.dated], ['Clear varnish, satin', 'L', 10, 5, 38.5, 'A5', 2.5, true]); assert.deepEqual(St.lotsOf(s, v.id).map(b => [b.batch, b.use, b.qty]), [['V-1180', '2028-03-31', 10]]);
assert.deepEqual(says(go(Sh.EXAMPLE, s)), ['same', 'same', 'same'], 'the same list again changes nothing'); assert.deepEqual(Sh.bring(s, go(Sh.EXAMPLE, s), 'K').store, s.store);
// Things you have stay as they are; only a new code is added.
list = go('name,code,pack size,stock,price\nEPOXY primer grey,ABC-5,10,999,1\nTopcoat navy,,,5,1'); assert.deepEqual(says(list), ['code', 'same']); s = Sh.bring(S, list, 'K'); const p1 = St.itemOf(s, 'p1'); assert.deepEqual([p1.stock, p1.cost, p1.codes.at(-1)], [St.itemOf(S, 'p1').stock, 38, {code: 'ABC-5', size: 10, note: ''}]); assert.deepEqual(s.store.moves, S.store.moves);
// One new thing in more than one row: codes and batches come together.
list = go('name,code,pack,unit,qty,batch,expiry\nVarnish,V-1,1,l,2,A,2028-01-31\nVarnish,V-4,4,l,8,B,2029-01-31\nVarnish,V-4,4,l,0,,'); assert.deepEqual(says(list), ['new', 'more', 'same']); s = Sh.bring(S, list, 'K'); assert.deepEqual([s.store.items.at(-1).stock, s.store.items.at(-1).codes.map(c => c.size), St.lotsOf(s, s.store.items.at(-1).id).length], [10, [1, 4], 2]);
// Rows with a problem are named and left out.
const bad = go(`name,code,unit,qty,price,expiry,pack\n,1234,,1,1,,\nA,,bucket,1,1,,\nB,,l,x,1,,\nC,,l,-2,1,,\nD,,l,1.3,1,,\nE,,l,1,1,30/2/2028,\nF,${St.itemOf(S, 'p2').codes[0].code},l,1,1,,\nG,5.01235E+12,l,1,1,,\nH,YW:T:p1,l,1,1,,\nI,DUP-1,l,1,1,,\nJ,DUP-1,l,1,1,,`);
assert.deepEqual(says(bad), [...Array(9).fill('bad'), 'new', 'bad']); for (const [i, w] of [[0, /no name/], [1, /bucket/], [2, /amount/], [4, /steps/], [5, /not a date/], [6, /Topcoat, white gloss/], [7, /Text/], [8, /label/], [10, /is on I/]]) assert.match(bad[i].why, w); assert.equal(Sh.bring(S, bad, 'K').store.items.length, S.store.items.length + 1);
// A long list is quick.
const many = Sh.read('name,code,unit,qty\n' + Array.from({length: 3000}, (_, i) => `Thing ${i},CODE-${i},piece,${i % 50}`).join('\n')), t = performance.now(), big = Sh.bring(S, Sh.check(S, many.slice(1), Sh.columns(many[0])), 'K'); assert.equal(big.store.items.length, S.store.items.length + 3000); console.log(`3,000 rows in ${Math.round(performance.now() - t)} ms`); assert.ok(performance.now() - t < 8000);
console.log('all pass');
