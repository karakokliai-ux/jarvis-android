import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../tasks-planner-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['localStorage','באיחור','ייצוא JSON'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('tasks-planner-ui.js'));
console.log('tasks planner ok');
