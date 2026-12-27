// Run: node yard-model/codes.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as K from './codes.js';
import * as St from './store.js';
import {demo} from './demo.js';
const no = (fn, words) => assert.throws(fn, words), S = demo(), all = S.store.items.flatMap(i => i.codes.map(c => c.code));
assert.equal(new Set(all.map(K.same)).size, all.length, 'no code is on two things'); assert.ok(all.every(c => c.startsWith('20') && K.goodNumber(c)), 'demo codes are right, and are for use inside a yard only');
for (const i of S.store.items) for (const c of i.codes) assert.ok(c.size > 0 && Number.isInteger(c.size / i.step));
// Several codes on one thing, each with its own pack.
const [can, drum] = St.itemOf(S, 'p1').codes; assert.deepEqual([K.find(S, can.code).size, K.find(S, drum.code).size, K.find(S, drum.code).item.id], [5, 20, 'p1']);
// The same number from another scanner.
let s = St.addCode(S, 't4', {code: '036000291452', size: 2}, 'K'); for (const t of ['036000291452', '0036000291452', '00036000291452', ' 036000291452\r']) assert.equal(K.find(s, t).item?.id, 't4', t);
assert.equal(K.find(S, '036000291452').kind, 'unknown', 'the old state does not change'); assert.equal(K.find(s, '36000291452').kind, 'unknown');
no(() => St.addCode(s, 'p1', {code: '0036000291452'}), /on Wiping cloths/); no(() => St.addCode(s, 't4', {code: '036000291452'}), /already/); no(() => St.addCode(s, 'p1', {code: ' '}), /Scan or type/); no(() => St.addCode(s, 'p1', {code: 'ABC1', size: .3}), /steps/); no(() => St.addCode(s, 'p1', {code: 'ABC1', size: -5}), /pack size/); no(() => St.addCode(s, 'p1', {code: 'YW:T:p2'}), /label/);
s = St.addCode(s, 'p1', {code: 'ab-12/x', size: null}); assert.equal(K.find(s, 'AB-12/X').item.id, 'p1'); s = St.dropCode(s, 'p1', 'ab-12/x'); assert.equal(K.find(s, 'AB-12/X').kind, 'unknown');
// Our own labels.
assert.deepEqual([K.find(S, 'YW:T:p1').item.id, K.find(S, 'yw:t:P1').item.id, K.find(S, K.labelOf('shelf', 'A1')).shelf, K.find(S, 'YW:T:zz').own, K.find(S, 'YW:S:Z9').own], ['p1', 'p1', 'A1', true, true]);
// A new thing with its code.
s = St.addItem(S, {name: 'Rope', group: 'Tools', unit: 'metre', cost: 2, stock: 5, codes: [{code: '5012345678900', size: 25}]}, 'K'); assert.deepEqual([K.find(s, '5012345678900').item.name, K.find(s, '5012345678900').size], ['Rope', 25]); no(() => St.addItem(S, {name: 'Rope', group: '', unit: 'metre', codes: [{code: can.code}]}, 'K'), /on Epoxy primer/);
// GS1: product, batch and date in one code.
const G = '\x1d', want = {product: '09501101530003', batch: 'AB-123', use: '2028-03-31'};
for (const t of ['(01)09501101530003(17)280331(10)AB-123', ']C1010950110153000317280331' + '10AB-123', `${G}010950110153000310AB-123${G}17280331`, ']d2010950110153000310AB-123' + G + '17280331', '01095011015300031728033110AB-123']) assert.deepEqual(K.gs1(t), want, JSON.stringify(t));
assert.equal(K.gs1('(01)09501101530003(17)280200').use, '2028-02-29', 'day 00 is the end of the month'); assert.equal(K.gs1('(01)09501101530003(17)281332').use, null); assert.equal(K.gs1('(01)09501101530003(15)280501').use, '2028-05-01');
for (const t of ['5012345678900', 'ABC', '', '(10)AB', '0123456789012345678', 'https://example.com/01']) assert.equal(K.gs1(t), null, t);
s = St.addCode(S, 'p8', {code: '9501101530003', size: 1}); const g = K.find(s, '(01)09501101530003(17)280331(10)AB-123'); assert.deepEqual([g.item.id, g.size, g.batch, g.use], ['p8', 1, 'AB-123', '2028-03-31']); assert.equal(K.find(S, '(01)09501101530003(10)Q').code, '9501101530003', 'only the product number is kept');
// A store that was saved before there were codes.
const old = structuredClone(S.store); for (const i of old.items) delete i.codes; const was = structuredClone(old), now = St.upgrade(old); assert.deepEqual(now.moves, was.moves); assert.deepEqual(now.orders, was.orders); assert.deepEqual(now.items.map(({codes, ...i}) => i), was.items); assert.ok(now.items.every(i => i.codes.length === 0)); assert.deepEqual(St.upgrade(structuredClone(now)), now, 'twice is the same as once');

// The reader and the maker of codes, with real pictures. This is what the app uses, only without a page.
const at = f => new URL('./zxing/' + f, import.meta.url), R = await import('./zxing/reader/index.js'), W = await import('./zxing/writer/index.js');
R.prepareZXingModule({overrides: {wasmBinary: readFileSync(at('reader/zxing_reader.wasm')).buffer}}); W.prepareZXingModule({overrides: {wasmBinary: readFileSync(at('writer/zxing_writer.wasm')).buffer}});
for (const [format, text, back = text, more = {}] of [['QRCode', 'YW:T:p1'], ['QRCode', 'YW:S:A1'], ['EAN13', can.code], ['EAN8', '96385074'], ['UPCA', '036000291452', '0036000291452'], ['Code128', 'AB-12/x'], ['Code39', 'PART-7'], ['DataMatrix', 'LOT 5'], ['Code128', '(01)09501101530003(17)280331(10)AB-123', undefined, {options: 'gs1'}]]) {
  const made = await W.writeBarcode(text, {format, scale: 3, addQuietZones: true, ...more}); assert.equal(made.error, '', format); const got = await R.readBarcodes(new Uint8Array(await made.image.arrayBuffer()), {tryHarder: true}); assert.equal(got[0]?.text, back ?? text, format);
}
console.log('all pass');
