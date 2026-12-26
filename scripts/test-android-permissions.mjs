import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../android-permissions-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['beforeinstallprompt','navigator.permissions.query','לא ידוע בדפדפן זה','debug APK'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(!src.includes('getUserMedia'));
assert.ok(index.includes('android-permissions-ui.js'));
console.log('android permissions ok');
