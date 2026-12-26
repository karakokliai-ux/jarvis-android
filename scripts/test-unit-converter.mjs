import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../unit-converter-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('אין כאן שער חי'));
assert.ok(index.includes('unit-converter-ui.js'));
console.log('unit converter ok');
