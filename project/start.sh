#!/bin/sh
cd "$(dirname "$0")"
node tools/build.js && node tools/serve.js 8080
