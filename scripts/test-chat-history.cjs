const assert=require('assert');const fs=require('fs');const m=require('../chat-history.js');
const list=[{role:'user',text:'שלום עולם',at:'t1'},{role:'ai',text:'Hello',at:'t2'}];
assert.strictEqual(m.searchMessages(list,'עולם').length,1);
assert.strictEqual(m.searchMessages(list,'').length,2);
assert.ok(m.exportText(list).includes('משתמש: שלום עולם'));
assert.strictEqual(m.cap(Array.from({length:250},(_,i)=>i)).length,200);
const src=fs.readFileSync('chat-history.js','utf8');assert.ok(src.includes('מקומי בלבד'));assert.ok(src.includes('ייצוא בטוח'));
assert.ok(fs.readFileSync('index.html','utf8').includes('/chat-history.js'));
console.log('chat history ok');
