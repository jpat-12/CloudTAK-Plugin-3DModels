# VERIFY.md — manual test

A run-through to do after a change and before tagging a release. It needs a CloudTAK you can
rebuild (a test instance, not one in use), a browser, and two GLB files: a small one (a few MB)
and one larger than the size limit you set below. Write down the CloudTAK version and browser
you used; the README's "Develop" section records the last verified versions.

Before any of this: `tools/check.sh /path/to/CloudTAK` and `node --test tools/test-manifest.mjs`
both pass.

## 0. Set up

1. Make a test model pack from `examples/model-pack/` with your small GLB and a `models.json`
   entry for it. Add `"maxModelBytes": 20000000` (20 MB) so the large file is over the limit,
   and a second entry for the large GLB.
2. Push the plugin branch and the pack, then on the test CloudTAK:
   `./install.sh --url <plugin git URL>#<branch> --pack <pack git URL> /path/to/CloudTAK`.
3. When the rebuild is done: open CloudTAK, **Settings → Refresh App**, sign in.

- [ ] The menu has **3D Models**; the panel opens and lists both hosted models.
- [ ] No message under "From your organization" (or only the expected one, see §5).

## 1. Load

- [ ] Switch the small hosted model on. The card shows *Downloading model… N%*, then
      *Shown on the map*, and a line with triangles, MB and size in metres.
- [ ] Switch it off and on again: it reappears at once (no second download in the network tab).
- [ ] Change the basemap: the model comes back by itself.
- [ ] Switch the large hosted model on. The download stops early and the card says it is above
      the 20.0 MB limit, with **Load anyway** (no Retry). The tab stays responsive.
- [ ] **Load anyway** loads it. Reload the page: it is refused again (the choice is per session).
- [ ] Set `"oversize": "refuse"` in the pack, rebuild, Refresh App: the card has no Load anyway.
- [ ] Open a local `.glb` under the limit from **Open a model file…**: it appears at the map
      centre. Reload the page: with "Keep it in this browser" ticked it is listed again.
- [ ] Open a local file over the limit: the panel asks first (**Open anyway** / **Cancel**);
      with `"oversize": "refuse"` it refuses with a message. Cancel adds nothing.
- [ ] Open a `.gltf` or a renamed `.png`: a clear error, nothing added.
- [ ] In the browser's network tab, opening a local file makes **no** request.

## 2. Place

- [ ] **Fly to** moves to the model at the configured zoom with a tilted view.
- [ ] With 3D terrain on, the model sits on the ground; with **Follow 3D terrain height**
      unticked it sits at height 0.
- [ ] Labels and CoT markers draw on top of the model; the model hides behind hills.
- [ ] Below zoom 12 the model isn't drawn; zooming back in shows it.
- [ ] The map's attribution control credits the model while it is shown (pack entry with
      `attribution`), and stops when it is hidden.

## 3. Adjust

- [ ] **Adjust placement**: the arrows move the model by the chosen step, the rotate buttons
      turn it, the height arrows raise and lower it, scale changes its size; all live.
- [ ] **Map centre** moves the anchor to the centre of the view.
- [ ] Reload the page: the adjusted placement is kept (it is saved in this browser).
- [ ] **Reset to default** returns to the models.json placement.
- [ ] For a local model, the photogrammetry (unlit) switch redraws it lit/unlit.

## 4. Copy placement

- [ ] **Copy placement** puts a models.json entry on the clipboard with the current lat, lon,
      heading, scale and altitude (a local model's entry has its file name as `url`).
- [ ] Paste it into the pack's `models.json` (replacing the old entry), rebuild, Refresh App,
      **Reset to default**: the model sits where you placed it, for a user who never adjusted it.

## 5. models.json errors

Edit the pack's `models.json`, rebuild, Refresh App, reopen the panel, then restore it.

- [ ] `"lat": "39.1"` in one entry: that model is skipped, the panel names it
      (`models[0] (id): placement.lat must be a number from -90 to 90, got "39.1"`), and the
      others still load.
- [ ] A misspelt field (`"scael": 2`): the model loads; a yellow note names the field.
- [ ] Broken JSON: the panel says models.json is not valid JSON; local files still work.
- [ ] No `models.json` at all: the panel says the CloudTAK has no shared models yet.

## 6. Remove

- [ ] **Remove** on a local model takes it off the map and out of the list; after a reload it
      stays gone.
- [ ] `./install.sh --remove --pack <pack URL> /path/to/CloudTAK`, rebuild, Refresh App: the menu
      item is gone.

Record the result (CloudTAK version, browser, date, anything that failed) in the PR or release
notes.
