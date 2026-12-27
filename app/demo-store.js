// The made-up store: its shelves, and two days of requests. Everything goes through the real rules in store.js. All names and prices are invented.
import * as St from './store.js';
const KEEPER = 'Nell Harrow', RUN = ['Kai Lowden', 'Ivo Renner'];
export const PEOPLE = {keepers: [KEEPER, 'Greta Sorn'], runners: RUN};
export const GROUPS = ['Paint', 'Filler and glue', 'Sanding', 'Masking', 'Tools', 'Safety', 'Engine and fixings'];
const P = ['paint'], PS = ['paint', 'ship'], ALL = ['paint', 'ship', 'eng', 'fab', 'elec', 'yard', 'rig'];
// id, name, group, unit, shelf, on the shelf at the start, low limit, cost, other words for it, crews that use it most
const SHELVES = [
  ['p1', 'Epoxy primer, grey', 0, 'L', 'A1', 64, 20, 38, 'undercoat base', P], ['p2', 'Topcoat, white gloss', 0, 'L', 'A2', 48, 15, 64, 'paint finish', P], ['p3', 'Topcoat, navy', 0, 'L', 'A2', 14, 6, 66, 'paint finish dark blue', P], ['p4', 'Antifoul, red', 0, 'L', 'A3', 90, 30, 42, 'bottom paint antifouling', P], ['p5', 'Antifoul, black', 0, 'L', 'A3', 40, 15, 42, 'bottom paint antifouling', P],
  ['p6', 'Epoxy thinner', 0, 'L', 'A4', 45, 12, 11, 'solvent cleaner', P], ['p7', 'Topcoat thinner', 0, 'L', 'A4', 30, 12, 13, 'solvent', P], ['p8', 'Topcoat hardener', 0, 'L', 'A4', 16, 6, 71, 'catalyst part b', P],
  ['f1', 'Fairing filler', 1, 'kg', 'B1', 26, 10, 29, 'putty bog', PS], ['f2', 'Epoxy glue', 1, 'kg', 'B1', 18, 6, 33, 'resin adhesive', ['ship']], ['f3', 'Hull sealant, white', 1, 'cartridge', 'B2', 24, 10, 17, 'silicone mastic', ['ship', 'eng', 'elec']],
  ['s1', 'Sanding disc, grit 80', 2, 'piece', 'C1', 260, 80, 1.1, 'sandpaper paper round', PS], ['s2', 'Sanding disc, grit 120', 2, 'piece', 'C1', 90, 60, 1.1, 'sandpaper paper round', PS], ['s3', 'Sanding disc, grit 240', 2, 'piece', 'C1', 180, 60, 1.2, 'sandpaper paper round', PS], ['s4', 'Long-board paper, grit 80', 2, 'roll', 'C2', 9, 3, 46, 'sandpaper fairing board', P],
  ['m1', 'Masking tape, 25 mm', 3, 'roll', 'C3', 70, 24, 4.6, 'painters tape', P], ['m2', 'Masking tape, 50 mm', 3, 'roll', 'C3', 30, 12, 8.2, 'painters tape wide', P], ['m3', 'Masking film', 3, 'roll', 'C4', 12, 4, 27, 'plastic sheet cover', P], ['m4', 'Fine line tape, 6 mm', 3, 'roll', 'C3', 15, 5, 9.5, 'thin edge waterline', P],
  ['t1', 'Roller sleeve, 100 mm', 4, 'piece', 'D1', 60, 20, 3.4, 'paint roller foam', P], ['t2', 'Brush, 50 mm', 4, 'piece', 'D1', 28, 10, 7.8, 'paintbrush', P], ['t3', 'Mixing cup, 1 L', 4, 'piece', 'D2', 120, 40, .9, 'pot bucket', PS], ['t4', 'Wiping cloths', 4, 'pack', 'D2', 22, 8, 12, 'rags towel lint free', ALL],
  ['g1', 'Nitrile gloves', 5, 'box', 'E1', 26, 10, 19, 'hand protection', ALL], ['g2', 'Dust mask', 5, 'box', 'E1', 14, 6, 31, 'face breathing', PS], ['g3', 'Paint mask filters', 5, 'pair', 'E1', 11, 8, 24, 'respirator cartridge breathing', P], ['g4', 'Coverall, white', 5, 'piece', 'E2', 40, 15, 13.5, 'overall suit', PS],
  ['e1', 'Marine grease', 6, 'cartridge', 'F1', 20, 6, 14, 'lubricant shaft', ['eng']], ['e2', 'Hull anode, 1 kg', 6, 'piece', 'F2', 16, 6, 28, 'zinc corrosion', ['eng', 'ship']], ['e3', 'Stainless screws, mixed', 6, 'box', 'F3', 12, 4, 36, 'bolts fixings', ['ship', 'eng', 'elec']], ['e4', 'Cable ties', 6, 'pack', 'F3', 18, 6, 11, 'zip', ['elec', 'eng']], ['e5', 'Fuel hose, 10 mm', 6, 'metre', 'F4', 35, 10, 12, 'pipe diesel', ['eng']],
];
// Barcodes for the demo. Codes that begin with 2 are for use inside a shop or yard, so they are never on a real product.
const SIZES = {p1: [5, 20], p2: [4, 16], p3: [4], p4: [5, 20], p5: [5], p6: [5], p7: [5], p8: [1], f1: [3, 10], f2: [1], f3: [1], s1: [50, 1], s2: [50, 1], s3: [50, 1], m1: [1, 36], m2: [1, 24], m3: [1], t1: [1, 10], t2: [1], t3: [50], g1: [1, 10], g2: [1], g3: [1], g4: [1, 25], e1: [1, 12], e5: [25]};
const ean = n => { const d = '20' + String(n).padStart(10, '0'), sum = [...d].reduce((t, c, i) => t + c * (i % 2 ? 3 : 1), 0); return d + (10 - sum % 10) % 10; };
const codesOf = (id, n) => (SIZES[id] ?? []).map((size, k) => ({code: ean((n + 1) * 10 + k), size, note: ''}));
// Things with a use-by date: [batch, how much, use by]. One hardener is out of date already, so nobody can take it before a check.
const LOTS = {p1: [['EP-2207', 24, '2027-03-05'], ['EP-2311', 40, '2028-02-28']], p2: [['TW-90', 48, '2028-06-30']], p8: [['H-118', 6, '2027-01-31'], ['H-140', 10, '2027-08-31']], f2: [['G-31', 8, '2027-02-26'], ['G-36', 10, '2027-11-30']]};
const ALL_LOTS = Object.entries(LOTS).flatMap(([item, l]) => l.map(([batch, qty, use]) => ({item, batch, qty, use}))).map((b, i) => ({id: i + 1, ...b}));
// A store with full shelves and no requests. A demo that was saved before the store existed gets this one.
export const newStore = today => St.upgrade({people: structuredClone(PEOPLE), orders: [], rules: {soon: 30}, lots: ALL_LOTS.map(b => ({...b, day: today})),
  items: SHELVES.map(([id, name, g, unit, shelf, stock, low, cost, words, crews], n) => ({id, name, group: GROUPS[g], unit, step: ['L', 'kg'].includes(unit) ? .5 : 1, shelf, stock, low, cost, words, crews: [...crews], codes: codesOf(id, n), supplier: g < 2 ? 'Selkie Coatings' : 'Oakum Marine Supply', ...(LOTS[id] ? {dated: true} : {})})),
  moves: SHELVES.flatMap(x => LOTS[x[0]] ? ALL_LOTS.filter(b => b.item === x[0]).map(b => [x[0], b.qty, b.id]) : [[x[0], x[5]]]).map(([item, qty, lot], i) => ({id: i + 1, item, day: today, by: KEEPER, qty, why: 'Counted at the start', order: null, ...(lot ? {lot} : {})}))});

export function addStore(state) {
  const today = state.today; let s = {...state, store: newStore(today - 7)};
  const at = d => { s.today = today + d; };
  const ask = (boat, stage, lines, more = {}) => { const st = s.boats.find(b => b.id === boat).stages.find(x => x.name === stage); s = St.send(s, {boat, stage: st.id, crew: st.crew, by: s.crews.find(c => c.id === st.crew).name, lines: Object.entries(lines).map(([item, n]) => ({item, ask: n})), ...more}); return s.store.orders.at(-1).id; };
  const picked = (id, part = {}) => { s = St.pick(s, id, KEEPER); s = St.ready(s, id, {...Object.fromEntries(St.orderOf(s, id).lines.map(l => [l.item, St.missing(l)])), ...part}, KEEPER); };
  const bring = (id, who = 0) => { s = St.take(s, id, RUN[who]); s = St.deliver(s, id, RUN[who]); };
  at(-2);
  const a = ask('B62', 'Fairing and primer', {f1: 9, s1: 60, s4: 2}); picked(a); bring(a);
  const b = ask('B59', 'Topcoat', {p2: 8, p7: 2, m1: 6, t1: 6}); picked(b); bring(b, 1); s = St.takeBack(s, b, 'm1', 2, KEEPER);
  at(-1);
  const c = ask('B45', 'Antifoul', {p4: 6, t1: 4, g1: 1}); picked(c); bring(c, 1);
  const d = ask('B63', 'Shaft out', {e1: 3, t4: 2}); picked(d); bring(d);
  ask('B54', 'Fill and sand', {f1: 12, t3: 10}, {note: 'We are out of filler since the morning.'}); // needed yesterday: late, and there is not enough filler
  const f = ask('B56', 'Repair port hull', {s2: 100, f2: 2}, {need: today}); picked(f, {s2: 60}); bring(f); // a part came, the rest waits
  s = St.correct(s, 'p3', 11, 'Broken or spilled', KEEPER);
  s = St.buy(s, {supplier: 'Oakum Marine Supply', due: today, lines: [{item: 'g1', ask: 12}, {item: 's2', ask: 200}]}, KEEPER);
  s = St.buy(s, {supplier: 'Selkie Coatings', due: today + 2, lines: [{item: 'f1', ask: 20}]}, KEEPER);
  at(0);
  s = St.receive(s, 'g1', 12, KEEPER, 19, '', {buy: 1}); // the gloves are here, the sanding discs not yet
  ask('B61', 'Mask and paint', {m2: 6, m3: 2, p3: 3}, {now: true, note: 'We wait at the boat.'});
  const h = ask('B62', 'Fairing and primer', {p1: 16, p6: 4, g3: 2}); s = St.pick(s, h, KEEPER);
  const i = ask('B50', 'Repair the bow', {f2: 3, g4: 2}); picked(i);
  const j = ask('B59', 'Topcoat', {p8: 2, g3: 2}, {now: true}); picked(j); s = St.take(s, j, RUN[0]);
  ask('B45', 'Antifoul', {p4: 5, t1: 4}, {need: today + 1});
  return s;
}
