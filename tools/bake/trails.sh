#!/bin/sh
# Rebakes the terrain after editing src/explore/areas. Pass --full to also rebake derived ground and water data.
set -e
cd "$(dirname "$0")/../.."
node tools/bake/world.mjs
node tools/bake/env-slice.mjs
[ "$1" = "--full" ] && node tools/bake/env.mjs
exit 0
