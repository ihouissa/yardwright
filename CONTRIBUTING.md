# How to contribute

You can help without code: tell us how you work, report a fault, improve a guide or translate. [Start a discussion](https://github.com/ihouissa/yardwright/discussions) or [open an issue](https://github.com/ihouissa/yardwright/issues/new/choose). The [README](README.md#build-it-with-us) lists good places to start, and we follow a short [code of conduct](CODE_OF_CONDUCT.md).

The rest of this page is for people who want to change the code.

Thank you for looking. Ideas from people who work in a yard are as useful as code: open an issue and tell what happens on a normal day.

## Set up

You need Python 3. For the tests you also need Node 22 or newer.

```bash
python3 app/serve.py       # then open http://127.0.0.1:3260/app.html
```

There is no build step. Change a file, load the page again.

## Tests

```bash
npm test                   # the rules for planning, money and the store; needs no install
```

The browser tests need a test browser, once:

```bash
npm install
npx agent-browser install  # downloads a browser for tests
npm run test:browser       # all pages, on the size of a computer and of a phone
```

`npm install` runs no scripts from packages (see `.npmrc`), so it does not touch an `agent-browser` that you installed globally.

The tests start their own server. On a computer without a graphics card, the 3D tests can fail. Then try `BROWSER_ARGS='--no-sandbox,--use-angle=swiftshader,--enable-unsafe-swiftshader' npm run test:browser`.

## Where things are

| Place | What |
|---|---|
| `app/plan.js`, `app/cost.js`, `app/store.js`, `app/codes.js`, `app/sheet.js` | The rules. No page code, so they can be tested alone |
| `app/family/price.js` and `price.md` | The price rules, shared with the other apps. Do not change them here |
| `app/pricing.js` | The price screens. They use `app/family/price-builder.js` |
| `app/app.js`, `job.js`, `book.js`, `shop.js`, `stock.js`, `buy.js`, `map.js` |
| `app/scan.js`, `app/zxing/` | Reads barcodes and makes QR codes. `zxing/` comes from another project: do not change it here | The pages |
| `app/demo.js`, `demo-costs.js`, `demo-store.js` | The made-up data |
| `app/index.html`, `viewer.js`, `areas.js`, `live.js`, `copies.js` | The 3D viewer and the area editor |
| `app/site.js`, `guesses.js` | What belongs to one yard: camera, places, areas |
| `app/blender/` | The scripts that build the 3D model |
| `app/look.css`, `style.css`, `app.css` | The look. `app/family/` is shared with other projects: do not change it here |
| `tests/` | Browser tests |

## Rules of the project

- **The app never moves work without asking.** Show what would change, and let a person decide.
- **Every yard is different.** Yard behaviour goes into the settings, not into the code.
- On the plan, a colour means a state and nothing else: dark is done, grey is planned, blue is moved or chosen, red is a problem. In dark mode, done is the light tone. Red always comes with a sign or words.
- Short sentences and common words, in the app and in the documents.
- Everything must work with a keyboard, on a phone, in light and in dark.
- Only made-up boats, people, companies and prices. No real yard.
- No paid service. New libraries need a good reason.

## Propose a change

1. Open an issue first if the change is large.
2. Make a branch, and keep the change small.
3. Add or change a test if a rule changes.
4. Run the tests, and say in the pull request what you tried and what you did not try. A picture helps if the look changes.

By sending it, you agree that it is under the MIT licence.
