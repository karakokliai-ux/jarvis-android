import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../local-backup-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(src.includes('אינו מועלה לשרת'));
assert.ok(index.includes('local-backup-ui.js'));
console.log('backup ok');
