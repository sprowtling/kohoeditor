#!/bin/sh
# Runs the add-on's script against a stand-in for Minecraft's script API
# (test/node_modules) and plays through binders, boosters, the viewer and a
# dealer settling. Run make_pack.py first.
set -e
cd "$(dirname "$0")"
mkdir -p mock
cp "../Koholint Bakemon BP/scripts/main.js" "../Koholint Bakemon BP/scripts/cards.js" mock/
node run.mjs
