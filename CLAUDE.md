# CLAUDE.md — CloudTAK 3D Models plugin

Facts an agent needs that the code can't show. This repo follows the TAK development template
(`TAK-Template-AgentWorkspace`): its root `CLAUDE.md` rules on secrets, OPSEC, branches,
commits and confirming before anything outward-facing apply here too. This file adds the
CloudTAK and 3D-model specifics. README.md has the user-facing detail.

## What it is
- A **web-only, compiled-in** CloudTAK plugin (not a CloudTAK 14 runtime bundle). The repo root
  **is** the plugin folder: `index.ts` at the top, so CloudTAK's `WEB_PLUGINS` clones it as is.
- Draws GLB models with vendored three.js in a MapLibre custom layer. No server half, no
  server-side storage: hosted models come from a model pack's `public/plugin-3d-models/`,
  local files stay in the user's browser (IndexedDB) and are never uploaded.

## Install path
- **CloudTAK 14.x / 13.1xx (`app/plugin.ts`):** `install.sh` adds this repo's git URL (and any
  `--pack` URLs) to `WEB_PLUGINS` in `<CloudTAK>/.env` and rebuilds. The image build clones it to
  `app/plugins/<repo-name>/` and copies each pack's `public/` into the web app. Copying the
  folder into `app/plugins/` by hand does **not** work: CloudTAK's `.dockerignore` drops it.
  So the build installs what is **pushed**, not the working tree.
- **Older CloudTAK (`api/web/plugin.ts`):** `install.sh` copies the plugin to
  `api/web/plugins/3d-models/` and a local pack's models into `api/web/public/plugin-3d-models/`.
- After any rebuild users need **Settings → Refresh App**.

## Supported CloudTAK
- Lint + type-check pass against **CloudTAK 14.19.2** (`tools/check.sh`, 2026-12-22), 14.17.3 and 14.3.0.
  Rendering was tested against 14.1.1 (MapLibre GL JS 6.19). The `api/web/` layout path of
  `install.sh` is untested. Update this line and the README's "Develop" section when you
  re-verify.

## Commands
- Lint + type-check inside a CloudTAK checkout (whose `app/` had `npm install`; CloudTAK asks for Node 24):
  `tools/check.sh /path/to/CloudTAK`. This is what CloudTAK's image build runs; it must pass.
- models.json checks: `node --test tools/test-manifest.mjs` (Node 22.18+, runs the `.ts` directly).
- Shrink a model: `cd tools && npm install && node optimize-model.mjs in.glb out.glb`.
- Sample pack for a release: `tools/build-sample-pack.sh <downloaded.glb>` (the GLB is not committed).
- Re-vendor three.js: `tools/vendor-three.sh` (see `vendor/three/README.md`).
- Manual test: `VERIFY.md`.

## Rules
- **models.json rules live in two places:** `lib/manifest-schema.ts` (what the plugin enforces)
  and `schema/models.schema.json` (for editors and pack CI). Change both together, add a case to
  `tools/test-manifest.mjs`, and update the README's field table.
- **Size limit:** `maxModelBytes` / `oversize` in models.json (default 50 MiB, "ask"). Keep the
  check before parsing (`lib/model-layer.ts` `download()` and the local-file check): parsing is
  what freezes the tab.
- **CSP:** CloudTAK sends `connect-src 'self'` and no `wasm-unsafe-eval`. Don't fetch models from
  other hosts, don't add WebAssembly decoders as defaults, and keep the `<img>`-based texture
  loader (blob: `fetch` is blocked).
- **Everything in this repo is linted and type-checked by CloudTAK's build** (it is all under
  `app/plugins/`): vendored files keep their `/* eslint-disable */` header; Vue templates use
  single quotes and 4-space indent; `<script setup lang='ts'>` only.
- **Model ids are API:** saved placements are keyed by `id` (`plugin-3d-models:settings:v1` in
  localStorage). Never rename the storage key or change the id rules without a migration.
- **three.js is MIT and vendored:** keep `vendor/three/LICENSE` and the README credit.
- Only one model pack per CloudTAK may ship `models.json`.

## Never do
- Commit raw or real-world models you don't have the right to publish, or anything showing
  sensitive sites; models in a public pack are public. Credit CC BY models in `attribution`.
- Use Git LFS for GLBs (the build's plain `git clone` gets pointer files).
- Upload or send a user's local model anywhere: local files never leave the browser.
- Add a runtime npm dependency: CloudTAK compiles this plugin with only its own `node_modules`.
- Edit CloudTAK core files, or patch `app/plugins/` by hand on a real host.
- Run `install.sh` against a live CloudTAK (it rebuilds the API image) unless Jon asks.
- Add a LICENSE for this repo (Jon decides), push, tag, or merge without being asked.
