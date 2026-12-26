import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../world-clock-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('Asia/Jerusalem'));
assert.ok(index.includes('world-clock-ui.js'));
console.log('world clock ok');
