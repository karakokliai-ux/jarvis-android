import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../documents-tools-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['סיכום חילוצי','לא מועלה לשרת','headings'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('documents-tools-ui.js'));
console.log('documents tools ok');
