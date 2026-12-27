# Store

![The store: requests from the crews](pictures/store.webp)

A painter who walks to the store does not paint. With the Store, the crew asks on the phone and stays at the boat.

1. **The crew asks.** On the phone page, tap **Ask the store**. Find a thing, choose how much, the job and when you need it, and send. The search forgives spelling: "glovs" finds gloves.
2. **The store picks.** The page **Store** has the requests, late ones first. Click **Pick it**, type what you took from the shelf, and click **Ready**.
3. **A runner brings it.** The page **A runner** shows what to bring, to which boat and where it stands. **Map** shows the boat. At the boat, tap **Delivered**.
4. **The cost is on the job.** Only what is delivered counts. It is a material cost of that boat and stage, once, with the number of the request.

![Ask, see the state, deliver](pictures/store-phone.webp)

## When it does not go to plan

| What happens | What the app does |
|---|---|
| There is not enough | The store sends what there is. The rest waits as part of the same request, or the store says "no more comes" |
| The runner leaves only a part | The rest goes back on the shelf. The job pays for the part |
| The runner finds nobody | "Could not deliver": it is ready in the store again |
| The crew does not need it | They cancel it until the store has it ready. After that, the store puts it back |
| Too much was delivered | "Take something back": the stock goes up, and the cost goes down |
| A thing that comes back is already on a bill | The page Bills says how much is billed too much. The app does not change a bill that is sent |

## Stock

The page **Stock** shows what is on each shelf, what is asked for, and what runs low. Click a thing to put goods received on the shelf, to correct the count, or to change when it warns you. A correction needs a reason.

**History** has every change: how much, why, when and who. The stock is always the sum of this list.

The page **Today** shows late requests and what runs low.

## Goods in

![Goods in: scan the pack, how many, batch, date, shelf](pictures/goods-in.webp)

1. Scan the pack. The app knows how much is in it. Scan it again for one more pack.
2. Type the batch and the use-by date, if it has them. Some labels hold them in the code: then they are filled in.
3. Check the shelf, or scan a shelf label. Click **Put on the shelf** and scan the next one.

A wrong entry has an **Undo**. Both changes stay in the history.

**Import a list** takes a list from a spreadsheet, saved as CSV. The app finds the columns by their names, and you can change them. You then see what each row will do. Rows with a problem are left out. Things that you have already are not changed: they only get a new code.

On the page of a thing you can change its name, group, shelf and other words for it, or say that the yard does not use it any more. Its history and costs stay.

## Order from a supplier

![Orders: what is on order, and a new order for what runs low](pictures/orders.webp)

1. The page **Orders** fills in what runs low and is not on order yet, in whole packs. Change it, add other things, and choose the supplier and the day it comes.
2. The app sends nothing. Open the order and copy the text for the supplier.
3. The crew now sees "20 kg comes on Thursday" when there is not enough.
4. When the goods are here, use **Goods in**: the app knows the order. A part is fine: the rest stays on order. Or click **The rest does not come**.

An order that is late, or due today, shows on the page Today.

## Count a shelf

![The differences before the count is saved](pictures/count.webp)

1. On the page **Count**, scan the label of the shelf, or click **Count**.
2. Scan the things: each scan adds one pack. Or type the number. The app does not show what it expects, so that you really count.
3. Click **Show the differences**. You can count a thing again. Nothing is saved until you click **Save the count**.

Each difference goes in the history with the shelf and your name. What you did not count stays as it is. A count stays in the browser until you save it or stop it. If somebody takes a thing from the shelf while you count, it is not lost twice.

## Batches and use-by dates

![Use-by dates: one batch is out of date, two must be used soon](pictures/dates.webp)

- **The first date goes out first.** When you pick, the app fills in the batch to take. You can choose another one.
- **"Use soon"** shows on the pages Today and Stock, 30 days before the date. You can change the number of days in the yard rules.
- **Out of date is stopped.** Nobody can pick it or bring it until a person checks it, gives a new date and says why it is OK. Some makers allow a new test after the date: ask them.
- **The batch stays on the job.** The page Costs shows it, and the page of the thing shows which boat got which batch. This helps when a maker calls a batch back.
- A paint and its hardener are two things, so each has its own date.

Things without a batch or a date work as before.

## Codes and labels

![One thing: stock, codes with their pack size, last changes](pictures/thing.webp)

- **Scan** on the page Stock finds a thing. On the crew's page, it puts the thing on the list. Scan a shelf label to see that shelf.
- **Three ways to scan:** the camera of the phone, a USB or Bluetooth scanner that types like a keyboard, or a picture. You can always type the code.
- **A code that is not known** asks: is it one you already have, or a new thing? You teach the app each code once. The app does not look for products on the internet.
- **One thing can have several codes,** each with its own pack: a can of 5 litres and a drum of 20 litres. The stock stays in litres.
- **Labels** prints QR codes for things without a code, and for shelves: 24 on an A4 sheet.

The camera works only on a safe address (https), or on the same computer. On a phone, put the app behind https first.

## Price

A thing costs the job what it cost the yard on the day it was first picked for that request. A new price does not change older costs. When the owner pays by the hour, the markup of the yard comes on top, as for other materials.

## Limits

This is a demo in one browser. The crew, the store and the runner are three pages, not three phones: a request does not reach another device. There is no sign-in, so "You are" is only a choice. An order to a supplier is a text that you copy: the app does not send it.
