#!/bin/sh
# Joins src/ into the single code.js that Figma loads. Figma's plugin runtime
# rejects some newer syntax, hence the ES2017 target in tsconfig.json.
cd "$(dirname "$0")" && ../../../node_modules/.bin/tsc -p .
