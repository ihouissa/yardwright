# Your own yard

This needs a person who can change code. There is no page for it yet.

| To change | File |
|---|---|
| Boats, crews, lifts, sheds, rules, prices | `app/demo.js` |
| Hours, orders and bills of the demo | `app/demo-costs.js` |
| Things in the store, their shelves and prices, storekeepers and runners | `app/demo-store.js` |
| Your own list of things, without code | Store, Stock, **Import a list** |
| First areas on the 3D ground | `app/guesses.js` |
| Camera, places to go to, where a boat stands in each shed | `app/site.js` |
| The 3D model | `app/blender/harbour.py` |

After a change of a `demo` file, click **Start again** in the menu, because the browser still has the old data.

## The 3D model

The model comes from a script, not from a drawing. You need [Blender](https://www.blender.org); it was made with version 4.5.

```bash
blender -b -t 2 --python app/blender/harbour.py -- "What changed"
```

It writes `yard.glb`, `yard-detail.glb` and `changes.json` in `app/`. An open page loads the new model by itself.

- Places are metres from the north-west corner: east, then south.
- A boat in the model has the same number as the boat in `demo.js`, for example `B62`. That is how the map finds it.
- The script prints `OVERLAPS`: things that go through each other. Keep it at 0.
- `boats.py`, `gear.py` and `hoist.py` make the shapes. `stock.py` places many copies of one shape.

**Check first that you may use it.** Do not trace a map, an aerial picture or a drawing without permission, and do not put a real company's name on things.
