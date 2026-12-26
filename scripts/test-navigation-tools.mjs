import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../navigation-tools-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['geolocation','openstreetmap.org','לא יתבקש עד שתלחצו'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('navigation-tools-ui.js'));
console.log('navigation tools ok');
