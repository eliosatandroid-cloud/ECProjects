#!/usr/bin/env node
'use strict';
/** v38: writes the big model files (data/models, over 6 KB) with one part per line and numbers to a millimetre: half the size, same model.
 *  node tools/compact_models.js        (run it after the generators; the Model editor opens the files as before) */
const fs = require('fs'), path = require('path'), DIR = path.join(__dirname, '../data/models');
const round = (o) => (typeof o === 'number' ? Math.round(o * 1000) / 1000 : Array.isArray(o) ? o.map(round) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v)])) : o);
let a = 0, b = 0;
for (const f of fs.readdirSync(DIR)) {
  const p = path.join(DIR, f), t = fs.readFileSync(p, 'utf8'); if (!f.endsWith('.json') || t.length < 6000) continue;
  const { parts, ...rest } = round(JSON.parse(t)), head = Object.entries(rest).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  const out = '{\n' + [...head, ...(parts ? ['  "parts": [\n' + parts.map((q) => '    ' + JSON.stringify(q)).join(',\n') + '\n  ]'] : [])].join(',\n') + '\n}\n';
  a += t.length; if (out.length < t.length) fs.writeFileSync(p, out); b += Math.min(out.length, t.length);
}
console.log(`big models: ${(a / 1024).toFixed(0)} KB -> ${(b / 1024).toFixed(0)} KB`);
