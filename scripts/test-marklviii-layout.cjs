'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const layout = require('../gravis-marklviii-layout.js');

/* State priority mirrors the existing body classes. */
assert.strictEqual(layout.stateOf([]), 'idle');
assert.strictEqual(layout.stateOf(['listening']), 'listening');
assert.strictEqual(layout.stateOf(['thinking']), 'thinking');
assert.strictEqual(layout.stateOf(['thinking', 'speaking']), 'speaking');
assert.strictEqual(layout.stateOf(['listening', 'thinking']), 'listening');
assert.strictEqual(layout.stateOf(null), 'idle');
assert.strictEqual(layout.STATE_LABEL.listening, 'מקשיב');

/* Tasks: strings only, trimmed, capped; anything else is empty. */
assert.deepStrictEqual(layout.taskList([' א ', '', 3, null, 'ב']), ['א', 'ב']);
assert.deepStrictEqual(layout.taskList('nope'), []);
assert.deepStrictEqual(layout.taskList(null), []);
assert.strictEqual(layout.taskList(['1', '2', '3', '4', '5', '6']).length, 5);
assert.deepStrictEqual(layout.taskList(['1', '2', '3'], 2), ['1', '2']);

/* Integration anchors: layout attaches to #hud (never body, which
   index.html relocate() empties into #modules), PTT forwards to the
   existing #micBtn, and index.html loads the script exactly once. */
const src = fs.readFileSync(path.join(__dirname, '..', 'gravis-marklviii-layout.js'), 'utf8');
assert.ok(src.includes("getElementById('hud')"));
assert.ok(src.includes("getElementById('micBtn')"));
assert.ok(!src.includes('speechSynthesis') && !src.includes('SpeechRecognition'));
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.strictEqual(index.split('gravis-marklviii-layout.js').length - 1, 1);
assert.ok(index.indexOf('gravis-console.js') < index.indexOf('gravis-marklviii-layout.js'));
assert.ok(index.includes('lang="he"') && index.includes('dir="rtl"'));

console.log('marklviii-layout ok');
