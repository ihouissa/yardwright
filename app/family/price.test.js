// The shared cases, and the file that goes from one app to another. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { round, line, totals, setPrice, send, takeBack, toFile, readFile, VERSION } from './price.js';
const book = JSON.parse(readFileSync(new URL('./price-cases.json', import.meta.url), 'utf8'));

test('rounding', () => { for (const r of book.round) assert.equal(round(r.n, r.step), r.is, `${r.n} to ${r.step ?? 'cents'}`); });
for (const c of book.cases) test(c.name, () => {
  const before = structuredClone(c.estimate), t = totals(c.estimate, c.rates, c.picks);
  for (const [k, want] of Object.entries(c.expect)) assert.deepEqual(typeof want === 'number' ? Number(t[k].toFixed(9)) : t[k], want, `${k}. ${c.why}`);
  for (const [id, want] of Object.entries(c.rows ?? {})) assert.equal(t.rows.find((r) => r.id === id).sell, want, `line ${id}. ${c.why}`);
  assert.deepEqual(c.estimate, before, 'the sums change nothing');
});

const set = { charge: 75, wage: 45, markup: 0.2, tax: 0.15, taxName: 'GST', region: 'nz' }, today = { ...set, charge: 120, tax: 0.2 };
const make = () => ({ id: 'q', title: 'Bathroom', state: 'draft', clientId: 'private', deposit: 0.2, picks: [], sections: [{ id: 's', name: 'Bathroom', lines: [{ id: 'a', name: 'New tap', unit: 'each', qty: 1, hours: 1, mat: 140, rate: null, itemId: 'tap', from: { app: 'sitehand', kind: 'note', id: 'n1', text: 'The tap drips' } }, { id: 'b', name: 'Paint a door', unit: 'each', qty: 2, rate: 130, option: true }] }] });
test('a price typed by a person, then sent, then taken back', () => {
  const q = make(); setPrice(q, set, 240); assert.equal(q.adjust, -3); assert.equal(totals(q, set).net, 240);
  send(q, set, '2026-12-28'); assert.equal(totals(q, today).total, 276); assert.equal(q.rates.region, undefined); assert.equal(totals(q, today, ['b']).net, 500);
  takeBack(q); assert.equal(totals(q, today).worked, 288); assert.equal(q.day, undefined);
});
test('a file goes to another app and gives the same price', () => {
  const q = make(); send(q, set, '2026-12-28'); const file = toFile(q, today, { app: 'sitehand', currency: 'NZD' }), text = JSON.stringify(file);
  assert.equal(file.version, VERSION); assert.equal(file.total, 279.45); assert.ok(!/private|itemId/.test(text), 'only the known fields go in the file');
  const { estimate, problems } = readFile(text); assert.deepEqual(problems, []); assert.equal(totals(estimate, today).total, 279.45); assert.deepEqual(estimate.sections[0].lines[0].from, q.sections[0].lines[0].from);
  assert.deepEqual(toFile(estimate, today, { app: 'sitehand', currency: 'NZD' }), file, 'there and back');
});
test('a draft or an unfinished estimate also travels', () => {
  const q = make(); q.sections[0].lines[0].qty = null; const file = toFile(q, set, { app: 'vouch', currency: 'AUD' }); assert.equal(file.total, null); assert.deepEqual(file.rates, { charge: 75, wage: 45, markup: 0.2, tax: 0.15, taxName: 'GST' });
  assert.deepEqual(totals(readFile(file).estimate, set).missing, ['a']);
});
test('a bad file is refused, and says why', () => {
  const good = () => toFile(make(), set, { app: 'sitehand', currency: 'NZD' }), no = (change, re) => { const f = structuredClone(good()); change(f); const r = readFile(f); assert.equal(r.estimate, null, String(re)); assert.match(r.problems.join(' '), re); };
  assert.match(readFile('hello').problems[0], /not an estimate/); assert.match(readFile(null).problems[0], /not an estimate/); no((f) => { f.format = 'x'; }, /not an estimate/); no((f) => { f.version = 2; }, /newer app/);
  no((f) => { f.sections[0].lines[0].qty = '4'; }, /New tap: qty/); no((f) => { f.sections[0].lines[0].mat = -1; }, /New tap: mat/); no((f) => { f.sections[0].lines[1].id = 'a'; }, /Two things have the id a/); no((f) => { f.sections[0].lines[0] = null; }, /no name/);
  no((f) => { delete f.currency; }, /currency/); no((f) => { delete f.rates; }, /no rates/); no((f) => { f.sections = null; }, /no parts/); no((f) => { f.total = 1; }, /total in the file is 1/); no((f) => { f.sections[0].lines[0].hours = NaN; }, /hours/);
});
test('a line alone', () => { const c = line({ qty: 4, hours: 1.4, mat: 18 }, set); assert.equal(c.sell, 506.4); assert.equal(c.known, true); assert.equal(line({ qty: null, rate: 5 }, set).lack, 'amount'); });
