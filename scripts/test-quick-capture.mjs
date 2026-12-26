import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../quick-capture-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('נשמר מקומית'));
assert.ok(index.includes('quick-capture-ui.js'));
console.log('quick capture ok');
