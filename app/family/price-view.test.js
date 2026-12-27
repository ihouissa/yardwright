// What a person reads and types about a price. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewer, priceEnglish, priceArabic } from './price-view.js';
import { priceBuilder } from './price-builder.js';
import { line, totals } from './price.js';
const set = { charge: 75, wage: 45, markup: 0.2, tax: 0.15, taxName: 'GST' }, v = viewer(), feet = viewer({ units: { m2: { name: 'sq ft', per: 10.76391 } } });
const tile = { id: 'a', name: 'Tile', unit: 'm2', qty: 12.5, hours: 1.6, mat: 58, rate: null, option: false }, text = (x, l) => Object.fromEntries([['name', l.name], ...['qty', 'rate', 'hours', 'mat', 'out'].map((k) => [k, x.field(l, k)])]);

test('the words of a line', () => {
  assert.equal(v.amount(tile), '12.5 m²'); assert.equal(v.from(tile, line(tile, set)), '20 h + $725 materials'); assert.equal(v.sums(tile, set), '20 h × $75 + $725 materials + 20% = $2,370');
  const door = { unit: 'each', qty: 2, rate: 130 }; assert.equal(v.from(door, line(door, set)), '$130 each'); assert.equal(v.sums(door, set), '2 × $130 = $260'); assert.equal(v.cash(-12.5), '−$12.50');
  assert.equal(v.sums({ ...tile, qty: null }, set), 'Add how much.'); assert.equal(v.sums({ unit: 'each', qty: 1 }, set), 'Add a price, or hours and materials.');
});
test('opening a line in feet and saving it does not move the price', () => {
  assert.equal(feet.amount(tile), '134.5 sq ft'); const same = feet.read({ ...text(feet, tile) }, tile).line; assert.deepEqual(same, tile);
  const more = feet.read({ ...text(feet, tile), qty: '200' }, tile).line; assert.equal(more.hours, 1.6); assert.ok(Math.abs(more.qty * 10.76391 - 200) < 1e-9);
});
test('what a person types', () => {
  const t = text(v, tile), read = (x) => v.read({ ...t, ...x }, tile);
  assert.equal(read({ rate: '$1,250.50' }).line.rate, 1250.5); assert.equal(read({ mat: '', hours: '0', option: 'on' }).line.mat, null); assert.equal(read({ option: 'on' }).line.option, true);
  assert.match(read({ hours: '2x' }).problem, /“2x” is not a number/); assert.match(read({ name: ' ' }).problem, /what the work is/); assert.match(read({ qty: '0' }).problem, /how much/); assert.match(read({ mat: '-1' }).problem, /above zero/); assert.match(read({ mat: '', hours: '' }).problem, /Add a price/);
});
test('both languages have the same words, with the same blanks', () => { const blanks = (o) => Object.entries(o).map(([k, t]) => [k, (t.match(/\{\w+\}/g) ?? []).join()]).sort(); assert.deepEqual(blanks(priceArabic), blanks(priceEnglish)); });
test('the plain builder says what is missing, and makes typed text safe', () => {
  const est = { adjust: -100, picks: [], sections: [{ id: 's', name: 'A & B', lines: [{ ...tile, name: '<img src=x>' }, { id: 'b', name: 'Ceiling', unit: 'm2', qty: null, rate: 5 }, { id: 'c', name: 'Door', unit: 'each', qty: 1 }] }] }, b = priceBuilder(), all = b.lines(est, set) + b.price(est, set) + b.yours(est, set);
  assert.ok(!all.includes('<img')); for (const s of ['A &amp; B', 'Size?', 'No price', 'Lines with no amount: 1', 'Lines with no price: 1', 'value="2270"', 'Your change', 'Use the worked-out price']) assert.ok(all.includes(s), s);
  assert.ok(!b.lines(est, set, { locked: true }).includes('<button')); assert.ok(!/NaN|undefined|null/.test(all + b.fields(est.sections[0].lines[2], set)));
  assert.equal(totals(est, set).worked, 2370);
});
