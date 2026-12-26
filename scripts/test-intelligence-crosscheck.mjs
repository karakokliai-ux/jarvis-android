import fs from 'node:fs';
import assert from 'node:assert';
const ui=fs.readFileSync(new URL('../intelligence-crosscheck-ui.js',import.meta.url),'utf8');
const api=fs.readFileSync(new URL('../api/intelligence.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['api.gdeltproject.org','hn.algolia.com','en.wikipedia.org'].forEach(function(s){assert.ok(api.includes(s),s);});
['/api/intelligence','עובדה','הערכה','חסר'].forEach(function(s){assert.ok(ui.includes(s),s);});
assert.ok(index.includes('intelligence-crosscheck-ui.js'));
console.log('intelligence crosscheck ok');
