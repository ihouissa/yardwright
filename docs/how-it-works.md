# How it works

```mermaid
flowchart LR
  demo["demo.js<br>made-up yard"] --> state
  state["State<br>boats, stages, rules, lifts, crews, money"] --> plan["plan.js<br>planning rules"]
  state --> cost["cost.js<br>money rules"]
  plan --> pages["Pages<br>plan, jobs, bookings, map"]
  cost --> pages
  state --> store["store.js<br>store rules"]
  store --> pages
  pages -- "a person decides" --> state
  state <--> browser[("Browser storage")]
```

**One state.** Everything the app knows is one object: boats with their stages, crews, lifts, rules, bookings, hours, orders, bills and the store. It is saved in the browser under the name `yardwright-demo-1`. If the form of the data changes, `app.js` brings older saved data up to date.

**Rules without pages.** `plan.js`, `cost.js` and `store.js` get a state and give an answer. They never touch the page, so the tests can run them alone, and a server can use them later. A step in the store that is not allowed gives an error with words for the person, and changes nothing.

**Barcodes.** `codes.js` knows what a code means: a thing, a pack size, a shelf. `scan.js` gets the code from the camera, a picture or a scanner. The reader is a file in the app, and loads only when somebody scans. Nothing is asked from another website.

**Prices.** The sums are in `family/price.js`, which all apps of [All Hands Build](https://github.com/ihouissa/all-hands-build) share, with its [rules in words](../app/family/price.md) and shared test cases. Yardwright makes the lines: a stage is one line with its hours, materials, outside cost and the rates of its crew, and a lift is a second line without markup. What is used, ordered, expected and billed is worked out in `cost.js`.

**A new plan is only a proposal.** A question such as "what if this boat is a week late?" makes a copy of the state and plans it again. The page compares the two and shows the difference. The saved state changes only when a person clicks "Use this plan".

**How it plans again.** Nothing starts earlier than it was planned. A stage waits for the stages before it, for its shed or lift, and for enough people in the crew. Time is counted in working days.

**The 3D map.** `live.js` draws a model file with three.js. It draws only when something moves or changes. Each boat, lift and machine has a number, for example B62, and the app uses the same numbers, so it can put each boat where the plan says. The model has two files: a simple one that loads first, and one with full detail that loads when you look from close by. On a slow device the picture becomes simpler by itself.

**The server** is a small file server. It knows nothing about boats.
