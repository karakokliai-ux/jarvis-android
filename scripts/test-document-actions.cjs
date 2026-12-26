const assert = require('node:assert');
const fs = require('node:fs');
const { buildPrompt } = require('../document-actions.js');
assert.match(buildPrompt('summary', 'a.pdf'), /a\.pdf/);
assert.match(buildPrompt('summary', 'a.pdf'), /מקור/);
assert.match(buildPrompt('keypoints', 'a.pdf'), /נקודות המפתח/);
assert.match(buildPrompt('questions', 'a.pdf'), /שאלות המשך/);
assert.ok(fs.readFileSync('index.html','utf8').includes('/document-actions.js'));
console.log('document-actions ok');
