import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../redesign-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('gxNav'));
assert.ok(src.includes('gxCore'));
assert.ok(index.includes('redesign-ui.js'));
console.log('redesign ok');
