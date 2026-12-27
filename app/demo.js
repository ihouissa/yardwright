// A made-up yard on a made-up day. All boats, people, companies and prices are invented.
import {addCosts} from './demo-costs.js';
import {addStore} from './demo-store.js';
const TODAY = 11; // Tuesday 9 February 2027
const crews = [
  // people, then what one hour costs the yard and what the owner pays
  ['paint', 'Painters', 14, 62, 115], ['ship', 'Shipwrights', 9, 64, 118], ['eng', 'Engineers', 10, 72, 135], ['fab', 'Fabricators', 5, 68, 125], ['elec', 'Electricians', 4, 70, 130], ['yard', 'Lift crew', 8, 58, 110], ['rig', 'Northline Rigging', 2, 120, 150, true],
].map(([id, name, people, cost, price, outside]) => ({id, name, people, cost, price, outside}));

// Stages: [name, crew, start day, days, people, more]. Work in the past is done unless `more` says how far it is.
let count = 0;
const boat = (id, name, kind, length, job, manager, owner, promised, stages, more = {}) => ({
  id, name, kind, length, job, manager, owner, promised, arrives: Math.min(...stages.map(s => s[2])), ...more,
  stages: stages.map(([n, crew, start, days, people, m = {}]) => ({id: 's' + ++count, name: n, crew, start, days, people, done: start + days <= TODAY ? 1 : 0, ...m})),
});
const up = lift => ['Lift out', 'yard', null, 1, 2, {lift}], at = (row, day) => row.map((v, i) => i === 2 ? day : v), down = lift => ['Launch', 'yard', null, 1, 2, {lift}];
const quick = (day, lift) => [at(up(lift), day), ['Wash and sand', 'ship', day + 1, 1, 1], ['Antifoul', 'paint', day + 2, 2, 2], at(down(lift), day + 4)];

// Work that a yard offers for booking. `own`: the owner does the work.
const services = [
  {id: 1, name: 'Wash and antifoul', crew: 'paint', people: 2, days: 3, online: true},
  {id: 2, name: 'Hull check', crew: 'ship', people: 1, days: 1, online: true},
  {id: 3, name: 'Space for your own work', crew: 'own', people: 1, days: 5, online: false},
  {id: 4, name: 'Engine and shaft work', crew: 'eng', people: 2, days: 5, online: false},
];
// Three usual kinds of yard. Each is only a start: every rule can be changed after it.
export const STARTS = {
  refit: {name: 'Refit yard', say: 'Owners ask, the office decides', rules: {who: 'ask', notice: 5, ahead: 60, days: [true, true, true, true, true], room: 26, deposit: 500, ask: {weight: 'must', beam: 'ask', draft: 'ask', insurance: 'must'}, words: 'Please remove loose gear from the deck before the lift.'}},
  marina: {name: 'Small marina', say: 'Owners book a free date', rules: {who: 'direct', notice: 2, ahead: 40, days: [true, true, true, true, true], room: 26, deposit: 0, ask: {weight: 'ask', beam: 'off', draft: 'off', insurance: 'ask'}, words: 'Be at the dock 15 minutes before your lift.'}},
  slipway: {name: 'Commercial slipway', say: 'Only the office books', rules: {who: 'office', notice: 10, ahead: 60, days: [true, true, true, true, false], room: 26, deposit: 2000, ask: {weight: 'must', beam: 'must', draft: 'must', insurance: 'must'}, words: ''}},
};

export function demo() {
  count = 0;
  const boats = [
    boat('B62', 'Aurelia', 'Motor yacht', 50, 'Large refit', 'Mara Quill', 'Captain Idris Vale', 62, [
      ['Lift out', 'yard', -60, 1, 4, {lift: 'Big lift'}],
      ['Strip and survey', 'ship', -59, 15, 3, {place: 'Shed 1', check: 'Survey signed'}],
      ['Metal repairs', 'fab', -44, 45, 3, {place: 'Shed 1', risk: 'hot'}],
      ['Fairing and primer', 'paint', 1, 22, 5, {place: 'Shed 1', done: .45}],
      ['Topcoat', 'paint', 23, 15, 6, {place: 'Shed 1', risk: 'wet', check: 'Paint check'}],
      ['Engine service', 'eng', -20, 62, 3, {after: ['s2'], done: .5}],
      ['New cabling', 'elec', 5, 30, 2, {after: ['s2'], done: .2}],
      ['Fit deck gear', 'ship', 38, 14, 3, {after: ['s5'], place: 'Hardstand'}],
      ['Antifoul', 'paint', 52, 3, 3, {after: ['s8', 's6', 's7']}],
      ['Launch', 'yard', 55, 1, 4, {lift: 'Big lift', place: 'Big lift', check: 'Ready to launch'}],
      ['Sea trial', 'eng', 56, 3, 2, {place: 'At sea', check: 'Sea trial signed'}],
      ['Handover', 'ship', 59, 2, 1, {place: 'At sea'}]]),
    boat('B55', 'Tidewalker', 'Motor yacht', 22, 'Repaint', 'Mara Quill', 'Noor Abbott', 62, [
      ['Lift out', 'yard', 6, 1, 2, {lift: 'Lift 85 t'}], ['Remove fittings', 'ship', 8, 6, 2, {done: .5}], ['Fill and sand', 'paint', 14, 10, 2, {risk: 'dust'}],
      ['Primer and topcoat', 'paint', 39, 14, 4, {place: 'Shed 1', risk: 'wet', check: 'Paint check'}], ['Refit fittings', 'ship', 53, 6, 2, {place: 'Hardstand'}], ['Launch', 'yard', 59, 1, 2, {lift: 'Lift 85 t'}]]),
    boat('B06', 'Heron', 'Covered yacht', 56, 'Large refit', 'Mara Quill', 'Heron Holdings', null, [
      ['Lift out', 'yard', 62, 1, 4, {lift: 'Big lift', place: 'Big lift'}], ['Strip and survey', 'ship', 63, 10, 4, {place: 'Shed 1'}], ['Metal repairs', 'fab', 73, 12, 3, {place: 'Shed 1', risk: 'hot'}], ['Fairing and primer', 'paint', 85, 14, 5, {place: 'Shed 1'}]], {from: 'Berth', arrives: -20}),
    boat('B59', 'Halcyon', 'Motor yacht', 18, 'Repaint', 'Joss Tamura', 'Rena Falk', 25, [
      ['Lift out', 'yard', -12, 1, 2, {lift: 'Lift 85 t'}], ['Fill and sand', 'paint', -11, 13, 2], ['Topcoat', 'paint', 3, 14, 3, {place: 'Shed 2', risk: 'wet', done: .6, check: 'Paint check'}], ['Refit fittings', 'ship', 17, 5, 2, {place: 'Hardstand'}], ['Launch', 'yard', 22, 1, 2, {lift: 'Lift 85 t'}]]),
    boat('B54', 'Sandpiper', 'Motor yacht', 18, 'Repaint', 'Joss Tamura', 'Piet Lowe', 36, [
      ['Lift out', 'yard', 5, 1, 2, {lift: 'Lift 85 t'}], ['Fill and sand', 'paint', 9, 7, 2, {risk: 'dust', done: .3}], ['Primer and topcoat', 'paint', 18, 11, 3, {place: 'Shed 2', risk: 'wet', check: 'Paint check'}], ['Refit fittings', 'ship', 29, 5, 2, {place: 'Hardstand'}], ['Launch', 'yard', 34, 1, 2, {lift: 'Lift 85 t'}]]),
    boat('B56', 'Two Moons', 'Catamaran', 16, 'Hull repair and paint', 'Joss Tamura', 'Alba Crane', 45, [
      ['Lift out', 'yard', 7, 1, 2, {lift: 'Lift 85 t'}], ['Repair port hull', 'ship', 10, 12, 2, {done: .1}], ['Primer and topcoat', 'paint', 30, 9, 3, {place: 'Shed 2', risk: 'wet'}], ['Launch', 'yard', 41, 1, 2, {lift: 'Lift 85 t', place: 'Hardstand'}]]),
    boat('B01', 'Meridian', 'Motor yacht', 45, 'Propellers and anodes', 'Sol Easton', 'Captain Wren Osei', 13, [
      ['Lift out', 'yard', 11, 1, 4, {lift: 'Big lift', place: 'Big lift', done: .5}], ['Propellers and anodes', 'eng', 12, 1, 3, {place: 'Big lift'}], ['Launch', 'yard', 13, 1, 4, {lift: 'Big lift', place: 'Big lift'}]]),
    boat('B08', 'Harbour Swift', 'Passenger ferry', 36, 'Survey and shaft seals', 'Sol Easton', 'Crossways Ferries', 24, [
      ['Lift out', 'yard', 14, 1, 4, {lift: 'Big lift', place: 'Big lift'}], ['Wash and survey', 'ship', 15, 2, 2, {place: 'Hardstand', check: 'Survey signed'}], ['Shaft seals', 'eng', 17, 5, 2], ['Antifoul', 'paint', 22, 2, 3], ['Launch', 'yard', 24, 1, 4, {lift: 'Big lift', place: 'Big lift'}]], {from: 'Berth', arrives: 0, fixed: 'Back in service the next day'}),
    boat('B63', 'Stalwart', 'Harbour tug', 19, 'Shaft and rudder', 'Sol Easton', 'Bight Towage', 24, [
      ['Lift out', 'yard', 6, 1, 2, {lift: 'Lift 85 t'}], ['Shaft out', 'eng', 7, 5, 2, {done: .8}], ['Weld rudder stock', 'fab', 12, 4, 2, {risk: 'hot', permit: 'missing'}], ['Shaft in and align', 'eng', 16, 4, 2], ['Antifoul', 'paint', 20, 2, 2], ['Launch', 'yard', 22, 1, 2, {lift: 'Lift 85 t'}]]),
    boat('B07', 'Wandering Star', 'Sailing yacht', 43, 'Ten-year rig service', 'Joss Tamura', 'Captain Lio Marsh', 31, [
      ['Mast out', 'rig', 8, 2, 2], ['Rig service', 'rig', 10, 15, 2, {done: .05, hold: 'New rod rigging is on its way. It is due on 12 February.'}], ['Mast in', 'yard', 25, 1, 4], ['Tune the rig', 'rig', 26, 3, 2]], {from: 'Berth'}),
    boat('B03', 'Long Reach', 'Sailing yacht', 38, 'Generator rebuild', 'Sol Easton', 'Ama Ridley', 20, [
      ['Generator out', 'eng', 6, 3, 2], ['Rebuild and refit', 'eng', 9, 8, 2, {done: .3}], ['Test run', 'eng', 17, 2, 1]], {from: 'Berth'}),
    boat('B50', 'Corsair', 'Motor yacht', 16, 'Hull repair', 'Joss Tamura', 'Dev Hallam', 22, [
      ['Lift out', 'yard', 4, 1, 2, {lift: 'Lift 75 t'}], ['Repair the bow', 'ship', 5, 12, 2, {done: .5}], ['Paint the repair', 'paint', 17, 3, 2, {risk: 'wet'}], ['Launch', 'yard', 20, 1, 2, {lift: 'Lift 75 t'}]]),
    boat('B61', 'Skylark', 'Motor yacht', 17, 'Hull touch-up', 'Joss Tamura', 'Ines Rowan', 17, [
      ['Lift out', 'yard', 9, 1, 2, {lift: 'Lift 75 t'}], ['Mask and paint', 'paint', 11, 4, 2, {risk: 'wet', done: 0}], ['Launch', 'yard', 16, 1, 2, {lift: 'Lift 75 t'}]]),
    boat('B60', 'Tern', 'Sailing yacht', 12, 'Keel and antifoul', 'Joss Tamura', 'Hugo Penn', 19, [
      ['Lift out', 'yard', 10, 1, 2, {lift: 'Lift 75 t'}], ['Grind the keel', 'ship', 12, 3, 1, {risk: 'dust'}], ['Antifoul', 'paint', 15, 2, 2], ['Launch', 'yard', 18, 1, 2, {lift: 'Lift 75 t'}]]),
    boat('B49', 'Saltwind', 'Motor cruiser', 13, 'New engine', 'Sol Easton', 'Kit Moreau', 19, [
      ['Lift out', 'yard', 8, 1, 2, {lift: 'Lift 75 t'}], ['Engine out', 'eng', 9, 2, 2], ['Engine in', 'eng', 11, 6, 2, {done: 0, hold: 'Engine mounts have not arrived. The supplier says Thursday.'}], ['Launch', 'yard', 17, 1, 2, {lift: 'Lift 75 t'}]]),
    boat('B53', 'Osprey', 'Motor yacht', 16, 'New electronics', 'Sol Easton', 'Vera Holm', 20, [
      ['Lift out', 'yard', 8, 1, 2, {lift: 'Lift 85 t'}], ['Fit electronics', 'elec', 10, 7, 2, {done: .2}], ['Launch', 'yard', 18, 1, 2, {lift: 'Lift 85 t'}]]),
    boat('B58', 'Petrel', 'Sailing yacht', 16, 'Rudder bearings', 'Joss Tamura', 'Otto Brandt', 20, [
      ['Lift out', 'yard', 7, 1, 2, {lift: 'Lift 75 t'}], ['Rudder bearings', 'ship', 9, 8, 1, {done: .3}], ['Launch', 'yard', 18, 1, 2, {lift: 'Lift 75 t'}]]),
    boat('B02', 'Kingfisher', 'Motor cruiser', 15, 'Antifoul', 'Sol Easton', 'June Pascoe', 16, quick(11, 'Lift 85 t')),
    boat('B45', 'Dabchick', 'Motor cruiser', 14, 'Antifoul', 'Sol Easton', 'Ravi Stone', 13, quick(9, 'Lift 75 t')),
    boat('B46', 'Whimbrel', 'Hardtop cruiser', 11, 'Antifoul', 'Sol Easton', 'Cleo Marsh', 14, quick(10, 'Lift 75 t')),
    boat('B47', 'Marlin Blue', 'Hardtop cruiser', 11, 'Antifoul', 'Sol Easton', 'Sam Okoro', 18, quick(13, 'Lift 75 t')),
    boat('B48', 'Little Auk', 'Hardtop cruiser', 12, 'Antifoul', 'Sol Easton', 'Edie Lund', 26, quick(21, 'Lift 75 t')),
  ];
  return addStore(addCosts({
    v: 3, today: TODAY, yard: 'Harbour Yard', crews: structuredClone(crews), boats,
    money: {markup: 20, tax: 15, taxName: 'GST', terms: 10},
    places: ['Shed 1', 'Shed 2', 'Big lift'], requests: [
      {id: 1, boat: 'Second Wind', length: 12, owner: 'Tove Lindqvist', service: {...services[0]}, day: 18, launch: 22, lift: 'Lift 75 t', info: {contact: 'tove@example.com', weight: 9, insurance: 'Yes', deposit: 500}, answer: 'new'},
    ],
    // Size limits are made up. Weight in tonnes, length in metres.
    lifts: [
      {id: 'Big lift', name: 'Big lift', length: 60, weight: 600, perDay: 2, fee: 6500, online: false},
      {id: 'Lift 85 t', name: 'Lift 85 t', length: 25, weight: 85, perDay: 3, fee: 1200, online: true},
      {id: 'Lift 75 t', name: 'Lift 75 t', length: 18, weight: 75, perDay: 3, fee: 900, online: true},
    ],
    rules: {...structuredClone(STARTS.refit.rules), unit: 'm', closed: [44, 45, 65], services: structuredClone(services)},
    neighbours: [['B60', 'B61'], ['B54', 'B53'], ['B54', 'B55'], ['B55', 'B56'], ['B45', 'B46'], ['B46', 'B47']],
    extras: [
      {id: 'x1', boat: 'B62', name: 'Rust under the old paint, port side aft', words: 'We found rust in three plates when the old filler came off. We must cut them out and weld in new plate before the topcoat.', crew: 'fab', people: 3, days: 6, price: 28400, before: 's5', risk: 'hot', by: 'Tama Reid, painter', day: 10, answer: 'asked'},
      {id: 'x2', boat: 'B63', name: 'New stern gland', words: 'The gland is worn. We changed it while the shaft was out.', crew: 'eng', people: 1, days: 1, price: 1850, before: null, by: 'Lena Koch, engineer', day: 8, answer: 'yes', who: 'Bight Towage', when: '4 Feb 2027'},
    ],
  }));
}
