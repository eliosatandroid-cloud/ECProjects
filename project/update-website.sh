#!/bin/sh
# Puts your edits into the offline file (dist/HTM-offline.html) and the website (dist/web). Needs Node.js.
cd "$(dirname "$0")"
node tools/build.js && node tools/pack.js && echo "Done. Deploy the contents of dist/web"
