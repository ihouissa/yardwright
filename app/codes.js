// What a barcode means. No page and no camera here, so it can be tested alone.
//   Any code can be taught: the number on a can (EAN, UPC), a supplier's own code, or a QR code.
//   Our own labels: YW:T:p1 is a thing, YW:S:A1 is a shelf.
//   A GS1 code can hold more than the product: (01) product, (10) batch, (17) use by, (15) best before.
const GS = '\x1d', AIM = /^\](C1|d2|Q3|e0)/; // what a scanner sends in front of a GS1 code, if it is set to do so
export const tidyCode = text => String(text ?? '').replace(AIM, '').replace(/[\x00-\x1f\x7f]/g, '').trim().replace(/^\(01\)/, '');
export const labelOf = (kind, id) => `YW:${kind === 'shelf' ? 'S' : 'T'}:${id}`;
export function ours(text) { const m = /^YW:([TS]):(.+)$/i.exec(tidyCode(text)); return m && {kind: m[1].toUpperCase() === 'S' ? 'shelf' : 'thing', id: m[2]}; }
// The same product number can come with or without zeros in front: 12 digits from one scanner, 13 or 14 from another.
// Remembers what it worked out, so that a long list stays quick.
export const memo = fn => { const known = new Map(); return t => { let v = known.get(t); if (v === undefined) { if (known.size > 2e4) known.clear(); known.set(t, v = fn(t)); } return v; }; };
export const same = memo(code => { const c = tidyCode(code); return /^(\d{8}|\d{12,14})$/.test(c) ? c.padStart(14, '0') : c.replace(/\s+/g, '').toUpperCase(); });
export function goodNumber(n) { if (!/^(\d{8}|\d{12,14})$/.test(n)) return false; const d = [...n.padStart(14, '0')].map(Number); return d.reduce((t, x, i) => t + x * (i % 2 ? 1 : 3), 0) % 10 === 0; }

const iso = t => { // YYMMDD. Day 00 means the last day of the month.
  const [y, m, d] = [2000 + +t.slice(0, 2), +t.slice(2, 4), +t.slice(4, 6)]; if (m < 1 || m > 12 || d > 31) return null;
  const at = d ? new Date(Date.UTC(y, m - 1, d)) : new Date(Date.UTC(y, m, 0)); return at.getUTCMonth() === m - 1 ? at.toISOString().slice(0, 10) : null;
};
const FIXED = {'00': 18, '01': 14, '02': 14, 11: 6, 12: 6, 13: 6, 15: 6, 16: 6, 17: 6, 20: 2};
// Gives {product, batch, use} or null if the text is not a GS1 code.
export function gs1(text) {
  text = String(text ?? '').trim(); const parts = {}, sure = AIM.test(text) || text.includes(GS); let rest = text.replace(AIM, '').replace(/^\x1d/, '');
  if (/^\(\d{2,4}\)/.test(rest)) for (const [, ai, v] of rest.matchAll(/\((\d{2,4})\)([^(]*)/g)) parts[ai] ??= v.replaceAll(GS, '').trim();
  else {
    if (!sure && !(/^01\d{14}./.test(rest) && goodNumber(rest.slice(2, 16)))) return null;
    while (rest) {
      const ai = rest.slice(0, 2), n = FIXED[ai]; if (!/^\d\d$/.test(ai)) break;
      if (n) { parts[ai] ??= rest.slice(2, 2 + n); rest = rest.slice(2 + n).replace(/^\x1d/, ''); }
      else if (['10', '21', '37', '30'].includes(ai)) { const end = rest.indexOf(GS); parts[ai] ??= rest.slice(2, end < 0 ? undefined : end); rest = end < 0 ? '' : rest.slice(end + 1); }
      else { const end = rest.indexOf(GS); if (end < 0) break; rest = rest.slice(end + 1); } // a part that we do not use
    }
  }
  const product = parts['01'] ?? parts['02'], date = parts[17] ?? parts[15];
  if (!/^\d{14}$/.test(product ?? '')) return null;
  return {product, batch: parts[10]?.slice(0, 40) || '', use: date && /^\d{6}$/.test(date) ? iso(date) : null};
}
// What is this code in this yard? {kind: 'thing', item, size, batch, use} or {kind: 'shelf', shelf} or {kind: 'unknown', code, batch, use}
export function find(state, text) {
  const own = ours(text), items = state.store.items, low = t => t.toLowerCase();
  if (own?.kind === 'shelf') { const shelf = items.find(i => low(i.shelf) === low(own.id))?.shelf; return shelf ? {kind: 'shelf', shelf} : {kind: 'unknown', code: tidyCode(text), own: true}; }
  if (own) { const item = items.find(i => low(i.id) === low(own.id)); return item ? {kind: 'thing', item, size: null, batch: '', use: null} : {kind: 'unknown', code: tidyCode(text), own: true}; }
  const g = gs1(text), code = g ? (g.product.startsWith('0') ? g.product.slice(1) : g.product) : tidyCode(text), key = same(code), more = {batch: g?.batch ?? '', use: g?.use ?? null};
  for (const item of items) for (const c of item.codes ?? []) if (key && same(c.code) === key) return {kind: 'thing', item, size: c.size, code: c.code, ...more};
  return {kind: 'unknown', code, ...more};
}
