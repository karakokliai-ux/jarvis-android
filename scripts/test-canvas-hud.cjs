'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const hud = require('../gravis-canvas-hud.js');

assert.strictEqual(hud.stateOf([]), 'idle');
assert.strictEqual(hud.stateOf(['listening']), 'listening');
assert.strictEqual(hud.stateOf(['thinking', 'speaking']), 'speaking');
assert.strictEqual(hud.easeOut(0), 0);
assert.strictEqual(hud.easeOut(1), 1);
assert.ok(hud.easeOut(0.5) > 0.5 && hud.easeOut(0.5) < 1);
assert.deepStrictEqual(hud.COLORS.idle, [25, 232, 255]);

const src = fs.readFileSync(path.join(__dirname, '..', 'gravis-canvas-hud.js'), 'utf8');
assert.ok(src.includes("getElementById('hud')"));
assert.ok(src.includes('requestAnimationFrame'));
assert.ok(!src.includes('speechSynthesis') && !src.includes('SpeechRecognition'));
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.strictEqual(index.split('gravis-canvas-hud.js').length - 1, 1);
assert.ok(index.indexOf('gravis-marklviii-layout.js') < index.indexOf('gravis-canvas-hud.js'));

console.log('canvas-hud ok');
