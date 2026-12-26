import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../system-diagnostics-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['navigator.onLine','serviceWorker','לא כולל תוכן אישי'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('system-diagnostics-ui.js'));
console.log('system diagnostics ok');
