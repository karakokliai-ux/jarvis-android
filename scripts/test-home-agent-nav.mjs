import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../home-agent-nav-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['FINANCE','INTELLIGENCE','DOCUMENTS','NAVIGATION','TASKS','SYSTEM'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('home-agent-nav-ui.js'));
console.log('home agent nav ok');
