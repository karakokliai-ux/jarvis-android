import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../daily-briefing-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('משימות באיחור'));
assert.ok(index.includes('daily-briefing-ui.js'));
console.log('daily briefing ok');
