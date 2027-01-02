import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../panel-organizer-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['כווץ הכל','הרחב הכל','מצב קומפקטי','financePriceChart','documentsTools','navigationTools','performanceMonitor','jarvisPanelCompactV1'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('panel-organizer-ui.js'));
console.log('panel organizer ok');
