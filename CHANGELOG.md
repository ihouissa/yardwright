# Changes

## Next

- Bookings: an accepted booking can be cancelled. The lift is free again, no other boat moves, and the request stays with the owner's contact, so it can open again. Before, one wrong Accept, or an owner who changed their mind, held the lift for ever.
- Fixed: "What if this takes longer?" on a stage that has not begun makes the stage longer. Before, it only started later, so its crew looked free in days when it still has work.
- Hours: a wrong number can be corrected or removed. The office does it on the page Hours, where the first number stays visible, and a crew can remove its own hours of the day on the phone. Before, 75 hours instead of 7.5 stayed in the cost and in the price for ever.
- Fixed: a required field with only spaces is not accepted any more, in all forms. The form stays open and shows the field. Before, an owner could agree to extra work without a name, a customer could ask for a lift without a contact, and a crew could report a problem without words.
- Bookings: a refused request stays on the page until its date has passed, with the owner's contact. "Open again" puts it back while the date is free. Before, one wrong tap on Refuse removed it from every page.
- Crew page: a job that is finished stays on the page for the day, with an Undo. It brings back the progress and the tasks. When the office signed it or put it on a bill, the crew must ask the office. Before, one wrong tap removed the job.
- Fixed: a bill that is made keeps its tax and its last day to pay. Before, a new tax or time to pay in the yard rules also changed old bills, even paid ones.
- Prices: the sums now come from the price rules that all apps of All Hands Build share. A stage and extra work have a price screen: what the price is made from, your own price, the tax, and what is left for you. Agreed and saved prices do not change.
- The owner sees the price of extra work with and without tax.
- Fixed: a price that is exactly on a half, such as $805 with tens, could be $10 too low because of the way a computer keeps numbers. This is only for new prices.
- Store: orders to suppliers. Order what runs low in whole packs, receive all or a part, and the crew sees "comes on Thursday".
- Store: count by shelf. Scan the shelf and the things. The app hides what it expects until the end, then shows the differences before it saves.
- Store: batches with a use-by date. The first date goes out first, "use soon" is a warning, and what is out of date is stopped until a person says why it is OK. The batch stays on the job.
- Store: "Goods in" for quick deliveries. Scan, packs, batch, use-by date, shelf, next. A wrong entry has an Undo.
- Store: import a list of things from a spreadsheet (CSV). You see what happens before it is saved.
- Store: change a thing, or stop using it.
- Store: scan a barcode with the camera, with a USB or Bluetooth scanner, or from a picture. One thing can have several codes, each with its own pack size. An unknown code asks if it is new or one you already have. Print QR labels for things and shelves.
- Store: each thing has its own page.
- New: the Store. A crew asks for paint and materials on the phone, the store prepares them, a runner delivers them, and the cost goes on the right boat and stage. With stock, returns, part deliveries and a history.
- The map can show one boat: `#/map/B59`. A runner opens it from a delivery.
- Paid by the hour: hours and invoices that come after a bill now go on the next bill, and so does a cost without a stage. Before, they could never be billed.

## 0.1.0

The first public version.

- Yard plan with stages, sheds, lifts and crews, warnings, and "What if a boat is late?"
- Jobs with programme, work, costs, hours and bills
- Lift bookings, a booking page for customers, and yard rules
- Phone pages for a crew and for an owner
- 3D map of a made-up yard, and an editor for its areas
- Light and dark mode
