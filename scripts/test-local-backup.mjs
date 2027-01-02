import fs from 'node:fs';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const backup = require('../local-backup-ui.js');
const src = fs.readFileSync(new URL('../local-backup-ui.js', import.meta.url), 'utf8');
const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(src.includes('אינו מועלה לשרת'));
assert.ok(index.includes('local-backup-ui.js'));
// collect covers gravis_* and jarvis_* only
const store = { gravis_tasks_v2: '[]', jarvis_prefs: '{}', other_app: 'x', length: 3,
  key(i) { return ['gravis_tasks_v2', 'jarvis_prefs', 'other_app'][i]; },
  getItem(k) { return this[k]; } };
assert.deepEqual(Object.keys(backup.collect(store)).sort(), ['gravis_tasks_v2', 'jarvis_prefs']);
// validate: wrapped export format, foreign/non-string keys skipped
const v = backup.validateImport({ exportedAt: 'x', data: { gravis_memory: '["a"]', evil: 'x', gravis_bad: 5 } });
assert.deepEqual(v.entries, { gravis_memory: '["a"]' });
assert.equal(v.skipped, 2);
// validate: flat format, rejects empty/oversized/invalid
assert.deepEqual(backup.validateImport({ jarvis_x: '1' }).entries, { jarvis_x: '1' });
assert.throws(() => backup.validateImport({ data: { other: 'x' } }));
assert.throws(() => backup.validateImport(null));
assert.throws(() => backup.validateImport({ gravis_big: 'x'.repeat(2000001) }));
// apply writes only validated entries
const target = { data: {}, setItem(k, val) { this.data[k] = val; } };
assert.equal(backup.applyImport(target, v.entries), 1);
assert.equal(target.data.gravis_memory, '["a"]');
console.log('backup ok');
