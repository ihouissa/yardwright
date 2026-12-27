// What a person reads and types about a price: words, amounts, the sum of one line. Used by price-builder.js (plain) and price.tsx (React).
// The sums themselves are in price.js. MIT licence.
import { line } from './price.js';

export const priceEnglish = {
  priceWork: 'Work', priceAmount: 'Amount', priceFrom: 'Made from', priceCol: 'Price', priceSize: 'Size?', priceNone: 'No price', priceExtra: 'Extra', priceNoWork: 'No work here yet.',
  priceClient: 'Client pays', priceOwn: 'Your price, before tax', priceUse: 'Use the worked-out price', priceWorked: 'Worked out', priceTogether: 'Lines together', priceRounded: 'Rounded', priceChange: 'Your change', priceDeposit: 'Deposit',
  priceNotAll: 'This is not the full price yet', priceMissing: 'Lines with no amount: {n}', priceUnpriced: 'Lines with no price: {n}',
  priceYou: 'For you only', priceHours: 'Hours of work', priceWages: 'Wages', priceMaterials: 'Materials', priceOutside: 'Outside cost', priceLeft: 'Left for you and overheads', pricePerHour: 'Each hour earns', priceLoss: 'You lose money at this price.',
  priceUnknown: 'Lines with a set price and no cost: {n}. Add hours and materials to see your profit.',
  priceWhat: 'What', priceHowMuch: 'How much, {unit}', priceSet: 'Set price, {money}', priceSetHelp: '{one}. Leave empty to use hours', priceOr: 'Or make the price from this. {one}', priceHoursOne: 'Hours', priceMatOne: 'Materials, {money}', priceOutOne: 'Outside cost, {money}', priceOption: 'Extra: the client chooses',
  priceAdd: 'Add a line', priceAddPart: 'Add a part', priceNewPart: 'New part', priceEdit: 'Change this line', priceDelete: 'Delete', priceSave: 'Save', priceCancel: 'Cancel',
  priceNeedName: 'Say what the work is.', priceNeedAmount: 'Add how much.', priceNeedPrice: 'Add a price, or hours and materials.', priceNeedNumber: '“{text}” is not a number.', priceNeedPlus: 'Use numbers above zero.',
  priceH: '{n} h', priceMatText: '{n} materials', priceOutText: '{n} outside', priceEach: 'each', priceOneEach: 'For each one', priceOne: 'For one {unit}', unitEach: 'each', unitHour: 'hours', unitM2: 'm²', unitM: 'm', unitM3: 'm³', unitKg: 'kg', unitL: 'L',
};
export const priceArabic = {
  priceWork: 'العمل', priceAmount: 'الكمية', priceFrom: 'مكوّنات السعر', priceCol: 'السعر', priceSize: 'المقاس؟', priceNone: 'بلا سعر', priceExtra: 'إضافي', priceNoWork: 'لا يوجد عمل هنا بعد.',
  priceClient: 'يدفع العميل', priceOwn: 'سعرك قبل الضريبة', priceUse: 'استخدم السعر المحسوب', priceWorked: 'السعر المحسوب', priceTogether: 'مجموع البنود', priceRounded: 'بعد التقريب', priceChange: 'تعديلك', priceDeposit: 'الدفعة المقدمة',
  priceNotAll: 'هذا ليس السعر الكامل بعد', priceMissing: 'بنود بلا كمية: {n}', priceUnpriced: 'بنود بلا سعر: {n}',
  priceYou: 'لك فقط', priceHours: 'ساعات العمل', priceWages: 'الأجور', priceMaterials: 'المواد', priceOutside: 'تكلفة خارجية', priceLeft: 'الباقي لك وللمصاريف العامة', pricePerHour: 'ما تكسبه كل ساعة', priceLoss: 'تخسر المال بهذا السعر.',
  priceUnknown: 'بنود بسعر محدد وبلا تكلفة: {n}. أضف الساعات والمواد لترى ربحك.',
  priceWhat: 'ما العمل؟', priceHowMuch: 'الكمية، {unit}', priceSet: 'سعر محدد، {money}', priceSetHelp: '{one}. اتركه فارغًا لاستخدام الساعات', priceOr: 'أو احسب السعر من هذا. {one}', priceHoursOne: 'الساعات', priceMatOne: 'المواد، {money}', priceOutOne: 'تكلفة خارجية، {money}', priceOption: 'إضافي: يختاره العميل',
  priceAdd: 'أضف بندًا', priceAddPart: 'أضف جزءًا', priceNewPart: 'جزء جديد', priceEdit: 'تعديل هذا البند', priceDelete: 'حذف', priceSave: 'حفظ', priceCancel: 'إلغاء',
  priceNeedName: 'اكتب ما هو العمل.', priceNeedAmount: 'أضف الكمية.', priceNeedPrice: 'أضف سعرًا، أو ساعات ومواد.', priceNeedNumber: '«{text}» ليس رقمًا.', priceNeedPlus: 'استخدم أرقامًا أكبر من الصفر.',
  priceH: '{n} س', priceMatText: '{n} مواد', priceOutText: '{n} خارجي', priceEach: 'للواحد', priceOneEach: 'للقطعة الواحدة', priceOne: 'لكل {unit}', unitEach: 'قطعة', unitHour: 'ساعات', unitM2: 'م²', unitM: 'م', unitM3: 'م³', unitKg: 'كغ', unitL: 'لتر',
};
const fill = (t, x) => t.replace(/\{(\w+)\}/g, (_, k) => x[k]);
const UNIT = { each: 'unitEach', hour: 'unitHour', m2: 'unitM2', m: 'unitM', m3: 'unitM3', kg: 'unitKg', L: 'unitL' };

/** Everything a page needs to show prices.
    units: how this person sees a unit, for example { m2: { name: 'sq ft', per: 10.76391 } }. The data always stays metric.
    money(n): an amount of money as text. rtl: keep numbers in one piece between Arabic words. */
export function viewer({ locale = 'en-NZ', symbol = '$', words = priceEnglish, units = {}, money, rtl = false } = {}) {
  const w = words, whole = (x) => (rtl ? `\u2066${x}\u2069` : String(x));
  const cash = money ?? ((n) => whole((n < 0 ? '−' : '') + symbol + Math.abs(n).toLocaleString(locale, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })));
  const num = (n, d = 2) => whole(Number(n).toLocaleString(locale, { maximumFractionDigits: d }));
  const per = (u) => units[u]?.per ?? 1, unit = (u) => units[u]?.name ?? (UNIT[u] ? w[UNIT[u]] : u);
  const forOne = (u) => (u === 'each' ? w.priceOneEach : fill(w.priceOne, { unit: unit(u) }));
  const amount = (l) => (l.qty == null ? w.priceSize : l.unit === 'each' ? `${num(l.qty)} ×` : `${num(l.qty * per(l.unit), 1)} ${unit(l.unit)}`);
  const parts = (r) => [r.hours ? fill(w.priceH, { n: num(r.hours) }) : '', r.mat ? fill(w.priceMatText, { n: cash(r.mat) }) : '', r.out ? fill(w.priceOutText, { n: cash(r.out) }) : ''].filter(Boolean).join(' + ');
  /** What a price is made from: "8 h + $290 materials", or "$20 / m²". */
  const from = (l, r) => (l.rate != null ? `${cash(l.rate / per(l.unit))} ${l.unit === 'each' ? w.priceEach : `/ ${unit(l.unit)}`}` : !r.ready || (l.unit === 'hour' && l.hours === 1 && !r.mat && !r.out) ? '' : parts(r)); // "3 hours, 3 h" says one thing twice
  /** The sum of one line, while a person types. */
  const sums = (l, set) => { const r = line(l, set); if (!r.ready) return r.lack === 'amount' ? w.priceNeedAmount : w.priceNeedPrice;
    const mark = l.markup ?? set.markup ?? 0, left = l.rate != null ? `${num(l.qty * per(l.unit))} × ${cash(l.rate / per(l.unit))}` : [r.hours ? `${fill(w.priceH, { n: num(r.hours) })} × ${cash(l.charge ?? set.charge)}` : '', r.mat || r.out ? `${parts({ ...r, hours: 0 })}${mark ? ` + ${num(mark * 100)}%` : ''}` : ''].filter(Boolean).join(' + ') || cash(0);
    return `${left} = ${cash(r.sell)}`; };
  /** The text of a number in a field, in the unit that the person uses. */
  const field = (l, k) => { const n = l[k], p = per(l.unit); return n == null ? '' : String(k === 'qty' ? Number((n * p).toFixed(2)) : Number((n / p).toFixed(4))); };
  /** Reads the form of a line: { name, qty, rate, hours, mat, out, option }, all as text. Gives { line } or { problem }. `l` stays as it was. */
  const read = (data, l) => {
    const next = { ...l, name: String(data.name ?? '').trim(), option: !!data.option }, p = per(l.unit);
    for (const k of ['qty', 'rate', 'hours', 'mat', 'out']) {
      const t = String(data[k] ?? '').trim(); if (t === field(l, k)) continue; // not touched: keep the exact number
      const n = t === '' ? null : Number(t.replace(/[,\s]/g, '').replace(symbol, '')); if (n !== null && !Number.isFinite(n)) return { problem: fill(w.priceNeedNumber, { text: t }) };
      next[k] = n === null ? null : k === 'qty' ? n / p : n * p;
    }
    const all = [next.rate, next.hours, next.mat, next.out];
    if (!next.name) return { problem: w.priceNeedName }; if (all.some((n) => n < 0)) return { problem: w.priceNeedPlus }; if (!(next.qty > 0)) return { problem: w.priceNeedAmount }; if (all.every((n) => n == null)) return { problem: w.priceNeedPrice };
    return { line: next };
  };
  /** Rows for the two boxes beside the lines. t: the result of totals(). */
  const client = (t, taxName) => [t.worked !== t.together && [w.priceTogether, cash(t.together)], [t.worked !== t.together ? w.priceRounded : w.priceWorked, cash(t.worked)], t.adjust && [w.priceChange, cash(t.adjust)], t.rates.tax != null && [`${t.rates.taxName ?? taxName}, ${num(t.rates.tax * 100)}%`, cash(t.tax)], t.deposit && [w.priceDeposit, cash(t.deposit)]].filter(Boolean);
  const yours = (t) => [[w.priceHours, num(t.hours, 1)], t.wages != null && [w.priceWages, cash(t.wages)], [w.priceMaterials, cash(t.mat)], t.out && [w.priceOutside, cash(t.out)], t.profit != null && [w.priceLeft, cash(t.profit), true], t.perHour != null && [w.pricePerHour, cash(t.perHour)]].filter(Boolean);
  const gaps = (t) => [t.missing.length && fill(w.priceMissing, { n: num(t.missing.length) }), t.unpriced.length && fill(w.priceUnpriced, { n: num(t.unpriced.length) })].filter(Boolean);
  /** A price for in a field: no comma, and cents only when there are some. */
  const plain = (n) => (n % 1 ? n.toFixed(2) : String(n));
  return { words: w, symbol, plain, cash, num, unit, per, forOne, amount, from, sums, field, read, client, yours, gaps, fill };
}
