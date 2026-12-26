import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../intelligence-briefs-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['עובדה','הערכה','חסר','נשמר מקומית'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('intelligence-briefs-ui.js'));
console.log('intelligence briefs ok');
