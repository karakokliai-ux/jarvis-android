import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../habit-tracker-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('jarvisHabitsV1'));
assert.ok(index.includes('habit-tracker-ui.js'));
console.log('habits ok');
