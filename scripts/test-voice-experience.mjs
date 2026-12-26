import fs from 'node:fs';
import assert from 'node:assert';
const src=fs.readFileSync(new URL('../voice-experience-ui.js',import.meta.url),'utf8');
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
['SpeechRecognition','speechSynthesis','he-IL','לא שומר הקלטות'].forEach(function(s){assert.ok(src.includes(s),s);});
assert.ok(index.includes('voice-experience-ui.js'));
console.log('voice experience ok');
