#!/usr/bin/env bash
# Build the sample model pack (IU Memorial Stadium) as a zip to attach to a release.
#
#   1. Download the model as GLB from Sketchfab (needs a free account):
#      https://sketchfab.com/3d-models/iu-memorial-stadium-37bd3ddfc39941bda2c8550087b6387f
#   2. cd tools && npm install
#   3. tools/build-sample-pack.sh ~/Downloads/iu_memorial_stadium.glb [output folder]
#
# The zip is examples/model-pack/ with the shrunken GLB in it. The model isn't committed here:
# CloudTAK clones this repo during every image build, so it would slow each one down.
set -euo pipefail
IN="${1:?usage: tools/build-sample-pack.sh <model.glb> [output folder]}"
OUT="$(cd "${2:-.}" && pwd)"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME=iu-memorial-stadium-model-pack
[ -f "$IN" ] || { echo "ERROR: no such file: $IN" >&2; exit 1; }
command -v zip >/dev/null || { echo "ERROR: 'zip' is not installed" >&2; exit 1; }
[ -d "$REPO/tools/node_modules" ] || { echo "ERROR: run 'npm install' in $REPO/tools first" >&2; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -r "$REPO/examples/model-pack" "$TMP/$NAME"
GLB="$TMP/$NAME/public/plugin-3d-models/iu-memorial-stadium.glb"
node "$REPO/tools/optimize-model.mjs" "$IN" "$GLB"

# CC BY 4.0 asks for the credit to travel with the model.
cat > "$TMP/$NAME/CREDITS.md" <<'CREDITS'
# Credits

"IU Memorial Stadium" by IU3D, licensed under CC BY 4.0.

- Model: https://sketchfab.com/3d-models/iu-memorial-stadium-37bd3ddfc39941bda2c8550087b6387f
- License: https://creativecommons.org/licenses/by/4.0/
- Changes: decimated, quantized and texture-compressed for web use.
CREDITS

rm -f "$OUT/$NAME.zip"
( cd "$TMP" && zip -qr "$OUT/$NAME.zip" "$NAME" )
echo "Wrote $OUT/$NAME.zip ($(( $(wc -c < "$OUT/$NAME.zip") / 1024 )) KB)"
