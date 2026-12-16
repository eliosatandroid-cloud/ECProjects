'use strict';
/** Shared helper: turns a set of ES modules (relative imports only) into one plain <script> body. */
const path = require('path');
const resolve = (from, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));

/** mods: { 'js/main.js': source, ... }  entry: key of the entry module. Returns JS source (needs `const __M = {}` declared). */
function bundleModules(mods, entry) {
  const order = []; const seen = new Set();
  function visit(name, stack = []) {
    if (seen.has(name)) return;
    if (stack.includes(name)) throw new Error('circular import: ' + [...stack, name].join(' > '));
    const src = mods[name]; if (src === undefined) throw new Error('missing module ' + name);
    for (const m of src.matchAll(/^import[\s\S]*?from\s+'(\.[^']+)';?/gm)) visit(resolve(name, m[1]), [...stack, name]);
    seen.add(name); order.push(name);
  }
  visit(entry);
  let out = '';
  for (const name of order) {
    let src = mods[name]; const names = [];
    src = src.replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+'(\.[^']+)';?/gm, (m, id, spec) => `const ${id} = __M[${JSON.stringify(resolve(name, spec))}];`);
    src = src.replace(/^import\s*\{([\s\S]*?)\}\s*from\s+'(\.[^']+)';?/gm, (m, list, spec) => `const {${list.replace(/(\w+)\s+as\s+(\w+)/g, '$1: $2')}} = __M[${JSON.stringify(resolve(name, spec))}];`);
    src = src.replace(/^export\s+((?:async\s+)?(?:function\*?|class|const|let)\s+)([\w$]+)/gm, (m, kw, id) => { names.push(id); return kw + id; });
    if (/^export\s*[{d*]/m.test(src)) throw new Error('unsupported export form in ' + name);
    if (/^import\s/m.test(src)) throw new Error('unhandled import in ' + name);
    out += `__M[${JSON.stringify(name)}] = (function () {\n${src}\nreturn { ${names.join(', ')} };\n})();\n`;
  }
  return out;
}
module.exports = { bundleModules };
