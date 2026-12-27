# The price rules

One set of rules for every app of All Hands Build. The same work gets the same price in each of them.

| File | What |
|---|---|
| `price.js` | The sums. Plain JavaScript, no packages, no page |
| `price-view.js` | Words, amounts and the reading of a form, in English and Arabic |
| `price-builder.js` | The builder as HTML text, for an app without React |
| `price-cases.json` | Shared test cases. Every version, in any language, must give these results |
| `price.test.js` | Runs the cases. An app that copies the rules runs them too |

The family project also has the builder for React (`PriceBuilder`) and the same rules in Python with exact decimals (`price_check.py`).

**An app keeps its own way to measure.** A painter measures rooms, a boatyard has stages, an engineer has quantities from a model. Each one makes lines, and the lines go through these rules.

## One line
| Field | Meaning |
|---|---|
| `qty`, `unit` | How much. Units are metric: `each`, `hour`, `m`, `m2`, `m3`, `kg`, `L`. A page may show feet |
| `hours`, `mat`, `out` | For **one** unit: hours of work, cost of materials, cost of another company or a machine |
| `rate` | A set price for one unit. It wins over the three above |
| `charge`, `wage`, `markup` | Only when this line has other rates than the estimate, for example its own crew |
| `step` | Round this price to 1, 10 or another step. Without it: to the cent |
| `option` | An extra. It counts only when the client chose it |

1. **Price** = `qty × rate`, or `qty × (hours × charge + (mat + out) × (1 + markup))`.
2. **Cost** = `qty × (hours × wage + mat + out)`.
3. A set price with no `hours` has an **unknown cost**. Write `hours: 0` to say that there is no work of your own in it.

## Blank is not zero
- No amount, or an amount of 0: the line is in `missing`.
- No price at all, or hours with no hourly rate: the line is in `unpriced`.
- Both are left out of the total, and `complete` is false. Never show such a total as the full price.
- A price of 0 is an answer: the work is free.
- When a cost is unknown, `profit`, `wages` and `perHour` are `null`. There is no half answer.

## The whole estimate
1. Round each line, then add. So the lines on paper always make the total.
2. Round the sum to `step`, if there is one. This is the **worked-out price**.
3. Add `adjust`: the difference between that and the price that a person typed. It can be negative.
4. Tax is on that amount: `tax = net × rate`. The total is `net + tax`.
5. Deposit = `total × deposit`.

**Rounding:** half goes away from zero: 2.345 is 2.35, and -2.345 is -2.35. A number closer than 0.000000001 to a half counts as a half, because computers cannot hold numbers like 1.005 exactly. Above about one million, this distance grows with the number (its size ÷ 2^50). Exactly at the edge of that distance, JavaScript and exact decimals can still differ, because JavaScript cannot hold the number itself. Amounts below 1,000,000,000 with six decimals or fewer never come near that edge.

**Sent means fixed:** `send()` copies the rates and the tax into the estimate. Later changes in the settings do not touch it. `takeBack()` makes it a draft again, with the rates of that day.

## An estimate as a file
`toFile()` writes it and `readFile()` checks it. The text is JSON.

```json
{
  "format": "allhandsbuild-estimate", "version": 1,
  "app": "sitehand", "currency": "NZD",
  "id": "q1", "no": 1042, "title": "Bathroom", "state": "sent", "day": "2026-12-28",
  "deposit": 0.2, "adjust": 0, "picks": [],
  "rates": { "charge": 75, "wage": 45, "markup": 0.2, "tax": 0.15, "taxName": "GST" },
  "sections": [{ "id": "s1", "name": "Bathroom", "lines": [
    { "id": "l1", "name": "Fit a new tap", "unit": "each", "qty": 1, "hours": 1, "mat": 140, "option": false,
      "from": { "app": "barrow", "kind": "note", "id": "n7", "text": "The tap drips" } }] }],
  "total": 279.45
}
```

- Shares are fractions: 15% is `0.15`. `state` is `draft`, `sent` or `yes`.
- `from` says where a line came from, such as a note, a photo or a drawing. Nothing uses it yet. An app that does not know it must keep it.
- `total` is a check, or `null` when the price is not complete. The reader works it out again and refuses the file when they differ.
- A new field that an old reader can ignore keeps version 1. A change of meaning makes version 2. A reader refuses a version that it does not know.
- **The file holds your costs and wages. It is for your own apps, never for a client.**

These are sums, not legal or tax advice.
