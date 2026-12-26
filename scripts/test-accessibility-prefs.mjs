import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../accessibility-prefs-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['a11y-reduce-motion','focus-visible','גודל טקסט'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('accessibility-prefs-ui.js'));
console.log('accessibility prefs ok');
