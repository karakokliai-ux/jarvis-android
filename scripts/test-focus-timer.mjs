import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../focus-timer-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('אינה התראת מערכת'));
assert.ok(index.includes('focus-timer-ui.js'));
console.log('focus timer ok');
