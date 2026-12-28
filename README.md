# CloudTAK Plugin — 3D Models

Puts real 3D models, such as a scan of a building or a stadium, on the CloudTAK map.

## What it looks like

![A stadium model standing on a tilted map, with the 3D Models panel beside it listing two models, each with an on or off switch, Fly to and Adjust placement buttons](docs/images/3d-models-panel.png)

*The 3D Models panel with one model switched on. Made-up stadium and map; this is the plugin's own panel shown outside CloudTAK.*

**New to TAK?** TAK (Team Awareness Kit) is a family of map apps that show a team where everyone is.
[CloudTAK](https://github.com/dfpc-coe/CloudTAK) is the one that runs in a web browser, from a server your
organization hosts. A **GLB** (`.glb`) is a common 3D model file. Many 3D scanning apps can export one, and sites such as
Sketchfab offer them.

## Quick start

**I use CloudTAK and the plugin is already there:** open the menu → **3D Models**. Switch a model on and click
**Fly to**, or click **Open a model file** to look at a `.glb` from your own computer.

**I run the CloudTAK server.** You need CloudTAK running in Docker, a login that can use `docker`, and git. On that server:

```sh
git clone https://github.com/jpat-12/CloudTAK-Plugin-3DModels.git
cd CloudTAK-Plugin-3DModels
./install.sh /path/to/CloudTAK        # the folder is ~/CloudTAK if you leave it out
```

This rebuilds CloudTAK, which can take 5 to 15 minutes. Then, in CloudTAK, choose **Settings → Refresh App**. Users can
open their own model files straight away. To give everyone the same models, see
[Hosting your own models](#hosting-your-own-models).

| To… | Do this |
|---|---|
| **Update** | `git pull`, then run the same `./install.sh` command again |
| **Remove** | `./install.sh --remove /path/to/CloudTAK` |
| **Fix "3D Models isn't in the menu"** | **Settings → Refresh App**. A normal page reload keeps the old version |
| **Fix "the model is in the wrong place or size"** | Open **Adjust placement** on the model's card |

## Where models come from

- **Hosted by your organization.** The CloudTAK admin publishes a `models.json` and the model
  files. Every user of that CloudTAK sees them in the panel. Nothing about any one organization
  is built into the plugin.
- **From the user's own device.** A user opens a `.glb` from their computer. It is read and
  drawn in their browser only: it is **never uploaded** to CloudTAK, and other users can't see
  it. They can choose to keep it in that browser so it is still there next time.

CloudTAK itself can't load 3D model files; it only has 3D terrain and `fill-extrusion`
shapes. This plugin draws the model with [three.js](https://threejs.org) inside a MapLibre
custom layer that shares the map's WebGL context and depth buffer, so the model tilts and
rotates with the map and is hidden correctly behind 3D terrain.

Only CloudTAK web users see the models. ATAK, WinTAK and iTAK clients do not.

## What it does

- Adds **3D Models** to the right-side menu. The panel lists your organization's models, then
  any models opened from this device. Each has a show/hide switch, **Fly to**, and an **Adjust
  placement** editor.
- Places each model by an anchor latitude/longitude, a heading (degrees clockwise from north),
  a scale and a height offset. When 3D terrain is on, the model sits on the ground using
  `map.queryTerrainElevation()`.
- Placement edits apply live and are saved per user in the browser. **Copy placement** gives
  you a `models.json` entry with those values, which makes them the default for everyone.
- Credits each hosted model in the map's attribution control while it is shown (needed for
  CC BY models), and in the panel.
- three.js loads only when a user first shows a model (a separate ~160 kB gzipped chunk), so
  CloudTAK's startup is unaffected.

## Hosting your own models

The plugin reads the list of models from `/plugin-3d-models/models.json` on the CloudTAK
server when a user opens the map. The plugin ships no models of its own: each organization
supplies its list and files in a **model pack**, a small git repo with no code:

```
public/plugin-3d-models/models.json
public/plugin-3d-models/<name>.glb
```

CloudTAK's plugin installer copies every `WEB_PLUGINS` repo's `public/` folder into the web
app, so a pack listed next to the plugin is served at `/plugin-3d-models/`. You don't need to
fork the plugin.

1. Copy [`examples/model-pack/`](examples/model-pack/) into a new repo. Its `models.json` lists
   the IU Memorial Stadium scan as an example; replace it with your models.
2. Shrink each model (see [Preparing a model](#preparing-a-model)) and put the `.glb` in
   `public/plugin-3d-models/`. Commit it with plain git, not Git LFS: CloudTAK's build clones
   with plain git.
3. Add the pack to `WEB_PLUGINS` with the plugin and rebuild:
   `./install.sh --pack https://github.com/<you>/<your-model-pack>.git /path/to/CloudTAK`.
4. In CloudTAK: menu → **3D Models** → switch a model on → **Fly to** → **Adjust placement**.
   Line it up with the imagery, then **Copy placement** and paste the entry into `models.json`.

A quick way to place a new model: open the file from your own computer first (it stays in
your browser), line it up, and **Copy placement**. The copied entry already has the file name
as its `url`.

If no `models.json` is deployed, the panel says so and users can still open their own files.

### models.json

```json
{
    "allowLocalFiles": true,
    "maxModelBytes": 52428800,
    "oversize": "ask",
    "models": [
        {
            "id": "hq-building",
            "name": "HQ building",
            "description": "Shown to everyone on this CloudTAK",
            "url": "hq-building.glb",
            "placement": { "lat": 39.1808, "lon": -86.5256, "heading": 0, "scale": 1, "altitude": 0, "clampToTerrain": true },
            "ground": "auto",
            "unlit": true,
            "flyToZoom": 16.5,
            "attribution": { "title": "HQ scan", "author": "Survey team", "url": "https://…", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/" }
        }
    ]
}
```

| Field | Required | Default | Meaning |
|---|---|---|---|
| `allowLocalFiles` | no | `true` | `false` hides "Open a model file" for everyone on this CloudTAK. |
| `maxModelBytes` | no | `52428800` (50 MiB) | Largest model file that loads without asking, hosted or local. See [Size limit](#size-limit). |
| `oversize` | no | `"ask"` | Above the limit: `"ask"` offers **Load anyway**, `"refuse"` never loads the file. |
| `id` | yes | | Stable id: letters, digits, `-`, `_`. Users' saved placements are keyed by it, so don't change it once shipped. |
| `name`, `description` | no | the id | Shown in the panel. |
| `url` | yes | | The `.glb`, relative to `models.json` or an absolute path on the same server. |
| `placement.lat`, `placement.lon` | yes | | Where the model's ground centre goes: lat −90…90, lon −180…180. |
| `placement.heading` | no | `0` | Degrees clockwise from north. |
| `placement.scale` | no | `1` | Multiplier on the file's units (1 = metres). Above 0. |
| `placement.altitude` | no | `0` | Metres added to the ground height. |
| `placement.clampToTerrain` | no | `true` | Sit on 3D terrain when it is on. |
| `recenter` | no | `true` | Move the model's centre to the anchor. Turn off if the file's origin is already the anchor. |
| `ground` | no | `"auto"` | `"auto"` finds a scan's ground; `"lowest"` uses the lowest point (clean models). |
| `unlit` | no | `true` | Draw without lighting. Right for photogrammetry; use `false` for CAD or hand-made models. |
| `flyToZoom` | no | `16.5` | Zoom for **Fly to**, 0–24. |
| `attribution` | no | | `title`, `author`, `url`, `license`, `licenseUrl`, `changes`. Shown in the panel and the map credits. |

The plugin checks the file when it loads it. An entry with a problem (a missing field, the wrong
type, a value out of range) is skipped and the panel says which entry and why, for example
`models[0] (hq-building): placement.lat must be a number from -90 to 90, got "39.1"`; the rest
still load. A field the plugin doesn't know (usually a typo) is ignored and named in a note. The
list is fetched with revalidation, so an updated `models.json` shows up on the next page load.

The same rules are in [`schema/models.schema.json`](schema/models.schema.json) (JSON Schema
2020-12); a `"$schema"` key in `models.json` is allowed. Point your editor at it, or check a pack in CI, e.g.
`npx ajv-cli validate --spec=draft2020 -s schema/models.schema.json -d models.json`.

### Size limit

three.js parses a model on the browser's main thread, so a very large GLB can freeze CloudTAK for
a long time (and run a tablet out of memory). Files above `maxModelBytes` (default 50 MiB) are
stopped before they are parsed:

- A hosted model stops downloading as soon as it is known to be too big (from the server's
  `Content-Length`, or while it arrives). Its card says so.
- A local file is checked before it is read.
- With `"oversize": "ask"` (default) the user can choose **Load anyway** on the card, or **Open
  anyway** for a local file. The choice lasts until the page is reloaded.
- With `"oversize": "refuse"` the file is not loaded at all.

Shrinking the model ([Preparing a model](#preparing-a-model)) is the better fix: a few MB is
normal after optimizing.

## Models from the user's device

**Open a model file** in the panel takes a `.glb` (binary glTF with its textures embedded). The
file is read with the browser's File API and drawn locally: the plugin makes no network
request for it, and nothing is stored on the server. It starts at the centre of the map view,
and the user places it with the same editor as hosted models.

- **Keep it in this browser** (on by default) stores the file in the browser's IndexedDB, so
  it is listed again after a reload, on that browser profile only. Untick it to keep the file
  for this session only. **Remove** deletes the stored copy.
- **Photogrammetry scan** chooses unlit drawing; it can be changed later in the placement
  editor.
- A `.gltf` with separate `.bin`/texture files is refused, because resolving those would mean
  requesting them from the server. Convert it to `.glb` first (for example with
  `npx @gltf-transform/cli copy model.gltf model.glb`).
- Files above the [size limit](#size-limit) ask first (or are refused, if the admin chose so);
  `tools/optimize-model.mjs` shrinks them.

An admin who doesn't want this can set `"allowLocalFiles": false` in `models.json`.

## Preparing a model

Photogrammetry exports are usually far too heavy for a tablet (the IU Memorial Stadium scan is
about 600k triangles). Shrink them first:

```sh
cd tools && npm install
node optimize-model.mjs ~/Downloads/model.glb ../examples/model-pack/public/plugin-3d-models/model.glb
```

Defaults: 150k triangles, textures ≤ 4096 px as WebP, quantized geometry. Expect a few MB. Use
`--faces 100000` or `--texture-size 2048` to go smaller. `--help` lists options. The panel shows
the model's size in metres at the current scale, which is a good check for the scale (an
American football field is about 110 m long including end zones).

## Install

### Current CloudTAK (`app/` layout)

Add this repo, and your model pack if you have one, to `WEB_PLUGINS`. The image build clones
each into `app/plugins/` and copies its `public/` into the web app:

```sh
./install.sh --pack https://github.com/<you>/<your-model-pack>.git /path/to/CloudTAK
./install.sh /path/to/CloudTAK          # plugin only: users can still open their own files
./install.sh --remove --pack https://github.com/<you>/<your-model-pack>.git /path/to/CloudTAK
./install.sh --url https://github.com/jpat-12/CloudTAK-Plugin-3DModels.git#<tag> /path/to/CloudTAK   # pin a released version
```

The build clones from GitHub, so push changes (and the GLBs) before rebuilding. Copying the
folder into `app/plugins/` by hand does not work: CloudTAK's `.dockerignore` leaves plugin
folders out of the image build.

### On an infra-TAK server

infra-TAK keeps CloudTAK in `~/CloudTAK` of the user that runs the console. As that user, with
your [model pack](#hosting-your-own-models) already pushed:

```bash
git clone https://github.com/jpat-12/CloudTAK-Plugin-3DModels.git
cd CloudTAK-Plugin-3DModels
./install.sh --pack https://github.com/<you>/<your-model-pack>.git
```

The rebuild takes 5 to 15 minutes; don't start a CloudTAK update or plugin install in the
infra-TAK console meanwhile. Then in CloudTAK: **Settings → Refresh App**, and open
**3D Models** in the menu.

- **The pack's repo must be readable without a password.** CloudTAK clones it during the image
  build, which has no GitHub login. Only put models in it that you can publish.
- **To check the models are served**, open `https://<your CloudTAK address>/plugin-3d-models/models.json`.
  It should show your list, not the CloudTAK page.
- **To change models**, push the pack and run the same `./install.sh --pack …` again.
- **infra-TAK updates.** The plugin and pack are listed in `WEB_PLUGINS` in `~/CloudTAK/.env`, and
  infra-TAK keeps settings it doesn't know when it rewrites that file. So a CloudTAK **Update** or
  **Deploy** should clone both again. This comes from reading infra-TAK's code, not from a test:
  if **3D Models** is gone afterwards, check that line and run `install.sh` again.
- 3D Models isn't in infra-TAK's own plugin list, so the console doesn't show or update it.

### Older CloudTAK (`api/web/` layout)

`./install.sh --pack /path/to/your-model-pack /path/to/CloudTAK` detects it and copies the
plugin into `api/web/plugins/3d-models/` and the pack's models into
`api/web/public/plugin-3d-models/`. Here `--pack` is a local folder, not a URL.

After any rebuild: **Settings → Refresh App** in CloudTAK. A hard refresh is not enough, because
the service worker serves the old bundle.

## Things to know

- **Content security policy.** CloudTAK only allows same-origin downloads (`connect-src 'self'`),
  so serve hosted models from CloudTAK itself, which a model pack's `public/` does. Files
  opened from the user's device are not downloaded at all, so this doesn't apply to them. CloudTAK also blocks
  WebAssembly, so the default optimizer output avoids Draco, KTX2 and meshopt, which all need a
  WebAssembly decoder. `--compress meshopt` makes a file 2–4× smaller, but only loads if the
  admin adds `'wasm-unsafe-eval'` via `NGINX_CSP_DEFAULT_SRC`. Draco and KTX2 are not supported.
- **Zoom.** The model is drawn from zoom 12 up. Below that it is a few pixels wide, and on
  the globe projection MapLibre's mercator matrix no longer lines up.
- **Offline.** CloudTAK's service worker doesn't cache files outside `/assets/`, so a hosted
  model downloads again (subject to the browser's HTTP cache) and won't load with no network.
  A local file kept in the browser does load offline.
- **Ground level.** Scans include the ground around the building, plus stray points or a sunken
  field below it. The plugin finds the scan's ground (the height with the most flat area in the
  lower half of the model) and puts that on the map, not the lowest point. The panel shows how
  far above the lowest point it found the ground. With 3D terrain on, the terrain height is the
  median of nine samples around the footprint, so a bowl or stands in the elevation data don't
  skew it. Set `"ground": "lowest"` in `models.json` for a clean model with no ground. Untick
  **Follow 3D terrain height** to ignore elevation entirely (height 0, right when 3D terrain is
  off), and use the height offset arrows for fine adjustment.
- **Lighting.** Photogrammetry textures already contain real-world light, so models are drawn
  unlit by default (`"unlit": true` in `models.json`, or the photogrammetry tick box for a
  local file).
- **Draw order.** Models go below the first symbol layer, so labels and CoT markers stay on top.

## Files in this repository

The repo root is the plugin folder, so CloudTAK's built-in `WEB_PLUGINS` can install it as is.

```
index.ts                    entry: install / enable / disable
components/ModelsPanel.vue  the menu panel: model lists and "Open a model file"
components/ModelCard.vue    one model: switch, status, placement editor, credit
lib/models.ts               model types, and loading models.json
lib/manifest-schema.ts      the models.json rules and their error messages
lib/oversize.ts             the model file size limit
lib/local-models.ts         models opened from the user's device (memory / IndexedDB)
lib/settings.ts             per-user show/placement settings (localStorage)
lib/controller.ts           adds/removes map layers; re-adds them after a basemap change
lib/model-layer.ts          the three.js custom layer and GLB loading
lib/cloudtak-ui.ts          the one reach into CloudTAK internals (MenuTemplate)
vendor/three/               vendored three.js r187 + hand-written .d.ts (see its README)
schema/models.schema.json   JSON Schema for models.json (editors, a pack's CI)
examples/model-pack/        template for an organization's model pack
tools/optimize-model.mjs    shrink a GLB for the web (gltf-transform)
tools/build-sample-pack.sh  zip the IU Memorial Stadium sample pack for a release
tools/check.sh              lint + type-check inside a CloudTAK checkout
tools/test-manifest.mjs     tests for the models.json rules
VERIFY.md                   manual test: load, place, adjust, copy placement
CLAUDE.md                   notes for coding agents
install.sh                  add to a CloudTAK deployment and rebuild
```

## Develop

The plugin compiles inside CloudTAK's build, which runs CloudTAK's eslint and `vue-tsc` over it
and fails the whole image if they fail. To run the same checks:

```sh
cd /path/to/CloudTAK/app && npm install
/path/to/this/repo/tools/check.sh /path/to/CloudTAK
node --test tools/test-manifest.mjs      # the models.json rules (Node 22.18+)
```

Lint and type-check pass against CloudTAK 14.19.2 (2026-12-22), 14.17.3 and 14.3.0
(`dfpc-coe/CloudTAK@23ce6fc`, 2026-11-26); rendering was first tested against 14.1.1 with
MapLibre GL JS 6.19. The older `api/web/` layout is supported by `install.sh` but was not tested.
[`VERIFY.md`](VERIFY.md) is the manual test to run in a browser before a release.

## Credits and licenses

- The example model pack lists the **IU Memorial Stadium** model by [IU3D](https://sketchfab.com/3d-models/iu-memorial-stadium-37bd3ddfc39941bda2c8550087b6387f),
  licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: decimated,
  quantized and texture-compressed for web use.
- **[three.js](https://threejs.org)** r187 (`three@0.187.0`), vendored in `vendor/three/`
  with its license file [`vendor/three/LICENSE`](vendor/three/LICENSE). three.js is released
  under the MIT License:

  > The MIT License
  >
  > Copyright © 2010-2026 three.js authors
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy
  > of this software and associated documentation files (the "Software"), to deal
  > in the Software without restriction, including without limitation the rights
  > to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  > copies of the Software, and to permit persons to whom the Software is
  > furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in
  > all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  > IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  > FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  > AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  > LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  > OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
  > THE SOFTWARE.
