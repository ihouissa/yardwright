// Made-up hours, orders, invoices and bills for the demo yard. The same every time. All companies are invented.
import {fill, rows} from './cost.js';
const LEAD = {paint: 'Tama Reid', ship: 'Oona Birch', eng: 'Lena Koch', fab: 'Gus Marlowe', elec: 'Pia Sund', yard: 'Bo Tranter', rig: 'Northline Rigging'};
const FROM = {paint: ['Paint and filler', 'Kestrel Coatings'], ship: ['Timber, resin and fixings', 'Oakum Marine Supply'], eng: ['Engine parts', 'Fairlead Engine Parts'], fab: ['Plate and welding wire', 'Tidemark Metals'], elec: ['Cable and panels', 'Gannet Electrical'], rig: ['Rod rigging', 'Northline Rigging'], yard: ['Slings', 'Oakum Marine Supply']};
const PACE = {'B62 Metal repairs': 1.19, 'B62 Fairing and primer': 1.12, 'B50 Repair the bow': 1.5, 'B59 Fill and sand': .9, 'B03 Generator out': 1.25, 'B58 Rudder bearings': 1.3};
const NOTES = {
  B62: [[3, 'Mara Quill', 'Captain Vale wants to see the primer before topcoat. Call them the day before.'], [10, 'Mara Quill', 'Rust found behind the port side filler. The price is with the owner.']],
  B63: [[8, 'Sol Easton', 'The tug has work on 25 February. It cannot be late.']],
  B49: [[9, 'Sol Easton', 'The supplier says the engine mounts come on Thursday.']],
};
export function addCosts(state) {
  fill(state);
  state.time = []; state.costs = []; state.bills = [];
  const buy = (boat, stage, kind, name, from, amount, st, day, due) => state.costs.push({id: state.costs.length + 1, boat, stage, kind, name, from, amount: Math.round(amount), state: st, day, due});
  state.boats.forEach((b, n) => {
    if (['B03', 'B63', 'B49'].includes(b.id)) b.pay = 'hours'; else b.pay = 'fixed';
    b.notes = (NOTES[b.id] ?? []).map(([day, by, text]) => ({day, by, text}));
    b.stages.forEach((s, i) => {
      if (s.done === 1 && s.check) s.signed = {who: b.manager, day: s.start + s.days - 1};
      const crew = state.crews.find(c => c.id === s.crew), pace = PACE[`${b.id} ${s.name}`] ?? .92 + (n * 7 + i * 5) % 15 / 100, begun = s.start <= state.today && s.done > 0;
      if (begun) { // one line of hours for each week
        const to = Math.min(s.start + s.days, state.today), parts = []; for (let d = s.start; d < Math.max(to, s.start + 1); d += 5) parts.push(Math.min(d + 4, Math.max(to - 1, s.start)));
        const all = Math.round(s.budget.hours * s.done * pace), each = Math.floor(all / parts.length);
        parts.forEach((day, k) => { const hours = k ? each : all - each * (parts.length - 1); if (hours) state.time.push({id: state.time.length + 1, boat: b.id, stage: s.id, crew: s.crew, by: LEAD[s.crew], day, hours, cost: crew.cost}); });
      }
      const [name, from] = FROM[s.crew], m = s.budget.material, o = s.budget.outside, over = .94 + (n * 5 + i * 3) % 12 / 100;
      if (m) {
        if (s.done === 1) buy(b.id, s.id, 'material', name, from, m * over, 'invoiced', s.start);
        else if (begun) { buy(b.id, s.id, 'material', name, from, m * .6, 'invoiced', s.start); buy(b.id, s.id, 'material', `${name}, second part`, from, m * .35, 'ordered', s.start + 1, state.today + 1); }
        else if (m > 2500 && s.start < state.today + 20) buy(b.id, s.id, 'material', name, from, m * over, 'ordered', state.today - 2, s.start - 1);
      }
      if (o && begun) buy(b.id, s.id, 'outside', /survey/i.test(s.name) ? 'Hull survey' : /fairing/i.test(s.name) ? 'Blasting team' : 'Testing', /survey/i.test(s.name) ? 'Bearing Marine Surveyors' : /fairing/i.test(s.name) ? 'Greywater Blasting' : 'Plumbline Testing', o * over, 'invoiced', s.start + 1);
    });
  });
  const bill = (boat, names, day, st) => { const b = state.boats.find(b => b.id === boat), list = rows(state, b).filter(r => names.includes(r.name)); state.bills.push({id: 1041 + state.bills.length, boat, day, state: st, items: list.map(r => ({row: r.id, name: r.name, amount: Math.round(r.price)}))}); };
  bill('B62', ['Lift out', 'Strip and survey'], -42, 'paid'); bill('B59', ['Lift out', 'Fill and sand'], -1, 'sent'); bill('B62', ['Metal repairs'], 3, 'sent'); bill('B07', ['Mast out'], 10, 'sent');
  return state;
}
