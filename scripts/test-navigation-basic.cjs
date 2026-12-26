const assert = require('node:assert');
const fs = require('node:fs');
const { buildLinks } = require('../navigation-basic.js');
assert.equal(buildLinks(''), null);
assert.match(buildLinks('Tel Aviv').google, /google\.com\/maps/);
assert.match(buildLinks('Tel Aviv').waze, /waze\.com/);
assert.ok(!fs.readFileSync('navigation-basic.js','utf8').includes('geolocation'));
assert.ok(fs.readFileSync('index.html','utf8').includes('/navigation-basic.js'));
console.log('navigation-basic ok');
