import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../finance-alerts-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['type=history','אינו המלצה','retrievedAt'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('finance-alerts-ui.js'));
console.log('finance alerts ok');
