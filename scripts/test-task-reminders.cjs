const assert = require('node:assert');
const fs = require('node:fs');
const { statusText, dueReminders } = require('../task-reminders.js');
assert.match(statusText('denied'), /אין הרשאה|אין הרשאת/);
assert.match(statusText('granted'), /מאושרות/);
assert.equal(dueReminders([{at:1},{at:9999999999999},{at:1,fired:true}], 1000).length, 1);
assert.ok(fs.readFileSync('index.html','utf8').includes('/task-reminders.js'));
console.log('task-reminders ok');
