#!/bin/sh
# Rebuilds public/hd/squirtle/squirtle.bin and src/hd/creatures/squirtle/rig.js
set -e
cd "$(dirname "$0")/../.."
OUT=${TMPDIR:-/tmp}/squirtle_bake
g++ -O3 -march=native -fopenmp -std=c++17 tools/bake/squirtle.cpp -o "$OUT"
mkdir -p public/hd/squirtle
"$OUT" public/hd/squirtle/squirtle.bin src/hd/creatures/squirtle/rig.js "${1:-1}"
