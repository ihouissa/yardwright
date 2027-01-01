// Lift bookings, the page where a customer books, and the rules that each yard sets for itself. The rules live in state.rules and state.lifts; plan.js obeys them.
import {STARTS} from './demo.js';
import * as P from './plan.js';
import {S, keep, draw, toast, esc, icon, logo, money, plural, len, day, crew} from './app.js';
const $ = s => document.querySelector(s), main = $('#main'), FT = 3.2808;
const long = d => P.say(d, {weekday: 'short', day: 'numeric', month: 'short'}), change = fn => { const next = structuredClone(S); fn(next); keep(next); };
const ASKS = {weight: ['Weight', 'Weight, tonnes'], beam: ['Beam (width)', 'Beam'], draft: ['Draft (depth)', 'Draft'], insurance: ['Insurance', 'The boat is insured']};
const boatOf = id => S.requests.find(r => r.id === id).boat, liftName = id => P.liftOf(S, id)?.name ?? id;

/* The office: requests that wait, and the lifts that are booked */
let leaving = null; // the boat whose booking the office is about to cancel
addEventListener('hashchange', () => { leaving = null; });
export function bookings() {
  const wait = S.requests.filter(r => r.answer === 'new'), no = P.refused(S), {rules} = S;
  const lifts = S.boats.flatMap(b => b.stages.filter(s => s.lift && s.start >= S.today).map(s => [b, s])).sort((a, b) => a[1].start - b[1].start);
  const facts = r => [r.info?.contact, r.info?.weight ? `${r.info.weight} t` : 'Weight not known: ask before the lift', r.info?.beam && `beam ${len(r.info.beam)}`, r.info?.draft && `draft ${len(r.info.draft)}`, r.info?.insurance && `insured: ${r.info.insurance.toLowerCase()}`, r.info?.deposit && `deposit ${money(r.info.deposit)}`].filter(Boolean).map(esc).join(', ');
  const cancel = b => leaving === b.id ? `<div class="leave" role="group" aria-label="Cancel the booking of ${esc(b.name)}"><p>Cancel this booking? The boat and its job leave the plan, and the date is free again.</p><div class="row"><button class="fam-btn" data-cancel="${b.id}">Yes, cancel it</button><button class="fam-btn" data-stay="${b.id}">Keep it</button></div></div>` : `<div class="row"><button class="fam-btn" data-leave="${b.id}" aria-label="Cancel the booking of ${esc(b.name)}">Cancel booking</button></div>`;
  main.innerHTML = `<header class="fam-head"><div><h1>Bookings</h1><p class="fam-soft sub">${{ask: 'Owners ask for a date. You decide.', direct: 'Owners book a free date themselves.', office: 'Only the office books.'}[rules.who]}</p></div><a class="fam-btn" href="#/rules">Yard rules</a><a class="fam-btn"${wait.length ? '' : ' data-kind="main"'} href="#/book/office">New booking</a></header><div class="wrap">
    ${wait.length ? `<h2 style="margin-top:0">Waiting for your answer</h2>${wait.map((r, i) => { const other = P.otherDate(S, r); return `<div class="extra"><b>${esc(r.boat)}, ${len(r.length)}</b><b>${long(r.day)}</b><p>${esc(r.service.name)}. Back in the water ${long(r.launch)}. ${esc(liftName(r.lift))}.<br>${esc(r.owner)}, ${facts(r)}.</p>${other === undefined ? '' : `<p class="fam-note" data-tone="late" style="grid-column:1/-1">${icon('warn')}<span>This date is not free now. ${other ? `The next free date is ${long(other.day)}. Agree it with the owner first.` : 'No other date is free.'}</span></p>`}<div class="row">${other === null ? '' : `<button class="fam-btn"${i ? '' : ' data-kind="main"'} data-accept="${r.id}">${other ? `Book ${long(other.day)}` : 'Accept'}</button>`}<button class="fam-btn" data-refuse="${r.id}">Refuse</button></div></div>`; }).join('')}` : ''}
    ${no.length ? `<h2${wait.length ? '' : ' style="margin-top:0"'}>${no.some(r => r.cancelled) ? 'Refused or cancelled' : 'Refused'}</h2>${no.map(r => `<div class="extra"><b>${esc(r.boat)}, ${len(r.length)}</b><b>${long(r.day)}</b><p>${r.cancelled ? 'Cancelled. ' : ''}${esc(r.service.name)}. ${esc(r.owner)}, ${facts(r)}.</p><div class="row">${P.otherDate(S, r) === undefined ? `<button class="fam-btn" data-reopen="${r.id}" aria-label="Open the request of ${esc(r.boat)} again">Open again</button>` : '<span class="fam-soft">This date is not free now. For another date, make a new booking.</span>'}</div></div>`).join('')}` : ''}
    <h2${wait.length || no.length ? '' : ' style="margin-top:0"'}>Booked lifts</h2><table class="fam-table table book"><thead><tr><th>Day</th><th>Boat</th><th>Lift</th></tr></thead><tbody>${lifts.map(([b, s]) => `<tr><td>${s.start === S.today ? 'Today' : long(s.start)}</td><td><a href="#/boat/${b.id}">${esc(b.name)}</a><small>${esc(s.name)}, ${len(b.length)}${b.booked && s.name === 'Lift out' ? `. ${facts(b)}` : ''}</small>${s.name === 'Lift out' && P.requestOf(S, b) ? cancel(b) : ''}</td><td>${esc(liftName(s.lift))}</td></tr>`).join('')}</tbody></table></div>`;
}
main.addEventListener('click', e => { // cancel a booking: first a question, then the answer
  const d = e.target.closest('button')?.dataset ?? {}, id = d.leave ?? d.stay ?? d.cancel; if (!id) return;
  const b = P.boatOf(S, id), no = b && P.bookingFixedBy(S, b); leaving = null;
  if (!b) return draw();
  if (no && !d.stay) { draw(); return toast(`This booking cannot be cancelled. ${no}`); }
  if (d.cancel) { const r = P.requestOf(S, b); keep(P.cancelBooking(S, id)); draw(); $(`[data-reopen="${r.id}"]`)?.focus(); return toast(`${b.name} is cancelled. The date is free again. Tell ${b.owner}.`); }
  if (d.leave) leaving = id;
  draw(); $(d.leave ? `[data-stay="${id}"]` : `[data-leave="${id}"]`)?.focus({preventScroll: true});
});
main.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset ?? {}, id = +(d.accept ?? d.refuse ?? d.reopen); if (!id) return;
  if (d.reopen) { const next = P.reopen(S, id); if (next) keep(next); draw(); $(`[data-refuse="${id}"]`)?.focus(); return toast(next ? `${boatOf(id)} waits for your answer again. The date is kept.` : 'This date is not free now.'); }
  const r = S.requests.find(r => r.id === id), other = d.accept ? P.otherDate(S, r) : undefined;
  const next = d.accept ? P.addBooking(S, {...r, ...other}) : structuredClone(S);
  Object.assign(next.requests.find(r => r.id === id), other, {answer: d.accept ? 'yes' : 'no'});
  keep(next); draw(); toast(d.accept ? `${r.boat} is in the plan.` : `${r.boat} is refused. The date is free again.`); if (d.refuse) $(`[data-reopen="${id}"]`)?.focus({preventScroll: true});
});

/* Book a lift: for a customer, or for the office */
let sent = null, shown = 8;
export function bookPage(who) {
  const office = who === 'office', {rules} = S, top = office ? '' : `<div class="top">${logo}<a href="#/bookings">Leave</a></div>`;
  const page = inner => { main.innerHTML = `${office ? `<header class="fam-head"><div><a class="fam-soft parent" href="#/bookings">${icon('back')}Bookings</a><h1>New booking</h1></div></header><div class="wrap"><div class="narrow">` : `<div class="thin">${top}<div>`}${inner}</div></div>`; };
  if (sent && !office) {
    const r = sent; sent = null;
    return page(`<h1>${r.answer === 'yes' ? 'Your lift is booked' : 'Your request is with the yard'}</h1><p style="margin-top:.5rem">${r.answer === 'yes' ? 'Your boat has its place.' : `${esc(S.yard)} looks at it and answers you. The date is kept for you until then.`}</p><dl class="fam-facts"><dt>Boat</dt><dd>${esc(r.boat)}</dd><dt>Out of the water</dt><dd>${long(r.day)}</dd><dt>Back in the water</dt><dd>${long(r.launch)}</dd>${r.info.deposit ? `<dt>Deposit</dt><dd>${money(r.info.deposit)}. The yard tells you how to pay.</dd>` : ''}</dl>${rules.words ? `<p>${esc(rules.words)}</p>` : ''}<div class="row"><a class="fam-btn" href="#/bookings">See it as the office</a></div>`);
  }
  const offer = rules.services.filter(s => office || s.online);
  if (!office && (rules.who === 'office' || !offer.length)) return page(`<h1>Book a lift</h1><p style="margin-top:.5rem">${esc(S.yard)} takes bookings by phone. Please call the office.</p><div class="row"><a class="fam-btn" href="#/rules">Change this in the rules</a></div>`);
  const u = rules.unit, asks = Object.entries(rules.ask).filter(([, v]) => v !== 'off'), must = k => !office && rules.ask[k] === 'must', maybe = k => must(k) ? '' : ' (if you know it)';
  shown = 8;
  page(`${office ? '' : `<h1>Book a lift</h1><p class="fam-soft sub">${esc(S.yard)}</p>`}<form id="book">
    <fieldset><legend>What do you need?</legend>${offer.map((s, i) => `<label class="opt"><input type="radio" name="service" value="${s.id}"${i ? '' : ' checked'}><span><b>${esc(s.name)}</b><small>${plural(s.days, 'working day')} on land</small></span></label>`).join('')}</fieldset>
    <div class="two"><label class="fam-field">Length, ${u}<input class="fam-input" name="length" type="number" min="1" max="400" step="0.1" required inputmode="decimal"></label>${asks.map(([k]) => k === 'insurance' ? '' : `<label class="fam-field">${ASKS[k][1]}${k === 'weight' ? '' : `, ${u}`}${maybe(k)}<input class="fam-input" name="${k}" type="number" min="0.1" max="9999" step="0.1"${must(k) ? ' required' : ''} inputmode="decimal"></label>`).join('')}</div>
    <fieldset id="dates" aria-live="polite"></fieldset>
    <label class="fam-field">Boat name<input class="fam-input" name="boat" required maxlength="60" autocomplete="off"></label><label class="fam-field">Owner<input class="fam-input" name="owner" required maxlength="80" autocomplete="${office ? 'off' : 'name'}"></label><label class="fam-field">Phone or email<input class="fam-input" name="contact" required maxlength="120" autocomplete="${office ? 'off' : 'email'}"></label>
    ${rules.ask.insurance === 'off' ? '' : `<label class="tick fam-option"><input class="fam-check" type="checkbox" name="insurance"${must('insurance') ? ' required' : ''}>The boat is insured</label>`}
    ${rules.deposit ? `<p style="margin-top:1rem">Deposit: ${money(rules.deposit)}. ${office ? 'Collect it from the owner.' : 'The yard tells you how to pay.'}</p>` : ''}${rules.words && !office ? `<p style="margin-top:1rem">${esc(rules.words)}</p>` : ''}
    <div class="row"><button class="fam-btn" data-kind="main">${office ? 'Book it' : rules.who === 'ask' ? 'Ask for this date' : 'Book this date'}</button></div></form>`);
  const f = $('#book'), per = u === 'ft' ? FT : 1, field = k => f.elements.namedItem(k), m = k => +field(k)?.value / per || undefined, want = () => ({service: offer.find(s => s.id === +f.service.value), length: m('length'), weight: +f.weight?.value || undefined});
  const dates = () => {
    const w = want(), box = $('#dates'), was = f.querySelector('[name=slot]:checked')?.value;
    if (!w.length) { box.innerHTML = '<legend>Free dates</legend><p>Give the length of the boat first.</p>'; return; }
    const free = P.slots(P.withRequests(S), w, office), fit = S.lifts.some(l => (office || l.online) && P.carries(l, w.length, w.weight));
    box.innerHTML = `<legend>Free dates</legend>${free.length ? `<div class="dates2">${free.slice(0, shown).map(x => `<label class="opt"><input type="radio" name="slot" required value="${x.day}"${String(x.day) === was ? ' checked' : ''}><span><b>${long(x.day)}</b><small>In the water ${long(x.launch)}${office ? `<br>${esc(liftName(x.lift))}` : ''}</small></span></label>`).join('')}</div>${free.length > shown ? '<button class="fam-btn" type="button" id="more">More dates</button>' : ''}` : `<p class="fam-note" data-tone="late">${icon('warn')}<span>${fit ? `No date is free in the next ${rules.ahead} working days.` : office ? 'No lift here can carry this boat.' : 'This boat is too big to book here.'}${office ? '' : ' Please call the office.'}</span></p>`}`;
    if ($('#more')) $('#more').onclick = () => { shown += 16; dates(); };
  };
  f.oninput = e => { if (['length', 'weight', 'service'].includes(e.target.name)) dates(); };
  f.onsubmit = e => {
    e.preventDefault();
    const w = want(), slot = P.slots(P.withRequests(S), w, office).find(x => x.day === +f.slot?.value);
    if (!slot) { dates(); return toast('Choose a free date.'); }
    const now = office || rules.who === 'direct', r = {id: Math.max(0, ...S.requests.map(r => r.id)) + 1, boat: f.boat.value.trim(), owner: f.owner.value.trim(), length: w.length, service: {...w.service}, ...slot, answer: now ? 'yes' : 'new',
      info: {contact: f.contact.value.trim(), weight: w.weight, beam: m('beam'), draft: m('draft'), insurance: f.insurance ? f.insurance.checked ? 'Yes' : 'No' : undefined, deposit: rules.deposit || undefined}};
    const next = now ? P.addBooking(S, r) : structuredClone(S);
    next.requests.push(r); keep(next);
    if (office) { location.hash = '#/bookings'; toast(`${r.boat} is in the plan.`); } else { sent = r; draw(); scrollTo(0, 0); }
  };
  dates();
}

/* Booking rules: everything that differs between yards */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], same = (a, b) => Object.keys(b).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
const num = (id, name, v, min, max, after = '') => `<label class="line"><span>${name}</span><span><input class="fam-input" type="number" id="${id}" data-rule="${id}" value="${v}" min="${min}" max="${max}" inputmode="numeric">${after}</span></label>`;
export function rulesPage() {
  const r = S.rules, u = r.unit, show = n => u === 'ft' ? Math.round(n * FT) : +n.toFixed(1), used = new Set([...S.boats.flatMap(b => b.stages.map(s => s.lift)), ...S.requests.filter(q => q.answer === 'new').map(q => q.lift)]);
  const seg = (rule, now, list) => `<span class="fam-seg seg" role="group">${list.map(([v, t]) => `<button data-set="${rule}" data-value="${v}" aria-pressed="${now === v}">${t}</button>`).join('')}</span>`;
  const crews = [['own', 'The owner'], ...S.crews.filter(c => c.id !== 'yard').map(c => [c.id, c.name])];
  main.innerHTML = `<header class="fam-head"><div><h1>Yard rules</h1><p class="fam-soft sub">Every yard works in its own way. Changes count at once.</p></div><a class="fam-btn" href="#/book">See the booking page</a></header><div class="wrap rules">
    <p id="effect" role="status"></p>
    <h2>Start from</h2><div class="starts">${Object.entries(STARTS).map(([k, s]) => `<button data-start="${k}" aria-pressed="${same(r, s.rules)}"><b>${s.name}</b><small>${s.say}</small></button>`).join('')}</div>
    <h2>Who books</h2><div class="line"><span>An owner can</span>${seg('who', r.who, [['ask', 'Ask for a date'], ['direct', 'Book a date'], ['office', 'Only call']])}</div>
      ${num('notice', 'Earliest booking', r.notice, 1, 60, 'working days ahead')}${num('ahead', 'Latest booking', r.ahead, 5, 80, 'working days ahead')}${num('deposit', 'Deposit', r.deposit, 0, 100000, '$, 0 for none')}
    <h2>When you lift</h2><div class="line"><span>Days</span><span class="ticks">${DAYS.map((d, i) => `<label class="tick fam-option"><input class="fam-check" type="checkbox" data-day="${i}"${r.days[i] ? ' checked' : ''}>${d}</label>`).join('')}</span></div>
      <div class="line"><span>Closed on</span><span class="ticks">${r.closed.map(d => `<button class="fam-btn" data-open="${d}" aria-label="Remove ${long(d)}">${long(d)}${icon('close')}</button>`).join('')}<input class="fam-input" type="date" id="closed" aria-label="Add a closed day" min="2027-02-10" max="2027-12-31"><button class="fam-btn" id="addClosed">Add</button></span></div>
      ${num('room', 'Boats on the hardstand', r.room, 1, 500, 'at most')}
    <h2>Lifts</h2><div class="fam-scroll"><table class="fam-table table edit"><thead><tr><th>Name</th><th>Longest boat, ${u}</th><th>Heaviest boat, t</th><th>Lifts in a day</th><th>Price, $</th><th>Owners can book</th><th></th></tr></thead><tbody>${S.lifts.map((l, i) => `<tr><td><input class="fam-input" data-lift="${i}" data-k="name" value="${esc(l.name)}" maxlength="30" aria-label="Name"></td>${[['length', show(l.length), 'Longest boat'], ['weight', l.weight, 'Heaviest boat'], ['perDay', l.perDay, 'Lifts in a day'], ['fee', l.fee ?? 0, 'Price of a lift']].map(([k, v, t]) => `<td><input class="fam-input" type="number" min="${k === 'fee' ? 0 : 1}" max="${{perDay: 30, fee: 100000}[k] ?? 3000}" data-lift="${i}" data-k="${k}" value="${v}" aria-label="${t}, ${esc(l.name)}"></td>`).join('')}<td><input class="fam-check" type="checkbox" data-lift="${i}" data-k="online"${l.online ? ' checked' : ''} aria-label="Owners can book ${esc(l.name)}"></td><td>${used.has(l.id) ? '' : `<button class="fam-btn x" data-kind="quiet" data-icon data-nolift="${i}" aria-label="Remove ${esc(l.name)}">${icon('close')}</button>`}</td></tr>`).join('')}</tbody></table></div><div class="row"><button class="fam-btn" id="addLift">Add a lift</button></div>
    <h2>Work you offer</h2><div class="fam-scroll"><table class="fam-table table edit"><thead><tr><th>Name</th><th>Who does it</th><th>People</th><th>Working days</th><th>Owners can book</th><th></th></tr></thead><tbody>${r.services.map((s, i) => `<tr><td><input class="fam-input" data-service="${i}" data-k="name" value="${esc(s.name)}" maxlength="40" aria-label="Name"></td><td><select class="fam-input" data-service="${i}" data-k="crew" aria-label="Who does ${esc(s.name)}">${crews.map(([v, t]) => `<option value="${v}"${v === s.crew ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></td>${[['people', 'People', 14], ['days', 'Working days', 60]].map(([k, t, max]) => `<td><input class="fam-input" type="number" min="1" max="${max}" data-service="${i}" data-k="${k}" value="${s[k]}" aria-label="${t}, ${esc(s.name)}"></td>`).join('')}<td><input class="fam-check" type="checkbox" data-service="${i}" data-k="online"${s.online ? ' checked' : ''} aria-label="Owners can book ${esc(s.name)}"></td><td>${r.services.length > 1 ? `<button class="fam-btn x" data-kind="quiet" data-icon data-noservice="${i}" aria-label="Remove ${esc(s.name)}">${icon('close')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div><div class="row"><button class="fam-btn" id="addService">Add work</button></div>
    <h2>Crews and prices for an hour</h2><div class="fam-scroll"><table class="fam-table table edit"><thead><tr><th>Name</th><th>People</th><th>Costs you, $</th><th>Owner pays, $</th></tr></thead><tbody>${S.crews.map((c, i) => `<tr><td><input class="fam-input" data-crew="${i}" data-k="name" value="${esc(c.name)}" maxlength="40" aria-label="Name"></td>${[['people', 1, 200, 'People'], ['cost', 0, 2000, 'Cost of an hour'], ['price', 0, 2000, 'Price of an hour']].map(([k, min, max, t]) => `<td><input class="fam-input" type="number" min="${min}" max="${max}" data-crew="${i}" data-k="${k}" value="${c[k]}" aria-label="${t}, ${esc(c.name)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="fam-soft fam-small how">New prices count for new stages and for owners who pay by the hour. A fixed price stays as agreed.</p>
      ${[['markup', 'Added to materials', S.money.markup, 200, '%'], ['tax', 'Tax on a bill', S.money.tax, 50, '%'], ['terms', 'Time to pay', S.money.terms, 120, 'working days']].map(([k, n, v, max, after]) => `<label class="line"><span>${n}</span><span><input class="fam-input" type="number" data-money="${k}" value="${v}" min="0" max="${max}">${after}</span></label>`).join('')}<label class="line"><span>Name of the tax</span><input class="fam-input" data-money="taxName" data-k="name" value="${esc(S.money.taxName)}" maxlength="12"></label><p class="fam-soft fam-small how">A new tax or time to pay counts for new bills. A bill that is made does not change.</p>
    <h2>Store</h2><label class="line"><span>Say "use soon"</span><span><input class="fam-input" type="number" data-store="soon" value="${S.store.rules.soon}" min="0" max="365">days before the use-by date</span></label>
    <h2>What you ask the owner</h2>${Object.entries(ASKS).map(([k, [t]]) => `<div class="line"><span>${t}</span>${seg('ask.' + k, r.ask[k], [['must', 'Must answer'], ['ask', 'Can answer'], ['off', 'Do not ask']])}</div>`).join('')}
      <div class="line"><span>Lengths in</span>${seg('unit', r.unit, [['m', 'Metres'], ['ft', 'Feet']])}</div>
      <label class="fam-field">Your words on the booking page<textarea class="fam-input" data-rule="words" rows="3" maxlength="600">${esc(r.words)}</textarea></label></div>`;
  effect();
}
function effect() {
  const n = P.warnings(S).filter(w => w.kind === 'lift').length, box = $('#effect');
  box.className = n ? 'fam-note' : 'fam-state'; if (n) box.dataset.tone = 'late'; else delete box.dataset.tone;
  box.innerHTML = n ? `${icon('warn')}<span>${plural(n, 'booking problem')} with these rules. Nothing has moved. <a href="#/plan">Look at the plan</a></span>` : `${icon('check')}All booked lifts follow these rules.`;
}
main.addEventListener('change', e => {
  const t = e.target, d = t.dataset; if (!$('.rules') || t.id === 'closed') return;
  if (t.type === 'number') { const v = Math.round(+t.value); if (!t.value || !(v >= +t.min && v <= +t.max)) { toast(`Give a number from ${t.min} to ${t.max}.`); return rulesPage(); } t.value = v; }
  if (d.k === 'name' && !t.value.trim()) { toast('Give it a name.'); return rulesPage(); }
  const v = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value : t.value.trim();
  if (d.day) { const days = S.rules.days.with(+d.day, v); if (!days.some(Boolean)) { t.checked = true; return toast('Keep one day for lifts.'); } change(n => { n.rules.days = days; }); }
  else if (d.rule) {
    const o = {...S.rules, [d.rule]: v}; if (o.notice > o.ahead) { toast('The earliest booking must come before the latest.'); return rulesPage(); }
    change(n => { n.rules[d.rule] = v; });
  } else if (d.store) change(n => { n.store.rules[d.store] = v; });
  else if (d.money) change(n => { n.money[d.money] = v; });
  else if (d.crew) change(n => { n.crews[d.crew][d.k] = v; });
  else if (d.lift) change(n => { n.lifts[d.lift][d.k] = d.k === 'length' && n.rules.unit === 'ft' ? v / FT : v; });
  else if (d.service) {
    const s = {...S.rules.services[d.service], [d.k]: v}, c = crew(s.crew);
    if (s.crew !== 'own' && s.people > c.people) { toast(`${c.name}: only ${c.people} in the crew.`); return rulesPage(); }
    change(n => { n.rules.services[d.service] = s; });
  } else return;
  const at = document.querySelectorAll('[data-start]'); at.forEach(b => b.setAttribute('aria-pressed', same(S.rules, STARTS[b.dataset.start].rules)));
  effect();
});
main.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !$('.rules')) return;
  const d = t.dataset;
  if (d.start) change(n => Object.assign(n.rules, structuredClone(STARTS[d.start].rules)));
  else if (d.set) change(n => { const [a, b] = d.set.split('.'); if (b) n.rules[a][b] = d.value; else n.rules[a] = d.value; });
  else if (d.open) change(n => { n.rules.closed = n.rules.closed.filter(x => x !== +d.open); });
  else if (t.id === 'addClosed') { const x = P.dayOf($('#closed').value); if (x === null) return toast('Choose a day from Monday to Friday.'); change(n => { n.rules.closed = [...new Set([...n.rules.closed, x])].sort((a, b) => a - b); }); }
  else if (t.id === 'addLift') change(n => { let i = 1; while (n.lifts.some(l => l.id === 'L' + i)) i++; n.lifts.push({id: 'L' + i, name: `New lift ${i}`, length: 15, weight: 30, perDay: 2, fee: 0, online: false}); });
  else if (d.nolift) change(n => { n.lifts.splice(d.nolift, 1); });
  else if (t.id === 'addService') change(n => { n.rules.services.push({id: Math.max(...n.rules.services.map(s => s.id)) + 1, name: 'New work', crew: 'ship', people: 1, days: 1, online: false}); });
  else if (d.noservice) change(n => { n.rules.services.splice(d.noservice, 1); });
  else return;
  const find = d.set ? `[data-set="${d.set}"][data-value="${d.value}"]` : d.start ? `[data-start="${d.start}"]` : t.id ? '#' + t.id : null;
  rulesPage(); if (find) $(find)?.focus({preventScroll: true});
});
